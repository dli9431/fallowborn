/* Fallowborn — independent ordinary campaigns and the sovereign peace. */
(function () {
  'use strict';
  const contexts = [];
  const launches = new WeakMap();
  const initialized = new WeakSet();
  const bindingRevisions = new WeakMap();
  // Derived only: registry mutations invalidate immediately, even within a tick.
  // Raw save/mod repairs enter through repairWars; replacing the table also heals.
  const warIndexes = new WeakMap();
  function invalidateWars(state) { warIndexes.delete(state); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function context(state) {
    for (let i = contexts.length - 1; i >= 0; i--) {
      if (contexts[i].state === state) return contexts[i];
    }
    return null;
  }
  function warIndex(state) {
    let index = warIndexes.get(state);
    if (index && index.table === state.wars) return index;
    const active = Object.keys(state.wars || {}).map(function (id) {
      return state.wars[id];
    }).filter(function (w) { return w && w.status === 'active'; }).sort(function (a, b) {
      return (a.startedTurn || 0) - (b.startedTurn || 0) ||
        (Number(String(a.id).slice(4)) || 0) - (Number(String(b.id).slice(4)) || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    });
    index = { table:state.wars, active:active, realms:Object.create(null),
      owners:Object.create(null), order:Object.create(null), revision:-1 };
    active.forEach(function (w, i) {
      index.order[w.id] = i;
      for (const rid of [w.attacker, w.defender]) {
        (index.realms[rid] || (index.realms[rid] = [])).push(w);
      }
      if (!index.owners[w.legacyOwner]) index.owners[w.legacyOwner] = w;
    });
    warIndexes.set(state, index);
    return index;
  }
  function rows(state) { return warIndex(state).active; }
  // Return fresh arrays so query callers cannot mutate the retained indexes.
  FB.ordinaryWars = function (state) { return rows(state).slice(); };
  function endpoint(w, rid) { return w.attacker === rid || w.defender === rid; }
  function rebellionRealm(w) {
    const cause = w.casus;
    if (!cause || (cause.type !== 'independence' &&
        !(cause.type === 'border' && cause.label === 'Breakaway war'))) return null;
    return cause.rebel || (endpoint(w, 'player') ?
      (FB.playerRebellionWar(w) ? 'player' : null) : w.defender);
  }
  function repairRebellionCause(state, w) {
    const rebel = rebellionRealm(w);
    if (!rebel) return;
    w.casus.rebel = rebel;
    // Keep the person who rose even if the realm later passes to an heir.
    if (!w.casus.rebelCharId) {
      const c = rebel === 'player' ? state.chars[state.player.charId] :
        FB.realmRulerCharacterSnapshot(state, rebel);
      if (c) w.casus.rebelCharId = c.id;
    }
  }
  function settleRebellionCases(state, w) {
    const rebel = rebellionRealm(w);
    if (!rebel || !FB.justiceSettleRebellion) return;
    const crown = w.attacker === rebel ? w.defender : w.attacker;
    const c = rebel === 'player' ? state.chars[state.player.charId] :
      FB.realmRulerCharacterSnapshot(state, rebel);
    const accused = [w.casus.rebelCharId, c && c.id];
    accused.forEach(function (id, i) {
      if (id && accused.indexOf(id) === i) {
        const courts = [crown, w.casus.formerLiege];
        // Old AI arrest wars did not save the renounced lord. The original
        // resistance offense still identifies its exact court and start turn.
        if (!w.casus.formerLiege) {
          (state.justice && state.justice.offenses || []).forEach(function (o) {
            if (o.accusedId === id && o.kind === 'rebellion' && o.turn === w.startedTurn &&
                o.sourceId === 'arrest-resistance:' + o.actorId + ':' + id + ':' + w.startedTurn &&
                FB.warRealmContains(state, crown, o.authority)) courts.push(o.authority);
          });
        }
        FB.justiceSettleRebellion(state, id, courts);
      }
    });
  }
  function current(state, rid) {
    const c = context(state);
    if (c) {
      const w = state.wars && state.wars[c.id];
      return w && w.status === 'active' && endpoint(w, rid) ? w : null;
    }
    const index = warIndex(state);
    return rid === 'player' ? (index.realms.player || [])[0] || null : index.owners[rid] || null;
  }
  function bind(state, record, rid) {
    if (!record) return;
    const descriptor = Object.getOwnPropertyDescriptor(record, 'war');
    if (descriptor && descriptor.get) return;
    const legacy = record.war;
    Object.defineProperty(record, 'war', {
      configurable:true, enumerable:false,
      get:function () { return current(state, rid); },
      set:function (value) {
        if (value) {
          const previous = current(state, rid);
          if (previous && previous.enemy === value.enemy && previous !== value &&
              (context(state) || FB.realmWars(state, rid).length === 1)) {
            previous.status = 'ended'; previous.endedTurn = state.turn; previous.occupations = {};
            invalidateWars(state);
          }
          const created = FB.registerOrdinaryWar(state, rid, value);
          if (created && endpoint(created, 'player')) launches.set(state, created.id);
          return;
        }
        const candidates = FB.realmWars(state, rid);
        const w = current(state, rid);
        // Legacy mutations cannot silently select one of several campaigns.
        if (w && (context(state) || candidates.length === 1)) {
          w.status = 'ended';
          w.endedTurn = state.turn;
          invalidateWars(state);
        }
      }
    });
    if (legacy) FB.registerOrdinaryWar(state, rid, legacy);
  }
  FB.ensureWars = function (state) {
    if (!state || !state.player || !state.realms) return;
    if (initialized.has(state)) {
      bind(state, state.player, 'player');
      const revision = FB.realmStateRevision ? FB.realmStateRevision() : Object.keys(state.realms).length;
      if (bindingRevisions.get(state) !== revision) {
        bindingRevisions.set(state, revision);
        Object.keys(state.realms).sort().forEach(function (rid) { if (rid !== 'player') bind(state, state.realms[rid], rid); });
      }
      return;
    }
    if (!state.wars || typeof state.wars !== 'object' || Array.isArray(state.wars)) state.wars = {};
    state.warSerial = Math.max(0, Number(state.warSerial) || 0);
    initialized.add(state);
    bind(state, state.player, 'player');
    Object.keys(state.realms).sort().forEach(function (rid) {
      if (rid !== 'player') bind(state, state.realms[rid], rid);
    });
    if (state.player.flags && state.player.flags.in_prison && !state.player.captiveWarId &&
        !state.player.flags.intrigue_captive && !state.player.flags.intrigue_legal_custody) {
      const captiveWar = current(state, 'player');
      if (captiveWar) state.player.captiveWarId = captiveWar.id;
    }
    bindingRevisions.set(state, FB.realmStateRevision ? FB.realmStateRevision() : Object.keys(state.realms).length);
  };
  FB.realmWars = function (state, rid) {
    return (warIndex(state).realms[rid] || []).slice();
  };
  FB.ordinaryWarById = function (state, id) {
    const w = state.wars && state.wars[id];
    return w && w.status === 'active' ? w : null;
  };
  FB.ordinaryWarBetween = function (state, a, b) {
    const list = warIndex(state).realms[a] || [];
    for (const w of list) if (endpoint(w, b)) return w;
    return null;
  };
  FB.withOrdinaryWar = function (state, id, fn) {
    FB.ensureWars(state);
    if (id && !FB.ordinaryWarById(state, id)) return false;
    contexts.push({ state:state, id:id });
    try { return fn(); } finally { contexts.pop(); }
  };
  FB.registerOrdinaryWar = function (state, owner, war) {
    FB.ensureWars(state);
    if (!war || !war.enemy || owner === war.enemy) return null;
    if (war.id && state.wars[war.id] === war) return war;
    const attacker = owner === 'player' && war.defending ? war.enemy : owner;
    const defender = attacker === owner ? war.enemy : owner;
    const existing = FB.ordinaryWarBetween(state, attacker, defender);
    if (existing) return existing;
    let id = war.id;
    if (!id || own(state.wars, id)) {
      do { id = 'war_' + (++state.warSerial); } while (own(state.wars, id));
    }
    war.id = id;
    war.attacker = attacker;
    war.defender = defender;
    war.legacyOwner = owner;
    war.enemy = endpoint(war, 'player') ? (attacker === 'player' ? defender : attacker) : defender;
    war.defending = defender === 'player';
    war.status = 'active';
    repairRebellionCause(state, war);
    war.startedTurn = war.startedTurn === undefined ? state.turn : war.startedTurn;
    war.seasons = Number(war.seasons) || (Number(war.years) || 0) * 4;
    war.years = Number(war.years) || 0;
    war.wins = Number(war.wins) || 0;
    war.losses = Number(war.losses) || 0;
    war.occupations = war.occupations || {};
    if (!war.target && !endpoint(war, 'player') && FB.aiExpansionProvince) {
      war.target = FB.aiExpansionProvince(state, attacker, defender);
    }
    war.objectives = war.objectives || (war.target ? [{ target:war.target,
      type:war.casus && war.casus.type || 'border' }] : []);
    war.legacy = war.legacy === undefined ? endpoint(war, 'player') : war.legacy;
    if (war.fortSieges) Object.keys(war.fortSieges).forEach(function (pid) {
      if (!war.occupations[pid]) war.occupations[pid] = Object.assign({ occupied:false }, war.fortSieges[pid]);
    });
    state.wars[id] = war;
    invalidateWars(state);
    if (FB.tournaments && FB.systemAvailable(state, 'tournaments')) FB.tournaments.reconcile(state);
    return war;
  };
  FB.ordinaryWarParticipants = function (state, owner, war) {
    return war && war.attacker ? [war.attacker, war.defender] : war && war.enemy ? [owner, war.enemy] : [];
  };
  FB.warOpponents = function (state, rid) {
    const found = {};
    FB.realmWars(state, rid).forEach(function (w) { found[w.attacker === rid ? w.defender : w.attacker] = 1; });
    if (FB.greatHolyWarEnemies) (FB.greatHolyWarEnemies(state, rid) || []).forEach(function (id) { found[id] = 1; });
    return Object.keys(found).sort();
  };
  const legacyIsRealmAtWar = FB.isRealmAtWar;
  FB.isRealmAtWar = function (state, rid) {
    if (!state || !rid) return false;
    // Display queries must not bind or migrate an uninitialized save snapshot.
    if (!state.wars) return legacyIsRealmAtWar(state, rid);
    return FB.realmWars(state, rid).length > 0 || !!(FB.greatHolyWarCamp && FB.greatHolyWarCamp(state, rid));
  };
  FB.playerRealmAtWar = function (state) {
    return FB.isRealmAtWar(state, 'player') || FB.isRealmAtWar(state, FB.playerRealmId(state));
  };
  FB.warRealmContains = function (state, rid, holder) {
    const seen = {};
    while (holder && !seen[holder]) {
      if (holder === rid) return true;
      seen[holder] = 1;
      holder = holder === 'player' ? state.player.liege : state.realms[holder] && state.realms[holder].liege;
    }
    return false;
  };
  function keepsCounty(state, pid) {
    const support = FB.governments.support;
    return !!support && support.keepsCounty(state, pid);
  }
  /* A community's holding rule refuses conquered land for itself and for any
     vassal under it. It may still win back control of a county it holds. */
  function takesConquest(state, attacker, pid) {
    const holder = state.holder && state.holder[pid] || state.owner[pid];
    return holder === attacker || [attacker, FB.topRealm(state, attacker)].every(function (rid) {
      return FB.governments.call(state, rid, 'holders', 'conquest', { provinceId:pid, previousHolderId:holder }) !== null;
    });
  }
  /* Whoever must be beaten to win the county: its holder, except where a
     community or city kept its seat after losing control to another realm. */
  function countyController(state, pid) {
    const owner = state.owner[pid], holder = state.holder && state.holder[pid] || owner;
    return holder !== owner && keepsCounty(state, pid) && !FB.warRealmContains(state, owner, holder) ? owner : holder;
  }
  FB.warCountyHeldBy = function (state, pid, rid) {
    return FB.warRealmContains(state, rid, countyController(state, pid));
  };
  FB.warTargetDefender = function (state, attacker, pid) {
    const holder = countyController(state, pid);
    if (!holder || FB.warRealmContains(state, attacker, holder) || FB.warRealmContains(state, holder, attacker)) return null;
    return FB.topRealm(state, attacker) === state.owner[pid] ? holder : state.owner[pid];
  };
  FB.repairWars = function (state) {
    invalidateWars(state);
    FB.ensureWars(state);
    if (!state || !state.player) return;
    state.truces = state.truces || {};
    Object.keys(state.realms).sort().forEach(function (rid) {
      if (rid !== 'player') bind(state, state.realms[rid], rid);
    });
    rows(state).forEach(function (w) {
      repairRebellionCause(state, w);
      const a = state.realms[w.attacker], b = state.realms[w.defender];
      if (!a || !a.alive || !b || !b.alive || w.attacker === w.defender) {
        settleRebellionCases(state, w);
        w.status = 'ended'; w.endedTurn = state.turn; invalidateWars(state);
        if (w.countyChallenge) FB.finishCountyChallenge(state, w);
        return;
      }
      w.occupations = w.occupations || {};
      if (endpoint(w, 'player')) FB.withOrdinaryWar(state, w.id, function () {
        if (FB.applyPlayerWarEnemyStanding) FB.applyPlayerWarEnemyStanding(state, w, 'war:repair');
        if (FB.ensurePlayerWarHistory) FB.ensurePlayerWarHistory(state);
        if (FB.ensurePlayerWarFeedback) FB.ensurePlayerWarFeedback(state);
      });
    });
    state.armies = (state.armies || []).filter(function (a) {
      if (!a) return false;
      /* Moving-court hosts keep their banners at peace, as at muster; dropping
         one here would also lose a mobile coalition's deployed people. */
      if (FB.scenarioHostStanding(state, a) ||
          FB.federateHostStanding && FB.federateHostStanding(state, a)) return true;
      const uprising = a.rebellionId && FB.rebellionById && FB.rebellionById(state, a.rebellionId);
      return !!(uprising && uprising.faction === a.realm) || FB.isRealmAtWar(state, a.realm);
    });
    FB.assignCampaignHosts(state);
  };
  FB.assignCampaignHosts = function (state) {
    (state.armies || []).forEach(function (a) {
      const w = FB.ordinaryWarById(state, a.warId);
      if (w && endpoint(w, a.realm)) return;
      if (a.warId === 'holy' && FB.greatHolyWarCamp(state, a.realm)) return;
      let list = FB.realmWars(state, a.realm);
      if (FB.mobile && FB.mobile.columnCampaignCandidates) list = FB.mobile.columnCampaignCandidates(state, a, list);
      a.warId = list.length ? list[0].id : FB.greatHolyWarCamp(state, a.realm) ? 'holy' : null;
    });
  };
  FB.assignHostCampaign = function (state, hostId, warId) {
    const host = (state.armies || []).filter(function (a) { return a.id === hostId; })[0];
    const w = FB.ordinaryWarById(state, warId);
    if (!host || (warId === 'holy' ? !FB.greatHolyWarCamp(state, host.realm) : !w || !endpoint(w, host.realm))) return false;
    host.warId = warId;
    host.path = []; host.goal = null; host.huntPrey = null; host.moveLeft = 0;
    if (warId === 'holy' && FB.greatHolyWarMarkMuster) FB.greatHolyWarMarkMuster(state, host.realm);
    return true;
  };
  FB.campaignArmyGoal = function (state, army) {
    const w = FB.ordinaryWarById(state, army.warId);
    if (!w) return null;
    const attacking = army.realm === w.attacker;
    const objectives = w.objectives || [];
    for (const o of objectives) {
      const occupied = w.occupations[o.target] && w.occupations[o.target].occupied;
      if (attacking ? !occupied : occupied) return o.target;
    }
    const enemy = state.realms[attacking ? w.defender : w.attacker];
    return enemy && enemy.capital;
  };
  FB.battleOrdinaryWar = function (state, a, b) {
    const index = warIndex(state);
    const revision = FB.realmStateRevision ? FB.realmStateRevision() : state.turn;
    if (index.revision !== revision || index.hierarchy !== state.realms ||
        index.playerLiege !== state.player.liege) {
      index.revision = revision;
      index.hierarchy = state.realms;
      index.playerLiege = state.player.liege;
      index.ancestors = Object.create(null);
      index.pairs = Object.create(null);
    }
    function ancestors(rid) {
      if (index.ancestors[rid]) return index.ancestors[rid];
      const found = Object.create(null), original = rid;
      while (rid && !found[rid]) {
        found[rid] = true;
        rid = rid === 'player' ? state.player.liege : state.realms[rid] && state.realms[rid].liege;
      }
      index.ancestors[original] = found;
      return found;
    }
    const pairs = index.pairs[a.realm] || (index.pairs[a.realm] = Object.create(null));
    let list = pairs[b.realm];
    if (!list) {
      const left = ancestors(a.realm), right = ancestors(b.realm), seen = Object.create(null);
      list = [];
      for (const rid in left) {
        for (const w of (index.realms[rid] || [])) {
          if (!seen[w.id] && ((left[w.attacker] && right[w.defender]) ||
              (left[w.defender] && right[w.attacker]))) {
            seen[w.id] = true;
            list.push(w);
          }
        }
      }
      list.sort(function (x, y) { return index.order[x.id] - index.order[y.id]; });
      pairs[b.realm] = list;
      (index.pairs[b.realm] || (index.pairs[b.realm] = Object.create(null)))[a.realm] = list;
    }
    for (const w of list) if (w.id === a.warId || w.id === b.warId) return w;
    return list[0] || null;
  };
  FB.armiesHostile = function (state, a, b) {
    if (a.realm === b.realm) return false;
    if (FB.battleOrdinaryWar(state, a, b)) return true;
    const ca = FB.greatHolyWarCamp(state, a.realm), cb = FB.greatHolyWarCamp(state, b.realm);
    return !!(ca && cb && ca !== cb);
  };
  FB.armiesHostile.militaryCacheSafe = true;
  const oldContext = FB.warEventContext;
  FB.warEventContext = function (state, ctx) {
    const out = oldContext(state, ctx);
    const w = current(state, 'player');
    if (w) out.warId = w.id;
    return out;
  };
  FB.fns.war_event_context_valid = function (state, ctx) {
    ctx = ctx || {};
    const list = FB.realmWars(state, 'player');
    const bound = ctx.warId === undefined && ctx.warEventId === undefined && context(state);
    if (bound) return list.some(function (w) {
      return w.id === bound.id && (ctx.warEnemyId === undefined || ctx.warEnemyId === w.enemy);
    });
    return list.some(function (w) {
      if (ctx.warId !== undefined) return w.id === ctx.warId && (!ctx.warEnemyId || ctx.warEnemyId === w.enemy);
      return (ctx.warEventId === undefined ? list.length === 1 : ctx.warEventId === w.eventId) &&
        (ctx.warEnemyId === undefined || ctx.warEnemyId === w.enemy);
    });
  };
  function contextual(name, ctxIndex, emptyCampaign) {
    const original = FB[name];
    if (!original) return;
    FB[name] = function () {
      const args = arguments, state = args[0], ctx = args[ctxIndex];
      if (!state || !ctx || (ctx.warId === undefined && ctx.warEventId === undefined)) return original.apply(FB, args);
      const w = FB.realmWars(state, 'player').filter(function (entry) {
        return ctx.warId !== undefined ? entry.id === ctx.warId : entry.eventId === ctx.warEventId;
      })[0];
      if (!w && !emptyCampaign) return false;
      return FB.withOrdinaryWar(state, w ? w.id : null, function () { return original.apply(FB, args); });
    };
  }
  contextual('checkTrigger', 2);
  contextual('applyEffects', 2);
  contextual('resolveEventOption', 3);
  // Modal text and durable event messages must use the same campaign as effects.
  // A stale campaign renders neutral war tokens, never another active opponent.
  contextual('textParams', 3, true);
  const footing = FB.warFooting;
  FB.warFooting = function (state) {
    FB.ensureWars(state);
    const id = launches.get(state);
    if (!context(state) && id && FB.ordinaryWarById(state, id)) {
      return FB.withOrdinaryWar(state, id, function () { const result = footing(state); FB.assignCampaignHosts(state); return result; });
    }
    const result = footing(state);
    FB.assignCampaignHosts(state);
    return result;
  };
  const queue = FB.queueWarEvent;
  FB.queueWarEvent = function (state, id, ctx, extra) {
    const launched = launches.get(state);
    if (!context(state) && launched && FB.ordinaryWarById(state, launched)) {
      launches.delete(state);
      return FB.withOrdinaryWar(state, launched, function () { return queue(state, id, ctx, extra); });
    }
    return queue(state, id, ctx, extra);
  };
  const oldEnd = FB.endPlayerWar;
  const peaceCaptures = new WeakSet();
  function withPeaceReceipt(state, war, fn) {
    if (!war || !endpoint(war, 'player') || peaceCaptures.has(war)) return fn();
    const p = state.player;
    const before = { gold:p.gold, prestige:p.prestige, piety:p.piety,
      provs:(p.provs || []).slice(), liege:p.liege || null, tier:p.tier };
    peaceCaptures.add(war);
    try { return fn(); }
    finally {
      peaceCaptures.delete(war);
      if (war.status === 'ended' && war.hostileReportId) {
        FB.updateHostileEvent(state, war.hostileReportId, { peaceTerms:{
          gold:p.gold - before.gold, prestige:p.prestige - before.prestige,
          piety:p.piety - before.piety,
          lost:before.provs.filter(function (pid) { return (p.provs || []).indexOf(pid) < 0; }),
          gained:(p.provs || []).filter(function (pid) { return before.provs.indexOf(pid) < 0; }),
          oldLiege:before.liege, newLiege:p.liege || null, oldTier:before.tier, newTier:p.tier,
          truceUntil:FB.truceExpiry(state, 'player', war.enemy) || null,
          enforcedCampaign:war.enforcementOf && war.result === 'victory' ? war.enforcementOf : null
        } });
      }
    }
  }
  FB.endPlayerWar = function (state, invalid, warId) {
    FB.ensureWars(state);
    const c = context(state), list = FB.realmWars(state, 'player');
    const w = warId ? FB.ordinaryWarById(state, warId) : c ? current(state, 'player') : list.length === 1 ? list[0] : null;
    if (!w) return false;
    // Decide before the war closes: the renounced lord must still be alive.
    const returnLiege = !invalid && FB.independenceReturnLiege ? FB.independenceReturnLiege(state, w) : null;
    const retainedFocus = state.player.focus, retainedBack = state.player.focusBack;
    const result = FB.withOrdinaryWar(state, w.id, function () {
      const flags = state.player.flags || {};
      const otherCaptive = flags.in_prison && (flags.intrigue_captive || flags.intrigue_legal_custody ||
        state.player.captiveWarId && state.player.captiveWarId !== w.id);
      const captive = flags.in_prison;
      if (otherCaptive) delete flags.in_prison;
      try { return oldEnd(state, invalid); }
      finally {
        if (otherCaptive) flags.in_prison = captive;
        else if (!flags.in_prison) {
          delete state.player.captiveWarId;
          delete state.player.captivityProfileId;
        }
        FB.assignCampaignHosts(state);
      }
    });
    w.occupations = {};
    if (w.countyChallenge) FB.finishCountyChallenge(state, w);
    if (returnLiege) FB.restoreRenouncedLiege(state, returnLiege);
    // However the rising ends, the war settles it; no court tries it again.
    settleRebellionCases(state, w);
    if (FB.realmWars(state, 'player').length || FB.greatHolyWarCamp(state, 'player')) {
      state.player.focus = retainedFocus; state.player.focusBack = retainedBack;
    } else delete (state.military || {}).player;
    FB.validateFocus(state);
    return result;
  };
  FB.settleOrdinaryWar = function (state, id, result, completingEnforcement) {
    const w = FB.ordinaryWarById(state, id);
    if (!w || ['victory', 'white_peace', 'defeat', 'invalid'].indexOf(result) < 0) return false;
    w.result = result;
    if (endpoint(w, 'player') && !(FB.officeMandates && FB.officeMandates.warAppointment(state,id))) FB.endPlayerWar(state, result === 'invalid', id);
    else {
      if (!(FB.officeMandates && FB.officeMandates.warAppointment(state,id)))
        FB.concludeOrdinaryWar(state, w.attacker, w, result === 'invalid');
      settleRebellionCases(state, w);
      w.status = 'ended'; w.endedTurn = state.turn;
      invalidateWars(state);
    }
    w.occupations = {};
    if (FB.officeMandates && FB.officeMandates.warAppointment(state,id))
      FB.governmentRecognition.finishOfficeDispute(state,w,result);
    (state.armies || []).forEach(function (a) {
      if (a.warId === id) { a.warId = null; a.path = []; a.goal = null; a.huntPrey = null; }
    });
    FB.assignCampaignHosts(state);
    rows(state).filter(function (other) { return other.enforcementOf === id && other.id !== completingEnforcement; }).forEach(function (other) {
      FB.settleOrdinaryWar(state, other.id, 'invalid');
    });
    return true;
  };

  /* Player-initiated settlements (docs/designs/war.md). The war balance is a
     read-only projection from the player's side of occupied objectives, field
     battles and relative strength. White peace and victory demands may be
     refused: each attempt spends a day and starts a one-season cooldown on the
     war record. Conceding objectives and submission are always accepted.
     Conquest still requires every objective; nothing here awards land to the
     player. */
  const PEACE_OFFER_COOLDOWN = 90;
  const PEACE_DEMAND_BALANCE = 25;
  function warEnemy(w) { return w.attacker === 'player' ? w.defender : w.attacker; }
  function peaceOfferCooldown(state, w) {
    return typeof w.peaceOfferTurn === 'number'
      ? Math.max(0, w.peaceOfferTurn + PEACE_OFFER_COOLDOWN - state.turn) : 0;
  }
  FB.warBalance = function (state, id) {
    const w = FB.ordinaryWarById(state, id);
    if (!w || !endpoint(w, 'player')) return null;
    const need = Math.max(1, Number(FBDATA.balance.warWinsToTakeProvince) || 3);
    const objectives = w.objectives || [];
    const occupied = objectives.filter(function (o) {
      return w.occupations[o.target] && w.occupations[o.target].occupied;
    }).length;
    const occupation = objectives.length
      ? Math.round(50 * occupied / objectives.length) * (w.attacker === 'player' ? 1 : -1) : 0;
    const battles = Math.round(FB.clamp(((w.wins || 0) - (w.losses || 0)) / need, -1, 1) * 30);
    const mine = state.realms.player && state.realms.player.alive ? FB.realmStrength(state, 'player') : 0;
    const theirs = FB.realmStrength(state, warEnemy(w));
    const strength = Math.round(FB.clamp((Math.max(1, mine) / Math.max(1, theirs) - 1) * 20, -20, 20));
    return {
      total:FB.clamp(occupation + battles + strength, -100, 100),
      occupation:occupation, battles:battles, strength:strength,
      occupied:occupied, objectives:objectives.length, seasons:w.seasons || 0
    };
  };
  FB.warPeaceOptions = function (state, id) {
    const w = FB.ordinaryWarById(state, id);
    const balance = w && FB.warBalance(state, id);
    if (!balance) return null;
    const enemy = warEnemy(w);
    const captive = !!(state.player.flags && state.player.flags.in_prison);
    const cooldown = peaceOfferCooldown(state, w);
    const exhaustion = Math.min(1, balance.seasons / 32);
    const consent = FB.political.consent(state, { kind:'realm', id:'player' }, 'treaty', { warId:id });
    const offerReason = !consent.allowed ? FB.T('The required consent to this treaty is missing.') : captive ? FB.T('You cannot negotiate while held captive.')
      : cooldown ? FB.T('The enemy will hear another offer in {days} days.', { days:cooldown }) : '';
    const rebellion = !!(FB.playerRebellionWar && FB.playerRebellionWar(w));
    const out ={ balance:balance, enemy:enemy, cooldown:cooldown, rebellion:rebellion,
      // who the player answers to if this war ends without securing independence
      returnLiege:FB.independenceReturnLiege ? FB.independenceReturnLiege(state, w) : null,
      terms:FB.warTermsCost ? FB.warTermsCost(state, w) : null };
    out.white = {
      chance:FB.clamp(0.15 + balance.total / 100 * 0.6 + exhaustion * 0.35, 0.02, 0.95),
      ready:!offerReason, reason:offerReason
    };
    const demandReason = offerReason || (balance.total < PEACE_DEMAND_BALANCE
      ? FB.T('Requires war balance of +{balance}.', { balance:PEACE_DEMAND_BALANCE }) : '');
    out.demand = {
      kind:rebellion ? 'recognition' : w.defending ? 'reparations' : 'tribute',
      gold:rebellion ? 0 : FB.treasuryOffer(state, enemy, 25),
      prestige:w.defending ? 10 : FB.warPrestigeReward(w, 'tribute'),
      chance:FB.clamp((balance.total - 20) / 80 * 0.8 + exhaustion * 0.2, 0.05, 0.9),
      minimum:PEACE_DEMAND_BALANCE, ready:!demandReason, reason:demandReason
    };
    if (w.defending && territorial(w) && w.objectives.length) {
      out.concede = {
        counties:w.objectives.map(function (o) { return o.target; }),
        prestige:Math.min(state.player.prestige, 5),
        ready:!captive && consent.allowed, reason:!consent.allowed ? FB.T('The required consent to this treaty is missing.') : captive ? FB.T('You cannot negotiate while held captive.') : ''
      };
    }
    if (w.defending) {
      const eligible = FB.withOrdinaryWar(state, id, function () {
        return FB.submissionOfferEligible ? FB.submissionOfferEligible(state, true) : false;
      });
      if (eligible) out.submit = { liege:enemy, prestige:Math.min(state.player.prestige, 15), ready:consent.allowed };
    }
    return out;
  };
  FB.proposeWarPeace = function (state, id, kind) {
    const options = FB.warPeaceOptions(state, id);
    const option = options && (kind === 'demand' ? options.demand : options.white);
    if (!option || !option.ready) return null;
    const w = FB.ordinaryWarById(state, id), enemy = state.realms[options.enemy];
    w.peaceOfferTurn = state.turn;
    if (!FB.chance(option.chance)) {
      FB.news(state, FB.msg(kind === 'demand' ? 'news.war.demand_refused' : 'news.war.white_peace_refused',
        kind === 'demand' ? '{enemy} refuses your terms. The war goes on.' : '{enemy} refuses peace. The war goes on.',
        { enemy:enemy ? FB.realmNameParam(state, enemy) : '' }));
      return { accepted:false, kind:kind };
    }
    let gold = 0, prestige = 0;
    if (kind === 'demand' && option.kind === 'recognition') {
      w.independenceSecured = 1;
      prestige = option.prestige;
      state.player.prestige += prestige;
      FB.news(state, FB.msg('news.war.independence_recognized',
        '👑 {enemy} recognizes your independence and the war ends.', { enemy:enemy ? FB.realmNameParam(state, enemy) : '' }));
    } else if (kind === 'demand') {
      gold = option.gold;
      if (gold && !FB.treasuryTransfer(state, FB.treasuryCounterparty(state, options.enemy), 'player', gold)) gold = 0;
      prestige = option.prestige;
      state.player.prestige += prestige;
      FB.news(state, FB.msg(option.kind === 'reparations' ? 'news.war.reparations_accepted' : 'news.war.tribute_accepted',
        option.kind === 'reparations' ? '🕊 {enemy} pays {money:gold} in reparations and the war ends.'
          : '🕊 {enemy} pays {money:gold} in tribute and the war ends.',
        { enemy:enemy ? FB.realmNameParam(state, enemy) : '', gold:gold }), gold ? { outcomeImpacts:[{ type:'gold', amount:gold }] } : undefined);
    } else {
      FB.news(state, FB.msg('news.war.white_peace_accepted',
        '🕊 {enemy} accepts white peace. No land changes hands.', { enemy:enemy ? FB.realmNameParam(state, enemy) : '' }));
    }
    FB.settleOrdinaryWar(state, id, 'white_peace');
    return { accepted:true, kind:kind, gold:gold, prestige:prestige };
  };
  FB.concedeWarObjectives = function (state, id) {
    const options = FB.warPeaceOptions(state, id);
    if (!options || !options.concede || !options.concede.ready) return false;
    const w = FB.ordinaryWarById(state, id);
    state.player.prestige = Math.max(0, state.player.prestige - options.concede.prestige);
    FB.news(state, FB.msg('news.war.objectives_conceded',
      '🏳 You cede {counties} to {enemy} to end the war.', {
        counties:options.concede.counties.map(function (pid) { return FB.world.byId[pid].name; }).join(', '),
        enemy:state.realms[options.enemy] ? FB.realmNameParam(state, state.realms[options.enemy]) : ''
      }));
    w.objectives.forEach(function (o) {
      w.occupations[o.target] = Object.assign({}, w.occupations[o.target], { occupied:true });
    });
    return finishObjectives(state, w);
  };
  FB.submitInWar = function (state, id) {
    const options = FB.warPeaceOptions(state, id);
    if (!options || !options.submit || !options.submit.ready) return false;
    FB.withOrdinaryWar(state, id, function () { FB.fns.war_submit(state, { warId:id }); });
    return !FB.ordinaryWarById(state, id);
  };

  FB.fabricatedClaimsOf = function (state) {
    const p = state.player, stored = p.fabricatedClaims || {};
    const all = Object.keys(stored).sort().map(function (pid) { return stored[pid]; });
    const old = typeof p.fabricatedClaim === 'string' ? { pid:p.fabricatedClaim } : p.fabricatedClaim;
    if (old && !stored[old.pid]) all.push(old);
    return all.filter(function (c) {
      return c && FB.world.byId[c.pid] && !FB.world.byId[c.pid].wasteland &&
        !!FB.settlementCountyHolder(state, c.pid) && FB.settlementCountyHolder(state, c.pid) !== 'player';
    });
  };
  FB.saveFabricatedClaim = function (state, pid) {
    const p = state.player, claims = FB.fabricatedClaimsOf(state);
    p.fabricatedClaims = {};
    claims.forEach(function (c) { p.fabricatedClaims[c.pid] = c; });
    if (pid) p.fabricatedClaims[pid] = { pid:pid, madeTurn:state.turn };
    delete p.fabricatedClaim;
  };
  FB.consumeFabricatedClaim = function (state, pid) {
    FB.saveFabricatedClaim(state);
    delete state.player.fabricatedClaims[pid];
  };
  FB.territorialWarRights = function (state, rid, pid) {
    const out = [], dj = FB.dejureOf(pid), r = state.realms[rid];
    if (!r || !r.alive) return out;
    out.push.apply(out, FB.customaryWarRights(state, rid, pid));
    if (rid === 'player') {
      const p = state.player;
      const titles = { duchy:FB.station.isDucal(p, state) ? FB.playerDuchies(state) : [],
        kingdom:FB.station.isRoyal(p, state) ? FB.playerKingdoms(state) : [],
        empire:FB.station.isImperial(p, state) ? FB.playerEmpires(state) : [] };
      ['duchy', 'kingdom', 'empire'].forEach(function (kind) {
        if (dj[kind] && titles[kind].indexOf(dj[kind]) >= 0) out.push({
          type:'dejure', target:pid, titleKind:kind, titleId:dj[kind] });
      });
      if (FB.fabricatedClaimsOf(state).some(function (c) { return c.pid === pid; })) out.push({ type:'fabricated', target:pid });
    } else {
      // AI houses press the region of their recognized principal dignity.
      const capital = FB.dejureOf(r.capital);
      const kind = FB.realmRank.isImperial(r, state) ? 'empire' : FB.realmRank.isRoyal(r, state) ? 'kingdom' : FB.realmRank.isDucal(r, state) ? 'duchy' : null;
      if (kind && capital[kind] && capital[kind] === dj[kind]) out.push({
        type:'dejure', target:pid, titleKind:kind, titleId:dj[kind] });
    }
    return out;
  };
  FB.customaryWarRights = function (state, rid, pid) {
    const province = FB.world && FB.world.byId[pid];
    if (!province || province.wasteland) return [];
    // Rulers who share a divided realm have their own causes in any county.
    let rights = FB.realmDivision.warRights(state, rid, pid);
    const actors = [{ kind:'realm', id:rid }];
    if (rid === 'player') actors.push({ kind:'character', id:state.player.charId });
    if (!FB.dejureOf(pid).duchy && FB.political.territorialClaims) actors.forEach(function (actor) {
      rights = rights.concat(FB.political.territorialClaims(state, actor, pid));
    });
    return rights.map(function (right) {
      return { type:'customary', target:pid, rightId:right.id, basis:right.basis };
    });
  };
  function territorialRightsForInspection(state, rid, pid, inspection) {
    if (!inspection) return FB.territorialWarRights(state, rid, pid);
    if (!own(inspection.rights, pid)) {
      inspection.rights[pid] = FB.territorialWarRights(state, rid, pid);
    }
    return inspection.rights[pid];
  }
  FB.claimPackageCandidates = function (state, rid, enemy, inspection) {
    const candidates = [];
    FB.realmTerritory(state, enemy).slice().sort().forEach(function (pid) {
      if (FB.warTargetDefender(state, rid, pid) !== enemy) return;
      const rights = territorialRightsForInspection(state, rid, pid, inspection);
      if (rights.length) candidates.push({ target:pid, enemy:enemy, justifications:rights });
    });
    return candidates;
  };
  function packageKey(attacker, causes) {
    return JSON.stringify([attacker, causes[0] && causes[0].enemy,
      causes.map(function (c) {
        const key = [c.target, c.type, c.titleKind || '', c.titleId || ''];
        if (c.type === 'customary') key.push(c.rightId || '');
        return key;
      }).sort()]);
  }
  function liegeOf(state, rid) {
    return FB.governments.call(state, rid, 'diplomacy', 'subjectRelation', {}).liegeId;
  }
  FB.vassalWarLaw = function (state, rid, enemy) {
    const sovereign = FB.topRealm(state, rid);
    const family = sovereign === FB.topRealm(state, enemy) ? 'internal_peace' : 'external_campaigns';
    const record = state.warLaws && state.warLaws[sovereign] && state.warLaws[sovereign][family];
    return { sovereign:sovereign, liege:liegeOf(state, rid) || null,
      family:family, level:record && record.level || 'customary' };
  };
  FB.warDeclarationPreview = function (state, rid, causes, inspection) {
    const out = { valid:false, reason:'', unlawful:false, law:null, key:null };
    function fail(text) { out.reason = text; return out; }
    if (!FB.political.consent(state, { kind:'realm', id:rid }, 'war', { causes:causes }).allowed) return fail(FB.T('The required consent to this war is missing.'));
    // A war already under way is not a declaration, so a ruler's age cannot end it.
    if (rid === 'player' && !(inspection && inspection.existingConflict === true) &&
        FB.minorRulerRestriction(state)) return fail(FB.minorRulerRestriction(state));
    if (rid === 'player' && FB.fiscalRestriction && FB.fiscalRestriction(state)) return fail(FB.fiscalRestriction(state));
    if (causes && causes.some(function (cause) {
      return !FB.governments.call(state, rid, 'diplomacy', 'goalAllowed', { cause:cause });
    })) return fail(FB.T('This government cannot pursue that war objective.'));
    const realm = state.realms[rid];
    if (!realm || !realm.alive || !causes || !causes.length) return fail(FB.T('A landed ruler and a war objective are required.'));
    if (rid === 'player' && (!FB.station.rulesRealm(state.player, state) || state.player.flags.in_prison) &&
        causes[0].type !== 'restoration') return fail(FB.T('You must rule a county and be free to command.'));
    const enemy = causes[0].enemy;
    if (!enemy || !state.realms[enemy] || !state.realms[enemy].alive || enemy === rid) return fail(FB.T('That opponent is no longer available.'));
    if (FB.ordinaryWarBetween(state, rid, enemy)) return fail(FB.T('You already have a campaign against this opponent.'));
    if (FB.truceExpiry(state, rid, enemy)) return fail(FB.truceText(state, rid, enemy));
    if (FB.areAlliedSnapshot && FB.areAlliedSnapshot(state, rid, enemy)) return fail(FB.T('Your alliance protects this opponent.'));
    if (rid === 'player' && state.pacts && state.pacts[enemy] > state.turn) return fail(FB.T('Your peace pact protects this opponent.'));
    const camp = FB.greatHolyWarCamp(state, rid);
    if (camp && camp === FB.greatHolyWarCamp(state, enemy)) return fail(FB.T('You share a holy-war camp with this ruler.'));
    const special = ['restoration', 'caliphate', 'independence', 'defection', 'enforcement'].indexOf(causes[0].type) >= 0;
    if (special && rid === 'player') {
      const me = state.chars[state.player.charId];
      if (causes[0].type === 'restoration' && (!me || !me.restorationRight || me.restorationRight.realmId !== enemy)) return fail(FB.T('You have no restoration right against this ruler.'));
      if (causes[0].type === 'caliphate' && !FB.caliphateWarClaimantEligible(state)) return fail(FB.T('You are not eligible to claim this office.'));
      if (['independence', 'defection', 'enforcement'].indexOf(causes[0].type) >= 0) return fail(FB.T('Use the dedicated political action for this campaign.'));
    }
    const selected = {}, frontier = inspection ? inspection.frontier : FB.realmTerritory(state, rid), starts = [];
    for (const cause of causes) {
      if (cause.enemy !== enemy || selected[cause.target]) return fail(FB.T('Choose distinct objectives against one defender.'));
      if (causes.length > 1 && ['dejure', 'fabricated', 'customary'].indexOf(cause.type) < 0) return fail(FB.T('Only lawful territorial claims can be combined.'));
      if (special && causes.length > 1) return fail(FB.T('This campaign has one distinct outcome.'));
      if (!special) {
        if (FB.warTargetDefender(state, rid, cause.target) !== enemy) return fail(FB.T('An objective is no longer held by that defender.'));
        if (cause.type !== 'aggression' && !territorialRightsForInspection(state, rid, cause.target, inspection).some(function (right) {
          return right.type === cause.type && (right.titleKind || '') === (cause.titleKind || '') && (right.titleId || '') === (cause.titleId || '') &&
            (right.rightId || '') === (cause.rightId || '') &&
            (cause.type !== 'customary' || right.basis === cause.basis);
        })) return fail(FB.T('You no longer hold that territorial right.'));
      }
      selected[cause.target] = 1;
      if (frontier.some(function (pid) {
        /* A snapshot conflict may already have its existing host at the
           objective. This pure inspection mode grants no declaration permit. */
        return !!(FB.world.adj[pid] || {})[cause.target] ||
          inspection && inspection.existingConflict === true && pid === cause.target;
      })) starts.push(cause.target);
    }
    if (!special) {
      const visited = {}, queue = starts.length ? [starts[0]] : [];
      while (queue.length) {
        const pid = queue.shift();
        if (visited[pid]) continue;
        visited[pid] = 1;
        Object.keys(FB.world.adj[pid] || {}).forEach(function (nb) { if (selected[nb] && !visited[nb]) queue.push(nb); });
      }
      if (Object.keys(visited).length !== causes.length) return fail(FB.T('Claims must form one connected package touching your frontier.'));
    }
    out.key = packageKey(rid, causes);
    out.law = FB.vassalWarLaw(state, rid, enemy);
    if (!special && out.law.liege && out.law.level !== 'customary') {
      const permission = state.warPermissions && state.warPermissions[out.key];
      out.unlawful = out.law.level === 'prohibited' || !permission || permission.liege !== out.law.liege;
    }
    out.valid = true;
    return out;
  };
  FB.requestWarPermission = function (state, rid, causes) {
    const preview = FB.warDeclarationPreview(state, rid, causes);
    if (!preview.valid || preview.law.level !== 'permission' || !preview.law.liege ||
        FB.ordinaryWarBetween(state, rid, preview.law.liege)) return false;
    state.warPermissionRequests = state.warPermissionRequests || {};
    state.warPermissionRequests[preview.key] = { attacker:rid, liege:preview.law.liege,
      causes:causes.map(function (c) { return Object.assign({}, c); }), turn:state.turn };
    if (preview.law.liege !== 'player') {
      const lawful = causes.every(function (c) { return c.type !== 'aggression'; });
      const standing = rid === 'player' ? FB.standingOf(state, { kind:'realm', id:preview.law.liege }) : Number(state.realms[rid].favor) || 0;
      return FB.answerWarPermission(state, preview.key, lawful && standing >= 0);
    }
    return true;
  };
  FB.answerWarPermission = function (state, key, grant) {
    const request = state.warPermissionRequests && state.warPermissionRequests[key];
    if (!request || request.liege !== liegeOf(state, request.attacker)) return false;
    delete state.warPermissionRequests[key];
    if (!grant) return false;
    state.warPermissions = state.warPermissions || {};
    state.warPermissions[key] = { liege:request.liege, turn:state.turn };
    return true;
  };
  FB.fns.war_peace_demand_valid = function (state, ctx) {
    const w = ctx && FB.ordinaryWarById(state, ctx.warId), d = w && w.peaceDemand;
    return !!(w && w.attacker === 'player' && d && d.status === 'pending' &&
      d.liege === ctx.demandLiege && d.deadline === ctx.demandDeadline &&
      d.liege === liegeOf(state, 'player') && state.realms[d.liege] && state.realms[d.liege].alive && state.turn < d.deadline);
  };
  FB.fns.war_peace_demand_comply = function (state, ctx) {
    return FB.fns.war_peace_demand_valid(state, ctx) && FB.answerPeaceDemand(state, ctx.warId, true);
  };
  FB.fns.war_peace_demand_refuse = function (state, ctx) {
    return FB.fns.war_peace_demand_valid(state, ctx) && FB.answerPeaceDemand(state, ctx.warId, false);
  };
  ['comply', 'refuse'].forEach(function (answer) {
    function demandImpact(ctx, resolved) {
      return { type:'system', system:'war', warId:ctx.warId,
        action:answer === 'comply' ? 'white_peace' : 'peace_demand_refused',
        resolved:resolved };
    }
    FB.eventImpactAdapters['war_peace_demand_' + answer] = {
      preview:function (state, ctx) {
        return FB.fns.war_peace_demand_valid(state, ctx)
          ? [demandImpact(ctx, false)] : [];
      },
      capture:function (state, ctx) {
        return FB.fns.war_peace_demand_valid(state, ctx)
          ? FB.ordinaryWarById(state, ctx.warId) : null;
      },
      report:function (state, before, ctx) {
        if (!before || !before.peaceDemand || before.peaceDemand.status !==
            (answer === 'comply' ? 'complied' : 'refused')) return [];
        return [demandImpact(ctx, true)];
      }
    };
  });
  FB.queuePeaceDemand = function (state, w) {
    const d = w && w.peaceDemand;
    if (!d || d.eventQueued || w.attacker !== 'player') return;
    const ctx = { warId:w.id, demandLiege:d.liege, demandDeadline:d.deadline };
    if (!FB.fns.war_peace_demand_valid(state, ctx)) return;
    const item = FB.withOrdinaryWar(state, w.id, function () { return FB.queueWarEvent(state, 'war_peace_demand', ctx); });
    if (item) d.eventQueued = true;
  };
  const demandTextParams = FB.textParams;
  FB.textParams = function (state, viewer, source, ctx, semantic) {
    const out = demandTextParams(state, viewer, source, ctx, semantic);
    if (state && ctx && ctx.demandDeadline !== undefined) {
      const date = FB.dateAtTurn(state, ctx.demandDeadline);
      out.peaceDeadline = FB.T('{season} {day}, {year}', { season:FB.seasonName(date.season), day:date.day, year:date.year });
    }
    return out;
  };
  FB.aggressionDeclarationCount = function (state, rid) {
    const realm = state.realms && state.realms[rid];
    const count = realm && realm.aggressionDeclarations;
    return Number.isSafeInteger(count) && count > 0 ? count : 0;
  };
  FB.applyAggressionConquest = function (state, war, pid) {
    const sequence = Number.isSafeInteger(war.aggressionSequence) && war.aggressionSequence > 0
      ? war.aggressionSequence : 1;
    const def = FBDATA.modifiers.conquered_without_right;
    const support = (def.fx.commonVoice || 0) + (def.supportPerStack || 0) * (sequence - 1);
    FB.addModifier(state, 'conquered_without_right', pid, {
      supportStacks:sequence - 1, supportDebt:Math.max(0, -support)
    });
  };
  function recordAggressionDeclaration(state, war) {
    if (war.aggressionSequence || !(war.countyChallenge && war.countyChallenge.justification === 'usurpation') &&
        !(war.objectives || []).some(function (o) { return o.type === 'aggression'; })) return;
    const realm = state.realms[war.attacker];
    if (!realm) return;
    const sequence = FB.aggressionDeclarationCount(state, war.attacker) + 1;
    realm.aggressionDeclarations = sequence;
    war.aggressionSequence = sequence;
    const burden = FBDATA.modifiers.aggressive_rule;
    const hit = Math.max(0, -(burden.fx.commonVoice || 0) - (burden.supportPerStack || 0) * (sequence - 1));
    for (const pid of FB.realmTerritory(state, war.attacker)) {
      const records = FB.countyModifierRecords(state, pid);
      const existing = records.filter(function (record) { return record.id === 'aggressive_rule'; })[0];
      const remaining = existing ? Math.max(0, -FB.modifierEffects(state, existing.id, existing).commonVoice) : 0;
      FB.addModifier(state, 'aggressive_rule', pid, {
        supportDebt:remaining + hit, silent:true
      });
      const conquered = records.filter(function (record) { return record.id === 'conquered_without_right'; })[0];
      if (conquered) FB.addModifier(state, conquered.id, pid, {
        supportDebt:Math.max(0, -FB.modifierEffects(state, conquered.id, conquered).commonVoice), silent:true
      });
    }
    FB.news(state, FB.msg('news.war.aggressive_rule',
      'A war without right gives {realm} {support} Popular support in every county it currently rules. The penalty recovers yearly over {days} days without another unjust declaration.',
      { realm:FB.realmNameParam(state, realm), support:-hit, days:burden.days }));
  }
  FB.recordWarDeclaration = function (state, war, preview) {
    recordAggressionDeclaration(state, war);
    war.unlawful = !!preview.unlawful;
    if (state.warPermissions && preview.key) delete state.warPermissions[preview.key];
    if (!war.unlawful) return;
    war.peaceDemand = { liege:preview.law.liege, deadline:state.turn + 90, status:'pending' };
    if (war.attacker === 'player') FB.adjustStanding(state, { kind:'realm', id:preview.law.liege }, -20, 'war:unlawful');
    else if (preview.law.liege === 'player') FB.adjustStanding(state, { kind:'realm', id:war.attacker }, -20, 'war:unlawful');
    else state.realms[war.attacker].favor = FB.clamp((Number(state.realms[war.attacker].favor) || 0) - 20, -100, 100);
    FB.news(state, FB.msg('news.war.unlawful', '{realm} breaks the sovereign peace. The {term:liege} demands an end to the campaign within 90 days.', {
      realm:FB.realmNameParam(state, state.realms[war.attacker]) }));
    FB.queuePeaceDemand(state, war);
  };
  FB.answerPeaceDemand = function (state, id, comply) {
    const w = FB.ordinaryWarById(state, id);
    if (!w || !w.peaceDemand || w.peaceDemand.status !== 'pending' ||
        state.turn >= w.peaceDemand.deadline || w.peaceDemand.liege !== liegeOf(state, w.attacker)) return false;
    w.peaceDemand.status = comply ? 'complied' : 'refused';
    if (comply) FB.settleOrdinaryWar(state, id, 'white_peace');
    return true;
  };
  FB.startPeaceEnforcement = function (state, id) {
    const unlawful = FB.ordinaryWarById(state, id), demand = unlawful && unlawful.peaceDemand;
    if (!demand || demand.status !== 'refused' || demand.liege !== liegeOf(state, unlawful.attacker)) return false;
    if (FB.ordinaryWarBetween(state, demand.liege, unlawful.attacker) ||
        FB.truceExpiry(state, demand.liege, unlawful.attacker)) return false;
    const target = state.realms[unlawful.attacker].capital;
    const w = FB.registerOrdinaryWar(state, demand.liege, { enemy:unlawful.attacker,
      target:target, legacy:false, casus:{ type:'enforcement', target:target },
      objectives:[{ target:target, type:'enforcement' }], enforcementOf:id });
    if (endpoint(w, 'player')) FB.withOrdinaryWar(state, w.id, function () {
      FB.warFooting(state);
      FB.announcePlayerDefense(state, w);
    });
    return !!w;
  };
  FB.announcePlayerDefense = function (state, war) {
    war = war || FB.ordinaryWarById(state, launches.get(state)) || current(state, 'player');
    if (!war || war.defender !== 'player' || war.defenseAnnounced) return;
    if (launches.get(state) === war.id) launches.delete(state);
    war.defenseAnnounced = true;
    const realm = state.realms[war.attacker];
    FB.news(state, war.enforcementOf
      ? FB.msg('news.war.enforcement_declared',
        '{realm} declares war to enforce the peace after your refusal to end an unlawful campaign.',
        { realm:realm ? FB.realmNameParam(state, realm) : war.attacker })
      : FB.msg('news.war.defense_declared', '{realm} has declared war on you.',
        { realm:realm ? FB.realmNameParam(state, realm) : war.attacker }));
    FB.withOrdinaryWar(state, war.id, function () {
      FB.queueWarEvent(state, war.enforcementOf ? 'war_enforcement_defense' : 'war_defense_muster', {});
    });
  };
  FB.startClaimPackageWar = function (state, causes, options) {
    if (FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
    FB.ensureWars(state);
    const preview = FB.warDeclarationPreview(state, 'player', causes);
    options = options || {};
    if (!preview.valid || (preview.unlawful && !options.confirmUnlawful)) return false;
    if (causes.length === 1) return FB.startPlayerWar(state, causes[0], options);
    const c = state.chars[state.player.charId];
    const sacrilege = causes.some(function (cause) {
      return FB.sameFaithHeadWarPolicy(state, c.religion, cause.enemy, cause.target) === 'sacrilege';
    });
    if (sacrilege && !options.confirmSacrilege) return false;
    const w = FB.registerOrdinaryWar(state, 'player', { enemy:causes[0].enemy,
      target:causes[0].target, legacy:false, casus:{ type:'claims', target:causes[0].target },
      objectives:causes.map(function (cause) { return Object.assign({}, cause); }) });
    FB.recordWarDeclaration(state, w, preview);
    state.player.prestige += 5;
    if (sacrilege) FB.applySacrilegiousWarConsequences(state, c.religion);
    FB.withOrdinaryWar(state, w.id, function () { FB.warFooting(state); FB.queueWarEvent(state, 'war_muster', {}); });
    return true;
  };

  function territorial(w) {
    // AI arrest resistance follows the same occupation/peace path as annual
    // AI breakaways. Player independence keeps its dedicated outcome handler.
    return (!endpoint(w, 'player') && w.casus && w.casus.type === 'independence') ||
      ['claims', 'dejure', 'fabricated', 'customary', 'aggression', 'border', 'consolidation', 'enforcement', 'county_replacement', 'office_acclamation'].indexOf(w.casus && w.casus.type || 'border') >= 0;
  }
  function finishObjectives(state, w) {
    return withPeaceReceipt(state, w, function () { return finishObjectivesApply(state, w); });
  }
  function finishObjectivesApply(state, w) {
    if (!w.objectives.length || !w.objectives.every(function (o) { return w.occupations[o.target] && w.occupations[o.target].occupied; })) return false;
    if (FB.officeMandates && FB.officeMandates.warAppointment(state,w.id))
      return FB.settleOrdinaryWar(state,w.id,'victory');
    if (w.countyChallenge) {
      if (!FB.completeCountyChallenge(state, w)) return FB.settleOrdinaryWar(state, w.id, 'invalid');
      if (FB.noteLifeConquest) FB.noteLifeConquest(state, w.attacker, w.objectives[0].target);
    } else if (w.enforcementOf) {
      FB.settleOrdinaryWar(state, w.enforcementOf, 'white_peace', w.id);
      if (w.defender === 'player') state.player.prestige = Math.max(0, state.player.prestige - 50);
      else state.realms[w.defender].prestige = Math.max(0, (Number(state.realms[w.defender].prestige) || 0) - 50);
    } else {
      const refused = w.objectives.filter(function (o) { return !takesConquest(state, w.attacker, o.target); });
      const gains = w.objectives.filter(function (o) { return refused.indexOf(o) < 0; });
      if (refused.length) {
        if (w.attacker === 'player') state.player.prestige += 50;
        else state.realms[w.attacker].prestige = (Number(state.realms[w.attacker].prestige) || 0) + 50;
        FB.news(state, FB.msg('news.war.victory_without_land',
          '{realm} wins its war over {counties} and gains prestige, but takes no land. Local communities do not rule conquered counties.', {
            realm:FB.realmNameParam(state, state.realms[w.attacker]),
            counties:refused.map(function (o) { return FB.world.byId[o.target].name; }).join(', ')
          }));
      }
      gains.forEach(function (o) {
        const sovereign = FB.topRealm(state, w.attacker), kept = keepsCounty(state, o.target);
        FB.transferProvince(state, o.target, sovereign);
        // A community or city stays holder; only control of its county is won.
        if (!kept) state.holder[o.target] = w.attacker;
        if (FB.noteLifeConquest) FB.noteLifeConquest(state, w.attacker, o.target);
        if (w.attacker === 'player') {
          if (!kept && state.player.provs.indexOf(o.target) < 0) state.player.provs.push(o.target);
          state.player.prestige += o.type === 'aggression' ? 0 : 50;
          if (o.type === 'fabricated') FB.consumeFabricatedClaim(state, o.target);
        } else if (!kept && (state.player.provs || []).indexOf(o.target) >= 0) {
          state.player.provs = state.player.provs.filter(function (pid) { return pid !== o.target; });
        }
        if (o.type === 'aggression' && FB.addModifier) FB.applyAggressionConquest(state, w, o.target);
        FB.damageCountyDevelopment(state, o.target);
        if (FB.damageCountyPopulation) FB.damageCountyPopulation(state, o.target, 'conquest');
        FB.news(state, kept ? FB.msg('news.war.objective_controlled',
          '{realm} gains control of {province} in the peace settlement. Its local government stays in place.', {
            realm:FB.realmNameParam(state, state.realms[w.attacker]), province:FB.world.byId[o.target].name
          }) : FB.msg('news.war.objective_awarded', '{realm} gains {province} in the peace settlement.', {
          realm:FB.realmNameParam(state, state.realms[w.attacker]), province:FB.world.byId[o.target].name }));
      });
      FB.invalidateRealmCache();
      if (w.defender === 'player' && !state.player.provs.length) {
        FB.setPlayerTier(state, 2);
        FB.changePlayerLiege(state, null, 'war:landless');
        if (state.realms.player) FB.markRealmDead(state, 'player');
      }
    }
    FB.settleOrdinaryWar(state, w.id, 'victory');
    if (w.countyChallenge) FB.realmBuryIfEmpty(state, w.countyChallenge.countId);
    FB.checkTierPromotions(state);
    return true;
  }
  FB.advanceOrdinaryObjectives = function (state, id, transitOnly) {
    const w = FB.ordinaryWarById(state, id);
    if (!w || !territorial(w)) return false;
    if (FB.officeMandates && FB.officeMandates.warAppointment(state,id) &&
        !FB.governmentRecognition.officeDisputeValid(state,w)) return FB.settleOrdinaryWar(state,id,'defeat');
    if (w.objectivePulseTurn === state.turn) return false;
    w.objectivePulseTurn = state.turn;
    if (w.enforcementOf && !FB.ordinaryWarById(state, w.enforcementOf)) return FB.settleOrdinaryWar(state, id, 'invalid');
    w.objectives = w.objectives.filter(function (o) {
      if (w.countyChallenge && FB.settlementCountyHolder(state, o.target) !== w.countyChallenge.countId) return false;
      return w.enforcementOf || FB.warCountyHeldBy(state, o.target, w.defender);
    });
    if (!w.objectives.length) return FB.settleOrdinaryWar(state, id, 'invalid');
    const siegeTargets = transitOnly ? [] : w.objectives.slice();
    (state.armies || []).forEach(function (a) {
      if (a.warId !== id || !endpoint(w, a.realm) || !(a.men > 0)) return;
      const pid = a.at, fort = FB.fortAt(state, pid);
      if (!fort || !fort.level || fort.ruined || w.objectives.some(function (o) { return o.target === pid; })) return;
      const homeRealm = FB.warCountyHeldBy(state, pid, w.defender) ? w.defender :
        FB.warCountyHeldBy(state, pid, w.attacker) ? w.attacker : null;
      if (!homeRealm) return;
      if (!w.occupations[pid]) w.occupations[pid] = { progress:0, occupied:false, homeRealm:homeRealm };
    });
    Object.keys(w.occupations).forEach(function (pid) {
      if (w.objectives.some(function (o) { return o.target === pid; })) return;
      const siege = w.occupations[pid];
      if (siege.homeRealm && FB.warCountyHeldBy(state, pid, siege.homeRealm)) siegeTargets.push({ target:pid });
      else delete w.occupations[pid];
    });
    for (const o of siegeTargets) {
      const siege = w.occupations[o.target] = w.occupations[o.target] || { progress:0, occupied:false };
      const homeRealm = siege.homeRealm || w.defender;
      const besieger = siege.occupied ? homeRealm : homeRealm === w.defender ? w.attacker : w.defender;
      const hosts = (state.armies || []).filter(function (a) {
        return a.realm === besieger && a.warId === id && a.at === o.target && !a.moveLeft && !(a.path || []).length;
      });
      const contested = (state.armies || []).some(function (a) {
        return a.at === o.target && hosts.some(function (h) { return FB.armiesHostile(state, h, a); });
      });
      if (!hosts.length) { siege.progress = Math.max(0, (siege.progress || 0) - 1); continue; }
      const pulse = FB.advanceFortSiegePulse(state, o.target, siege, {
        progressKey:'progress', levelKey:'fortLevel', hosts:hosts, contested:contested,
        progressAmount:1 + FB.techBonus(state, 'siege', besieger) * 3 });
      if (pulse && pulse.breached) {
        siege.occupied = !siege.occupied; siege.progress = 0; delete siege.fortLevel;
        FB.news(state, FB.msg('news.war.occupation_changed', '{realm} takes military control of {province}; legal ownership awaits peace.', {
          realm:FB.realmNameParam(state, state.realms[besieger]), province:FB.world.byId[o.target].name }));
      }
    }
    if (transitOnly) return false;
    w.target = (w.objectives.filter(function (o) { return !w.occupations[o.target].occupied; })[0] || w.objectives[0]).target;
    return finishObjectives(state, w);
  };
  const oldPlayerTick = FB.playerWarTick;
  FB.playerWarTick = function (state) {
    FB.ensureWars(state);
    FB.assignCampaignHosts(state);
    if (state.player.flags.in_prison && state.player.captiveWarId) {
      FB.withOrdinaryWar(state, state.player.captiveWarId, function () { FB.warCaptivityTick(state); });
    }
    rows(state).forEach(function (w) {
      if (w.lastSeasonTurn === state.turn) return;
      w.lastSeasonTurn = state.turn;
      if (!state.realms[w.attacker] || !state.realms[w.attacker].alive || !state.realms[w.defender] || !state.realms[w.defender].alive) {
        FB.settleOrdinaryWar(state, w.id, 'invalid'); return;
      }
      if (!endpoint(w, 'player') && FB.treasuryRetrenching &&
          FB.treasuryRetrenching(state, w.attacker)) {
        FB.settleOrdinaryWar(state, w.id, 'white_peace'); return;
      }
      if (!w.legacy && territorial(w)) {
        w.seasons++;
        FB.withOrdinaryWar(state, w.id, function () { FB.advanceOrdinaryObjectives(state, w.id); });
        if (w.status === 'active' && w.seasons >= 32) FB.settleOrdinaryWar(state, w.id, 'white_peace');
        if (w.status === 'active' && endpoint(w, 'player') && !state.player.flags.in_prison) {
          FB.withOrdinaryWar(state, w.id, function () { FB.queueWarEvent(state, 'war_council', {}); });
        }
      } else if (endpoint(w, 'player')) FB.withOrdinaryWar(state, w.id, function () {
        if (territorial(w)) FB.advanceOrdinaryObjectives(state, w.id, true);
        oldPlayerTick(state);
      });
      if (w.status === 'active' && w.peaceDemand) {
        if (w.peaceDemand.status === 'pending' && state.turn >= w.peaceDemand.deadline) w.peaceDemand.status = 'refused';
        if (w.peaceDemand.status === 'refused' && w.peaceDemand.liege !== 'player' &&
            FB.realmStrength(state, w.peaceDemand.liege) >= FB.realmStrength(state, w.attacker) * 1.2) FB.startPeaceEnforcement(state, w.id);
      }
    });
    FB.generateVassalCampaigns(state);
    const ended = Object.keys(state.wars).filter(function (id) { return state.wars[id] && state.wars[id].status === 'ended'; });
    ended.sort(function (a, b) { return (state.wars[b].endedTurn || 0) - (state.wars[a].endedTurn || 0) || (a < b ? -1 : 1); });
    ended.slice(64).forEach(function (id) { delete state.wars[id]; });
  };
  /* AI willingness uses the same next declaration sequence and modifier data
     as the actual penalties. No declarations or support records are changed. */
  FB.aiAggressionAssessment = function (state, rid, target, territory) {
    const sequence = FB.aggressionDeclarationCount(state, rid) + 1;
    const declaration = FBDATA.modifiers.aggressive_rule;
    const conquest = FBDATA.modifiers.conquered_without_right;
    const hit = Math.max(0, -(declaration.fx.commonVoice || 0) - (declaration.supportPerStack || 0) * (sequence - 1));
    const conquestHit = Math.max(0, -(conquest.fx.commonVoice || 0) - (conquest.supportPerStack || 0) * (sequence - 1));
    const threshold = FBDATA.balance.revoltArmedSupport === undefined ? -50 : FBDATA.balance.revoltArmedSupport;
    const counties = territory || FB.realmTerritory(state, rid);
    let worst = Infinity;
    for (const pid of counties) worst = Math.min(worst, FB.countyPopularSupport(state, pid) - hit);
    const previousConquest = FB.countyModifierRecords(state, target).filter(function (record) {
      return record.id === 'conquered_without_right';
    })[0];
    const replacedSupport = previousConquest ? FB.modifierEffects(state, previousConquest.id, previousConquest).commonVoice || 0 : 0;
    const targetSupport = FB.countyPopularSupport(state, target) - replacedSupport - conquestHit;
    const rebellion = FB.realmHasRebellion && FB.realmHasRebellion(state, rid);
    const allowed = counties.length > 0 && !rebellion && worst > threshold && targetSupport > threshold;
    // Penalize both the immediate realm-wide loss and a long-lived burden on
    // the prize. Projected appetite tolerates cost, never an imminent revolt.
    const burden = hit * Math.max(0, declaration.days || 0) / 360 / 200 +
      conquestHit * Math.max(0, conquest.days || 0) / 360 / 400;
    const realm = state.realms[rid];
    const policy = FB.aiDecisions.parameters(state,rid,'war');
    const appetite = realm && realm.ruler && realm.ruler.personality === 'bellicose' ? policy.bellicoseAppetite : policy.aggressionAppetite;
    return { allowed:allowed, chance:allowed ? Math.min(1, appetite / (1 + burden)) : 0,
      declarationHit:hit, conquestHit:conquestHit, worstOwnedSupport:worst, targetSupport:targetSupport };
  };

  /* An AI ruler holds a campaign whose target's forecast would cost a
     host at least balance.aiWeatherHoldCost: next season's supply weight
     times its march factor (FB.weatherForecastCost, js/weather.js), the
     factors the player sees in hardship, supply use and march days. A hard
     season reads 1.4 by default and holds; zero turns the hold off. One
     forecast read per target, with no draw. */
  FB.aiCampaignWeatherHolds = function (state, rid, target) {
    const limit = Number(FB.balanceFor(state, rid, 'aiWeatherHoldCost'));
    if (!(limit > 0) || !FB.weatherForecastCost || !target) return false;
    return FB.weatherForecastCost(state, target) >= limit;
  };

  FB.generateVassalCampaigns = function (state) {
    if (state.warAISeason === state.turn) return;
    state.warAISeason = state.turn;
    Object.keys(state.realms).sort().forEach(function (rid) {
      FB.realmCampaignAI(state, rid);
      FB.kingsAI.season(state, rid);
    });
  };
  /* Attacking ordinary wars plus an active great holy war, the count an AI
     court's war policy compares with maximumCommitments. */
  FB.realmAttackCommitments = function (state, rid) {
    const holy = state.greatHolyWar;
    const holyCommitment = holy && holy.phase === 'active' && ['attackers', 'defenders'].some(function (camp) {
      return (holy.participants[camp] || []).some(function (p) { return p.realm === rid; });
    });
    return FB.realmWars(state, rid).filter(function (w) { return w.attacker === rid; }).length + (holyCommitment ? 1 : 0);
  };
  FB.realmCampaignAI = function (state, rid) {
    const r = state.realms[rid];
    if (rid === 'player' || !r || !r.alive || !r.ruler || !FB.realmRank.isTerritorial(r, state)) return;
    const commitments = FB.realmAttackCommitments(state, rid);
    const policy = FB.aiDecisions.parameters(state,rid,'war');
    if (commitments >= policy.maximumCommitments || !FB.chance(FB.governments.call(state, rid, 'ai', 'goals', {}).warChance)) return;
    const seen = Object.create(null), candidates = [];
    // One ruler's read-only candidate pass; discard before another ruler can
    // declare, change Standing, or otherwise alter military projections.
    const inspection = { frontier:FB.realmTerritory(state, rid), rights:Object.create(null) };
    const strengths = Object.create(null);
    function strength(id) {
      if (!own(strengths, id)) strengths[id] = FB.realmStrength(state, id);
      return strengths[id];
    }
    const home = Object.create(null);
    inspection.frontier.forEach(function (pid) { home[pid] = true; });
    inspection.frontier.forEach(function (pid) {
      Object.keys(FB.world.adj[pid] || {}).forEach(function (nb) { if (!home[nb]) seen[nb] = true; });
    });
    // One bounded, stable border scan and one strength projection per defender.
    // The ceiling matches the pure policy protocol, including in imported maps.
    Object.keys(seen).sort().slice(0,2048).forEach(function (nb) {
      const enemy = FB.warTargetDefender(state, rid, nb);
      if (!enemy || strength(rid) < strength(enemy) * policy.minimumStrengthRatio) return;
      const rights = territorialRightsForInspection(state, rid, nb, inspection);
      const cause = Object.assign({ enemy:enemy }, rights[0] || { type:'aggression', target:nb });
      if (FB.sameFaithHeadWarPolicy(state, FB.realmReligionId(state, rid), enemy, nb)) return;
      const preview = FB.warDeclarationPreview(state, rid, [cause], inspection);
      if (preview.valid) candidates.push({ cause:cause });
    });
    if (!candidates.length) return;
    // Lawful opportunity is an invariant tier, even for custom first/weighted
    // policies. A zero-weight lawful tier declines rather than turning aggressive.
    const lawful = candidates.some(function (c) { return c.cause.type !== 'aggression'; });
    // Weather timing applies after the lawful tier, so a claim held for a
    // hard season never turns the ruler to an aggressive target instead.
    const targets = candidates.filter(function (c) {
      return (!lawful || c.cause.type !== 'aggression') && !FB.aiCampaignWeatherHolds(state, rid, c.cause.target);
    });
    if (!targets.length) return;
    const facts = FB.aiExpansionFacts(state,rid,targets.map(function (c) { return c.cause.target; }),inspection.frontier);
    const chosen = FB.aiDecisions.choose(state,rid,'expansion',targets.map(function (c) {
      return {id:c.cause.target,eligible:true,facts:Object.assign(facts[c.cause.target],{
        aggression:c.cause.type === 'aggression' ? 1 : 0,defensiveStrength:strength(c.cause.enemy)})};
    }));
    if (!chosen) return;
    const picked = targets.filter(function (c) { return c.cause.target === chosen; })[0];
    if (!picked) return;
    const cause = picked.cause;
    // Selection is advisory. Discard rights, frontier and strength snapshots
    // before assembling a package or asking for current permission.
    const current = {frontier:FB.realmTerritory(state,rid),rights:Object.create(null)};
    if (!FB.warDeclarationPreview(state,rid,[cause],current).valid ||
        FB.realmStrength(state,rid) < FB.realmStrength(state,cause.enemy) * FB.aiDecisions.parameters(state,rid,'war').minimumStrengthRatio ||
        FB.sameFaithHeadWarPolicy(state,FB.realmReligionId(state,rid),cause.enemy,cause.target)) return;
    if (cause.type === 'aggression') {
      const risk = FB.aiAggressionAssessment(state, rid, cause.target, current.frontier);
      if (!risk.allowed || !FB.chance(risk.chance)) return;
    }
    const causes = [cause];
    if (cause.type !== 'aggression') {
      const byTarget = Object.create(null), reached = Object.create(null), queue = [cause.target];
      FB.claimPackageCandidates(state,rid,cause.enemy,current).forEach(function (entry) { byTarget[entry.target] = entry; });
      reached[cause.target] = true;
      for (let i=0;i<queue.length && causes.length<2048;i++) {
        Object.keys(FB.world.adj[queue[i]] || {}).sort().forEach(function (nb) {
          if (causes.length >= 2048 || reached[nb] || !byTarget[nb]) return;
          reached[nb] = true; queue.push(nb);
          causes.push(Object.assign({ enemy:cause.enemy }, byTarget[nb].justifications[0]));
        });
      }
    }
    let preview = FB.warDeclarationPreview(state,rid,causes);
    if (!preview.valid) return;
    if (preview.unlawful && preview.law.level === 'permission') {
      FB.requestWarPermission(state, rid, causes);
      preview = FB.warDeclarationPreview(state, rid, causes);
      if (!preview.valid || preview.law.liege === 'player' && preview.unlawful) return;
    }
    if (preview.unlawful && (Number(r.favor) || 0) >= -20) return;
    const owner = cause.enemy === 'player' ? 'player' : rid;
    const w = FB.registerOrdinaryWar(state, owner, { enemy:owner === 'player' ? rid : cause.enemy,
      defending:owner === 'player', target:cause.target, casus:causes.length > 1 ? { type:'claims', target:cause.target } : cause, legacy:false,
      objectives:causes });
    FB.recordWarDeclaration(state, w, preview);
    if (owner === 'player') FB.withOrdinaryWar(state, w.id, function () { FB.warFooting(state); FB.announcePlayerDefense(state, w); });
  };

  function warPolicy(id) { return id === 'internal_peace' || id === 'external_campaigns'; }
  const oldPolicyRecord = FB.realmPolicyRecord;
  const oldPolicyStatus = FB.realmPolicyStatus;
  const oldPolicyProclaim = FB.realmPolicyProclaim;
  FB.realmPolicyRecord = function (state, id) {
    if (!warPolicy(id)) return oldPolicyRecord(state, id);
    const top = FB.playerRealmId(state) || 'player';
    const record = state.warLaws && state.warLaws[top] && state.warLaws[top][id];
    return record ? { level:record.level, setYear:record.setYear, setTurn:record.setTurn } : null;
  };
  const oldPolicyLevel = FB.realmPolicyLevelId;
  FB.realmPolicyLevelId = function (state, id) {
    if (!warPolicy(id)) return oldPolicyLevel(state, id);
    const record = FB.realmPolicyRecord(state, id);
    return record ? record.level : 'customary';
  };
  FB.realmPolicyStatus = function (state, id, level) {
    if (!warPolicy(id)) return oldPolicyStatus(state, id, level);
    const r = state.realms.player;
    const record = FB.realmPolicyRecord(state, id);
    const cost = Number(FBDATA.balance.realmPolicyChangeCost) || 20;
    const currentLevel = FB.realmPolicyLevelId(state, id);
    let reason = '';
    if (['customary', 'permission', 'prohibited'].indexOf(level) < 0) reason = FB.T('Unknown law level.');
    else if (currentLevel === level) reason = FB.T('This is already the standing policy.');
    else if (!r || !r.alive || r.liege || state.player.liege || !FB.station.isDucal(state.player, state)) reason = FB.T('Only an independent {term:duke} or crowned sovereign may proclaim war laws.');
    else if (record && record.setYear === state.date.year) reason = FB.T('This law has already changed this year.');
    else if (state.player.gold < cost) reason = FB.T('Requires {money:cost}.', { cost:cost });
    return { ready:!reason, current:level === currentLevel, reason:reason, cost:cost };
  };
  FB.realmPolicyProclaim = function (state, id, level) {
    if (!warPolicy(id)) return oldPolicyProclaim(state, id, level);
    const status = FB.realmPolicyStatus(state, id, level);
    if (!status.ready) return false;
    const levels = ['customary', 'permission', 'prohibited'];
    const reaction = levels.indexOf(level) > levels.indexOf(FB.realmPolicyLevelId(state, id)) ? -10 : 10;
    state.warLaws = state.warLaws || {};
    state.warLaws.player = state.warLaws.player || {};
    state.warLaws.player[id] = { level:level, setYear:state.date.year, setTurn:state.turn };
    state.player.gold -= status.cost;
    FB.playerVassals(state).forEach(function (rid) { FB.adjustStanding(state, { kind:'realm', id:rid }, reaction, 'war:law'); });
    FB.news(state, FB.msg('news.war.law_proclaimed', 'The sovereign proclaims {law}: {level}. Existing campaigns keep their terms.', {
      law:FB.dataParam('policy', id, 'name'), level:FB.dataParam('policy', id, 'levels.' + levels.indexOf(level) + '.name') }));
    return true;
  };

  // Muster state belongs to the realm, never to whichever war is being viewed.
  function bindMilitary(state, w) {
    if (!endpoint(w, 'player')) return;
    state.military = state.military || {};
    const pool = state.military.player = state.military.player || {};
    ['musterPool', 'mercCos', 'mass'].forEach(function (key) {
      const d = Object.getOwnPropertyDescriptor(w, key);
      if (d && d.get) return;
      if (w[key] !== undefined && pool[key] === undefined) pool[key] = w[key];
      Object.defineProperty(w, key, { configurable:true, enumerable:false,
        get:function () { return pool[key]; }, set:function (value) { pool[key] = value; } });
    });
  }
  const register = FB.registerOrdinaryWar;
  FB.registerOrdinaryWar = function (state, owner, war) {
    const reserved = [];
    if (initialized.has(state) && war && war.legacy === false) {
      const declaring = owner === 'player' && war.defending ? war.enemy : owner;
      let liege = liegeOf(state, declaring);
      const seen = {};
      while (liege && !seen[liege]) {
        seen[liege] = 1;
        if (FB.realmWars(state, liege).length) reserved.push({ rid:liege,
          capacity:liege === 'player' ? FB.playerLevy(state) : FB.aiBaseHost(state, liege) });
        liege = liegeOf(state, liege);
      }
    }
    const w = register(state, owner, war);
    if (w) bindMilitary(state, w);
    reserved.forEach(function (entry) {
      const capacity = entry.rid === 'player' ? FB.playerLevy(state) : FB.aiBaseHost(state, entry.rid);
      let recalled = Math.max(0, entry.capacity - capacity);
      (state.armies || []).filter(function (a) { return a.realm === entry.rid; }).forEach(function (a) {
        const units = FB.hostUnits(a), total = a.men;
        const count = Math.min(total, recalled);
        if (!count) return;
        let remaining = count;
        Object.keys(units).sort().forEach(function (key) {
          const removed = Math.min(units[key], Math.floor(count * units[key] / Math.max(1, total)));
          units[key] -= removed; remaining -= removed;
        });
        Object.keys(units).sort().forEach(function (key) { const removed = Math.min(units[key], remaining); units[key] -= removed; remaining -= removed; });
        a.men -= count; a.size = Math.max(a.men, (a.size || total) - count); recalled -= count;
        if (!a.men) FB.disbandArmy(state, a);
      });
    });
    return w;
  };
  const ensure = FB.ensureWars;
  FB.ensureWars = function (state) {
    const first = state && !initialized.has(state);
    ensure(state);
    if (first && state && state.wars) rows(state).forEach(function (w) { bindMilitary(state, w); });
  };
  const siege = FB.fns.war_siege;
  FB.fns.war_siege = function (state, ctx) {
    const w = current(state, 'player');
    if (w && !w.legacy && territorial(w)) return false; // seasonal occupation pulses own progress
    return siege(state, ctx);
  };
  const capture = FB.warCapture;
  FB.warCapture = function (state) {
    if (!context(state) && FB.realmWars(state, 'player').length > 1) return false;
    const w = current(state, 'player');
    if (w && !w.legacy && territorial(w)) return finishObjectives(state, w);
    return capture(state);
  };
  /* ===== Revolts and descent: captivity profiles =====
     FB.captivityProfileFor reads FBDATA.captivityProfiles
     (data/captivity_profiles.js): the captor court's legal tradition, else the
     captor's culture, else the default row. This region owns the capture,
     seasonal captivity and ransom rules declared in js/world.js and replaces
     them here; docs/designs/descent.md (Revolts and descent as data) gives the
     record shape. A captive saves the row id only when it is not the default,
     and a missing or unknown id reads the default row. */
  const CAPTIVITY = 'captivity';
  const ROW_GROUPS = { capture:1, escape:1, release:1, health:1, events:1 };
  let captivityIndex = null;
  FB.invalidateCaptivityProfiles = function () { captivityIndex = null; };
  function profileIndex() {
    const table = FBDATA.captivityProfiles || {};
    if (captivityIndex && captivityIndex.table === table) return captivityIndex;
    const base = table.default || {};
    const index = { table:table, rows:Object.create(null), cultures:Object.create(null), fallback:null };
    Object.keys(table).forEach(function (id) {
      const row = table[id], merged = Object.assign({}, base, row);
      Object.keys(ROW_GROUPS).forEach(function (key) {
        merged[key] = Object.assign({}, base[key], row[key]);
      });
      merged.id = id;
      merged.cultures = row.cultures || [];
      merged.cultures.forEach(function (culture) {
        if (!index.cultures[culture]) index.cultures[culture] = id;
      });
      index.rows[id] = merged;
      if (row === table.default) index.fallback = merged;
    });
    if (!index.fallback) index.fallback = { capture:{}, escape:{}, release:{}, health:{}, events:{} };
    captivityIndex = index;
    return index;
  }
  /* One row's effective terms, as a fresh record the caller may keep. */
  function captivityTerms(state, rowId, captorRealmId) {
    const index = profileIndex(), row = index.rows[rowId] || index.fallback;
    function balance(key) { return FB.balanceFor(state, captorRealmId, key); }
    const capture = Object.assign({}, row.capture), release = Object.assign({}, row.release);
    if (capture.base === undefined) {
      const base = balance('captureChanceBase');
      capture.base = base === undefined ? 0.35 : base;
    }
    if (capture.encircled === undefined) {
      const encircled = balance('captureChanceEncircled');
      capture.encircled = encircled === undefined ? 0.6 : encircled;
    }
    if (release.seasonChance === undefined) {
      release.seasonChance = balance('ransomSeasonReleaseChance') || 0.2;
    }
    return { id:row.id, cultures:(row.cultures || []).slice(), capture:capture,
      escape:Object.assign({}, row.escape),
      ransomByTier:(row.ransomByTier || balance('ransomByTier') || []).slice(),
      release:release, health:Object.assign({}, row.health), authorityLoss:row.authorityLoss,
      hostageAge:row.hostageAge, settlement:(row.settlement || []).slice(),
      treatments:(row.treatments || []).map(function (entry) { return Object.assign({}, entry); }),
      events:Object.assign({}, row.events) };
  }
  /* The legal tradition of a captor court. A materialized ruler answers through
     FB.justiceTradition. A court without one is read from the realm's records,
     in the same order, so asking never creates a person or draws a number. */
  function captorTradition(state, rid, ruler, culture, captive) {
    if (ruler) {
      return FB.justiceTradition(state, ruler.id, null, { accusedId:captive && captive.id }).id;
    }
    const changing = FB.courtChanges && FB.courtChanges.lawFaith(state, rid);
    const faith = changing || FB.realmReligionId(state, rid);
    let id = FB.faithValue(state, faith, 'legalTradition').value ||
      FBDATA.faithDefaults.legalTradition;
    const government = FB.political &&
      FB.political.government(state, FB.political.realmReference(rid));
    const form = government && FBDATA.governmentForms[government.formId];
    const declared = form && form.legalTradition;
    const secular = typeof declared === 'string' ? declared : declared &&
      (declared.realms && declared.realms[rid] || declared.cultures && declared.cultures[culture] ||
       declared.default);
    if (secular && FBDATA.legalTraditions[secular]) id = secular;
    const identity = FB.political && FB.political.governingIdentity(state, rid);
    if (identity && identity.legalIdentityId) {
      id = identity.legalIdentityId;
      const law = FBDATA.legalTraditions[id], jurisdiction = law && law.jurisdiction;
      if (jurisdiction && captive && identity.justicePolicy !== 'elite') {
        id = jurisdiction.cultures[captive.culture] || id;
      }
    }
    return id;
  }
  function captivityRowId(state, captorRealmId, captiveCharId) {
    const index = profileIndex();
    const realm = captorRealmId && state.realms && state.realms[captorRealmId];
    if (!realm) return index.fallback.id;
    const ruler = captorRealmId === 'player' ? state.chars[state.player.charId] :
      FB.realmRulerCharacterSnapshot(state, captorRealmId);
    const capital = FB.world.byId[realm.capital];
    const culture = ruler ? ruler.culture :
      realm.ruler && realm.ruler.culture || capital && capital.culture;
    const tradition = captorTradition(state, captorRealmId, ruler, culture,
      state.chars[captiveCharId]);
    if (tradition && index.rows[tradition]) return tradition;
    return index.cultures[culture] || index.fallback.id;
  }
  FB.captivityProfileFor = function (state, captorRealmId, captiveCharId) {
    return captivityTerms(state, captivityRowId(state, captorRealmId, captiveCharId), captorRealmId);
  };
  /* The terms of the player's own captivity, under the row fixed at capture. */
  function heldTerms(state) {
    const p = state.player;
    return captivityTerms(state, p.captivityProfileId, p.war && p.war.enemy);
  }
  function endCaptivity(state) {
    delete state.player.flags.in_prison;
    delete state.player.captivityProfileId;
  }
  function captivitySale(state, raidProfile) {
    return raidProfile && FB.risePaths && FB.risePaths.captiveSale
      ? FB.risePaths.captiveSale(state, raidProfile) : null;
  }

  FB.maybeCapturePlayer = function (state, encircled) {
    const p = state.player, w = p.war;
    if (!w || !FB.station.isLanded(p, state) || !p.flags || p.flags.in_prison) return;
    const me = state.chars[p.charId];
    const terms = FB.captivityProfileFor(state, w.enemy, p.charId);
    /* a host shattered while cut off surrenders its leader far more often —
       there is no rout to slip away in */
    const base = encircled ? terms.capture.encircled : terms.capture.base;
    const escape = Math.min(terms.escape.cap,
      ((me ? FB.skillOf(me, 'mar') : 0) + (me ? FB.skillOf(me, 'int') : 0)) / terms.escape.divisor);
    if (!FB.chance(Math.max(terms.escape.floor, base - escape))) return;
    p.flags.in_prison = 1;
    if (terms.id !== profileIndex().fallback.id) p.captivityProfileId = terms.id;
    else delete p.captivityProfileId;
    FB.news(state, FB.msg('news.war.captured',
      '⛓ Taken in the rout! You are a prisoner of {enemy}.',
      { enemy: state.realms[w.enemy] ? FB.realmNameParam(state, state.realms[w.enemy]) : '' }));
    if (FB.noteLifeEvent) FB.noteLifeEvent(state, p.charId, CAPTIVITY, {});
    FB.queueWarEvent(state, terms.events.ransom, {});
    /* The captor may also choose one treatment, tried in the row's order. A
       sale is tried only where the existing captive sale would take them. */
    for (const entry of terms.treatments) {
      if (entry.raidProfile && !captivitySale(state, entry.raidProfile)) continue;
      if (!FB.chance(entry.chance)) continue;
      FB.queueWarEvent(state, entry.event,
        { treatmentId:entry.id, raidProfile:entry.raidProfile || null });
      break;
    }
  };

  FB.warCaptivityTick = function (state) {
    const p = state.player, w = p.war;
    if (!w || !p.flags || !p.flags.in_prison ||
        p.flags.intrigue_captive || p.flags.intrigue_legal_custody ||
        (p.captiveWarId && p.captiveWarId !== w.id) || p.captivitySeasonTurn === state.turn) return;
    p.captivitySeasonTurn = state.turn;
    const terms = heldTerms(state);
    const enemy = state.realms[w.enemy];
    const me = state.chars[p.charId];
    const health = terms.health;
    if (me && !me.dead && FB.chance(health.chance)) {
      me.health = Math.max(health.floor > 1 ? Math.min(health.floor, me.health) : health.floor,
        me.health - health.loss);
    }
    if (state.council && state.council.authority !== undefined) {
      state.council.authority = Math.max(0, state.council.authority - terms.authorityLoss);
    }
    const relChance = Math.min(terms.release.cap, terms.release.seasonChance +
      (me ? FB.skillOf(me, 'int') : 0) / terms.release.intrigueDivisor);
    if (FB.chance(relChance)) {
      endCaptivity(state);
      FB.news(state, FB.msg('news.war.prison_escaped',
        '⛓ A bribed gaoler, a moonless night, a swift horse — you are free of {enemy}.',
        { enemy: enemy ? FB.realmNameParam(state, enemy) : '' }));
      if (terms.events.release) FB.queueWarEvent(state, terms.events.release, {});
    }
    if (!p.flags.in_prison) delete p.captiveWarId;
  };

  function ransomPrice(state) {
    return heldTerms(state).ransomByTier[state.player.tier] || 30;
  }
  function offers(state, form) {
    return heldTerms(state).settlement.indexOf(form) >= 0;
  }
  FB.fns.prison_can_pay = function (state) {
    return FB.fns.prison_still(state) && offers(state, 'coin') &&
      state.player.gold >= ransomPrice(state);
  };
  FB.fns.prison_pay = function (state) {
    const p = state.player;
    if (!FB.fns.prison_still(state) || !offers(state, 'coin')) return false;
    const ransom = ransomPrice(state);
    if (p.gold < ransom) return false;
    /* the same record the option previewed, read while the terms still stand */
    const paid = FB.eventImpactAdapters.prison_pay.preview(state);
    if (!FB.treasuryTransfer(state, 'player', FB.treasuryCounterparty(state, p.war.enemy), ransom)) return false;
    endCaptivity(state);
    FB.news(state, FB.msg('news.war.prison_ransomed',
      '⛓ The ransom is counted out — you ride home poorer, and free.', {}), {
        outcomeImpacts:paid
      });
  };
  const canCede = FB.fns.prison_can_cede, cedeLand = FB.fns.prison_cede_land;
  FB.fns.prison_can_cede = function (state) {
    return canCede(state) && offers(state, 'land');
  };
  FB.fns.prison_cede_land = function (state) {
    if (!FB.fns.prison_still(state) || !offers(state, 'land')) return;
    cedeLand(state);
    if (!state.player.flags.in_prison) delete state.player.captivityProfileId;
  };

  /* The youngest living child old enough to be given, or null. */
  function hostageFor(state) {
    const me = state.chars[state.player.charId], youngest = heldTerms(state).hostageAge || 0;
    let pick = null;
    ((me && me.childrenIds) || []).forEach(function (id) {
      const c = state.chars[id];
      if (!c || c.dead || c.captive || c.unfree || c.imprisoned || c.prisonerOf || c.exiled ||
          FB.ageOf(c, state.date.year) < youngest || FB.intrigueCaptivityOf(state, id)) return;
      if (!pick || c.born > pick.born || c.born === pick.born && c.id < pick.id) pick = c;
    });
    return pick;
  }
  FB.fns.prison_can_hostage = function (state, ctx) {
    return FB.fns.prison_still(state, ctx) && offers(state, 'hostages') && !!hostageFor(state) &&
      !!FB.realmRulerCharacterSnapshot(state, state.player.war.enemy);
  };
  /* The hostage is an ordinary intrigue captive, so the captor's death or
     succession sends them home. */
  FB.fns.prison_give_hostage = function (state, ctx) {
    if (!FB.fns.prison_can_hostage(state, ctx)) return false;
    const rid = state.player.war.enemy, child = hostageFor(state);
    const captor = FB.realmRulerCharacterSnapshot(state, rid);
    if (!FB.captureIntrigue(state, captor.id, child.id, 'hostage', rid)) return false;
    endCaptivity(state);
    FB.news(state, FB.msg('news.war.prison_hostage',
      '⛓ {name} stays behind as a hostage for your word, and you ride home free.',
      { name:child.name }));
    return true;
  };
  /* Freedom without a ransom, for parole, vows and other treatment events. */
  FB.fns.prison_release = function (state, ctx) {
    if (!FB.fns.prison_still(state, ctx)) return false;
    endCaptivity(state);
    FB.news(state, FB.msg('news.war.prison_paroled',
      '⛓ Your captor sets you free without a ransom.', {}));
    return true;
  };
  FB.fns.prison_sale_open = function (state, ctx) {
    return FB.fns.prison_still(state, ctx) && !!captivitySale(state, ctx && ctx.raidProfile);
  };
  /* Every holding is lost first, then the existing captive sale takes the
     household as it takes one carried off by raiders. */
  FB.fns.prison_sell = function (state, ctx) {
    if (!FB.fns.prison_sale_open(state, ctx)) return false;
    const sale = captivitySale(state, ctx.raidProfile);
    endCaptivity(state);
    FB.loseAllLand(state);
    return FB.fns.captive_sold(state, { protagonistId:state.player.charId,
      raidProfile:ctx.raidProfile, destinationId:sale.destinationId });
  };

  /* Each settlement option previews its exact price before it is taken. */
  const ransomAdapter = FB.eventImpactAdapters.prison_pay;
  FB.eventImpactAdapters.prison_pay = {
    preview:function (state) {
      return ransomAdapter.preview.apply(this, arguments).map(function (record) {
        return record.amount < 0 ? Object.assign({}, record, { amount:-ransomPrice(state) }) : record;
      });
    },
    report:ransomAdapter.report
  };
  function captivityAdapter(action, details) {
    function record(state, ctx) {
      return Object.assign({ type:CAPTIVITY, action:action }, details(state, ctx));
    }
    return {
      preview:function (state, ctx) { return [record(state, ctx)]; },
      capture:record,
      report:function (state, before) {
        return before && !state.player.flags.in_prison ? [before] : [];
      }
    };
  }
  function noDetails() { return {}; }
  FB.eventImpactAdapters.prison_release = captivityAdapter('freed', noDetails);
  FB.eventImpactAdapters.prison_give_hostage = captivityAdapter('hostage', function (state) {
    const child = hostageFor(state);
    return { name:child ? child.name : '' };
  });
  FB.eventImpactAdapters.prison_sell = captivityAdapter('sold', function (state, ctx) {
    const sale = captivitySale(state, ctx && ctx.raidProfile);
    const county = sale && FB.world.byId[sale.destinationId];
    return { county:county ? county.name : '' };
  });
  const captivityImpactText = FB.eventImpactText;
  FB.eventImpactText = function (state, record) {
    if (!record || record.type !== CAPTIVITY) return captivityImpactText.apply(FB, arguments);
    if (record.action === 'hostage') {
      return record.name ? FB.T('{name} stays with your captor as a hostage', { name:record.name })
        : FB.T('A child stays with your captor as a hostage');
    }
    if (record.action === 'sold') {
      return FB.T('All land is lost and you are sold into service in {county}', { county:record.county });
    }
    return FB.T('Go free without a ransom');
  };
  /* ===== end captivity profiles ===== */
  const capturePlayer = FB.maybeCapturePlayer;
  if (capturePlayer) FB.maybeCapturePlayer = function (state) {
    const wasCaptive = !!state.player.flags.in_prison;
    const result = capturePlayer.apply(FB, arguments);
    const w = current(state, 'player');
    if (w && state.player.flags.in_prison && !state.player.flags.intrigue_captive &&
        !state.player.flags.intrigue_legal_custody) {
      state.player.captiveWarId = w.id;
      if (!wasCaptive) state.player.captiveTurn = state.turn;
      if (FB.materializeRealmRuler) FB.materializeRealmRuler(state, w.enemy);
    }
    return result;
  };
  const friendly = FB.armyFriendlyProvince;
  FB.armyFriendlyProvince = function (state, army, pid, relations) {
    const holder = (state.holder || {})[pid] || (state.owner || {})[pid];
    const occupation = FB.ordinaryOccupationControl(state, army, pid);
    if (occupation !== null) return occupation;
    if (holder) {
      let hostile;
      if (relations && own(relations.hostile, holder)) hostile = relations.hostile[holder];
      else {
        hostile = FB.armiesHostile(state, army, { realm:holder });
        if (relations) relations.hostile[holder] = hostile;
      }
      if (hostile) return false;
    }
    return friendly(state, army, pid, relations);
  };
  FB.ordinaryOccupationControl = function (state, army, pid) {
    const w = FB.ordinaryWarById(state, army.warId);
    if (!w || !w.occupations[pid] || !endpoint(w, army.realm)) return null;
    const siege = w.occupations[pid], homeRealm = siege.homeRealm || w.defender;
    return siege.occupied ? army.realm !== homeRealm : army.realm === homeRealm;
  };
  const fortBlocks = FB.fortBlocksArmy;
  FB.fortBlocksArmy = function (state, pid, army, relations) {
    const control = army && FB.ordinaryOccupationControl(state, army, pid);
    if (control !== null && control !== undefined) {
      const fort = FB.fortAt(state, pid);
      return !!(fort && fort.level && !fort.ruined && !control);
    }
    return fortBlocks(state, pid, army, relations);
  };
  const legacySiegeProjection = FB.warSiegeProjection;
  FB.warSiegeProjection = function (state, county) {
    const wars = FB.realmWars(state, 'player');
    const war = wars.filter(function (w) {
      return territorial(w) && (!w.legacy || county && w.occupations[county] && w.occupations[county].homeRealm) &&
        (!county || w.occupations[county] || w.objectives.some(function (o) { return o.target === county; }));
    })[0];
    if (!war) return legacySiegeProjection(state, county);
    const pid = county || war.target || war.objectives[0] && war.objectives[0].target;
    if (!pid) return null;
    const siege = war.occupations[pid] || {};
    const homeRealm = siege.homeRealm || war.defender;
    const besieger = siege.occupied ? homeRealm : homeRealm === war.defender ? war.attacker : war.defender;
    const hosts = (state.armies || []).filter(function (a) {
      return a.realm === besieger && a.warId === war.id && a.at === pid && a.men > 0 &&
        !a.moveLeft && !(a.path || []).length;
    });
    const contested = (state.armies || []).some(function (a) {
      return a.men > 0 && a.at === pid && hosts.some(function (h) { return FB.armiesHostile(state, h, a); });
    });
    const status = FB.fortSiegeStatus(state, pid, siege, hosts);
    status.warId = war.id; status.hosts = hosts; status.contested = contested;
    status.defending = besieger !== 'player'; status.occupied = !!siege.occupied;
    status.blocker = !hosts.length ? (siege.occupied ? 'occupied' : 'absent') :
      contested ? 'contested' : !status.canProgress ? 'shortage' : null;
    status.canProgress = !!hosts.length && !contested && status.canProgress;
    status.percent = status.blocker === 'occupied' ? 100 :
      Math.min(status.breached ? 100 : 99, Math.floor(100 * status.progress / status.required));
    status.days = 91 - (state.date && state.date.day || 1);
    return status;
  };
  const legacyPlayerSiegeStatus = FB.playerSiegeStatus;
  FB.playerSiegeStatus = function (state) {
    const w = current(state, 'player');
    if (w && !w.legacy && territorial(w)) return FB.warSiegeProjection(state, w.target);
    return legacyPlayerSiegeStatus(state);
  };
  const legacyCanSiege = FB.fns.war_can_siege;
  FB.fns.war_can_siege = function (state) {
    const w = current(state, 'player');
    if (w && !w.legacy && territorial(w)) {
      const status = FB.playerSiegeStatus(state);
      return !!(status && !status.defending && status.canProgress);
    }
    return legacyCanSiege(state);
  };
  const recruitmentBlocked = FB.recruitmentCountyBlocked;
  FB.recruitmentCountyBlocked = function (state, rid, pid, hosts) {
    const countyHolder = (state.holder || {})[pid] || (state.owner || {})[pid];
    const personalHolding = countyHolder !== rid && FB.holdsSettlementInCounty(state, rid, pid);
    if (rows(state).some(function (w) {
      return w.occupations[pid] && w.occupations[pid].occupied &&
        (FB.warRealmContains(state, rid, w.defender) ||
          (personalHolding && FB.warRealmContains(state, countyHolder, w.defender) &&
            !FB.warRealmContains(state, rid, w.attacker)));
    })) return true;
    // The holder-chain guard protects delegated county levies from being called
    // twice. A separately owned barony supplies its own troops, not the count's.
    // Still apply the underlying siege/host checks to that local muster.
    if (personalHolding) return recruitmentBlocked(state, rid, pid, hosts);
    let holder = (state.holder || {})[pid];
    const seen = {};
    while (holder && holder !== rid && !seen[holder]) {
      seen[holder] = 1;
      if (FB.realmWars(state, holder).length) return true;
      holder = liegeOf(state, holder);
    }
    return recruitmentBlocked(state, rid, pid, hosts);
  };
  const vassalLevy = FB.vassalLevyContribution;
  if (vassalLevy) FB.vassalLevyContribution = function (state, rid) {
    if (FB.realmWars(state, rid).length) return 0;
    return vassalLevy.apply(FB, arguments);
  };
  const joinHoly = FB.joinGreatHolyWar;
  FB.joinGreatHolyWar = function (state, camp, rid, vows) {
    rid = rid || 'player';
    const holy = state.greatHolyWar;
    if (holy && camp && (holy.participants[camp] || []).some(function (p) {
      return !!FB.ordinaryWarBetween(state, rid, p.realm);
    })) return false;
    return joinHoly(state, camp, rid, vows);
  };
  /* ===== Revolts and descent: descent steps =====
     FB.descentPathFor reads FBDATA.descentPaths (data/descent_paths.js) for
     the descent steps of js/world.js: submission (FB.maybeOfferSubmission,
     called below, FB.submissionOfferEligible and FB.fns.war_submit),
     attainder (the attainder_* handlers in FB.fns), devastation
     (FB.devastationSeason and FB.fns.devastation_commend), loss of all land
     (FB.loseAllLand) and the title lapse (FB.checkTierPromotions). Distraint
     has its own region in js/economy.js. docs/designs/descent.md (Revolts and
     descent as data) gives the shape. The table is compiled once per table
     and mod revision; a step with no matching row resolves its default row
     without reading the person. Each row's trigger numbers stand in for the
     step's balance keys while the step runs; every other field is applied
     around the world.js step, so the default rows leave it exactly as it was.
     Descent stays player-only, but a row names no player. */
  /* Per step: the balance keys its trigger numbers stand in for, its other
     trigger numbers, its event moments (2 marks the last-claim list), its
     ladder forms, its consequence fields and its alternative falls. */
  const DESCENT_STEPS = {
    lapse:{ balance:{ warnDays:'titleLapseWarnDays', demoteDays:'titleLapseDemoteDays',
      prestigeCost:'titleLapsePrestigeCost' }, trigger:{}, events:{ warning:1, fall:1 },
      ladder:{ rankDown:1, station:1, risePathStep:1 }, consequences:{ prestigeMultiplier:1, flags:1 }, alternatives:{} },
    submission:{ balance:{ strengthRatio:'submissionStrengthRatio' }, trigger:{ siegeClock:1, defeatsFromBreak:1 },
      events:{ offer:1, fall:1 }, ladder:{ rankDown:1, station:1, risePathStep:1 },
      consequences:{ prestigeMultiplier:1, flags:1 }, alternatives:{ clientage:1, tribute:1 } },
    attainder:{ balance:{ standingGate:'attainderStandingGate' }, trigger:{}, events:{ fall:1 },
      ladder:{ rankDown:1, station:1, risePathStep:1 }, consequences:{ prestigeMultiplier:1, flags:1 },
      alternatives:{ court_exile:1, tax_farm_forfeiture:1 } },
    distraint:{ balance:{}, trigger:{}, events:{ lastClaim:2, fall:1 },
      ladder:{ rankDown:1, station:1, risePathStep:1 }, consequences:{ prestigeMultiplier:1, flags:1, seizureOrder:1 },
      alternatives:{ tax_farm_forfeiture:1, colonate_bondage:1 } },
    devastation:{ balance:{ chance:'devastationChance' }, trigger:{}, events:{ fall:1 }, ladder:{},
      consequences:{ prestigeMultiplier:1, flags:1 }, alternatives:{} },
    land_loss:{ balance:{}, trigger:{}, events:{ fall:1 }, ladder:{ station:1, risePathStep:1 },
      consequences:{ prestigeMultiplier:1, fleePrestigeMultiplier:1, flags:1 }, alternatives:{ court_exile:1 } }
  };
  /* The fields each alternative fall accepts besides its kind. */
  const DESCENT_ALTERNATIVE_FIELDS = {
    clientage:{ prestigeCost:1 },
    tribute:{ perRank:1, prestigeCost:1 },
    tax_farm_forfeiture:{ assets:1, coinShare:1 },
    colonate_bondage:{},
    court_exile:{}
  };
  const DESCENT_ASSETS = { holdings:1, herds:1, plots:1 };
  /* What a row's match lists are checked against, read only when a row asks. */
  const DESCENT_FACTS = {
    governments:function (state, c) { return [FB.station.context(c, state).formId]; },
    legalTraditions:function (state, c) {
      const law = FB.justiceTradition ? FB.justiceTradition(state, c.id) : null;
      return [law && law.id];
    },
    cultures:function (state, c) { return FB.cultureLineage(c.culture, state); },
    eras:function (state, c) { return [FB.station.context(c, state).era]; }
  };
  const DESCENT_MATCH_TABLES = {
    governments:function (data) { return data.governmentForms; },
    legalTraditions:function (data) { return data.legalTraditions; },
    cultures:function (data) { return data.cultures; },
    eras:function (data) { return data.eras; }
  };
  function descentOwn(o, k) { return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
  function descentPlain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  let descentCompiled = null, descentRevision = 0;
  function descentMerge(base, row) {
    if (!descentPlain(base)) return row;
    if (!descentPlain(row)) return base;
    return Object.assign({}, base, row);
  }
  /* Rows by step: the default row, and the matching rows most specific first
     (more match lists), table order breaking a tie. A row inherits each
     trigger, event and consequence field and the ladder of its step's
     default row unless it sets them. */
  function descentIndex() {
    const table = FBDATA.descentPaths;
    if (descentCompiled && descentCompiled.table === table && descentCompiled.revision === descentRevision) {
      return descentCompiled.steps;
    }
    const steps = {}, rows = descentPlain(table) ? Object.keys(table) : [];
    Object.keys(DESCENT_STEPS).forEach(function (step) { steps[step] = { fallback:null, matched:[] }; });
    rows.forEach(function (id) {
      const row = table[id];
      if (descentPlain(row) && descentOwn(steps, row.step) && id === 'default_' + row.step) {
        steps[row.step].fallback = Object.assign({ id:id }, row);
      }
    });
    rows.forEach(function (id, order) {
      const row = table[id];
      if (!descentPlain(row) || !descentOwn(steps, row.step) || !descentPlain(row.match) ||
          id === 'default_' + row.step) return;
      const base = steps[row.step].fallback || {};
      steps[row.step].matched.push(Object.assign({ id:id }, row, {
        trigger:descentMerge(base.trigger, row.trigger),
        events:descentMerge(base.events, row.events),
        consequences:descentMerge(base.consequences, row.consequences),
        ladder:row.ladder || base.ladder,
        alternative:row.alternative || null,
        score:Object.keys(DESCENT_FACTS).filter(function (field) {
          return Array.isArray(row.match[field]) && row.match[field].length;
        }).length,
        order:order
      }));
    });
    Object.keys(steps).forEach(function (step) {
      steps[step].matched.sort(function (a, b) { return b.score - a.score || a.order - b.order; });
    });
    descentCompiled = { table:table, revision:descentRevision, steps:steps };
    return steps;
  }
  function descentMatches(state, c, match, facts) {
    for (const field in DESCENT_FACTS) {
      if (!descentOwn(DESCENT_FACTS, field) || !Array.isArray(match[field]) || !match[field].length) continue;
      if (!descentOwn(facts, field)) facts[field] = DESCENT_FACTS[field](state, c) || [];
      const have = facts[field];
      if (!match[field].some(function (id) { return have.indexOf(id) >= 0; })) return false;
    }
    return true;
  }
  /* The descent path of one step for one person: the most specific row
     whose every match list names the person's government form, legal
     tradition, culture (with its parents) or era, else the step's default
     row; null for an unknown step. Pure; do not change the returned row. */
  FB.descentPathFor = function (state, step, charId) {
    const index = descentIndex();
    if (!descentOwn(index, step)) return null;
    const rows = index[step];
    const c = rows.matched.length && state && state.chars && descentOwn(state.chars, charId) ? state.chars[charId] : null;
    if (c) {
      const facts = {};
      for (let i = 0; i < rows.matched.length; i++) {
        if (descentMatches(state, c, rows.matched[i].match, facts)) return rows.matched[i];
      }
    }
    return rows.fallback;
  };
  function descentPlayerPath(state, step) {
    return state && state.player ? FB.descentPathFor(state, step, state.player.charId) : null;
  }
  /* The trigger numbers of a row stand in for the step's balance keys while
     the world.js step runs, and the keys are restored after it. */
  function descentWithTrigger(path, step, run) {
    const fields = DESCENT_STEPS[step].balance, trigger = path && path.trigger, B = FBDATA.balance, saved = [];
    if (descentPlain(trigger)) {
      Object.keys(fields).forEach(function (field) {
        if (!descentOwn(trigger, field)) return;
        saved.push({ key:fields[field], had:descentOwn(B, fields[field]), value:B[fields[field]] });
        B[fields[field]] = trigger[field];
      });
    }
    if (!saved.length) return run();
    try { return run(); } finally {
      for (let i = saved.length - 1; i >= 0; i--) {
        if (saved[i].had) B[saved[i].key] = saved[i].value;
        else delete B[saved[i].key];
      }
    }
  }
  /* Ladder: rankDown walks the station's previous rungs, station and
     risePathStep name a band (a rise path names bands 0 to 3). keep says
     which rungs the fall may reach. A ladder never raises a house. */
  function descentWalk(state, from, steps, keep) {
    let tier = from;
    for (let i = 0; i < steps; i++) {
      const prior = FB.station.previous(tier, state);
      if (prior === null || prior === undefined || prior === tier || keep && !keep(prior)) break;
      tier = prior;
    }
    return tier;
  }
  function descentLadderTier(state, ladder, from, keep) {
    if (!descentPlain(ladder)) return from;
    if (ladder.rankDown !== undefined) return descentWalk(state, from, ladder.rankDown, keep);
    const goal = ladder.station !== undefined ? ladder.station : ladder.risePathStep;
    if (!Number.isInteger(goal) || !FB.station.above(from, goal, state)) return from;
    return keep && !keep(goal) ? descentWalk(state, from, FB.station.bandCount, keep) : goal;
  }
  function descentFlags(p, flags) {
    if (!descentPlain(flags)) return;
    if (p.flags) (flags.clear || []).forEach(function (id) { delete p.flags[id]; });
    if (!Array.isArray(flags.set) || !flags.set.length) return;
    p.flags = p.flags || {};
    flags.set.forEach(function (id) { p.flags[id] = 1; });
  }
  function descentConsequences(state, path) {
    const c = path.consequences, p = state.player;
    if (!descentPlain(c)) return;
    if (typeof c.prestigeMultiplier === 'number') {
      p.prestige = Math.max(0, Math.round(p.prestige * c.prestigeMultiplier));
    }
    descentFlags(p, c.flags);
  }
  function descentQueue(state, path) {
    const id = path.events && path.events.fall;
    if (typeof id === 'string') FB.queueEvent(state, id, {});
  }
  function descentFall(state, path, keep, tenure) {
    const p = state.player, target = descentLadderTier(state, path.ladder, p.tier, keep);
    if (!FB.station.above(p.tier, target, state)) return false;
    if (FB.station.isGentle(p.tier, state) && !FB.station.isGentle(target, state)) p.manor = null;
    FB.setPlayerTier(state, target, { attachLiege:false, tenureFormationReason:tenure || undefined });
    return true;
  }
  /* The household goes to the nearest court that did not cast it down: the
     capital of a sovereign realm, found by walking the county map. */
  function descentCourt(state) {
    const p = state.player, start = p.provinceId;
    if (!start || !FB.world.byId[start]) return null;
    const home = state.holder[start] || state.owner[start];
    const cast = home && home !== 'player' && state.realms[home] ? FB.topRealm(state, home) : null;
    const seen = {}, queue = [start];
    seen[start] = 1;
    for (let i = 0; i < queue.length; i++) {
      const pid = queue[i], rid = state.owner[pid], realm = rid && state.realms[rid];
      if (realm && realm.alive && rid !== 'player' && rid !== cast && !realm.liege &&
          !realm.rebelFaction && realm.capital === pid) return pid;
      Object.keys(FB.world.adj[pid] || {}).sort().forEach(function (next) {
        if (!seen[next] && FB.world.byId[next] && !FB.world.byId[next].wasteland) {
          seen[next] = 1;
          queue.push(next);
        }
      });
    }
    return null;
  }
  function descentExile(state) {
    const p = state.player, dest = descentCourt(state);
    if (!dest) return false;
    const court = state.realms[state.owner[dest]];
    p.travel = null;
    p.provinceId = dest;
    if (FB.localCouncilValidate) FB.localCouncilValidate(state, false);
    if (state.roles) {
      delete state.roles.lord;
      delete state.roles.steward;
      delete state.roles.priest;
      delete state.roles.friend;
      delete state.roles.rival;
      delete state.roles.notable;
    }
    FB.changePlayerLiege(state, null, 'descent:court_exile');
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    if (FB.enterpriseList) FB.enterpriseList(state);
    if (FB.localFolkArrive) FB.localFolkArrive(state, dest);
    FB.news(state, FB.msg('news.descent.court_exile',
      '🧭 The household goes into exile at the court of {realm}, in {province}.',
      { realm:FB.realmNameParam(state, court), province:FB.world.byId[dest].name }));
    if (FB.map) { FB.map.playerProv = dest; FB.map.request(); }
    return true;
  }
  /* Alternative falls that follow a step's own fall. */
  const DESCENT_AFTER = {
    court_exile:function (state) { return descentExile(state); },
    tax_farm_forfeiture:function (state, alt) { return FB.descentForfeit ? FB.descentForfeit(state, alt) : null; }
  };
  /* After a step's fall: the ladder, consequences, an alternative fall that
     follows it, then the fall event. */
  function descentAfter(state, path, opts) {
    if (!path) return;
    opts = opts || {};
    if (opts.ladder !== false && path.ladder) descentFall(state, path, opts.keep, opts.tenure);
    if (opts.consequences !== false) descentConsequences(state, path);
    const alt = path.alternative;
    if (opts.alternative !== false && alt && descentOwn(DESCENT_AFTER, alt.kind)) DESCENT_AFTER[alt.kind](state, alt);
    descentQueue(state, path);
  }
  function descentRebellion(state, w) {
    return !!(w && FB.independenceReturnLiege && FB.independenceReturnLiege(state, w));
  }
  function descentClientCost(alt) {
    return typeof alt.prestigeCost === 'number' ? alt.prestigeCost : 15;
  }
  function descentTributePrice(state, alt, enemy) {
    const p = state.player;
    return Math.max(0, Math.min(Math.floor(Math.max(0, p.gold)), (alt.perRank || 0) * ((enemy && enemy.rank) || 1)));
  }
  /* Clientage or tribute in place of homage: the war ends, every acre and
     the house's own banner stay, so no title lapse follows. A rebel's war
     keeps the ordinary kneel, which returns the rebel to the renounced lord. */
  const DESCENT_SUBMISSION = {
    clientage:function (state, alt) {
      const p = state.player, w = p.war, enemy = w && state.realms[w.enemy];
      if (!enemy || !enemy.alive || !FB.fns.war_submission_valid(state)) return false;
      const cost = Math.min(Math.max(0, p.prestige), descentClientCost(alt));
      FB.endPlayerWar(state);
      p.prestige = Math.max(0, p.prestige - cost);
      FB.news(state, FB.msg('news.descent.clientage',
        '🤝 You enter the clientage of {enemy}. The war is over; your lands and your own banner remain.',
        { enemy:FB.realmNameParam(state, enemy) }));
      if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
      return true;
    },
    tribute:function (state, alt) {
      const p = state.player, w = p.war, enemy = w && state.realms[w.enemy];
      if (!enemy || !enemy.alive || !FB.fns.war_submission_valid(state)) return false;
      const price = descentTributePrice(state, alt, enemy);
      if (price > 0 && !FB.treasuryTransfer(state, 'player', FB.treasuryCounterparty(state, w.enemy), price)) return false;
      p.prestige = Math.max(0, p.prestige - Math.min(Math.max(0, p.prestige), alt.prestigeCost || 0));
      FB.news(state, FB.msg('news.descent.tribute',
        '🕊 Tribute in place of homage: {money:price} to {enemy}. The war is over; your house keeps its own banner.',
        { price:price, enemy:FB.realmNameParam(state, enemy) }));
      FB.endPlayerWar(state);
      return true;
    }
  };
  function descentSubmissionPreview(state, alt) {
    const p = state.player, enemy = state.realms[p.war.enemy], out = [];
    if (alt.kind === 'tribute') out.push({ type:'gold', amount:-descentTributePrice(state, alt, enemy) });
    const cost = alt.kind === 'tribute' ? alt.prestigeCost || 0 : descentClientCost(alt);
    if (cost) out.push({ type:'prestige', amount:-Math.min(Math.max(0, p.prestige), cost) });
    out.push({ type:'system', system:'war', action:'ended', preview:true });
    return out;
  }

  /* FB.descent: the shared parts the distraint region of js/economy.js and
     the descent path validator of js/mods.js use. */
  FB.descent = {
    steps:function () { return Object.keys(DESCENT_STEPS); },
    invalidate:function () { descentRevision++; descentCompiled = null; },
    ladderTier:function (state, ladder, from) { return descentLadderTier(state, ladder, from, null); },
    lowestTier:function (state, from) { return descentWalk(state, from, FB.station.bandCount, null); },
    after:descentAfter,
    /* Pure check of a whole catalogue's descent paths; returns messages. */
    catalogFaults:function (data) {
      const out = [], table = data && data.descentPaths, defaults = {};
      if (!descentPlain(table)) return ['descentPaths must be an object keyed by path id.'];
      const events = {};
      (Array.isArray(data.events) ? data.events : []).forEach(function (ev) {
        if (ev && typeof ev.id === 'string') events[ev.id] = 1;
      });
      const flagId = /^[a-z][a-z0-9_]*$/, meanings = FB.station.meanings || [];
      function only(value, allowed, at) {
        Object.keys(value).forEach(function (key) {
          if (!descentOwn(allowed, key)) out.push(at + '.' + key + ' is not recognized.');
        });
      }
      function eventKnown(id, at) {
        if (typeof id !== 'string' || !descentOwn(events, id)) out.push(at + ' must name a known event.');
      }
      function idList(list, at, known) {
        if (!Array.isArray(list) || !list.length || list.some(function (id, i) {
          return typeof id !== 'string' || !id || list.indexOf(id) !== i;
        })) { out.push(at + ' must be a non-empty list of distinct ids.'); return; }
        if (known) list.forEach(function (id) {
          if (!descentOwn(known, id)) out.push(at + ' names unknown ' + id + '.');
        });
      }
      function share(value, at) {
        if (typeof value !== 'number' || !isFinite(value) || value < 0 || value > 1) out.push(at + ' must be a number from 0 to 1.');
      }
      function whole(value, at, min, max) {
        if (!Number.isInteger(value) || value < min || value > max) out.push(at + ' must be a whole number from ' + min + ' to ' + max + '.');
      }
      const TRIGGERS = {
        warnDays:function (v, at) { whole(v, at, 1, 36000); },
        demoteDays:function (v, at) { whole(v, at, 1, 36000); },
        prestigeCost:function (v, at) { whole(v, at, 1, 1000); },
        strengthRatio:function (v, at) {
          if (typeof v !== 'number' || !isFinite(v) || v <= 0 || v > 100) out.push(at + ' must be a number above 0 and at most 100.');
        },
        siegeClock:function (v, at) { whole(v, at, 0, 100); },
        defeatsFromBreak:function (v, at) { whole(v, at, 0, 100); },
        standingGate:function (v, at) { whole(v, at, -100, 100); },
        chance:function (v, at) {
          if (typeof v !== 'number' || !isFinite(v) || v <= 0 || v > 1) out.push(at + ' must be a number above 0 and at most 1.');
        }
      };
      Object.keys(table).forEach(function (id) {
        const row = table[id], at = 'descentPaths.' + id;
        if (!flagId.test(id)) { out.push(at + ' needs a lowercase id.'); return; }
        if (!descentPlain(row)) { out.push(at + ' must be an object.'); return; }
        only(row, { step:1, match:1, trigger:1, ladder:1, events:1, consequences:1, alternative:1 }, at);
        if (!descentOwn(DESCENT_STEPS, row.step)) {
          out.push(at + '.step must be one of ' + Object.keys(DESCENT_STEPS).join(', ') + '.');
          return;
        }
        const step = DESCENT_STEPS[row.step], isDefault = id === 'default_' + row.step;
        if (isDefault) defaults[row.step] = 1;
        if (row.match !== undefined) {
          if (isDefault) out.push(at + '.match is not allowed on a default row.');
          else if (!descentPlain(row.match)) out.push(at + '.match must be an object.');
          else {
            only(row.match, DESCENT_MATCH_TABLES, at + '.match');
            const lists = Object.keys(DESCENT_MATCH_TABLES).filter(function (field) { return descentOwn(row.match, field); });
            if (!lists.length) out.push(at + '.match must name governments, legalTraditions, cultures or eras.');
            lists.forEach(function (field) {
              idList(row.match[field], at + '.match.' + field, DESCENT_MATCH_TABLES[field](data) || {});
            });
          }
        } else if (!isDefault) {
          out.push(at + '.match is required; only default_' + row.step + ' matches everyone.');
        }
        const trigger = row.trigger;
        if (trigger !== undefined) {
          if (!descentPlain(trigger)) out.push(at + '.trigger must be an object.');
          else {
            Object.keys(trigger).forEach(function (field) {
              if (!descentOwn(step.balance, field) && !descentOwn(step.trigger, field)) {
                out.push(at + '.trigger.' + field + ' is not a trigger of ' + row.step + '.');
              } else TRIGGERS[field](trigger[field], at + '.trigger.' + field);
            });
            if (Number.isInteger(trigger.warnDays) && Number.isInteger(trigger.demoteDays) &&
                trigger.warnDays >= trigger.demoteDays) out.push(at + '.trigger.warnDays must be below demoteDays.');
          }
        }
        const ladder = row.ladder;
        if (ladder !== undefined) {
          const keys = descentPlain(ladder) ? Object.keys(ladder) : [];
          if (keys.length !== 1 || !descentOwn(step.ladder, keys[0])) {
            out.push(at + '.ladder must be one of ' + (Object.keys(step.ladder).join(', ') || 'nothing') + ' for ' + row.step + '.');
          } else if (ladder.rankDown !== undefined) whole(ladder.rankDown, at + '.ladder.rankDown', 1, 7);
          else if (ladder.station !== undefined) whole(ladder.station, at + '.ladder.station', 0, 7);
          else whole(ladder.risePathStep, at + '.ladder.risePathStep', 0, 3);
        }
        const events = row.events;
        if (events !== undefined) {
          if (!descentPlain(events)) out.push(at + '.events must be an object.');
          else Object.keys(events).forEach(function (moment) {
            const where = at + '.events.' + moment, value = events[moment];
            if (!descentOwn(step.events, moment)) out.push(where + ' is not a moment of ' + row.step + '.');
            else if (step.events[moment] !== 2) eventKnown(value, where);
            else if (!Array.isArray(value) || !value.length) out.push(where + ' must be a non-empty list.');
            else value.forEach(function (entry, i) {
              const one = where + '.' + i;
              if (!descentPlain(entry)) { out.push(one + ' must be an object.'); return; }
              only(entry, { station:1, event:1 }, one);
              eventKnown(entry.event, one + '.event');
              if (entry.station !== undefined && meanings.indexOf(entry.station) < 0) {
                out.push(one + '.station must be a station meaning such as isGentry.');
              }
              if (i === value.length - 1 && entry.station !== undefined) {
                out.push(one + ' is the last claim for everyone else and takes no station.');
              }
            });
          });
        }
        const c = row.consequences;
        if (c !== undefined) {
          if (!descentPlain(c)) out.push(at + '.consequences must be an object.');
          else {
            only(c, step.consequences, at + '.consequences');
            if (c.prestigeMultiplier !== undefined) share(c.prestigeMultiplier, at + '.consequences.prestigeMultiplier');
            if (c.fleePrestigeMultiplier !== undefined) share(c.fleePrestigeMultiplier, at + '.consequences.fleePrestigeMultiplier');
            if (c.seizureOrder !== undefined) idList(c.seizureOrder, at + '.consequences.seizureOrder', DESCENT_ASSETS);
            const flags = c.flags;
            if (flags !== undefined) {
              if (!descentPlain(flags)) out.push(at + '.consequences.flags must be an object.');
              else {
                only(flags, { set:1, clear:1 }, at + '.consequences.flags');
                [flags.set, flags.clear].forEach(function (list) {
                  if (list === undefined) return;
                  if (!Array.isArray(list) || list.some(function (flag, i) {
                    return typeof flag !== 'string' || !flagId.test(flag) || list.indexOf(flag) !== i;
                  })) out.push(at + '.consequences.flags lists must hold distinct lowercase flag ids.');
                });
              }
            }
          }
        }
        const alt = row.alternative;
        if (alt !== undefined && alt !== null) {
          const where = at + '.alternative';
          if (!descentPlain(alt)) out.push(where + ' must be null or an object.');
          else if (!descentOwn(step.alternatives, alt.kind)) {
            out.push(where + '.kind must be one of ' + (Object.keys(step.alternatives).join(', ') || 'nothing') + ' for ' + row.step + '.');
          } else {
            only(alt, Object.assign({ kind:1 }, DESCENT_ALTERNATIVE_FIELDS[alt.kind]), where);
            if (alt.prestigeCost !== undefined) whole(alt.prestigeCost, where + '.prestigeCost', 0, 1000);
            if (alt.perRank !== undefined) whole(alt.perRank, where + '.perRank', 0, 10000);
            if (alt.coinShare !== undefined) share(alt.coinShare, where + '.coinShare');
            if (alt.assets !== undefined) idList(alt.assets, where + '.assets', DESCENT_ASSETS);
          }
        }
      });
      Object.keys(DESCENT_STEPS).forEach(function (step) {
        if (!defaults[step]) out.push('descentPaths.default_' + step + ' is missing; every step keeps its default row.');
      });
      return out;
    }
  };
  /* The lapse window a house's path gives, read by the daily deadline check
     in js/main.js. */
  FB.descentLapseWindow = function (state) {
    const B = FBDATA.balance, p = state && state.player;
    const path = p && p.titleLapse ? descentPlayerPath(state, 'lapse') : null, t = path && path.trigger || {};
    return { warnDays:typeof t.warnDays === 'number' ? t.warnDays : B.titleLapseWarnDays || 180,
      demoteDays:typeof t.demoteDays === 'number' ? t.demoteDays : B.titleLapseDemoteDays || 540 };
  };

  /* Title lapse: the path's days and prestige cost stand in while the check
     runs; its warning event replaces the one world.js queues, which the
     shipped default row names; after the one-rung fall its ladder may take
     the style further while the house still rules. */
  const descentNativeWarning = (function () {
    const row = descentIndex().lapse.fallback;
    return row && row.events && typeof row.events.warning === 'string' ? row.events.warning : null;
  })();
  const checkTierPromotions = FB.checkTierPromotions;
  FB.checkTierPromotions = function (state) {
    const p = state && state.player, lapse = p && p.titleLapse, args = arguments, self = this;
    if (!lapse) return checkTierPromotions.apply(self, args);
    const path = descentPlayerPath(state, 'lapse');
    const tier = p.tier, warned = !!lapse.warned, queued = (state.eventQueue || []).length;
    const result = descentWithTrigger(path, 'lapse', function () { return checkTierPromotions.apply(self, args); });
    if (!path) return result;
    if (p.titleLapse === lapse && lapse.warned && !warned) {
      const wanted = path.events && path.events.warning, list = state.eventQueue || [];
      if (typeof wanted === 'string' && wanted !== descentNativeWarning) {
        for (let i = list.length - 1; i >= queued; i--) {
          if (list[i] && list[i].id === descentNativeWarning) { list.splice(i, 1); break; }
        }
        FB.queueEvent(state, wanted, {});
      }
    } else if (!p.titleLapse && lapse.tier === tier && FB.station.above(tier, p.tier, state)) {
      const fallen = p.tier, target = descentLadderTier(state, path.ladder, tier, function (rung) {
        return FB.station.rulesRealm(rung, state);
      });
      if (FB.station.above(fallen, target, state)) {
        FB.setPlayerTier(state, target, { attachLiege:false });
        const newRank = Math.max(1, FB.station.realmRank(target, state));
        for (const vid of FB.playerVassals(state)) {
          const v = state.realms[vid];
          if (!v || !v.alive || !FB.realmRank.above(v, newRank, state) && !FB.realmRank.same(v, newRank)) continue;
          v.liege = p.liege || null;
          FB.news(state, FB.msg('news.world.vassal_loosed',
            '🕊 {realm} no longer kneels to a house of equal dignity.',
            { realm:FB.realmNameParam(state, v) }));
        }
        FB.foundPlayerRealm(state);
        FB.news(state, FB.msg('news.descent.lapse_further',
          '⬇ The style keeps falling: the world names you lower still.', {}), {
          outcomeImpacts:[{ type:'rank', action:'changed', before:fallen, after:target, permanent:true }]
        });
        FB.invalidateRealmCache();
      }
      descentConsequences(state, path);
      descentQueue(state, path);
    }
    return result;
  };

  /* Submission: the path's strength ratio stands in for eligibility, its
     siege clock and defeats from breaking time the offer, and its offer event
     is queued. Clientage or tribute takes the place of the kneel. */
  const submissionOfferEligible = FB.submissionOfferEligible;
  FB.submissionOfferEligible = function (state, playerInitiated) {
    const args = arguments, self = this;
    return descentWithTrigger(descentPlayerPath(state, 'submission'), 'submission', function () {
      return submissionOfferEligible.apply(self, args);
    });
  };
  const maybeOfferSubmission = FB.maybeOfferSubmission;
  FB.maybeOfferSubmission = function (state) {
    const path = descentPlayerPath(state, 'submission');
    if (!path) return maybeOfferSubmission.apply(this, arguments);
    const w = state.player.war;
    if (!FB.submissionOfferEligible(state)) return;
    const trigger = path.trigger || {}, offer = path.events && path.events.offer;
    const need = FBDATA.balance.warWinsToTakeProvince;
    const siege = typeof trigger.siegeClock === 'number' ? trigger.siegeClock : 2;
    const breaking = typeof trigger.defeatsFromBreak === 'number' ? trigger.defeatsFromBreak : 1;
    if ((w.enemySiege || 0) < siege && (w.losses || 0) < need - breaking) return;
    if (typeof offer !== 'string') return;
    w.submissionOffered = 1;
    FB.queueWarEvent(state, offer, {});
  };
  const warSubmit = FB.fns.war_submit;
  FB.fns.war_submit = function (state) {
    const p = state.player, w = p.war, path = descentPlayerPath(state, 'submission');
    const alt = path && path.alternative;
    const result = alt && descentOwn(DESCENT_SUBMISSION, alt.kind) && !descentRebellion(state, w)
      ? DESCENT_SUBMISSION[alt.kind](state, alt) : warSubmit.apply(this, arguments);
    if (path && w && p.war !== w) {
      descentAfter(state, path, { alternative:false, keep:function (rung) { return FB.station.rulesRealm(rung, state); } });
    }
    return result;
  };
  const submitAdapter = FB.eventImpactAdapters && FB.eventImpactAdapters.war_submit;
  if (submitAdapter && typeof submitAdapter.preview === 'function') {
    const kneelPreview = submitAdapter.preview;
    FB.eventImpactAdapters.war_submit = Object.assign({}, submitAdapter, {
      preview:function (state) {
        const path = descentPlayerPath(state, 'submission'), alt = path && path.alternative;
        const w = state.player.war;
        if (!alt || !w || !descentOwn(DESCENT_SUBMISSION, alt.kind) || descentRebellion(state, w)) {
          return kneelPreview.apply(this, arguments);
        }
        return descentSubmissionPreview(state, alt);
      }
    });
  }

  /* Attainder: the path's Standing gate decides the prosecution; after the
     yield (which falls through the loss of all land) come its ladder,
     consequences, alternative fall and fall event. */
  const attainderRisk = FB.fns.attainder_risk;
  FB.fns.attainder_risk = function (state) {
    const args = arguments, self = this;
    return descentWithTrigger(descentPlayerPath(state, 'attainder'), 'attainder', function () {
      return attainderRisk.apply(self, args);
    });
  };
  const attainderYield = FB.fns.attainder_yield;
  FB.fns.attainder_yield = function (state) {
    const path = descentPlayerPath(state, 'attainder');
    const result = attainderYield.apply(this, arguments);
    descentAfter(state, path);
    return result;
  };

  /* Devastation: the path's chance stands in for the season's roll; its
     consequences and fall event follow a commendation. */
  const devastationSeason = FB.devastationSeason;
  FB.devastationSeason = function (state) {
    const args = arguments, self = this;
    return descentWithTrigger(descentPlayerPath(state, 'devastation'), 'devastation', function () {
      return devastationSeason.apply(self, args);
    });
  };
  const devastationCommend = FB.fns.devastation_commend;
  FB.fns.devastation_commend = function (state) {
    const path = descentPlayerPath(state, 'devastation');
    const result = devastationCommend.apply(this, arguments);
    descentAfter(state, path, { ladder:false, alternative:false });
    return result;
  };

  /* Loss of all land: the path's prestige share replaces the 0.4 (0.6 after
     flight) of FB.loseAllLand, its station replaces landless gentry where it
     is lower and holds no land, then its flags, alternative fall and fall
     event. A papal transition is not a fall and keeps its own rule. */
  const loseAllLand = FB.loseAllLand;
  FB.loseAllLand = function (state, opts) {
    const options = opts || {}, p = state.player;
    if (options.papalTransition) return loseAllLand.apply(this, arguments);
    const path = descentPlayerPath(state, 'land_loss'), before = p.prestige;
    const result = loseAllLand.apply(this, arguments);
    if (!path) return result;
    const c = descentPlain(path.consequences) ? path.consequences : {};
    const builtIn = options.flee ? 0.6 : 0.4, kept = options.flee ? c.fleePrestigeMultiplier : c.prestigeMultiplier;
    if (typeof kept === 'number' && kept !== builtIn) {
      p.prestige = Math.max(0, Math.round(Math.round(before * builtIn) === p.prestige
        ? before * kept : p.prestige * kept / builtIn));
    }
    const target = descentLadderTier(state, path.ladder, p.tier, null);
    if (FB.station.above(p.tier, target, state) && !FB.station.isLanded(target, state)) {
      FB.setPlayerTier(state, target, { attachLiege:false });
    }
    descentFlags(p, c.flags);
    descentAfter(state, path, { ladder:false, consequences:false });
    return result;
  };
  /* ===== end descent steps ===== */
  const outcome = FB.warOutcome;
  FB.warOutcome = function (state) {
    const w = current(state, 'player');
    if (!w || w.legacy || !territorial(w)) return outcome(state);
    const need = FBDATA.balance.warWinsToTakeProvince;
    if ((!w.defending && w.losses >= need) || (w.defending && w.wins >= need)) {
      return FB.settleOrdinaryWar(state, w.id, 'defeat');
    }
    // Attacking battlefield success can earn tribute, never unoccupied claims.
    if (!w.defending) return outcome(state);
    FB.maybeOfferSubmission(state);
  };
  Object.keys(FB.fns).filter(function (key) { return key.indexOf('war_') === 0 || key.indexOf('prison_') === 0; }).forEach(function (key) {
    const original = FB.fns[key];
    FB.fns[key] = function (state, ctx) {
      const args = arguments;
      if (!ctx || (ctx.warId === undefined && ctx.warEventId === undefined)) {
        if (!context(state) && FB.realmWars(state, 'player').length > 1 &&
            ['war_terms', 'war_accept_tribute', 'war_negotiated_withdrawal', 'war_submit', 'war_submission_tribute', 'war_press_on'].indexOf(key) >= 0) return false;
        return withPeaceReceipt(state, current(state, 'player'), function () { return original.apply(FB.fns, args); });
      }
      const w = FB.realmWars(state, 'player').filter(function (entry) {
        return ctx.warId !== undefined ? entry.id === ctx.warId : entry.eventId === ctx.warEventId;
      })[0];
      if (!w) return false;
      return FB.withOrdinaryWar(state, w.id, function () {
        return withPeaceReceipt(state, w, function () { return original.apply(FB.fns, args); });
      });
    };
  });
  ['warOutcome', 'warCapture', 'warLoseProvince', 'settleOrdinaryWar'].forEach(function (name) {
    const original = FB[name];
    if (!original) return;
    FB[name] = function (state, id) {
      const args = arguments;
      const war = name === 'settleOrdinaryWar' ? FB.ordinaryWarById(state, id) : current(state, 'player');
      return withPeaceReceipt(state, war, function () { return original.apply(FB, args); });
    };
  });
  /* warId moves one war and leaves the hosts and war laws where they are. */
  FB.remapWarRealm = function (state, from, to, warId) {
    const adopted = [];
    rows(state).forEach(function (w) {
      if (warId && w.id !== warId) return;
      const joining = to === 'player' && endpoint(w, from);
      if (w.attacker === from) w.attacker = to;
      if (w.defender === from) w.defender = to;
      if (w.legacyOwner === from) w.legacyOwner = to;
      // Causes and objectives carry live realm references too. Opening
      // campaign provenance keeps its declared ids under its own owner.
      if (w.casus && w.casus.enemy === from) w.casus.enemy = to;
      (w.objectives || []).forEach(function (objective) {
        if (objective.enemy === from) objective.enemy = to;
      });
      if (w.casus && w.casus.rebel === from) w.casus.rebel = to;
      if (w.casus && w.casus.formerLiege === from) w.casus.formerLiege = to;
      w.defending = w.defender === 'player';
      w.enemy = endpoint(w, 'player') ? (w.attacker === 'player' ? w.defender : w.attacker) : w.defender;
      bindMilitary(state, w);
      if (w.attacker === w.defender) { w.status = 'ended'; w.occupations = {}; }
      if (joining && w.status === 'active') adopted.push(w);
      invalidateWars(state);
    });
    if (!warId) (state.armies || []).forEach(function (a) { if (a.realm === from) a.realm = to; });
    if (!warId && state.warLaws && state.warLaws[from]) { state.warLaws[to] = state.warLaws[to] || state.warLaws[from]; delete state.warLaws[from]; }
    // Adoption makes an existing war a player relationship now. Establish
    // the same idempotent hostility and feedback facts that repair expects,
    // without declaring again, raising a host or waiting for the first load.
    adopted.forEach(function (w) {
      FB.withOrdinaryWar(state, w.id, function () {
        if (FB.applyPlayerWarEnemyStanding) FB.applyPlayerWarEnemyStanding(state, w, 'war:adoption');
        if (FB.ensurePlayerWarHistory) FB.ensurePlayerWarHistory(state);
        if (FB.ensurePlayerWarFeedback) FB.ensurePlayerWarFeedback(state);
      });
    });
  };
  FB.campaignDaily = function (state) {
    rows(state).forEach(function (w) {
      if (w.enforcementOf) {
        const original = FB.ordinaryWarById(state, w.enforcementOf);
        if (!original || !original.peaceDemand || original.peaceDemand.liege !== liegeOf(state, original.attacker)) {
          FB.settleOrdinaryWar(state, w.id, 'invalid'); return;
        }
      }
      const d = w.peaceDemand;
      if (!d) return;
      if (d.liege !== liegeOf(state, w.attacker)) { delete w.peaceDemand; return; }
      if (d.status === 'pending' && state.turn >= d.deadline) d.status = 'refused';
      if (d.status === 'pending') FB.queuePeaceDemand(state, w);
      if (d.status === 'refused' && d.liege !== 'player' &&
          !FB.ordinaryWarBetween(state, d.liege, w.attacker) &&
          FB.realmStrength(state, d.liege) >= FB.realmStrength(state, w.attacker) * 1.2) FB.startPeaceEnforcement(state, w.id);
    });
  };
})();
