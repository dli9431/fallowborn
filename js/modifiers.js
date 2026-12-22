/* Fallowborn — temporary county and player-participation campaign modifiers.
   Records are small JSON-safe {id,endTurn?,sourceEventId?} values. County
   records stay with their province; campaign records live on the active
   holy war. */
window.FB = window.FB || {};

(function () {
  'use strict';

  let tickState = null;
  let tickStorage = null;
  let tickCounty = null;
  let tickCampaign = null;
  let tickCampaignModifiers = null;
  let tickNextExpiry = -Infinity;
  let tickTargetRealm = null;
  let tickTargetChar = null;
  let modifierRevision = 0;
  let recordClocks = Object.create(null);
  let checkedSupport = null;
  let checkedSupportWorld = null;

  function own(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  /* Realm and character records live in state.modifiers.<scope>[key], keyed
     by realm id or character id, and last while the realm is alive or the
     character is living. Each scope's name is its key here. */
  const TARGET_SCOPES = {
    realm:{ live:function (state, rid) {
      const realm = state.realms && typeof rid === 'string' && own(state.realms, rid) && state.realms[rid];
      return !!realm && !!realm.alive;
    } },
    character:{ live:function (state, cid) {
      const person = state.chars && typeof cid === 'string' && own(state.chars, cid) && state.chars[cid];
      return !!person && !person.dead;
    } }
  };
  for (const name in TARGET_SCOPES) TARGET_SCOPES[name].name = name;

  function definition(id, scope) {
    const def = FBDATA.modifiers && FBDATA.modifiers[id];
    if (!def || (def.scope !== 'county' && def.scope !== 'campaign' &&
        !(typeof def.scope === 'string' && own(TARGET_SCOPES, def.scope)))) return null;
    return scope && def.scope !== scope ? null : def;
  }

  function validEnd(record) {
    return !own(record, 'endTurn') ||
      (typeof record.endTurn === 'number' && isFinite(record.endTurn));
  }

  function repairList(list, scope) {
    if (!Array.isArray(list)) return [];
    if (!list.length) return list;
    /* fast path: a list whose records are all already valid, dedup-free and
       normalized (only the canonical keys, a usable sourceEventId) survives
       untouched — the daily repair passes then validate instead of
       reallocating every record */
    const seenIds = list.length > 1 ? Object.create(null) : null;
    let canonical = true;
    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) ||
          typeof raw.id !== 'string' || !definition(raw.id, scope) ||
          !validEnd(raw) || (seenIds && seenIds[raw.id])) { canonical = false; break; }
      if (own(raw, 'supportStacks') && (!Number.isSafeInteger(raw.supportStacks) || raw.supportStacks < 0)) { canonical = false; break; }
      if ((own(raw, 'supportDebt') && (typeof raw.supportDebt !== 'number' || !isFinite(raw.supportDebt) || raw.supportDebt < 0)) ||
          (own(raw, 'supportSince') && (typeof raw.supportSince !== 'number' || !isFinite(raw.supportSince)))) { canonical = false; break; }
      if (seenIds) seenIds[raw.id] = true;
      for (const key in raw) {
        if (key !== 'id' && key !== 'endTurn' && key !== 'sourceEventId' && key !== 'supportStacks' && key !== 'supportDebt' && key !== 'supportSince' &&
            !(key === 'stacks' && Number.isSafeInteger(raw.stacks) && raw.stacks >= 1) &&
            !(key === 'sourceCondition' && typeof raw.sourceCondition === 'string' && raw.sourceCondition)) {
          canonical = false;
          break;
        }
      }
      if (!canonical) break;
      if (own(raw, 'sourceEventId') &&
          (typeof raw.sourceEventId !== 'string' || !raw.sourceEventId)) {
        canonical = false;
        break;
      }
    }
    if (canonical) return list;
    const byId = Object.create(null), order = [];
    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) ||
          typeof raw.id !== 'string' || !definition(raw.id, scope) ||
          !validEnd(raw)) continue;
      const next = { id:raw.id };
      if (Number.isSafeInteger(raw.supportStacks) && raw.supportStacks >= 0) next.supportStacks = raw.supportStacks;
      if (typeof raw.supportDebt === 'number' && isFinite(raw.supportDebt) && raw.supportDebt >= 0) next.supportDebt = raw.supportDebt;
      if (typeof raw.supportSince === 'number' && isFinite(raw.supportSince)) next.supportSince = raw.supportSince;
      if (Number.isSafeInteger(raw.stacks) && raw.stacks >= 1) next.stacks = raw.stacks;
      if (typeof raw.sourceCondition === 'string' && raw.sourceCondition) next.sourceCondition = raw.sourceCondition;
      if (own(raw, 'endTurn')) next.endTurn = raw.endTurn;
      if (typeof raw.sourceEventId === 'string' && raw.sourceEventId) {
        next.sourceEventId = raw.sourceEventId;
      }
      if (!byId[raw.id]) {
        byId[raw.id] = next;
        order.push(raw.id);
      } else if (!own(byId[raw.id], 'endTurn') || !own(next, 'endTurn')) {
        delete byId[raw.id].endTurn;
      } else if (next.endTurn > byId[raw.id].endTurn) {
        byId[raw.id].endTurn = next.endTurn;
      }
      if (next.supportStacks !== undefined) byId[raw.id].supportStacks = Math.max(byId[raw.id].supportStacks || 0, next.supportStacks);
      if (next.supportDebt !== undefined) byId[raw.id].supportDebt = Math.max(byId[raw.id].supportDebt || 0, next.supportDebt);
      if (next.supportSince !== undefined) byId[raw.id].supportSince = Math.max(byId[raw.id].supportSince === undefined ? -Infinity : byId[raw.id].supportSince, next.supportSince);
      if (next.stacks !== undefined) byId[raw.id].stacks = Math.max(byId[raw.id].stacks || 1, next.stacks);
      // A duplicate granted by an event or code owns the merged record.
      if (byId[raw.id] !== next && next.sourceCondition === undefined) delete byId[raw.id].sourceCondition;
      if (next.sourceEventId) {
        byId[raw.id].sourceEventId = next.sourceEventId;
      }
    }
    const out = [];
    for (let j = 0; j < order.length; j++) out.push(byId[order[j]]);
    return out;
  }

  /* The county, realm and character stores each keep a clock: for every key,
     the next turn at which one of its records ends or recovers. A list on the
     clock was repaired and changes only through FB.addModifier and
     FB.removeModifier, which take its key off the clock until the next tick.
     That tick also sees what a caller edited in the record it just granted.
     The clock belongs to one store object, one catalogue and one world, so a
     load or a replaced table is repaired in full. It is never saved. */
  function storeClock(state, name) {
    const clock = recordClocks[name];
    const store = state.modifiers && state.modifiers[name];
    return clock && store && clock.store === store &&
      clock.defs === FBDATA.modifiers && clock.revision === catalogueRevision &&
      clock.world === FB.world && state.turn >= clock.turn ? clock : null;
  }

  // No list of the store changed and none has a record that ends or recovers.
  function storeQuiet(clock, turn) {
    return !!clock && !clock.touched && turn < clock.first;
  }

  // A key off the clock has no turn, which also makes it due.
  function listDue(clock, key, turn) {
    return !clock || !(turn < clock.next[key]);
  }

  function touchList(state, name, key) {
    const clock = recordClocks[name];
    if (!clock || !state.modifiers || clock.store !== state.modifiers[name]) return;
    delete clock.next[key];
    clock.touched = true;
  }

  function repairStorage(state) {
    if (!state.modifiers || typeof state.modifiers !== 'object' ||
        Array.isArray(state.modifiers)) state.modifiers = {};
    if (!state.modifiers.county || typeof state.modifiers.county !== 'object' ||
        Array.isArray(state.modifiers.county)) state.modifiers.county = {};
    const county = state.modifiers.county;
    const clock = storeClock(state, 'county');
    if (!storeQuiet(clock, state.turn)) {
      for (const pid in county) {
        if (!own(county, pid) || !listDue(clock, pid, state.turn)) continue;
        if (!FB.world || !FB.world.byId || !FB.world.byId[pid]) {
          delete county[pid];
          continue;
        }
        county[pid] = repairList(county[pid], 'county');
        if (!county[pid].length) delete county[pid];
      }
    }
    const campaign = state.greatHolyWar;
    if (campaign && typeof campaign === 'object') {
      campaign.modifiers = repairList(campaign.modifiers, 'campaign');
    }
    for (const name in TARGET_SCOPES) repairTargetStore(state, TARGET_SCOPES[name]);
    return state.modifiers;
  }

  /* A realm or character store exists only while it holds a record, so a
     campaign without them saves exactly as before. Records of a fallen realm
     or a dead character are dropped, so every key is asked in every repair. */
  function repairTargetStore(state, scope) {
    if (!own(state.modifiers, scope.name)) return;
    const store = state.modifiers[scope.name];
    if (!store || typeof store !== 'object' || Array.isArray(store)) {
      delete state.modifiers[scope.name];
      return;
    }
    const clock = storeClock(state, scope.name);
    for (const key in store) {
      if (!own(store, key)) continue;
      if (!scope.live(state, key)) {
        delete store[key];
        touchList(state, scope.name, key);
        continue;
      }
      if (!listDue(clock, key, state.turn)) continue;
      store[key] = repairList(store[key], scope.name);
      if (!store[key].length) delete store[key];
    }
    if (!Object.keys(store).length) delete state.modifiers[scope.name];
  }

  function dropEmptyTargetList(state, scope, key) {
    const store = state.modifiers && state.modifiers[scope.name];
    if (!store || !own(store, key) || store[key].length) return;
    delete store[key];
    if (!Object.keys(store).length) delete state.modifiers[scope.name];
  }

  function targetList(state, scope, key, create) {
    if (!scope.live(state, key)) return null;
    const store = state.modifiers;
    const valid = !!store && typeof store === 'object' && !Array.isArray(store);
    const table = valid ? store[scope.name] : null;
    const tableValid = !!table && typeof table === 'object' && !Array.isArray(table);
    // A read of an absent record list is empty and must not create save state.
    if (!create && !(tableValid && own(table, key))) return [];
    if (!valid) state.modifiers = {};
    if (!tableValid) state.modifiers[scope.name] = {};
    const lists = state.modifiers[scope.name];
    lists[key] = repairList(lists[key], scope.name);
    return lists[key];
  }

  function targetRecords(state, scope, key) {
    const list = state ? targetList(state, scope, key, false) || [] : [];
    return list.filter(function (record) { return active(record, state); });
  }

  function targetModBonus(state, scope, fxKey, key) {
    const store = state && state.modifiers && state.modifiers[scope.name];
    if (!store || typeof store !== 'object' || !own(store, key)) return 0;
    const list = targetRecords(state, scope, key);
    let sum = 0;
    for (let i = 0; i < list.length; i++) {
      const def = definition(list[i].id, scope.name);
      if (def && def.fx && typeof def.fx[fxKey] === 'number') {
        sum += list[i].stacks > 1 ? def.fx[fxKey] * list[i].stacks : def.fx[fxKey];
      }
    }
    return sum;
  }

  function expireTargetRecords(state) {
    let changed = false;
    for (const name in TARGET_SCOPES) {
      const store = state.modifiers[name];
      if (!store || typeof store !== 'object') continue;
      const clock = storeClock(state, name);
      if (storeQuiet(clock, state.turn)) continue;
      for (const key in store) {
        if (!own(store, key) || !listDue(clock, key, state.turn)) continue;
        const list = store[key];
        for (let i = list.length - 1; i >= 0; i--) {
          if (active(list[i], state)) continue;
          const id = list[i].id;
          list.splice(i, 1);
          changed = true;
          notice(state, id, name, key, false);
        }
        if (!list.length) delete store[key];
      }
      if (!Object.keys(store).length) delete state.modifiers[name];
    }
    return changed;
  }

  function invalidateTickCache() {
    tickState = null;
    tickStorage = null;
    tickCounty = null;
    tickCampaign = null;
    tickCampaignModifiers = null;
    tickNextExpiry = -Infinity;
    tickTargetRealm = null;
    tickTargetChar = null;
  }

  function noteModifierMutation() {
    modifierRevision++;
    invalidateTickCache();
  }

  /* Politics and institutions can retain their expensive derived views until
     a county/campaign modifier actually changes. The counter is transient:
     state identity handles loads, while every supported mutation advances it. */
  FB.modifierStateRevision = function () { return modifierRevision; };
  FB.invalidateFiscalSupport = noteModifierMutation;

  /* The turn stays right until it is reached: the running year of recovery
     ends at the same turn on every day before that. */
  function nextRecordTurn(list, name, turn) {
    let next = Infinity;
    for (let i = 0; i < list.length; i++) {
      const record = list[i];
      if (!own(record, 'endTurn')) continue;
      if (record.endTurn < next) next = record.endTurn;
      if (name !== 'county') continue;
      const def = FBDATA.modifiers && FBDATA.modifiers[record.id];
      if (def && def.recoverSupport && turn < record.endTurn) {
        const since = record.supportSince === undefined ? record.endTurn - def.days : record.supportSince;
        const nextYear = since + (Math.max(0, Math.floor((turn - since) / 360)) + 1) * 360;
        next = Math.min(next, nextYear);
      }
    }
    return next;
  }

  // Reads the lists that are due and returns the first turn of the whole store.
  function rememberStore(state, name) {
    const store = state.modifiers[name];
    if (!store) return Infinity;
    let clock = storeClock(state, name);
    if (storeQuiet(clock, state.turn)) return clock.first;
    const known = clock;
    if (!clock) {
      clock = recordClocks[name] = {
        store:store, defs:FBDATA.modifiers, revision:catalogueRevision, world:FB.world,
        turn:state.turn, next:Object.create(null), first:Infinity, touched:false
      };
    }
    let first = Infinity;
    for (const key in store) {
      if (!own(store, key)) continue;
      if (listDue(known, key, state.turn)) {
        clock.next[key] = nextRecordTurn(Array.isArray(store[key]) ? store[key] : [], name, state.turn);
      }
      first = Math.min(first, clock.next[key]);
    }
    clock.turn = state.turn;
    clock.first = first;
    clock.touched = false;
    return first;
  }

  function rememberTickState(state) {
    tickState = state;
    tickStorage = state.modifiers;
    tickCounty = state.modifiers.county;
    tickCampaign = state.greatHolyWar || null;
    tickCampaignModifiers = tickCampaign && tickCampaign.modifiers || null;
    tickNextExpiry = rememberStore(state, 'county');
    const campaign = tickCampaignModifiers || [];
    for (let i = 0; i < campaign.length; i++) {
      if (own(campaign[i], 'endTurn') &&
          campaign[i].endTurn < tickNextExpiry) {
        tickNextExpiry = campaign[i].endTurn;
      }
    }
    tickTargetRealm = state.modifiers.realm || null;
    tickTargetChar = state.modifiers.character || null;
    for (const name in TARGET_SCOPES) {
      tickNextExpiry = Math.min(tickNextExpiry, rememberStore(state, name));
    }
  }

  function tickCacheCurrent(state) {
    const campaign = state.greatHolyWar || null;
    const mods = state.modifiers;
    return tickState === state && tickStorage === mods &&
      tickCounty === (mods && mods.county) &&
      tickCampaign === campaign &&
      tickCampaignModifiers === (campaign && campaign.modifiers || null) &&
      tickTargetRealm === (mods && mods.realm || null) &&
      tickTargetChar === (mods && mods.character || null);
  }

  function listFor(state, scope, pid, create) {
    // Full-store repair belongs to load/tick boundaries. A local query must
    // never walk unrelated counties, even when another county is malformed.
    if (scope === 'county') {
      if (!pid || !FB.world.byId[pid]) return null;
      const store = state.modifiers;
      const valid = !!store && typeof store === 'object' && !Array.isArray(store) &&
        !!store.county && typeof store.county === 'object' && !Array.isArray(store.county);
      // A read of an absent ledger is empty and must not create save state.
      if (!create && !(valid && own(store.county, pid))) return [];
      if (!store || typeof store !== 'object' || Array.isArray(store)) state.modifiers = {};
      if (!valid) state.modifiers.county = {};
      const county = state.modifiers.county;
      county[pid] = repairList(county[pid], 'county');
      return county[pid];
    }
    if (scope === 'campaign') {
      const campaign = state.greatHolyWar;
      if (!campaign || (campaign.phase !== 'preparation' &&
          campaign.phase !== 'active' && campaign.phase !== 'settlement')) return null;
      campaign.modifiers = repairList(campaign.modifiers, 'campaign');
      return campaign.modifiers;
    }
    if (typeof scope === 'string' && own(TARGET_SCOPES, scope)) {
      return targetList(state, TARGET_SCOPES[scope], pid, create);
    }
    return null;
  }

  function active(record, state) {
    return !!record && (!own(record, 'endTurn') || state.turn < record.endTurn);
  }

  /* Realm and character notices name only the player's own realm and
     character; other targets change quietly. */
  const TARGET_NOTICES = {
    realm:function (state, key, params, gained) {
      if (key !== 'player') return;
      FB.news(state, gained
        ? FB.msg('news.modifier.realm_gained', '◈ {modifier} takes hold in your realm.', params)
        : FB.msg('news.modifier.realm_expired', '◇ {modifier} no longer shapes your realm.', params));
    },
    character:function (state, key, params, gained) {
      if (!state.player || key !== state.player.charId) return;
      FB.news(state, gained
        ? FB.msg('news.modifier.character_gained', '◈ {modifier} now shapes your life.', params)
        : FB.msg('news.modifier.character_expired', '◇ {modifier} no longer shapes your life.', params));
    }
  };

  function notice(state, id, scope, pid, gained) {
    const params = {
      modifier:FB.dataParam('modifier', id, 'name')
    };
    if (typeof scope === 'string' && own(TARGET_NOTICES, scope)) {
      TARGET_NOTICES[scope](state, pid, params, gained);
      return;
    }
    if (scope === 'county') {
      const province = FB.world.byId[pid];
      params.province = province ? province.name : pid;
      if (gained) {
        FB.news(state, FB.msg('news.modifier.county_gained',
          '◈ {modifier} takes hold in {province}.', params));
      } else {
        FB.news(state, FB.msg('news.modifier.county_expired',
          '◇ {modifier} ends in {province}.', params));
      }
    } else {
      if (gained) {
        FB.news(state, FB.msg('news.modifier.campaign_gained',
          '◈ {modifier} now shapes your part in the campaign.', params));
      } else {
        FB.news(state, FB.msg('news.modifier.campaign_expired',
          '◇ {modifier} no longer shapes your part in the campaign.', params));
      }
    }
  }

  function rawCountyList(state, pid) {
    if (!pid || !FB.world.byId[pid]) return null;
    const store = state && state.modifiers;
    const county = store && typeof store === 'object' && !Array.isArray(store) ? store.county : null;
    if (!county || typeof county !== 'object' || Array.isArray(county) || !own(county, pid)) return null;
    county[pid] = repairList(county[pid], 'county');
    return county[pid];
  }

  function nativeCountyModifierRecords(state, pid) {
    const list = listFor(state, 'county', pid, false) || [];
    return list.filter(function (record) { return active(record, state); });
  }
  FB.countyModifierRecords = nativeCountyModifierRecords;
  /* Read-only projection for overview surfaces whose open/navigation contract
     must not repair or create save state. Simulation and Land retain the
     authoritative repairing reader above. */
  FB.countyModifierSnapshot = function (state, pid) {
    if (!state || !pid || !FB.world || !FB.world.byId ||
        !FB.world.byId[pid]) return [];
    const county = state.modifiers && state.modifiers.county;
    const list = county && county[pid];
    return repairList(list, 'county').filter(function (record) {
      return active(record, state);
    });
  };
  FB.campaignModifierRecords = function (state) {
    const list = listFor(state, 'campaign', null, false) || [];
    return list.filter(function (record) { return active(record, state); });
  };
  FB.activeCountyModifiers = FB.countyModifierRecords;
  FB.activeCampaignModifiers = FB.campaignModifierRecords;
  FB.realmModifierRecords = function (state, rid) {
    return targetRecords(state, TARGET_SCOPES.realm, rid);
  };
  FB.characterModifierRecords = function (state, cid) {
    return targetRecords(state, TARGET_SCOPES.character, cid);
  };

  /* Stacking generalises supportPerStack: a definition with maxStacks
     multiplies every effect by the record's stacks (1 when absent). A grant
     of an already active record adds one stack up to maxStacks unless
     options.stacks sets the count. options.sourceCondition marks a record the
     conditional evaluator attached; any other grant of the same id takes the
     record over, so the evaluator never removes or duplicates it. */
  function grantStacksAndSource(def, record, options, refresh) {
    if (def.maxStacks) {
      const asked = options && Number.isSafeInteger(options.stacks) && options.stacks >= 1
        ? options.stacks : refresh ? (record.stacks || 1) + 1 : 1;
      const stacks = Math.min(def.maxStacks, asked);
      if (stacks > 1) record.stacks = stacks;
      else delete record.stacks;
    }
    if (options && typeof options.sourceCondition === 'string' && options.sourceCondition) {
      record.sourceCondition = options.sourceCondition;
    } else if (own(record, 'sourceCondition')) {
      delete record.sourceCondition;
    }
  }

  FB.addModifier = function (state, id, pid, options) {
    const def = definition(id);
    if (!state || !def) return false;
    const tenure = id === 'custom_confirmed' && FB.activeSerfTenure &&
      FB.activeSerfTenure(state);
    const authorityBefore = tenure && def.scope === 'county' &&
      tenure.provinceId === pid && FB.serfHomeAuthority
      ? FB.serfHomeAuthority(state) : null;
    const list = listFor(state, def.scope, pid, true);
    if (!list) return false;
    touchList(state, def.scope, pid);
    let record = null;
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) { record = list[i]; break; }
    }
    const recordWasActive = record && active(record, state);
    const endTurn = def.days === undefined ? null :
      state.turn + Math.max(0, Math.floor(Number(def.days) || 0));
    if (record) {
      if (options && Number.isSafeInteger(options.supportStacks) && options.supportStacks >= 0) record.supportStacks = options.supportStacks;
      if (options && typeof options.supportDebt === 'number' && isFinite(options.supportDebt) && options.supportDebt >= 0) { record.supportDebt = options.supportDebt; record.supportSince = state.turn; }
      if (endTurn === null) delete record.endTurn;
      else record.endTurn = endTurn;
      if (options && typeof options.sourceEventId === 'string' &&
          options.sourceEventId) {
        record.sourceEventId = options.sourceEventId;
      }
      grantStacksAndSource(def, record, options, recordWasActive);
      if (def.scope === 'county' && FB.recordModifierPrivilege) {
        FB.recordModifierPrivilege(state, id, pid, options || {});
      }
      noteModifierMutation();
      if (!recordWasActive && authorityBefore && FB.noteSerfHomeTransition) {
        FB.noteSerfHomeTransition(state, 'custom_confirmed', authorityBefore,
          FB.serfHomeAuthority(state));
      }
      return true;
    }
    record = { id:id };
    if (options && typeof options.supportDebt === 'number' && isFinite(options.supportDebt) && options.supportDebt >= 0) { record.supportDebt = options.supportDebt; record.supportSince = state.turn; }
    if (options && Number.isSafeInteger(options.supportStacks) && options.supportStacks >= 0) record.supportStacks = options.supportStacks;
    if (endTurn !== null) record.endTurn = endTurn;
    if (options && typeof options.sourceEventId === 'string' &&
        options.sourceEventId) {
      record.sourceEventId = options.sourceEventId;
    }
    grantStacksAndSource(def, record, options, false);
    list.push(record);
    if (def.scope === 'county' && FB.recordModifierPrivilege) {
      FB.recordModifierPrivilege(state, id, pid, options || {});
    }
    if (!(options && options.silent)) notice(state, id, def.scope, pid, true);
    noteModifierMutation();
    if (authorityBefore && FB.noteSerfHomeTransition) {
      FB.noteSerfHomeTransition(state, 'custom_confirmed', authorityBefore,
        FB.serfHomeAuthority(state));
    }
    return true;
  };

  FB.removeModifier = function (state, id, pid, options) {
    const def = definition(id);
    if (!state || !def) return false;
    const tenure = id === 'custom_confirmed' && FB.activeSerfTenure &&
      FB.activeSerfTenure(state);
    const authorityBefore = tenure && def.scope === 'county' &&
      tenure.provinceId === pid && FB.serfHomeAuthority
      ? FB.serfHomeAuthority(state) : null;
    const list = listFor(state, def.scope, pid, false);
    if (!list) return false;
    let removed = false;
    let removedActive = false;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].id !== id) continue;
      if (active(list[i], state)) removedActive = true;
      list.splice(i, 1);
      removed = true;
    }
    if (removed) touchList(state, def.scope, pid);
    if (def.scope === 'county' && !list.length) delete state.modifiers.county[pid];
    else if (own(TARGET_SCOPES, def.scope)) dropEmptyTargetList(state, TARGET_SCOPES[def.scope], pid);
    if (removed && def.scope === 'county' && FB.removePrivilegeForModifier) {
      FB.removePrivilegeForModifier(state, id, pid);
    }
    if (removed && options && options.notice) notice(state, id, def.scope, pid, false);
    if (removed) noteModifierMutation();
    if (removedActive && authorityBefore && FB.noteSerfHomeTransition) {
      FB.noteSerfHomeTransition(state, 'custom_unconfirmed', authorityBefore,
        FB.serfHomeAuthority(state));
    }
    return removed;
  };

  FB.hasModifier = function (state, id, pid) {
    const def = definition(id);
    if (!state || !def) return false;
    const list = def.scope === 'county'
      ? FB.countyModifierRecords(state, pid)
      : own(TARGET_SCOPES, def.scope) ? targetRecords(state, TARGET_SCOPES[def.scope], pid)
      : FB.campaignModifierRecords(state);
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return true;
    return false;
  };

  /* Live support scales local resistance without adding saved state. */
  FB.commonsUprisingReduction = function (state, pid, support) {
    if (support === undefined) support = FB.countyPopularSupport(state, pid || state.player.provinceId);
    const balance = FBDATA.balance;
    const minimum = FB.clamp(balance.commonsUprisingMinReduction, 0, 1);
    const start = balance.commonsUprisingSupportThreshold;
    const full = balance.commonsUprisingFullReductionSupport;
    return minimum + (1 - minimum) * FB.clamp((start - support) / Math.max(1, start - full), 0, 1);
  };

  FB.modifierEffects = function (state, id, record, pid) {
    const def = definition(id);
    if (def && def.recoverSupport) {
      let support = (def.fx.commonVoice || 0) + (def.supportPerStack || 0) * (record && record.supportStacks || 0);
      if (record && record.supportDebt !== undefined) support = -record.supportDebt;
      if (record && record.endTurn !== undefined) {
        const since = record.supportSince === undefined ? record.endTurn - def.days : record.supportSince;
        const years = Math.max(0, Math.floor((state.turn - since) / 360));
        support *= Math.max(0, 1 - years * 360 / Math.max(1, def.days));
      }
      return Object.assign({}, def.fx, { commonVoice:support });
    }
    if (def && def.supportPerStack && record && record.supportStacks) {
      return Object.assign({}, def.fx, { commonVoice:(def.fx.commonVoice || 0) + def.supportPerStack * record.supportStacks });
    }
    if (def && def.maxStacks && def.fx && record && record.stacks > 1) {
      const stacked = {};
      for (const key in def.fx) if (own(def.fx, key)) stacked[key] = def.fx[key] * record.stacks;
      return stacked;
    }
    if (id !== 'commons_uprising') return def && def.fx || {};
    const reduction = FB.commonsUprisingReduction(state, pid);
    return Object.assign({}, def && def.fx || {}, { tax:-reduction, levy:-reduction });
  };

  FB.modBonus = function (state, key, pid, support, records) {
    let sum = 0, uprising = false;
    const customReader = !records && FB.countyModifierRecords !== nativeCountyModifierRecords;
    const list = records || (customReader ? FB.countyModifierRecords(state, pid) : rawCountyList(state, pid));
    let activeRecords = records;
    if (list && list.length) {
      const checkActive = !records && !customReader;
      let allActive = true;
      for (let i = 0; i < list.length; i++) {
        const record = list[i];
        if (checkActive && !active(record, state)) { allActive = false; continue; }
        const def = definition(record.id, 'county');
        if (record.id === 'commons_uprising' && (key === 'tax' || key === 'levy')) {
          uprising = true;
          continue;
        }
        if (key === 'commonVoice' && def && def.fx && (def.fx.commonVoice || def.supportPerStack || def.recoverSupport)) sum += Number(FB.modifierEffects(state, record.id, record).commonVoice) || 0;
        else if (def && def.fx && typeof def.fx[key] === 'number') sum += record.stacks > 1 ? def.fx[key] * record.stacks : def.fx[key];
      }
      if (!records && (key === 'tax' || key === 'levy') && support === undefined) {
        activeRecords = allActive ? list : list.filter(function (record) { return active(record, state); });
      }
    } else if (!records && (key === 'tax' || key === 'levy') && support === undefined) {
      activeRecords = [];
    }
    if (FB.settlementCommunityProjectModifierBonus) {
      sum += FB.settlementCommunityProjectModifierBonus(state, pid, key);
    }
    /* ===== Court life as data: historical ambitions =====
       Only the timed tax or levy bonus is summed here. An ambition's county
       modifier rewards are ordinary ledger records, already counted above
       (docs/MODDING.md, Court life as data). */
    if (FB.historicalAmbitionBonus) sum += FB.historicalAmbitionBonus(state, pid, key);
    /* ===== end court life historical ambitions ===== */
    if (key === 'tax' || key === 'levy') {
      if (support === undefined) support = FB.countyPopularSupport(state, pid, activeRecords);
      sum = Math.max(0, 1 + sum) * FB.clamp(1 + support / 100, 0, 2) - 1;
    }
    // Apply resistance after ordinary county bonuses so complete refusal
    // cannot be offset by another positive modifier.
    return uprising ? Math.max(0, 1 + sum) * (1 - FB.commonsUprisingReduction(state, pid, support)) - 1 : sum;
  };

  FB.countySupportFactor = function (state, pid) {
    return FB.clamp(1 + FB.countyPopularSupport(state, pid) / 100, 0, 2);
  };

  FB.campaignModifierApplies = function (state) {
    const campaign = state && state.greatHolyWar;
    const pledge = state && state.player && state.player.greatHolyWar;
    return !!(campaign && (campaign.phase === 'preparation' || campaign.phase === 'active') &&
      pledge && pledge.campaignId === campaign.id && pledge.vow &&
      !pledge.withdrawn && !pledge.renewalRequired);
  };

  FB.campaignModBonus = function (state, key) {
    if (!FB.campaignModifierApplies(state)) return 0;
    let sum = 0;
    const list = FB.campaignModifierRecords(state);
    for (let i = 0; i < list.length; i++) {
      const def = definition(list[i].id, 'campaign');
      if (def && def.fx && typeof def.fx[key] === 'number') sum += def.fx[key];
    }
    return sum;
  };

  FB.campaignHostModBonus = function (state, key) {
    if (!FB.playerGreatHolyWarHostActive ||
        !FB.playerGreatHolyWarHostActive(state)) return 0;
    return FB.campaignModBonus(state, key);
  };

  /* Effect sums of one realm's or one character's active records; the fx
     key registry says which keys each scope supports. */
  FB.realmModBonus = function (state, key, rid) {
    return targetModBonus(state, TARGET_SCOPES.realm, key, rid);
  };
  FB.characterModBonus = function (state, key, cid) {
    return targetModBonus(state, TARGET_SCOPES.character, key, cid);
  };
  /* Realm records reaching a county: those of its direct holder and of
     every liege above it. */
  FB.countyRealmModBonus = function (state, key, pid) {
    const store = state && state.modifiers && state.modifiers[TARGET_SCOPES.realm.name];
    if (!store || typeof store !== 'object') return 0;
    const holder = state.holder && state.holder[pid] || state.owner && state.owner[pid];
    if (!holder) return 0;
    const chain = FB.liegeChain ? FB.liegeChain(state, holder) : [holder];
    let sum = 0;
    for (let i = 0; i < chain.length; i++) sum += FB.realmModBonus(state, key, chain[i]);
    return sum;
  };

  /* ---------- whose counties a county modifier acts on ----------
     One explicit rule, because six consumers used to decide it separately and
     disagreed. A landed ruler experiences the modifiers on the counties they
     hold directly. A baron holds none: their seat is the liege's county. But
     the estates that grant these modifiers sit from tier 3, and the agenda
     that grants them is chosen by reading that seat, so the seat is where
     they act. Upkeep, Popular support, tax, levy, and the Governance projection
     all read this, so a player cannot pay for a record that gives them
     nothing and does not appear anywhere they can look. */
  FB.modifierCounties = function (state) {
    const p = state && state.player;
    if (!p) return [];
    if (p.provs && p.provs.length) return p.provs.slice();
    return p.provinceId ? [p.provinceId] : [];
  };

  /* The substituted seat, and null for a ruler who holds counties of their
     own. Callers that already sum over held counties use this to add the
     seat's effect without granting rent or levy from land they do not hold. */
  FB.modifierSeat = function (state) {
    const p = state && state.player;
    if (!p || (p.provs && p.provs.length)) return null;
    return p.provinceId || null;
  };

  FB.modifierUpkeepEntries = function (state, key) {
    key = key || 'gold';
    const out = [];
    // County policies are funded once by the actual count. Their shared effects
    // still reach every settlement, including delegated baronies.
    const demesne = FB.realmHeldCounties(state, 'player');
    for (let p = 0; p < demesne.length; p++) {
      const pid = demesne[p], list = FB.countyModifierRecords(state, pid);
      for (let i = 0; i < list.length; i++) {
        const def = definition(list[i].id, 'county');
        const amount = def && def.upkeep && Number(def.upkeep[key]);
        if (amount) out.push({
          id:list[i].id, pid:pid, amount:amount, record:list[i]
        });
      }
    }
    return out;
  };

  FB.modifierUpkeep = function (state, key) {
    let sum = 0;
    const entries = FB.modifierUpkeepEntries(state, key);
    for (let i = 0; i < entries.length; i++) sum += entries[i].amount;
    return sum;
  };

  FB.modifierRemainingDays = function (state, record) {
    if (!record || !own(record, 'endTurn')) return null;
    return Math.max(0, Math.ceil(record.endTurn - state.turn));
  };

  FB.countySupportBase = function (state, pid) {
    const value = state.countySupport && state.countySupport[pid];
    return typeof value === 'number' && isFinite(value) ? value : 0;
  };
  FB.setCountySupport = function (state, pid, value) {
    if (!pid || !FB.world.byId[pid] || !isFinite(Number(value))) return false;
    if (!state.countySupport) state.countySupport = {};
    const next = FB.clamp(Number(value), -100, 100);
    if (state.countySupport[pid] === next) return true;
    state.countySupport[pid] = next;
    noteModifierMutation();
    return true;
  };
  FB.adjustCountySupport = function (state, pid, amount) {
    return FB.setCountySupport(state, pid, FB.countySupportBase(state, pid) + amount);
  };
  FB.countyPopularSupport = function (state, pid, records) {
    pid = pid || state.player.provinceId;
    return FB.countySupportBase(state, pid) + FB.modBonus(state, 'commonVoice', pid, undefined, records) +
      (FB.fiscalSupport ? FB.fiscalSupport(state, pid) : 0);
  };
  // Opt in only canonical readers; replacement mod hooks fall back to live reads.
  FB.countyPopularSupport.militaryCacheSafe = true;
  FB.modBonus.militaryCacheSafe = true;
  // Compatibility query for older mods; there is no personal support record.
  FB.popEffective = function (state) { return FB.countyPopularSupport(state, state.player.provinceId); };
  FB.ensureCountySupport = function (state) {
    if (!state.countySupport || typeof state.countySupport !== 'object' || Array.isArray(state.countySupport)) state.countySupport = {};
    for (const pid in state.countySupport) {
      const value = state.countySupport[pid];
      if (!FB.world.byId[pid] || typeof value !== 'number' || !isFinite(value)) delete state.countySupport[pid];
      else state.countySupport[pid] = FB.clamp(value, -100, 100);
    }
    if (Object.prototype.hasOwnProperty.call(state.player, 'pop')) {
      const legacy = Number(state.player.pop) || 0;
      for (const pid of FB.modifierCounties(state)) {
        if (state.countySupport[pid] === undefined && legacy) state.countySupport[pid] = FB.clamp(legacy, -100, 100);
      }
      delete state.player.pop;
    }
    checkedSupport = state.countySupport;
    checkedSupportWorld = FB.world;
  };
  /* Each New Year every county keeps balance countySupportYearlyRetention
     of its base support, rounded toward zero. */
  FB.countySupportYear = function (state) {
    FB.ensureCountySupport(state);
    const retention = FBDATA.balance.countySupportYearlyRetention;
    for (const pid in state.countySupport) state.countySupport[pid] = Math.sign(state.countySupport[pid]) * Math.floor(Math.abs(state.countySupport[pid]) * retention);
    noteModifierMutation();
  };

  FB.eventTagBonus = function (state, tag, pid) {
    let sum = FB.modBonus(state, tag, pid);
    const player = state && state.player && state.chars[state.player.charId];
    if (player && FB.traitBonus) sum += Number(FB.traitBonus(player, 'estate', tag)) || 0;
    return sum;
  };

  FB.scaleEventEffects = function (state, source, ctx, ev) {
    if (!source || !ev || !Array.isArray(ev.tags) || !ev.tags.length) return source;
    ctx = ctx || {};
    const pid = ctx.pid || ctx.locationId || state.player.provinceId;
    let bonus = 0;
    for (let i = 0; i < ev.tags.length; i++) {
      bonus += FB.eventTagBonus(state, ev.tags[i], pid);
    }
    const factor = Math.max(0, 1 + bonus);
    if (factor === 1) return source;
    const out = {};
    for (const key in source) if (own(source, key)) out[key] = source[key];
    const signed = [
      'gold','prestige','piety','health','warService','research',
      'popularOpinion','opinionLiege'
    ];
    for (let j = 0; j < signed.length; j++) {
      const key = signed[j];
      if (typeof source[key] === 'number' && source[key] < 0) {
        out[key] = source[key] * factor;
      }
    }
    if (source.skills && typeof source.skills === 'object') {
      out.skills = {};
      for (const skill in source.skills) if (own(source.skills, skill)) {
        out.skills[skill] = typeof source.skills[skill] === 'number' &&
          source.skills[skill] < 0 ? source.skills[skill] * factor : source.skills[skill];
      }
    }
    if (source.opinion && typeof source.opinion === 'object') {
      out.opinion = {};
      for (const child in source.opinion) if (own(source.opinion, child)) {
        out.opinion[child] = child === 'amt' && typeof source.opinion[child] === 'number' &&
          source.opinion[child] < 0
          ? source.opinion[child] * factor : source.opinion[child];
      }
    }
    return out;
  };

  FB.syncGreatHolyWarModifiers = function (state, options, storageReady) {
    if (!state) return;
    if (!storageReady) repairStorage(state);
    const campaign = state.greatHolyWar;
    if (!campaign) return;
    const validVow = FB.campaignModifierApplies(state);
    if (validVow) {
      FB.addModifier(state, 'oathbound_host', null, options);
    } else {
      FB.removeModifier(state, 'oathbound_host', null);
    }
  };

  FB.ensureModifiers = function (state) {
    if (!state) return null;
    // Asked for by name, this repairs every list; only the tick trusts the clocks.
    recordClocks = Object.create(null);
    FB.ensureCountySupport(state);
    const storage = repairStorage(state);
    FB.syncGreatHolyWarModifiers(state, null, true);
    rememberTickState(state);
    return storage;
  };

  /* ===== Local life: conditional modifiers =====
     A modifier row with attach conditions joins and leaves its counties,
     realms or characters by itself. FB.conditionalModifierDay runs from
     FB.modifierTick: on the first day of each season it evaluates every
     conditional row, and on other days it re-evaluates only the rows whose
     conditions read wars or realm holdings, and only after a war starts or
     ends or a holding changes. Rows are compiled once into an index keyed
     by condition type; terrain, climate zone and nearness narrow a row's
     counties once per world, so no county is tested daily. A record the
     evaluator attaches carries sourceCondition. Any other grant of the same
     id takes the record over, and the evaluator then neither duplicates nor
     removes it. FBDATA.fxKeys (data/fx_keys.js) registers every effect key;
     FB.modifierCatalogFaults rejects an unknown or out-of-scope key and
     malformed conditions, in bookmark validation and in JSON mods. Record
     shapes: docs/designs/modifiers.md (Local life as data). */
  const CONDITIONAL_MAX_STACKS = 100;
  const NEAR_MOST_STEPS = 10;
  // Travel purposes whose authored sites count as holy sites.
  const HOLY_PURPOSES = { pilgrimage:true };
  // Kinds the engine ranks today; FBDATA.settlementKinds may add more.
  const BUILT_IN_SETTLEMENT_KINDS = { village:true, town:true, city:true };
  const ALL_SCOPES = { county:true, campaign:true, realm:true, character:true };
  const FX_UNITS = { fraction:true, flat:true };
  const FX_FIELDS = { scopes:true, unit:true, consumer:true, eventTag:true, label:true };
  const NEAR_EXTRA_FIELDS = { within:true };

  let catalogueRevision = 0;
  let catalogueCache = null;
  let staticCache = null;
  let faultCache = null;
  let seasonState = null;
  let seasonTurn = null;
  let watchState = null;
  let watchWarSet = Object.create(null);
  let watchWarCount = 0;
  let watchRevision = null;
  let watchHoldings = '';

  function plainRow(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function finiteValue(value) {
    return typeof value === 'number' && isFinite(value);
  }
  function idList(value) {
    return Array.isArray(value) && value.length > 0 && value.every(function (id) {
      return typeof id === 'string' && !!id;
    });
  }
  function inList(spec, value) {
    return value !== null && value !== undefined && spec.indexOf(value) >= 0;
  }
  function pairFaults(spec, whole, least, most) {
    if (!Array.isArray(spec) || spec.length !== 2 || !finiteValue(spec[0]) ||
        !finiteValue(spec[1]) || spec[0] > spec[1]) return 'must be a [least, most] pair in order';
    if (whole && !(Number.isSafeInteger(spec[0]) && Number.isSafeInteger(spec[1]))) {
      return 'must hold whole numbers';
    }
    if (least !== undefined && (spec[0] < least || spec[1] > most)) {
      return 'must lie from ' + least + ' to ' + most;
    }
    return '';
  }
  function listFaults(spec, known, noun) {
    if (!idList(spec)) return 'must be a non-empty list of ' + noun + 's';
    if (!known) return '';
    for (const id of spec) if (!known(id)) return 'names an unknown ' + noun + ' ' + id;
    return '';
  }
  function holderOf(state, pid) {
    if (!pid) return null;
    return state.holder && state.holder[pid] || state.owner && state.owner[pid] || null;
  }
  function knownCounty(pid) {
    return typeof pid === 'string' && !!FB.world && !!FB.world.byId && !!FB.world.byId[pid];
  }

  /* ---------- conditions ----------
     place(pid, spec, prepared) reads only the map and bookmark, so it can
     narrow a row's counties once per world; test(ctx, spec, pass) reads the
     campaign. A condition with neither runs nowhere. Every condition except
     years needs the target's county. */
  const NEAR_SITES = {
    holySite:function (id, data) {
      const sites = Array.isArray(data.travelSites) ? data.travelSites : [];
      for (const site of sites) {
        if (site && site.id === id && typeof site.purpose === 'string' &&
            own(HOLY_PURPOSES, site.purpose)) return site.provinceId || null;
      }
      return null;
    },
    landmark:function (id, data) {
      const buildings = plainRow(data.buildings) ? data.buildings : {};
      const def = typeof id === 'string' && own(buildings, id) ? buildings[id] : null;
      return def && plainRow(def.landmark) && typeof def.landmark.county === 'string'
        ? def.landmark.county : null;
    }
  };
  function nearKind(spec) {
    let found = null;
    for (const kind in NEAR_SITES) {
      if (spec[kind] === undefined) continue;
      if (found) return null;
      found = kind;
    }
    return found;
  }
  function nearFaults(spec, refs) {
    if (!plainRow(spec)) return 'must be an object';
    for (const key in spec) {
      if (own(spec, key) && !own(NEAR_SITES, key) && !own(NEAR_EXTRA_FIELDS, key)) {
        return 'has an unknown field ' + key;
      }
    }
    const kind = nearKind(spec);
    if (!kind) return 'must name exactly one holySite or landmark';
    if (!NEAR_SITES[kind](spec[kind], refs.data)) {
      return 'names an unknown holy site or landmark ' + spec[kind];
    }
    if (spec.within !== undefined && !(Number.isSafeInteger(spec.within) &&
        spec.within >= 0 && spec.within <= NEAR_MOST_STEPS)) {
      return 'within must be a whole number from 0 to ' + NEAR_MOST_STEPS;
    }
    return '';
  }
  // Counties at most within steps of the site's county, by land adjacency.
  function nearCounties(spec) {
    const kind = nearKind(spec);
    const origin = kind ? NEAR_SITES[kind](spec[kind], FBDATA) : null;
    const out = Object.create(null);
    if (!knownCounty(origin)) return out;
    out[origin] = true;
    let frontier = [origin];
    for (let step = 0; step < (spec.within || 0) && frontier.length; step++) {
      const next = [];
      for (const pid of frontier) {
        const adj = FB.world.adj && FB.world.adj[pid] || {};
        for (const nb in adj) {
          if (!own(adj, nb) || out[nb] || !knownCounty(nb)) continue;
          out[nb] = true;
          next.push(nb);
        }
      }
      frontier = next;
    }
    return out;
  }
  function landmarkStanding(state, id) {
    const county = NEAR_SITES.landmark(id, FBDATA);
    return !!county && !!FB.buildingCountIn && FB.buildingCountIn(state, county, id) > 0;
  }

  // War in the county: it is an objective of an active war or occupied in one.
  function warCounties(state, pass) {
    if (pass.warCounties) return pass.warCounties;
    const out = Object.create(null);
    const wars = state.wars && FB.ordinaryWars ? FB.ordinaryWars(state) : [];
    for (const war of wars) {
      for (const objective of war.objectives || []) {
        if (objective && typeof objective.target === 'string') out[objective.target] = true;
      }
      const occupations = plainRow(war.occupations) ? war.occupations : {};
      for (const pid in occupations) {
        if (own(occupations, pid) && occupations[pid] && occupations[pid].occupied) out[pid] = true;
      }
    }
    pass.warCounties = out;
    return out;
  }
  // War in the realm: the realm or its sovereign is at war.
  function realmAtWar(state, rid) {
    if (!rid || !FB.isRealmAtWar) return false;
    if (FB.isRealmAtWar(state, rid)) return true;
    const top = FB.topRealm ? FB.topRealm(state, rid) : rid;
    return top !== rid && FB.isRealmAtWar(state, top);
  }
  const WAR_PLACES = {
    county:function (ctx, pass) { return own(warCounties(ctx.state, pass), ctx.pid); },
    realm:function (ctx) { return realmAtWar(ctx.state, ctx.rid); }
  };

  /* The holder's identity on each axis against the county majority. The
     player's own realm takes the player character's culture. */
  const HOLDER_AXES = {
    culture:{
      holder:function (state, rid) {
        if (rid === 'player') {
          const person = state.player && state.chars && state.chars[state.player.charId];
          return person && person.culture || null;
        }
        const realm = state.realms && own(state.realms, rid) ? state.realms[rid] : null;
        return realm && realm.ruler && realm.ruler.culture || null;
      },
      county:function (state, pid) { return FB.countyCulture ? FB.countyCulture(state, pid) : null; }
    },
    faith:{
      holder:function (state, rid) { return FB.realmReligionId ? FB.realmReligionId(state, rid) : null; },
      county:function (state, pid) { return FB.countyReligion ? FB.countyReligion(state, pid) : null; }
    }
  };
  function holderAxes(spec) {
    return typeof spec === 'string' ? [spec] : spec;
  }
  function holderAxisDiffers(ctx, axis) {
    if (!ctx.rid) return false;
    const held = axis.holder(ctx.state, ctx.rid);
    const local = axis.county(ctx.state, ctx.pid);
    return !!held && !!local && held !== local;
  }
  // The share of the county's people in its second-largest community.
  function largestMinorityShare(state, pid) {
    const communities = FB.countyCommunities ? FB.countyCommunities(state, pid) : [];
    let total = 0, largest = 0, second = 0;
    for (const community of communities) {
      const count = Math.max(0, Number(community && community.count) || 0);
      total += count;
      if (count > largest) {
        second = largest;
        largest = count;
      } else if (count > second) {
        second = count;
      }
    }
    return total > 0 ? second / total : 0;
  }

  const CONDITIONS = {
    years:{ order:0, anywhere:true,
      faults:function (spec) { return pairFaults(spec, true); },
      test:function (ctx, spec) {
        const year = ctx.state.date && ctx.state.date.year;
        return year >= spec[0] && year <= spec[1];
      } },
    development:{ order:1,
      faults:function (spec) { return pairFaults(spec, false); },
      test:function (ctx, spec) {
        const dev = Number(ctx.state.dev && ctx.state.dev[ctx.pid]) || 0;
        return dev >= spec[0] && dev <= spec[1];
      } },
    terrain:{ order:2,
      faults:function (spec, refs) { return listFaults(spec, refs.terrain, 'terrain id'); },
      place:function (pid, spec) {
        const province = FB.world.byId[pid];
        return !!province && inList(spec, province.terrain);
      } },
    climate:{ order:3,
      faults:function (spec, refs) { return listFaults(spec, refs.climateZone, 'climate zone id'); },
      place:function (pid, spec) { return inList(spec, FB.climateZoneOf ? FB.climateZoneOf(pid) : null); } },
    near:{ order:4,
      faults:nearFaults,
      prepare:nearCounties,
      place:function (pid, spec, near) { return !!near && own(near, pid); },
      test:function (ctx, spec) { return spec.landmark === undefined || landmarkStanding(ctx.state, spec.landmark); } },
    seasonKind:{ order:5,
      faults:function (spec, refs) { return listFaults(spec, refs.seasonKind, 'season kind id'); },
      test:function (ctx, spec) { return inList(spec, FB.localSeason ? FB.localSeason(ctx.state, ctx.pid) : null); } },
    settlementKind:{ order:6,
      faults:function (spec, refs) { return listFaults(spec, refs.settlementKind, 'settlement kind id'); },
      test:function (ctx, spec) {
        const sites = FB.settlementsOf ? FB.settlementsOf(ctx.state, ctx.pid) : [];
        return sites.length > 0 && inList(spec, sites[0].kind);
      } },
    war:{ order:7,
      faults:function (spec) {
        return typeof spec === 'string' && own(WAR_PLACES, spec) ? '' : 'must be county or realm';
      },
      test:function (ctx, spec, pass) { return WAR_PLACES[spec](ctx, pass); } },
    holderDiffers:{ order:8,
      normal:holderAxes,
      faults:function (spec) {
        const axes = holderAxes(spec);
        if (!idList(axes)) return 'must name culture, faith or both';
        for (const axis of axes) if (!own(HOLDER_AXES, axis)) return 'names an unknown axis ' + axis;
        return '';
      },
      test:function (ctx, spec) {
        for (const axis of spec) if (holderAxisDiffers(ctx, HOLDER_AXES[axis])) return true;
        return false;
      } },
    minorityShare:{ order:9,
      faults:function (spec) { return pairFaults(spec, false, 0, 1); },
      test:function (ctx, spec) {
        const share = largestMinorityShare(ctx.state, ctx.pid);
        return share >= spec[0] && share <= spec[1];
      } }
  };

  /* conditions: the record leaves at the first season boundary its
     conditions fail. expiry: each season the conditions hold renews the
     record's days, and it ends when they run out. */
  const DETACH_RULES = {
    conditions:{ leaves:true, renews:false, days:false },
    expiry:{ leaves:false, renews:true, days:true }
  };

  /* ---------- targets ----------
     candidates lists the targets a row may attach to; context gives the
     county and realm its conditions read; announce says whether the player
     hears of it. A realm reads its capital, the player's realm falling back
     to the player's county. A character reads the realm they rule and its
     capital; the player character reads their home county and its holder,
     or the player's realm while it stands. */
  function characterTargets(state, pass) {
    if (pass.characters) return pass.characters;
    const out = { order:[], realm:Object.create(null), county:Object.create(null) };
    function add(cid, rid, pid) {
      if (!TARGET_SCOPES.character.live(state, cid) || own(out.realm, cid)) return;
      out.order.push(cid);
      out.realm[cid] = rid || null;
      out.county[cid] = knownCounty(pid) ? pid : null;
    }
    const player = state.player;
    if (player) {
      const home = knownCounty(player.provinceId) ? player.provinceId : null;
      add(player.charId, TARGET_SCOPES.realm.live(state, 'player') ? 'player' : holderOf(state, home), home);
    }
    for (const rid of Object.keys(state.realms || {}).sort()) {
      const ruler = FB.realmRulerCharacterSnapshot ? FB.realmRulerCharacterSnapshot(state, rid) : null;
      if (ruler && typeof ruler.id === 'string') add(ruler.id, rid, state.realms[rid].capital);
    }
    pass.characters = out;
    return out;
  }
  const CONDITIONAL_SCOPES = {
    county:{
      candidates:function (state, statics) { return statics.counties || staticCache.counties; },
      context:function (state, pid) {
        return knownCounty(pid) ? { state:state, pid:pid, rid:holderOf(state, pid) } : null;
      },
      announce:function (state, pid) {
        const p = state && state.player;
        if (!p) return false;
        return p.provs && p.provs.length ? p.provs.indexOf(pid) >= 0 : p.provinceId === pid;
      }
    },
    realm:{
      candidates:function (state) {
        return Object.keys(state.realms || {}).filter(function (rid) {
          return TARGET_SCOPES.realm.live(state, rid);
        }).sort();
      },
      context:function (state, rid) {
        if (!TARGET_SCOPES.realm.live(state, rid)) return null;
        let pid = state.realms[rid].capital;
        if (rid === 'player' && !knownCounty(pid)) pid = state.player && state.player.provinceId;
        return { state:state, pid:knownCounty(pid) ? pid : null, rid:rid };
      },
      announce:function (state, rid) { return rid === 'player'; }
    },
    character:{
      candidates:function (state, statics, pass) { return characterTargets(state, pass).order; },
      context:function (state, cid, pass) {
        const targets = characterTargets(state, pass);
        if (!own(targets.realm, cid)) return null;
        return { state:state, pid:targets.county[cid], rid:targets.realm[cid] };
      },
      announce:function (state, cid) { return !!state.player && state.player.charId === cid; }
    }
  };

  /* ---------- catalogue ---------- */
  function catalogueRefs(data) {
    const balance = plainRow(data.balance) ? data.balance : {};
    const terrains = plainRow(balance.terrainMarchMult) ? balance.terrainMarchMult : null;
    const zones = plainRow(data.climateZones) ? data.climateZones : {};
    const kinds = plainRow(data.seasonKinds) ? data.seasonKinds : {};
    const settlements = plainRow(data.settlementKinds) ? data.settlementKinds : {};
    return {
      data:data,
      terrain:terrains ? function (id) { return own(terrains, id); } : null,
      climateZone:function (id) { return own(zones, id); },
      seasonKind:function (id) { return own(kinds, id); },
      settlementKind:function (id) { return own(BUILT_IN_SETTLEMENT_KINDS, id) || own(settlements, id); }
    };
  }

  function registryFaults(registry) {
    if (!plainRow(registry)) return ['FBDATA.fxKeys must be an object keyed by effect key.'];
    const faults = [];
    for (const key of Object.keys(registry)) {
      const row = registry[key], at = 'Effect key ' + key + ': ';
      if (!/^[a-z][A-Za-z0-9]*$/.test(key)) faults.push(at + 'must be a camelCase name.');
      if (!plainRow(row)) {
        faults.push(at + 'must be an object.');
        continue;
      }
      for (const field of Object.keys(row)) {
        if (!own(FX_FIELDS, field)) faults.push(at + field + ' is not a recognized field.');
      }
      const scopes = row.scopes;
      if (!Array.isArray(scopes) || !scopes.length || scopes.some(function (scope, i) {
        return typeof scope !== 'string' || !own(ALL_SCOPES, scope) || scopes.indexOf(scope) !== i;
      })) faults.push(at + 'scopes must list distinct scopes from county, campaign, realm and character.');
      if (typeof row.unit !== 'string' || !own(FX_UNITS, row.unit)) faults.push(at + 'unit must be fraction or flat.');
      if (typeof row.consumer !== 'string' || !/^js\/[a-z0-9_]+\.js$/.test(row.consumer)) {
        faults.push(at + 'consumer must name the engine module that reads it, such as js/modifiers.js.');
      }
      if (row.eventTag !== undefined && typeof row.eventTag !== 'boolean') faults.push(at + 'eventTag must be true or false.');
      if (row.label !== undefined && (typeof row.label !== 'string' || !row.label)) faults.push(at + 'label must be non-empty text.');
    }
    return faults;
  }

  function rowFaults(id, def, registry, refs) {
    const at = 'Modifier ' + id + ': ';
    if (!plainRow(def)) return [at + 'must be an object.'];
    const faults = [];
    const scopeKnown = typeof def.scope === 'string' && own(ALL_SCOPES, def.scope);
    if (!scopeKnown) faults.push(at + 'scope must be county, campaign, realm or character.');
    if (def.fx !== undefined && !plainRow(def.fx)) {
      faults.push(at + 'fx must be an object.');
    } else {
      for (const key of Object.keys(def.fx || {})) {
        const entry = plainRow(registry) && own(registry, key) && plainRow(registry[key]) ? registry[key] : null;
        if (!entry) {
          faults.push(at + 'effect key ' + key + ' is not registered in FBDATA.fxKeys.');
        } else if (scopeKnown && Array.isArray(entry.scopes) && entry.scopes.indexOf(def.scope) < 0) {
          faults.push(at + 'effect key ' + key + ' does not apply at ' + def.scope + ' scope.');
        }
        if (!finiteValue(def.fx[key])) faults.push(at + 'effect ' + key + ' must be a finite number.');
      }
    }
    if (scopeKnown && own(TARGET_SCOPES, def.scope) && def.upkeep !== undefined) {
      faults.push(at + 'upkeep applies only at county scope.');
    }
    if (def.maxStacks !== undefined) {
      if (!(Number.isSafeInteger(def.maxStacks) && def.maxStacks >= 1 && def.maxStacks <= CONDITIONAL_MAX_STACKS)) {
        faults.push(at + 'maxStacks must be a whole number from 1 to ' + CONDITIONAL_MAX_STACKS + '.');
      }
      if (scopeKnown && !own(CONDITIONAL_SCOPES, def.scope)) {
        faults.push(at + 'maxStacks applies only at county, realm or character scope.');
      }
      if (def.supportPerStack !== undefined || def.recoverSupport) {
        faults.push(at + 'maxStacks cannot be combined with supportPerStack or recoverSupport.');
      }
    }
    if (def.attach === undefined) {
      if (def.detach !== undefined || def.source !== undefined || def.stackDecay !== undefined) {
        faults.push(at + 'detach, source and stackDecay need attach conditions.');
      }
      return faults;
    }
    if (scopeKnown && !own(CONDITIONAL_SCOPES, def.scope)) {
      faults.push(at + 'attach applies only at county, realm or character scope.');
    }
    if (!plainRow(def.attach) || !Object.keys(def.attach).length) {
      faults.push(at + 'attach must be an object naming at least one condition.');
    } else {
      for (const type of Object.keys(def.attach)) {
        if (!own(CONDITIONS, type)) {
          faults.push(at + 'attach.' + type + ' is not a known condition.');
          continue;
        }
        const fault = CONDITIONS[type].faults(def.attach[type], refs);
        if (fault) faults.push(at + 'attach.' + type + ' ' + fault + '.');
      }
    }
    const detach = def.detach === undefined ? DETACH_RULES.conditions
      : typeof def.detach === 'string' && own(DETACH_RULES, def.detach) ? DETACH_RULES[def.detach] : null;
    if (!detach) {
      faults.push(at + 'detach must be conditions or expiry.');
    } else if (detach.days && !(Number.isSafeInteger(def.days) && def.days >= 1)) {
      faults.push(at + 'detach expiry needs whole days of at least 1.');
    } else if (!detach.days && def.days !== undefined) {
      faults.push(at + 'days belongs only to detach expiry.');
    }
    if (def.source !== undefined && !(typeof def.source === 'string' && plainRow(def.attach) &&
        own(def.attach, def.source))) {
      faults.push(at + 'source must name one of its attach conditions.');
    }
    if (def.stackDecay !== undefined && !(Number.isSafeInteger(def.stackDecay) && def.stackDecay >= 1 &&
        Number.isSafeInteger(def.maxStacks) && def.stackDecay <= def.maxStacks)) {
      faults.push(at + 'stackDecay must be a whole number from 1 to maxStacks.');
    }
    return faults;
  }

  function compileRow(id, def) {
    const types = Object.keys(def.attach).sort(function (a, b) {
      return CONDITIONS[a].order - CONDITIONS[b].order;
    });
    const detach = def.detach === undefined ? DETACH_RULES.conditions : DETACH_RULES[def.detach];
    return {
      id:id,
      scope:def.scope,
      conditions:types.map(function (type) {
        const rule = CONDITIONS[type];
        return { type:type, spec:rule.normal ? rule.normal(def.attach[type]) : def.attach[type] };
      }),
      source:typeof def.source === 'string' ? def.source : types[0],
      leaves:detach.leaves,
      renews:detach.renews,
      maxStacks:def.maxStacks || 0,
      stackDecay:def.stackDecay || 0,
      years:Array.isArray(def.attach.years) ? def.attach.years : null,
      warCounty:def.attach.war === 'county'
    };
  }

  /* Valid conditional rows by id order, the rows using each condition type,
     and every effect key any modifier names. Rows with faults are left out;
     bookmark validation and JSON mods report them. */
  function compiledCatalogue() {
    const modifiers = FBDATA.modifiers, registry = FBDATA.fxKeys;
    if (catalogueCache && catalogueCache.modifiers === modifiers &&
        catalogueCache.registry === registry && catalogueCache.revision === catalogueRevision) {
      return catalogueCache;
    }
    const out = {
      modifiers:modifiers, registry:registry, revision:catalogueRevision, rows:[],
      byId:Object.create(null), byType:Object.create(null), keys:Object.create(null)
    };
    const table = plainRow(modifiers) ? modifiers : {};
    let refs = null;
    for (const id of Object.keys(table).sort()) {
      const def = table[id];
      if (!plainRow(def)) continue;
      if (plainRow(def.fx)) for (const key in def.fx) if (own(def.fx, key)) out.keys[key] = true;
      if (def.attach === undefined) continue;
      refs = refs || catalogueRefs(FBDATA);
      if (rowFaults(id, def, registry, refs).length) continue;
      const row = compileRow(id, def);
      out.rows.push(row);
      out.byId[id] = row;
      for (const condition of row.conditions) {
        (out.byType[condition.type] || (out.byType[condition.type] = [])).push(row);
      }
    }
    catalogueCache = out;
    return out;
  }

  /* Per world and bookmark: every playable county, and for each row its
     prepared condition data and, at county scope, the counties its map
     conditions allow. */
  function staticIndex(catalogue) {
    const world = FB.world, bookmark = FB.activeBookmark;
    if (staticCache && staticCache.catalogue === catalogue && staticCache.world === world &&
        staticCache.bookmark === bookmark) return staticCache.rows;
    const counties = [];
    for (const province of world && world.provs || []) {
      if (province && !province.wasteland && typeof province.id === 'string') counties.push(province.id);
    }
    const rows = Object.create(null);
    for (const row of catalogue.rows) {
      const prepared = Object.create(null), places = [];
      for (const condition of row.conditions) {
        const rule = CONDITIONS[condition.type];
        if (rule.prepare) prepared[condition.type] = rule.prepare(condition.spec);
        if (rule.place) places.push(condition);
      }
      let narrowed = null, countySet = null;
      if (row.scope === 'county' && places.length) {
        narrowed = [];
        countySet = Object.create(null);
        for (let i = 0; i < counties.length; i++) {
          const pid = counties[i];
          let ok = true;
          for (let j = 0; j < places.length; j++) {
            const condition = places[j];
            if (!CONDITIONS[condition.type].place(pid, condition.spec, prepared[condition.type])) {
              ok = false;
              break;
            }
          }
          if (ok) {
            narrowed.push(pid);
            countySet[pid] = true;
          }
        }
      }
      rows[row.id] = { counties:narrowed, countySet:countySet, prepared:prepared };
    }
    staticCache = { catalogue:catalogue, world:world, bookmark:bookmark, counties:counties, rows:rows };
    return rows;
  }

  /* ---------- evaluation ---------- */
  function conditionsHold(row, ctx, statics, pass) {
    for (const condition of row.conditions) {
      const rule = CONDITIONS[condition.type];
      if (!rule.anywhere && !ctx.pid) return false;
      if (rule.place && !rule.place(ctx.pid, condition.spec, statics.prepared[condition.type])) return false;
      if (rule.test && !rule.test(ctx, condition.spec, pass)) return false;
    }
    return true;
  }

  function storedRecord(state, scopeName, key, id) {
    const store = state.modifiers && state.modifiers[scopeName];
    const list = plainRow(store) && own(store, key) && Array.isArray(store[key]) ? store[key] : null;
    if (!list) return null;
    for (const record of list) if (record && record.id === id) return record;
    return null;
  }

  function buildHeldIndex(state, rows) {
    const index = Object.create(null);
    const stores = state.modifiers;
    if (!plainRow(stores)) return index;
    const needed = Object.create(null);
    for (const row of rows) needed[row.scope] = true;
    for (const scopeName in needed) {
      const store = stores[scopeName];
      if (!plainRow(store)) continue;
      const keys = Object.keys(store).sort();
      for (let k = 0; k < keys.length; k++) {
        const key = keys[k];
        const list = Array.isArray(store[key]) ? store[key] : null;
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const record = list[i];
          if (record && typeof record.sourceCondition === 'string') {
            (index[record.id] || (index[record.id] = [])).push(key);
          }
        }
      }
    }
    return index;
  }

  function settle(state, row, scope, key, statics, pass, reusableCtx) {
    const record = storedRecord(state, row.scope, key, row.id);
    // A copy granted by an event or code is never duplicated or removed here.
    if (record && typeof record.sourceCondition !== 'string') return 0;
    let ctx;
    if (reusableCtx) {
      if (!knownCounty(key)) return 0;
      reusableCtx.pid = key;
      reusableCtx.rid = holderOf(state, key);
      ctx = reusableCtx;
    } else {
      ctx = scope.context(state, key, pass);
    }
    if (ctx && conditionsHold(row, ctx, statics, pass)) {
      if (!record || !active(record, state)) {
        return FB.addModifier(state, row.id, key, {
          sourceCondition:row.source, silent:!scope.announce(state, key)
        }) ? 1 : 0;
      }
      if (row.renews || (row.maxStacks && (record.stacks || 1) < row.maxStacks)) {
        return FB.addModifier(state, row.id, key, { sourceCondition:row.source }) ? 1 : 0;
      }
      return 0;
    }
    if (!record) return 0;
    const stacks = record.stacks || 1;
    if (row.stackDecay && stacks > row.stackDecay) {
      if (stacks - row.stackDecay > 1) record.stacks = stacks - row.stackDecay;
      else delete record.stacks;
      noteModifierMutation();
      return 1;
    }
    if (!row.leaves && !row.stackDecay) return 0;
    return FB.removeModifier(state, row.id, key, { notice:scope.announce(state, key) }) ? 1 : 0;
  }

  function evaluate(state, catalogue, rows) {
    const statics = staticIndex(catalogue);
    const pass = { warCounties:null, characters:null };
    const heldByRow = buildHeldIndex(state, rows);
    const countyCtx = { state:state, pid:null, rid:null };
    const year = state.date && state.date.year;
    let changes = 0;
    for (const row of rows) {
      const scope = CONDITIONAL_SCOPES[row.scope];
      const rowStatics = statics[row.id];
      const held = heldByRow[row.id] || [];
      const reuse = row.scope === 'county' ? countyCtx : null;
      if (row.years && !(year >= row.years[0] && year <= row.years[1])) {
        for (let i = 0; i < held.length; i++) {
          changes += settle(state, row, scope, held[i], rowStatics, pass, reuse);
        }
        continue;
      }
      let cands;
      if (row.scope === 'county' && row.warCounty) {
        const wc = warCounties(state, pass);
        cands = [];
        for (const pid in wc) {
          if (knownCounty(pid) && !FB.world.byId[pid].wasteland &&
              (!rowStatics.countySet || own(rowStatics.countySet, pid))) {
            cands.push(pid);
          }
        }
        cands.sort();
      } else {
        cands = scope.candidates(state, rowStatics, pass);
      }
      if (!held.length) {
        for (let i = 0; i < cands.length; i++) {
          changes += settle(state, row, scope, cands[i], rowStatics, pass, reuse);
        }
        continue;
      }
      const seen = Object.create(null);
      for (let i = 0; i < cands.length; i++) {
        const key = cands[i];
        if (seen[key]) continue;
        seen[key] = true;
        changes += settle(state, row, scope, key, rowStatics, pass, reuse);
      }
      for (let i = 0; i < held.length; i++) {
        const key = held[i];
        if (seen[key]) continue;
        seen[key] = true;
        changes += settle(state, row, scope, key, rowStatics, pass, reuse);
      }
    }
    return changes;
  }

  // Evaluator records whose row no longer declares attach conditions.
  function dropStaleRecords(state, catalogue) {
    const stores = state.modifiers;
    if (!plainRow(stores)) return 0;
    const stale = [];
    for (const name in CONDITIONAL_SCOPES) {
      const store = stores[name];
      if (!plainRow(store)) continue;
      for (const key of Object.keys(store).sort()) {
        const list = Array.isArray(store[key]) ? store[key] : [];
        for (const record of list) {
          if (record && typeof record.sourceCondition === 'string' && !own(catalogue.byId, record.id)) {
            stale.push([record.id, key]);
          }
        }
      }
    }
    for (const item of stale) FB.removeModifier(state, item[0], item[1]);
    return stale.length;
  }

  /* ---------- war and holding changes ---------- */
  function rememberWars(state) {
    watchWarSet = Object.create(null);
    watchWarCount = 0;
    const wars = state.wars;
    if (!wars) return;
    for (const id in wars) {
      if (!own(wars, id)) continue;
      const war = wars[id];
      if (war && war.status === 'active') {
        watchWarSet[id] = true;
        watchWarCount++;
      }
    }
  }
  function warsChanged(state) {
    const wars = state.wars;
    if (!wars) return watchWarCount !== 0;
    let seen = 0;
    for (const id in wars) {
      if (!own(wars, id)) continue;
      const war = wars[id];
      if (war && war.status === 'active') {
        if (!watchWarSet[id]) return true;
        seen++;
      }
    }
    return seen !== watchWarCount;
  }
  function holdingSignature(state) {
    let out = '';
    for (const pid in state.owner || {}) {
      if (own(state.owner, pid)) out += pid + '=' + holderOf(state, pid) + ';';
    }
    for (const rid in state.realms || {}) {
      if (!own(state.realms, rid)) continue;
      const realm = state.realms[rid];
      out += rid + (realm && realm.alive ? '^' + (realm.liege || '') : '!') + ';';
    }
    return out;
  }
  function watchedRows(catalogue) {
    return (catalogue.byType.war || []).length + (catalogue.byType.holderDiffers || []).length;
  }
  function rememberWatch(state, catalogue) {
    watchState = state;
    const watched = watchedRows(catalogue) > 0;
    if (watched && catalogue.byType.war) rememberWars(state);
    else {
      watchWarSet = Object.create(null);
      watchWarCount = 0;
    }
    watchRevision = FB.realmStateRevision ? FB.realmStateRevision() : null;
    watchHoldings = watched ? holdingSignature(state) : '';
  }
  function watchPass(state, catalogue) {
    if (!watchedRows(catalogue)) return 0;
    if (watchState !== state) {
      rememberWatch(state, catalogue);
      return 0;
    }
    let warChanged = false, holdingChanged = false;
    if (catalogue.byType.war && warsChanged(state)) {
      rememberWars(state);
      warChanged = true;
    }
    const revision = FB.realmStateRevision ? FB.realmStateRevision() : null;
    if (revision !== watchRevision) {
      watchRevision = revision;
      const holdings = holdingSignature(state);
      if (holdings !== watchHoldings) {
        watchHoldings = holdings;
        warChanged = true;
        holdingChanged = true;
      }
    }
    if (!warChanged && !holdingChanged) return 0;
    const rows = catalogue.rows.filter(function (row) {
      return row.conditions.some(function (condition) {
        return (condition.type === 'war' && warChanged) ||
          (condition.type === 'holderDiffers' && holdingChanged);
      });
    });
    return rows.length ? evaluate(state, catalogue, rows) : 0;
  }

  function seasonPass(state, catalogue) {
    if (seasonState === state && seasonTurn === state.turn) return 0;
    seasonState = state;
    seasonTurn = state.turn;
    let changes = dropStaleRecords(state, catalogue);
    if (catalogue.rows.length) changes += evaluate(state, catalogue, catalogue.rows);
    rememberWatch(state, catalogue);
    return changes;
  }

  /* Daily entry from FB.modifierTick: the season pass on the first day of a
     season, otherwise the war and holding watch. Returns the change count. */
  FB.conditionalModifierDay = function (state) {
    if (!state || !state.date) return 0;
    const catalogue = compiledCatalogue();
    if (state.date.day === 1) return seasonPass(state, catalogue);
    return catalogue.rows.length ? watchPass(state, catalogue) : 0;
  };
  // The season pass, once per campaign state and day.
  FB.conditionalModifierSeason = function (state) {
    return state && state.date ? seasonPass(state, compiledCatalogue()) : 0;
  };
  /* Re-evaluates now. options.types limits it to the rows using any of the
     listed condition types; options.ids to the listed rows. */
  FB.evaluateConditionalModifiers = function (state, options) {
    if (!state) return 0;
    const catalogue = compiledCatalogue();
    const types = options && Array.isArray(options.types) ? options.types : null;
    const ids = options && Array.isArray(options.ids) ? options.ids : null;
    const rows = catalogue.rows.filter(function (row) {
      if (ids && ids.indexOf(row.id) < 0) return false;
      return !types || row.conditions.some(function (condition) { return types.indexOf(condition.type) >= 0; });
    });
    return rows.length ? evaluate(state, catalogue, rows) : 0;
  };
  // Whether any modifier row names the effect key; consumers skip it if not.
  FB.modifierKeyInUse = function (key) {
    return typeof key === 'string' && own(compiledCatalogue().keys, key);
  };
  // Call after changing FBDATA.modifiers, FBDATA.fxKeys or their references in place.
  FB.invalidateModifierCatalogue = function () {
    catalogueRevision++;
    catalogueCache = null;
    staticCache = null;
    faultCache = null;
    watchState = null;
  };
  // A read-only copy of the compiled index.
  FB.conditionalModifierIndex = function () {
    const catalogue = compiledCatalogue();
    const byType = {};
    for (const type of Object.keys(catalogue.byType).sort()) {
      byType[type] = catalogue.byType[type].map(function (row) { return row.id; });
    }
    return {
      rows:catalogue.rows.map(function (row) {
        return {
          id:row.id, scope:row.scope, source:row.source,
          conditions:row.conditions.map(function (condition) { return condition.type; })
        };
      }),
      byType:byType
    };
  };

  /* Pure: every fault of the effect key registry and of the modifier rows
     of data (FBDATA when omitted), in id order. */
  FB.modifierCatalogFaults = function (data) {
    data = data || FBDATA;
    const faults = registryFaults(data.fxKeys);
    if (!plainRow(data.modifiers)) {
      faults.push('FBDATA.modifiers must be an object keyed by id.');
      return faults;
    }
    const refs = catalogueRefs(data);
    for (const id of Object.keys(data.modifiers).sort()) {
      Array.prototype.push.apply(faults, rowFaults(id, data.modifiers[id], data.fxKeys, refs));
    }
    return faults;
  };
  function cachedCatalogFaults() {
    const data = FBDATA;
    const marks = [data, data.modifiers, data.fxKeys, data.travelSites, data.buildings, data.climateZones,
      data.seasonKinds, data.settlementKinds, data.balance, catalogueRevision];
    if (faultCache && faultCache.marks.every(function (mark, i) { return mark === marks[i]; })) {
      return faultCache.faults;
    }
    faultCache = { marks:marks, faults:FB.modifierCatalogFaults(data) };
    return faultCache.faults;
  }
  // Every bookmark is invalid while the modifier catalogue has a fault.
  const validateBookmarkBeforeModifiers = FB.validateBookmark;
  if (typeof validateBookmarkBeforeModifiers === 'function') {
    FB.validateBookmark = function (definition, resolvedRevision, storyContext, worldOnly) {
      const errors = validateBookmarkBeforeModifiers(definition, resolvedRevision, storyContext, worldOnly);
      const faults = cachedCatalogFaults();
      if (!faults.length) return errors;
      return errors.concat(faults.filter(function (fault) { return errors.indexOf(fault) < 0; }));
    };
  }
  /* ===== end conditional modifiers ===== */

  FB.modifierTick = function (state) {
    // Conditional records attach and detach before the day's expiries.
    if (FB.conditionalModifierDay && state && state.date) FB.conditionalModifierDay(state);
    if (tickCacheCurrent(state) && state.turn < tickNextExpiry) return;
    const recoveryDue = tickCacheCurrent(state) && state.turn >= tickNextExpiry;
    /* The repair of FB.ensureModifiers, without the lists whose clock says that
       nothing changed and nothing is due. Every writer of a support value
       keeps it valid, so a checked table needs no second check. */
    if (!state.countySupport || checkedSupport !== state.countySupport ||
        checkedSupportWorld !== FB.world || own(state.player, 'pop')) {
      FB.ensureCountySupport(state);
    }
    repairStorage(state);
    FB.syncGreatHolyWarModifiers(state, null, true);
    const county = state.modifiers.county;
    const clock = storeClock(state, 'county');
    let changed = recoveryDue;
    if (!storeQuiet(clock, state.turn)) {
      for (const pid in county) {
        if (!own(county, pid) || !listDue(clock, pid, state.turn)) continue;
        const list = county[pid];
        for (let i = list.length - 1; i >= 0; i--) {
          if (!active(list[i], state)) {
            const id = list[i].id;
            // A conditional record expiring in someone else's county is quiet.
            const quiet = !!list[i].sourceCondition && FB.modifierCounties(state).indexOf(pid) < 0;
            list.splice(i, 1);
            changed = true;
            if (!quiet) notice(state, id, 'county', pid, false);
          }
        }
        if (!list.length) delete county[pid];
      }
    }
    if (expireTargetRecords(state)) changed = true;
    const campaign = state.greatHolyWar;
    if (campaign && Array.isArray(campaign.modifiers)) {
      for (let j = campaign.modifiers.length - 1; j >= 0; j--) {
        if (!active(campaign.modifiers[j], state)) {
          const id = campaign.modifiers[j].id;
          campaign.modifiers.splice(j, 1);
          changed = true;
          notice(state, id, 'campaign', null, false);
        }
      }
    }
    if (changed) noteModifierMutation();
    rememberTickState(state);
  };
})();
