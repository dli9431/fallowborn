/* Fallowborn — exact item instances, the family armory, and household equipment.
   Bare definition ids remain valid implicit unique instances for old saves and
   mods. Repeatable gear receives a saved ref, quality, and visual seed. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const SLOT_ORDER = [
    'head', 'neck', 'cloak', 'body', 'waist', 'gloves', 'feet', 'leftHand', 'rightHand', 'ring'
  ];
  const HAND_SLOTS = ['leftHand', 'rightHand'];
  const QUALITY_STEP = { plain:0, well:1, masterwork:2 };
  const QUALITY_VALUE = { plain:1, well:2, masterwork:4 };
  const RARITY_WEIGHT = { common:6, fine:3, famed:1 };
  /* legendary is a display tier for gated artifacts only: every legendary
     definition is unique + eventOnly, so it never enters a weighted pool. */
  const RARITY_RANK = { common:0, fine:1, famed:2, legendary:3 };
  const PEDDLER_ROLES = ['serf', 'commoner', 'gentry', 'lord', 'crowned'];
  let ensuredState = null;
  let ensuringState = null;

  FB.ITEM_SLOTS = SLOT_ORDER.slice();
  FB.ITEM_HAND_SLOTS = HAND_SLOTS.slice();

  FB.itemPresentationFault = function (def) {
    const period = FB.contentPeriodFault(def);
    if (period) return period;
    if (def.artifact && typeof def.artifact === 'object') {
      const artifactPeriod = FB.contentPeriodFault(def.artifact);
      if (artifactPeriod) return 'artifact ' + artifactPeriod;
    }
    if (def.artEras === undefined) return null;
    if (!def.artEras || typeof def.artEras !== 'object' || Array.isArray(def.artEras)) {
      return 'artEras must be an object.';
    }
    for (const era in def.artEras) {
      const art = def.artEras[era];
      if (!own(FBDATA.eras, era) || !art || typeof art !== 'object' || Array.isArray(art) ||
          (art.kind !== undefined && typeof art.kind !== 'string')) {
        return 'artEras must name known eras and art objects.';
      }
    }
    return null;
  };

  /* A scope names titles by their bare id, as FB.dejureOf returns them. */
  function knownTitles(rank, ids) {
    const out = {};
    (Array.isArray(ids) ? ids : []).forEach(function (id) {
      if (typeof id === 'string' && !/^[dke]_/.test(id) && FB.titleIds.known(rank, id)) out[id] = true;
    });
    return out;
  }

  const TRADE_REACH_MAX = 12; /* county steps; bounds every trade search */

  function tradeSteps(value, least) {
    return Number.isInteger(value) && value >= least && value <= TRADE_REACH_MAX;
  }

  /* balance.itemTradeReach: for a town and for a city, the county steps its
     shop draws goods from. Both rows need a base; port and each technology of
     the realm that holds the county add to it. */
  FB.itemTradeReachFault = function (table) {
    if (!table || typeof table !== 'object' || Array.isArray(table)) return 'must be an object.';
    const kinds = ['town', 'city'];
    for (const kind in table) {
      if (kinds.indexOf(kind) < 0) return 'has unknown settlement kind ' + kind + '.';
    }
    for (const kind of kinds) {
      const row = table[kind];
      if (!row || typeof row !== 'object' || Array.isArray(row)) return kind + ' must be an object.';
      for (const key in row) {
        if (key !== 'base' && key !== 'port' && key !== 'tech') return kind + ' has unknown key ' + key + '.';
      }
      if (!tradeSteps(row.base, 0) || row.port !== undefined && !tradeSteps(row.port, 0)) {
        return kind + ' base and port must be whole numbers from 0 to ' + TRADE_REACH_MAX + '.';
      }
      if (row.tech === undefined) continue;
      if (!row.tech || typeof row.tech !== 'object' || Array.isArray(row.tech)) {
        return kind + ' tech must be an object.';
      }
      for (const id in row.tech) {
        if (!own(FBDATA.tech, id)) return kind + ' tech names unknown technology ' + id + '.';
        if (!tradeSteps(row.tech[id], 0)) {
          return kind + ' tech ' + id + ' must be a whole number from 0 to ' + TRADE_REACH_MAX + '.';
        }
      }
    }
    return null;
  };

  /* balance.itemTreasureChance: the odds that a new season's city stock shows
     a treasure. */
  FB.itemTreasureChanceFault = function (value) {
    return typeof value === 'number' && value >= 0 && value <= 1
      ? null : 'must be a number from 0 to 1.';
  };

  /* balance.artifactRumorHalfLegs: the county legs over which the odds of
     hearing a distant rumor halve. balance.artifactQuestDays: how many days
     such a rumor waits for the household to set out. */
  const ARTIFACT_RANGES = { artifactRumorHalfLegs:[1, 100], artifactQuestDays:[1, 3600] };
  FB.artifactBalanceFault = function (key, value) {
    const range = ARTIFACT_RANGES[key];
    return Number.isInteger(value) && value >= range[0] && value <= range[1]
      ? null : 'must be a whole number from ' + range[0] + ' to ' + range[1] + '.';
  };

  /* Era, government, bookmark and mod balance layers are all checked through
     balanceLayers.problems, so the item keys of a layer are checked there too. */
  const balanceProblems = FB.balanceLayers.problems;
  const describeBalance = FB.balanceLayers.describe;
  FB.balanceLayers.problems = function (table) {
    const out = balanceProblems(table), reach = table && table.itemTradeReach;
    const fault = reach && typeof reach === 'object' && !Array.isArray(reach)
      ? FB.itemTradeReachFault(reach) : null;
    if (fault) out.push({ kind:'item_trade', key:'itemTradeReach', fault:fault });
    const chance = table && table.itemTreasureChance;
    const odds = typeof chance === 'number' ? FB.itemTreasureChanceFault(chance) : null;
    if (odds) out.push({ kind:'item_trade', key:'itemTreasureChance', fault:odds });
    for (const key in ARTIFACT_RANGES) {
      const value = table && table[key];
      const range = typeof value === 'number' ? FB.artifactBalanceFault(key, value) : null;
      if (range) out.push({ kind:'item_trade', key:key, fault:range });
    }
    return out;
  };
  FB.balanceLayers.describe = function (problem) {
    return problem.kind === 'item_trade'
      ? FB.T('Balance key {key}: {fault}', { key:problem.key, fault:problem.fault })
      : describeBalance(problem);
  };

  /* madeIn lists the ways an item can be made. Each entry has an optional
     requiresTech and an optional building-style applicability scope, which
     here also accepts kingdoms, empires and religionGroups. With awaitDates,
     ids a dated source may still declare are left for the complete check.
     trade is 'none' for a good that never leaves its makers, or the county
     steps it travels in place of the shop's own reach. treasure is one such
     applicability scope on a unique item, naming where it can turn up, and
     artifact.site is one on a legend, naming where it is searched for. */
  function productionScopeFault(scope, refs, awaitDates) {
    refs.kingdoms = knownTitles('kingdom', scope && scope.kingdoms);
    refs.empires = knownTitles('empire', scope && scope.empires);
    const faults = FB.applicabilityFaults(scope, refs, awaitDates
      ? ['countyIds', 'cultures', 'traditions', 'religionGroups', 'kingdoms', 'empires'] : null);
    return faults.length ? faults[0] : null;
  }

  function treasureFault(def, refs, awaitDates) {
    if (def.unique === false || def.eventOnly) {
      return 'treasure needs a unique item that is not eventOnly.';
    }
    if (def.trade !== undefined && def.trade !== 'none') {
      return 'treasure is never carried by trade.';
    }
    const fault = productionScopeFault(def.treasure, refs, awaitDates);
    if (fault) return 'treasure ' + fault;
    return Object.keys(def.treasure).length ? null : 'treasure must name its scope.';
  }

  FB.itemProductionFault = function (def, awaitDates) {
    if (def.trade !== undefined && def.trade !== 'none' && !tradeSteps(def.trade, 1)) {
      return 'trade must be none or a whole number from 1 to ' + TRADE_REACH_MAX + '.';
    }
    const site = def.artifact ? def.artifact.site : undefined;
    if (def.madeIn === undefined && def.treasure === undefined && site === undefined) return null;
    const refs = FB.applicabilityReferences();
    refs.religionGroups = FBDATA.religions || {};
    if (site !== undefined) {
      const fault = productionScopeFault(site, refs, awaitDates);
      if (fault) return 'artifact site ' + fault;
      if (!Object.keys(site).length) return 'artifact site must name its scope.';
    }
    if (def.treasure !== undefined) {
      const fault = treasureFault(def, refs, awaitDates);
      if (fault) return fault;
    }
    if (def.madeIn === undefined) return null;
    if (!Array.isArray(def.madeIn) || !def.madeIn.length) return 'madeIn must be a nonempty list.';
    for (let i = 0; i < def.madeIn.length; i++) {
      const way = def.madeIn[i], at = 'madeIn[' + i + '] ';
      if (!way || typeof way !== 'object' || Array.isArray(way)) return at + 'must be an object.';
      for (const key in way) {
        if (key !== 'requiresTech' && key !== 'applicability') return at + 'has unknown key ' + key + '.';
      }
      if (way.requiresTech !== undefined) {
        const list = Array.isArray(way.requiresTech) ? way.requiresTech : [way.requiresTech];
        if (!list.length || list.some(function (id, index) {
          return typeof id !== 'string' || !own(FBDATA.tech, id) || list.indexOf(id) !== index;
        })) return at + 'requiresTech must name unique known technologies.';
      }
      if (way.applicability === undefined) continue;
      const fault = productionScopeFault(way.applicability, refs, awaitDates);
      if (fault) return at + fault;
    }
    return null;
  };

  FB.validateItemPresentation = function () {
    const errors = [];
    const sources = FB.bookmarkSources;
    const awaitDates = !!sources && !!sources.loadDates && !sources.datesLoaded(null);
    for (const id in FBDATA.items) {
      const fault = FB.itemPresentationFault(FBDATA.items[id]);
      if (fault) {
        errors.push(FB.T('Item {id} has invalid period presentation: {fault}', { id:id, fault:fault }));
        continue;
      }
      const production = FB.itemProductionFault(FBDATA.items[id], awaitDates);
      if (production) errors.push(FB.T('Item {id}: {fault}', { id:id, fault:production }));
    }
    const reach = FB.itemTradeReachFault(FBDATA.balance.itemTradeReach);
    if (reach) errors.push(FB.T('Balance key {key}: {fault}', { key:'itemTradeReach', fault:reach }));
    const chance = FBDATA.balance.itemTreasureChance;
    const odds = chance === undefined ? null : FB.itemTreasureChanceFault(chance);
    if (odds) errors.push(FB.T('Balance key {key}: {fault}', { key:'itemTreasureChance', fault:odds }));
    for (const key in ARTIFACT_RANGES) {
      const value = FBDATA.balance[key];
      const range = value === undefined ? null : FB.artifactBalanceFault(key, value);
      if (range) errors.push(FB.T('Balance key {key}: {fault}', { key:key, fault:range }));
    }
    return errors;
  };

  function own(o, k) {
    return !!o && Object.prototype.hasOwnProperty.call(o, k);
  }

  function normalizedSlot(slot) {
    if (slot === 'left' || slot === 'right' || slot === 'eitherHand' ||
      slot === 'either_hand' || slot === 'leftHand' || slot === 'rightHand') return 'hand';
    return SLOT_ORDER.indexOf(slot) >= 0 ? slot : 'hand';
  }

  function qualityOf(value) {
    return own(QUALITY_STEP, value) ? value : 'plain';
  }

  function definitionOf(id) {
    const def = FBDATA.items && FBDATA.items[id];
    if (!def) return null;
    const slot = normalizedSlot(def.slot);
    return {
      id:id,
      def:def,
      slot:slot,
      grip:slot === 'hand' && def.grip === 2 ? 2 : 1,
      unique:def.unique !== false,
      ordinary:def.unique === false,
      eventOnly:!!def.eventOnly,
      ageMin:def.ageMin === undefined ? 0 : Math.max(0, def.ageMin),
      art:def.art || { kind:'generic' }
    };
  }

  FB.itemDefinition = definitionOf;

  function directHouseholdIds(state) {
    const out = [], seen = {};
    if (!state || !state.player || !state.chars) return out;
    const me = state.chars[state.player.charId];
    function add(c, allowDead) {
      if (!c || (!allowDead && c.dead) || seen[c.id]) return;
      seen[c.id] = 1;
      out.push(c.id);
    }
    /* A just-dead protagonist remains part of the household until succession,
       so their final loadout can be shown and snapshotted. */
    add(me, true);
    if (!me) return out;
    for (const c of FB.householdMembers(state)) add(c, false);
    /* Paid retainers belong to the managed household for equipment and
       career dealings, but remain distinct from resident family upkeep. */
    for (let i = 0; i < ((state.player && state.player.retainers) || []).length; i++) {
      const record = state.player.retainers[i];
      const retainer = record && state.chars[record.charId];
      if (retainer && (!FB.isExternalHouseholdAuthority ||
          !FB.isExternalHouseholdAuthority(state, retainer))) add(retainer, false);
    }
    return out;
  }

  FB.householdCharacterIds = function (state) {
    return directHouseholdIds(state).slice();
  };

  FB.isHouseholdCharacter = function (state, cid, familyLinks) {
    if (!state || !state.player || !state.chars) return false;
    const c = state.chars[cid];
    const me = state.chars[state.player.charId];
    if (!c || !me) return false;
    /* The protagonist remains inspectable through the death/succession
       boundary; every other household member must still be living. */
    if (c.id === me.id) return true;
    if (c.dead) return false;
    const exile = state.justice && state.justice.exiles && state.justice.exiles[c.id];
    if (exile && exile.endTurn > state.turn) return false;
    function householdAuthority() {
      return !FB.isExternalHouseholdAuthority || !FB.isExternalHouseholdAuthority(state, c);
    }
    // Most world characters are unrelated. Establish a household link before
    // consulting political authority, whose cold lookup can scan every realm.
    // A spouse or descendant declared to live elsewhere keeps that home.
    function away() { return !!(FB.livesOutsideHousehold && FB.livesOutsideHousehold(state, c)); }
    if (c.spouseId === me.id || me.spouseId === c.id) return !away() && householdAuthority();
    const retainers = state.player.retainers || [];
    for (let i = 0; i < retainers.length; i++) {
      if (retainers[i] && retainers[i].charId === c.id) return householdAuthority();
    }
    if (FB.isInheritedHouseholdMember &&
        FB.isInheritedHouseholdMember(state, cid, familyLinks)) return householdAuthority();
    if (!FB.playerDescendantKind ||
        !FB.playerDescendantKind(state, c.id)) return false;
    if (away() || !householdAuthority()) return false;
    /* Unmarried children and grandchildren live in the managed household.
       Check both link directions because polygynous wives point to the
       husband while only his first wife is stored on him. */
    const spouse = c.spouseId && state.chars[c.spouseId];
    if (spouse && !spouse.dead) return false;
    /* Annual mortality already owns one reverse-link snapshot. Reuse it so
       asking whether each descendant still lives at home does not rescan the
       complete character table per person. Deaths during the sweep remain
       visible because candidates are re-read from the live character map. */
    const reverseSpouses = familyLinks && familyLinks.spouses;
    if (reverseSpouses) {
      const spouseIds = reverseSpouses[c.id] || [];
      for (let i = 0; i < spouseIds.length; i++) {
        const other = state.chars[spouseIds[i]];
        if (other && !other.dead && other.spouseId === c.id) return false;
      }
    } else {
      for (const id in state.chars) {
        const other = state.chars[id];
        if (other && !other.dead && other.spouseId === c.id) return false;
      }
    }
    return true;
  };

  function loanPledgesRef(state, ref) {
    const loans = state && state.economy && state.economy.loans;
    if (!loans) return false;
    for (let i = 0; i < loans.length; i++) {
      const loan = loans[i];
      if (!loan || loan.status === 'repaid' || loan.status === 'defaulted') continue;
      if (loan.collateral && loan.collateral.kind === 'item' &&
        loan.collateral.id === ref) return true;
    }
    return false;
  }

  function nextItemRef(state) {
    let n = Math.max(1, state.itemNextId || 1);
    let ref = 'i' + n;
    while (own(state.itemInstances, ref) || own(FBDATA.items, ref)) {
      n++;
      ref = 'i' + n;
    }
    state.itemNextId = n + 1;
    return ref;
  }

  function createLegacyOrdinary(state, ref, defId) {
    if (own(state.itemInstances, ref)) return;
    const info = definitionOf(defId);
    if (!info || !info.ordinary) return;
    state.itemInstances[ref] = {
      defId:defId,
      quality:'plain',
      visualSeed:FB.hashSeed('legacy-item|' + ref)
    };
  }

  function normalizeOwnershipList(list) {
    const out = [], seen = {};
    for (let i = 0; i < (list || []).length; i++) {
      const ref = list[i];
      if (typeof ref !== 'string' || !ref || seen[ref]) continue;
      seen[ref] = 1;
      out.push(ref);
    }
    return out;
  }

  function rawResolved(state, ref) {
    if (!state || typeof ref !== 'string') return null;
    const inst = state.itemInstances && state.itemInstances[ref];
    const defId = inst && inst.defId ? inst.defId : ref;
    const info = definitionOf(defId);
    if (!info) return null;
    const quality = info.ordinary ? qualityOf(inst && inst.quality) : null;
    const steps = quality === null ? 0 : QUALITY_STEP[quality];
    const fx = {};
    const base = info.def.fx || {};
    const step = info.def.qualityFx || {};
    for (const k in base) if (typeof base[k] === 'number') fx[k] = base[k];
    if (steps) {
      for (const k in step) {
        if (typeof step[k] === 'number') fx[k] = (fx[k] || 0) + step[k] * steps;
      }
    }
    const resolved = {
      ref:ref,
      defId:defId,
      def:info.def,
      slot:info.slot,
      grip:info.grip,
      unique:info.unique,
      ordinary:info.ordinary,
      eventOnly:info.eventOnly,
      ageMin:info.ageMin,
      art:info.art,
      quality:quality,
      visualSeed:inst && inst.visualSeed !== undefined
        ? inst.visualSeed >>> 0 : FB.hashSeed('item|' + ref),
      motif:inst && inst.motif ? inst.motif : null,
      fx:fx,
      value:Math.round((info.def.value || 0) *
        (quality === null ? 1 : QUALITY_VALUE[quality]))
    };
    resolvedItemOrigin(inst || null, resolved);
    return resolved;
  }

  function fitsSlot(item, slot) {
    if (!item || SLOT_ORDER.indexOf(slot) < 0) return false;
    if (item.slot === 'hand') return HAND_SLOTS.indexOf(slot) >= 0;
    return item.slot === slot;
  }

  function basicEquipCheck(state, cid, slot, ref, ignoreBlock) {
    const p = state.player;
    const c = state.chars[cid];
    const item = rawResolved(state, ref);
    if (!item) return { ok:false, code:'missing' };
    if (!c || c.dead || directHouseholdIds(state).indexOf(cid) < 0) {
      return { ok:false, code:'household' };
    }
    if (p.items.indexOf(ref) < 0) return { ok:false, code:'owned' };
    if (!fitsSlot(item, slot)) return { ok:false, code:'slot' };
    if (FB.ageOf(c, state.date.year) < item.ageMin) {
      return { ok:false, code:'age', ageMin:item.ageMin };
    }
    if (loanPledgesRef(state, ref)) return { ok:false, code:'pledged' };
    if (!ignoreBlock) {
      const blocked = FB.equipmentBlockedReason(state);
      if (blocked) return { ok:false, code:blocked };
    }
    return { ok:true, item:item };
  }

  function assignmentForRaw(state, ref) {
    const loadouts = state.player.loadouts || {};
    for (const cid in loadouts) {
      const slots = [];
      const loadout = loadouts[cid] || {};
      for (let i = 0; i < SLOT_ORDER.length; i++) {
        if (loadout[SLOT_ORDER[i]] === ref) slots.push(SLOT_ORDER[i]);
      }
      if (slots.length) return { cid:cid, slots:slots };
    }
    return null;
  }

  function clearAssignmentRaw(state, ref, cidOnly) {
    const loadouts = state.player.loadouts || {};
    for (const cid in loadouts) {
      if (cidOnly && cid !== cidOnly) continue;
      const loadout = loadouts[cid];
      for (let i = 0; i < SLOT_ORDER.length; i++) {
        const slot = SLOT_ORDER[i];
        if (loadout[slot] === ref) delete loadout[slot];
      }
      let any = false;
      for (let i = 0; i < SLOT_ORDER.length; i++) {
        if (loadout[SLOT_ORDER[i]]) { any = true; break; }
      }
      if (!any) delete loadouts[cid];
    }
  }

  function autoEquipLegacy(state) {
    const cid = state.player.charId;
    const loadout = state.player.loadouts[cid] =
      state.player.loadouts[cid] || {};
    for (let i = 0; i < state.player.items.length; i++) {
      const ref = state.player.items[i];
      const item = rawResolved(state, ref);
      if (!item || loanPledgesRef(state, ref)) continue;
      if (FB.ageOf(state.chars[cid], state.date.year) < item.ageMin) continue;
      if (item.slot === 'hand') {
        if (item.grip === 2) {
          if (!loadout.rightHand && !loadout.leftHand) {
            loadout.rightHand = ref;
            loadout.leftHand = ref;
          }
        } else if (!loadout.rightHand) {
          loadout.rightHand = ref;
        } else if (!loadout.leftHand) {
          loadout.leftHand = ref;
        }
      } else if (!loadout[item.slot]) {
        loadout[item.slot] = ref;
      }
    }
  }

  function repairLoadouts(state, oldLoadouts) {
    const p = state.player;
    const household = directHouseholdIds(state);
    const rebuilt = {};
    const assigned = {};
    for (let hi = 0; hi < household.length; hi++) {
      const cid = household[hi];
      const old = oldLoadouts[cid] || {};
      const next = {};
      for (let si = 0; si < SLOT_ORDER.length; si++) {
        const slot = SLOT_ORDER[si];
        const ref = old[slot];
        if (!ref || assigned[ref] || p.items.indexOf(ref) < 0 ||
          loanPledgesRef(state, ref)) continue;
        const check = basicEquipCheck(state, cid, slot, ref, true);
        if (!check.ok) continue;
        const item = check.item;
        if (item.grip === 2) {
          if (HAND_SLOTS.indexOf(slot) < 0 || next.leftHand || next.rightHand) continue;
          next.leftHand = ref;
          next.rightHand = ref;
        } else {
          if (next[slot]) continue;
          next[slot] = ref;
        }
        assigned[ref] = 1;
      }
      for (let si = 0; si < SLOT_ORDER.length; si++) {
        if (next[SLOT_ORDER[si]]) {
          rebuilt[cid] = next;
          break;
        }
      }
    }
    p.loadouts = rebuilt;
  }

  /* Additive, deterministic save repair. It never touches FB.rng: old
     ordinary ids become Plain instances whose visual seed is a stable hash,
     current household gifts return to the armory, and the head fills slots
     in inventory order (right hand before left). */
  FB.ensureItems = function (state) {
    if (!state || !state.player || !state.chars) return null;
    if (ensuredState === state || ensuringState === state) return state.player.items || [];
    ensuringState = state;
    state.itemInstances = state.itemInstances || {};
    state.player.items = normalizeOwnershipList(state.player.items || []);
    state.player.loadouts = state.player.loadouts || {};

    let maxRef = 0;
    for (const ref in state.itemInstances) {
      const m = /^i(\d+)$/.exec(ref);
      if (m) maxRef = Math.max(maxRef, +m[1]);
    }
    state.itemNextId = Math.max(state.itemNextId || 1, maxRef + 1);

    const migrating = state.player.itemMigration !== 1;
    if (migrating) {
      const household = directHouseholdIds(state);
      for (let i = 0; i < household.length; i++) {
        const c = state.chars[household[i]];
        const carried = normalizeOwnershipList(c && c.items || []);
        for (let j = 0; j < carried.length; j++) {
          if (state.player.items.indexOf(carried[j]) < 0) state.player.items.push(carried[j]);
        }
        if (c && c.items) delete c.items;
      }
    }

    for (let i = 0; i < state.player.items.length; i++) {
      const ref = state.player.items[i];
      if (own(FBDATA.items, ref)) createLegacyOrdinary(state, ref, ref);
    }
    for (const cid in state.chars) {
      const c = state.chars[cid];
      c.items = normalizeOwnershipList(c.items || []);
      for (let i = 0; i < c.items.length; i++) {
        const ref = c.items[i];
        if (own(FBDATA.items, ref)) createLegacyOrdinary(state, ref, ref);
      }
      if (!c.items.length) delete c.items;
    }

    const oldLoadouts = state.player.loadouts;
    repairLoadouts(state, oldLoadouts);
    if (migrating) {
      state.player.itemMigration = 1;
      autoEquipLegacy(state);
    }

    ensuringState = null;
    ensuredState = state;
    return state.player.items;
  };

  FB.itemList = function (state) {
    FB.ensureItems(state);
    return state.player.items;
  };

  FB.resolveItem = function (state, ref) {
    FB.ensureItems(state);
    return rawResolved(state, ref);
  };

  FB.resolveItemReadOnly = function (state, ref) {
    return rawResolved(state, ref);
  };

  FB.itemFitsSlot = function (state, ref, slot) {
    return fitsSlot(FB.resolveItem(state, ref), slot);
  };

  FB.rollItemQuality = function () {
    const roll = FB.rng();
    return roll < 0.70 ? 'plain' : (roll < 0.95 ? 'well' : 'masterwork');
  };

  FB.createItemInstance = function (state, defId, opts) {
    FB.ensureItems(state);
    const info = definitionOf(defId);
    if (!info) return null;
    if (info.unique) return defId;
    opts = opts || {};
    const ref = nextItemRef(state);
    const inst = {
      defId:defId,
      quality:qualityOf(opts.quality || FB.rollItemQuality()),
      visualSeed:opts.visualSeed === undefined
        ? FB.ri(0, 2147483647) : opts.visualSeed >>> 0
    };
    if (opts.motif) inst.motif = String(opts.motif);
    recordItemOrigin(state, inst, opts);
    state.itemInstances[ref] = inst;
    return ref;
  };

  FB.itemOwner = function (state, ref) {
    FB.ensureItems(state);
    if (state.player.items.indexOf(ref) >= 0) return { kind:'armory' };
    for (const cid in state.chars) {
      const list = state.chars[cid].items || [];
      if (list.indexOf(ref) >= 0) return { kind:'character', id:cid };
    }
    const deliveries = state.player.giftDeliveries || [];
    for (let i = 0; i < deliveries.length; i++) {
      const delivery = deliveries[i];
      if (delivery && delivery.giftKind === 'item' &&
          delivery.itemRef === ref) {
        return { kind:'delivery', id:delivery.id };
      }
    }
    return null;
  };

  FB.itemInArmory = function (state, ref) {
    return FB.itemList(state).indexOf(ref) >= 0;
  };

  function removeOwnershipRaw(state, ref) {
    let at;
    while ((at = state.player.items.indexOf(ref)) >= 0) state.player.items.splice(at, 1);
    for (const cid in state.chars) {
      const list = state.chars[cid].items;
      if (!list) continue;
      while ((at = list.indexOf(ref)) >= 0) list.splice(at, 1);
      if (!list.length) delete state.chars[cid].items;
    }
  }

  /* The only ownership mutation door. target is 'armory', a character id,
     or null (sold/destroyed). Instance records deliberately remain behind so
     old Chronicle descriptors can still localize the exact generated name. */
  FB.transferItem = function (state, ref, target, opts) {
    FB.ensureItems(state);
    opts = opts || {};
    if (!rawResolved(state, ref)) return false;
    if (loanPledgesRef(state, ref) && target !== 'armory' && !opts.force) return false;
    if (target && target !== 'armory' && (!state.chars[target] || state.chars[target].dead)) {
      return false;
    }
    if (target !== 'armory') clearAssignmentRaw(state, ref);
    removeOwnershipRaw(state, ref);
    if (target === 'armory') {
      state.player.items.push(ref);
    } else if (target) {
      const c = state.chars[target];
      c.items = c.items || [];
      c.items.push(ref);
    }
    if (target !== 'armory') {
      FB.setProtected(state, 'equipmentItem', ref, false);
    }
    return true;
  };

  FB.destroyItem = function (state, ref, opts) {
    return FB.transferItem(state, ref, null, opts || {});
  };

  FB.reclaimCharacterItems = function (state, cid) {
    FB.ensureItems(state);
    const c = state.chars[cid];
    const list = c && c.items ? c.items.slice() : [];
    for (let i = 0; i < list.length; i++) FB.transferItem(state, list[i], 'armory', { force:true });
    return list;
  };

  FB.grantItem = function (state, defId, opts) {
    FB.ensureItems(state);
    const info = definitionOf(defId);
    if (!info) return null;
    let ref;
    if (info.unique) {
      ref = defId;
      if (FB.itemOwner(state, ref)) return null;
    } else {
      ref = FB.createItemInstance(state, defId, opts || {});
    }
    return FB.transferItem(state, ref, 'armory', { force:true }) ? ref : null;
  };

  FB.itemSnapshot = function (state, ref) {
    const item = FB.resolveItem(state, ref);
    if (!item) return null;
    const snap = {
      ref:item.ref,
      defId:item.defId,
      visualSeed:item.visualSeed
    };
    if (item.quality) snap.quality = item.quality;
    if (item.motif) snap.motif = item.motif;
    snapshotItemOrigin(item, snap);
    return snap;
  };

  FB.resolveItemSnapshot = function (snapshot) {
    if (!snapshot || !snapshot.defId) return null;
    const info = definitionOf(snapshot.defId);
    if (!info) return null;
    const quality = info.ordinary ? qualityOf(snapshot.quality) : null;
    const steps = quality === null ? 0 : QUALITY_STEP[quality];
    const fx = {};
    const base = info.def.fx || {}, step = info.def.qualityFx || {};
    for (const k in base) if (typeof base[k] === 'number') fx[k] = base[k];
    if (steps) {
      for (const k in step) {
        if (typeof step[k] === 'number') fx[k] = (fx[k] || 0) + step[k] * steps;
      }
    }
    const resolved = {
      ref:snapshot.ref || snapshot.defId,
      defId:snapshot.defId,
      def:info.def,
      slot:info.slot,
      grip:info.grip,
      unique:info.unique,
      ordinary:info.ordinary,
      eventOnly:info.eventOnly,
      ageMin:info.ageMin,
      art:info.art,
      quality:quality,
      visualSeed:snapshot.visualSeed === undefined
        ? FB.hashSeed('item|' + (snapshot.ref || snapshot.defId))
        : snapshot.visualSeed >>> 0,
      motif:snapshot.motif || null,
      fx:fx,
      value:Math.round((info.def.value || 0) *
        (quality === null ? 1 : QUALITY_VALUE[quality]))
    };
    resolvedItemOrigin(snapshot, resolved);
    return resolved;
  };

  FB.itemQualityName = function (quality) {
    if (quality === 'masterwork') return FB.T('Masterwork');
    if (quality === 'well') return FB.T('Well-made');
    return FB.T('Plain');
  };

  function localizedBaseName(state, viewer, item) {
    if (!item) return '';
    if (FB.dataText && state) {
      return FB.dataText(state, viewer || state.player.charId, 'item',
        item.defId, item.def, 'name', {});
    }
    const source = item.def.name;
    return typeof source === 'string' ? source : (source.default || item.defId);
  }

  FB.itemNameFromSnapshot = function (state, viewer, snapshot) {
    const item = FB.resolveItemSnapshot(snapshot);
    if (!item) return snapshot && snapshot.defId ? snapshot.defId : '';
    const base = localizedBaseName(state, viewer, item);
    if (!item.ordinary) return base;
    if (item.quality === 'masterwork') return FB.T('Masterwork {item}', { item:base });
    if (item.quality === 'well') return FB.T('Well-made {item}', { item:base });
    return FB.T('Plain {item}', { item:base });
  };

  FB.itemName = function (state, ref, viewer) {
    return FB.itemNameFromSnapshot(state, viewer, FB.itemSnapshot(state, ref));
  };

  /* An item definition's own localized name, with no quality word. */
  FB.itemBaseName = function (state, id, viewer) {
    const item = rawResolved(state, id);
    return item ? localizedBaseName(state, viewer, item) : '';
  };

  FB.itemNameReadOnly = function (state, ref, viewer) {
    const item = rawResolved(state, ref);
    if (!item) return '';
    const snapshot = {
      ref:item.ref,
      defId:item.defId,
      visualSeed:item.visualSeed
    };
    if (item.quality) snapshot.quality = item.quality;
    if (item.motif) snapshot.motif = item.motif;
    return FB.itemNameFromSnapshot(state, viewer, snapshot);
  };

  /* Durable semantic parameter: generated quality and visual identity are
     frozen into the descriptor while the localized base definition name is
     still looked up when the Chronicle is rendered. */
  FB.itemParam = function (state, ref, icon) {
    const value = { $item:FB.itemSnapshot(state, ref) };
    if (icon) value.icon = true;
    return value;
  };

  FB.itemAssignment = function (state, ref) {
    FB.ensureItems(state);
    return assignmentForRaw(state, ref);
  };

  FB.loadoutOf = function (state, cid) {
    FB.ensureItems(state);
    return state.player.loadouts[cid] || {};
  };

  FB.loadoutReadOnly = function (state, cid) {
    const loadouts = state && state.player && state.player.loadouts;
    return loadouts && loadouts[cid] || {};
  };

  FB.equippedItemRefs = function (state, cid) {
    const loadout = FB.loadoutOf(state, cid);
    const out = [], seen = {};
    for (let i = 0; i < SLOT_ORDER.length; i++) {
      const ref = loadout[SLOT_ORDER[i]];
      if (ref && !seen[ref]) {
        seen[ref] = 1;
        out.push(ref);
      }
    }
    return out;
  };

  FB.equippedItemRefsReadOnly = function (state, cid) {
    const loadout = FB.loadoutReadOnly(state, cid);
    const out = [], seen = {};
    for (let i = 0; i < SLOT_ORDER.length; i++) {
      const ref = loadout[SLOT_ORDER[i]];
      if (ref && !seen[ref]) {
        seen[ref] = 1;
        out.push(ref);
      }
    }
    return out;
  };

  FB.snapshotLoadout = function (state, cid) {
    const loadout = FB.loadoutOf(state, cid);
    const out = {};
    for (let i = 0; i < SLOT_ORDER.length; i++) {
      const slot = SLOT_ORDER[i];
      if (loadout[slot]) out[slot] = FB.itemSnapshot(state, loadout[slot]);
    }
    return out;
  };

  FB.equipmentBlockedReason = function (state) {
    if (!state || !state.player) return 'missing';
    if (state.player.travel) return 'travel';
    if (FB.ui && FB.ui.eventsBusy && FB.ui.eventsBusy()) return 'event';
    return null;
  };

  /* ---------- protagonist appearance and barbering ---------- */
  const BARBER_HAIR = [
    { id:'crop' }, { id:'sidePart' }, { id:'curly' }, { id:'longLoose' },
    { id:'braids' }, { id:'bun' }, { id:'bowl' }, { id:'sweptBack' },
    { id:'shoulderWaves' }, { id:'tiedBack' }, { id:'crownBraid' }
  ];
  const BARBER_BEARD_KINDS = [
    { id:'none' }, { id:'stubble' }, { id:'short' }, { id:'full' }, { id:'long' }
  ];
  const BARBER_BEARD_CUTS = [
    { id:'natural' }, { id:'square' }, { id:'spade' }, { id:'forked' },
    { id:'goatee' }, { id:'sideburn' }, { id:'moustache' },
    { id:'chinstrap' }, { id:'beardNatural' }, { id:'beardSquare' },
    { id:'beardSpade' }, { id:'beardForked' }, { id:'beardGoatee' },
    { id:'sideburns' }, { id:'moustachePencil' }, { id:'moustacheChevron' },
    { id:'moustacheHandlebar' }, { id:'moustacheWalrus' },
    { id:'moustacheHorseshoe' }
  ];
  const BARBER_BEARD_FAMILIES = [
    { id:'none' }, { id:'stubble' }, { id:'moustache' }, { id:'beard' },
    { id:'beardMoustache' }, { id:'goatee' }, { id:'sideburns' }
  ];
  const BARBER_BEARD_STYLES = [
    { id:'clean', family:'none', kind:'none', cut:'natural' },

    { id:'stubbleEven', family:'stubble', kind:'stubble', cut:'natural' },
    { id:'stubbleSquare', family:'stubble', kind:'stubble', cut:'square' },
    { id:'stubblePointed', family:'stubble', kind:'stubble', cut:'spade' },
    { id:'stubbleForked', family:'stubble', kind:'stubble', cut:'forked' },
    { id:'stubbleGoatee', family:'stubble', kind:'stubble', cut:'goatee' },
    { id:'stubbleChops', family:'stubble', kind:'stubble', cut:'sideburn' },

    { id:'moustacheNatural', family:'moustache', kind:'short', cut:'moustache' },
    { id:'moustachePencil', family:'moustache', kind:'short', cut:'moustachePencil' },
    { id:'moustacheChevron', family:'moustache', kind:'short', cut:'moustacheChevron' },
    { id:'moustacheHandlebar', family:'moustache', kind:'short', cut:'moustacheHandlebar' },
    { id:'moustacheWalrus', family:'moustache', kind:'short', cut:'moustacheWalrus' },
    { id:'moustacheHorseshoe', family:'moustache', kind:'short', cut:'moustacheHorseshoe' },

    { id:'beardShort', family:'beard', kind:'short', cut:'beardNatural' },
    { id:'beardFull', family:'beard', kind:'full', cut:'beardNatural' },
    { id:'beardLong', family:'beard', kind:'long', cut:'beardNatural' },
    { id:'beardSquare', family:'beard', kind:'full', cut:'beardSquare' },
    { id:'beardSpade', family:'beard', kind:'full', cut:'beardSpade' },
    { id:'beardForked', family:'beard', kind:'long', cut:'beardForked' },
    { id:'beardChinstrap', family:'beard', kind:'short', cut:'chinstrap' },

    { id:'comboShortNatural', family:'beardMoustache', kind:'short', cut:'natural' },
    { id:'comboFullNatural', family:'beardMoustache', kind:'full', cut:'natural' },
    { id:'comboLongNatural', family:'beardMoustache', kind:'long', cut:'natural' },
    { id:'comboShortSquare', family:'beardMoustache', kind:'short', cut:'square' },
    { id:'comboFullSquare', family:'beardMoustache', kind:'full', cut:'square' },
    { id:'comboLongSquare', family:'beardMoustache', kind:'long', cut:'square' },
    { id:'comboShortSpade', family:'beardMoustache', kind:'short', cut:'spade' },
    { id:'comboFullSpade', family:'beardMoustache', kind:'full', cut:'spade' },
    { id:'comboLongSpade', family:'beardMoustache', kind:'long', cut:'spade' },
    { id:'comboShortForked', family:'beardMoustache', kind:'short', cut:'forked' },
    { id:'comboFullForked', family:'beardMoustache', kind:'full', cut:'forked' },
    { id:'comboLongForked', family:'beardMoustache', kind:'long', cut:'forked' },

    { id:'goateeShort', family:'goatee', kind:'short', cut:'beardGoatee' },
    { id:'goateeFull', family:'goatee', kind:'full', cut:'beardGoatee' },
    { id:'goateeLong', family:'goatee', kind:'long', cut:'beardGoatee' },
    { id:'goateeShortMoustache', family:'goatee', kind:'short', cut:'goatee' },
    { id:'goateeFullMoustache', family:'goatee', kind:'full', cut:'goatee' },
    { id:'goateeLongMoustache', family:'goatee', kind:'long', cut:'goatee' },

    { id:'sideburnsChops', family:'sideburns', kind:'short', cut:'sideburns' },
    { id:'sideburnsImperial', family:'sideburns', kind:'short', cut:'sideburn' }
  ];
  const BARBER_PUBLIC_CUT = {
    full:'natural', square:'square', spade:'spade', forked:'forked',
    goatee:'goatee', chops:'sideburn', stache:'moustache',
    chinstrap:'chinstrap',bareFull:'beardNatural',bareSquare:'beardSquare',
    bareSpade:'beardSpade',bareForked:'beardForked',bareGoatee:'beardGoatee',
    bareChops:'sideburns',stachePencil:'moustachePencil',
    stacheChevron:'moustacheChevron',stacheHandlebar:'moustacheHandlebar',
    stacheWalrus:'moustacheWalrus',stacheHorseshoe:'moustacheHorseshoe'
  };

  function barberHas(list, id) {
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return true;
    return false;
  }

  /* Hair styles and beard cuts registered in FB.portraitShapes are barber
     choices after the built-in ones, in registration order. A registered
     beard cut is its own render cut and adds one beard style, shape:<cut>,
     in its barber family at its declared length. */
  function registeredShapes(table) {
    const shapes = FB.portraitShapes;
    if (!shapes) return [];
    return shapes.ids(table).map(function (id) { return shapes.get(table, id); })
      .filter(Boolean);
  }

  function registeredShape(table, id) {
    return FB.portraitShapes ? FB.portraitShapes.get(table, id) : null;
  }

  function barberHairChoices() {
    return BARBER_HAIR.concat(registeredShapes('hair').map(function (shape) {
      return { id:shape.id };
    }));
  }

  function barberBeardCutChoices() {
    return BARBER_BEARD_CUTS.concat(registeredShapes('beard').map(function (shape) {
      return { id:shape.id };
    }));
  }

  function barberBeardStyleList() {
    return BARBER_BEARD_STYLES.concat(registeredShapes('beard').map(function (shape) {
      return { id:'shape:' + shape.id, family:shape.family, kind:shape.kind, cut:shape.id };
    }));
  }

  function registeredLabel(table, id) {
    const label = FB.portraitShapes ? FB.portraitShapes.label(table, id) : '';
    return label || id;
  }

  function barberPublicCut(cut) {
    if (own(BARBER_PUBLIC_CUT, cut)) return BARBER_PUBLIC_CUT[cut];
    return registeredShape('beard', cut) ? cut : 'natural';
  }

  function barberAdultMan(state, c) {
    const year = state && state.date ? Number(state.date.year) || 0 : 0;
    const born = c && isFinite(c.born) ? Number(c.born) : year;
    return !!c && c.sex === 'm' && year - born >= 16;
  }

  function barberMoustacheCut(cut) {
    return typeof cut === 'string' && cut.indexOf('moustache') === 0;
  }

  function canonicalBeard(kind, cut) {
    if (!barberHas(BARBER_BEARD_KINDS, kind) ||
        !barberHas(barberBeardCutChoices(), cut)) return null;
    if (kind === 'none') cut = 'natural';
    else if (kind === 'stubble' && barberMoustacheCut(cut)) {
      kind = 'none'; cut = 'natural';
    }
    else if ((cut === 'sideburn' || cut === 'sideburns' ||
        cut === 'chinstrap' || barberMoustacheCut(cut)) &&
        (kind === 'full' || kind === 'long')) kind = 'short';
    return { beardKind:kind, beardCut:cut };
  }

  function barberStyleById(id) {
    const styles = barberBeardStyleList();
    for (let i = 0; i < styles.length; i++) {
      if (styles[i].id === id) return styles[i];
    }
    return null;
  }

  function barberStylesForFamily(family) {
    return barberBeardStyleList().filter(function (style) {
      return style.family === family;
    });
  }

  function barberBeardSelection(kind, cut) {
    const beard = canonicalBeard(kind, cut) ||
      { beardKind:'none', beardCut:'natural' };
    const styleList = barberBeardStyleList();
    for (let i = 0; i < styleList.length; i++) {
      const style = styleList[i];
      if (style.kind === beard.beardKind && style.cut === beard.beardCut) {
        return {
          beardFamily:style.family, beardStyle:style.id,
          beardKind:beard.beardKind, beardCut:beard.beardCut
        };
      }
    }
    let family = 'beardMoustache';
    if (beard.beardKind === 'none') family = 'none';
    else if (beard.beardKind === 'stubble') family = 'stubble';
    else if (registeredShape('beard', beard.beardCut)) {
      family = registeredShape('beard', beard.beardCut).family;
    }
    else if (barberMoustacheCut(beard.beardCut)) family = 'moustache';
    else if (beard.beardCut.indexOf('beard') === 0 ||
        beard.beardCut === 'chinstrap') family = 'beard';
    else if (beard.beardCut === 'goatee') family = 'goatee';
    else if (beard.beardCut === 'sideburn' ||
        beard.beardCut === 'sideburns') family = 'sideburns';
    const styles = barberStylesForFamily(family);
    return {
      beardFamily:family, beardStyle:styles[0].id,
      beardKind:beard.beardKind, beardCut:beard.beardCut
    };
  }

  function storedBeardAppearance(state, c) {
    if (!barberAdultMan(state, c) || !c.appearance) return null;
    return canonicalBeard(c.appearance.beardKind, c.appearance.beardCut);
  }

  function publicLook(c, state, appearance) {
    const opts = appearance === undefined ? {} : { appearance:appearance };
    const look = FB.characterLook(c, state.date.year, state, opts);
    const beard = canonicalBeard(look.beardKind,
      barberPublicCut(look.beardCut)) ||
      { beardKind:'none', beardCut:'natural' };
    return {
      hairStyle:look.hairStyle,
      beardKind:beard.beardKind,
      beardCut:beard.beardCut
    };
  }

  function barberHairLabel(id) {
    if (id === 'crop') return FB.T('Close crop');
    if (id === 'sidePart') return FB.T('Side part');
    if (id === 'curly') return FB.T('Curls');
    if (id === 'longLoose') return FB.T('Long and loose');
    if (id === 'braids') return FB.T('Braids');
    if (id === 'bun') return FB.T('Bun');
    if (id === 'bowl') return FB.T('Bowl cut');
    if (id === 'sweptBack') return FB.T('Swept back');
    if (id === 'shoulderWaves') return FB.T('Shoulder waves');
    if (id === 'tiedBack') return FB.T('Tied back');
    if (id === 'crownBraid') return FB.T('Crown braid');
    return registeredLabel('hair', id);
  }

  function barberBeardKindLabel(id) {
    if (id === 'none') return FB.T('Clean-shaven');
    if (id === 'stubble') return FB.T('Stubble');
    if (id === 'short') return FB.T('Short');
    if (id === 'full') return FB.T('Full');
    if (id === 'long') return FB.T('Long');
    return id;
  }

  function barberBeardCutLabel(id) {
    if (id === 'natural') return FB.T('Natural');
    if (id === 'square') return FB.T('Square');
    if (id === 'spade') return FB.T('Spade');
    if (id === 'forked') return FB.T('Forked');
    if (id === 'goatee') return FB.T('Goatee');
    if (id === 'sideburn') return FB.T('Sideburns');
    if (id === 'moustache') return FB.T('Moustache');
    if (id === 'chinstrap') return FB.T('Chinstrap');
    if (id === 'beardNatural') return FB.T('Natural beard');
    if (id === 'beardSquare') return FB.T('Square beard');
    if (id === 'beardSpade') return FB.T('Spade beard');
    if (id === 'beardForked') return FB.T('Forked beard');
    if (id === 'beardGoatee') return FB.T('Plain goatee');
    if (id === 'sideburns') return FB.T('Mutton chops');
    if (id === 'moustachePencil') return FB.T('Pencil moustache');
    if (id === 'moustacheChevron') return FB.T('Chevron moustache');
    if (id === 'moustacheHandlebar') return FB.T('Handlebar moustache');
    if (id === 'moustacheWalrus') return FB.T('Walrus moustache');
    if (id === 'moustacheHorseshoe') return FB.T('Horseshoe moustache');
    return registeredLabel('beard', id);
  }

  function barberBeardFamilyLabel(id) {
    if (id === 'none') return FB.T('Clean-shaven');
    if (id === 'stubble') return FB.T('Stubble');
    if (id === 'moustache') return FB.T('Moustache');
    if (id === 'beard') return FB.T('Beard');
    if (id === 'beardMoustache') return FB.T('Beard + moustache');
    if (id === 'goatee') return FB.T('Goatee');
    if (id === 'sideburns') return FB.T('Sideburns');
    return id;
  }

  function barberBeardStyleLabel(id) {
    if (id === 'clean') return FB.T('Clean-shaven');
    if (id === 'stubbleEven') return FB.T('Even');
    if (id === 'stubbleSquare') return FB.T('Square');
    if (id === 'stubblePointed') return FB.T('Pointed');
    if (id === 'stubbleForked') return FB.T('Forked');
    if (id === 'stubbleGoatee') return FB.T('Goatee');
    if (id === 'stubbleChops') return FB.T('Mutton chops');
    if (id === 'moustacheNatural') return FB.T('Natural');
    if (id === 'moustachePencil') return FB.T('Pencil');
    if (id === 'moustacheChevron') return FB.T('Chevron');
    if (id === 'moustacheHandlebar') return FB.T('Handlebar');
    if (id === 'moustacheWalrus') return FB.T('Walrus');
    if (id === 'moustacheHorseshoe') return FB.T('Horseshoe');
    if (id === 'beardShort') return FB.T('Short');
    if (id === 'beardFull') return FB.T('Full');
    if (id === 'beardLong') return FB.T('Long');
    if (id === 'beardSquare') return FB.T('Square');
    if (id === 'beardSpade') return FB.T('Spade');
    if (id === 'beardForked') return FB.T('Forked');
    if (id === 'beardChinstrap') return FB.T('Chinstrap');
    if (id === 'comboShortNatural') return FB.T('Short natural');
    if (id === 'comboFullNatural') return FB.T('Full natural');
    if (id === 'comboLongNatural') return FB.T('Long natural');
    if (id === 'comboShortSquare') return FB.T('Short square');
    if (id === 'comboFullSquare') return FB.T('Full square');
    if (id === 'comboLongSquare') return FB.T('Long square');
    if (id === 'comboShortSpade') return FB.T('Short spade');
    if (id === 'comboFullSpade') return FB.T('Full spade');
    if (id === 'comboLongSpade') return FB.T('Long spade');
    if (id === 'comboShortForked') return FB.T('Short forked');
    if (id === 'comboFullForked') return FB.T('Full forked');
    if (id === 'comboLongForked') return FB.T('Long forked');
    if (id === 'goateeShort') return FB.T('Short');
    if (id === 'goateeFull') return FB.T('Full');
    if (id === 'goateeLong') return FB.T('Long');
    if (id === 'goateeShortMoustache') return FB.T('Short + moustache');
    if (id === 'goateeFullMoustache') return FB.T('Full + moustache');
    if (id === 'goateeLongMoustache') return FB.T('Long + moustache');
    if (id === 'sideburnsChops') return FB.T('Mutton chops');
    if (id === 'sideburnsImperial') return FB.T('Mutton chops + moustache');
    if (typeof id === 'string' && id.indexOf('shape:') === 0) {
      return registeredLabel('beard', id.slice(6));
    }
    return id;
  }

  function barberChoiceList(entries, labelOf) {
    return entries.map(function (entry) {
      return { id:entry.id, label:labelOf(entry.id) };
    });
  }

  function barberBeardStyleChoices() {
    return barberBeardStyleList().map(function (style) {
      return {
        id:style.id,
        family:style.family,
        label:barberBeardStyleLabel(style.id)
      };
    });
  }

  FB.barberCost = function (state) {
    const defaults = [1, 2, 4, 8, 12, 18, 28, 40];
    const costs = FBDATA.balance.barberCostByTier || defaults;
    const tier = state && state.player
      ? Math.max(0, Math.min(7, Math.round(Number(state.player.tier) || 0))) : 0;
    const value = Number(costs[tier]);
    return isFinite(value) && value >= 0 ? value : defaults[tier];
  };

  FB.barberOptions = function (state, cid) {
    if (!state || !state.player || cid !== state.player.charId) {
      return { ok:false, code:'not_protagonist' };
    }
    const c = state.chars && state.chars[cid];
    if (!c || c.dead) return { ok:false, code:'dead' };
    const facialHair = barberAdultMan(state, c);
    const effective = publicLook(c, state);
    const choiceHair = barberHas(barberHairChoices(), effective.hairStyle)
      ? effective.hairStyle : 'crop';
    const choiceBeard = facialHair
      ? barberBeardSelection(effective.beardKind, effective.beardCut) : null;
    const options = {
      ok:true,
      cid:cid,
      cost:FB.barberCost(state),
      gold:Number(state.player.gold) || 0,
      facialHair:facialHair,
      beardOverridden:!!storedBeardAppearance(state, c),
      hair:barberChoiceList(barberHairChoices(), barberHairLabel),
      beardKinds:facialHair
        ? barberChoiceList(BARBER_BEARD_KINDS, barberBeardKindLabel) : [],
      beardCuts:facialHair
        ? barberChoiceList(barberBeardCutChoices(), barberBeardCutLabel) : [],
      beardFamilies:facialHair
        ? barberChoiceList(BARBER_BEARD_FAMILIES, barberBeardFamilyLabel) : [],
      beardStyles:facialHair ? barberBeardStyleChoices() : [],
      current:{
        hairStyle:choiceHair,
        beardKind:choiceBeard ? choiceBeard.beardKind : null,
        beardCut:choiceBeard ? choiceBeard.beardCut : null,
        beardFamily:choiceBeard ? choiceBeard.beardFamily : null,
        beardStyle:choiceBeard ? choiceBeard.beardStyle : null
      }
    };
    barberPeriodOrder(state, c, options);
    return options;
  };

  function barberResultBase(state, cid) {
    return {
      ok:false,
      cid:cid,
      cost:FB.barberCost(state),
      gold:state && state.player ? Number(state.player.gold) || 0 : 0
    };
  }

  FB.barberStatus = function (state, cid, selection) {
    const result = barberResultBase(state, cid);
    if (!state || !state.player || !state.chars) {
      result.code = 'missing';
      return result;
    }
    if (cid !== state.player.charId) {
      result.code = 'not_protagonist';
      return result;
    }
    const c = state.chars[cid];
    if (!c || c.dead) {
      result.code = 'dead';
      return result;
    }
    if (!selection || typeof selection !== 'object' ||
        !barberHas(barberHairChoices(), selection.hairStyle)) {
      result.code = 'invalid_selection';
      return result;
    }
    const adultMan = barberAdultMan(state, c);
    const hasKind = own(selection, 'beardKind');
    const hasCut = own(selection, 'beardCut');
    const hasFamily = own(selection, 'beardFamily');
    const hasStyle = own(selection, 'beardStyle');
    if (!adultMan && (hasKind || hasCut || hasFamily || hasStyle)) {
      result.code = 'invalid_selection';
      return result;
    }
    if (adultMan && (hasKind !== hasCut || hasFamily !== hasStyle ||
        ((hasKind || hasCut) && (hasFamily || hasStyle)))) {
      result.code = 'invalid_selection';
      return result;
    }
    let beard = null;
    let explicitBeard = false;
    if (adultMan && hasFamily) {
      const style = barberStyleById(selection.beardStyle);
      if (!style || style.family !== selection.beardFamily) {
        result.code = 'invalid_selection';
        return result;
      }
      beard = canonicalBeard(style.kind, style.cut);
      explicitBeard = true;
    } else if (adultMan && hasKind) {
      beard = canonicalBeard(selection.beardKind, selection.beardCut);
      explicitBeard = true;
    } else if (adultMan) {
      beard = storedBeardAppearance(state, c);
    }
    if (explicitBeard && !beard) {
      result.code = 'invalid_selection';
      return result;
    }
    const appearance = { hairStyle:selection.hairStyle };
    if (beard) {
      appearance.beardKind = beard.beardKind;
      appearance.beardCut = beard.beardCut;
    }
    const current = publicLook(c, state);
    const proposed = publicLook(c, state, appearance);
    const proposedBeard = adultMan
      ? barberBeardSelection(proposed.beardKind, proposed.beardCut) : null;
    result.selection = {
      hairStyle:proposed.hairStyle,
      beardKind:proposedBeard ? proposedBeard.beardKind : null,
      beardCut:proposedBeard ? proposedBeard.beardCut : null,
      beardFamily:proposedBeard ? proposedBeard.beardFamily : null,
      beardStyle:proposedBeard ? proposedBeard.beardStyle : null
    };
    result.appearance = appearance;
    result.explicitBeard = explicitBeard;
    const blocked = FB.equipmentBlockedReason(state);
    if (blocked) {
      result.code = blocked;
      return result;
    }
    if (result.gold < result.cost) {
      result.code = 'insufficient_funds';
      return result;
    }
    const changed = current.hairStyle !== proposed.hairStyle ||
      (adultMan && (current.beardKind !== proposed.beardKind ||
        current.beardCut !== proposed.beardCut));
    if (!changed) {
      result.code = 'unchanged';
      return result;
    }
    result.ok = true;
    result.code = 'ready';
    return result;
  };

  FB.visitBarber = function (state, cid, selection) {
    const status = FB.barberStatus(state, cid, selection);
    if (!status.ok) return status;
    /* Quote and gates above are recomputed on every call. This mutation does
       not advance the calendar and does not draw from the saved RNG. */
    state.player.gold -= status.cost;
    state.chars[cid].appearance = {
      hairStyle:status.appearance.hairStyle
    };
    if (status.appearance.beardKind) {
      state.chars[cid].appearance.beardKind = status.appearance.beardKind;
      state.chars[cid].appearance.beardCut = status.appearance.beardCut;
    }
    status.ok = true;
    status.code = 'applied';
    status.gold = state.player.gold;
    status.appearance = {
      hairStyle:state.chars[cid].appearance.hairStyle
    };
    if (state.chars[cid].appearance.beardKind) {
      status.appearance.beardKind = state.chars[cid].appearance.beardKind;
      status.appearance.beardCut = state.chars[cid].appearance.beardCut;
    }
    return status;
  };

  FB.canEquipItem = function (state, cid, slot, ref) {
    FB.ensureItems(state);
    return basicEquipCheck(state, cid, slot, ref, false);
  };

  FB.equipPreview = function (state, cid, slot, ref) {
    const check = FB.canEquipItem(state, cid, slot, ref);
    if (!check.ok) return check;
    const item = check.item;
    const targetSlots = item.grip === 2 ? HAND_SLOTS.slice() : [slot];
    const removed = [], seen = {};
    function addRemoval(otherRef, moved) {
      if (!otherRef || seen[otherRef]) return;
      seen[otherRef] = 1;
      const where = assignmentForRaw(state, otherRef);
      if (!where) return;
      removed.push({
        ref:otherRef,
        cid:where.cid,
        slots:where.slots.slice(),
        moved:!!moved
      });
    }
    addRemoval(ref, true);
    const target = state.player.loadouts[cid] || {};
    for (let i = 0; i < targetSlots.length; i++) {
      const occupied = target[targetSlots[i]];
      if (occupied && occupied !== ref) addRemoval(occupied, false);
    }
    return {
      ok:true,
      item:item,
      cid:cid,
      slot:slot,
      targetSlots:targetSlots,
      removed:removed
    };
  };

  FB.equipItem = function (state, cid, slot, ref) {
    const preview = FB.equipPreview(state, cid, slot, ref);
    if (!preview.ok) return preview;
    clearAssignmentRaw(state, ref);
    for (let i = 0; i < preview.removed.length; i++) {
      if (preview.removed[i].ref !== ref) clearAssignmentRaw(state, preview.removed[i].ref);
    }
    const loadout = state.player.loadouts[cid] =
      state.player.loadouts[cid] || {};
    if (preview.item.grip === 2) {
      loadout.leftHand = ref;
      loadout.rightHand = ref;
    } else {
      loadout[slot] = ref;
    }
    return preview;
  };

  FB.unequipItem = function (state, cid, slot) {
    FB.ensureItems(state);
    if (FB.equipmentBlockedReason(state)) return null;
    const loadout = state.player.loadouts[cid];
    const ref = loadout && loadout[slot];
    if (!ref) return null;
    clearAssignmentRaw(state, ref, cid);
    return ref;
  };

  FB.clearLoadout = function (state, cid) {
    FB.ensureItems(state);
    const old = FB.equippedItemRefs(state, cid);
    delete state.player.loadouts[cid];
    return old;
  };

  /* Household membership can change wholesale at succession. Keep only the
     new head, their spouses, retainers, resident unmarried descendants, and
     manageable kin assigned; every removed reference already remains in the
     shared armory. A manageable sibling's own wedding path clears their
     loadout explicitly, so keeping them here only preserves gear while they
     remain manageable. */
  FB.reconcileHouseholdLoadouts = function (state) {
    FB.ensureItems(state);
    const household = directHouseholdIds(state);
    const cleared = [];
    for (let i = 0; i < household.length; i++) {
      FB.reclaimCharacterItems(state, household[i]);
    }
    for (const cid in state.player.loadouts) {
      if (household.indexOf(cid) >= 0) continue;
      if (FB.manageableKinKind && FB.manageableKinKind(state, cid)) continue;
      const refs = FB.equippedItemRefs(state, cid);
      for (let i = 0; i < refs.length; i++) {
        if (cleared.indexOf(refs[i]) < 0) cleared.push(refs[i]);
      }
      delete state.player.loadouts[cid];
    }
    return cleared;
  };

  function itemPowerScore(item, headEffects) {
    const fx = item.fx || {};
    let score = 0;
    for (let i = 0; i < FB.SKILLS.length; i++) score += fx[FB.SKILLS[i]] || 0;
    score += (fx.health || 0) * 100;
    if (headEffects) {
      score += (fx.battle || 0) * 100;
      score += fx.gold || 0;
      score += fx.prestige || 0;
      score += fx.piety || 0;
    }
    return score;
  }

  function compareEquipmentCandidates(a, b) {
    if (a.score !== b.score) return b.score - a.score;
    if (a.value !== b.value) return b.value - a.value;
    return a.ref < b.ref ? -1 : (a.ref > b.ref ? 1 : 0);
  }

  function equipmentCombination(items) {
    const refs = items.map(function (item) { return item.ref; }).sort();
    let score = 0, value = 0;
    for (let i = 0; i < items.length; i++) {
      score += items[i].score;
      value += items[i].value;
    }
    return { items:items, score:score, value:value, key:refs.join('|') };
  }

  function compareEquipmentCombinations(a, b) {
    if (a.score !== b.score) return b.score - a.score;
    if (a.value !== b.value) return b.value - a.value;
    return a.key < b.key ? -1 : (a.key > b.key ? 1 : 0);
  }

  function slotsHolding(loadout, ref) {
    const out = [];
    for (let i = 0; i < SLOT_ORDER.length; i++) {
      if (loadout && loadout[SLOT_ORDER[i]] === ref) out.push(SLOT_ORDER[i]);
    }
    return out;
  }

  function sameSlots(a, b) {
    if (a.length !== b.length) return false;
    const left = a.slice().sort();
    const right = b.slice().sort();
    for (let i = 0; i < left.length; i++) {
      if (left[i] !== right[i]) return false;
    }
    return true;
  }

  function equipmentPlanKey(state, cid, next, proposed) {
    const parts = [cid];
    const current = state.player.loadouts[cid] || {};
    for (let i = 0; i < SLOT_ORDER.length; i++) {
      const slot = SLOT_ORDER[i];
      parts.push('old:' + slot + '=' + (current[slot] || ''));
      parts.push('new:' + slot + '=' + (next[slot] || ''));
    }
    const refs = proposed.map(function (entry) { return entry.ref; }).sort();
    for (let i = 0; i < refs.length; i++) {
      const at = assignmentForRaw(state, refs[i]);
      parts.push('at:' + refs[i] + '=' + (at
        ? at.cid + ':' + at.slots.slice().sort().join(',')
        : 'armory'));
    }
    parts.push('protected:' +
      FB.protectionIds(state, 'equipmentItem').slice().sort().join(','));
    return parts.join('|');
  }

  /* The shared optimizer returns a complete, non-mutating proposal. Mechanical
     power wins before value; the two hand slots are optimized as one choice
     so a strong two-handed object is compared with the best valid pair. */
  function equipBestPlan(state, cid, ignoreBlock) {
    FB.ensureItems(state);
    const c = state.chars[cid];
    if (!c || c.dead || directHouseholdIds(state).indexOf(cid) < 0) {
      return { ok:false, code:'household', cid:cid };
    }
    if (!ignoreBlock) {
      const blocked = FB.equipmentBlockedReason(state);
      if (blocked) return { ok:false, code:blocked, cid:cid };
    }
    const fixedSlots = SLOT_ORDER.filter(function (slot) {
      return HAND_SLOTS.indexOf(slot) < 0;
    });
    const candidates = {};
    const hands = [];
    for (let i = 0; i < fixedSlots.length; i++) candidates[fixedSlots[i]] = [];
    const currentLoadout = state.player.loadouts[cid] || {};
    const next = {};
    let protectedHands = false;
    for (let i = 0; i < SLOT_ORDER.length; i++) {
      const slot = SLOT_ORDER[i], currentRef = currentLoadout[slot];
      if (!currentRef || !FB.isProtected(state, 'equipmentItem', currentRef)) {
        continue;
      }
      next[slot] = currentRef;
      if (slot === 'leftHand' || slot === 'rightHand') protectedHands = true;
    }
    /* Hand combinations interact through grip. If either currently held
       object is protected, preserve the whole hand arrangement rather than
       moving its unprotected companion as a side effect. */
    if (protectedHands) {
      if (currentLoadout.leftHand) next.leftHand = currentLoadout.leftHand;
      if (currentLoadout.rightHand) next.rightHand = currentLoadout.rightHand;
    }
    const refs = state.player.items.slice();
    for (let i = 0; i < refs.length; i++) {
      const item = rawResolved(state, refs[i]);
      if (!item) continue;
      if (FB.isProtected(state, 'equipmentItem', refs[i])) continue;
      const checkSlot = item.slot === 'hand' ? 'rightHand' : item.slot;
      if (!basicEquipCheck(state, cid, checkSlot, refs[i], true).ok) continue;
      const candidate = {
        ref:refs[i],
        item:item,
        score:itemPowerScore(item, cid === state.player.charId),
        value:item.value || 0
      };
      if (item.slot === 'hand') hands.push(candidate);
      else if (candidates[item.slot]) candidates[item.slot].push(candidate);
    }

    for (let i = 0; i < fixedSlots.length; i++) {
      const slot = fixedSlots[i];
      if (next[slot]) continue;
      candidates[slot].sort(compareEquipmentCandidates);
      if (candidates[slot].length &&
        (candidates[slot][0].score > 0 ||
          (candidates[slot][0].score === 0 && candidates[slot][0].value > 0))) {
        next[slot] = candidates[slot][0].ref;
      }
    }

    if (!protectedHands) {
      const combinations = [equipmentCombination([])];
      for (let i = 0; i < hands.length; i++) {
        combinations.push(equipmentCombination([hands[i]]));
        if (hands[i].item.grip === 2) continue;
        for (let j = i + 1; j < hands.length; j++) {
          if (hands[j].item.grip !== 2) {
            combinations.push(equipmentCombination([hands[i], hands[j]]));
          }
        }
      }
      combinations.sort(compareEquipmentCombinations);
      const handChoice = combinations[0].items.slice().sort(compareEquipmentCandidates);
      if (handChoice.length === 1 && handChoice[0].item.grip === 2) {
        next.leftHand = handChoice[0].ref;
        next.rightHand = handChoice[0].ref;
      } else {
        if (handChoice[0]) {
          next.rightHand = handChoice[0].ref;
        }
        if (handChoice[1]) {
          next.leftHand = handChoice[1].ref;
        }
      }
    }

    const proposed = [];
    const proposedRefs = {};
    for (let i = 0; i < SLOT_ORDER.length; i++) {
      const ref = next[SLOT_ORDER[i]];
      if (!ref || proposedRefs[ref]) continue;
      proposedRefs[ref] = 1;
      const at = assignmentForRaw(state, ref);
      proposed.push({
        ref:ref,
        slots:slotsHolding(next, ref),
        fromCid:at ? at.cid : null,
        fromSlots:at ? at.slots.slice() : []
      });
    }

    const movements = [];
    for (let i = 0; i < proposed.length; i++) {
      const entry = proposed[i];
      if (entry.fromCid === cid && sameSlots(entry.fromSlots, entry.slots)) continue;
      movements.push({
        ref:entry.ref,
        fromCid:entry.fromCid,
        fromSlots:entry.fromSlots.slice(),
        toCid:cid,
        toSlots:entry.slots.slice()
      });
    }
    const currentRefs = FB.equippedItemRefs(state, cid);
    for (let i = 0; i < currentRefs.length; i++) {
      const ref = currentRefs[i];
      if (proposedRefs[ref]) continue;
      movements.push({
        ref:ref,
        fromCid:cid,
        fromSlots:slotsHolding(state.player.loadouts[cid], ref),
        toCid:null,
        toSlots:[]
      });
    }

    return {
      ok:true,
      cid:cid,
      refs:proposed.map(function (entry) { return entry.ref; }),
      loadout:next,
      proposed:proposed,
      movements:movements,
      changed:movements.length > 0,
      key:equipmentPlanKey(state, cid, next, proposed)
    };
  }

  function applyEquipBestPlan(state, plan) {
    delete state.player.loadouts[plan.cid];
    for (let i = 0; i < plan.refs.length; i++) clearAssignmentRaw(state, plan.refs[i]);
    if (plan.refs.length) {
      const next = {};
      for (let i = 0; i < SLOT_ORDER.length; i++) {
        const slot = SLOT_ORDER[i];
        if (plan.loadout[slot]) next[slot] = plan.loadout[slot];
      }
      state.player.loadouts[plan.cid] = next;
    }
    return plan.refs.slice();
  }

  FB.equipBestPreview = function (state, cid) {
    return equipBestPlan(state, cid, false);
  };

  FB.applyEquipBest = function (state, reviewedPlan) {
    if (!reviewedPlan || !reviewedPlan.cid) {
      return { ok:false, code:'missing' };
    }
    const current = equipBestPlan(state, reviewedPlan.cid, false);
    if (!current.ok) return current;
    if (current.key !== reviewedPlan.key) {
      return { ok:false, code:'stale', preview:current };
    }
    const refs = applyEquipBestPlan(state, current);
    return {
      ok:true,
      changed:current.changed,
      refs:refs,
      preview:current
    };
  };

  /* Succession gives the new protagonist first choice of the shared armory.
     It applies the same deterministic plan without a player confirmation and
     ignores the temporary UI equipment block at that transition boundary. */
  FB.autoEquipBest = function (state, cid) {
    const plan = equipBestPlan(state, cid, true);
    if (!plan.ok) return [];
    return applyEquipBestPlan(state, plan);
  };

  FB.pledgeItem = function (state, ref) {
    FB.ensureItems(state);
    if (state.player.items.indexOf(ref) < 0 || loanPledgesRef(state, ref) ||
      assignmentForRaw(state, ref)) return false;
    return true;
  };

  FB.itemBonus = function (state, key, cid) {
    FB.ensureItems(state);
    cid = cid || state.player.charId;
    if (['battle', 'gold', 'prestige', 'piety'].indexOf(key) >= 0 &&
      cid !== state.player.charId) return 0;
    let total = 0;
    const refs = FB.equippedItemRefs(state, cid);
    for (let i = 0; i < refs.length; i++) {
      const item = rawResolved(state, refs[i]);
      if (item && item.fx[key]) total += item.fx[key];
    }
    return total;
  };

  FB.itemBonusReadOnly = function (state, key, cid) {
    if (!state || !state.player) return 0;
    cid = cid || state.player.charId;
    if (['battle', 'gold', 'prestige', 'piety'].indexOf(key) >= 0 &&
        cid !== state.player.charId) return 0;
    let total = 0;
    const refs = FB.equippedItemRefsReadOnly(state, cid);
    for (let i = 0; i < refs.length; i++) {
      const item = rawResolved(state, refs[i]);
      if (item && item.fx[key]) total += item.fx[key];
    }
    return total;
  };

  FB.loadoutVisualKey = function (state, cid) {
    const loadout = FB.loadoutOf(state, cid);
    const parts = [];
    for (let i = 0; i < SLOT_ORDER.length; i++) {
      const slot = SLOT_ORDER[i];
      if (loadout[slot]) {
        const item = rawResolved(state, loadout[slot]);
        parts.push(slot + ':' + loadout[slot] + ':' + (item ? item.visualSeed : 0));
      }
    }
    return parts.join('|');
  };

  FB.giftOpinion = function (value) {
    const item = value && value.def ? value : null;
    const def = item ? item.def : value;
    const values = FBDATA.balance.socialItemGiftOpinion || [4, 8, 12];
    let tier = 0;
    if (item && item.ordinary) {
      tier = { plain:0, well:1, masterwork:2 }[item.quality] || 0;
    } else {
      tier = { common:0, fine:1, famed:2, legendary:2 }[def && def.rarity] || 0;
    }
    return values[tier] === undefined ? [4, 8, 12][tier] : values[tier];
  };

  FB.sellItem = function (state, ref) {
    const item = FB.resolveItem(state, ref);
    if (!item || state.player.items.indexOf(ref) < 0 || loanPledgesRef(state, ref) ||
      assignmentForRaw(state, ref)) return false;
    const gold = Math.round(item.value * (FBDATA.balance.itemSellRatio || 0.5));
    if (!FB.destroyItem(state, ref, { force:true })) return false;
    state.player.gold += gold;
    FB.news(state, FB.msg('news.item.sold',
      '💰 Sold: {item} for {money:gold}.',
      { item:FB.itemParam(state, ref, true), gold:gold }));
    artifactDeparted(state, ref);
    return true;
  };

  FB.itemGiftStatus = function (state, ref, kind, id) {
    const item = rawResolved(state, ref);
    const ruler = kind === 'ruler' && state.realms && state.realms[id];
    const character = kind === 'character' && state.chars && state.chars[id];
    const accessTarget = {
      kind:kind === 'ruler' ? 'realm' : 'character', id:id
    };
    const access = FB.rankAccessStatus(state, accessTarget);
    const days = kind === 'ruler' && FB.rulerGiftDaysRemainingSnapshot
      ? FB.rulerGiftDaysRemainingSnapshot(state, id)
      : (kind === 'character' && FB.socialGiftDaysRemainingSnapshot
        ? FB.socialGiftDaysRemainingSnapshot(state, id) : 0);
    const delivery = FB.giftDeliveryPreview
      ? FB.giftDeliveryPreview(state, kind, id, { readOnly:true }) : null;
    const status = {
      ready:false,
      ref:ref,
      recipientKind:kind,
      recipientId:id,
      standing:item
        ? FB.rankAccessStandingEffect(state, accessTarget,
          FB.giftOpinion(item)) : 0,
      cooldownDays:FB.socialGiftCooldownDays
        ? FB.socialGiftCooldownDays() : 90,
      daysRemaining:days,
      delivery:delivery,
      access:access,
      reason:''
    };
    if (!item || !Array.isArray(state.player.items) ||
        state.player.items.indexOf(ref) < 0) {
      status.reason = FB.T('That object is not in the family armory.');
    } else if (kind === 'ruler' &&
        (!ruler || !ruler.alive || !ruler.ruler || id === 'player')) {
      status.reason = FB.T('That ruler cannot receive a gift.');
    } else if (kind === 'character' &&
        (!character || character.dead || id === state.player.charId)) {
      status.reason = FB.T('That person cannot receive a gift.');
    } else if (loanPledgesRef(state, ref)) {
      status.reason = FB.T(
        'Pledged to a lender; clear the loan before gifting it.');
    } else if (assignmentForRaw(state, ref)) {
      status.reason = FB.T(
        'Return this object to the armory before gifting it.');
    } else if (kind === 'character' &&
        FB.isHouseholdCharacter(state, id)) {
      status.reason = FB.T(
        'Household equipment remains in the shared family armory.');
    } else if (!access.ready) {
      status.reason = access.reason;
    } else if (delivery && delivery.pending) {
      status.reason = FB.T(
        'A gift courier is already traveling for this recipient.');
    } else if (days) {
      status.reason = FB.T(
        'Cash and item gifts share this recipient’s cooldown. Ready in {days} days.', {
          days:days
        });
    } else if (delivery && delivery.foreign && !delivery.eligible) {
      status.reason = delivery.reason;
    } else {
      status.ready = true;
    }
    return status;
  };

  FB.giveItem = function (state, ref, cid) {
    FB.ensureItems(state);
    const c = state.chars[cid];
    const rulerId = c && FB.realmIdForRulerCharacter &&
      FB.realmIdForRulerCharacter(state, c);
    if (rulerId) return FB.giveRulerItemGift(state, ref, rulerId);
    const status = FB.itemGiftStatus(state, ref, 'character', cid);
    if (!status.ready) return false;
    const boost = status.standing;
    const delivery = FB.giftDeliveryPreview &&
      FB.giftDeliveryPreview(state, 'character', cid);
    if (delivery && delivery.foreign) {
      const dispatched = FB.dispatchGiftDelivery(state, {
        recipientKind:'character',
        recipientId:cid,
        giftKind:'item',
        itemRef:ref,
        effect:boost
      });
      if (dispatched) artifactDeparted(state, ref);
      return dispatched;
    }
    if (!FB.transferItem(state, ref, cid)) return false;
    artifactDeparted(state, ref);
    const standing = FB.adjustStanding(state,
      { kind:'character', id:c.id }, boost, 'gift:item');
    if (FB.noteSocialGift) FB.noteSocialGift(state, cid);
    FB.news(state, FB.msg('news.item.given',
      '🎁 You give {item} to {name}. (Standing {regard})', {
        item:FB.itemParam(state, ref, true),
        name:c.name,
        regard:Math.round(standing)
      }));
    return true;
  };

  FB.giveRulerItemGift = function (state, ref, rid) {
    FB.ensureItems(state);
    const status = FB.itemGiftStatus(state, ref, 'ruler', rid);
    if (!status.ready) return false;
    const r = state.realms[rid];
    const boost = status.standing;
    const delivery = FB.giftDeliveryPreview &&
      FB.giftDeliveryPreview(state, 'ruler', rid);
    if (delivery && delivery.foreign) {
      const dispatched = FB.dispatchGiftDelivery(state, {
        recipientKind:'ruler',
        recipientId:rid,
        giftKind:'item',
        itemRef:ref,
        effect:boost
      });
      if (dispatched) artifactDeparted(state, ref);
      return dispatched;
    }
    const itemParam = FB.itemParam(state, ref, true);
    if (!FB.destroyItem(state, ref, { force:true })) return false;
    artifactDeparted(state, ref);
    const standing = FB.adjustStanding(state, { kind:'realm', id:rid },
      boost, 'gift:item');
    if (FB.noteRulerGift) FB.noteRulerGift(state, rid);
    if (FB.rulerGiftUsesFavor(state, rid)) {
      FB.news(state, FB.msg('news.realm.item_gift_favor',
        '🎁 You give {item} to {ruler} of {realm}. (Standing {favor})', {
          item:itemParam,
          ruler:r.ruler.name,
          realm:FB.realmNameParam(state, r),
          favor:Math.round(standing)
        }));
    } else {
      FB.news(state, FB.msg('news.realm.item_gift_opinion',
        '🎁 You give {item} to {ruler} of {realm}. (Standing {opinion})', {
          item:itemParam,
          ruler:r.ruler.name,
          realm:FB.realmNameParam(state, r),
          opinion:Math.round(standing)
        }));
    }
    return true;
  };

  /* Production gates apply to fresh stock and random finds, never ownership. */
  function itemCounty(state, pid) {
    if (pid) return pid;
    const location = FB.travelLocation && FB.travelLocation(state);
    return (location && location.id) || state.player.provinceId;
  }

  /* The living realm that holds a county, or null. */
  function countyRealm(state, pid) {
    const rid = FB.settlementCountyHolder(state, pid);
    if (rid) return rid;
    const owner = state.owner && state.owner[pid];
    return owner && state.realms && state.realms[owner] && state.realms[owner].alive
      ? owner : null;
  }

  /* A county works with the knowledge of the sovereign over its holder. Null
     when no living realm holds it. */
  function countyTechRealm(state, pid) {
    const rid = countyRealm(state, pid);
    return rid ? FB.techRealmId(state, rid) : null;
  }

  function countyCultureIn(state, pid, cultures) {
    const culture = FB.countyCulture(state, pid);
    return !!culture && cultures.some(function (id) {
      return culture === id || FB.cultureIsA(culture, id, state);
    });
  }

  /* The first scope field a county fails, or ''. Dates come last, so a date
     answer means the place itself fits. old ignores yearMax. */
  function scopeBlock(state, pid, realmId, scope, old) {
    if (scope.eras && scope.eras.indexOf(FB.campaignEra(state)) < 0) return 'eras';
    if (scope.countyIds && scope.countyIds.indexOf(pid) < 0) return 'countyIds';
    if (scope.kingdoms || scope.empires) {
      const title = FB.dejureOf(pid);
      if (scope.kingdoms && scope.kingdoms.indexOf(title.kingdom) < 0) return 'kingdoms';
      if (scope.empires && scope.empires.indexOf(title.empire) < 0) return 'empires';
    }
    if (scope.cultures && !countyCultureIn(state, pid, scope.cultures)) return 'cultures';
    if (scope.religionGroups) {
      const faith = FB.countyReligion(state, pid);
      if (!faith || !scope.religionGroups.some(function (group) {
        return FB.faithIsA(faith, group, state);
      })) return 'religionGroups';
    }
    if (scope.traditions) {
      const learned = realmId ? FB.techTraditionsForRealm(state, realmId) : [];
      if (!learned.some(function (id) { return scope.traditions.indexOf(id) >= 0; })) {
        return 'traditions';
      }
    }
    if (scope.yearMin !== undefined && state.date.year < scope.yearMin) return 'yearMin';
    if (!old && scope.yearMax !== undefined && state.date.year > scope.yearMax) return 'yearMax';
    return '';
  }

  /* Why a county does not make an item, or null when it does. The item's own
     fields must all pass. With a madeIn list, one entry must pass as well; if
     none does, the answer comes from the entry closest to passing. old asks
     about a thing made earlier and kept: no yearMax ends it, while yearMin and
     technology still keep out what is not yet made. */
  function productionBlock(state, def, pid, old) {
    if (def.eras && def.eras.indexOf(FB.campaignEra(state)) < 0) return { code:'eras' };
    const local = def.requiresTech || def.cultures || def.madeIn;
    const county = local ? itemCounty(state, pid) : null;
    const realmId = county ? countyTechRealm(state, county) : null;
    const missing = FB.techMissingSnapshot(state, def.requiresTech, realmId);
    if (missing.length) return { code:'tech', missing:missing };
    if (def.yearMin && state.date.year < def.yearMin) {
      return { code:'yearMin', year:def.yearMin };
    }
    if (!old && def.yearMax && state.date.year > def.yearMax) {
      return { code:'yearMax', year:def.yearMax };
    }
    if (def.cultures && !countyCultureIn(state, county, def.cultures)) {
      return { code:'cultures' };
    }
    if (!def.madeIn) return null;
    let best = null, bestRank = -1;
    for (let i = 0; i < def.madeIn.length; i++) {
      const way = def.madeIn[i], scope = way.applicability || {};
      let block = { code:scopeBlock(state, county, realmId, scope, old) }, rank = 1;
      if (block.code === 'eras') rank = 0;
      else if (block.code === 'yearMin' || block.code === 'yearMax') {
        block.year = scope[block.code];
        rank = 2;
      } else if (!block.code) {
        block = { code:'tech', missing:FB.techMissingSnapshot(state, way.requiresTech, realmId) };
        if (!block.missing.length) return null;
        rank = 3;
      }
      if (rank > bestRank) { best = block; bestRank = rank; }
    }
    return best;
  }

  function productionReason(state, block) {
    if (block.code === 'eras') return FB.T('Not made in this era.');
    if (block.code === 'tech') return FB.techRequirementText(state, block.missing);
    if (block.code === 'yearMin') return FB.T('Available from {year}.', { year:block.year });
    if (block.code === 'yearMax') return FB.T('No longer made after {year}.', { year:block.year });
    return FB.T('Not made in this region.');
  }

  /* Up to limit counties that make the item now, nearest to pid first. */
  function nearestMakers(state, def, pid, limit) {
    if (!FB.contentPeriodEnabled(state, def)) return [];
    const from = FB.world.byId[pid];
    const counties = FB.world.provs.filter(function (province) {
      return !province.wasteland;
    }).map(function (province) {
      const dx = from ? province.sx - from.sx : 0, dy = from ? province.sy - from.sy : 0;
      return { id:province.id, distance:province.id === pid ? -1 : dx * dx + dy * dy };
    }).sort(function (a, b) {
      return a.distance - b.distance || (a.id < b.id ? -1 : 1);
    });
    const out = [];
    for (let i = 0; i < counties.length && out.length < limit; i++) {
      if (!productionBlock(state, def, counties[i].id)) out.push(counties[i].id);
    }
    return out;
  }

  /* The one check for fresh stock and finds in a county (by default where the
     player is). code names the failed rule and reason says it to the player.
     Passing nearest adds where: that many counties making the item now,
     closest first. old is for buried and hoarded finds, which may be older
     than the current year. Reads only; nothing is drawn, created or saved. */
  FB.itemAvailability = function (state, id, pid, nearest, old) {
    const def = FBDATA.items[id];
    const block = def ? productionBlock(state, def, pid, old) : { code:'unknown' };
    const status = {
      ready:!block,
      code:block ? block.code : '',
      missing:(block && block.missing) || [],
      reason:!def ? FB.T('Unknown item.') : (block ? productionReason(state, block) : '')
    };
    if (nearest) status.where = def ? nearestMakers(state, def, itemCounty(state, pid), nearest) : [];
    return status;
  };

  /* The side a county takes in a war, or null. chain runs from its holder up
     to the sovereign: when a vassal fights that vassal's own lord, the county
     stands with the nearer of the two. */
  function warSide(chain, war) {
    for (let i = 0; i < chain.length; i++) {
      if (war.indexOf(chain[i]) >= 0) return chain[i];
    }
    return null;
  }

  /* How many county steps a shop of this kind in pid draws goods from. */
  function tradeReach(state, pid, kind) {
    const row = (FBDATA.balance.itemTradeReach || {})[kind], home = FB.world.byId[pid];
    if (!row || !home) return 0;
    const realmId = countyTechRealm(state, pid);
    let reach = row.base + (home.coastal && row.port || 0);
    for (const tech in row.tech || {}) {
      if (!FB.techMissingSnapshot(state, tech, realmId).length) reach += row.tech[tech];
    }
    return reach;
  }

  /* Calls visit(counties, steps) with the counties one border or crossing from
     pid, then two and so on, each ring in id order. Stops after farthest steps
     or once visit returns false. */
  function tradeRings(pid, farthest, visit) {
    const seen = Object.create(null);
    let ring = [pid];
    seen[pid] = true;
    for (let steps = 1; steps <= farthest; steps++) {
      const next = [];
      ring.forEach(function (from) {
        for (const to in FB.world.adj[from] || {}) {
          if (seen[to] || !FB.world.byId[to] || FB.world.byId[to].wasteland) continue;
          seen[to] = true;
          next.push(to);
        }
      });
      ring = next.sort();
      if (visit(ring, steps) === false) return;
    }
  }

  /* Which of these items, not made in pid, its town or city shop can get by
     trade: id -> { from, steps }, the nearest county making it and how many
     county borders or crossings away it is. Counties on the other side of a
     war send nothing. The search stops at the longest reach, or once every
     item is found. Reads only; nothing is drawn, created or saved. */
  FB.itemImports = function (state, pid, kind, ids) {
    const out = Object.create(null);
    if (!(FBDATA.balance.itemTradeReach || {})[kind] || !FB.world.byId[pid]) return out;
    const reach = tradeReach(state, pid, kind);
    let farthest = 0;
    let wanted = ids.map(function (id) {
      const def = FBDATA.items[id];
      return { id:id, def:def, reach:def.trade === 'none' || def.treasure ? 0 :
        Math.min(TRADE_REACH_MAX, def.trade || reach) };
    }).filter(function (good) {
      if (!good.reach || !FB.contentPeriodEnabled(state, good.def) ||
          !productionBlock(state, good.def, pid)) return false;
      farthest = Math.max(farthest, good.reach);
      return true;
    });
    const chain = FB.liegeChain(state, countyRealm(state, pid)), wars = [];
    chain.forEach(function (rid) {
      FB.warOpponents(state, rid).forEach(function (enemy) { wars.push([rid, enemy]); });
    });
    function sends(place) {
      if (!wars.length) return true;
      const other = FB.liegeChain(state, countyRealm(state, place));
      return !wars.some(function (war) {
        const side = warSide(other, war);
        return side && side !== warSide(chain, war);
      });
    }
    if (!wanted.length) return out;
    /* equally near makers are taken in id order */
    tradeRings(pid, farthest, function (counties, steps) {
      wanted = wanted.filter(function (good) { return good.reach >= steps; });
      for (let i = 0; i < counties.length && wanted.length; i++) {
        if (!sends(counties[i])) continue;
        wanted = wanted.filter(function (good) {
          if (productionBlock(state, good.def, counties[i])) return true;
          out[good.id] = { from:counties[i], steps:steps };
          return false;
        });
      }
      return wanted.length > 0;
    });
    return out;
  };

  /* Whether a treasure may turn up in pid; anything else always may. A shop
     kind asks about a sale, which only a city makes, and no kind asks about a
     find. Production gates are checked apart. Reads only. */
  function treasurePlace(state, def, pid, kind, old) {
    if (!def.treasure) return true;
    if (kind && kind !== 'city') return false;
    const county = itemCounty(state, pid);
    return !scopeBlock(state, county, countyTechRealm(state, county), def.treasure, old);
  }

  /* Whether a seller of this kind in pid offers an item as its own goods: it
     is made there and, for a treasure, the seller is a city inside its scope.
     Reads only. */
  FB.itemSoldAt = function (state, id, pid, kind) {
    return FB.itemAvailability(state, id, pid).ready &&
      treasurePlace(state, FBDATA.items[id], pid, kind);
  };

  /* What a trader in pid can offer from ids: goods sold there as its own, and
     goods a shop of that kind would get by trade. Returns id -> null for a
     local good or its FB.itemImports record, in the order of ids. Reads only. */
  FB.itemMarket = function (state, pid, kind, ids) {
    const away = ids.filter(function (id) {
      return !FB.itemSoldAt(state, id, pid, kind);
    });
    const imports = away.length ? FB.itemImports(state, pid, kind, away) : {};
    const out = Object.create(null);
    ids.forEach(function (id) {
      if (away.indexOf(id) < 0) out[id] = null;
      else if (imports[id]) out[id] = imports[id];
    });
    return out;
  };

  function weightedItemPool(state, opts) {
    opts = opts || {};
    const pool = [];
    for (const id in FBDATA.items) {
      const info = definitionOf(id);
      if (!info) continue;
      if (info.eventOnly) continue;
      if (!FB.itemAvailability(state, id, opts.pid, 0, opts.old).ready) continue;
      if (!treasurePlace(state, info.def, opts.pid, null, opts.old)) continue;
      if (opts.ordinary && !info.ordinary) continue;
      if (opts.rarity && info.def.rarity !== opts.rarity) continue;
      if (!opts.includeOwned && info.unique && FB.itemOwner(state, id)) continue;
      const weight = RARITY_WEIGHT[info.def.rarity] || 1;
      for (let i = 0; i < weight; i++) pool.push(id);
    }
    return pool;
  }

  function acquisitionMessage(state, ref, source) {
    FB.news(state, FB.msg('news.item.acquired', {
      forms: {
        select:'value', param:'source', cases: {
          plunder:'🎒 Plunder: {item}.',
          spoils:'⚔ Among the spoils: {item}.',
          raid:'⚔ Taken in the raid: {item}.',
          earth:'✨ Out of the earth: {item}.',
          chest:'🎒 From the chest: {item}.',
          other:'🎒 Yours now: {item}.'
        }
      }
    }, {
      source:source || 'other',
      item:FB.itemParam(state, ref, true)
    }));
  }

  /* The county of the battle just won, as the war recorded it, or undefined. */
  function wonCounty(state) {
    const war = state.player.war, battles = war && war.battles;
    const last = battles && battles[battles.length - 1];
    return last && last.outcome === 'win' && last.pid || undefined;
  }

  /* A find comes from what pid makes. Unnamed spoils take the county of the
     battle just won; otherwise it is where the player is. Things out of the
     earth or a chest may be past their last year of making. */
  FB.lootItem = function (state, rarity, source, pid) {
    FB.ensureItems(state);
    if (!pid && source === 'spoils') pid = wonCounty(state);
    const pool = weightedItemPool(state, { rarity:rarity, includeOwned:false,
      pid:pid, old:source === 'earth' || source === 'chest' });
    if (!pool.length) return null;
    const defId = FB.pick(pool);
    const info = definitionOf(defId);
    if (info.unique && FB.itemOwner(state, defId)) {
      FB.news(state, FB.msg('news.item.duplicate',
        '🎒 The find is no addition to your family’s treasures.', {}));
      return null;
    }
    const ref = FB.grantItem(state, defId, { origin:{ pid:itemCounty(state, pid) } });
    if (!ref) return null;
    acquisitionMessage(state, ref, source);
    return ref;
  };

  /* Peddler stock bands: the full-table offer is conditioned on the customer.
     The band comes from the player's station; each peddlerWealthShift purse
     threshold crossed shops one band higher, so a rich house is shown richer
     stock. The offer first rolls a rarity class from the band, then picks
     uniformly inside the class — class odds do not shrink as unique
     definitions are collected, so depletion of owned uniques no longer leaves
     a wealthy house seeing mostly ordinary stock until a class is truly
     exhausted. An offer above the band's home class is the rare aspirational
     piece and is labeled so the mismatch reads in the offer text. The pack
     holds what the visited county makes and what trade brings a town there,
     so it never holds a treasure. */
  function peddlerBandRole(state) {
    let idx = PEDDLER_ROLES.indexOf(FB.societalRole(state));
    if (idx < 0) idx = 0;
    const shifts = (FBDATA.balance && FBDATA.balance.peddlerWealthShift) || [];
    const gold = state.player.gold || 0;
    for (let i = 0; i < shifts.length; i++) {
      if (gold >= shifts[i]) idx++;
    }
    return PEDDLER_ROLES[Math.min(idx, PEDDLER_ROLES.length - 1)];
  }

  function peddlerOfferPick(state) {
    const bands = FBDATA.balance && FBDATA.balance.peddlerStockBands;
    const band = (bands && bands[peddlerBandRole(state)]) ||
      { common:24, fine:5, famed:1 };
    const order = ['common', 'fine', 'famed'];
    const byClass = { common:[], fine:[], famed:[] };
    const ids = [];
    for (const id in FBDATA.items) {
      const info = definitionOf(id);
      if (!info) continue;
      if (info.eventOnly) continue;
      if (info.unique && FB.itemOwner(state, id)) continue;
      ids.push(id);
    }
    const goods = FB.itemMarket(state, itemCounty(state), 'town', ids);
    for (const id in goods) {
      const def = FBDATA.items[id];
      const rarity = own(RARITY_RANK, def.rarity) ? def.rarity : 'common';
      byClass[rarity].push(id);
    }
    let home = 'common';
    for (let i = 0; i < order.length; i++) {
      if ((band[order[i]] || 0) > (band[home] || 0)) home = order[i];
    }
    let total = 0;
    for (let i = 0; i < order.length; i++) {
      if (byClass[order[i]].length) total += Math.max(0, band[order[i]] || 0);
    }
    if (!total) return null;
    let roll = FB.rng() * total;
    for (let i = 0; i < order.length; i++) {
      const rarity = order[i];
      const w = byClass[rarity].length ? Math.max(0, band[rarity] || 0) : 0;
      if (roll < w) {
        const id = FB.pick(byClass[rarity]);
        return { id:id, rarity:rarity, home:home, imported:goods[id] };
      }
      roll -= w;
    }
    return null;
  }

  FB.offerItem = function (state, ordinary) {
    FB.ensureItems(state);
    let defId = null;
    let offerClass = null;
    let imported = null;
    if (ordinary) {
      const pool = weightedItemPool(state, {
        ordinary:true,
        includeOwned:false
      });
      if (pool.length) defId = FB.pick(pool);
    } else {
      const pick = peddlerOfferPick(state);
      if (pick) {
        defId = pick.id;
        imported = pick.imported;
        offerClass = RARITY_RANK[pick.rarity] > RARITY_RANK[pick.home]
          ? 'aspirational' : 'other';
      }
    }
    if (!defId) {
      FB.news(state, FB.msg('news.item.nothing_new',
        '🎒 Nothing is offered that you do not already own.', {}));
      return null;
    }
    const info = definitionOf(defId);
    const origin = { pid:imported ? imported.from : itemCounty(state) };
    const ref = info.ordinary ? FB.createItemInstance(state, defId,
      info.def.militaryMarket ? { quality:FB.rng() < 0.7 ? 'plain' : 'well', origin:origin }
        : { origin:origin }) : defId;
    const item = rawResolved(state, ref);
    const quoted = FB.marketCostQuote ? FB.marketCostQuote(state, item.value,
      info.def.marketBasket, itemCounty(state), 'up') : item.value;
    state.player.itemOffer = {
      ref:ref,
      id:defId,
      price:imported ? Math.ceil(quoted * carriageRatio(imported)) : quoted
    };
    if (imported) state.player.itemOffer.from = imported.from;
    FB.queueEvent(state, 'item_offer', offerClass ? { offerClass:offerClass } : {});
    return ref;
  };

  FB.buyItemOffer = function (state) {
    const offer = state.player.itemOffer;
    if (!offer || state.player.gold < offer.price) return null;
    const ref = offer.ref || offer.id;
    const item = rawResolved(state, ref);
    if (!item || (item.unique && FB.itemOwner(state, ref))) return null;
    state.player.gold -= offer.price;
    state.player.itemOffer = null;
    FB.transferItem(state, ref, 'armory', { force:true });
    FB.news(state, FB.msg('news.item.bought', '🎒 Bought: {item}.',
      { item:FB.itemParam(state, ref, true) }));
    return ref;
  };

  FB.clearItemOffer = function (state) {
    FB.ensureItems(state);
    const offer = state.player.itemOffer;
    state.player.itemOffer = null;
    if (!offer) return null;
    const ref = offer.ref || offer.id;
    /* An ordinary offer is instantiated so its quality and picture survive
       save/load while the seller waits. If it was never acquired or named in
       a Chronicle record, discard only that orphaned registry entry. */
    if (own(state.itemInstances, ref) && !FB.itemOwner(state, ref)) {
      delete state.itemInstances[ref];
    }
    return ref;
  };

  FB.issueItem = function (state, defId) {
    const ref = FB.grantItem(state, defId);
    if (!ref) {
      FB.news(state, FB.msg('news.item.duplicate',
        '🎒 The find is no addition to your family’s treasures.', {}));
      return null;
    }
    FB.news(state, FB.msg('news.item.issued', '🎒 {item} is yours now.',
      { item:FB.itemParam(state, ref, true) }));
    return ref;
  };

  /* ---------- the market stall shop ----------
     Town and city settlement visits open a small seasonal stock of ordinary
     gear, at home or during a destination stay. The stock is saved state, one
     record for each county and settlement kind opened this season, so looking
     at another market never rerolls one: player.shopStock is the last opened
     and player.shopStockHeld keeps the others. The seeded RNG rolls a record
     when it is first opened in a season; the unsold materialized offers of an
     earlier season are discarded like a declined peddler offer. Prices pass
     the county market quote and the always-available convenience ratio.
     Goods from counties within trade reach join the local ones, limited to
     balance.itemTradeShare of the stock and dearer by balance.itemTradeMarkup
     for each county step; such an offer saves the county it came from.
     A city inside a treasure's scope may also show that one object in one of
     its slots, by balance.itemTreasureChance each season. The good a buying
     journey came for is always in a stock rolled during its stay, and when a
     treasure is shown it is the one that journey came for.
     Selling reuses FB.sellItem's flat ratio and posts no extra day. */
  function shopSeasonKey(state) {
    const d = (state && state.date) || {};
    return (Number(d.year) || 0) * 4 + (Number(d.season) || 0);
  }

  function shopHasMarketTech(state) {
    return !!(FB.hasCapability && FB.hasCapability(state, 'permanent_markets'));
  }

  /* The price rise on a good brought some county steps by trade. */
  function carriageRatio(imported) {
    return 1 + Math.max(0, Number((FBDATA.balance || {}).itemTradeMarkup) || 0) * imported.steps;
  }

  function shopQualityRoll(odds) {
    const plain = Math.max(0, odds && odds.plain || 0);
    const well = Math.max(0, odds && odds.well || 0);
    const master = Math.max(0, odds && odds.masterwork || 0);
    let roll = FB.rng() * Math.max(1, plain + well + master);
    if (roll < plain) return 'plain';
    roll -= plain;
    return roll < well ? 'well' : 'masterwork';
  }

  function discardShopOffers(state, record) {
    for (let i = 0; i < (record.offers || []).length; i++) {
      const ref = record.offers[i] && record.offers[i].ref;
      if (ref && own(state.itemInstances, ref) && !FB.itemOwner(state, ref)) {
        delete state.itemInstances[ref];
      }
    }
  }

  /* The item a buying journey came to pid for, or null. */
  function soughtItem(state, pid) {
    const travel = state.player.travel;
    const market = travel && travel.wantedItem ? FB.travelMarket(state) : null;
    return market && market.pid === pid ? travel.wantedItem : null;
  }

  /* A stall's price for one item, with the county's market quote. */
  function shopPrice(state, item, pid, carriage) {
    const bal = FBDATA.balance || {};
    const ratio = bal.shopPriceRatio === undefined ? 1.1 : Number(bal.shopPriceRatio);
    const quoted = FB.marketCostQuote ? FB.marketCostQuote(state, item.value,
      item.def.marketBasket, pid, 'up') : item.value;
    return Math.max(1, Math.ceil(quoted * ratio * carriage));
  }

  /* The treasure a new city stock shows this season, or null. One already on
     another stall this season is not shown twice, and nothing is drawn where
     there is none to show. */
  function shopTreasure(state, pid, kind, others) {
    const listed = Object.create(null);
    others.forEach(function (record) {
      (record.offers || []).forEach(function (offer) { listed[offer.ref] = true; });
    });
    const ids = Object.keys(FBDATA.items).filter(function (id) {
      const info = definitionOf(id);
      return info.def.treasure && info.unique && !info.eventOnly && !listed[id] &&
        !FB.itemOwner(state, id) && FB.itemSoldAt(state, id, pid, kind);
    }).sort();
    if (!ids.length) return null;
    const chance = Number((FBDATA.balance || {}).itemTreasureChance) || 0;
    if (FB.rng() >= chance) return null;
    const sought = soughtItem(state, pid);
    return ids.indexOf(sought) >= 0 ? sought : FB.pick(ids);
  }

  /* Make record the last opened one. A stall visited on a journey is marked,
     so it stays closed once the player has left. A unique object the family
     has come by since the stock was set out is no longer on it. */
  function openShopRecord(state, record) {
    record.offers = (record.offers || []).filter(function (offer) {
      return own(state.itemInstances, offer.ref) || !FB.itemOwner(state, offer.ref);
    });
    const market = state.player.travel ? FB.travelMarket(state) : null;
    if (market && market.pid === record.pid) record.away = true;
    state.player.shopStock = record;
    return record;
  }

  /* Whether the player can trade at pid's stalls. On a journey only the
     destination stay's market is open. At home, a stall visited on a journey
     is closed unless that county is now home. */
  FB.shopOpen = function (state, pid) {
    const player = state && state.player;
    if (!player) return false;
    if (player.travel) {
      const market = FB.travelMarket(state);
      return !!market && market.pid === pid;
    }
    return pid === player.provinceId ||
      !(player.shopStockHeld || []).concat(player.shopStock || []).some(function (record) {
        return record.away && record.pid === pid;
      });
  };

  FB.shopStock = function (state, pid, kind) {
    FB.ensureItems(state);
    if (!state || !state.player || (kind !== 'town' && kind !== 'city')) return null;
    const bal = FBDATA.balance || {};
    const key = shopSeasonKey(state);
    const old = state.player.shopStock;
    if (old && old.pid === pid && old.kind === kind && old.seasonKey === key) {
      return openShopRecord(state, old);
    }
    const records = (state.player.shopStockHeld || []).concat(old || []);
    const held = [];
    let found = null;
    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      if (record.seasonKey !== key) discardShopOffers(state, record);
      else if (record.pid === pid && record.kind === kind) found = record;
      else held.push(record);
    }
    if (held.length) state.player.shopStockHeld = held;
    else delete state.player.shopStockHeld;
    if (found) return openShopRecord(state, found);
    const sizes = bal.shopStockSize || { town:[4, 6], city:[6, 9] };
    const range = sizes[kind] || sizes.town || [4, 6];
    const lo = Math.max(1, Number(range[0]) || 1);
    const hi = Math.max(lo, Number(range[1]) || lo);
    let size = FB.ri(lo, hi);
    const tech = shopHasMarketTech(state);
    if (tech) size += Math.max(0, Number(bal.shopStockTechBonus) || 0);
    const odds = (tech && bal.shopQualityOddsTech) || bal.shopQualityOdds ||
      { plain:55, well:32, masterwork:13 };
    const pool = [], away = [];
    for (const id in FBDATA.items) {
      const info = definitionOf(id);
      if (!info || !info.ordinary || info.eventOnly) continue;
      (FB.itemAvailability(state, id, pid).ready ? pool : away).push(id);
    }
    /* The share is measured against local goods, so a place that makes
       nothing for its stalls draws no traders either. */
    let importsLeft = Math.floor(Math.min(size, pool.length) *
      FB.clamp(Number(bal.itemTradeShare) || 0, 0, 1));
    const imports = importsLeft ? FB.itemImports(state, pid, kind, away) : {};
    for (const id in imports) pool.push(id);
    pool.sort(); /* stable pool order keeps the seeded roll load-order independent */
    const offers = [];
    function priced(ref, carriage) {
      return { ref:ref, price:shopPrice(state, rawResolved(state, ref), pid, carriage) };
    }
    const treasure = shopTreasure(state, pid, kind, held);
    if (treasure) offers.push(priced(treasure, 1));
    const used = {};
    let usedCount = 0, sought = soughtItem(state, pid);
    if (pool.indexOf(sought) < 0 || imports[sought]) sought = null;
    while (offers.length < size && usedCount < pool.length || sought) {
      const defId = sought || FB.pick(pool);
      sought = null;
      if (used[defId]) continue;
      used[defId] = 1;
      usedCount++;
      const imported = imports[defId];
      if (imported && importsLeft-- <= 0) continue;
      let quality = shopQualityRoll(odds);
      if (FBDATA.items[defId].militaryMarket && quality === 'masterwork') quality = 'well';
      const ref = FB.createItemInstance(state, defId,
        { quality:quality, origin:{ pid:imported ? imported.from : pid } });
      if (!ref || !rawResolved(state, ref)) continue;
      const offer = priced(ref, imported ? carriageRatio(imported) : 1);
      if (imported) offer.from = imported.from;
      offers.push(offer);
    }
    return openShopRecord(state, { pid:pid, kind:kind, seasonKey:key, offers:offers });
  };

  FB.buyShopItem = function (state, pid, kind, ref) {
    if (!FB.shopOpen(state, pid)) return null;
    const stock = FB.shopStock(state, pid, kind);
    if (!stock) return null;
    let at = -1;
    for (let i = 0; i < stock.offers.length; i++) {
      if (stock.offers[i].ref === ref) { at = i; break; }
    }
    if (at < 0) return null;
    const offer = stock.offers[at];
    const item = rawResolved(state, ref);
    if (!item || FB.itemOwner(state, ref)) return null;
    if ((Number(state.player.gold) || 0) < offer.price) return null;
    stock.offers.splice(at, 1);
    state.player.gold -= offer.price;
    FB.transferItem(state, ref, 'armory', { force:true });
    FB.news(state, FB.msg('news.item.bought', '🎒 Bought: {item}.',
      { item:FB.itemParam(state, ref, true) }));
    return ref;
  };

  FB.shopSellables = function (state) {
    FB.ensureItems(state);
    const bal = FBDATA.balance || {};
    const ratio = bal.itemSellRatio === undefined ? 0.5 : Number(bal.itemSellRatio);
    const out = [];
    const refs = state.player.items || [];
    for (let i = 0; i < refs.length; i++) {
      const ref = refs[i];
      const item = rawResolved(state, ref);
      if (!item) continue;
      if (loanPledgesRef(state, ref) || assignmentForRaw(state, ref)) continue;
      out.push({ ref:ref, price:Math.round(item.value * ratio) });
    }
    return out;
  };

  /* ---------- goods of the world ----------
     What the household knows of the things shops sell, and where they are
     sold. All of it is worked out from existing records when asked; nothing is
     saved, drawn or changed. */

  /* The best market in a county, or null where there are only villages. */
  FB.countyMarketKind = function (state, pid) {
    let kind = null;
    FB.settlementsOf(state, pid).forEach(function (place) {
      if (place.kind === 'city' || (place.kind === 'town' && !kind)) kind = place.kind;
    });
    return kind;
  };

  /* The county the player trades in: that of a destination stay with a market,
     or home. kind is null where there are only villages. */
  FB.marketHere = function (state) {
    const market = state.player.travel ? FB.travelMarket(state) : null;
    const pid = market ? market.pid : state.player.provinceId;
    return { pid:pid, kind:FB.countyMarketKind(state, pid) };
  };

  /* The kind of market that sells an item as its own goods in pid, or null. */
  FB.itemSeller = function (state, id, pid) {
    const def = FBDATA.items[id];
    if (!def || productionBlock(state, def, pid)) return null;
    const kind = FB.countyMarketKind(state, pid);
    return kind && treasurePlace(state, def, pid, kind) ? kind : null;
  };

  /* What a stall in pid asks for a plain copy of its own goods. */
  FB.itemPriceAt = function (state, id, pid) {
    return shopPrice(state, rawResolved(state, id), pid, 1);
  };

  /* Counties the household has dealings with, home first: where the head is
     staying, where completed journeys led (study among them), and where its
     trade ventures went. */
  function knownCounties(state) {
    const player = state.player, travel = player.travel, out = [];
    function add(pid) {
      const county = FB.world.byId[pid];
      if (county && !county.wasteland && out.indexOf(pid) < 0) out.push(pid);
    }
    add(player.provinceId);
    if (travel && travel.phase === 'arrived') add(travel.currentId);
    (player.travelHistory || []).forEach(function (trip) { add(trip.destinationId); });
    ((state.economy && state.economy.investments) || []).forEach(function (venture) {
      add(venture.destinationId);
    });
    return out;
  }

  /* The shop goods and treasures the household knows: id -> a county that
     makes it, or null when none does now. It knows what is made within trade
     reach of its known counties, what trade brings to its home market, and
     what it owns. */
  FB.knownGoods = function (state) {
    const out = Object.create(null), seen = Object.create(null);
    const home = state.player.provinceId;
    let unknown = Object.keys(FBDATA.items).filter(function (id) {
      const info = definitionOf(id);
      return (info.ordinary || info.def.treasure) && !info.eventOnly;
    });
    const goods = unknown.slice();
    unknown = unknown.filter(function (id) {
      return FB.contentPeriodEnabled(state, FBDATA.items[id]);
    });
    function look(counties) {
      counties.forEach(function (pid) {
        if (seen[pid]) return;
        seen[pid] = true;
        unknown = unknown.filter(function (id) {
          const def = FBDATA.items[id];
          if (productionBlock(state, def, pid) || !treasurePlace(state, def, pid)) return true;
          out[id] = pid;
          return false;
        });
      });
      return unknown.length > 0;
    }
    knownCounties(state).forEach(function (pid) {
      if (look([pid])) {
        tradeRings(pid, tradeReach(state, pid, FB.countyMarketKind(state, pid) || 'town'), look);
      }
    });
    const imports = FB.itemImports(state, home, FB.countyMarketKind(state, home), unknown);
    for (const id in imports) out[id] = imports[id].from;
    (state.player.items || []).forEach(function (ref) {
      const item = rawResolved(state, ref);
      if (!item || own(out, item.defId) || goods.indexOf(item.defId) < 0) return;
      out[item.defId] = nearestMakers(state, item.def, home, 1)[0] || null;
    });
    return out;
  };

  /* Whether the best market in pid offers each good, and why not:
     id -> { ready, from, reason }. from is the county trade brings it from. */
  FB.goodsOnSale = function (state, pid, ids) {
    const kind = FB.countyMarketKind(state, pid), out = Object.create(null);
    const sold = kind ? FB.itemMarket(state, pid, kind, ids) : {};
    ids.forEach(function (id) {
      const def = FBDATA.items[id], row = { ready:false, from:null, reason:'' };
      out[id] = row;
      if (def.treasure && FB.itemOwner(state, id)) {
        row.reason = FB.T('There is only one, and it already has an owner.');
      } else if (own(sold, id)) {
        row.ready = true;
        row.from = sold[id] ? sold[id].from : null;
      } else if (!kind) {
        row.reason = FB.T('This county has no town or city market.');
      } else {
        const local = FB.itemAvailability(state, id, pid);
        if (!local.ready) {
          row.reason = local.reason + ' ' + (def.trade === 'none' || def.treasure
            ? FB.T('Traders do not carry it.') : FB.T('No trader brings it here.'));
        } else {
          row.reason = FB.T('Only a city in its region sells it.');
        }
      }
    });
    return out;
  };

  /* ---------- legendary and sacred artifacts ----------
     Gated unique objects: `artifact` on the definition declares the faith,
     culture, period, and de jure region of the HOME county under which the
     rumor can surface. An optional `site` names the counties or region where
     the search happens; with one, the rumor can also reach a fitting household
     that lives elsewhere and must travel there (the artifact quest below). A
     found artifact is stamped once per save in state.artifacts
     (additive, lazily ensured — no save-version bump); loss is derived from
     FB.itemOwner instead of a second stamp, so an object that leaves the
     family by any door never re-enters a pool. */
  FB.ensureArtifacts = function (state) {
    state.artifacts = state.artifacts || {};
    return state.artifacts;
  };

  /* The faith, culture and date rules: who hears of an artifact at all. */
  function artifactHeard(state, defId) {
    const def = FBDATA.items && FBDATA.items[defId];
    const gate = def && def.artifact;
    if (!gate || !state || !state.player) return false;
    if (!FB.contentPeriodEnabled(state, gate)) return false;
    const me = state.chars && state.chars[state.player.charId];
    if (!me || me.dead) return false;
    const groups = gate.religionGroups || [];
    if (groups.length) {
      let faithOk = false;
      for (let i = 0; i < groups.length; i++) {
        if (FB.faithIsA(me.religion, groups[i], state)) { faithOk = true; break; }
      }
      if (!faithOk) return false;
    }
    if (gate.cultures && gate.cultures.length &&
        gate.cultures.indexOf(me.culture) < 0) return false;
    return true;
  }

  function artifactSiteHas(state, gate, pid) {
    const site = gate.site;
    if (!site || site.countyIds && site.countyIds.indexOf(pid) < 0) return false;
    return !scopeBlock(state, pid, countyTechRealm(state, pid), site);
  }

  /* Whether the household lives where the artifact is looked for: in its site
     or its de jure kingdoms and empires. One with neither is near everyone. */
  function artifactNear(state, defId) {
    const gate = FBDATA.items[defId].artifact, pid = state.player.provinceId;
    if (artifactSiteHas(state, gate, pid)) return true;
    if (!(gate.kingdoms && gate.kingdoms.length) &&
        !(gate.empires && gate.empires.length)) return !gate.site;
    const dj = FB.dejureOf ? FB.dejureOf(pid) : {};
    return !!(gate.kingdoms && gate.kingdoms.indexOf(dj.kingdom) >= 0 ||
      gate.empires && gate.empires.indexOf(dj.empire) >= 0);
  }

  /* The journey of the current quest, until it turns for home. */
  function questTrip(state) {
    const quest = state.player.artifactQuest, t = state.player.travel;
    return quest && t && FB.travelPurposeKind(t.purpose) === 'quest' && t.phase !== 'return' &&
      t.destinationId === quest.destinationId ? t : null;
  }

  /* Whether that journey has reached the place and may search for defId. */
  function artifactSearched(state, defId) {
    const quest = state.player.artifactQuest, trip = questTrip(state);
    return !!trip && trip.phase === 'arrived' && quest.artifact === defId &&
      quest.charId === state.player.charId;
  }

  function artifactGate(state, defId) {
    return artifactHeard(state, defId) &&
      (artifactNear(state, defId) || artifactSearched(state, defId));
  }

  FB.artifactEligible = function (state, defId) {
    FB.ensureArtifacts(state);
    if (state.artifacts[defId]) return false;
    return artifactGate(state, defId);
  };

  FB.artifactStatus = function (state, defId) {
    FB.ensureArtifacts(state);
    if (!state.artifacts[defId]) {
      return artifactGate(state, defId) ? 'available' : 'dormant';
    }
    const owner = FB.itemOwner(state, defId);
    if (!owner) return 'gone';
    if (owner.kind === 'armory' || owner.kind === 'delivery') return 'held';
    if (owner.kind === 'character') {
      return FB.isHouseholdCharacter(state, owner.id) ? 'held' : 'lost';
    }
    return 'lost';
  };

  FB.artifactRumorContexts = function (state) {
    const out = [];
    for (const id in FBDATA.items) {
      if (own(FBDATA.items, id) && FB.artifactEligible(state, id)) {
        out.push({ artifact:id });
      }
    }
    out.sort(function (a, b) {
      return a.artifact < b.artifact ? -1 : (a.artifact > b.artifact ? 1 : 0);
    });
    return out;
  };

  FB.artifactHeldContexts = function (state) {
    const out = [];
    FB.ensureArtifacts(state);
    for (const id in state.artifacts) {
      if (own(state.artifacts, id) &&
          FB.artifactStatus(state, id) === 'held') {
        out.push({ artifact:id });
      }
    }
    out.sort(function (a, b) {
      return a.artifact < b.artifact ? -1 : (a.artifact > b.artifact ? 1 : 0);
    });
    return out;
  };

  FB.artifactOfferingCost = function (state, defId) {
    const def = FBDATA.items && FBDATA.items[defId];
    if (!def) return 0;
    const bal = FBDATA.balance || {};
    const ratio = bal.artifactOfferingRatio === undefined
      ? 1.5 : Number(bal.artifactOfferingRatio);
    return Math.max(1, Math.ceil((Number(def.value) || 0) * ratio));
  };

  /* ---------- artifact quests ----------
     A rumor of an artifact that lies beyond the home region names one county
     of its site. Following it saves the household's only quest in
     player.artifactQuest (additive, absent without a quest): the artifact, the
     county, who seeks it and the last day to set out. `departed` marks a quest
     whose journey has begun. The travel purpose of kind 'quest' carries it, and
     its arrival event is the same trial a home rumor leads to. */

  /* The rumors this household can hear from afar, each with the nearest county
     of its site that a road reaches. Reads only; nothing is drawn or saved. */
  FB.artifactDistantContexts = function (state) {
    if (!state || !state.player || state.player.artifactQuest || !FB.travelQuestOpen(state)) return [];
    const found = state.artifacts || {};
    const ids = Object.keys(FBDATA.items).filter(function (id) {
      const gate = FBDATA.items[id].artifact;
      return gate && gate.site && !found[id] && artifactHeard(state, id) && !artifactNear(state, id);
    }).sort();
    if (!ids.length) return [];
    const places = FB.travelNearest(state, ids.map(function (id) {
      return function (pid) { return artifactSiteHas(state, FBDATA.items[id].artifact, pid); };
    }));
    return ids.map(function (id, i) {
      return { artifact:id, destinationId:places[i] };
    }).filter(function (ctx) { return !!ctx.destinationId; });
  };

  /* The odds that a rumor crosses this many county legs. */
  FB.artifactRumorReach = function (legs) {
    return Math.pow(0.5, legs / (FBDATA.balance.artifactRumorHalfLegs || 10));
  };

  /* One of the distant rumors, if it makes it all the way here. */
  FB.artifactRumorDraw = function (state, contexts) {
    const ctx = FB.pick(contexts);
    const road = FB.travelRoute(state.player.provinceId, ctx.destinationId);
    return road && FB.chance(FB.artifactRumorReach(road.length)) ? ctx : null;
  };

  /* Clears the quest, whatever its reason, and reports every ending but a find. */
  FB.artifactQuestEnd = function (state, reason) {
    const quest = state && state.player && state.player.artifactQuest;
    if (!quest) return false;
    delete state.player.artifactQuest;
    const place = FB.world.byId[quest.destinationId], seeker = state.chars[quest.charId];
    if (reason === 'found' || !place || !own(FBDATA.items, quest.artifact)) return true;
    FB.news(state, FB.msg('news.item.artifact_quest_ended', {
      forms:{ select:'value', param:'reason', cases:{
        failed:'🧭 The search for {item} in {place} has failed.',
        given_up:'🧭 You give up the search for {item}.',
        captive:'🧭 Captivity ends the search for {item}.',
        no_road:'🧭 The road to {place} is lost, and the search for {item} ends.',
        seeker_gone:'🧭 The search for {item} ends with {name}.',
        other:'🧭 The trail of {item} has gone cold.'
      } }
    }, {
      reason:reason, item:FB.itemParam(state, quest.artifact, true), place:place.name,
      name:seeker ? FB.fullName(seeker) : ''
    }));
    return true;
  };

  /* Daily: ends a quest that can no longer succeed. A household that has moved
     into the region searches from home instead. */
  FB.artifactQuestCheck = function (state) {
    const p = state.player, quest = p.artifactQuest;
    if (quest === undefined) return;
    if (!quest || typeof quest !== 'object' || !own(FBDATA.items, quest.artifact) ||
        !FB.world.byId[quest.destinationId]) {
      delete p.artifactQuest;
      return;
    }
    const me = state.chars[p.charId], trip = questTrip(state), id = quest.artifact;
    if (quest.charId !== p.charId || p.dead || !me || me.dead) {
      FB.artifactQuestEnd(state, 'seeker_gone');
    } else if (p.flags && p.flags.in_prison ||
        FB.justiceCustodyOf && FB.justiceCustodyOf(state, p.charId)) {
      FB.artifactQuestEnd(state, 'captive');
    } else if (state.artifacts && state.artifacts[id] || !artifactHeard(state, id)) {
      FB.artifactQuestEnd(state, 'cold');
    } else if (quest.departed && !trip) {
      FB.artifactQuestEnd(state, 'no_road');
    } else if (!quest.departed && artifactNear(state, id)) {
      delete p.artifactQuest;
      FB.fns.artifact_rumor_pursue(state, { artifact:id });
    } else if (!quest.departed && !(state.turn < quest.expiresTurn)) {
      FB.artifactQuestEnd(state, 'cold');
    } else if (!FB.travelRoadOpen(state, quest.destinationId, trip)) {
      FB.artifactQuestEnd(state, 'no_road');
    }
  };

  /* Alienating a sacred object of your own faith costs standing with the
     devout. Called from the deliberate exit doors (sale, gifts) — never from
     FB.transferItem, which also serves intra-household moves, and never for
     involuntary loss such as a raid. */
  function artifactDeparted(state, ref) {
    const item = rawResolved(state, ref);
    const gate = item && item.def && item.def.artifact;
    if (!gate || !gate.sacred) return false;
    const me = state.chars && state.chars[state.player.charId];
    if (!me) return false;
    const groups = gate.religionGroups || [];
    let matches = !groups.length;
    for (let i = 0; i < groups.length; i++) {
      if (FB.faithIsA(me.religion, groups[i], state)) { matches = true; break; }
    }
    if (!matches) return false;
    state.player.piety = Math.max(0, (Number(state.player.piety) || 0) - 8);
    FB.setCountySupport(state, state.player.provinceId, FB.clamp((Number(FB.countySupportBase(state, state.player.provinceId)) || 0) - 4, -100, 100));
    FB.news(state, FB.msg('news.item.sacred_departed',
      '🕯 The devout mutter: {item} has left a faithful house. (Piety {piety})',
      { item:FB.itemParam(state, ref, true), piety:-8 }));
    return true;
  }

  FB.fns = FB.fns || {};
  FB.fns.open_item_shop = function (state, ctx, ev) {
    const kind = ev && ev.id === 'visit_city' ? 'city' : 'town';
    const market = state.player.travel ? FB.travelMarket(state) : null;
    const pid = state.player.travel ? market && market.pid : state.player.provinceId;
    /* A day that ends the stay at the reviewed market opens no other one. */
    if (!pid || (ctx && ctx.marketCounty && ctx.marketCounty !== pid)) return false;
    const stock = FB.shopStock(state, pid, kind);
    if (!stock || !stock.offers.length) {
      FB.news(state, FB.msg('news.item.nothing_new',
        '🎒 Nothing is offered that you do not already own.', {}));
      return false;
    }
    if (FB.ui && FB.ui.deferItemShopOpen) FB.ui.deferItemShopOpen(pid, kind);
    return true;
  };
  FB.fns.artifact_rumor_pursue = function (state, ctx) {
    const defId = ctx && ctx.artifact;
    if (!FB.artifactEligible(state, defId)) return false;
    FB.queueEvent(state, 'artifact_trial', {
      artifact:defId,
      artifactprice:FB.artifactOfferingCost(state, defId)
    });
    return true;
  };
  FB.fns.artifact_quest_begin = function (state, ctx) {
    const rumor = ctx && FB.artifactDistantContexts(state).filter(function (known) {
      return known.artifact === ctx.artifact && known.destinationId === ctx.destinationId;
    })[0];
    if (!rumor) return false;
    const days = FBDATA.balance.artifactQuestDays || 720;
    state.player.artifactQuest = { artifact:rumor.artifact, destinationId:rumor.destinationId,
      charId:state.player.charId, expiresTurn:state.turn + days };
    FB.news(state, FB.msg('news.item.artifact_quest_begun',
      '🧭 {item} is said to lie in {place}. Take to the road within {days} days to search for it.', {
        item:FB.itemParam(state, rumor.artifact, true),
        place:FB.world.byId[rumor.destinationId].name, days:days
      }));
    if (FB.ui && FB.ui.deferArtifactQuestOpen) FB.ui.deferArtifactQuestOpen();
    return true;
  };
  /* The two ways a trial ends without the artifact. At home there is no quest
     to end and neither does anything. "decline" in the second name keeps
     walking away free of an outcome popup (FB.eventNeedsOutcome). */
  FB.fns.artifact_search_failed = function (state, ctx) {
    return artifactSearched(state, ctx && ctx.artifact) && FB.artifactQuestEnd(state, 'failed');
  };
  FB.fns.artifact_search_decline = function (state, ctx) {
    return artifactSearched(state, ctx && ctx.artifact) && FB.artifactQuestEnd(state, 'given_up');
  };
  /* A quest changes no goods by itself; its news line reports it. */
  FB.eventImpactAdapters = FB.eventImpactAdapters || {};
  FB.eventImpactAdapters.artifact_quest_begin = FB.eventImpactAdapters.artifact_search_failed =
    FB.eventImpactAdapters.artifact_search_decline = {
      preview:function () { return []; }, report:function () { return []; }
    };
  FB.fns.artifact_trial_valid = function (state, ctx) {
    return !!(ctx && ctx.artifact && FB.artifactEligible(state, ctx.artifact));
  };
  FB.fns.artifact_can_afford = function (state, ctx) {
    return !!(ctx && ctx.artifact) && (Number(state.player.gold) || 0) >=
      FB.artifactOfferingCost(state, ctx.artifact);
  };
  FB.fns.artifact_is_sacred = function (state, ctx) {
    const def = ctx && FBDATA.items && FBDATA.items[ctx.artifact];
    return !!(def && def.artifact && def.artifact.sacred);
  };
  FB.fns.artifact_offering = function (state, ctx) {
    const defId = ctx && ctx.artifact;
    const cost = FB.artifactOfferingCost(state, defId);
    if (!cost || (Number(state.player.gold) || 0) < cost) return false;
    if (!FB.fns.artifact_grant(state, ctx)) return false;
    state.player.gold -= cost;
    return true;
  };
  FB.fns.artifact_grant = function (state, ctx) {
    const defId = ctx && ctx.artifact;
    if (!FB.artifactEligible(state, defId)) return false;
    const ref = FB.grantItem(state, defId);
    if (!ref) return false;
    FB.ensureArtifacts(state)[defId] = { found:state.turn };
    if (state.player.artifactQuest && state.player.artifactQuest.artifact === defId) {
      FB.artifactQuestEnd(state, 'found');
    }
    FB.news(state, FB.msg('news.item.artifact_claimed',
      '✨ {item} passes into your family’s keeping.',
      { item:FB.itemParam(state, ref, true) }));
    return true;
  };
  FB.fns.artifact_seize = function (state, ctx) {
    const defId = ctx && ctx.artifact;
    if (!defId || FB.artifactStatus(state, defId) !== 'held') return false;
    FB.destroyItem(state, defId, { force:true });
    FB.news(state, FB.msg('news.item.artifact_seized',
      '⚖ {item} passes out of your family’s keeping, and out of reach.',
      { item:FB.itemParam(state, defId, true) }));
    return true;
  };

  FB.fns = FB.fns || {};
  FB.fns.offer_item = function (state) { FB.offerItem(state, false); };
  FB.fns.offer_gear = function (state) { FB.offerItem(state, true); };
  FB.fns.can_afford_item = function (state) {
    const offer = state.player.itemOffer;
    return !!offer && state.player.gold >= offer.price;
  };
  FB.fns.buy_item = function (state) { FB.buyItemOffer(state); };
  FB.fns.clear_item_offer = function (state) { FB.clearItemOffer(state); };
  /* Plunder is taken where it was won: the event's county, else the county of
     the player's war host, else where the player is. */
  FB.fns.loot_item = function (state, ctx) {
    const host = FB.warPlayerHost && FB.warPlayerHost(state, ctx);
    FB.lootItem(state, null, 'plunder',
      ctx && FB.world.byId[ctx.pid] ? ctx.pid : host && host.at);
  };
  FB.fns.find_artifact = function (state) { FB.lootItem(state, 'famed', 'earth'); };
  FB.fns.plot_loot = function (state) {
    FB.lootItem(state, null, 'chest');
    FB.fns.plot_end(state);
  };

  /* ===== Period appearance: barber order =====
     FB.barberOptions calls barberPeriodOrder(state, c, options) with the
     complete choice lists before returning them. The look resolver's typical
     hair and beard tables for the character and the current year
     (FB.periodLooks.explain, a pure read) mark the hair styles, facial-hair
     styles and families they can produce with typical:true and move them
     first; each part keeps its built-in order and every choice stays
     available. A table from the general look marks nothing, so without
     culture, tradition or faith grooming data the lists are unchanged.
     options.period names the year, culture and faith and whether each list
     follows the culture or the faith look, or is null when nothing is
     marked. The current selection, prices and validation are untouched. */
  function barberTableIds(table) {
    if (Array.isArray(table)) {
      return table.filter(function (id, at) {
        return typeof id === 'string' && table.indexOf(id) === at;
      });
    }
    if (!table || typeof table !== 'object') return [];
    return Object.keys(table).filter(function (id) { return Number(table[id]) > 0; });
  }

  /* 'faith', 'culture' or null (the general look) for one grooming field.
     The field row records the drawn source; a varied draw came from a
     culture-side typical table, and faith and general draws never vary. */
  function barberTypicalSource(explained, field) {
    const row = explained.fields && explained.fields[field];
    if (!row || !explained.typical || !explained.typical[field]) return null;
    if (row.fromFaith) return 'faith';
    if (row.link === 'generalProfile' || row.link === 'beardRoster') return null;
    return 'culture';
  }

  function barberHairEligible(id, sex) {
    const looks = FBDATA.looks;
    const rule = looks && looks.hairSex && own(looks.hairSex, id) ? looks.hairSex[id] : null;
    return !Array.isArray(rule) || rule.indexOf(sex) >= 0;
  }

  function barberMarkTypical(list, typical) {
    let marked = 0;
    list.forEach(function (entry) {
      if (own(typical, entry.id)) { entry.typical = true; marked++; }
    });
    if (!marked) return list;
    return list.filter(function (entry) { return entry.typical; })
      .concat(list.filter(function (entry) { return !entry.typical; }));
  }

  function barberPeriodOrder(state, c, options) {
    options.period = null;
    const looks = FB.periodLooks;
    if (!looks || typeof looks.explain !== 'function' || !state || !state.date) return options;
    const year = state.date.year;
    const explained = looks.explain(c, year, state, {});
    if (!explained || !explained.applied) return options;
    const period = { year:year, culture:explained.culture || '', faith:explained.faith || '',
      hair:null, beard:null };

    const hairSource = barberTypicalSource(explained, 'hairStyles');
    if (hairSource) {
      const typicalHair = Object.create(null);
      barberTableIds(explained.typical.hairStyles).forEach(function (id) {
        if (barberHairEligible(id, c.sex === 'f' ? 'f' : 'm')) typicalHair[id] = true;
      });
      options.hair = barberMarkTypical(options.hair, typicalHair);
      if (options.hair.length && options.hair[0].typical) period.hair = hairSource;
    }

    const kindSource = barberTypicalSource(explained, 'beardKinds');
    const cutSource = barberTypicalSource(explained, 'beardCuts');
    if (options.facialHair && (kindSource || cutSource)) {
      const typicalStyles = Object.create(null), typicalFamilies = Object.create(null);
      const cuts = barberTableIds(explained.typical.beardCuts);
      barberTableIds(explained.typical.beardKinds).forEach(function (kind) {
        if (!barberHas(BARBER_BEARD_KINDS, kind)) return;
        cuts.forEach(function (cut) {
          const selection = barberBeardSelection(kind, barberPublicCut(cut));
          typicalStyles[selection.beardStyle] = true;
          typicalFamilies[selection.beardFamily] = true;
        });
      });
      options.beardStyles = barberMarkTypical(options.beardStyles, typicalStyles);
      options.beardFamilies = barberMarkTypical(options.beardFamilies, typicalFamilies);
      if (options.beardStyles.length && options.beardStyles[0].typical) {
        period.beard = kindSource === 'faith' || cutSource === 'faith' ? 'faith' : 'culture';
      }
    }
    if (period.hair || period.beard) options.period = period;
    return options;
  }
  /* ===== end barber order ===== */

  /* ===== Period appearance: item origin =====
     FB.createItemInstance calls recordItemOrigin(state, inst, opts) before it
     stores a new instance; FB.itemSnapshot calls snapshotItemOrigin(item,
     snap) before it returns a snapshot; item resolution calls
     resolvedItemOrigin(source, resolved) with the saved instance or snapshot
     (null for a bare definition id).

     A new instance saves origin { culture, year }: the culture that made it
     and the whole campaign year it was made. opts.origin names the creating
     context; the first usable entry wins:
       culture, with an optional whole year   an explicit record;
       charId                                 the maker's or giver's culture;
       pid, with kind for a market            that county's culture. A market
         good the county does not make itself is credited to the county that
         trade brings it from.
     Without a usable context the item's homeland decides: its own cultures,
     then each madeIn scope and its treasure scope, cultures before counties.
     Then the county the household is in, then the head's culture. Recording
     draws no RNG and changes nothing else. A unique item has no instance and
     records nothing. A legacy instance, or one in a save made before origins,
     keeps none: resolution and snapshots copy only a well-formed saved
     record and never write one back, so such a save re-saves unchanged. */
  function originWholeYear(value) {
    return typeof value === 'number' && isFinite(value) &&
      Math.floor(value) === value;
  }

  function originCulture(state, id) {
    return typeof id === 'string' && id && FB.cultureExists &&
      FB.cultureExists(id, state) ? id : null;
  }

  function originCountyCulture(state, pid) {
    if (typeof pid !== 'string' || !FB.countyCulture || !FB.world ||
        !FB.world.byId || !FB.world.byId[pid]) return null;
    return originCulture(state, FB.countyCulture(state, pid));
  }

  function originScopeCulture(state, scope) {
    if (!scope || typeof scope !== 'object') return null;
    const cultures = Array.isArray(scope.cultures) ? scope.cultures : [];
    for (let i = 0; i < cultures.length; i++) {
      const culture = originCulture(state, cultures[i]);
      if (culture) return culture;
    }
    const counties = Array.isArray(scope.countyIds) ? scope.countyIds : [];
    for (let i = 0; i < counties.length; i++) {
      const culture = originCountyCulture(state, counties[i]);
      if (culture) return culture;
    }
    return null;
  }

  function originHomeland(state, def) {
    if (!def) return null;
    const scopes = [def];
    const madeIn = Array.isArray(def.madeIn) ? def.madeIn : [];
    for (let i = 0; i < madeIn.length; i++) {
      if (madeIn[i]) scopes.push(madeIn[i].applicability);
    }
    scopes.push(def.treasure);
    for (let i = 0; i < scopes.length; i++) {
      const culture = originScopeCulture(state, scopes[i]);
      if (culture) return culture;
    }
    return null;
  }

  function originContextCulture(state, defId, context) {
    if (typeof context.charId === 'string') {
      const c = state.chars && state.chars[context.charId];
      const culture = c ? originCulture(state, c.culture) : null;
      if (culture) return culture;
    }
    let pid = context.pid;
    if (typeof pid === 'string' && typeof context.kind === 'string' &&
        FB.world && FB.world.byId && FB.world.byId[pid]) {
      const traded = FB.itemMarket(state, pid, context.kind, [defId])[defId];
      if (traded && typeof traded.from === 'string') pid = traded.from;
    }
    return originCountyCulture(state, pid);
  }

  function itemOriginFor(state, defId, context) {
    context = context && typeof context === 'object' ? context : {};
    const explicit = originCulture(state, context.culture);
    const current = state && state.date ? Number(state.date.year) : NaN;
    const year = explicit && originWholeYear(context.year) ? context.year
      : (isFinite(current) ? Math.round(current) : null);
    if (year === null) return null;
    const me = state.chars && state.player && state.chars[state.player.charId];
    const culture = explicit || originContextCulture(state, defId, context) ||
      originHomeland(state, FBDATA.items && FBDATA.items[defId]) ||
      originCountyCulture(state, itemCounty(state)) ||
      originCulture(state, me && me.culture);
    return culture ? { culture:culture, year:year } : null;
  }

  function savedItemOrigin(origin) {
    if (!origin || typeof origin !== 'object' || typeof origin.culture !== 'string' ||
        !origin.culture || !originWholeYear(origin.year)) return null;
    return { culture:origin.culture, year:origin.year };
  }

  function recordItemOrigin(state, inst, opts) {
    const origin = itemOriginFor(state, inst.defId, opts && opts.origin);
    if (origin) inst.origin = origin;
    return inst;
  }
  function snapshotItemOrigin(item, snap) {
    const origin = item ? savedItemOrigin(item.origin) : null;
    if (origin) snap.origin = origin;
    return snap;
  }
  function resolvedItemOrigin(source, resolved) {
    const origin = source ? savedItemOrigin(source.origin) : null;
    if (origin) resolved.origin = origin;
    return resolved;
  }
  /* ===== end item origin ===== */

  /* ===== Figures and garments: cloak and gloves slots =====
     The cloak and gloves slots sit in SLOT_ORDER (head, neck, cloak, body,
     waist, gloves, feet, leftHand, rightHand, ring), so slot normalization,
     loadout repair, snapshots, Equip Best and succession outfitting treat
     them like every other worn slot (docs/designs/items.md, Figures and
     garments). An item worn in either slot names a figure kind declared
     for that slot as its art kind. A declared gloves kind is worn only in
     the gloves slot; a declared cloak kind is worn in the cloak slot or,
     painted at the cloak layer as a layered body item, in the body slot. */
  const WORN_KIND_SLOTS = ['cloak', 'gloves'];

  function declaredWornSlot(kind) {
    const record = FB.figureKinds && typeof kind === 'string' ? FB.figureKinds.get(kind) : null;
    return record && WORN_KIND_SLOTS.indexOf(record.slot) >= 0 ? record.slot : null;
  }

  /* Pure check of one item definition against the declared figure kinds;
     returns a readable fault or null. An era's art that names no kind keeps
     the item's own kind. */
  FB.itemSlotFault = function (def) {
    if (!def || typeof def !== 'object') return null;
    const slot = normalizedSlot(def.slot);
    const kinds = [def.art && typeof def.art === 'object' ? def.art.kind : undefined];
    const eras = def.artEras && typeof def.artEras === 'object' ? def.artEras : {};
    for (const era in eras) {
      const art = own(eras, era) ? eras[era] : null;
      if (art && typeof art === 'object' && art.kind !== undefined) kinds.push(art.kind);
    }
    const worn = WORN_KIND_SLOTS.indexOf(slot) >= 0;
    for (let i = 0; i < kinds.length; i++) {
      const kindSlot = declaredWornSlot(kinds[i]);
      if (worn && kindSlot !== slot) {
        return 'An item worn in the ' + slot + ' slot needs an art kind declared for that slot.';
      }
      if (!worn && kindSlot && !(kindSlot === 'cloak' && slot === 'body')) {
        return 'Art kind ' + kinds[i] + ' is worn in the ' + kindSlot + ' slot, not the ' +
          slot + ' slot.';
      }
    }
    return null;
  };

  const itemPresentationBeforeSlots = FB.validateItemPresentation;
  FB.validateItemPresentation = function () {
    const errors = itemPresentationBeforeSlots.apply(this, arguments);
    for (const id in FBDATA.items) {
      const fault = FB.itemSlotFault(FBDATA.items[id]);
      if (fault) errors.push(FB.T('Item {id}: {fault}', { id:id, fault:fault }));
    }
    return errors;
  };

  /* Restore migration (docs/designs/state-and-saves.md, Figures and
     garments). Before a campaign state's first item pass repairs its
     loadouts, an equipped body item whose definition is now worn in the
     cloak slot moves to the empty cloak slot of the same wearer; when that
     slot is taken it leaves the body slot and stays in the armory. The
     move runs here rather than after FB.ensureItems in restore: the loadout
     repair would already have cleared the mismatched body slot, and a
     restore repair that reads a skill runs the first item pass earlier.
     It changes no other slot, draws no RNG and is idempotent. */
  function moveWornCloaks(state) {
    const loadouts = state.player.loadouts;
    if (!loadouts || typeof loadouts !== 'object') return;
    for (const cid in loadouts) {
      const loadout = own(loadouts, cid) ? loadouts[cid] : null;
      if (!loadout || typeof loadout !== 'object' || typeof loadout.body !== 'string') continue;
      const ref = loadout.body;
      const inst = state.itemInstances && state.itemInstances[ref];
      const info = definitionOf(inst && inst.defId ? inst.defId : ref);
      if (!info || info.slot !== 'cloak') continue;
      delete loadout.body;
      if (!loadout.cloak) loadout.cloak = ref;
    }
  }

  const ensureItemsBeforeSlots = FB.ensureItems;
  FB.ensureItems = function (state) {
    if (state && state.player && state.chars && ensuredState !== state &&
        ensuringState !== state) {
      moveWornCloaks(state);
    }
    return ensureItemsBeforeSlots(state);
  };
  /* ===== end cloak and gloves slots ===== */
})();
