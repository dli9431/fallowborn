/* Ruler justice. Evidence grants a cause; only physical custody grants the
   power to sentence. All projections are read-only and all actors share them. */
(function () {
  'use strict';
  function num(n, fallback) { return typeof n === 'number' && isFinite(n) ? n : fallback; }
  function person(s, id) { return s.chars && s.chars[id]; }
  function live(s, id) { var c = person(s, id); return !!(c && !c.dead); }
  function cruel(c) { return FB.traitMechanic(c, 'harshJustice') > 0; }
  function realmOf(s, id) {
    if (id === s.player.charId && FB.ecclesiasticalGovernment) {
      var bound = FB.realmIdForRulerCharacter(s,id), E = FB.ecclesiasticalGovernment;
      if (bound && E.active(s,bound) && E.row(s,bound)) return bound;
    }
    return id === s.player.charId ? (FB.station.rulesRealm(s.player, s) ? 'player' : null) :
      FB.realmIdForRulerCharacter(s, id);
  }
  function ruler(s, rid) {
    return rid === 'player' ? person(s, s.player.charId) :
      FB.realmRulerCharacterSnapshot(s, rid);
  }
  function under(s, child, parent) {
    var seen = {};
    while (child && !seen[child]) {
      if (child === parent) return true;
      seen[child] = true;
      child = child === 'player' ? s.player.liege :
        s.realms[child] && s.realms[child].liege;
    }
    return false;
  }
  function location(s, id) {
    if (id === s.player.charId) {
      return s.player.travel && s.player.travel.currentId || s.player.provinceId;
    }
    var c = person(s, id);
    return c && FB.characterResidence(s, c);
  }
  function records(s) { return s.justice || {}; }
  function ensure(s) {
    var j = s.justice;
    if (!j || typeof j !== 'object' || Array.isArray(j)) j = s.justice = {};
    if (!Array.isArray(j.offenses)) j.offenses = [];
    if (!j.cooldowns || typeof j.cooldowns !== 'object' || Array.isArray(j.cooldowns)) j.cooldowns = {};
    if (!j.arbitrary || typeof j.arbitrary !== 'object' || Array.isArray(j.arbitrary)) j.arbitrary = {};
    if (!j.exiles || typeof j.exiles !== 'object' || Array.isArray(j.exiles)) j.exiles = {};
    j.nextId = Math.max(1, Math.floor(num(j.nextId, 1)));
    return j;
  }
  function authorityKey(s, id) {
    return realmOf(s, id) || (id === s.player.charId && FB.station.mayAdministerJustice(s.player, s)
      ? 'barony:' + s.player.provinceId : 'character:' + id);
  }
  function authorityMatches(s, actor, key) {
    return key === authorityKey(s, actor) || actor === s.player.charId && FB.station.mayAdministerJustice(s.player, s) &&
      key === 'barony:' + s.player.provinceId;
  }
  FB.justiceRulerEligible = function (s, id) {
    if (!s || !s.player || !live(s, id)) return false;
    var bound = realmOf(s,id), E = FB.ecclesiasticalGovernment;
    if (id === s.player.charId && bound && E && E.active(s,bound) && E.row(s,bound))
      return E.controlled(s,bound) && E.recognized(s,bound) && E.decision(s,bound,'peace').allowed &&
        FB.governments.publicAuthorityReadiness(s,bound).allowed;
    if (id === s.player.charId) return FB.station.mayAdministerJustice(s.player, s) &&
      !!(FB.governanceEligible && FB.governanceEligible(s)) ||
      FB.political.grantedCounties(s, { kind:'character', id:id }, 'peace').length > 0;
    var rid = realmOf(s, id), r = rid && s.realms[rid];
    return !!(r && r.alive && FB.realmRank.isTerritorial(r, s)) || person(s, id).role === 'lord' ||
      FB.political.grantedCounties(s, { kind:'character', id:id }, 'peace').length > 0;
  };
  FB.justiceDefenseChance = function (s,target,evidence,plea) {
    var strength = evidence ? ['suspicion','testimony','material','redhanded'].indexOf(evidence) : 0;
    return FB.clamp(0.45 + FB.skillOf(person(s,target),plea ? 'dip' : 'int') * (plea ? 0.02 : 0.025) -
      strength * (plea ? 0.10 : 0.15),0.05,0.80);
  };
  FB.justiceCounties = function (s, id) {
    if (!FB.justiceRulerEligible(s, id)) return [];
    var rid = realmOf(s, id);
    var counties = rid ? FB.realmTerritory(s, rid).slice() : [];
    if (!rid && (id === s.player.charId && FB.station.mayAdministerJustice(s.player, s) ||
        person(s, id).role === 'lord')) {
      var pid = id === s.player.charId ? s.player.provinceId : location(s, id);
      if (pid) counties.push(pid);
    }
    FB.political.grantedCounties(s, { kind:'character', id:id }, 'peace').forEach(function (pid) {
      if (counties.indexOf(pid) < 0) counties.push(pid);
    });
    return counties.sort();
  };
  // Political jurisdiction includes vassals; local popularity belongs to the holder.
  FB.justiceSupportCounties = function (s, id) {
    if (!FB.justiceRulerEligible(s, id)) return [];
    var rid = realmOf(s, id);
    return rid ? FB.realmHeldCounties(s, rid).slice().sort() : FB.justiceCounties(s, id);
  };
  /* A civil rent review uses the actual temporal court, never clerical rank. */
  FB.justiceCivilRentJurisdiction = function (s, actorId, realmId, provinceId) {
    var c = realmId && FB.realmRulerCharacterSnapshot(s,realmId);
    return !!c && c.id === actorId && live(s,actorId) &&
      !c.captive && !c.exiled && !FB.justiceCustodyOf(s,actorId) &&
      FB.governments.publicAuthorityReadiness(s,realmId).allowed &&
      FB.realmTerritory(s,realmId).indexOf(provinceId) >= 0 &&
      FB.political.power(s,{ kind:'realm',id:realmId },'peace',{ provinceId:provinceId }).allowed;
  };
  FB.justiceIndustryJurisdiction = function (s, realmId, provinceId) {
    var c = realmId === 'player' ? person(s, s.player.charId) : FB.realmRulerCharacterSnapshot(s, realmId);
    return c && !c.dead && !c.captive && !c.exiled && !FB.justiceCustodyOf(s, c.id) &&
      FB.justiceRulerEligible(s, c.id) && FB.governments.publicAuthorityReadiness(s, realmId).allowed &&
      FB.justiceCounties(s, c.id).indexOf(provinceId) >= 0 &&
      FB.political.power(s, {kind:'realm', id:realmId}, 'peace', {provinceId:provinceId}).allowed ? c.id : null;
  };
  // No repair here: a sheet must neither materialize rulers nor change saves.
  FB.justiceCustodyOf = function (s, id) {
    var rows = s.intrigue && s.intrigue.captives || [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.captiveId !== id || !live(s, id) || !live(s, row.captorId)) continue;
      if (row.source === 'judicial' && num(row.endTurn, 0) <= s.turn) return null;
      return row;
    }
    if (id !== s.player.charId || !s.player.flags.in_prison) return null;
    var legal = s.intrigue && s.intrigue.legalCustody;
    var rid = legal && legal.endTurn > s.turn ? legal.authority : null;
    var war = s.player.captiveWarId && FB.ordinaryWarById ? FB.ordinaryWarById(s, s.player.captiveWarId) : null;
    if (!rid && war) rid = war.enemy;
    var c = rid && ruler(s, rid);
    return c && !c.dead ? { captiveId:id, captorId:c.id, captorRealmId:rid,
      source:legal ? 'legacy_legal' : 'war', captureTurn:num(s.player.captiveTurn, s.turn),
      warId:war && war.id, endTurn:legal && legal.endTurn } : null;
  };
  function held(s, actor, target) {
    var row = FB.justiceCustodyOf(s, target);
    return row && row.captorId === actor ? row : null;
  }
  function caseFor(s, actor, target, id, courtKind) {
    var heldKind = (held(s, actor, target) || {}).courtKind;
    var list = records(s).offenses || [], best = null;
    for (var i = 0; i < list.length; i++) {
      var row = list[i];
      if (row.accusedId !== target || row.closed || !authorityMatches(s, actor, row.authority) ||
          id && row.id !== id) continue;
      if (row.kind === 'industry_violation' && (!FB.industryLaws || !FB.industryLaws.caseAvailable(s, row, actor))) continue;
      if (FB.religiousCases && !FB.religiousCases.caseAvailable(s,row,actor)) continue;
      var law = FB.justiceTradition(s, actor, courtKind || FB.religiousCases && FB.religiousCases.courtKind(s,row.id) || heldKind,
        { accusedId:target, otherPartyId:row.victimId }).definition;
      var evidence = law && law.justification && law.justification.evidence || [];
      if (evidence.indexOf(row.evidence) < 0) continue;
      if (!best || row.severity > best.severity || row.severity === best.severity &&
          lethalCase(row) && !lethalCase(best)) best = row;
    }
    return best;
  }
  FB.justiceOffenseFor = caseFor;
  /* ===== Court life as data: plot kinds =====
     A hostile plot's offense kind is its plot id (docs/MODDING.md, Court
     life as data: plot kinds). Its severity is the plot row's severity for
     the attempt, the table js/intrigue.js reads for hearings, held here to
     at most 3. A proven killing outranks other cases of equal severity.
     Rebellion and industry violations stay engine offenses. */
  var ENGINE_OFFENSES = { rebellion:3, industry_violation:1 };
  function plotOffense(kind) {
    return typeof kind === 'string' && FB.intriguePlotKind ? FB.intriguePlotKind(kind) : null;
  }
  function offenseKind(kind) {
    return typeof kind === 'string' && (Object.prototype.hasOwnProperty.call(ENGINE_OFFENSES, kind) ||
      !!plotOffense(kind));
  }
  function offenseSeverity(kind, successful) {
    if (Object.prototype.hasOwnProperty.call(ENGINE_OFFENSES, kind)) return ENGINE_OFFENSES[kind];
    var plot = plotOffense(kind);
    return plot ? Math.min(3, plot.severity[successful ? 'successful' : 'failed']) : 1;
  }
  function plotConduct(kind, successful) {
    var outcome = successful && plotOffense(kind);
    outcome = outcome && outcome.outcome;
    return { murderer:!!outcome && outcome.kind === 'death',
      abductor:!!outcome && outcome.kind === 'captive' };
  }
  function lethalCase(row) {
    return !!row && plotConduct(row.kind, row.successful).murderer;
  }
  /* A plot's exile outcome: a living character who rules nothing leaves
     the counties of realm rid for the nearest county outside them, under
     the same five-year record as a sentence of exile. False when no
     county lies outside. */
  FB.justiceExileFromRealm = function (s, rid, targetId) {
    var c = person(s, targetId);
    if (!c || c.dead || targetId === s.player.charId || realmOf(s, targetId) ||
        !rid || !s.realms[rid]) return false;
    var counties = FB.realmTerritory(s, rid).slice();
    var destination = counties.length && exileDestination(s, counties, location(s, targetId));
    if (!destination) return false;
    removeOffices(s, targetId);
    if (s.provChars) Object.keys(s.provChars).forEach(function (pid) {
      s.provChars[pid] = s.provChars[pid].filter(function (id) { return id !== c.id; });
    });
    c.homeProvinceId = destination;
    if (s.provChars) {
      if (!s.provChars[destination]) s.provChars[destination] = [];
      s.provChars[destination].push(c.id);
    }
    ensure(s).exiles[c.id] = { counties:counties, destination:destination, endTurn:s.turn + 1800 };
    if (FB.noteLifeEvent) FB.noteLifeEvent(s, c.id, 'exile', {});
    if (FB.invalidateSocialVisit) FB.invalidateSocialVisit(s, c.id);
    return true;
  };
  /* ===== end court life plot kinds ===== */
  FB.justiceRecordOffense = function (s, actor, target, kind, evidence, successful, victimId, sourceId) {
    if (kind === 'industry_violation' && (!FB.industryLaws ||
        !FB.industryLaws.offenseSource(s, sourceId, actor, target) || evidence !== 'material' || !successful || victimId)) return null;
    if (!FB.justiceRulerEligible(s, actor) || !live(s, target) || actor === target ||
        !offenseKind(kind) ||
        ['testimony', 'material', 'redhanded'].indexOf(evidence) < 0) return null;
    var j = ensure(s), key = authorityKey(s, actor);
    var source = sourceId || kind + ':' + target + ':' + (victimId || '') + ':' + s.turn;
    for (var i = 0; i < j.offenses.length; i++) {
      if (j.offenses[i].sourceId === source && j.offenses[i].authority === key) return j.offenses[i];
    }
    var severity = offenseSeverity(kind, successful);
    var row = { id:'justice-' + j.nextId++, sourceId:source, authority:key,
      actorId:actor, accusedId:target, victimId:victimId || null, kind:kind,
      evidence:evidence, successful:!!successful, severity:severity, turn:s.turn, closed:false };
    var victim = person(s,victimId), profession = victimId === s.player.charId ? s.player.profession : victim && victim.career && victim.career.profession;
    if (victim && ['abduction','assassination'].indexOf(kind) >= 0 && successful &&
        (FB.professionHasRole(profession,['clergy','cloister']) || victim.bishopric || victim.role === 'priest')) {
      row.clericalVictim = {faithId:victim.religion,provinceId:location(s,victimId)};
    }
    j.offenses.push(row);
    return row;
  };
  FB.justiceExposeScheme = function (s, scheme, evidence, successful) {
    var ctx = scheme.context || {}, victim = person(s, ctx.characterId);
    var actor = victim && FB.justiceRulerEligible(s, victim.id) ? victim : null;
    if (!actor && victim && FB.isHouseholdCharacter(s, victim.id) &&
        FB.justiceRulerEligible(s, s.player.charId)) actor = person(s, s.player.charId);
    if (!actor) {
      var pid = ctx.pid || victim && location(s, victim.id);
      var rid = pid && (s.holder[pid] || s.owner[pid]);
      actor = rid && (ruler(s, rid) || !scheme.repair && FB.materializeRealmRuler(s, rid));
    }
    if (!actor) return null;
    var offense = FB.justiceRecordOffense(s, actor.id, scheme.actorId || s.player.charId,
      scheme.id, evidence, successful, victim && victim.id,
      scheme.recordId || null);
    var proven = plotConduct(scheme.id, successful);
    if (offense) FB.noteConduct(s, offense.accusedId, { public:true,
      murderer:proven.murderer, abductor:proven.abductor });
    var accomplice = scheme.accomplice && scheme.accomplice.characterId;
    if (offense && live(s, accomplice)) {
      FB.justiceRecordOffense(s, actor.id, accomplice, scheme.id, evidence, successful,
        victim && victim.id, offense.sourceId + ':accomplice');
      FB.noteConduct(s, accomplice, { public:true,
        murderer:proven.murderer, abductor:proven.abductor });
    }
    return offense;
  };
  FB.justiceRecordRebellion = function (s, authorityRealm, rebelId, sourceId) {
    var a = ruler(s, authorityRealm) || FB.materializeRealmRuler(s, authorityRealm);
    return a && FB.justiceRecordOffense(s, a.id, rebelId, 'rebellion', 'redhanded', true, a.id, sourceId);
  };
  /* A concluded rising settles its rebellion cases before the courts of the
     realms it was fought against, and of their lieges: a renewed oath is the
     settlement, and won independence leaves nothing to prosecute. Other
     crimes stay open. Returns the number of cases closed. */
  FB.justiceSettleRebellion = function (s, accusedId, realmIds) {
    var j = s.justice, courts = {}, closed = 0;
    if (!j || !Array.isArray(j.offenses)) return 0;
    (realmIds || []).forEach(function (rid) {
      var seen = {};
      while (rid && !seen[rid]) {
        seen[rid] = true; courts[rid] = true;
        rid = rid === 'player' ? s.player.liege : s.realms[rid] && s.realms[rid].liege;
      }
    });
    j.offenses.forEach(function (o) {
      if (o.closed || o.kind !== 'rebellion' || o.accusedId !== accusedId || !courts[o.authority]) return;
      o.closed = true; o.settled = 'peace'; closed++;
    });
    return closed;
  };
  function available(s, id) {
    if (id === s.player.charId) return Math.max(0, num(s.player.gold, 0));
    var rid = realmOf(s, id);
    return rid ? FB.treasuryAvailable(s, rid) : Math.max(0, num(person(s, id).wealth, 0));
  }
  function transfer(s, fromId, toId, amount) {
    if (amount === 0) return true;
    var from = FB.treasuryCharacterRealm(s, fromId), to = FB.treasuryCharacterRealm(s, toId);
    if (from && from === to) return false;
    if (!FB.treasuryTransferPersonal(s, from, to, amount)) return false;
    if (!from) person(s, fromId).wealth = available(s, fromId) - amount;
    if (!to) person(s, toId).wealth = available(s, toId) + amount;
    return true;
  }
  function support(s, counties, amount) {
    var effects = [];
    counties.forEach(function (pid) {
      var before = FB.countySupportBase(s, pid);
      FB.adjustCountySupport(s, pid, amount);
      effects.push({ type:'commonVoice', pid:pid, amount:FB.countySupportBase(s, pid) - before });
    });
    return effects;
  }
  FB.justiceStandingProjection = function (s, actor, supportLoss) {
    var rid = realmOf(s, actor) || (actor === s.player.charId ? 'player' : null);
    var amount = supportLoss < 0 ? -Math.ceil(Math.abs(supportLoss) / 2) : 0;
    if (!rid || !amount) return [];
    var liege = rid === 'player' ? s.player.liege : s.realms[rid] && s.realms[rid].liege;
    return Object.keys(s.realms).sort().filter(function (other) {
      return other !== rid && s.realms[other].alive &&
        (other === liege || under(s, other, rid));
    }).map(function (other) {
      var before = FB.rulerRegard(s, other, rid);
      return { realmId:other, actorRealmId:rid, before:before,
        after:FB.clamp(before + amount, -100, 100), amount:amount };
    });
  };
  function standingPenalty(s, actor, supportLoss) {
    return FB.justiceStandingProjection(s, actor, supportLoss).map(function (row) {
      FB.adjustRulerRegard(s, row.realmId, row.actorRealmId, row.amount, 'justice:unjust_punishment');
      return { type:'justiceStanding', realmId:row.realmId, actorRealmId:row.actorRealmId,
        amount:FB.rulerRegard(s, row.realmId, row.actorRealmId) - row.before };
    });
  }
  /* Resisting a landed subordinate becomes a rising against the sovereign.
     A truce with that crown binds its courts as well, so no such arrest is
     attempted until it expires. Returns the truce expiry turn, or 0. */
  function arrestTruce(s, target, rid) {
    var rebel = target === s.player.charId ? 'player' : rid;
    var liege = rebel === 'player' ? s.player.liege : rebel && s.realms[rebel] && s.realms[rebel].liege;
    if (!liege) return 0;
    return FB.truceExpiry(s, rebel, FB.topRealm(s, liege)) || FB.truceExpiry(s, rebel, liege);
  }
  FB.justiceArrestProjection = function (s, actor, target, offenseId, courtKind) {
    courtKind = courtKind || FB.religiousCases && FB.religiousCases.courtKind(s,offenseId);
    var a = person(s, actor), t = person(s, target);
    var counties = FB.justiceCounties(s, actor), offense = caseFor(s, actor, target, offenseId, courtKind);
    var rid = realmOf(s, target), arid = realmOf(s, actor);
    var targetBaron = target === s.player.charId && FB.station.isBaron(s.player, s);
    var subordinateBaron = targetBaron && !!arid && under(s, s.player.liege, arid);
    var resistance = subordinateBaron || !!rid && !!arid && under(s, rid, arid);
    var truce = resistance ? arrestTruce(s, target, rid) : 0;
    var cooldown = (records(s).cooldowns || {})[actor + ':' + target] || 0;
    var blocker = !FB.justiceRulerEligible(s, actor) ? 'ruler' :
      !procedure(s, actor, 'arrest', courtKind, target, offenseId) ? 'procedure' :
      !t || t.dead || actor === target ? 'target' :
      FB.justiceCustodyOf(s, actor) || actor === s.player.charId && s.player.flags.in_prison ? 'confined' :
      FB.justiceCustodyOf(s, target) || target === s.player.charId && s.player.flags.in_prison ? 'already_held' :
      !FB.political.permission(s, { kind:'character', id:actor }, 'arrest',
        { provinceId:location(s, target) }).allowed ? 'outside' :
      (rid && (!arid || rid === arid || !under(s, rid, arid))) ||
      (targetBaron && !subordinateBaron) || (!arid && t && t.role === 'lord') ? 'authority' :
      truce ? 'truce' :
      cooldown > s.turn ? 'cooldown' :
      offenseId && !offense ? 'case' : null;
    return { ready:!blocker, blocker:blocker, courtKind:courtKind || 'secular', actorId:actor, targetId:target,
      offenseId:offense && offense.id, evidence:offense && offense.evidence,
      justified:!!offense, counties:counties, supportCounties:FB.justiceSupportCounties(s, actor), cooldownUntil:cooldown,
      truceUntil:truce,
      chance:a && t ? FB.clamp(0.60 + 0.02 * (FB.skillOf(a, 'mar') - FB.skillOf(t, 'int')) +
        (FB.religiousCases ? FB.religiousCases.arrestAdjustment(s,offense,actor) : 0), 0.15, 0.90) : 0,
      attemptSupport:offense ? 0 : -10, captureSupport:offense ? 0 : -10,
      resistance:resistance };
  };
  function news(s, actor, target, action, effects) {
    var a = person(s, actor), t = person(s, target);
    // Existing Chronicle selector keys are a compatibility allowlist, not dispatch.
    var legacy = ['release','pardon','ransom','fine','penance','imprisonment','exile',
      'forfeiture','monastic_exile','blinding_deposition','diya','qisas','execution'];
    if (FBDATA.justiceSentences[action] && legacy.indexOf(action) < 0) {
      FB.news(s, FB.msg('news.justice.sentence', '{ruler}: {sentence} - {target}.', {
        ruler:a ? FB.fullName(a) : '', target:t ? FB.fullName(t) : '',
        sentence:{ $data:'justiceSentence', id:action, path:'name' }
      }), { outcomeImpacts:effects || [] });
      return;
    }
    FB.news(s, FB.msg('news.justice.action', '{ruler}: {action} — {target}.', {
      ruler:a ? FB.fullName(a) : '', target:t ? FB.fullName(t) : '',
      action:FB.messageParam(FB.msg('news.justice.action_name', { forms:{ select:'value', param:'action', cases:{
        arrest:'Taken into custody', arrest_failed:'Arrest resisted', expired:'Released at the end of custody',
        escape:'Escaped custody', release:'Released', pardon:'Pardoned and released', fine:'Fined and released',
        penance:'Sentenced to public penance', imprisonment:'Sentenced to imprisonment', exile:'Exiled',
        forfeiture:'Titles and lands forfeited', monastic_exile:'Sentenced to monastic exile',
        blinding_deposition:'Blinded and deposed', diya:'Blood compensation accepted', qisas:'Executed under qisas',
        execution:'Executed', ransom:'Ransomed and released', other:'Released'
      } } }, { action:action }))
    }), { outcomeImpacts:effects || [] });
  }
  function release(s, row) {
    var list = s.intrigue && s.intrigue.captives || [];
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].captiveId === row.captiveId && list[i].captorId === row.captorId) list.splice(i, 1);
    }
    var j = ensure(s);
    if (j.pending && j.pending.targetId === row.captiveId) j.pending = null;
    if (row.captiveId === s.player.charId) {
      if (s.intrigue) { s.intrigue.legalCustody = null; s.intrigue.hearing = null; }
      delete s.player.flags.in_prison;
      delete s.player.flags.intrigue_captive;
      delete s.player.flags.intrigue_legal_custody;
      delete s.player.captiveWarId;
      delete s.player.captiveTurn;
    }
  }
  FB.justiceReleaseCustody = release;
  FB.justiceCancelCaseResponse = function (s,id) {
    if (s.justice && s.justice.pending && s.justice.pending.offenseId === id) s.justice.pending = null;
  };
  FB.justiceInitializeCaptive = function (s, row) {
    if (row.source !== 'judicial') return;
    row.authority = authorityKey(s, row.captorId);
    row.endTurn = s.turn + 90;
    row.offenseId = null; row.unjustPaid = 0;
    row.sentenced = false; row.sentenceIds = [];
  };
  function capture(s, actor, target, offenseId, unjust, courtKind) {
    var row = FB.captureIntrigue(s, actor, target, 'judicial', realmOf(s, actor));
    if (!row) return null;
    row.authority = authorityKey(s, actor);
    row.endTurn = s.turn + 90;
    row.courtKind = courtKind || 'secular';
    row.offenseId = offenseId || null;
    row.unjustPaid = unjust ? 20 : 0;
    row.sentenced = false;
    row.sentenceIds = [];
    return row;
  }
  /* ===== Revolts and descent: breakaway profiles =====
     FBDATA.breakawayProfiles (data/breakaway_profiles.js), keyed by
     government form id with the row default, says how a subject realm leaves
     its liege. docs/designs/war.md (Revolts and descent as data) gives the
     record shape. The table is compiled once per catalogue, and a table that
     holds only the plain default row changes nothing. FB.vassalRises and the
     yearly breakaway read the realm's profile: the yearly independence war
     stays in js/world.js, which asks FB.vassalBreakawayChance, and the other
     modes run after the world year. */
  var BREAKAWAY_MODES = ['independence_war', 'tributary_secession', 'fission', 'usurpation'];
  var breakawayIndex = null;
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function plainRecord(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function merged(base, patch) {
    var out = {}, k;
    for (k in base) if (has(base, k)) out[k] = base[k];
    for (k in patch) if (has(patch, k)) out[k] = patch[k];
    return out;
  }
  function countyName(pid) { return FB.world.byId[pid] ? FB.world.byId[pid].name : pid; }
  function countySteps(from) {
    var steps = {}, queue = [from], i, near, at;
    steps[from] = 0;
    for (i = 0; i < queue.length; i++) {
      at = queue[i];
      for (near in FB.world.adj[at] || {}) {
        if (steps[near] === undefined) { steps[near] = steps[at] + 1; queue.push(near); }
      }
    }
    return steps;
  }
  function breakawayRuler(s, rid) {
    var r = s.realms[rid], line = r && r.succession;
    var c = rid === 'player' ? person(s, s.player.charId) : FB.realmRulerCharacterSnapshot(s, rid);
    var member = line && line.members && line.members[line.rulerMemberId];
    return { charId:c && c.id || null,
      culture:c && c.culture || r && r.ruler && r.ruler.culture || null,
      dynasty:c && c.dyn || member && member.dyn || null };
  }
  function recognitionSources(s, rid) {
    var seen = [], chief = breakawayRuler(s, rid);
    var subjects = [{ kind:'realm', id:rid }];
    if (chief.charId) subjects.push({ kind:'character', id:chief.charId });
    subjects.forEach(function (subject) {
      FB.political.legitimacy(s, subject).forEach(function (row) {
        if (seen.indexOf(row.source) < 0) seen.push(row.source);
      });
    });
    return seen.length;
  }
  /* Each condition names its own fields, their bounds and its test. c holds
     the subject realm (rid) and its sovereign (top). */
  var BREAKAWAY_CONDITIONS = {
    capitalDistance:{ fields:{ min:[1, 1000] }, test:function (s, c, rule) {
      var steps = countySteps(s.realms[c.top].capital)[s.realms[c.rid].capital];
      return steps === undefined || steps >= rule.min;
    } },
    liegeWeakness:{ fields:{ maxStrengthRatio:[0, 1000] }, test:function (s, c, rule) {
      return FB.realmStrength(s, c.top) <= rule.maxStrengthRatio * FB.realmStrength(s, c.rid);
    } },
    legitimacy:{ fields:{ maxSources:[0, 100] }, test:function (s, c, rule) {
      return recognitionSources(s, c.top) <= rule.maxSources;
    } },
    mismatch:{ flags:['faith', 'culture'], test:function (s, c, rule) {
      return !!(rule.faith && FB.realmReligionId(s, c.rid) !== FB.realmReligionId(s, c.top) ||
        rule.culture && breakawayRuler(s, c.rid).culture !== breakawayRuler(s, c.top).culture);
    } },
    dynasticTie:{ flags:['tied'], test:function (s, c, rule) {
      var own = breakawayRuler(s, c.rid).dynasty;
      return (!!own && own === breakawayRuler(s, c.top).dynasty) === (rule.tied !== false);
    } }
  };
  function breakawayRow(id, def) {
    var row = { rowId:id, mode:def.mode || 'independence_war',
      chanceMultiplier:num(def.chanceMultiplier, 1), conditions:def.conditions || {},
      events:def.events || [], tribute:merged({ perCounty:2, years:10 }, def.tribute),
      fission:merged({ share:0.5 }, def.fission) };
    row.plain = row.mode === 'independence_war' && row.chanceMultiplier === 1 &&
      !Object.keys(row.conditions).length;
    return row;
  }
  function compileBreakaways() {
    var table = FBDATA.breakawayProfiles || null;
    if (breakawayIndex && breakawayIndex.table === table) return breakawayIndex;
    var index = { table:table, rows:{}, custom:false, yearly:false,
      revoltEvent:table && table['default'] && table['default'].revoltEvent || null };
    function note(row) {
      if (!row.plain || row.events.length) index.custom = true;
      if (row.mode !== 'independence_war') index.yearly = true;
      return row;
    }
    Object.keys(table || {}).forEach(function (id) {
      var def = table[id];
      index.rows[id] = { row:note(breakawayRow(id, def)),
        overrides:(def.overrides || []).map(function (match) {
          return { match:match, row:note(breakawayRow(id, merged(def, match))) };
        }) };
      if (id !== 'default' || index.rows[id].overrides.length) index.custom = true;
    });
    if (!index.rows['default']) index.rows['default'] = { row:breakawayRow('default', {}), overrides:[] };
    breakawayIndex = index;
    return index;
  }
  FB.breakawayProfilesReset = function () { breakawayIndex = null; };

  /* The profile of the realm's government form with its first matching
     override, or the default row's. Callers must not change the record. */
  FB.breakawayProfileFor = function (s, rid) {
    var index = compileBreakaways(), entry = index.rows['default'];
    if (!index.custom || !s || !s.realms || !s.realms[rid]) return entry.row;
    var form = FB.governments.forRealm(s, rid);
    if (form && has(index.rows, form.id)) entry = index.rows[form.id];
    if (!entry.overrides.length) return entry.row;
    var culture = breakawayRuler(s, rid).culture, faith = FB.realmReligionId(s, rid),
      era = FB.campaignEra(s);
    for (var i = 0; i < entry.overrides.length; i++) {
      var match = entry.overrides[i].match;
      if ((!match.cultures || match.cultures.indexOf(culture) >= 0) &&
          (!match.faiths || match.faiths.indexOf(faith) >= 0) &&
          (!match.eras || match.eras.indexOf(era) >= 0)) return entry.overrides[i].row;
    }
    return entry.row;
  };

  /* Pure checks of profile rows against a catalogue. */
  FB.breakawayProfileFaults = function (table, data) {
    var out = [], events = {};
    (data.events || []).forEach(function (ev) { events[ev.id] = true; });
    function bad(path, message) { out.push('breakawayProfiles.' + path + ' ' + message); }
    function fields(value, allowed, path) {
      if (!plainRecord(value)) { bad(path, 'must be an object.'); return false; }
      Object.keys(value).forEach(function (key) {
        if (allowed.indexOf(key) < 0) bad(path + '.' + key, 'is not a supported field.');
      });
      return true;
    }
    function ids(value, path, known) {
      if (!Array.isArray(value) || !value.length || value.some(function (id, i) {
        return typeof id !== 'string' || !has(known, id) || value.indexOf(id) !== i;
      })) bad(path, 'must list known ids, each once.');
    }
    function number(value, path, min, max) {
      if (typeof value !== 'number' || !(value >= min && value <= max))
        bad(path, 'must be a number from ' + min + ' to ' + max + '.');
    }
    function conditions(value, path) {
      if (!fields(value, Object.keys(BREAKAWAY_CONDITIONS), path)) return;
      Object.keys(value).forEach(function (id) {
        if (!has(BREAKAWAY_CONDITIONS, id)) return;
        var spec = BREAKAWAY_CONDITIONS[id], rule = value[id], at = path + '.' + id;
        var own = Object.keys(spec.fields || {}), flags = spec.flags || [];
        if (!fields(rule, own.concat(flags, ['chanceMultiplier', 'required']), at)) return;
        own.forEach(function (key) {
          number(rule[key], at + '.' + key, spec.fields[key][0], spec.fields[key][1]);
        });
        flags.concat(['required']).forEach(function (key) {
          if (rule[key] !== undefined && typeof rule[key] !== 'boolean')
            bad(at + '.' + key, 'must be true or false.');
        });
        if (id === 'mismatch' && !rule.faith && !rule.culture) bad(at, 'must compare faith or culture.');
        if (rule.chanceMultiplier !== undefined)
          number(rule.chanceMultiplier, at + '.chanceMultiplier', 0, 100);
      });
    }
    var SHARED = ['mode', 'chanceMultiplier', 'conditions', 'events', 'tribute', 'fission'];
    function row(value, path) {
      if (value.mode !== undefined && BREAKAWAY_MODES.indexOf(value.mode) < 0)
        bad(path + '.mode', 'must be one of ' + BREAKAWAY_MODES.join(', ') + '.');
      if (value.chanceMultiplier !== undefined)
        number(value.chanceMultiplier, path + '.chanceMultiplier', 0, 100);
      if (value.conditions !== undefined) conditions(value.conditions, path + '.conditions');
      if (value.events !== undefined) ids(value.events, path + '.events', events);
      if (value.tribute !== undefined && fields(value.tribute, ['perCounty', 'years'], path + '.tribute')) {
        if (value.tribute.perCounty !== undefined)
          number(value.tribute.perCounty, path + '.tribute.perCounty', 0, 1000);
        var years = value.tribute.years;
        if (years !== undefined && !(Number.isInteger(years) && years >= 1 && years <= 100))
          bad(path + '.tribute.years', 'must be a whole number from 1 to 100.');
      }
      if (value.fission !== undefined && fields(value.fission, ['share'], path + '.fission'))
        number(value.fission.share, path + '.fission.share', 0.05, 0.95);
    }
    if (!plainRecord(table)) return ['breakawayProfiles must be an object.'];
    Object.keys(table).forEach(function (id) {
      var value = table[id];
      if (id !== 'default' && !has(data.governmentForms || {}, id))
        bad(id, 'must be default or a government form id.');
      if (!fields(value, SHARED.concat(['overrides'], id === 'default' ? ['revoltEvent'] : []), id)) return;
      row(value, id);
      if (value.revoltEvent !== undefined && !has(events, value.revoltEvent))
        bad(id + '.revoltEvent', 'must be a known event id.');
      if (value.overrides === undefined) return;
      if (!Array.isArray(value.overrides)) { bad(id + '.overrides', 'must be a list.'); return; }
      value.overrides.forEach(function (match, i) {
        var at = id + '.overrides.' + i;
        if (!fields(match, SHARED.concat(['cultures', 'faiths', 'eras']), at)) return;
        if (!match.cultures && !match.faiths && !match.eras) bad(at, 'must name cultures, faiths or eras.');
        if (match.cultures !== undefined) ids(match.cultures, at + '.cultures', data.cultures || {});
        if (match.faiths !== undefined) ids(match.faiths, at + '.faiths', data.religions || {});
        if (match.eras !== undefined) ids(match.eras, at + '.eras', data.eras || {});
        row(match, at);
      });
    });
    return out;
  };

  var ordinaryBreakawayChance = FB.vassalBreakawayChance;
  /* The yearly chance this subject realm leaves, whatever its profile's mode. */
  FB.breakawayChanceFor = function (s, rid) {
    var base = ordinaryBreakawayChance(s, rid), profile = FB.breakawayProfileFor(s, rid);
    var r = s && s.realms && s.realms[rid];
    if (profile.plain || !r || !r.alive || !r.liege) return base;
    var c = { rid:rid, top:FB.topRealm(s, rid) }, factor = profile.chanceMultiplier;
    if (!s.realms[c.top] || c.top === rid) return base;
    for (var id in profile.conditions) {
      var rule = profile.conditions[id];
      if (BREAKAWAY_CONDITIONS[id].test(s, c, rule)) factor *= num(rule.chanceMultiplier, 1);
      else if (rule.required) return 0;
    }
    return FB.clamp(base * factor, 0, 1);
  };
  // js/world.js fights only independence wars, so other modes never pass there.
  FB.vassalBreakawayChance = function (s, rid) {
    return FB.breakawayProfileFor(s, rid).mode === 'independence_war'
      ? FB.breakawayChanceFor(s, rid) : 0;
  };

  function leaveLiege(s, rid, top, territory) {
    s.realms[rid].liege = null;
    territory.forEach(function (pid) { s.owner[pid] = rid; });
    FB.invalidateRealmCache();
    if (FB.mergeRealmTech) FB.mergeRealmTech(s, rid, top);
  }
  function rejoinLiege(s, rid, liege, top) {
    s.realms[rid].liege = liege;
    for (var pid in s.owner) if (s.owner[pid] === rid) s.owner[pid] = top;
    FB.invalidateRealmCache();
  }
  function breakawayNews(s, rid, top, message) {
    if (top === FB.playerRealmId(s) || rid === s.player.liege || FB.game.observe) FB.news(s, message);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
  }

  /* The subject leaves in peace and owes a seasonal payment, held in the
     ordinary service contract ledger: it is paid each season, lapses at
     either ruler's death and is breached when it cannot be paid. */
  function tributarySecession(s, rid, profile) {
    var top = FB.topRealm(s, rid), territory = FB.realmTerritory(s, rid).slice();
    if (!s.authority || !s.authority.contracts) return false;
    var years = profile.tribute.years;
    var terms = { patronRealmId:rid, federateRealmId:top,
      payPerSeason:Math.round(profile.tribute.perCounty * territory.length),
      endTurn:s.turn + years * 360 };
    if (!FB.political.contractQuote(s, terms).allowed) return false;
    leaveLiege(s, rid, top, territory);
    var offer = FB.authorityOfferContract(s, terms);
    if (offer) {
      FB.authorityConsentContract(s, offer.id, rid);
      FB.authorityConsentContract(s, offer.id, top);
    }
    s.truces = s.truces || {};
    var key = JSON.stringify([rid, top].sort());
    s.truces[key] = Math.max(Number(s.truces[key]) || 0, terms.endTurn);
    breakawayNews(s, rid, top, FB.msg('news.world.tribute_secession',
      '🕊 {realm} leaves {liege} and owes {money:amount} each season in tribute for {years} years.',
      { realm:FB.realmNameParam(s, s.realms[rid]), liege:FB.realmNameParam(s, s.realms[top]),
        amount:terms.payPerSeason, years:years }));
    return true;
  }

  /* A kinsman of the ruler takes the outlying share of the realm and goes his
     own way. The rest stays with its ruler and liege. */
  function fissionShare(s, rid, share) {
    var r = s.realms[rid], top = FB.topRealm(s, rid), steps = countySteps(r.capital);
    function far(unit) {
      return unit.counties.reduce(function (best, pid) {
        return Math.max(best, steps[pid] === undefined ? 100000 : steps[pid]);
      }, 0);
    }
    function outward(a, b) { return far(b) - far(a) || (a.id < b.id ? -1 : 1); }
    var direct = FB.realmHeldCounties(s, rid).filter(function (pid) {
      return pid !== r.capital && s.owner[pid] === top;
    }).map(function (pid) { return { id:pid, county:pid, counties:[pid] }; }).sort(outward);
    if (!direct.length) return null;
    var subjects = FB.realmDirectVassals(s, rid).filter(function (vid) { return vid !== 'player'; })
      .map(function (vid) {
        return { id:vid, vassal:vid, counties:FB.realmTerritory(s, vid).slice() };
      }).filter(function (unit) {
        return unit.counties.length && unit.counties.indexOf(r.capital) < 0;
      });
    var want = Math.max(1, Math.floor(FB.realmTerritory(s, rid).length * share));
    var taken = [direct[0]], count = 1;
    direct.slice(1).concat(subjects).sort(outward).forEach(function (unit) {
      if (count + unit.counties.length > want) return;
      taken.push(unit);
      count += unit.counties.length;
    });
    return { seat:direct[0].county, units:taken };
  }
  function fissionKin(s, rid) {
    var family = FB.ensureRealmSuccession(s, rid);
    var order = family && family.order || [];
    for (var i = 0; i < order.length; i++) {
      var member = family.members[order[i]], c = member && member.charId && s.chars[member.charId];
      if (!member || member.alive === false || member.branchRef ||
          order[i] === family.rulerMemberId || s.date.year - member.born < 16) continue;
      if (c && (c.dead || c.id === s.player.charId || FB.isReigningRealmRuler(s, c))) continue;
      return order[i];
    }
    return null;
  }
  function realmFission(s, rid, profile) {
    var r = s.realms[rid], top = FB.topRealm(s, rid);
    var plan = fissionShare(s, rid, profile.fission.share);
    var memberId = plan && fissionKin(s, rid);
    var c = memberId && FB.materializeRoyalMember(s, rid, memberId);
    if (!c || c.dead) return false;
    var n = 1;
    while (s.realms['kin_' + rid + '_' + n]) n++;
    var id = 'kin_' + rid + '_' + n, rank = Math.max(1, (r.rank || 1) - 1);
    var spec = { id:id, capital:plan.seat, rank:rank, liege:r.liege,
      culture:c.culture, religion:c.religion };
    if (rank > 1) spec.nameStyle = { kind:'duchy', place:countyName(plan.seat) };
    else spec.name = countyName(plan.seat);
    var made = FB.makeVassalRealm(s, spec);
    FB.assignRealmRulerCharacter(s, id, c.id);
    var identity = FB.political.governingIdentity(s, rid);
    if (identity) {
      FB.authoritySetGovernment(s, id, identity.formId);
      if (identity.declared) FB.authoritySetIdentity(s, id, identity);
    }
    var home = false;
    plan.units.forEach(function (unit) {
      if (unit.vassal) s.realms[unit.vassal].liege = id;
      else s.holder[unit.county] = id;
      unit.counties.forEach(function (pid) {
        s.owner[pid] = id;
        if (pid === s.player.provinceId) home = true;
      });
    });
    made.liege = null;
    FB.invalidateRealmCache();
    if (FB.mergeRealmTech) FB.mergeRealmTech(s, id, top);
    if (home && s.player.liege === rid) FB.changePlayerLiege(s, id, 'realm:fission');
    if (home) FB.syncHomeCountyLord(s);
    breakawayNews(s, rid, top, FB.msg('news.world.fission',
      '🌿 {name} takes a share of {realm} and goes their own way.',
      { name:c.name, realm:FB.realmNameParam(s, r) }));
    return true;
  }

  /* The rebel claims the sovereign's title and marches on the seat. A won war
     makes the sovereign and its direct subjects answer to the rebel; a failed
     claim returns the rebel to fealty. */
  function usurpation(s, rid, rebelId) {
    var r = s.realms[rid], top = FB.topRealm(s, rid), formerLiege = r.liege;
    if (!s.realms[top]) return false;
    leaveLiege(s, rid, top, FB.realmTerritory(s, rid).slice());
    var seat = s.realms[top].capital;
    if (s.owner[seat] !== top) seat = Object.keys(s.owner).filter(function (pid) {
      return s.owner[pid] === top;
    }).sort()[0];
    var cause = { type:'claims', target:seat, usurpation:{ claimant:rid, liege:top,
      from:formerLiege, rebelCharId:rebelId || null } };
    var war = null;
    if (seat && top === 'player') {
      war = FB.registerOrdinaryWar(s, 'player', { enemy:rid, target:seat, wins:0, losses:0,
        seasons:0, defending:true, legacy:false, casus:cause });
      if (war) FB.withOrdinaryWar(s, war.id, function () {
        FB.warFooting(s);
        FB.announcePlayerDefense(s);
      });
    } else if (seat) {
      war = FB.registerOrdinaryWar(s, rid, { enemy:top, target:seat, years:0, captures:0,
        casus:cause });
    }
    if (!war) { rejoinLiege(s, rid, formerLiege, top); return false; }
    breakawayNews(s, rid, top, FB.msg('news.world.usurpation',
      '⚔ {realm} claims the title of {liege} and marches on {county}.',
      { realm:FB.realmNameParam(s, r), liege:FB.realmNameParam(s, s.realms[top]),
        county:countyName(seat) }));
    return true;
  }
  function passTitle(s, old, realm) {
    var style = old.nameStyle;
    if (old.titleKind) {
      realm.titleKind = old.titleKind; realm.titleId = old.titleId;
      delete old.titleKind; delete old.titleId;
    }
    if (style) {
      realm.nameStyle = { kind:style.kind, place:style.place };
      FB.bindRealmName(s, realm);
    } else realm.name = old.name;
    old.nameStyle = { kind:'duchy', place:countyName(old.capital) };
    FB.bindRealmName(s, old);
  }
  function takeTitle(s, claim) {
    var winner = claim.claimant, loser = claim.liege;
    var realm = s.realms[winner], old = s.realms[loser];
    Object.keys(s.realms).forEach(function (id) {
      var subject = s.realms[id];
      if (id !== winner && id !== 'player' && subject.alive && subject.liege === loser) subject.liege = winner;
    });
    if (s.player.liege === loser) FB.changePlayerLiege(s, winner, 'war:usurpation');
    for (var pid in s.owner) if (s.owner[pid] === loser) s.owner[pid] = winner;
    if (old && old.alive) {
      if (loser === 'player') FB.changePlayerLiege(s, winner, 'war:usurpation');
      else {
        var rank = Math.max(old.rank || 1, realm.rank || 1);
        passTitle(s, old, realm);
        realm.rank = rank;
        old.rank = Math.max(1, rank - 1);
        old.liege = winner;
      }
    }
    FB.invalidateRealmCache();
    if (FB.mergeRealmTech) FB.mergeRealmTech(s, winner, loser);
    if (old) breakawayNews(s, winner, loser, FB.msg('news.world.usurpation_won',
      '👑 {realm} takes the title from {liege}, who now answers to it.',
      { realm:FB.realmNameParam(s, realm), liege:FB.realmNameParam(s, old) }));
  }
  function failTitle(s, claim) {
    var rid = claim.claimant, top = claim.liege, sovereign = s.realms[top];
    if (!sovereign || !sovereign.alive || sovereign.liege) return;
    var back = claim.from && s.realms[claim.from] && s.realms[claim.from].alive &&
      FB.topRealm(s, claim.from) === top ? claim.from : top;
    rejoinLiege(s, rid, back, top);
    if (claim.rebelCharId && FB.justiceRecordRebellion)
      FB.justiceRecordRebellion(s, top, claim.rebelCharId, 'usurpation:' + rid + ':' + s.turn);
    breakawayNews(s, rid, top, FB.msg('news.world.usurpation_failed',
      '🛡 The claim of {realm} against {liege} fails, and it returns to fealty.',
      { realm:FB.realmNameParam(s, s.realms[rid]), liege:FB.realmNameParam(s, sovereign) }));
  }
  var concludeBreakawayWar = FB.concludeOrdinaryWar;
  FB.concludeOrdinaryWar = function (s, owner, war, invalid) {
    var result = concludeBreakawayWar.apply(this, arguments);
    var claim = war && war.casus && war.casus.usurpation;
    if (claim && !claim.settled) {
      claim.settled = true;
      var rebel = s.realms[claim.claimant];
      if (!invalid && rebel && rebel.alive && !rebel.liege && war.attacker === claim.claimant) {
        if (war.result === 'victory') takeTitle(s, claim);
        else if (war.result === 'white_peace' || war.result === 'defeat') failTitle(s, claim);
      }
    }
    return result;
  };

  function breakAway(s, rid, profile, rebelId) {
    if (profile.mode === 'tributary_secession') return tributarySecession(s, rid, profile);
    if (profile.mode === 'fission') return realmFission(s, rid, profile);
    if (profile.mode === 'usurpation') return usurpation(s, rid, rebelId);
    return false;
  }
  /* The yearly pass for the modes that are not an independence war, behind
     the same gates as the one in js/world.js. Returns how many left. */
  FB.breakawayYear = function (s) {
    if (!compileBreakaways().yearly) return 0;
    var done = 0;
    Object.keys(s.realms).forEach(function (rid) {
      var r = s.realms[rid];
      if (!r || !r.alive || !r.liege || rid === 'player') return;
      var profile = FB.breakawayProfileFor(s, rid);
      if (profile.mode === 'independence_war') return;
      if (FB.intrigueRealmRulerCaptive && FB.intrigueRealmRulerCaptive(s, rid)) return;
      var top = FB.topRealm(s, rid);
      if (top === rid || FB.isRealmAtWar(s, top)) return;
      if (FB.truceExpiry(s, rid, top) || FB.truceExpiry(s, rid, r.liege)) return;
      if (!FB.chance(FB.breakawayChanceFor(s, rid))) return;
      if (FB.realmTerritory(s, rid).length < 3 || FB.realmStrength(s, top) < 8) return;
      var rebel = profile.mode === 'usurpation' &&
        (FB.realmRulerCharacterSnapshot(s, rid) || FB.materializeRealmRuler(s, rid));
      if (breakAway(s, rid, profile, rebel && rebel.id)) done++;
    });
    return done;
  };
  var breakawayWorldYear = FB.worldTick;
  FB.worldTick = function (s) {
    var result = breakawayWorldYear.apply(this, arguments);
    FB.breakawayYear(s);
    return result;
  };

  /* Where the default row's revolt event is gated off, the subject's own
     profile supplies the event. */
  var queueBreakawayEvent = FB.queueEvent;
  FB.queueEvent = function (s, id, ctx) {
    var item = queueBreakawayEvent.apply(this, arguments);
    if (item || !ctx || !ctx.rid || id !== compileBreakaways().revoltEvent) return item;
    var events = FB.breakawayProfileFor(s, ctx.rid).events;
    for (var i = 0; i < events.length && !item; i++) item = queueBreakawayEvent.call(this, s, events[i], ctx);
    return item;
  };

  /* A vassal realm renounces its lords and fights the sovereign for its
     independence. The caller gives the reason and records the offense. A
     profile may instead secede for tribute or claim the sovereign's title; a
     rising answers an act against this realm, so a fission profile still
     fights. */
  FB.vassalRises = function (s, rid, rebelId) {
    var r = s.realms[rid], territory = FB.realmTerritory(s, rid).slice();
    var top = FB.topRealm(s, rid), formerLiege = r.liege;
    if (FB.ordinaryWarBetween(s, rid, top)) return false;
    var profile = FB.breakawayProfileFor(s, rid);
    if (formerLiege && (profile.mode === 'tributary_secession' || profile.mode === 'usurpation') &&
        breakAway(s, rid, profile, rebelId)) return true;
    r.liege = null;
    territory.forEach(function (pid) { s.owner[pid] = rid; });
    FB.invalidateRealmCache();
    if (FB.mergeRealmTech) FB.mergeRealmTech(s, rid, top);
    if (top === 'player') {
      FB.registerOrdinaryWar(s, 'player', { enemy:rid, target:null, wins:0, losses:0,
        seasons:0, defending:true, casus:{ type:'independence', rebel:rid,
          formerLiege:formerLiege, rebelCharId:rebelId } });
      FB.warFooting(s);
      FB.announcePlayerDefense(s);
    } else if (s.realms[top]) {
      FB.registerOrdinaryWar(s, top, { enemy:rid, years:0, captures:0,
        casus:{ type:'independence', rebel:rid, formerLiege:formerLiege, rebelCharId:rebelId } });
    }
    return true;
  };
  /* ===== end breakaway profiles ===== */
  function resist(s, p) {
    if (!p.resistance) return;
    var rid = realmOf(s, p.targetId), arid = realmOf(s, p.actorId);
    if (p.targetId === s.player.charId) {
      if (FB.fns.attainder_resist) FB.fns.attainder_resist(s);
    } else if (rid && arid && !FB.vassalRises(s, rid, p.targetId)) return;
    FB.justiceRecordOffense(s, p.actorId, p.targetId, 'rebellion', 'redhanded', true,
      p.actorId, 'arrest-resistance:' + p.actorId + ':' + p.targetId + ':' + s.turn);
  }
  function arrestNow(s, p, submit) {
    var j = ensure(s);
    if (!p.ready) return { ok:false, blocker:p.blocker };
    var effects = support(s, p.supportCounties, p.attemptSupport).concat(standingPenalty(s, p.actorId, p.attemptSupport));
    var caught = submit || FB.chance(p.chance);
    if (caught) {
      var row = capture(s, p.actorId, p.targetId, p.offenseId, !p.justified, p.courtKind);
      if (!row) return { ok:false, blocker:'already_held' };
      effects = effects.concat(support(s, p.supportCounties, p.captureSupport), standingPenalty(s, p.actorId, p.captureSupport));
      news(s, p.actorId, p.targetId, 'arrest', effects);
    } else {
      j.cooldowns[p.actorId + ':' + p.targetId] = s.turn + 90;
      resist(s, p);
      news(s, p.actorId, p.targetId, 'arrest_failed', effects);
    }
    return { ok:true, captured:caught, impacts:effects };
  }
  function queue(s, actor, target, kind, offenseId, sentence, courtKind) {
    courtKind = courtKind || (held(s, actor, target) || {}).courtKind || 'secular';
    if (kind === 'sentence' && !sentence) return false;
    var def = FBDATA.justiceSentences[sentence];
    var required = kind === 'arrest' ? 'arrest' : def && def.kind === 'ransom' ? 'ransom' :
      def && def.forgive ? 'pardon' : def && def.kind === 'pardon' ? null : 'hearing';
    if (required && !procedure(s, actor, required, courtKind, target, offenseId)) return false;
    var j = ensure(s);
    if (j.pending) return false;
    j.pending = { id:'justice-response-' + j.nextId++, kind:kind, actorId:actor,
      targetId:target, offenseId:offenseId || null, sentence:sentence || null,
      generation:s.generation, courtKind:courtKind };
    j.pending.review = responseReview(s, j.pending);
    FB.queueLifecycleEvents(s, kind === 'arrest' ? 'justice_arrest' : 'justice_hearing', {
      justiceId:j.pending.id, studentId:actor, sentence:sentence || null
    });
    return true;
  }
  FB.justiceAttemptArrest = function (s, actor, target, offenseId, courtKind) {
    var p = FB.justiceArrestProjection(s, actor, target, offenseId, courtKind);
    if (!p.ready) return { ok:false, blocker:p.blocker };
    if (target === s.player.charId && actor !== target && !(FB.game && FB.game.observe)) {
      return { ok:queue(s, actor, target, 'arrest', p.offenseId, null, p.courtKind), pending:true };
    }
    return arrestNow(s, p, false);
  };
  /* An explicit defendant submission still requires the same lawful process. */
  FB.justiceSubmitToCourt = function (s, actor, target, offenseId, courtKind) {
    var p = FB.justiceArrestProjection(s,actor,target,offenseId,courtKind);
    return p.ready ? arrestNow(s,p,true) : {ok:false,blocker:p.blocker};
  };
  /* A named delegated fief is the only asset supported by this adapter. It does
     not invoke the broad title-forfeiture sentence or touch private enterprises. */
  FB.justiceConfiscateSettlement = function (s, actor, target, offenseId, asset) {
    var r = FB.religiousCases && FB.religiousCases.recordForOffense(s,offenseId);
    var q = r && FB.religiousCases.quote(s,r.profileId,offenseId,actor,'confiscate');
    if (!q || !q.allowed || JSON.stringify(r.asset) !== JSON.stringify(asset)) return false;
    return FB.forfeitSettlementLordship(s,asset.provinceId,asset.settlement,target,asset.recipientRealmId,asset.grant);
  };
  // Secular government declarations precede faith. Religious courts use faith only.
  FB.justiceTradition = function (s, actor, courtKind, parties) {
    var c = person(s, actor), rid = realmOf(s, actor);
    if (!c) return { id:null, definition:null, source:null };
    var id = FB.faithValue(s, c.religion, 'legalTradition').value || FBDATA.faithDefaults.legalTradition, source = 'faith';
    if (courtKind !== 'religious') {
      // A court that is changing its religion keeps the old law until that step ends.
      var changing = rid && FB.courtChanges.lawFaith(s, rid);
      if (changing) id = FB.faithValue(s, changing, 'legalTradition').value || FBDATA.faithDefaults.legalTradition;
      var formId = FB.station.context(c, s).formId;
      var government = FBDATA.governmentForms[formId];
      var declaration = government && government.legalTradition;
      var secular = typeof declaration === 'string' ? declaration : declaration &&
        (declaration.realms && declaration.realms[rid] ||
         declaration.cultures && declaration.cultures[c.culture] || declaration.default);
      if (secular && secular !== 'faith') { id = secular; source = 'government'; }
      var identityRealm = rid || (parties && parties.accusedId &&
        FB.settlementCountyHolder(s, location(s, parties.accusedId)));
      var identity = identityRealm && FB.political.governingIdentity(s, identityRealm);
      if (identity && identity.legalIdentityId) {
        id = identity.legalIdentityId; source = 'elite';
        var law = FBDATA.legalTraditions[id], jurisdiction = law && law.jurisdiction;
        var accused = parties && person(s, parties.accusedId);
        var other = parties && person(s, parties.otherPartyId);
        if (jurisdiction && accused && identity.justicePolicy === 'personal') {
          var first = jurisdiction.cultures[accused.culture];
          var second = other && jurisdiction.cultures[other.culture];
          if (other && first !== second) {
            id = jurisdiction.mixed; source = 'mixed';
          } else if (first) { id = first; source = 'personal'; }
        }
      }
    }
    return { id:id, definition:Object.prototype.hasOwnProperty.call(FBDATA.legalTraditions, id) ?
      FBDATA.legalTraditions[id] : null, source:source,
      assessorId:source === 'mixed' && jurisdiction ? jurisdiction.assessor || null : null };
  };
  FB.validateLegalTraditions = function (tables, sentences, forms) {
    tables = tables || FBDATA.legalTraditions;
    sentences = sentences || FBDATA.justiceSentences;
    forms = forms || FBDATA.governmentForms;
    var errors = [], kinds = ['custody','fine','penance','corporal','exile','death','pardon','ransom','forfeiture'];
    function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function fault(path) { errors.push(FB.T('Invalid legal definition {id}.', { id:path })); }
    function integer(n, min, max) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && n >= min && n <= max; }
    function reference(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(tables, id); }
    if (!plain(tables) || !plain(sentences) || !plain(forms)) { fault('tables'); return errors; }
    Object.keys(sentences).forEach(function (id) {
      var d = sentences[id];
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !plain(d) || kinds.indexOf(d.kind) < 0 ||
          typeof d.name !== 'string' || !d.name || typeof d.desc !== 'string' ||
          !integer(d.level, 0, 3) || typeof d.penalty !== 'number' || !isFinite(d.penalty) || d.penalty < 0) { fault('sentence.' + id); return; }
      ['termDays','extensionWindow','pietyCost','prestigeCost'].forEach(function (key) {
        if (d[key] !== undefined && !integer(d[key], key === 'termDays' ? 1 : 0, 100000)) fault('sentence.' + id + '.' + key);
      });
      ['closesCase','forgive'].forEach(function (key) {
        if (d[key] !== undefined && typeof d[key] !== 'boolean') fault('sentence.' + id + '.' + key);
      });
      if (d.forgive && d.kind !== 'pardon' || d.careerRole !== undefined &&
          (d.kind !== 'exile' || typeof d.careerRole !== 'string' || !FB.roleCareer(d.careerRole))) fault('sentence.' + id);
    });
    Object.keys(tables).forEach(function (id) {
      var t = tables[id], seen = Object.create(null);
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !plain(t) || typeof t.name !== 'string' || !t.name ||
          !Array.isArray(t.sentences) || !t.sentences.length || !plain(t.procedures) ||
          !plain(t.justification) || !plain(t.ai)) { fault(id); return; }
      t.sentences.forEach(function (sid) {
        if (typeof sid !== 'string' || !Object.prototype.hasOwnProperty.call(sentences, sid) || seen[sid]) fault(id + '.sentences');
        seen[sid] = true;
      });
      ['arrest','hearing','ransom','pardon'].forEach(function (key) {
        if (typeof t.procedures[key] !== 'boolean') fault(id + '.procedures.' + key);
      });
      ['compensationMaxSeverity','penanceMaxSeverity'].forEach(function (key) {
        if (!integer(t.procedures[key], 0, 3)) fault(id + '.procedures.' + key);
      });
      var e = t.justification.evidence;
      if (!Array.isArray(e) || !e.length || e.some(function (value) {
        return ['testimony','material','redhanded'].indexOf(value) < 0;
      })) fault(id + '.justification.evidence');
      var rules = t.justification.sentences;
      if (rules !== undefined && !plain(rules)) fault(id + '.justification.sentences');
      else Object.keys(rules || {}).forEach(function (sid) {
        var rule = rules[sid];
        if (!seen[sid] || !plain(rule)) { fault(id + '.justification.' + sid); return; }
        if (rule.level !== undefined && !integer(rule.level, 0, 3) ||
            rule.successful !== undefined && typeof rule.successful !== 'boolean' ||
            rule.offenseKinds !== undefined && (!Array.isArray(rule.offenseKinds) || !rule.offenseKinds.length ||
              rule.offenseKinds.some(function (value) {
                return !offenseKind(value);
              }))) fault(id + '.justification.' + sid);
      });
      ['minor','serious','severe','arbitrary','excessive'].forEach(function (band) {
        if (!Array.isArray(t.ai[band]) || t.ai[band].some(function (sid) { return !seen[sid]; })) fault(id + '.ai.' + band);
      });
      if (t.jurisdiction !== undefined) {
        var j = t.jurisdiction;
        if (!plain(j) || !plain(j.cultures) || !reference(j.mixed) ||
            j.assessor !== undefined && !reference(j.assessor)) fault(id + '.jurisdiction');
        else Object.keys(j.cultures).forEach(function (culture) {
          if (!Object.prototype.hasOwnProperty.call(FBDATA.cultures, culture) ||
              !reference(j.cultures[culture])) fault(id + '.jurisdiction.' + culture);
        });
      }
    });
    Object.keys(forms).forEach(function (id) {
      var declaration = forms[id] && forms[id].legalTradition;
      if (declaration === undefined) return; // Older forms intentionally inherit faith.
      if (typeof declaration === 'string') { if (declaration !== 'faith' && !reference(declaration)) fault('government.' + id); return; }
      if (!plain(declaration) || declaration.default !== 'faith' && !reference(declaration.default)) { fault('government.' + id); return; }
      ['cultures','realms'].forEach(function (key) {
        var values = declaration[key];
        if (values === undefined) return;
        if (!plain(values)) { fault('government.' + id + '.' + key); return; }
        Object.keys(values).forEach(function (value) { if (!reference(values[value])) fault('government.' + id + '.' + key + '.' + value); });
      });
    });
    return errors;
  };
  function courtParties(s, actor, target, offenseId, courtKind) {
    var best = caseFor(s, actor, target, offenseId, courtKind);
    return { accusedId:target, otherPartyId:best && best.victimId };
  }
  function tradition(s, actor, courtKind, target, offenseId) {
    return FB.justiceTradition(s, actor, courtKind, courtParties(s, actor, target, offenseId, courtKind)).definition;
  }
  function kind(id) { return FBDATA.justiceSentences[id] && FBDATA.justiceSentences[id].kind; }
  function sentenceAllowed(t, id, offense) {
    if (!t || t.sentences.indexOf(id) < 0) return false;
    var rule = t.justification && t.justification.sentences && t.justification.sentences[id];
    return !rule || !rule.offenseKinds && rule.successful === undefined ||
      !!(offense && (!rule.offenseKinds || rule.offenseKinds.indexOf(offense.kind) >= 0) &&
      (rule.successful === undefined || rule.successful === offense.successful));
  }
  function procedure(s, actor, name, courtKind, target, offenseId) {
    var t = tradition(s, actor, courtKind, target, offenseId);
    return !!(t && t.procedures && t.procedures[name]);
  }
  function sentenceOfKind(s, actor, target, wanted, offenseId, courtKind) {
    var t = tradition(s, actor, courtKind, target, offenseId);
    var ids = t && t.sentences || [];
    for (var i = 0; i < ids.length; i++) if (kind(ids[i]) === wanted &&
        FB.justicePunishmentProjection(s, actor, target, ids[i], offenseId, courtKind).ready) return ids[i];
    return null;
  }
  function exileDestination(s, counties, origin) {
    var queue = origin ? [origin] : counties.slice(), seen = {};
    for (var i = 0; i < queue.length; i++) {
      var pid = queue[i];
      if (seen[pid]) continue;
      seen[pid] = true;
      if (counties.indexOf(pid) < 0 && s.owner[pid] && !FB.world.byId[pid].wasteland) return pid;
      Object.keys(FB.world.adj[pid] || {}).sort().forEach(function (next) {
        if (!seen[next]) queue.push(next);
      });
    }
    return null;
  }
  FB.justicePunishmentProjection = function (s, actor, target, sentence, offenseId, courtKind) {
    courtKind = courtKind || FB.religiousCases && FB.religiousCases.courtKind(s,offenseId || (held(s,actor,target) || {}).offenseId) ||
      (held(s, actor, target) || {}).courtKind || 'secular';
    var def = FBDATA.justiceSentences[sentence], row = held(s, actor, target);
    var offense = caseFor(s, actor, target, offenseId, courtKind), counties = FB.justiceCounties(s, actor);
    var contextCase = offense || (records(s).offenses || []).filter(function (o) {
      return o.id === (offenseId || row && row.offenseId);
    })[0];
    var industry = FB.industryLaws && FB.industryLaws.sentenceTerms(s, contextCase);
    if (industry && industry.suspensionDays !== undefined)
      industry.suspendedUntil = Math.min(industry.lawEndTurn, s.turn + industry.suspensionDays);
    var legal = FB.justiceTradition(s, actor, courtKind, courtParties(s, actor, target, offenseId, courtKind)), t = legal.definition, sentenceKind = def && def.kind;
    var rule = t && t.justification && t.justification.sentences && t.justification.sentences[sentence];
    var level = rule && rule.level !== undefined ? rule.level : def && def.level;
    var justified = !!(def && (level === 0 || offense && offense.severity >= level));
    var rid = realmOf(s, target), arid = realmOf(s, actor);
    var localTitle = !!rid && !!arid && rid !== arid && under(s, rid, arid);
    if (target === s.player.charId && FB.station.isBaron(s.player, s)) {
      localTitle = !!arid && under(s, s.player.liege, arid) &&
        counties.indexOf(s.player.provinceId) >= 0 && actor !== target;
    }
    var regional = def && sentenceAllowed(t, sentence, offense);
    if (industry && ['fine','pardon'].indexOf(sentenceKind) < 0) regional = false;
    if (industry && sentenceKind === 'fine' && (def.closesCase === false || def.forgive)) regional = false;
    if (FB.religiousCases && contextCase && !FB.religiousCases.sentenceAllowed(s,contextCase,actor,sentence,courtKind)) regional = false;
    var needs = sentenceKind === 'ransom' ? 'ransom' : def && def.forgive ? 'pardon' :
      sentenceKind !== 'pardon' ? 'hearing' : null;
    var destination = sentenceKind === 'exile' ? exileDestination(s, counties, location(s, target)) : null;
    var pending = records(s).pending;
    var blocker = !def ? 'sentence' : !FB.justiceRulerEligible(s, actor) ? 'ruler' :
      !live(s, target) || actor === target ? 'target' :
      FB.justiceCustodyOf(s, actor) || actor === s.player.charId && s.player.flags.in_prison ? 'confined' :
      !row ? 'custody' : !regional ? 'regional' :
      industry && sentenceKind !== 'pardon' && (!offense || !FB.treasuryPublicAccountSnapshot(s, industry.payeeRealmId)) ? 'case' :
      needs && !procedure(s, actor, needs, courtKind, target, offenseId) ? 'procedure' :
      offenseId && !offense ? 'case' :
      sentenceKind === 'forfeiture' && !localTitle ? 'title' :
      sentenceKind === 'exile' && !destination ? 'destination' :
      row.sentenceIds && row.sentenceIds.indexOf(sentence) >= 0 && sentenceKind !== 'custody' ? 'already_sentenced' :
      sentenceKind === 'custody' && row.sentenced && row.endTurn > s.turn + num(def.extensionWindow, 90) ? 'term' : null;
    var station = target === s.player.charId ? FB.playerStation(s) :
      FB.clamp(live(s, target) ? FB.stationOf(person(s, target)) : 0, 0, 4);
    var fine = Math.max(5, Math.round(((offense ? offense.severity : 1) + 3) * [5,8,12,20,30][station]));
    if (industry) fine = industry.fine;
    if (sentenceKind === 'ransom') fine = row && row.demand ? row.demand.amount :
      (FBDATA.intrigue.captiveRansoms[station] || 30);
    var amount = def && ['fine','ransom'].indexOf(sentenceKind) >= 0 ? Math.min(fine, live(s, target) ? available(s, target) : 0) : 0;
    if (industry && sentenceKind === 'fine') amount = Math.min(fine, FB.industryLaws.fineAvailable(s, offense));
    var loss = def && !justified ? -def.penalty : 0;
    if (sentenceKind === 'custody' && row && !row.sentenced) loss = Math.min(0, loss + num(row.unjustPaid, 0));
    return { ready:!blocker, blocker:blocker, actorId:actor, targetId:target, sentence:sentence,
      custody:row, offenseId:offense && offense.id, evidence:offense && offense.evidence,
      industry:industry,
      justified:justified, level:level, form:legal.id, traditionId:legal.id, courtKind:courtKind, amount:amount, fine:fine, counties:counties,
      courtSource:legal.source, assessorId:legal.assessorId,
      supportCounties:FB.justiceSupportCounties(s, actor),
      support:loss, destination:destination, titleRealmId:localTitle ? rid : null,
      endTurn:sentenceKind === 'custody' && row ? Math.max(s.turn, row.captureTurn + num(def.termDays, 360),
        row.sentenced ? row.endTurn + num(def.termDays, 360) : 0) : null,
      pending:!!(pending && pending.targetId === target) };
  };
  FB.justiceSentenceOptions = function (s, actor, target, courtKind) {
    courtKind = courtKind || (held(s, actor, target) || {}).courtKind || 'secular';
    var t = tradition(s, actor, courtKind, target);
    return (t && t.sentences || []).map(function (id) {
      return FB.justicePunishmentProjection(s, actor, target, id, null, courtKind);
    }).filter(function (p) { return p.blocker !== 'regional'; });
  };
  function removeOffices(s, id) {
    var c = person(s, id);
    if (FB.removeRetainer && FB.retainerRecord(s, id)) FB.removeRetainer(s, id, 'dismissed');
    if (FB.unassignEnterpriseWorker) FB.unassignEnterpriseWorker(s, id);
    if (FB.socialAttentionWithdraw) FB.socialAttentionWithdraw(s, id, true);
    if (s.council && s.council.seats) Object.keys(s.council.seats).forEach(function (key) {
      var seat = s.council.seats[key];
      if (seat === id || seat === realmOf(s, id) || seat && seat.characterId === id) s.council.seats[key] = null;
    });
    if (c) {
      delete c.office;
      if (c.role === 'lord') delete c.role;
      Object.keys(s.roles || {}).forEach(function (role) {
        if (s.roles[role] === id) delete s.roles[role];
      });
    }
  }
  function forfeit(s, p) {
    if (p.targetId === s.player.charId) { FB.loseAllLand(s, {}); return; }
    var rid = p.titleRealmId, receiver = realmOf(s, p.actorId);
    if (!rid || !receiver) return;
    removeOffices(s, p.targetId);
    FB.escheatRealm(s, rid, { silent:true, recipientId:receiver });
  }
  function exile(s, p) {
    removeOffices(s, p.targetId);
    if (p.titleRealmId || p.targetId === s.player.charId && FB.station.isBaron(s.player, s)) forfeit(s, p);
    var c = person(s, p.targetId);
    if (p.targetId === s.player.charId) {
      s.player.travel = null;
      s.player.provinceId = p.destination;
      ['lord','steward','priest','friend','notable'].forEach(function (role) { delete s.roles[role]; });
      if (FB.localCouncilValidate) FB.localCouncilValidate(s, false);
      FB.changePlayerLiege(s, null, 'justice:exile');
      if (FB.localFolkArrive) FB.localFolkArrive(s, p.destination);
      if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(s);
      if (FB.map) { FB.map.playerProv = p.destination; FB.map.request(); }
    } else {
      if (s.provChars) Object.keys(s.provChars).forEach(function (pid) {
        s.provChars[pid] = s.provChars[pid].filter(function (id) { return id !== c.id; });
      });
      c.homeProvinceId = p.destination;
      if (s.provChars) {
        if (!s.provChars[p.destination]) s.provChars[p.destination] = [];
        s.provChars[p.destination].push(c.id);
      }
    }
    ensure(s).exiles[c.id] = { counties:p.counties.slice(), destination:p.destination, endTurn:s.turn + 1800 };
    if (FB.noteLifeEvent) FB.noteLifeEvent(s, c.id, 'exile', {});
    var careerRole = FBDATA.justiceSentences[p.sentence].careerRole;
    if (careerRole) {
      c.career = { profession:FB.roleCareer(careerRole) };
      if (c.id === s.player.charId) s.player.profession = c.career.profession;
    }
    if (FB.invalidateSocialVisit) FB.invalidateSocialVisit(s, c.id);
  }
  FB.justiceApplyPunishment = function (s, actor, target, sentence, offenseId, responseId, courtKind, review) {
    if (responseId) {
      var reviewed = pendingFor(s, { justiceId:responseId });
      if (!reviewed || reviewed.kind !== 'sentence' || reviewed.actorId !== actor ||
          reviewed.targetId !== target || (reviewed.offenseId || null) !== (offenseId || null) ||
          (courtKind || reviewed.courtKind || 'secular') !== (reviewed.courtKind || 'secular')) return { ok:false, blocker:'response' };
    }
    courtKind = courtKind || FB.religiousCases && FB.religiousCases.courtKind(s,offenseId || (held(s,actor,target) || {}).offenseId) ||
      (held(s, actor, target) || {}).courtKind || 'secular';
    var p = FB.justicePunishmentProjection(s, actor, target, sentence, offenseId, courtKind);
    if (!p.ready) return { ok:false, blocker:p.blocker };
    if (review && review !== FB.justiceSentenceReview(s, p)) return { ok:false, blocker:'review' };
    var j = ensure(s), pending = j.pending;
    if (target === s.player.charId && !(FB.game && FB.game.observe) &&
        (!pending || pending.id !== responseId || pending.kind !== 'sentence' ||
          pending.actorId !== actor || pending.sentence !== sentence)) {
      return { ok:queue(s, actor, target, 'sentence', p.offenseId, sentence, courtKind), pending:true };
    }
    var def = FBDATA.justiceSentences[sentence], row = p.custody;
    var pietyBefore = target === s.player.charId ? num(s.player.piety, 0) : 0;
    var prestigeBefore = target === s.player.charId ? num(s.player.prestige, 0) : 0;
    var payingOffense = caseFor(s, actor, target, p.offenseId, courtKind);
    if (['fine','ransom'].indexOf(def.kind) >= 0 && !(p.industry ? FB.industryLaws.payFine(s, payingOffense, p.amount) :
        transfer(s, target, actor, p.amount))) return { ok:false, blocker:'funds' };
    j.pending = null;
    var effects = support(s, p.supportCounties, p.support).concat(standingPenalty(s, actor, p.support));
    effects.push({ type:'system', system:'justice', action:sentence,
      days:p.endTurn ? p.endTurn - s.turn : null, lethal:def.kind === 'death',
      permanent:['death','corporal','forfeiture'].indexOf(def.kind) >= 0 });
    if (target === s.player.charId && p.amount) effects.push({ type:'gold', amount:-p.amount });
    if (p.industry && def.kind === 'fine') {
      if (p.industry.closure) effects.push({type:'system', system:'industry_law', action:'closure',
        days:p.industry.suspendedUntil !== undefined ? p.industry.suspendedUntil - s.turn : null});
      if (p.fine > p.amount) effects.push({type:'system', system:'industry_law', action:'liability', amount:p.fine - p.amount});
    }
    if (actor === s.player.charId && p.amount && !p.industry) effects.push({ type:'gold', amount:p.amount });
    var offense = caseFor(s, actor, target, p.offenseId, courtKind);
    if (offense && def.closesCase !== false) {
      offense.closed = true; offense.sentence = sentence;
      if (FB.industryLaws) FB.industryLaws.judged(s, offense, sentence, p.amount);
      if (FB.religiousCases) effects = effects.concat(FB.religiousCases.judged(s,offense,sentence));
    }
    if (def.forgive) (j.offenses || []).forEach(function (o) {
      if (o.accusedId === target && authorityMatches(s, actor, o.authority)) {
        o.closed = true;
        if (FB.industryLaws) FB.industryLaws.judged(s, o, sentence, 0);
      }
    });
    // Claim the sentence before death/succession and any callbacks can re-enter.
    if (!row.sentenceIds) row.sentenceIds = [];
    row.sentenceIds.push(sentence);
    if (target === s.player.charId && def.kind === 'penance') {
      effects.push({ type:'piety', amount:-Math.min(pietyBefore, num(def.pietyCost, 40)) },
        { type:'prestige', amount:-Math.min(prestigeBefore, num(def.prestigeCost, 20)) });
    }
    if (offense && p.justified && def.closesCase !== false && courtKind === 'secular' &&
        FB.authorityJudgment) {
      var judicialRealm = realmOf(s, actor);
      FB.authorityJudgment(s, judicialRealm ? { kind:'realm', id:judicialRealm } :
        { kind:'character', id:actor }, location(s, target), offense.id);
    }
    j.last = { actorId:actor, targetId:target, sentence:sentence, justified:p.justified,
      amount:p.amount, turn:s.turn, impacts:effects };
    news(s, actor, target, sentence, effects);
    FB.noteConduct(s, actor, { cruelty:!p.justified && p.level >= 2 ? 1 : 0, public:true });
    if (def.kind === 'death') {
      release(s, row);
      if (target === s.player.charId) FB.game.die(FB.msg('legend.death.justice',
        'Executed while held prisoner by a ruler.', {}), { kind:'sentence', eventId:'justice_hearing' });
      else FB.killChar(s, person(s, target));
    } else if (def.kind === 'custody') {
      // Convert identified war or private custody without leaving a second release authority.
      if ((s.intrigue.captives || []).indexOf(row) < 0) s.intrigue.captives.push(row);
      row.courtKind = courtKind;
      row.source = 'judicial'; row.authority = authorityKey(s, actor);
      row.captorGeneration = actor === s.player.charId ? s.generation : FB.realmRulerGeneration(s, realmOf(s, actor));
      row.endTurn = p.endTurn; row.sentenced = true; row.offenseId = null; row.unjustPaid = 0;
      if (target === s.player.charId) {
        s.intrigue.legalCustody = null;
        delete s.player.captiveWarId;
        s.player.flags.intrigue_captive = 1;
      }
      if (row.endTurn <= s.turn) release(s, row);
    } else {
      if (def.kind === 'forfeiture') forfeit(s, p);
      if (def.kind === 'corporal') {
        FB.addTrait(person(s, target), 'one_eyed');
        FB.addTrait(person(s, target), 'maimed');
        var deposedRealm = realmOf(s, target);
        if (deposedRealm === 'player' && FB.governmentSelection && FB.governmentSelection.profile(s, deposedRealm)) {
          var removal = FB.governmentSelection.quote(s, deposedRealm, { action:'open', cause:'lawful_removal', actor:{ kind:'realm', id:deposedRealm } });
          if (removal.allowed) FB.governmentSelection.apply(s, removal);
        } else if (target === s.player.charId && FB.station.isLanded(s.player, s)) FB.loseAllLand(s, {});
        else if (deposedRealm) FB.advanceRealmSuccession(s, deposedRealm, { cause:'lawful_removal' });
      }
      if (def.kind === 'exile') exile(s, p);
      if (def.kind === 'penance') {
        var wallet = target === s.player.charId ? s.player : person(s, target);
        wallet.piety = Math.max(0, num(wallet.piety, 0) - num(def.pietyCost, 40));
        wallet.prestige = Math.max(0, num(wallet.prestige, 0) - num(def.prestigeCost, 20));
      }
      release(s, row);
    }
    return { ok:true, impacts:effects, sentence:sentence };
  };
  FB.justiceExileBlocks = function (s, id, pid) {
    var row = (records(s).exiles || {})[id];
    return !!(row && row.endTurn > s.turn && row.counties.indexOf(pid) >= 0);
  };
  FB.justiceRepairCaptive = function (s, row) {
    if (row.source === 'legal') {
      row.source = 'judicial';
      row.authority = row.captorRealmId || authorityKey(s, row.captorId);
      row.endTurn = num(row.captureTurn, s.turn) + 360;
      row.sentenced = true; row.sentenceIds = Object.keys(FBDATA.justiceSentences).filter(function (id) { return kind(id) === 'custody'; }).slice(0, 1);
    }
    if (row.source !== 'judicial') return row;
    row.courtKind = row.courtKind === 'religious' ? 'religious' : 'secular';
    if (row.captorId === s.player.charId && s.player.dead &&
        (row.authority === 'player' || row.authority === 'barony:' + s.player.provinceId)) return row;
    var key = row.authority || row.captorRealmId;
    if (typeof key !== 'string') return null;
    if (key === 'player' && !(s.realms.player && s.realms.player.alive)) return null;
    var successor = key && key.indexOf('barony:') === 0 ?
      (FB.station.mayAdministerJustice(s.player, s) && key === 'barony:' + s.player.provinceId ? person(s, s.player.charId) : null) :
      key && key.indexOf('character:') === 0 ? person(s, key.slice(10)) : key && ruler(s, key);
    if (!successor || successor.dead || !FB.justiceRulerEligible(s, successor.id)) return null;
    row.captorId = successor.id;
    row.captorRealmId = realmOf(s, successor.id);
    row.captorGeneration = successor.id === s.player.charId ? s.generation :
      row.captorRealmId ? FB.realmRulerGeneration(s, row.captorRealmId) : 1;
    return row;
  };
  FB.justiceDay = function (s) {
    if (!s.justice && !(s.intrigue && (s.intrigue.captives || []).some(function (r) { return r.source === 'judicial'; }))) return;
    var j = ensure(s), list = s.intrigue && s.intrigue.captives || [];
    list.slice().forEach(function (row) {
      if (row.source !== 'judicial') return;
      if (!FB.justiceRepairCaptive(s, row) || !live(s, row.captiveId) || row.endTurn <= s.turn) {
        release(s, row);
        if (live(s, row.captiveId)) news(s, row.captorId, row.captiveId, 'expired');
      }
    });
    Object.keys(j.cooldowns).forEach(function (id) { if (j.cooldowns[id] <= s.turn) delete j.cooldowns[id]; });
    Object.keys(j.arbitrary).forEach(function (id) { if (!live(s, id) || j.arbitrary[id] <= s.turn) delete j.arbitrary[id]; });
    Object.keys(j.exiles).forEach(function (id) { if (!live(s, id) || j.exiles[id].endTurn <= s.turn) delete j.exiles[id]; });
    j.offenses = j.offenses.filter(function (o) {
      return FB.religiousCases && FB.religiousCases.referencesOffense(s,o.id) ||
        live(s, o.accusedId) && (!o.closed || o.turn + 1440 > s.turn);
    });
    if (j.pending && (!FB.justiceRulerEligible(s, j.pending.actorId) || !live(s, j.pending.targetId) ||
        j.pending.generation !== s.generation ||
        j.pending.review && j.pending.review !== responseReview(s, j.pending) || j.pending.kind === 'sentence' &&
        !FB.justicePunishmentProjection(s, j.pending.actorId, j.pending.targetId, j.pending.sentence,
          j.pending.offenseId, j.pending.courtKind).ready)) j.pending = null;
  };
  FB.ensureJustice = function (s) {
    if (s.intrigue && s.intrigue.hearing) FB.justiceImportHearing(s, s.intrigue.hearing);
    if (!s.justice) return;
    var j = ensure(s), seen = {};
    j.offenses = j.offenses.filter(function (o) {
      if (!o || typeof o.id !== 'string' || seen[o.id] || !live(s, o.accusedId) &&
          !(FB.religiousCases && FB.religiousCases.referencesOffense(s,o.id)) ||
          typeof o.authority !== 'string' || !o.authority ||
          ['testimony','material','redhanded'].indexOf(o.evidence) < 0 ||
          !offenseKind(o.kind)) return false;
      seen[o.id] = true;
      o.severity = offenseSeverity(o.kind, o.successful);
      o.turn = Math.max(0, num(o.turn, s.turn)); o.closed = !!o.closed;
      return true;
    });
    Object.keys(j.exiles).forEach(function (id) {
      var e = j.exiles[id];
      if (!e || !Array.isArray(e.counties) || !FB.world.byId[e.destination] ||
          !isFinite(e.endTurn)) delete j.exiles[id];
    });
    if (j.pending && (typeof j.pending.id !== 'string' ||
        ['arrest','sentence'].indexOf(j.pending.kind) < 0 ||
        j.pending.kind === 'sentence' && !FBDATA.justiceSentences[j.pending.sentence])) j.pending = null;
    FB.justiceDay(s);
  };
  FB.justiceImportHearing = function (s, hearing) {
    s.intrigue.hearing = null;
    // Retain the saved court and explicit victim. Residence is not historical authority.
    if (hearing.accusedId !== s.player.charId || hearing.accusedGeneration !== s.generation ||
        !hearing.authority || hearing.authority !== 'player' &&
        (!s.realms[hearing.authority] || !s.realms[hearing.authority].alive)) return;
    var actor = ruler(s, hearing.authority);
    if (!actor || !FB.justiceRulerEligible(s, actor.id)) return;
    var victim = Object.prototype.hasOwnProperty.call(hearing, 'targetId') ? hearing.targetId :
      (hearing.context || {}).characterId || null;
    var o = FB.justiceRecordOffense(s, actor.id, hearing.accusedId, hearing.plotId,
      hearing.evidence, hearing.successful, victim, hearing.id);
    var row = FB.justiceCustodyOf(s, hearing.accusedId);
    if (!row || !FB.justiceRulerEligible(s, row.captorId) || !o || o.closed ||
        !authorityMatches(s, row.captorId, o.authority)) return;
    // Repair is deterministic: retain the severity, without making an AI cruelty roll.
    var sentence = preferredSentence(s, row.captorId, hearing.accusedId, o);
    if (sentence) queue(s, row.captorId, hearing.accusedId, 'sentence', o.id, sentence, row.courtKind);
  };
  function preferredSentence(s, actor, target, offense, excessive) {
    var named = FB.religiousCases && FB.religiousCases.preferredSentence(s,offense,actor,target);
    if (named !== undefined && FB.religiousCases) return named;
    var courtKind = (held(s, actor, target) || {}).courtKind;
    var t = tradition(s, actor, courtKind, target, offense && offense.id);
    if (!t) return null;
    var band = excessive ? 'excessive' : !offense ? 'arbitrary' :
      offense.severity >= 3 ? 'severe' : offense.severity === 2 ? 'serious' : 'minor';
    var ids = (t.ai && t.ai[band] || []).concat(t.sentences);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (id && FB.justicePunishmentProjection(s, actor, target, id, offense && offense.id, courtKind).ready) return id;
    }
    return null;
  }
  function aiSentence(s, actor, target, offense) {
    var c = person(s, actor), j = ensure(s), excessive = false;
    if (offense && offense.severity < 3 && cruel(c) &&
        !(j.arbitrary[actor] > s.turn) && FB.chance(0.20)) {
      excessive = true; j.arbitrary[actor] = s.turn + 1440;
    }
    return preferredSentence(s, actor, target, offense, excessive);
  }
  FB.justiceSeason = function (s) {
    FB.justiceDay(s);
    var j = ensure(s), stamp = Math.floor(s.turn / 90);
    if (j.lastSeason === stamp) return;
    j.lastSeason = stamp;
    var used = 0, playerFacing = false;
    var prisoners = (s.intrigue && s.intrigue.captives || []).slice().sort(function (a, b) {
      return a.captiveId.localeCompare(b.captiveId);
    });
    prisoners.forEach(function (row) {
      if (used >= 2 || row.captorId === s.player.charId || row.sentenced ||
          row.source !== 'judicial' || j.pending && j.pending.targetId === row.captiveId ||
          row.captiveId === s.player.charId && playerFacing) return;
      var offense = caseFor(s, row.captorId, row.captiveId);
      var named = offense && FB.religiousCases && FB.religiousCases.recordForOffense(s,offense.id);
      var result = named ? {ok:FB.religiousCases.bishopDecision(s,named.profileId,offense.id)} :
        FB.justiceApplyPunishment(s, row.captorId, row.captiveId,
          aiSentence(s, row.captorId, row.captiveId, offense), offense && offense.id);
      if (result.ok) { used++; if (row.captiveId === s.player.charId) playerFacing = true; }
    });
    j.offenses.slice().sort(function (a, b) { return a.id.localeCompare(b.id); }).forEach(function (o) {
      if (used >= 1 || o.closed) return;
      var a = o.authority.indexOf('barony:') === 0 ? person(s, s.player.charId) :
        o.authority.indexOf('character:') === 0 ? person(s, o.actorId) : ruler(s, o.authority);
      if (!a || a.id === s.player.charId || o.accusedId === s.player.charId && (playerFacing || j.pending)) return;
      if (FB.religiousCases && FB.religiousCases.openForAI(s,o)) {
        used++; if (o.accusedId === s.player.charId) playerFacing = true; return;
      }
      var decision = FB.religiousCases && FB.religiousCases.beforeArrest(s,o);
      if (decision) { if (decision.ok) used += decision.actions || 1; return; }
      var result = FB.justiceAttemptArrest(s, a.id, o.accusedId, o.id);
      if (result.ok) {
        used++;
        if (o.accusedId === s.player.charId) playerFacing = true;
        else if (result.captured) {
          var named = FB.religiousCases && FB.religiousCases.recordForOffense(s,o.id);
          if (named) FB.religiousCases.bishopDecision(s,named.profileId,o.id);
          else FB.justiceApplyPunishment(s, a.id, o.accusedId, aiSentence(s, a.id, o.accusedId, o), o.id);
          used++;
        }
      }
    });
    if (used >= 2) return;
    Object.keys(s.chars).sort().some(function (id) {
      if (used >= 1) return true;
      var c = person(s, id);
      // few people are cruel; their jurisdiction is the costly question
      if (id === s.player.charId || !live(s, id) || !cruel(c) || j.arbitrary[id] > s.turn ||
          !FB.justiceRulerEligible(s, id) || !FB.chance(0.10)) return false;
      var target = c.rivalId || (s.roles.rival === id ? s.player.charId : null);
      if (!target || target === s.player.charId && (playerFacing || j.pending)) return false;
      var result = FB.justiceAttemptArrest(s, id, target);
      if (result.ok) {
        used++; j.arbitrary[id] = s.turn + 1440;
        if (target === s.player.charId) playerFacing = true;
        else if (result.captured) { FB.justiceApplyPunishment(s, id, target, aiSentence(s, id, target, null)); used++; }
      }
      return false;
    });
  };
  // Mechanical review only: display text never enters saved judgments.
  function reviewValue(value) {
    if (!value || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(reviewValue);
    var out = {};
    Object.keys(value).sort().forEach(function (key) {
      out[key] = reviewValue(value[key]);
    });
    return out;
  }
  function reviewDefinition(definition) {
    if (!definition) return null;
    var out = {};
    Object.keys(definition).forEach(function (key) {
      if (key !== 'name' && key !== 'desc') out[key] = definition[key];
    });
    return out;
  }
  function responseReview(s, p) {
    var parties = courtParties(s, p.actorId, p.targetId, p.offenseId, p.courtKind);
    var law = FB.justiceTradition(s, p.actorId, p.courtKind, parties);
    var actor = person(s, p.actorId), target = person(s, p.targetId);
    var rid = realmOf(s, p.actorId), identity = rid && FB.political.governingIdentity(s, rid);
    var offense = caseFor(s, p.actorId, p.targetId, p.offenseId, p.courtKind);
    var row = held(s, p.actorId, p.targetId);
    var definitions = (law.definition && law.definition.sentences || []).map(function (id) {
      return [id, reviewDefinition(FBDATA.justiceSentences[id])];
    });
    // Saved hearings compare this exact text, so the retired edition field stays false.
    return JSON.stringify(reviewValue({ law:{ id:law.id, source:law.source,
      assessorId:law.assessorId, definition:reviewDefinition(law.definition) }, definitions:definitions,
      authority:authorityKey(s, p.actorId), counties:FB.justiceCounties(s, p.actorId),
      supportCounties:FB.justiceSupportCounties(s, p.actorId),
      actorId:p.actorId, targetId:p.targetId, courtKind:p.courtKind || 'secular',
      government:identity && { formId:identity.formId, legalIdentityId:identity.legalIdentityId,
        justicePolicy:identity.justicePolicy, sinceTurn:identity.sinceTurn },
      actorCulture:actor && actor.culture, actorFaith:actor && actor.religion,
      targetCulture:target && target.culture, targetFaith:target && target.religion,
      station:target && (p.targetId === s.player.charId ? FB.playerStation(s) : FB.stationOf(target)),
      offense:offense, industry:FB.industryLaws && FB.industryLaws.sentenceTerms(s, offense) || undefined, custody:row && { captorId:row.captorId, authority:row.authority,
        captorGeneration:row.captorGeneration, source:row.source, captureTurn:row.captureTurn,
        courtKind:row.courtKind || 'secular', sentenced:!!row.sentenced, endTurn:row.endTurn,
        sentenceIds:row.sentenceIds || [] }, crazyGames:false }));
  }
  function pendingFor(s, ctx) {
    var p = records(s).pending;
    return p && ctx && p.id === ctx.justiceId && p.generation === s.generation &&
      p.targetId === s.player.charId && FB.justiceRulerEligible(s, p.actorId) &&
      (!p.review || p.review === responseReview(s, p)) &&
      (p.kind === 'arrest' ? FB.justiceArrestProjection(s, p.actorId, p.targetId, p.offenseId, p.courtKind).ready :
        FB.justicePunishmentProjection(s, p.actorId, p.targetId, p.sentence, p.offenseId, p.courtKind).ready) ? p : null;
  }
  FB.justiceSentenceReview = function (s, projection) {
    return JSON.stringify({ policy:responseReview(s, projection), generation:s.generation,
      sentence:projection.sentence, amount:projection.amount, fine:projection.fine,
      endTurn:projection.endTurn, destination:projection.destination,
      support:projection.support, justified:projection.justified, title:projection.titleRealmId });
  };
  // Display parameters stay live across queued hearings and restored saves.
  FB.justiceHearingParams = function (s, ctx) {
    var p = pendingFor(s, ctx);
    if (!p || p.kind !== 'sentence') return {};
    var quote = FB.justicePunishmentProjection(s, p.actorId, p.targetId, p.sentence, p.offenseId, p.courtKind);
    var def = FBDATA.justiceSentences[quote.sentence];
    return {
      sentenceKind:quote.industry && def.kind === 'fine' ? (quote.industry.suspendedUntil !== undefined ? 'industry_suspension' :
        quote.industry.closure ? (quote.industry.fine === 0 ? 'industry_closure' : 'industry_fine_closure') : 'industry_fine') : def.kind,
      sentenceSuspensionDays:quote.industry && quote.industry.suspendedUntil !== undefined ? quote.industry.suspendedUntil - s.turn : 0,
      sentenceName:{ $data:'justiceSentence', id:quote.sentence, path:'name' },
      sentenceTermDays:num(def.termDays, 360),
      sentenceRemainingDays:quote.endTurn === null ? 0 : Math.max(0, quote.endTurn - s.turn),
      sentenceCustodyMode:quote.custody.sentenced ? 'extension' : 'initial',
      sentenceAmount:quote.amount,
      sentenceBalance:quote.industry ? quote.fine - quote.amount : 0,
      sentencePietyCost:num(def.pietyCost, 40),
      sentencePrestigeCost:num(def.prestigeCost, 20)
    };
  };
  FB.fns.justice_response_valid = function (s, ctx) { return !!pendingFor(s, ctx); };
  FB.justiceResponseReady = function (s, ctx, action) {
    var p = pendingFor(s, ctx);
    if (!p) return false;
    var named = FB.religiousCases && FB.religiousCases.recordForOffense(s,p.offenseId);
    if (named && named.defended && ['justice_plead','justice_challenge'].indexOf(action) >= 0) return false;
    if (action === 'justice_pay') return FB.fns.justice_can_pay(s, ctx);
    if (action === 'justice_penance') return FB.fns.justice_can_penance(s, ctx);
    if (action === 'justice_resist') return p.kind === 'arrest';
    return action === 'justice_submit' || p.kind === 'sentence' &&
      ['justice_plead','justice_challenge'].indexOf(action) >= 0;
  };
  function queueAfterArrest(s,p,result) {
    if (!result.captured) return;
    var named = FB.religiousCases && FB.religiousCases.recordForOffense(s,p.offenseId);
    if (named) { FB.religiousCases.bishopDecision(s,named.profileId,p.offenseId); return; }
    queue(s,p.actorId,p.targetId,'sentence',p.offenseId,
      aiSentence(s,p.actorId,p.targetId,caseFor(s,p.actorId,p.targetId,p.offenseId)));
  }
  FB.fns.justice_submit = function (s, ctx) {
    var p = pendingFor(s, ctx);
    if (!p) return false;
    if (p.kind === 'sentence') return FB.justiceApplyPunishment(s, p.actorId, p.targetId,
      p.sentence, p.offenseId, p.id, p.courtKind).ok;
    ensure(s).pending = null;
    var result = arrestNow(s, FB.justiceArrestProjection(s, p.actorId, p.targetId, p.offenseId, p.courtKind), true);
    queueAfterArrest(s,p,result);
    ctx.justiceImpacts = result.impacts || [];
    return result.ok;
  };
  FB.fns.justice_resist = function (s, ctx) {
    var p = pendingFor(s, ctx);
    if (!p || p.kind !== 'arrest') return false;
    ensure(s).pending = null;
    var result = arrestNow(s, FB.justiceArrestProjection(s, p.actorId, p.targetId, p.offenseId, p.courtKind), false);
    queueAfterArrest(s,p,result);
    ctx.justiceImpacts = result.impacts || [];
    return result.ok;
  };
  function responseSentence(s, p, wanted) {
    return p && sentenceOfKind(s, p.actorId, p.targetId, wanted, p.offenseId, p.courtKind);
  }
  FB.fns.justice_can_pay = function (s, ctx) {
    var p = pendingFor(s, ctx), o = p && caseFor(s, p.actorId, p.targetId, p.offenseId, p.courtKind);
    var t = p && tradition(s, p.actorId, p.courtKind, p.targetId, p.offenseId), id = responseSentence(s, p, 'fine');
    if (!p || p.kind !== 'sentence' || !id || o && o.severity > t.procedures.compensationMaxSeverity) return false;
    var quote = FB.justicePunishmentProjection(s, p.actorId, p.targetId, id, p.offenseId, p.courtKind);
    return quote.ready && available(s, p.targetId) >= quote.fine;
  };
  FB.fns.justice_pay = function (s, ctx) {
    var p = pendingFor(s, ctx);
    if (!p || !FB.fns.justice_can_pay(s, ctx)) return false;
    p.sentence = responseSentence(s, p, 'fine');
    return FB.justiceApplyPunishment(s, p.actorId, p.targetId, p.sentence, p.offenseId, p.id, p.courtKind).ok;
  };
  FB.fns.justice_plead = function (s, ctx) {
    var p = pendingFor(s, ctx);
    if (!p || p.kind !== 'sentence') return false;
    var religious = FB.religiousCases && FB.religiousCases.recordForOffense(s,p.offenseId);
    if (religious) {
      if (!FB.religiousCases.apply(s,FB.religiousCases.quote(s,religious.profileId,p.offenseId,p.targetId,'defend'))) return false;
      return religious.status === 'vindicated' || FB.justiceApplyPunishment(s,p.actorId,p.targetId,p.sentence,p.offenseId,p.id,p.courtKind).ok;
    }
    var o = caseFor(s, p.actorId, p.targetId, p.offenseId);
    var chance = FB.justiceDefenseChance(s,p.targetId,o && o.evidence,true);
    var mercy = responseSentence(s, p, 'pardon');
    if (FB.chance(chance) && mercy) {
      var t = tradition(s, p.actorId, p.courtKind, p.targetId, p.offenseId);
      mercy = t.sentences.filter(function (id) { return FBDATA.justiceSentences[id].forgive &&
        FB.justicePunishmentProjection(s, p.actorId, p.targetId, id, p.offenseId, p.courtKind).ready; })[0];
      if (mercy) p.sentence = mercy;
    }
    return FB.justiceApplyPunishment(s, p.actorId, p.targetId, p.sentence, p.offenseId, p.id, p.courtKind).ok;
  };
  FB.fns.justice_challenge = function (s, ctx) {
    var p = pendingFor(s, ctx);
    if (!p || p.kind !== 'sentence') return false;
    var religious = FB.religiousCases && FB.religiousCases.recordForOffense(s,p.offenseId);
    if (religious) {
      if (!FB.religiousCases.apply(s,FB.religiousCases.quote(s,religious.profileId,p.offenseId,p.targetId,'challenge'))) return false;
      return religious.status === 'vindicated' || FB.justiceApplyPunishment(s,p.actorId,p.targetId,p.sentence,p.offenseId,p.id,p.courtKind).ok;
    }
    var offense = caseFor(s, p.actorId, p.targetId, p.offenseId);
    var chance = FB.justiceDefenseChance(s,p.targetId,offense && offense.evidence,false);
    var mercy = responseSentence(s, p, 'pardon');
    if (FB.chance(chance) && mercy) {
      var t = tradition(s, p.actorId, p.courtKind, p.targetId, p.offenseId);
      mercy = t.sentences.filter(function (id) { return FBDATA.justiceSentences[id].forgive &&
        FB.justicePunishmentProjection(s, p.actorId, p.targetId, id, p.offenseId, p.courtKind).ready; })[0];
      if (mercy) p.sentence = mercy;
    }
    return FB.justiceApplyPunishment(s, p.actorId, p.targetId, p.sentence, p.offenseId, p.id, p.courtKind).ok;
  };
  FB.fns.justice_can_penance = function (s, ctx) {
    var p = pendingFor(s, ctx), o = p && caseFor(s, p.actorId, p.targetId, p.offenseId, p.courtKind);
    var t = p && tradition(s, p.actorId, p.courtKind, p.targetId, p.offenseId), id = responseSentence(s, p, 'penance');
    return !!(p && p.kind === 'sentence' && o && id && o.severity <= t.procedures.penanceMaxSeverity &&
      s.player.piety >= num(FBDATA.justiceSentences[id].pietyCost, 40));
  };
  FB.fns.justice_penance = function (s, ctx) {
    var p = pendingFor(s, ctx);
    if (!p || !FB.fns.justice_can_penance(s, ctx)) return false;
    p.sentence = responseSentence(s, p, 'penance');
    return FB.justiceApplyPunishment(s, p.actorId, p.targetId, p.sentence, p.offenseId, p.id, p.courtKind).ok;
  };

  function responseImpacts(s, ctx, action) {
    var p = pendingFor(s, ctx);
    if (!p) return [];
    if (p.kind === 'arrest') {
      var a = FB.justiceArrestProjection(s, p.actorId, p.targetId, p.offenseId, p.courtKind);
      return [{ type:'system', system:'justice', action:action === 'justice_resist' ? 'resist' : 'custody',
        chance:action === 'justice_resist' ? a.chance : 1, days:90 }];
    }
    var sentence = action === 'justice_pay' ? responseSentence(s, p, 'fine') :
      action === 'justice_penance' ? responseSentence(s, p, 'penance') : p.sentence;
    var quote = FB.justicePunishmentProjection(s, p.actorId, p.targetId, sentence, p.offenseId, p.courtKind);
    var d = FBDATA.justiceSentences[sentence];
    if (!d) return [];
    var out = [{ type:'system', system:'justice', action:sentence, days:quote.endTurn ? quote.endTurn - s.turn : null,
      lethal:d.kind === 'death', permanent:['death','corporal','forfeiture'].indexOf(d.kind) >= 0,
      variable:action === 'justice_plead' || action === 'justice_challenge' }];
    if (['fine','ransom'].indexOf(d.kind) >= 0) out.push({ type:'gold', amount:-quote.amount });
    if (quote.industry && d.kind === 'fine') {
      if (quote.industry.closure) out.push({type:'system', system:'industry_law', action:'closure',
        days:quote.industry.suspendedUntil !== undefined ? quote.industry.suspendedUntil - s.turn : null, variable:out[0].variable});
      if (quote.fine > quote.amount) out.push({type:'system', system:'industry_law', action:'liability', amount:quote.fine - quote.amount, variable:out[0].variable});
    }
    if (d.kind === 'penance') out.push({ type:'piety', amount:-num(d.pietyCost, 40) },
      { type:'prestige', amount:-num(d.prestigeCost, 20) });
    return out;
  }
  ['justice_submit','justice_resist','justice_pay','justice_plead','justice_challenge','justice_penance'].forEach(function (action) {
    FB.eventImpactAdapters[action] = {
      preview:function (s, ctx) { return responseImpacts(s, ctx, action); },
      capture:function (s, ctx) { return { pending:records(s).pending && records(s).pending.id,
        last:records(s).last }; },
      report:function (s, before, ctx) {
        var last = records(s).last;
        if (last && before && last !== before.last && last.targetId === s.player.charId) {
          return last.impacts || [];
        }
        return ctx.justiceImpacts || [];
      }
    };
  });
})();
