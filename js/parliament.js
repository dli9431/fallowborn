/* Fallowborn — the Estates (vassal tiers 3–5): the liege's assembly of lords.
   A sworn baron, count, or duke does not only pay and serve — he sits with the
   other lords of the realm when the liege summons the estates, and there the
   terms of service are haggled over: the aid (the liege's cut of noble
   revenue, balance.parliamentAidBase, moved one parliamentAidStep per vote
   between parliamentAidMin/Max) and scutage (silver in place of banner
   service). Terms live on the liege realm (`liege.obl`) so they bind the
   realm, survive saves with no migration, and reset only when you kneel to a
   different lord. A voice in the hall scales with rank — a duke's word weighs
   more than a baron's — plus diplomacy, prestige, and Standing with the liege
   (FB.parliamentVoteChance, the `parliament_vote` chance fn). Sessions arrive
   as queued events once a year (FB.parliamentYearly); between sittings the
   player can begin a 90-day bloc campaign of their own via the 🏛 Estates
   deed, lobby one undecided bloc, and call or withdraw the vote. The motions
   themselves are not hard-coded here: they are entries in the policy catalog
   (`data/policies.js`), each declaring its family (which sets the per-year
   cooldown), cost, gate, bloc posture, and result event. The king-side
   mirror of all this is the royal council (js/council.js). See
   docs/designs/parliament.md. */
window.FB = window.FB || {};

(function () {
  'use strict';

  function liegeStanding(state) {
    return FB.standingOf(state, {
      kind:'realm', id:state.player.liege
    });
  }

  function adjustLiegeStanding(state, amount, source) {
    return FB.adjustStanding(state, {
      kind:'realm', id:state.player.liege
    }, amount, 'parliament:' + source);
  }

  /* ---------- Economy as data: council and Estates ----------
     The aid curve, the vote weights, the motion length and every Standing
     and prestige amount are balance keys (data/map_data.js and
     data/institution_rules.js) read through FB.institutionValue with the
     liege's realm, whose Estates sit, as the subject, so the first
     institutionRules row matching the liege's government form and ruler
     culture applies over FB.balanceFor. js/council.js checks the keys
     (FB.institutionBalanceFaults). An Estates rule row's blocWeights weigh
     the tally of a called vote, a period assembly that an availability row
     opens sets the tiers that sit and the agenda pool, and the motion and
     agenda effect vocabulary (FBDATA.institutionEffects) runs below. */
  // The institution id of the Estates' rule rows and effect rows.
  const ESTATES = 'estates';
  function rule(state, key) {
    return FB.institutionValue(state, ESTATES,
      state && state.player && state.player.liege || 'player', key);
  }
  function own(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }
  function plainRow(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  /* The period assembly an availability row opens over the liege's realm. */
  function periodAssembly(state) {
    return FB.periodInstitution ? FB.periodInstitution(state, 'assembly') : null;
  }

  /* the estates sit for sworn lords below the crown: baron, count, duke;
     a period assembly seats the tiers it lists */
  FB.parliamentActive = function (state) {
    const period = periodAssembly(state);
    if (period) {
      const tiers = period.def.tiers;
      return Array.isArray(tiers) && tiers.indexOf(state.player.tier) >= 0;
    }
    if (!FB.systemEnabled(state, 'estates')) return false;
    const p = state.player;
    if (!FB.station.sitsInEstates(p, state) || !p.liege) return false;
    const liege = state.realms[p.liege];
    return !!(liege && liege.alive);
  };

  /* create/heal the terms of service on the liege realm — old saves and new
     lieges get the customary terms on first sight, no save-version bump */
  FB.parliamentEnsure = function (state) {
    if (!FB.parliamentActive(state)) return null;
    const liege = state.realms[state.player.liege];
    if (!liege.obl) liege.obl = { aid: rule(state, 'parliamentAidBase') || 0.25, scutage: false };
    if (liege.obl.aid === undefined) liege.obl.aid = rule(state, 'parliamentAidBase') || 0.25;
    /* Per-family motion cooldowns (data/policies.js families). A legacy save
       with only the single yearly `lastMotion` stamp is treated as having used
       every family for the remainder of that year. */
    if (!liege.obl.motionYears || typeof liege.obl.motionYears !== 'object' ||
        Array.isArray(liege.obl.motionYears)) {
      const used = liege.obl.lastMotion === state.date.year;
      liege.obl.motionYears = {};
      if (used) {
        for (const entry of FB.policyList ? FB.policyList(state) : []) {
          if (entry.def && entry.def.family &&
              (!entry.def.institution || entry.def.institution === 'estates')) {
            liege.obl.motionYears[entry.def.family] = state.date.year;
          }
        }
      }
    }
    return liege.obl;
  };

  /* Read the current terms without creating them. Simulation boundaries and
     successful motions still use parliamentEnsure; overview sheets do not.
     The per-family cooldown map is projected read-only for legacy saves that
     carry only the single yearly `lastMotion` stamp: every family reads as
     used for the remainder of that year. */
  FB.parliamentTerms = function (state) {
    const liege = state.player.liege && state.realms[state.player.liege];
    // Terms already agreed outlast a change of faith or culture.
    const stored = FB.systemEnabled(state, 'estates', { standing:true }) && liege && liege.obl;
    let motionYears = null;
    if (stored && stored.motionYears &&
        typeof stored.motionYears === 'object' &&
        !Array.isArray(stored.motionYears)) {
      motionYears = Object.assign({}, stored.motionYears);
    } else {
      motionYears = {};
      if (stored && stored.lastMotion === state.date.year) {
        for (const entry of FB.policyList ? FB.policyList(state) : []) {
          if (entry.def && entry.def.family &&
              (!entry.def.institution || entry.def.institution === 'estates')) {
            motionYears[entry.def.family] = state.date.year;
          }
        }
      }
    }
    return {
      aid:stored && stored.aid !== undefined
        ? stored.aid : (rule(state, 'parliamentAidBase') || 0.25),
      scutage:FB.systemEnabled(state, 'scutage', { standing:true }) && !!(stored && stored.scutage),
      lastMotion:stored && stored.lastMotion !== undefined
        ? stored.lastMotion : null,
      motionYears:motionYears,
      revocationConsent:!!(stored && stored.revocationConsent),
      formed:!!stored
    };
  };

  /* the liege's current cut of the player's noble revenue (FB.playerTax) */
  FB.parliamentAid = function (state) {
    return FB.parliamentTerms(state).aid;
  };

  /* scutage in force: the estates voted silver for service (liege_summons) */
  FB.parliamentScutage = function (state) {
    return FB.parliamentTerms(state).scutage;
  };

  /* the player's voice in the hall, 0.1–0.85: rank carries weight (a duke
     out-speaks a baron), then diplomacy, a great name, and the liege's love */
  FB.parliamentVoteBreakdown = function (state, redress) {
    const p = state.player;
    const me = state.chars[p.charId];
    const evidence = p.flags && p.flags.plot_obligation_evidence;
    const ranks = rule(state, 'parliamentVoteRankByTier');
    const out = {
      base:rule(state, 'parliamentVoteBase'),
      rank:(ranks[p.tier] || 0),
      diplomacy:(FB.skillSnapshot
        ? FB.skillSnapshot(state, me, 'dip')
        : FB.skillOf(me, 'dip')) * rule(state, 'parliamentVoteDiplomacyPer'),
      prestige:p.prestige / rule(state, 'parliamentVotePrestigeDivisor'),
      standing:liegeStanding(state) / rule(state, 'parliamentVoteStandingDivisor'),
      traits:FB.traitBonus
        ? FB.traitBonus(me, 'assembly', 'voteChance') : 0,
      evidence:redress && evidence && evidence.realmId === p.liege &&
        evidence.institution === 'estates' && evidence.contractId === 'obl'
        ? rule(state, 'parliamentVoteEvidence') : 0
    };
    out.raw = out.base + out.rank + out.diplomacy + out.prestige +
      out.standing + out.traits + out.evidence;
    out.total = FB.clamp(out.raw, rule(state, 'parliamentVoteMin'), rule(state, 'parliamentVoteMax'));
    return out;
  };

  FB.parliamentVoteChance = function (state, redress) {
    return FB.parliamentVoteBreakdown(state, redress).total;
  };

  /* The locale-neutral Estates projection used by Governance and the
     focused management sheet. It deliberately does not heal liege.obl. */
  FB.parliamentSummary = function (state) {
    if (!FB.parliamentActive(state)) return null;
    const terms = FB.parliamentTerms(state);
    const politics = FB.politicalSummary
      ? FB.politicalSummary(state) : null;
    const pending = [], agendaEvents = Object.keys(FBDATA.parliamentAgendas).map(function (id) { return FBDATA.parliamentAgendas[id].event; });
    for (const item of (state.eventQueue || [])) {
      if (item && typeof item.id === 'string' &&
          (item.id.indexOf('parliament_') === 0 || agendaEvents.indexOf(item.id) >= 0)) pending.push(item.id);
    }
    return {
      formed:terms.formed,
      aid:terms.aid,
      scutage:terms.scutage,
      lastMotion:terms.lastMotion,
      motionUsed:terms.lastMotion === state.date.year,
      motionCost:rule(state, 'parliamentMotionCost') || 15,
      sessionChance:rule(state, 'parliamentSessionChance') || 0.5,
      pendingEventIds:pending,
      vote:FB.parliamentVoteBreakdown(state),
      redressVote:FB.parliamentVoteBreakdown(state, true),
      pendingMotion:politics ? politics.pendingMotion : null,
      motionForecast:politics ? politics.motion : null
    };
  };

  function policyFamilyName(family) {
    switch (family) {
      case 'aid': return FB.T('aid');
      case 'service': return FB.T('service');
      case 'commerce': return FB.T('commerce');
      case 'custom': return FB.T('custom');
      case 'war': return FB.T('war');
      default: return FB.T('policy');
    }
  }

  FB.parliamentMotionStatus = function (state, motionId) {
    if (FB.industryLaws && state.industryLaws && (state.industryLaws.votes || []).some(function (v) {
      return v.consumer === 'estates' && v.status === 'pending' && v.issuer.realmId === state.player.liege;
    })) return {ready:false, reason:FB.T('Settle or withdraw the operating-law hearing before beginning another Estates campaign.')};
    if (!FB.parliamentActive(state)) {
      return {
        ready:false,
        reason:FB.T('The Estates do not apply to your current political position.')
      };
    }
    const def = FB.policyDef ? FB.policyDef(motionId) : null;
    if (!def || !FB.systemContentEnabled(state, def)) {
      return {
        ready:false,
        reason:FB.T('That motion is not recognized by the Estates.')
      };
    }
    if (def.institution && def.institution !== 'estates') {
      return {
        ready:false,
        reason:FB.T('That policy is proclaimed by the crown, not moved before the Estates.')
      };
    }
    if (def.requiresTech && FB.techRequirementStatus) {
      const technology = FB.techRequirementStatus(state, def.requiresTech);
      if (!technology.ready) {
        return {
          ready:false,
          techLocked:true,
          requiredTech:technology.requirements,
          missingTech:technology.missing,
          reason:FB.techRequirementReason(state, def.requiresTech)
        };
      }
    }
    const politics = FB.politicalSummary
      ? FB.politicalSummary(state) : null;
    if (!politics) {
      return {
        ready:false,
        reason:FB.T('No valid political court is available for this motion.')
      };
    }
    const pending = politics && politics.pendingMotion;
    if (pending) {
      return {
        ready:false,
        pending:true,
        reason:FB.T('A motion is already being campaigned before the Estates.')
      };
    }
    const terms = FB.parliamentTerms(state);
    const cost = isFinite(Number(def.cost))
      ? Number(def.cost) : (rule(state, 'parliamentMotionCost') || 15);
    /* A policy's own gate returns true, or the exact localized block reason.
       Boolean gates from older data get a generic reason. The gate answers
       before the cooldown: 'your county already holds the charter' is more
       useful than 'the estates have heard commerce business'. */
    if (def.gate) {
      const fn = FB.fns[def.gate];
      const verdict = fn ? fn(state) : false;
      if (verdict !== true) {
        return {
          ready:false,
          reason:typeof verdict === 'string' ? verdict :
            FB.T('That policy cannot be brought before the Estates now.')
        };
      }
    }
    if (!def.emergency && def.family &&
        terms.motionYears[def.family] === state.date.year) {
      return {
        ready:false,
        reason:FB.T('The Estates have already heard {family} business this year.', {
          family:policyFamilyName(def.family)
        })
      };
    }
    if (state.player.gold < cost) {
      return {
        ready:false,
        reason:FB.T('Requires {money:cost}; you have {money:current}.', {
          cost:cost, current:Math.floor(state.player.gold)
        })
      };
    }
    return { ready:true, reason:'' };
  };

  FB.parliamentBeginMotion = function (state, motionId) {
    const status = FB.parliamentMotionStatus(state, motionId);
    if (!status.ready) return false;
    const def = FB.policyDef ? FB.policyDef(motionId) : null;
    if (!def) return false;
    const politics = FB.ensurePolitics ? FB.ensurePolitics(state) : null;
    if (!politics || politics.polityId !== state.player.liege ||
        politics.pendingMotion) return false;
    const terms = FB.parliamentEnsure(state);
    if (!terms) return false;
    const cost = isFinite(Number(def.cost))
      ? Number(def.cost) : (rule(state, 'parliamentMotionCost') || 15);
    state.player.gold -= cost;
    terms.lastMotion = state.date.year;
    if (def.family) terms.motionYears[def.family] = state.date.year;
    politics.pendingMotion = {
      id:'motion:' + politics.polityId + ':' + state.date.year + ':' +
        state.turn + ':' + motionId,
      motionId:motionId,
      family:def.family || null,
      polityId:politics.polityId,
      proposerHouseId:'player',
      startedTurn:state.turn,
      expiresTurn:state.turn + rule(state, 'parliamentMotionDays'),
      locationId:state.player.provinceId,
      pledges:{},
      lobby:{ used:false, blocId:null, success:null },
      technologyApproved:true,
      customaryLawAtStart:FB.hasCapability
        ? FB.hasCapability(state, 'customary_law_courts') : false,
      result:null
    };
    return true;
  };
  /* Compatibility entry point retained for older UI mods. */
  FB.parliamentMove = FB.parliamentBeginMotion;

  FB.parliamentLobbyStatus = function (state, blocId) {
    const politics = FB.politicalSummary
      ? FB.politicalSummary(state) : null;
    const pending = politics && politics.pendingMotion;
    if (!FB.parliamentActive(state) || !pending ||
        pending.polityId !== state.player.liege) {
      return {
        ready:false,
        reason:FB.T('No Estates motion is currently being campaigned.')
      };
    }
    if (pending.result) {
      return {
        ready:false,
        reason:FB.T('The motion has already been called to a vote.')
      };
    }
    if (pending.lobby && pending.lobby.used) {
      return {
        ready:false,
        reason:FB.T('Your one lobbying attempt has already been used.')
      };
    }
    const forecast = politics.motion;
    let target = null;
    for (const bloc of forecast ? forecast.blocs : []) {
      if (bloc.id === blocId) {
        target = bloc;
        break;
      }
    }
    if (!target || target.posture !== 'undecided') {
      return {
        ready:false,
        reason:FB.T('Only an undecided bloc can be targeted for lobbying.')
      };
    }
    return {
      ready:true,
      reason:'',
      blocId:target.id,
      chance:(target.naturalSupportChance + forecast.playerVoteChance) / 2
    };
  };

  FB.parliamentLobbyMotion = function (state, blocId) {
    const politics = FB.ensurePolitics ? FB.ensurePolitics(state) : null;
    const pending = politics && politics.pendingMotion;
    const status = FB.parliamentLobbyStatus(state, blocId);
    if (!pending || !status.ready) return false;
    const success = FB.chance(status.chance);
    pending.lobby = {
      used:true,
      blocId:blocId,
      success:success
    };
    if (success) pending.pledges[blocId] = 'support';
    return {
      ok:true,
      success:success,
      chance:status.chance,
      blocId:blocId
    };
  };

  FB.parliamentCallVote = function (state) {
    const politics = FB.ensurePolitics ? FB.ensurePolitics(state) : null;
    const pending = politics && politics.pendingMotion;
    if (!FB.parliamentActive(state) || !pending || pending.result ||
        pending.polityId !== state.player.liege) return false;
    const forecast = FB.politicalMotionForecast &&
      FB.politicalMotionForecast(state, pending.motionId);
    if (!forecast) return false;
    const ordered = forecast.blocs.slice().sort(function (a, b) {
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });
    const outcomes = FB.politicalBallot(ordered).outcomes;
    pending.result = {
      passed:false,
      outcomes:outcomes,
      talliedTurn:state.turn
    };
    const resultForecast = FB.politicalMotionForecast(
      state, pending.motionId);
    const tally = FB.parliamentWeightedTally(state, resultForecast);
    pending.result.passed = tally
      ? tally.supportWeight > tally.totalWeight / 2
      : resultForecast.supportInfluence >= resultForecast.majority;
    const def = FB.policyDef ? FB.policyDef(pending.motionId) : null;
    const resultEvent = def && typeof def.resultEvent === 'string'
      ? def.resultEvent : 'parliament_' + pending.motionId;
    FB.queueEvent(state, resultEvent, {
      locationId:pending.locationId || state.player.provinceId,
      politicsPolityId:pending.polityId,
      politicsPendingId:pending.id,
      politicsMotionId:pending.motionId,
      politicsResult:pending.result.passed ? 'pass' : 'fail'
    });
    return resultForecast;
  };

  /* Estates vote weights. An Estates rule row's blocWeights multiply each
     bloc archetype's influence (an archetype it does not name keeps weight
     1). Without weights the customary tally applies and this returns null;
     with them, a motion passes when its weighted support is more than half
     the weighted influence. Pure: reads the forecast it is given. */
  FB.parliamentBlocWeights = function (state) {
    const entry = FB.institutionRule && state && state.player
      ? FB.institutionRule(state, ESTATES, state.player.liege) : null;
    const weights = entry && entry.row.blocWeights;
    return plainRow(weights) && Object.keys(weights).length ? weights : null;
  };
  FB.parliamentWeightedTally = function (state, forecast) {
    const weights = FB.parliamentBlocWeights(state);
    if (!weights || !forecast) return null;
    let support = 0, total = 0;
    const blocs = [];
    for (const bloc of forecast.blocs) {
      const weight = own(weights, bloc.archetypeId) ? weights[bloc.archetypeId] : 1;
      const influence = bloc.influence * weight;
      total += influence;
      if (bloc.posture === 'support') support += influence;
      blocs.push({ id:bloc.id, archetypeId:bloc.archetypeId, weight:weight, influence:influence });
    }
    return { supportWeight:support, totalWeight:total, blocs:blocs };
  };

  FB.parliamentWithdrawMotion = function (state) {
    const politics = state.politics;
    const pending = politics && politics.pendingMotion;
    if (!pending || pending.result) return false;
    politics.pendingMotion = null;
    return true;
  };

  /* move the aid one step (dir +1/-1), clamped to custom; returns the new rate */
  FB.parliamentAidAdjust = function (state, dir) {
    const obl = FB.parliamentEnsure(state);
    if (!obl) return null;
    obl.aid = FB.clamp(
      Math.round((obl.aid + dir * (rule(state, 'parliamentAidStep') || 0.05)) * 100) / 100,
      rule(state, 'parliamentAidMin') || 0.10, rule(state, 'parliamentAidMax') || 0.40);
    return obl.aid;
  };

  /* The locale-neutral agenda pool keeps annual cadence separate from story
     eligibility. Local disputes stay attached to the snapshotted home county;
     wartime service business replaces the peacetime charter/relief briefs. */
  FB.validateParliamentAgendas = function (table) {
    const errors = [];
    if (!table || typeof table !== 'object' || Array.isArray(table) || Object.keys(table).length > 64) return ['parliamentAgendas needs at most 64 records.'];
    for (const id of Object.keys(table)) {
      const d = table[id], path = 'parliamentAgendas.' + id;
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !d || typeof d !== 'object' || Array.isArray(d)) { errors.push(path + ' needs a stable id and record.'); continue; }
      for (const key of Object.keys(d)) if (['event','order','war','aidRoom','revocationConsent','capabilities','notModifiers','anyModifiers'].indexOf(key) < 0) errors.push(path + '.' + key + ' is unsupported.');
      if (!(FBDATA.events || []).some(function (event) { return event.id === d.event; })) errors.push(path + '.event is unknown.');
      if (!Number.isInteger(d.order) || d.order < 0 || d.order > 10000) errors.push(path + '.order must be an integer from zero to 10000.');
      for (const flag of ['war','aidRoom','revocationConsent']) if (d[flag] !== undefined && typeof d[flag] !== 'boolean') errors.push(path + '.' + flag + ' must be boolean.');
      for (const field of ['capabilities','notModifiers','anyModifiers']) if (d[field] !== undefined) {
        const refs = field === 'capabilities' ? FBDATA.capabilities : FBDATA.modifiers;
        if (!Array.isArray(d[field]) || !d[field].length || d[field].length > 8 || d[field].some(function (v,i,list) { return !Object.prototype.hasOwnProperty.call(refs,v) || list.indexOf(v) !== i; })) errors.push(path + '.' + field + ' needs one to eight distinct known references.');
      }
    }
    return errors;
  };
  FB.parliamentSessionCandidates = function (state) {
    if (!FB.parliamentActive(state)) return [];
    const terms = FB.parliamentTerms(state), pid = state.player.provinceId;
    const aidMax = rule(state, 'parliamentAidMax') || .40;
    const has = function (id) { return !!(pid && FB.hasModifier && FB.hasModifier(state, id, pid)); };
    const war = FB.isRealmAtWar(state, state.player.liege), table = FBDATA.parliamentAgendas;
    // A period assembly hears only the agendas it lists.
    const period = periodAssembly(state);
    const heard = period && Array.isArray(period.def.agendas) ? period.def.agendas : null;
    const ids = Object.keys(table).filter(function (id) {
      return !heard || heard.indexOf(id) >= 0;
    }), out = [];
    ids.slice().sort(function (a,b) { return table[a].order - table[b].order || ids.indexOf(a) - ids.indexOf(b); }).forEach(function (id) {
      const d = table[id];
      if (d.war !== undefined && !!war !== d.war) return;
      if (d.aidRoom !== undefined && (terms.aid < aidMax - .001) !== d.aidRoom) return;
      if (d.revocationConsent !== undefined && !!terms.revocationConsent !== d.revocationConsent) return;
      if ((d.capabilities || []).some(function (key) { return FB.hasCapability && !FB.hasCapability(state,key); })) return;
      if ((d.notModifiers || []).some(has)) return;
      if (d.anyModifiers && !d.anyModifiers.some(has)) return;
      out.push(d.event);
    });
    return out;
  };

  /* Once a year the liege may summon the estates. The session chance remains
     unchanged; the expanded candidate pool supplies the authored agenda. */
  FB.parliamentYearly = function (state) {
    if (!FB.parliamentActive(state)) return;
    if (!FB.chance(rule(state, 'parliamentSessionChance') || 0.5)) return;
    FB.parliamentEnsure(state);
    const candidates = FB.parliamentSessionCandidates(state);
    /* Name the county explicitly. The agenda above is chosen by reading the
       modifiers on the player's home seat, but an unstamped context takes its
       locationId from FB.travelLocation, which is the visited county while a
       journey is under way. A New Year session begun on the road would then
       check, add, or remove home-county modifiers somewhere else entirely.
       The motion and pending-motion paths already stamp this. */
    if (candidates.length) {
      FB.queueEvent(state, FB.pick(candidates), {
        locationId:state.player.provinceId
      });
    }
  };

  /* ---------- event helpers (FB.fns.parliament_* — triggers & effects) ---------- */

  FB.fns = FB.fns || {};
  function pendingMotionMatches(state, ctx, result) {
    const politics = state.politics;
    const pending = politics && politics.pendingMotion;
    const court = FB.politicalCourt
      ? FB.politicalCourt(state) : null;
    return !!(FB.parliamentActive(state) && court &&
      pending && pending.result &&
      court.polityId === pending.polityId &&
      pending.polityId === state.player.liege &&
      pending.polityId === ctx.politicsPolityId &&
      pending.id === ctx.politicsPendingId &&
      pending.motionId === ctx.politicsMotionId &&
      pending.result.passed === result &&
      ctx.politicsResult === (result ? 'pass' : 'fail'));
  }
  function finishPendingMotion(state, ctx) {
    const pending = state.politics && state.politics.pendingMotion;
    if (!pending || !pending.result) return false;
    if (pendingMotionMatches(state, ctx, !!pending.result.passed)) {
      state.politics.pendingMotion = null;
      return true;
    }
    return false;
  }
  FB.fns.parliament_motion_context_valid = function (state, ctx) {
    return pendingMotionMatches(state, ctx, true) ||
      pendingMotionMatches(state, ctx, false);
  };
  FB.fns.parliament_motion_passed = function (state, ctx) {
    return pendingMotionMatches(state, ctx, true);
  };
  FB.fns.parliament_motion_failed = function (state, ctx) {
    return pendingMotionMatches(state, ctx, false);
  };
  /* triggers (also usable as option `require` gates) */
  FB.fns.parliament_has_scutage = function (state) { return FB.parliamentScutage(state); };
  FB.fns.parliament_redress_possible = function (state) {
    return FB.parliamentAid(state) > (rule(state, 'parliamentAidMin') || 0.10) + 0.001;
  };
  FB.fns.parliament_aid_can_rise = function (state) {
    return FB.parliamentAid(state) <
      (rule(state, 'parliamentAidMax') || 0.40) - 0.001;
  };
  FB.fns.parliament_scutage_possible = function (state) { return !FB.parliamentScutage(state); };

  /* ---------- Economy as data: the motion and agenda effect vocabulary ----------
     Each FBDATA.institutionEffects row is one effect. Its handler name (or
     its id) is registered in FB.fns, so an event option names it as a
     custom effect; the row's steps then run in order. The default rows are
     the outcomes the engine applied before (the aid granted or refused,
     redress, scutage, levy relief, revocation consent and the council's
     flattery, favour, scheme, charter, feud and seat and board decisions),
     with the same targets, draw order and amounts. A row with requiresSystem
     does nothing and answers false while that system is off; finishMotion
     closes the pending Estates motion at the end, also after a required aid,
     scutage or term step finds no terms of service. */
  function liegeParams(state, result) {
    return {
      liege:FB.realmNameParam(state, state.realms[state.player.liege]),
      pct:Math.round(result.aid * 100)
    };
  }
  const EFFECT_NEWS = {
    aid_up:function (state, result) {
      FB.news(state, FB.msg('news.parliament.aid_up',
        '⚖ The estates grant the aid — {liege}’s cut of your revenue rises to {pct}%.',
        liegeParams(state, result)));
    },
    aid_down:function (state, result) {
      FB.news(state, FB.msg('news.parliament.aid_down',
        '⚖ The estates vote redress — {liege}’s cut of your revenue falls to {pct}%.',
        liegeParams(state, result)));
    },
    trade_redress:function (state, result) {
      FB.news(state, FB.msg('news.parliament.trade_redress',
        '⚖ The estates bind market charter and redress together — {liege}’s aid falls to {pct}%.',
        liegeParams(state, result)));
    },
    scutage:function (state, result) {
      FB.news(state, FB.msg('news.parliament.scutage',
        '🛡 The estates vote scutage — silver, not spears, when {liege} calls the banners (the aid rises to {pct}%).',
        liegeParams(state, result)));
    },
    levy_relief:function (state, result) {
      FB.news(state, FB.msg('news.parliament.levy_relief',
        '🌾 The estates free your county from the levy — the aid rises to {pct}% in exchange.',
        { pct:Math.round(result.aid * 100) }));
    },
    revocation_consent:function (state) {
      FB.news(state, FB.msg('news.parliament.revocation_consent',
        '🗳 The estates bind {liege} to seek their consent before any new aid.',
        { liege:FB.realmNameParam(state, state.realms[state.player.liege]) }));
    }
  };
  /* Messages that report the aid say nothing when no aid step ran. */
  const AID_NEWS = { aid_up:true, aid_down:true, trade_redress:true, scutage:true, levy_relief:true };
  function effectNews(id) {
    if (own(EFFECT_NEWS, id)) return EFFECT_NEWS[id];
    const council = FB.councilEffectNews || {};
    return own(council, id) ? council[id] : null;
  }
  /* The terms of service a set_term step may change. */
  const EFFECT_TERMS = { revocationConsent:true };
  /* The Estates target; council targets come from js/council.js. */
  const ESTATES_TARGETS = { liege:true };
  /* Counties a modifier step names: the event's location, or that location
     with the player's seat as a fallback. */
  const EFFECT_PLACES = {
    location:function (state, ctx) { return ctx && ctx.locationId || null; },
    location_or_home:function (state, ctx) { return ctx && ctx.locationId || state.player.provinceId || null; }
  };
  /* Conditions a step may require. */
  const EFFECT_WHEN = {
    motion_customary_law:function (state, run) {
      return !!run.pending && run.pending.customaryLawAtStart !== false;
    }
  };

  function effectAmount(state, institution, value) {
    if (typeof value === 'number') return value;
    if (typeof value !== 'string') return 0;
    return institution === ESTATES ? rule(state, value) : FB.councilRule(state, value);
  }
  function aidBounds(state) {
    return [rule(state, 'parliamentAidMin') || 0.10, rule(state, 'parliamentAidMax') || 0.40];
  }

  /* One step kind each. A step returns false to stop the row. */
  const EFFECT_STEPS = {
    aid:function (state, step, run) {
      if (step.step !== undefined) {
        run.result.aid = FB.parliamentAidAdjust(state, step.step);
      } else {
        const obl = FB.parliamentEnsure(state);
        const bounds = aidBounds(state);
        run.result.aid = obl ? (obl.aid = FB.clamp(Math.round((obl.aid +
          effectAmount(state, run.institution, step.delta)) * 100) / 100, bounds[0], bounds[1])) : null;
      }
      return !(step.required && run.result.aid === null);
    },
    scutage:function (state, step) {
      const obl = FB.parliamentEnsure(state);
      if (obl) obl.scutage = step.value !== false;
      return !(step.required && !obl);
    },
    set_term:function (state, step) {
      const obl = FB.parliamentEnsure(state);
      if (obl && own(EFFECT_TERMS, step.term)) obl[step.term] = step.value;
      return !(step.required && !obl);
    },
    standing:function (state, step, run) {
      const amount = effectAmount(state, run.institution, step.amount);
      if (own(ESTATES_TARGETS, step.target)) {
        if (state.player.liege) adjustLiegeStanding(state, amount, step.source || run.id);
        return true;
      }
      const targets = FB.councilEffectTargets || {};
      const select = own(targets, step.target) ? targets[step.target] : null;
      if (!select) return true;
      const count = select.counted ? effectAmount(state, run.institution, step.count) : undefined;
      const realms = select(state, step, count);
      if (!amount && select.skipZero) return true;
      for (const rid of realms) FB.councilAdjustStanding(state, rid, amount, step.source || run.id);
      return true;
    },
    authority:function (state, step, run) {
      if (FB.councilAuthority) FB.councilAuthority(state, effectAmount(state, run.institution, step.amount));
      return true;
    },
    prestige:function (state, step, run) {
      state.player.prestige += effectAmount(state, run.institution, step.amount);
      return true;
    },
    add_modifier:function (state, step, run, ctx, ev) {
      const pid = (own(EFFECT_PLACES, step.at) ? EFFECT_PLACES[step.at] : EFFECT_PLACES.location_or_home)(state, ctx);
      if (pid && FB.addModifier) FB.addModifier(state, step.modifier, pid, { sourceEventId:ev && ev.id });
      return true;
    },
    remove_modifier:function (state, step, run, ctx) {
      const pid = (own(EFFECT_PLACES, step.at) ? EFFECT_PLACES[step.at] : EFFECT_PLACES.location_or_home)(state, ctx);
      if (pid && FB.removeModifier && FB.hasModifier && FB.hasModifier(state, step.modifier, pid)) {
        FB.removeModifier(state, step.modifier, pid);
      }
      return true;
    },
    grant_privilege:function (state, step) {
      if (FB.grantPrivilege) {
        FB.grantPrivilege(state, step.privilege, {
          sourceType:step.sourceType || 'charter', sourceId:step.sourceId,
          grantorType:FB.political.realmReference('player').kind, grantorId:'player'
        });
      }
      return true;
    },
    set_law:function (state, step) {
      if (FB.realmPolicyDecree) FB.realmPolicyDecree(state, step.law, step.level);
      return true;
    },
    clear_flag:function (state, step) {
      if (state.player.flags) delete state.player.flags[step.flag];
      return true;
    },
    news:function (state, step, run) {
      const write = effectNews(step.message);
      if (write && !(own(AID_NEWS, step.message) && (run.result.aid === null || run.result.aid === undefined))) {
        write(state, run.result);
      }
      return true;
    }
  };

  /* Run one effect row. Returns false when its system is off, else
     undefined, as the handlers it replaced did. */
  FB.institutionEffect = function (state, id, ctx, ev) {
    const table = FBDATA.institutionEffects || {};
    const row = own(table, id) && plainRow(table[id]) ? table[id] : null;
    if (!row || !state || !state.player) return false;
    if (row.requiresSystem && !FB.systemEnabled(state, row.requiresSystem)) return false;
    if (row.ensureCouncil && !FB.councilEnsure(state)) return undefined;
    const run = {
      id:id, institution:row.institution, result:{ aid:undefined },
      pending:state.politics && state.politics.pendingMotion || null
    };
    for (const step of Array.isArray(row.steps) ? row.steps : []) {
      const kind = step && own(EFFECT_STEPS, step.kind) ? EFFECT_STEPS[step.kind] : null;
      if (!kind) continue;
      if (step.when && !(own(EFFECT_WHEN, step.when) && EFFECT_WHEN[step.when](state, run, ctx))) continue;
      if (kind(state, step, run, ctx, ev) === false) break;
    }
    if (row.finishMotion) finishPendingMotion(state, ctx || {});
    return undefined;
  };

  /* Register every row's handler (or id) in FB.fns. A name a row held
     before and no longer holds is released. Called at load and after a mod
     changes the table. */
  let effectNames = {};
  FB.institutionEffectsChanged = function () {
    const table = FBDATA.institutionEffects || {};
    const next = {};
    for (const id in table) {
      if (!own(table, id) || !plainRow(table[id])) continue;
      const name = typeof table[id].handler === 'string' ? table[id].handler : id;
      next[name] = id;
      FB.fns[name] = (function (rowId) {
        return function (state, ctx, ev) { return FB.institutionEffect(state, rowId, ctx, ev); };
      })(id);
    }
    for (const name in effectNames) {
      if (own(effectNames, name) && !own(next, name)) delete FB.fns[name];
    }
    effectNames = next;
  };
  FB.institutionEffectHandler = function (name) {
    return own(effectNames, name) ? effectNames[name] : null;
  };

  /* Pure check of one effect row against a data catalogue. handlerOwners
     maps each handler name some other row already holds. */
  const EFFECT_KINDS_FOR = {
    estates:{ aid:true, scutage:true, set_term:true, standing:true, prestige:true, add_modifier:true,
      remove_modifier:true, grant_privilege:true, set_law:true, clear_flag:true, news:true },
    council:{ standing:true, authority:true, prestige:true, add_modifier:true, remove_modifier:true,
      grant_privilege:true, set_law:true, clear_flag:true, news:true }
  };
  FB.institutionEffectFaults = function (id, row, data, handlerOwners) {
    const out = [];
    const at = 'institutionEffects.' + id;
    function fault(text) { out.push(at + ' ' + text); }
    if (!/^[a-z][a-z0-9_]*$/.test(id)) fault('needs a lowercase id.');
    if (!plainRow(row)) { fault('must be an object.'); return out; }
    const allowed = { institution:true, handler:true, steps:true, finishMotion:true, requiresSystem:true, ensureCouncil:true };
    for (const key in row) if (own(row, key) && !own(allowed, key)) fault('has unsupported field ' + key + '.');
    const kinds = own(EFFECT_KINDS_FOR, row.institution) ? EFFECT_KINDS_FOR[row.institution] : null;
    if (!kinds) fault('institution must be council or estates.');
    if (row.handler !== undefined && (typeof row.handler !== 'string' || !/^[a-z][a-z0-9_]*$/.test(row.handler))) {
      fault('handler must be a lowercase effect name.');
    }
    const name = typeof row.handler === 'string' ? row.handler : id;
    if (handlerOwners && own(handlerOwners, name) && handlerOwners[name] !== id) {
      fault('handler ' + name + ' is already held by ' + handlerOwners[name] + '.');
    } else if (FB.fns && typeof FB.fns[name] === 'function' && !own(effectNames, name)) {
      fault('handler ' + name + ' is an engine effect and cannot be replaced.');
    }
    ['finishMotion', 'ensureCouncil'].forEach(function (flag) {
      if (row[flag] !== undefined && typeof row[flag] !== 'boolean') fault(flag + ' must be true or false.');
    });
    if (row.requiresSystem !== undefined && !own(data.systems, row.requiresSystem)) fault('requiresSystem names an unknown system.');
    if (!Array.isArray(row.steps) || row.steps.length > 16) { fault('steps must be a list of at most 16 steps.'); return out; }
    const council = FB.councilEffectTargets || {};
    const balance = data.balance || {};
    function amount(value, label) {
      if (typeof value === 'number') {
        if (!isFinite(value) || Math.abs(value) > 100000) fault(label + ' must be a number from -100000 to 100000.');
      } else if (typeof value !== 'string' || typeof balance[value] !== 'number') {
        fault(label + ' must be a number or a numeric balance key.');
      }
    }
    function flagValue(step, label) {
      if (typeof step.value !== 'boolean') fault(label + ' value must be true or false.');
    }
    function place(step, label) {
      if (!own(data.modifiers, step.modifier)) fault(label + ' names an unknown modifier.');
      if (step.at !== undefined && !own(EFFECT_PLACES, step.at)) fault(label + ' at names an unknown place.');
    }
    const checks = {
      aid:function (step, label) {
        if (step.step !== undefined ? step.step !== 1 && step.step !== -1 : step.delta === undefined) {
          fault(label + ' needs step 1 or -1, or a delta.');
        }
        if (step.delta !== undefined) amount(step.delta, label + ' delta');
      },
      scutage:flagValue,
      set_term:function (step, label) {
        flagValue(step, label);
        if (!own(EFFECT_TERMS, step.term)) fault(label + ' term names an unknown term of service.');
      },
      standing:function (step, label) {
        const select = row.institution === ESTATES ? null : own(council, step.target) ? council[step.target] : null;
        if (row.institution === ESTATES ? !own(ESTATES_TARGETS, step.target) : !select) {
          fault(label + ' target is not a target of this institution.');
        }
        if (select && select.counted) amount(step.count, label + ' count');
        if (select === council.seat && select && typeof step.role !== 'string') fault(label + ' needs a seat role.');
        if (step.source !== undefined && (typeof step.source !== 'string' || !/^[a-z][a-z0-9_]*$/.test(step.source))) {
          fault(label + ' source must be a lowercase id.');
        }
        amount(step.amount, label + ' amount');
      },
      authority:function (step, label) { amount(step.amount, label + ' amount'); },
      prestige:function (step, label) { amount(step.amount, label + ' amount'); },
      add_modifier:place,
      remove_modifier:place,
      grant_privilege:function (step, label) {
        if (!own(data.privileges, step.privilege)) fault(label + ' names an unknown privilege.');
        if (typeof step.sourceId !== 'string' || !step.sourceId) fault(label + ' needs a sourceId.');
      },
      set_law:function (step, label) {
        if (!FB.realmPolicyRoyalLevel || !FB.realmPolicyRoyalLevel(data.policies, step.law, step.level)) {
          fault(label + ' must name a level of a stored royal policy.');
        }
      },
      clear_flag:function (step, label) {
        if (typeof step.flag !== 'string' || !/^[a-z][a-z0-9_]*$/.test(step.flag)) fault(label + ' needs a lowercase flag.');
      },
      news:function (step, label) {
        if (!effectNews(step.message)) fault(label + ' names an unknown message.');
      }
    };
    row.steps.forEach(function (step, i) {
      const label = 'step ' + i;
      if (!plainRow(step) || !kinds || !own(kinds, step.kind)) { fault(label + ' has an unsupported kind.'); return; }
      if (step.when !== undefined && !own(EFFECT_WHEN, step.when)) fault(label + ' when names an unknown condition.');
      if (step.required !== undefined && typeof step.required !== 'boolean') fault(label + ' required must be true or false.');
      checks[step.kind](step, label);
    });
    return out;
  };

  FB.fns.parliament_subsidy_pay = function (state, ctx) {
    const p = state.player;
    const gold = rule(state, 'parliamentSubsidyGold') || 20;
    if (p.gold < gold || (ctx && ctx.treasuryPaid)) return false;
    if (!FB.treasuryTransfer(state, 'player', FB.treasuryCounterparty(state, p.liege), gold)) return false;
    if (ctx) ctx.treasuryPaid = true;
    adjustLiegeStanding(state, rule(state, 'parliamentSubsidyPayStanding'), 'subsidy_pay');
    FB.news(state, FB.msg('news.parliament.subsidy',
      '💰 The estates vote {liege} a war subsidy of {money:gold} — your name was spoken warmly in the hall.',
      { liege: FB.realmNameParam(state, state.realms[state.player.liege]), gold: gold }));
  };

  /* ---------- policy catalog gates ----------
     A `gate` fn returns true when the policy may be proposed, or the exact
     localized reason it cannot. Home-county checks use the player's seat
     (state.player.provinceId), the same convention as the session agenda. */
  FB.fns.parliament_gate_redress = function (state) {
    return FB.fns.parliament_redress_possible(state) ? true :
      FB.T('The {term:liege}’s aid is already at its customary minimum.');
  };
  FB.fns.parliament_gate_scutage = function (state) {
    return FB.fns.parliament_scutage_possible(state) ? true :
      FB.T('Scutage is already part of the terms of service.');
  };
  FB.fns.parliament_gate_emergency_subsidy = function (state) {
    if (!FB.isRealmAtWar(state, state.player.liege)) {
      return FB.T('An emergency subsidy can only be moved while the {term:liege} is at war.');
    }
    const gold = (rule(state, 'parliamentMotionCost') || 15) +
      (rule(state, 'parliamentSubsidyGold') || 20);
    if (state.player.gold < gold) {
      return FB.T('Requires {money:cost} for the motion and the subsidy; you have {money:current}.', {
        cost:gold, current:Math.floor(state.player.gold)
      });
    }
    return true;
  };
  FB.fns.parliament_gate_levy_relief = function (state) {
    const pid = state.player.provinceId;
    if (pid && FB.hasModifier(state, 'levy_exemption', pid)) {
      return FB.T('Your home county is already free of the levy.');
    }
    if (pid && FB.hasModifier(state, 'muster_burden', pid)) {
      return FB.T('Your home county is under an extraordinary muster; relief cannot be moved now.');
    }
    if (!FB.fns.parliament_aid_can_rise(state)) {
      return FB.T('The aid is already at its customary maximum; the estates will not trade relief for a rise that cannot be taken.');
    }
    return true;
  };
  FB.fns.parliament_gate_market_charter = function (state) {
    const pid = state.player.provinceId;
    if (pid && FB.hasModifier(state, 'market_charter', pid)) {
      return FB.T('Your home county already holds a market charter.');
    }
    if (pid && FB.hasModifier(state, 'contested_tolls', pid)) {
      return FB.T('The tolls of your home county are contested; settle that dispute first.');
    }
    return true;
  };
  FB.fns.parliament_gate_local_custom = function (state) {
    const pid = state.player.provinceId;
    if (pid && FB.hasModifier(state, 'custom_confirmed', pid)) {
      return FB.T('Your home county’s custom is already confirmed.');
    }
    return true;
  };
  FB.fns.parliament_gate_revocation_consent = function (state) {
    return FB.parliamentTerms(state).revocationConsent ?
      FB.T('The {term:liege} is already sworn to seek the estates’ consent.') : true;
  };
  FB.fns.parliament_gate_war_authorization = function (state) {
    return FB.isRealmAtWar(state, state.player.liege) ? true :
      FB.T('There is no war for the estates to authorize.');
  };
  FB.fns.parliament_gate_war_condemnation = function (state) {
    return FB.isRealmAtWar(state, state.player.liege) ? true :
      FB.T('There is no war for the estates to condemn.');
  };

  /* ---------- policy catalog effects ----------
     Every result-event option ends the pending campaign; declarative-only
     options use the generic parliament_motion_done, a row of the effect
     vocabulary like the levy relief and revocation consent outcomes. */
  FB.fns.parliament_emergency_subsidy_won = function (state, ctx) {
    FB.fns.parliament_subsidy_pay(state, ctx);
    finishPendingMotion(state, ctx || {});
  };

  function obligationPlotValid(state, ctx) {
    return !!(FB.activePlotContext &&
      FB.activePlotContext(state, 'feudal_obligation', ctx) &&
      ctx && ctx.realmId === state.player.liege &&
      ctx.institution === 'estates' && ctx.contractId === 'obl' &&
      FB.parliamentEnsure(state));
  }

  FB.fns.plot_obligation_evidence = function (state, ctx) {
    if (!obligationPlotValid(state, ctx)) {
      if (state.player.plot && state.player.plot.id === 'feudal_obligation') {
        FB.fns.plot_end(state);
      }
      return false;
    }
    state.player.flags.plot_obligation_evidence = {
      realmId:ctx.realmId,
      institution:ctx.institution,
      contractId:ctx.contractId
    };
    state.player.prestige += rule(state, 'parliamentPlotEvidencePrestige');
    FB.news(state, FB.msg('news.parliament.plot_evidence',
      '⚖ Sealed tallies give your next motion for redress greater weight in the estates.',
      {}));
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_obligation_relief = function (state, ctx) {
    if (!obligationPlotValid(state, ctx)) {
      if (state.player.plot && state.player.plot.id === 'feudal_obligation') {
        FB.fns.plot_end(state);
      }
      return false;
    }
    const aid = FB.parliamentAidAdjust(state, -1);
    adjustLiegeStanding(state, rule(state, 'parliamentPlotReliefStanding'), 'plot_relief');
    FB.news(state, FB.msg('news.parliament.plot_relief',
      '⚖ Altered service rolls reduce the aid to {pct}%, but the {term:liege} knows whose seal is missing.',
      { pct:Math.round(aid * 100) }));
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_obligation_failure = function (state, ctx) {
    const valid = obligationPlotValid(state, ctx);
    if (valid) {
      FB.parliamentAidAdjust(state, 1);
      adjustLiegeStanding(state, rule(state, 'parliamentPlotFailureStanding'), 'plot_failure');
    }
    FB.fns.plot_end(state);
    return valid;
  };

  // The shipped effect rows become event custom effects at load.
  FB.institutionEffectsChanged();
})();
