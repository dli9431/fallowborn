/* AI fiscal accounts and military provisioning payments. */
(function () {
  'use strict';
  function numeric(value) { return typeof value === 'number' && isFinite(value) ? value : 0; }
  function positive(value) { return Math.max(0, numeric(value)); }
  function season(state) { return Math.floor(state.turn / 90); }
  const retries = new WeakMap();
  function own(o,k) { return !!o && Object.prototype.hasOwnProperty.call(o,k); }
  function exact(o,list) { return !!o && typeof o === 'object' && !Array.isArray(o) &&
    Object.keys(o).length === list.length && list.every(function (k) { return own(o,k); }); }
  function preservation(state) { return state.start && state.start.publicTreasury; }
  FB.treasuryDefinitionFaults = function (bookmark) {
    const platform = bookmark && FB.resolveBookmarkPlatform(bookmark);
    return (bookmark && bookmark.realms || []).filter(function (r) {
      if (r.publicTreasury === undefined) return false;
      const formId = platform && platform.governments[r.id], form =
        !FB.governments.problems(formId).length && FB.governments.resolve(formId);
      return !exact(r.publicTreasury,['schema']) || r.publicTreasury.schema !== 1 || !form ||
        r.mobile || r.nonTerritorial || r.rebelFaction || !FB.realmRank.isTerritorial({rank:r.rank,formId:formId,era:platform.era}, {}) ||
        form.use.succession.publicCrown || form.use.succession.institutionalProperty ||
        form.use.succession.delegatedLeadership || form.use.succession.commandLeadership;
    }).map(function () { return FB.T('Invalid adopted public treasury declaration.'); });
  };
  FB.treasuryPreservesStart = function (state, originalId) {
    const bm = FB.campaignBookmark(state), def = (bm && bm.realms || []).find(function (r) { return r.id === originalId; });
    return !!(def && def.publicTreasury !== undefined && !FB.treasuryDefinitionFaults(bm).length);
  };
  function preservedOwner(state,rid) {
    const p = preservation(state);
    return !!(p && p.retirement === null && p.realmId === rid);
  }
  FB.treasuryPreserved = preservedOwner;
  FB.treasuryRekeyPublicOwner = function (state,from,to) {
    if (preservedOwner(state,from)) preservation(state).realmId = to;
  };
  FB.treasurySeparated = function (state,rid) {
    return preservedOwner(state,rid) || !!(FB.electiveCrown && FB.electiveCrown(state,rid)) ||
      !!(FB.officeMandates && FB.officeMandates.preservesAccount(state,rid));
  };
  FB.treasuryValidatePreservation = function (state) {
    const p = preservation(state), start = state.start, bm = FB.campaignBookmark(state);
    const expected = !!(start && start.rulerRealmId && FB.treasuryPreservesStart(state,start.rulerRealmId));
    function invalid() { throw new Error(FB.T('Invalid adopted public treasury provenance.')); }
    if (FB.treasuryDefinitionFaults(bm).length || !expected && p !== undefined) invalid();
    if (!expected) {
      if (Object.keys(state.realms || {}).some(function (rid) {
        return own(state.realms[rid].treasury,'publicOwnerId');
      })) invalid();
      return true;
    }
    if (!exact(p,['schema','originalRealmId','realmId','retirement']) || p.schema !== 1 ||
        p.originalRealmId !== start.rulerRealmId ||
        [p.originalRealmId,'player'].indexOf(p.realmId) < 0 &&
          !(FB.officeMandates && FB.officeMandates.preservesAccount(state,p.realmId))) invalid();
    if (p.retirement !== null && (!exact(p.retirement,['turn','recipientId']) ||
        !Number.isSafeInteger(p.retirement.turn) || p.retirement.turn < 0 || p.retirement.turn > state.turn ||
        p.retirement.recipientId !== null && (typeof p.retirement.recipientId !== 'string' ||
          !state.realms[p.retirement.recipientId]) || p.retirement.recipientId === p.realmId)) invalid();
    const realm = state.realms && state.realms[p.realmId], row = realm && realm.treasury;
    const holders = Object.keys(state.realms || {}).filter(function (rid) {
      return state.realms[rid].treasury && state.realms[rid].treasury.publicOwnerId === p.originalRealmId;
    });
    if (holders.length > 1 || holders.length && holders[0] !== p.realmId) invalid();
    if (Object.keys(state.realms || {}).some(function (rid) {
      const t = state.realms[rid].treasury;
      return own(t,'publicOwnerId') && t.publicOwnerId !== p.originalRealmId;
    })) invalid();
    if (p.retirement !== null) {
      if (row && row.publicOwnerId === p.originalRealmId && (!row.retired || row.gold !== 0 || row.militaryAccrued !== 0 ||
          !exact(row.retirement,['recipient','gold','accrued']) || row.retirement.recipient !== p.retirement.recipientId ||
          !Number.isFinite(row.retirement.gold) || !Number.isFinite(row.retirement.accrued) || row.retirement.accrued < 0)) invalid();
      return true;
    }
    if (!realm || realm.alive !== true || !row || holders.length !== 1 || row.version !== 1 ||
        row.publicOwnerId !== p.originalRealmId || row.retired !== false || own(row,'retirement') ||
        !Number.isFinite(row.gold) || Math.abs(row.gold) > Number.MAX_SAFE_INTEGER ||
        !Number.isFinite(row.militaryAccrued) || row.militaryAccrued < 0 || row.militaryAccrued > Number.MAX_SAFE_INTEGER ||
        !Number.isSafeInteger(row.lastSettledSeason) || row.lastSettledSeason < 0 || row.lastSettledSeason > season(state) ||
        !Number.isSafeInteger(row.lastRevaluedYear) || row.lastRevaluedYear > state.date.year ||
        !Number.isFinite(row.distributionNextTurn) || row.distributionNextTurn < 0 ||
        !state.treasuryAccounting || state.treasuryAccounting.version !== 1 || state.treasuryAccounting.mode !== 'active') invalid();
    if (['necessary','reserveTarget','recoverUntil','shortfallSeasons'].some(function (k) {
      return own(row,k) && (!Number.isFinite(row[k]) || row[k] < 0);
    }) || row.lastSummary !== null && (!row.lastSummary || typeof row.lastSummary !== 'object' ||
      Array.isArray(row.lastSummary) || !Number.isSafeInteger(row.lastSummary.period) ||
      row.lastSummary.period < 0 || row.lastSummary.period > season(state) ||
      ['opening','income','duesIn','duesOut','upkeep','administration','court','government','military','closing'].some(function (k) {
        return !Number.isFinite(row.lastSummary[k]);
      }))) invalid();
    return true;
  };
  function active(state, rid) {
    return state.treasuryAccounting && state.treasuryAccounting.mode === 'active' && account(state, rid);
  }
  function eligible(realm, rid, state) {
    return rid !== 'player' && realm && realm.alive && !realm.rebelFaction && FB.realmRank.isTerritorial(realm, state);
  }
  function count(key, amount) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing) timing.count('Treasury ' + key, amount === undefined ? 1 : amount);
  }
  function measured(label, fn) {
    const timing = FB.game && FB.game._fastForwardTiming;
    const entry = timing && timing.enter('Treasury: ' + label);
    try { return fn(); } finally { if (timing) timing.leave(entry); }
  }
  function account(state, rid) {
    const realm = state.realms && state.realms[rid];
    if (preservedOwner(state,rid) && (!realm || !realm.treasury ||
        realm.treasury.publicOwnerId !== preservation(state).originalRealmId ||
        !Number.isFinite(realm.treasury.gold) || !Number.isFinite(realm.treasury.militaryAccrued) ||
        realm.treasury.militaryAccrued < 0)) return null;
    return (eligible(realm, rid, state) || rid === 'player' && realm && realm.alive &&
      FB.treasurySeparated(state, rid)) && realm.treasury && realm.treasury.version === 1
      && !realm.treasury.retired ? realm.treasury : null;
  }
  function empty(state, gold) {
    return { version:1, gold:gold, militaryAccrued:0, lastSettledSeason:season(state),
      lastRevaluedYear:state.date.year, lastSummary:null, retired:false, distributionNextTurn:0 };
  }
  function deferredFormation(state,rid) {
    const bookmark=FB.campaignBookmark(state);
    return !!bookmark && (bookmark.realms || []).some(function (d) {
      return d.id===rid && d.mobile && d.mobile.preparationId!==undefined;
    });
  }
  function sovereignIndex(realms, ids) {
    const out = Object.create(null);
    for (const id of ids) {
      if (out[id] !== undefined) continue;
      const path = [], seen = Object.create(null);
      let rid = id;
      while (out[rid] === undefined && !seen[rid]) {
        seen[rid] = true; path.push(rid); count('hierarchy visits');
        const realm = realms[rid];
        if (!realm || !realm.liege) { out[rid] = rid; break; }
        rid = realm.liege;
      }
      // A malformed cycle gets one deterministic representative, not recursion.
      const root = out[rid] === undefined ? path.slice(path.indexOf(rid)).sort()[0] : out[rid];
      for (const member of path) out[member] = root;
    }
    return out;
  }
  FB.treasuryAvailable = function (state, rid) {
    if (rid === 'player' && !FB.treasurySeparated(state, rid)) return Math.max(0, numeric(state.player.gold));
    const row = account(state, rid);
    return row ? Math.max(0, numeric(row.gold) - positive(row.militaryAccrued)) : 0;
  };
  // Exact public accounts never fall back to an adopted ruler's private gold.
  // Operating laws may explicitly address the ordinary dynastic unified purse.
  // This opt-in never substitutes private cash for a separated public account.
  function receivingAccount(state, rid, unifiedRuler) {
    return account(state,rid) || (unifiedRuler === true && rid === 'player' &&
      !FB.treasurySeparated(state,rid) && state.realms.player && state.realms.player.alive &&
      FB.station.isLanded(state.player,state) ? state.player : null);
  }
  FB.treasuryPublicAccountSnapshot = function (state, rid, unifiedRuler) {
    const row = state.treasuryAccounting && state.treasuryAccounting.mode === 'active' && receivingAccount(state, rid, unifiedRuler);
    const accrued = row === state.player ? 0 : row && row.militaryAccrued;
    return row && Number.isFinite(row.gold) && Number.isFinite(accrued) && accrued >= 0 ?
      { realmId:rid, gold:row.gold, militaryAccrued:accrued,
      available:FB.treasuryAvailable(state, rid) } : null;
  };
  // Low-level conserved transfer. The reviewed funding owner supplies consent.
  FB.treasuryFundingTransfer = function (state, source, recipient, amount) {
    const target = FB.treasuryPublicAccountSnapshot(state, recipient);
    if (!source || !target || !Number.isFinite(amount) || amount <= 0 ||
        target.gold + amount > Number.MAX_SAFE_INTEGER) return false;
    if (source.kind === 'public') {
      const from = FB.treasuryPublicAccountSnapshot(state, source.realmId);
      if (!from || source.realmId === recipient || from.available < amount) return false;
      return FB.treasuryTransfer(state, source.realmId, recipient, amount);
    }
    if (source.kind !== 'private' || source.characterId !== state.player.charId ||
        !Number.isFinite(state.player.gold) || state.player.gold < amount) return false;
    state.player.gold -= amount;
    account(state, recipient).gold += amount;
    return true;
  };
  // A personal payment is explicitly distinct from the recipient realm.
  FB.treasuryPayPrivate = function (state,payer,amount) {
    if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(state.player.gold) ||
        state.player.gold + amount > Number.MAX_SAFE_INTEGER) return false;
    if (payer === 'player' && !FB.treasurySeparated(state,payer)) return true;
    if (!FB.treasuryPublicAccountSnapshot(state,payer) || !FB.treasurySpend(state,payer,amount)) return false;
    state.player.gold += amount;
    return true;
  };
  FB.treasuryPlayerWorksFunds = function (state) {
    if (!preservedOwner(state,'player')) return state.player.gold;
    const reserves = FB.treasuryConstructionReserves(state,FB.treasurySnapshot(state,{openingPlayer:true}));
    return reserves && Number.isFinite(reserves.player) ? Math.max(0,FB.treasuryAvailable(state,'player') - reserves.player) : 0;
  };
  FB.treasuryPlayerWorksSpend = function (state,amount) {
    const funds = FB.treasuryPlayerWorksFunds(state);
    if (!Number.isFinite(amount) || amount < 0 || amount > funds) return false;
    if (preservedOwner(state,'player')) return FB.treasurySpendOptional(state,'player',amount,
      Math.max(0,FB.treasuryAvailable(state,'player') - funds));
    state.player.gold -= amount;
    return true;
  };
  FB.treasuryDynasticBudget = function (state) {
    const tax = FB.playerTaxParts(state), receipts = FB.playerTax(state,tax);
    return {receipts:Math.max(0,receipts),surplus:receipts - FB.buildingBonus(state,'upkeep') -
      (FB.fortUpkeep ? FB.fortUpkeep(state) : 0) - (FB.modifierUpkeep ? FB.modifierUpkeep(state,'gold') : 0) -
      FB.playerGovernmentCosts(state,tax).total - FB.publicOfficeBudget(state,'player')};
  };
  // null denotes an existing non-realm source/sink or prepaid courier escrow.
  // Callers own once-only lifecycle guards; no growing transaction log is kept.
  FB.treasuryTransfer = function (state, payer, recipient, amount, compulsory, personal) {
    if (typeof amount !== 'number' || !isFinite(amount) || amount < 0 || (payer && payer === recipient)) return false;
    const enabled = state.treasuryAccounting && state.treasuryAccounting.mode === 'active';
    const privatePlayer = personal === true && preservedOwner(state,'player');
    const from = payer === 'player' ? privatePlayer ? state.player : account(state, payer) || (!FB.treasurySeparated(state,payer) && state.player) : enabled && account(state, payer);
    const to = recipient === 'player' ? privatePlayer ? state.player : account(state, recipient) || (!FB.treasurySeparated(state,recipient) && state.player) : enabled && account(state, recipient);
    if (payer === 'player' && !from || recipient === 'player' && !to) return false;
    if (enabled && ((payer && payer !== 'player' && !from) ||
        (recipient && recipient !== 'player' && !to))) return false;
    const available = payer === 'player' ? privatePlayer ? Math.max(0,numeric(state.player.gold)) : FB.treasuryAvailable(state, payer) :
      from ? FB.treasuryAvailable(state, payer) : Infinity;
    if (!compulsory && amount > available) return false;
    if (from) from.gold -= amount;
    if (to) to.gold += amount;
    count('counterparty transfers');
    return true;
  };
  FB.treasuryTransferPersonal = function (state,payer,recipient,amount,compulsory) {
    return FB.treasuryTransfer(state,payer,recipient,amount,compulsory,true);
  };
  FB.treasuryCounterparty = function (state, rid) {
    return rid === 'player' || active(state, rid) ? rid : null;
  };
  FB.treasuryCharacterRealm = function (state, cid) {
    if (cid === state.player.charId) return 'player';
    const c = state.chars && state.chars[cid];
    const rid = c && FB.realmIdForRulerCharacter && FB.realmIdForRulerCharacter(state, c);
    return FB.treasuryCounterparty(state, rid);
  };
  FB.treasuryOffer = function (state, rid, amount) {
    return active(state, rid) ? Math.min(positive(amount), FB.treasuryAvailable(state, rid)) : positive(amount);
  };
  FB.treasurySummary = function (state, rid) {
    const row = account(state, rid);
    if (!row) return null;
    return { gold:numeric(row.gold), accrued:positive(row.militaryAccrued),
      available:FB.treasuryAvailable(state, rid), accountingOnly:state.treasuryAccounting.mode !== 'active',
      necessary:positive(row.necessary), reserveTarget:positive(row.reserveTarget),
      distribution:row.lastDistribution ? Object.assign({}, row.lastDistribution) : null, recovering:FB.treasuryRetrenching(state, rid),
      last:row.lastSummary ? Object.assign({}, row.lastSummary) : null };
  };

  // Shared public-government expenses; household and military costs stay separate.
  FB.governmentCostParts = function (revenue, counties, vassals, tier, state) {
    const b = FBDATA.balance, r = positive(revenue);
    if (!FB.station.isLanded(tier, state)) return { revenue:0, administration:0, court:0, total:0 };
    const allowances = b.governmentCourtAllowance;
    const administration = r * b.governmentAdministrationRate + Math.min(
      r * b.governmentScaleRate, (positive(counties) + positive(vassals)) * b.governmentSeatCost);
    const court = r * b.governmentCourtRate + Math.min(r * b.governmentScaleRate,
      allowances[FB.station.realmRank(tier, state)]);
    return { revenue:r, administration:administration, court:court, total:administration + court };
  };
  FB.playerGovernmentCosts = function (state, tax) {
    const p = state.player;
    if (!FB.station.isLanded(p, state)) return FB.governmentCostParts(0, 0, 0, p, state);
    return FB.governmentCostParts(FB.playerTax(state, tax),
      (p.provs || []).length, FB.playerVassals(state).length, p, state);
  };
  function governmentCosts(state, rid, fiscal) {
    return FB.governmentCostParts(numeric(fiscal.income) + numeric(fiscal.duesIn) - numeric(fiscal.duesOut),
      fiscal.counties, fiscal.vassals, { tier:FB.realmRank.tier(state.realms[rid], state), realmId:rid }, state);
  }
  function necessary(fiscal) {
    return positive(fiscal.upkeep) + positive(fiscal.duesOut) + positive(fiscal.government) + positive(fiscal.publicOffices);
  }
  function civilianReserve(fiscal) {
    return FBDATA.balance.realmReserveSeasons * Math.max(necessary(fiscal),
      positive(fiscal.income + (fiscal.duesIn || 0)) * FBDATA.balance.realmReserveRevenueFloor);
  }
  function distributionAccount(state, rid) {
    return rid === 'player' ? account(state, rid) || (!FB.treasurySeparated(state,rid) && state.player) : active(state, rid);
  }
  FB.publicDistributionQuote = function (state, rid, fiscal) {
    const payer = distributionAccount(state, rid);
    const counties = !payer ? [] : rid === 'player' ? (state.player.provs || []).slice() :
      fiscal && fiscal.countyIds ? fiscal.countyIds.slice() : FB.realmHeldCounties(state, rid).slice();
    const government = !payer ? { total:0 } : rid === 'player' ? FB.playerGovernmentCosts(state) :
      fiscal ? governmentCosts(state, rid, fiscal) :
        governmentCosts(state, rid, FB.treasurySnapshot(state).rows[rid] || {});
    const next = payer && positive(payer.distributionNextTurn);
    const eligible = !!(payer && counties.length && (rid !== 'player' || FB.station.isLanded(state.player, state)));
    return { eligible:eligible, counties:counties,
      minimum:Math.max(FBDATA.balance.distributionMinimum, government.total),
      nextTurn:next || 0, ready:eligible && !(next > state.turn),
      available:FB.treasuryAvailable(state, rid) };
  };
  FB.publicDistribution = function (state, rid, amount, fiscal) {
    const q = FB.publicDistributionQuote(state, rid, fiscal);
    if (!q.ready || typeof amount !== 'number' || !isFinite(amount) || amount < q.minimum || amount > q.available) return false;
    if (!FB.treasuryTransfer(state, rid, null, amount)) return false;
    const payer = distributionAccount(state, rid);
    payer.distributionNextTurn = state.turn + FBDATA.balance.distributionCooldownDays;
    payer.lastDistribution = { turn:state.turn, amount:amount, counties:q.counties.length };
    for (const pid of q.counties) FB.addModifier(state, 'public_distribution', pid, { silent:true });
    if (rid === 'player') FB.news(state, FB.msg('news.finance.public_distribution',
      'Public distributions cost {money:amount}; Popular support rises temporarily in {count} counties.',
      { amount:amount, count:q.counties.length }));
    return true;
  };
  /* With work, an empty object the caller keeps, one call does one piece and
     work.open stays true until the last. Nothing may act in between. */
  FB.treasurySurplusYear = function (state, constructionSnapshot, work) {
    if (!state.treasuryAccounting || state.treasuryAccounting.mode !== 'active') return;
    const whole = !work;
    if (whole) work = {};
    if (!work.steps) work.steps = surplusYear(state, constructionSnapshot, whole);
    advance(work, whole);
  };
  function* surplusYear(state, constructionSnapshot, whole) {
    let snapshot = constructionSnapshot;
    if (!snapshot) {
      const context = { accountsOnly:true };
      snapshot = yield* FB.dayPhases.inPieces(whole, function (work) {
        return FB.treasurySnapshot(state, context, work);
      });
      yield;
    }
    count(constructionSnapshot ? 'annual unchanged snapshot reused' : 'annual post-construction snapshot built');
    const reserves = FB.treasuryConstructionReserves(state, snapshot);
    for (const rid of Object.keys(snapshot.rows)) {
      const row = account(state, rid);
      if (!row) continue;
      row.reserveTarget = reserves[rid];
      if (FB.treasuryRetrenching(state, rid)) continue;
      const excess = Math.max(0, FB.treasuryAvailable(state, rid) - reserves[rid]);
      const amount = excess * Math.min(1, Math.max(0, FB.balanceFor(state,rid,'distributionSurplusRate')));
      FB.publicDistribution(state, rid, amount, snapshot.rows[rid]);
    }
  }

  /* One direct-holder pass. Liege receipts never get taxed recursively.
     settlementContext, when given, keeps the settlement quotes for the direct
     readers of this snapshot; discard it before anything is written. With
     accountsOnly its quotes hold no levies. With skipOffices the rows have no
     publicOffices, so they cannot be used for a reserve.
     With work, an empty object the caller keeps, one call reads one piece and
     work.open stays true until the last, which returns the snapshot. The caller
     passes the same context each time and changes nothing in between. */
  FB.treasurySnapshot = function (state, settlementContext, work) {
    const whole = !work;
    if (whole) work = {};
    return measured('fiscal snapshot', function () {
      if (!work.steps) {
        settlementContext = settlementContext || { accountsOnly:true };
        if (!settlementContext.reads) settlementContext.reads = FB.settlementReads();
        work.steps = fiscalSnapshot(state, settlementContext);
      }
      return advance(work, whole);
    });
  };
  /* Run the generator in work.steps to its end, or else to its next yield.
     Only the last piece returns a value. */
  function advance(work, whole) {
    let step;
    do {
      step = work.steps.next();
      work.open = !step.done;
    } while (whole && work.open);
    return step.value;
  }
  // Each yield is a place where the snapshot may wait for the next frame.
  function* fiscalSnapshot(state, settlementContext) {
    const rows = Object.create(null), counties = Object.create(null);
    const realms = state.realms || {}, ids = Object.keys(realms).sort();
    const sovereigns = sovereignIndex(realms, ids), tech = Object.create(null);
    for (const rid of ids) {
      count('realm reads');
      if (!eligible(realms[rid], rid, state) && !(settlementContext.openingPlayer === true &&
          rid === 'player' && realms[rid] && realms[rid].alive)) continue;
      rows[rid] = { tax:0, buildings:0, income:0, duesIn:0, duesOut:0, upkeep:0, counties:0, countyIds:[], vassals:0 };
    }
    for (const pid of Object.keys(state.owner || {})) {
      count('county reads');
      const rid = (state.holder || {})[pid] || state.owner[pid];
      const row = rows[rid];
      counties[pid] = rid;
      if (!row) continue;
      row.counties++; row.countyIds.push(pid);
      count('county tax quotes');
      const records = FB.countyModifierSnapshot(state, pid);
      count('modifier record reads', records.length);
      for (const record of records) {
        const def = FBDATA.modifiers[record.id];
        row.upkeep += positive(def && def.upkeep && def.upkeep.gold);
      }
      const list = (state.buildings || {})[pid] || [];
      for (const raw of list) {
        count('building reads');
        const building = typeof raw === 'string' ? { id:raw } : raw;
        if (!building || building.ruined) continue;
        if (FB.isFortificationBuilding(building.id)) {
          const def = FB.fortLevelDef(typeof raw === 'string' ? FBDATA.forts.legacyLevel : building.level || 0);
          if (def) row.upkeep += typeof raw === 'string' || (building.maintenanceGraceUntil !== undefined &&
            state.turn <= building.maintenanceGraceUntil) ? (FBDATA.forts.legacyUpkeep || 1) : positive(def.upkeep);
        } else {
          const def = FBDATA.buildings[building.id];
          if (!def) continue;
          // Ordinary works are charged to their settlement holder below.
        }
      }
    }
    for (const rid of ids) {
      const row = rows[rid];
      if (!row) continue;
      yield;
      const localFiscal = FB.settlementActorFiscal(state, rid, settlementContext);
      row.buildings = localFiscal.tolls;
      row.upkeep += localFiscal.upkeep;
      row.duesIn += localFiscal.duesIn;
      row.duesOut += localFiscal.duesOut;
      const sovereign = sovereigns[rid];
      if (tech[sovereign] === undefined) {
        count('realm tax bonus quotes');
        tech[sovereign] = FB.techBonus(state, 'tax', sovereign);
      }
      const government = FB.governments.forRealm(state, rid);
      // Economy as data: the realm's tax is its typed tax sources' total.
      const typed = FB.taxSourceRevenue(state, rid, localFiscal.tax, settlementContext, government);
      row.tax = typed.total;
      row.income = FB.governments.call(state, rid, 'revenue', 'realmIncome', {
        tax:row.tax, buildings:row.buildings, technology:tech[sovereign], sources:typed.lines
      }, government);
      const liege = realms[rid].liege;
      if (!liege || liege === rid || (!rows[liege] && liege !== 'player')) continue;
      count('liege edges');
      // Tribute the liege's tax sources assess on this realm.
      if (typed.tributeOut) row.duesOut += typed.tributeOut;
      const contract = FB.feudalContractOf(state, rid);
      const charter = FB.feudalCharterDef(contract.charterId);
      const dues = FB.governments.call(state, rid, 'revenue', 'remittance', { amount:row.tax, share:Math.max(0, numeric(charter.taxShare)), recipientId:liege, kind:'realm' }, government);
      row.duesOut += dues;
      if (rows[liege]) rows[liege].duesIn += dues;
    }
    yield;
    for (const rid of ids) {
      const realm = realms[rid];
      if (realm && realm.alive && rows[realm.liege]) rows[realm.liege].vassals++;
    }
    for (const rid of Object.keys(rows)) {
      const costs = governmentCosts(state, rid, rows[rid]);
      rows[rid].administration = costs.administration;
      rows[rid].court = costs.court;
      rows[rid].government = costs.total;
      if (FB.publicOfficeBudget && !settlementContext.skipOffices) rows[rid].publicOffices = FB.publicOfficeBudget(state, rid, settlementContext);
    }
    return { rows:rows, holders:counties };
  }

  FB.treasuryInitialize = function (state, options) {
    return measured('account repair', function () {
      if (state.treasuryAccounting && state.treasuryAccounting.mode === 'active' &&
          (preservation(state) || state.start && FB.treasuryPreservesStart(state,state.start.rulerRealmId)))
        FB.treasuryValidatePreservation(state);
      const initial = !state.treasuryAccounting || typeof state.treasuryAccounting !== 'object' ||
        Array.isArray(state.treasuryAccounting);
      // Explicit fresh worlds adopt before installing their inventory. Project
      // the adopted crown once here, rather than seed an empty-ledger account.
      const openingPlayer = initial && options && options.adoptedPlayer === true;
      const snapshot = FB.treasurySnapshot(state, { openingPlayer:!!openingPlayer });
      if (initial) state.treasuryAccounting = { version:1, mode:'accounting',
        lastMilitaryTurn:state.turn, pendingPlayer:0 };
      state.treasuryAccounting.pendingPlayer = numeric(state.treasuryAccounting.pendingPlayer);
      if (state.treasuryAccounting.playerFieldVersion !== 1) {
        state.treasuryAccounting.playerFieldVersion = 1;
        state.treasuryAccounting.playerMilitary = 0;
        state.treasuryAccounting.playerMilitaryLast = 0;
        state.treasuryAccounting.lastMilitaryTurn = state.turn;
      }
      state.treasuryAccounting.playerMilitary = positive(state.treasuryAccounting.playerMilitary);
      state.treasuryAccounting.playerMilitaryLast = positive(state.treasuryAccounting.playerMilitaryLast);
      state.player.distributionNextTurn = positive(state.player.distributionNextTurn);
      if (typeof state.treasuryAccounting.lastMilitaryTurn !== 'number' ||
          !isFinite(state.treasuryAccounting.lastMilitaryTurn)) state.treasuryAccounting.lastMilitaryTurn = state.turn;
      for (const rid of Object.keys(snapshot.rows)) {
        const realm = state.realms[rid], fiscal = snapshot.rows[rid];
        const saved = realm.treasury;
        if (preservation(state) && preservation(state).realmId === rid && preservation(state).retirement !== null &&
            (!saved || saved.publicOwnerId === preservation(state).originalRealmId)) continue;
        if (saved && saved.version === 1) {
          saved.gold = numeric(saved.gold);
          saved.militaryAccrued = positive(saved.militaryAccrued);
          saved.distributionNextTurn = positive(saved.distributionNextTurn);
          if (typeof saved.lastSettledSeason !== 'number' || !isFinite(saved.lastSettledSeason)) saved.lastSettledSeason = season(state);
          if (typeof saved.lastRevaluedYear !== 'number' || !isFinite(saved.lastRevaluedYear)) saved.lastRevaluedYear = state.date.year;
          continue;
        }
        const net = fiscal.income + fiscal.duesIn - fiscal.duesOut - fiscal.upkeep - positive(fiscal.government);
        // Only explicit initial/legacy initialization grants opening reserves.
        const floors = FBDATA.balance.aiTreasuryOpeningFloor || [0, 10, 20, 30, 40];
        const seasons = FBDATA.balance.aiTreasuryOpeningSeasons;
        const gold = initial && !deferredFormation(state,rid) ? Math.max(floors[Math.min(4, realm.rank)] || 0,
          Math.max(0, net) * (seasons === undefined ? 2 : positive(seasons))) : 0;
        realm.treasury = empty(state, gold);
        if (preservedOwner(state,rid)) realm.treasury.publicOwnerId = preservation(state).originalRealmId;
        count('accounts initialized');
      }
      const activating = state.treasuryAccounting.mode !== 'active';
      if (activating) {
        const purses = state.armyLogistics && state.armyLogistics.purses || {};
        const floors = FBDATA.balance.aiTreasuryOpeningFloor || [0, 10, 20, 30, 40];
        const periods = FBDATA.balance.aiTreasuryOpeningSeasons;
        for (const rid of Object.keys(snapshot.rows)) {
          const fiscal = snapshot.rows[rid], realm = state.realms[rid];
          const net = fiscal.income + fiscal.duesIn - fiscal.duesOut - fiscal.upkeep - positive(fiscal.government);
          const opening = Math.max(floors[Math.min(4, realm.rank)] || 0,
            Math.max(0, net) * (periods === undefined ? 2 : positive(periods)));
          realm.treasury = empty(state, deferredFormation(state,rid) ? 0 : Math.max(opening, positive(purses[rid] && purses[rid].gold)));
          if (preservedOwner(state,rid)) realm.treasury.publicOwnerId = preservation(state).originalRealmId;
        }
        state.treasuryAccounting.mode = 'active';
        state.treasuryAccounting.pendingPlayer = 0;
        state.treasuryAccounting.lastMilitaryTurn = state.turn;
        state.treasuryAccounting.lastSettledSeason = season(state);
      }
      // Seasonal settlement and the annual surplus pass own these saved
      // targets. A restore keeps them and only fills accounts that lack one.
      for (const rid of Object.keys(snapshot.rows)) {
        const row = account(state, rid), fiscal = snapshot.rows[rid];
        if (row && (activating || !own(row, 'necessary'))) row.necessary = necessary(fiscal);
      }
      const reserves = FB.treasuryConstructionReserves(state, snapshot);
      for (const rid of Object.keys(snapshot.rows)) {
        const row = account(state, rid);
        if (row && (activating || !own(row, 'reserveTarget')))
          row.reserveTarget = reserves ? reserves[rid] : civilianReserve(snapshot.rows[rid]);
      }
      retries.delete(state);
      if (state.armyLogistics) delete state.armyLogistics.purses;
      if (openingPlayer && state.realms.player && state.realms.player.treasury &&
          !FB.treasurySeparated(state, 'player')) {
        state.player.gold = state.realms.player.treasury.gold;
        delete state.realms.player.treasury;
      }
      if (FB.armyProducerSnapshot) FB.armyProducerSnapshot(state);
      return snapshot;
    });
  };

  FB.treasurySpend = function (state, rid, amount) {
    const row = account(state, rid);
    if (!row || state.treasuryAccounting.mode !== 'active' || !isFinite(amount) || amount < 0 ||
        amount > FB.treasuryAvailable(state, rid)) return false;
    row.gold -= amount;
    return true;
  };
  // One reviewed public purchase can include a sink cost and a real seller.
  // Debit their quoted sum once so an exactly funded purchase cannot fail on
  // rounding between two independently checked subtractions. No overdraft.
  FB.treasuryPurchase = function (state, payer, recipient, spent, payment) {
    const from = FB.treasuryPublicAccountSnapshot(state, payer),
      to = FB.treasuryPublicAccountSnapshot(state, recipient), total = spent + payment;
    if (payer === recipient || !from || !to || !Number.isFinite(spent) || spent < 0 ||
        !Number.isFinite(payment) || payment < 0 || !Number.isFinite(total) ||
        total > from.available || !Number.isFinite(to.gold + payment) ||
        to.gold + payment > Number.MAX_SAFE_INTEGER) return false;
    account(state, payer).gold -= total;
    account(state, recipient).gold += payment;
    count('counterparty transfers');
    return true;
  };
  /* Recurring civilian balance: receipts minus dues paid, upkeep and government,
     excluding temporary field costs. Reads a fiscal snapshot row when supplied,
     otherwise the last settled season; null before any settlement. */
  FB.treasuryCivilianNet = function (state, rid, fiscal) {
    const row = account(state, rid);
    const f = fiscal || (row && row.lastSummary);
    if (!row || !f) return null;
    return numeric(f.income) + numeric(f.duesIn) - numeric(f.duesOut) -
      numeric(f.upkeep) - positive(f.government);
  };
  // In debt with a recurring civilian deficit: new upkeep is refused and walls decay.
  FB.treasuryInsolvent = function (state, rid) {
    const row = active(state, rid), net = FB.treasuryCivilianNet(state, rid);
    return !!(row && net !== null && net < 0 && numeric(row.gold) - positive(row.militaryAccrued) < 0);
  };
  /* New permanent upkeep must leave the recurring civilian balance nonnegative.
     Before a realm's first settlement only positive coin is required.
     Inactive accounting keeps the legacy unchecked behavior. */
  FB.treasuryUpkeepAffordable = function (state, rid, added, fiscal) {
    if (!active(state, rid)) return true;
    const net = FB.treasuryCivilianNet(state, rid, fiscal);
    return (net === null || net - positive(added) >= 0) && FB.treasuryAvailable(state, rid) > 0;
  };
  FB.treasuryRetrenching = function (state, rid) {
    const row = active(state, rid);
    return !!(row && row.recoverUntil > state.turn);
  };
  FB.treasuryRetryReady = function (state, rid, purpose) {
    if (!active(state, rid)) return true;
    const cache = retries.get(state), old = cache && cache[rid + ':' + purpose];
    if (!old || old.turn <= state.turn || old.revision !== FB.militaryInputRevision ||
        FB.treasuryAvailable(state, rid) >= old.required) return true;
    count('affordability retries skipped');
    return false;
  };
  function reject(state, rid, purpose, required) {
    let cache = retries.get(state);
    if (!cache) { cache = Object.create(null); retries.set(state, cache); }
    cache[rid + ':' + purpose] = { required:required, revision:FB.militaryInputRevision,
      turn:state.turn + (FBDATA.balance.aiTreasuryRetryDays || 7) };
    count('military commitments rejected');
    return false;
  }
  function hostCommitment(state, host, batch) {
    const before = batch.costs[host.realm] || 0;
    accrueHost(state, host, batch);
    return (batch.costs[host.realm] - before) * 180 + FB.armyProvisionCommitment(state, host, 2);
  }
  function policyRealm(state, policy, rid) {
    if (!policy.pending || !policy.pending[rid]) return;
    measured('military commitments', function () {
      for (const host of policy.pending[rid]) {
        const cost = hostCommitment(state, host, policy.batch);
        policy.hosts[host.id] = cost;
        policy.totals[rid] = (policy.totals[rid] || 0) + cost;
      }
      delete policy.pending[rid];
      count('commitment realms quoted');
    });
  }
  FB.treasuryMilitaryPolicy = function (state, lazy) {
    if (!state.treasuryAccounting || state.treasuryAccounting.mode !== 'active') return null;
    return measured('military commitments', function () {
      const policy = { totals:Object.create(null), hosts:Object.create(null), pending:Object.create(null),
        batch:{ costs:Object.create(null), prices:Object.create(null), baskets:Object.create(null) } };
      for (const host of state.armies || []) {
        if (host.rebellionId || !account(state, host.realm)) continue;
        (policy.pending[host.realm] || (policy.pending[host.realm] = [])).push(host);
      }
      if (!lazy) for (const rid of Object.keys(policy.pending)) policyRealm(state, policy, rid);
      return policy;
    });
  };
  // No levy purchase fee: reserve the projected commitment, then actual daily
  // food and non-food accrual spend it. Update the phase totals on acceptance.
  FB.treasuryApproveHost = function (state, host, policy, defending, purpose) {
    const row = active(state, host.realm);
    if (!row || !policy) return true;
    policyRealm(state, policy, host.realm);
    const cost = hostCommitment(state, host, policy.batch);
    const old = policy.hosts[host.id] || 0;
    const total = Math.max(0, (policy.totals[host.realm] || 0) - old) + cost;
    const required = total + (defending ? 0 : positive(row.necessary));
    if (!isFinite(required) || required < 0) return reject(state, host.realm, purpose, Infinity);
    if (required > FB.treasuryAvailable(state, host.realm)) return reject(state, host.realm, purpose, required);
    policy.totals[host.realm] = total; policy.hosts[host.id] = cost;
    count('military commitments accepted');
    return true;
  };
  FB.treasuryFundReplacement = function (state, rid, classId, men, policy) {
    const row = active(state, rid);
    if (!row) return true;
    if (policy) policyRealm(state, policy, rid);
    const def = FBDATA.unitClasses[classId], realm = state.realms[rid];
    if (!def || !def.professional || typeof men !== 'number' || !isFinite(men) || men <= 0) return false;
    const days = def.replaceDays || FBDATA.balance.cohortReplaceDays || 120;
    const base = men / 100 * positive(def.upkeepPer100) *
      (FBDATA.balance.reinforcementPremiumMult || 1) * days / 90;
    const cost = FB.marketCostQuote ? FB.marketCostQuote(state, base, def.basket, realm.capital) : base;
    const reserve = positive(row.necessary) + (policy && policy.totals[rid] || 0);
    if (!FB.treasurySpendOptional(state, rid, cost, reserve)) return reject(state, rid, 'replacement', cost + reserve);
    return true;
  };
  // Annual optional-spending policy: one fiscal pass and one host pass.
  // This projection never commits accrual or assumes future tax receipts.
  FB.treasuryConstructionReserves = function (state, snapshot) {
    if (!state.treasuryAccounting || state.treasuryAccounting.mode !== 'active') return null;
    return measured('construction reserves', function () {
      const fiscal = (snapshot || FB.treasurySnapshot(state)).rows, reserves = Object.create(null);
      const batch = { costs:Object.create(null), prices:Object.create(null), baskets:Object.create(null) };
      for (const rid of Object.keys(fiscal)) reserves[rid] = civilianReserve(fiscal[rid]);
      for (const host of state.armies || []) {
        if (host.rebellionId || !account(state, host.realm)) continue;
        accrueHost(state, host, batch);
        // Active hosts receive two seasons of food cover, plus initial refill.
        reserves[host.realm] += FB.armyProvisionCommitment(state, host, 2);
      }
      for (const rid of Object.keys(batch.costs)) reserves[rid] += batch.costs[rid] * 180;
      return reserves;
    });
  };
  FB.treasurySpendOptional = function (state, rid, amount, reserve) {
    if (typeof amount !== 'number' || !isFinite(amount) || amount < 0 ||
        typeof reserve !== 'number' || !isFinite(reserve) || reserve < 0 ||
        amount + reserve > FB.treasuryAvailable(state, rid)) {
      count('optional purchases rejected');
      return false;
    }
    const paid = FB.treasurySpend(state, rid, amount);
    if (paid) count('optional purchases paid');
    return paid;
  };
  FB.treasuryCredit = function (state, rid, amount, unifiedRuler) {
    const row = receivingAccount(state, rid, unifiedRuler);
    if (!row || !state.treasuryAccounting || state.treasuryAccounting.mode !== 'active' || !isFinite(amount) || amount < 0) return false;
    row.gold += amount;
    return true;
  };

  // A household purchase can settle several original public payees. Preflight
  // every account and debit the combined price once, including fractional fees.
  FB.treasuryHouseholdPurchase = function (state, payments, price, unifiedRuler) {
    if (!Array.isArray(payments) || !Number.isFinite(price) || price < 0) return false;
    const credits = Object.create(null);
    let total = price;
    for (const payment of payments) {
      if (!payment || typeof payment.realmId !== 'string' || !Number.isFinite(payment.amount) || payment.amount < 0 ||
          !FB.treasuryPublicAccountSnapshot(state, payment.realmId, unifiedRuler)) return false;
      credits[payment.realmId] = (credits[payment.realmId] || 0) + payment.amount;
      total += payment.amount;
    }
    if (!Number.isFinite(total) || !Number.isFinite(state.player.gold) || total > state.player.gold ||
        Object.keys(credits).some(function (rid) {
          const closing = receivingAccount(state, rid, unifiedRuler).gold + credits[rid];
          return !Number.isFinite(closing) || Math.abs(closing) > Number.MAX_SAFE_INTEGER;
        })) return false;
    state.player.gold -= total;
    Object.keys(credits).forEach(function (rid) { receivingAccount(state, rid, unifiedRuler).gold += credits[rid]; });
    if (payments.length) count('counterparty transfers', payments.length);
    return true;
  };

  /* Systems loaded later add what they do once the accounts are settled:
     functions of the state, run in the order they were added. They do not run
     when there was nothing to settle. */
  FB.treasurySeasonParts = [];
  /* FB.treasurySeason(state, playerTax) settles the whole season at once and
     returns whether it did. With work, an empty object the caller keeps, it does
     one piece a call: work.open stays true until the last piece. Nothing outside
     may act on the campaign in between. */
  FB.treasurySeason = function (state, playerTax, work) {
    const whole = !work;
    if (whole) work = {};
    if (!work.steps) {
      if (!state.treasuryAccounting) { FB.treasuryInitialize(state); return false; }
      const period = season(state);
      if (state.treasuryAccounting.lastSettledSeason === period) return false;
      work.steps = settleSeason(state, playerTax, period, whole);
    }
    return measured('seasonal settlement', function () { return advance(work, whole); });
  };
  function* settleSeason(state, playerTax, period, whole) {
    const snapshot = yield* settleAccounts(state, playerTax, period, whole);
    yield;
    if (FB.publicOfficeSettle) FB.publicOfficeSettle(state, snapshot, period, false);
    yield;
    yield* FB.dayPhases.inPieces(whole, function (work) { return FB.settlementLordshipSeason(state, period, work); });
    for (const part of FB.treasurySeasonParts) {
      yield;
      part(state);
    }
    return true;
  }
  function* settleAccounts(state, playerTax, period, whole) {
    // No fiscal inputs change between the county snapshot and baron credits.
    // Discard this detached context before grants or construction can run.
    const settlementContext = { accountsOnly:true };
    const snapshot = yield* FB.dayPhases.inPieces(whole, function (work) {
      return FB.treasurySnapshot(state, settlementContext, work);
    });
    FB.settleBaronyAccounts(state, period, settlementContext);
    // Mirror the existing player's liege deduction without changing player cash.
    const liege = state.player && state.player.liege;
    if (playerTax && snapshot.rows[liege]) {
      const fiscal = snapshot.rows[liege];
      fiscal.duesIn += positive(-(playerTax.countyLiege || 0));
      const costs = governmentCosts(state, liege, fiscal);
      fiscal.administration = costs.administration; fiscal.court = costs.court;
      fiscal.government = costs.total;
    }
    const reserves = FB.treasuryConstructionReserves(state, snapshot);
    if (state.treasuryAccounting.playerMilitary) {
      state.treasuryAccounting.playerMilitaryLast = state.treasuryAccounting.playerMilitary;
      state.treasuryAccounting.playerMilitary = 0;
    } else state.treasuryAccounting.playerMilitaryLast = 0;
    for (const rid of Object.keys(snapshot.rows)) {
      const fiscal = snapshot.rows[rid], realm = state.realms[rid];
      if (preservation(state) && preservation(state).realmId === rid && preservation(state).retirement !== null &&
          (!realm.treasury || realm.treasury.publicOwnerId === preservation(state).originalRealmId)) continue;
      if (!realm.treasury) realm.treasury = empty(state, 0);
      const row = account(state, rid);
      if (!row || row.lastSettledSeason >= period) continue;
      const opening = row.gold, military = positive(row.militaryAccrued);
      row.gold += fiscal.income + fiscal.duesIn - fiscal.duesOut - fiscal.upkeep - positive(fiscal.government) - military;
      row.militaryAccrued = 0;
      row.lastSettledSeason = period;
      row.lastSummary = { period:period, opening:opening, income:fiscal.income,
        duesIn:fiscal.duesIn, duesOut:fiscal.duesOut, upkeep:fiscal.upkeep,
        administration:fiscal.administration, court:fiscal.court,
        government:fiscal.government, military:military, closing:row.gold };
      row.necessary = necessary(fiscal);
      row.reserveTarget = reserves ? reserves[rid] : civilianReserve(fiscal);
      row.shortfallSeasons = row.gold <= 0 && military > 0 ? Math.min(2, positive(row.shortfallSeasons) + 1) : 0;
      if (row.shortfallSeasons >= 2) row.recoverUntil = state.turn + 90;
      count('accounts settled');
    }
    state.treasuryAccounting.lastSettledSeason = period;
    return snapshot;
  }

  // The existing player fiscal calculation has exactly one public settlement.
  FB.treasuryDynasticSeason = function (state,amount,taxParts) {
    if (!preservedOwner(state,'player')) return false;
    if (!Number.isFinite(amount)) throw new Error(FB.T('Invalid adopted public treasury provenance.'));
    const row = account(state,'player'), period = season(state);
    if (!row) throw new Error(FB.T('Invalid adopted public treasury provenance.'));
    if (row.lastSettledSeason >= period) return true;
    const opening = row.gold, military = positive(row.militaryAccrued);
    row.gold += amount - military;
    row.militaryAccrued = 0;
    row.lastSettledSeason = period;
    const income = taxParts ? FB.playerTax(state,taxParts) : 0, government = FB.playerGovernmentCosts(state,taxParts);
    const upkeep = income - amount - government.total, duesOut = taxParts ?
      positive(-taxParts.countyLiege) + positive(taxParts.settlementDues) : 0;
    row.lastSummary = {period:period,opening:opening,income:income + duesOut - (taxParts ? taxParts.dues : 0),
      duesIn:taxParts ? taxParts.dues : 0,duesOut:duesOut,upkeep:upkeep,
      administration:government.administration,court:government.court,government:government.total,
      net:amount,military:military,closing:row.gold};
    row.necessary = positive(upkeep) + duesOut + government.total + FB.publicOfficeBudget(state,'player');
    return true;
  };

  // Called from the existing supply pass; payer totals commit after every host.
  FB.treasuryMilitaryBatch = function (state) {
    const data = state.treasuryAccounting;
    if (!data || data.lastMilitaryTurn === state.turn) return null;
    return { costs:Object.create(null), prices:Object.create(null), baskets:Object.create(null) };
  };
  FB.treasuryAccrueHost = function (state, host, batch) {
    if (!batch || host.rebellionId || (host.realm !== 'player' && !account(state, host.realm))) return;
    const timing = FB.game && FB.game._fastForwardTiming;
    const entry = timing && timing.enter('Treasury: military host quote');
    try { accrueHost(state, host, batch); }
    finally { if (timing) timing.leave(entry); }
  };
  function accrueHost(state, host, batch) {
    const parts = FB.hostFieldUpkeepParts(state, host, batch);
    batch.costs[host.realm] = (batch.costs[host.realm] || 0) + parts.total / 90;
    if (host.realm === 'player') {
      batch.playerMercs = (batch.playerMercs || 0) +
        FB.unitRoleMen(FB.hostUnits(host), 'mercenary');
    }
  }
  /* Economy as data: typed taxes and levies. A pure check of the revenue keys
     of a composed balance table (data/tax_sources.js) against the market
     goods. */
  FB.revenueBalanceFaults = function (table, goods) {
    const out = FB.balanceLayers.rangeFaults(table, { castellanyRent:{ min:0, max:100000 },
      extraordinaryLevyEstatesConsent:{ min:0, max:1 } });
    if (!table) return out;
    if (FB.fiscalCrisisConsequenceFaults)
      out.push.apply(out, FB.fiscalCrisisConsequenceFaults(table.fiscalCrisisConsequences));
    function known(id) { return !!goods && Object.prototype.hasOwnProperty.call(goods, id); }
    const list = table.hostUpkeepPricedGoods;
    if (list !== undefined && (!Array.isArray(list) || list.length > 32 ||
        list.some(function (id) { return !known(id); }))) {
      out.push(FB.T('Balance key {key} must list known market goods.', { key:'hostUpkeepPricedGoods' }));
    }
    const basket = table.hostUpkeepBaseBasket;
    if (basket !== undefined && (!basket || typeof basket !== 'object' || Array.isArray(basket) ||
        Object.keys(basket).some(function (id) {
          const value = basket[id];
          return !known(id) || typeof value !== 'number' || !isFinite(value) || value < 0;
        }))) {
      out.push(FB.T('Balance key {key} must map known market goods to shares of zero or more.',
        { key:'hostUpkeepBaseBasket' }));
    }
    ['fiscalCrisisRevocationCustoms', 'fiscalCrisisRecruitCustoms'].forEach(function (key) {
      const ids = table[key];
      if (ids !== undefined && (!Array.isArray(ids) || ids.length > 32 ||
          ids.some(function (id) { return typeof id !== 'string' || !id; }))) {
        out.push(FB.T('Balance key {key} must list event custom ids.', { key:key }));
      }
    });
    return out;
  };

  /* ===== Economy as data: typed taxes and levies =====
     FBDATA.taxSources rows say how a realm assesses its seasonal tax. One
     table per realm, compiled from the rows its government form, culture,
     faith and era admit, feeds the AI fiscal snapshot (FB.treasurySnapshot),
     a direct vassal's dues (FB.vassalTaxContribution) and the player's tax
     (FB.playerTaxParts), so player and AI totals come from the same rows.
     The compiled catalogue is rebuilt only when a mod replaces either table;
     a realm's table is cached by the identity fields some row reads, so the
     default row, which reads none, is one shared table. The default row is
     the customary settlement assessment at rate 1: its line is the
     customary tax itself, and the total starts from the first line, so the
     default total is exactly the customary tax.
     FBDATA.extraordinaryLevies rows are one-off collections a ruler imposes
     (FB.imposeExtraordinaryLevy, reached through the extraordinary_levy deed
     routine operation in js/actions.js). The only saved state is
     state.extraordinaryLevies[realm][levy] = { start, end } while a levy's
     support cost lasts. */
  FB.msg('news.fiscal.levy', 'Extraordinary taxes bring in {money:amount}.');
  const TAX_BASES = {
    /* The customary settlement assessment (FB.settlementActorFiscal):
       development, settlements and population at the county tax rates. */
    development:{ assessment:true, amount:function (q) { return q.customary; } },
    /* Thousands of people in the counties the realm holds directly. */
    population:{ amount:function (q) { return taxPeople(q, null); } },
    /* Thousands of people there of the row's faith or culture community. */
    community:{ community:true, amount:function (q, entry) { return taxPeople(q, entry); } },
    /* Goods carried into and out of those counties last season. */
    market_flow:{ amount:function (q) { return taxMarketFlow(q.state, q.rid); } },
    /* One for each county the realm holds directly. */
    land:{ amount:function (q) { return FB.realmHeldCounties(q.state, q.rid).length; } },
    /* The customary assessment of the realm's direct subjects. A subject
       pays its liege's tribute rate on its own customary assessment. */
    tribute:{ subjects:true, amount:function (q) { return taxSubjectAssessment(q); } }
  };
  // A community row may compare the collector's faith with each community's.
  const HOLDER_FAITH = {
    same:function (holder, faith) { return faith === holder; },
    other:function (holder, faith) { return faith !== holder; }
  };
  const TAX_SOURCE_FIELDS = { name:true, basis:true, rate:true, community:true, eligibility:true,
    standing:true, support:true, collectionCost:true };
  const LEVY_FIELDS = { name:true, days:true, yield:true, standing:true, support:true, consent:true,
    eligibility:true };
  const COMMUNITY_FIELDS = { faith:true, culture:true };
  /* Each eligibility list names the catalogue its ids belong to. */
  const ELIGIBILITY_LISTS = { governmentForms:'governmentForms', cultures:'cultures', faiths:'religions',
    eras:'eras' };
  /* Consent a levy may need: the first blocker, or null. Only the player's
     council and Estates give consent. */
  const LEVY_CONSENT = {
    council:function (state) { return FB.councilConsentReason ? FB.councilConsentReason(state) : null; },
    estates:function (state) {
      if (!FB.parliamentActive || !FB.parliamentActive(state)) return null;
      const chance = FB.parliamentVoteChance(state);
      const needed = FB.balanceFor(state, 'player', 'extraordinaryLevyEstatesConsent');
      return chance < needed ? FB.T('The {term:estates.title} will not consent: their vote chance is {chance}%, below the {needed}% this needs.',
        { chance:Math.round(chance * 100), needed:Math.round(needed * 100) }) : null;
    }
  };
  function taxList(value) { return Array.isArray(value) && value.length ? value : null; }
  function taxRule(row) {
    const e = row.eligibility && typeof row.eligibility === 'object' ? row.eligibility : {};
    return { forms:taxList(e.governmentForms), cultures:taxList(e.cultures), faiths:taxList(e.faiths),
      eras:taxList(e.eras), holderFaith:own(HOLDER_FAITH, e.holderFaith) ? HOLDER_FAITH[e.holderFaith] : null };
  }
  let taxCatalogue = null;
  function compiledTaxes() {
    const sources = FBDATA.taxSources || {}, levies = FBDATA.extraordinaryLevies || {};
    if (taxCatalogue && taxCatalogue.sources === sources && taxCatalogue.levies === levies) return taxCatalogue;
    const c = { sources:sources, levies:levies, rows:[], levyRows:Object.create(null),
      needs:{ form:false, culture:false, faith:false, era:false },
      support:false, standing:false, tribute:false, levySupport:false, tables:new WeakMap() };
    for (const id of Object.keys(sources)) {
      const row = sources[id];
      if (!row || typeof row !== 'object' || !own(TAX_BASES, row.basis)) continue;
      const rule = taxRule(row), community = row.community && typeof row.community === 'object' ? row.community : {};
      if (rule.forms) c.needs.form = true;
      if (rule.cultures) c.needs.culture = true;
      if (rule.faiths || rule.holderFaith) c.needs.faith = true;
      if (rule.eras) c.needs.era = true;
      const entry = { id:id, base:TAX_BASES[row.basis], rule:rule, rate:numeric(row.rate),
        keep:row.collectionCost ? 1 - numeric(row.collectionCost) : 1,
        faith:typeof community.faith === 'string' ? community.faith : null,
        culture:typeof community.culture === 'string' ? community.culture : null,
        standing:numeric(row.standing), support:numeric(row.support) };
      if (entry.support) c.support = true;
      if (entry.standing) c.standing = true;
      if (entry.base.subjects) c.tribute = true;
      c.rows.push(entry);
    }
    for (const id of Object.keys(levies)) {
      const row = levies[id];
      if (!row || typeof row !== 'object') continue;
      c.levyRows[id] = { row:row, rule:taxRule(row), support:numeric(row.support) };
      if (c.levyRows[id].support) c.levySupport = true;
    }
    taxCatalogue = c;
    return c;
  }
  function taxIdentity(state, rid, needs, form) {
    if (!needs.form && !needs.culture && !needs.faith && !needs.era) return null;
    const government = needs.form ? form || FB.governments.forRealm(state, rid) : null;
    return { form:government ? government.id : null,
      culture:needs.culture ? FB.realmCultureId(state, rid) : null,
      faith:needs.faith ? FB.realmReligionId(state, rid) : null,
      era:needs.era ? FB.campaignEra(state) : null };
  }
  function taxAdmits(rule, who) {
    return (!rule.forms || !!who && rule.forms.indexOf(who.form) >= 0) &&
      (!rule.cultures || !!who && rule.cultures.indexOf(who.culture) >= 0) &&
      (!rule.faiths || !!who && rule.faiths.indexOf(who.faith) >= 0) &&
      (!rule.eras || !!who && rule.eras.indexOf(who.era) >= 0);
  }
  function realmTaxTable(state, rid, c, form) {
    const who = taxIdentity(state, rid, c.needs, form);
    const key = who ? who.form + '|' + who.culture + '|' + who.faith + '|' + who.era : '';
    let tables = c.tables.get(state);
    if (!tables) { tables = Object.create(null); c.tables.set(state, tables); }
    if (tables[key]) return tables[key];
    const table = { entries:[], standing:0, support:0, community:[], tributeRate:0 };
    for (const row of c.rows) {
      if (!taxAdmits(row.rule, who)) continue;
      const entry = { id:row.id, base:row.base, rate:row.rate, keep:row.keep, faith:row.faith,
        culture:row.culture, holderFaith:row.rule.holderFaith, holder:who ? who.faith : null,
        support:row.support };
      table.entries.push(entry);
      table.standing += row.standing;
      if (row.support && row.base.community) table.community.push(entry);
      else table.support += row.support;
      if (row.base.subjects) table.tributeRate += row.rate;
    }
    return (tables[key] = table);
  }
  function taxCommunityMatches(entry, community) {
    return (!entry.faith || community.religion === entry.faith) &&
      (!entry.culture || community.culture === entry.culture) &&
      (!entry.holderFaith || entry.holderFaith(entry.holder, community.religion));
  }
  function taxPeople(q, entry) {
    let sum = 0;
    for (const pid of FB.realmHeldCounties(q.state, q.rid)) {
      for (const community of FB.countyCommunities(q.state, pid)) {
        if (!entry || taxCommunityMatches(entry, community)) sum += community.count;
      }
    }
    return sum / 1000;
  }
  function taxMarketFlow(state, rid) {
    const counties = state.market && state.market.counties;
    let sum = 0;
    if (!counties) return sum;
    for (const pid of FB.realmHeldCounties(state, rid)) {
      const record = own(counties, pid) ? counties[pid] : null, flow = Array.isArray(record) ? record[2] : null;
      if (Array.isArray(flow)) for (const amount of flow) sum += Math.abs(numeric(amount));
    }
    return sum;
  }
  function taxSubjectAssessment(q) {
    let sum = 0;
    q.context = q.context || {};
    for (const vid of FB.realmDirectVassals(q.state, q.rid))
      sum += FB.settlementActorFiscal(q.state, vid, q.context).tax;
    return sum;
  }
  /* A realm's seasonal tax by source. customary is the realm's customary
     settlement assessment, FB.settlementActorFiscal(...).tax; context, when
     given, shares that call's settlement quotes. Returns the total, one line
     per admitted source ({ id, amount, share }, share being the line's part
     of the customary assessment) and the tribute the realm owes its liege. */
  FB.taxSourceRevenue = function (state, rid, customary, context, form) {
    const c = compiledTaxes(), table = realmTaxTable(state, rid, c, form);
    const q = { state:state, rid:rid, customary:customary, context:context }, lines = [];
    let total = 0;
    for (let i = 0; i < table.entries.length; i++) {
      const entry = table.entries[i];
      let amount = entry.base.amount(q, entry) * entry.rate;
      if (entry.keep !== 1) amount *= entry.keep;
      lines.push({ id:entry.id, amount:amount, share:entry.base.assessment ? entry.rate * entry.keep : 0 });
      total = i ? total + amount : amount;
    }
    let tributeOut = 0;
    if (c.tribute) {
      const realm = state.realms && state.realms[rid], liege = realm && realm.liege;
      const lord = liege && liege !== rid && state.realms[liege];
      if (lord && lord.alive) tributeOut = customary * realmTaxTable(state, liege, c).tributeRate;
    }
    return { total:total, lines:lines, tributeOut:tributeOut };
  };
  /* The support a county's direct holder's tax sources and extraordinary
     levies add to its popular support (js/fiscal.js adds it to the fiscal
     crisis cost). A community row weighs its support by that community's
     share of the county. Zero at once unless some row costs support. */
  FB.taxSourceSupport = function (state, pid) {
    const c = compiledTaxes(), levies = c.levySupport ? state.extraordinaryLevies : null;
    if (!c.support && !levies) return 0;
    const rid = state.holder && state.holder[pid], realm = rid && state.realms && state.realms[rid];
    if (!realm || !realm.alive) return 0;
    let total = 0;
    if (c.support) {
      const table = realmTaxTable(state, rid, c);
      total += table.support;
      if (table.community.length) {
        const communities = FB.countyCommunities(state, pid);
        let all = 0;
        for (const community of communities) all += community.count;
        if (all > 0) for (const entry of table.community) {
          let part = 0;
          for (const community of communities) if (taxCommunityMatches(entry, community)) part += community.count;
          total += entry.support * part / all;
        }
      }
    }
    const active = levies && own(levies, rid) ? levies[rid] : null;
    if (active) for (const id of Object.keys(active)) {
      const record = active[id];
      if (record && state.turn < record.end && c.levyRows[id]) total += c.levyRows[id].support;
    }
    return total;
  };
  /* The Standing the player's own tax sources cost with each direct vassal
     (js/fiscal.js adds it to the fiscal crisis cost). */
  FB.taxSourceStanding = function (state, rid) {
    const c = compiledTaxes();
    if (!c.standing) return 0;
    const realm = state.realms && state.realms[rid];
    if (!realm || rid === 'player' || realm.liege !== 'player' || !FB.station.isLanded(state.player, state)) return 0;
    return realmTaxTable(state, 'player', c).standing;
  };
  /* A pure check of the tax source and extraordinary levy tables of a
     composed catalogue (data, FBDATA by default). */
  FB.taxSourceFaults = function (data) {
    data = data || FBDATA;
    const out = [];
    function plain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
    function number(value, low, high) { return typeof value === 'number' && isFinite(value) && value >= low && value <= high; }
    function fields(value, allowed, path) {
      for (const key of Object.keys(value)) {
        if (!own(allowed, key)) out.push(FB.T('{path}.{field} is not recognized.', { path:path, field:key }));
      }
    }
    function eligibility(value, path, community) {
      if (value === undefined) return;
      if (!plain(value)) { out.push(FB.T('{path} must be an object.', { path:path })); return; }
      for (const key of Object.keys(value)) {
        if (own(ELIGIBILITY_LISTS, key)) {
          const known = data[ELIGIBILITY_LISTS[key]] || {}, ids = value[key];
          if (!Array.isArray(ids) || !ids.length || ids.length > 64 || ids.some(function (id, i) {
            return typeof id !== 'string' || !own(known, id) || ids.indexOf(id) !== i;
          })) out.push(FB.T('{path}.{field} must list known ids, each once.', { path:path, field:key }));
        } else if (key === 'holderFaith') {
          if (!community || !own(HOLDER_FAITH, value[key]))
            out.push(FB.T('{path}.holderFaith must be same or other, and only on a community basis.', { path:path }));
        } else out.push(FB.T('{path}.{field} is not recognized.', { path:path, field:key }));
      }
    }
    function common(row, path) {
      if (typeof row.name !== 'string' || !row.name.trim() || row.name.length > 120)
        out.push(FB.T('{path}.name needs a name of at most 120 characters.', { path:path }));
      if (row.standing !== undefined && !number(row.standing, -100, 100))
        out.push(FB.T('{path}.standing must be a number from -100 to 100.', { path:path }));
      if (row.support !== undefined && !number(row.support, -100, 100))
        out.push(FB.T('{path}.support must be a number from -100 to 100.', { path:path }));
    }
    function table(value, path, limit) {
      if (value === undefined) return [];
      if (plain(value) && Object.keys(value).length <= limit) return Object.keys(value);
      out.push(FB.T('{path} must be an object of at most {count} rows keyed by id.', { path:path, count:limit }));
      return [];
    }
    function row(value, path, id) {
      if (!/^[a-z][a-z0-9_]*$/.test(id)) out.push(FB.T('{path} needs a lowercase id.', { path:path }));
      if (plain(value)) return true;
      out.push(FB.T('{path} must be an object.', { path:path }));
      return false;
    }
    const sources = data.taxSources, levies = data.extraordinaryLevies;
    for (const id of table(sources, 'taxSources', 256)) {
      const source = sources[id], path = 'taxSources.' + id;
      if (!row(source, path, id)) continue;
      fields(source, TAX_SOURCE_FIELDS, path);
      common(source, path);
      if (!own(TAX_BASES, source.basis)) out.push(FB.T('{path}.basis is not a known basis.', { path:path }));
      if (!number(source.rate, 0, 1000)) out.push(FB.T('{path}.rate must be a number from 0 to 1000.', { path:path }));
      if (source.collectionCost !== undefined && !number(source.collectionCost, 0, 0.95))
        out.push(FB.T('{path}.collectionCost must be a number from 0 to 0.95.', { path:path }));
      const communityBasis = own(TAX_BASES, source.basis) && !!TAX_BASES[source.basis].community;
      if (communityBasis !== (source.community !== undefined)) {
        out.push(FB.T('{path}.community is needed by a community basis and by no other.', { path:path }));
      } else if (communityBasis) {
        const community = source.community;
        if (!plain(community) || !Object.keys(community).length) {
          out.push(FB.T('{path}.community must name a faith or a culture.', { path:path }));
        } else {
          fields(community, COMMUNITY_FIELDS, path + '.community');
          if (community.faith !== undefined && !own(data.religions || {}, community.faith))
            out.push(FB.T('{path}.community.faith is not a known faith.', { path:path }));
          if (community.culture !== undefined && !own(data.cultures || {}, community.culture))
            out.push(FB.T('{path}.community.culture is not a known culture.', { path:path }));
        }
      }
      eligibility(source.eligibility, path + '.eligibility', communityBasis);
    }
    for (const id of table(levies, 'extraordinaryLevies', 64)) {
      const levy = levies[id], path = 'extraordinaryLevies.' + id;
      if (!row(levy, path, id)) continue;
      fields(levy, LEVY_FIELDS, path);
      common(levy, path);
      if (!Number.isSafeInteger(levy.days) || levy.days < 1 || levy.days > 3600)
        out.push(FB.T('{path}.days must be a whole number from 1 to 3600.', { path:path }));
      if (!number(levy.yield, 0, 20) || !(levy.yield > 0))
        out.push(FB.T('{path}.yield must be a number above 0 and at most 20.', { path:path }));
      if (levy.consent !== undefined && !own(LEVY_CONSENT, levy.consent))
        out.push(FB.T('{path}.consent is not a known consent.', { path:path }));
      eligibility(levy.eligibility, path + '.eligibility', false);
    }
    return out;
  };
  /* Extraordinary levies. A quote is the reviewed terms of one levy for one
     realm: what it collects now (yield times the realm's seasonal tax from
     its sources), for how long its support cost lasts, and the first
     blocker, if any (reason). */
  function levyRecord(state, rid, id) {
    const all = state.extraordinaryLevies, realm = all && own(all, rid) ? all[rid] : null;
    return realm && own(realm, id) ? realm[id] : null;
  }
  FB.extraordinaryLevyQuote = function (state, rid, id) {
    const c = compiledTaxes(), entry = typeof id === 'string' && own(c.levyRows, id) ? c.levyRows[id] : null;
    const row = entry && entry.row, realm = state.realms && own(state.realms, rid) ? state.realms[rid] : null;
    const q = { id:id, realmId:rid, turn:state.turn, amount:0, days:0, end:state.turn, standing:0, support:0,
      reason:null };
    function blocked(reason) { q.reason = reason; return q; }
    if (!row || !realm || !realm.alive || !taxAdmits(entry.rule, taxIdentity(state, rid, {
      form:!!entry.rule.forms, culture:!!entry.rule.cultures, faith:!!entry.rule.faiths, era:!!entry.rule.eras
    }))) return blocked(FB.T('This extraordinary tax is not available.'));
    q.days = row.days; q.end = state.turn + row.days;
    q.standing = numeric(row.standing); q.support = entry.support;
    if (!FB.realmHeldCounties(state, rid).length) return blocked(FB.T('There is no land to tax.'));
    const record = levyRecord(state, rid, id);
    if (record && state.turn < record.end)
      return blocked(FB.T('It is already being collected for {days} more days.', { days:record.end - state.turn }));
    if (rid === 'player') {
      const restriction = FB.minorRulerRestriction(state) || FB.fiscalRestriction && FB.fiscalRestriction(state);
      if (restriction) return blocked(restriction);
      const refusal = own(LEVY_CONSENT, row.consent) ? LEVY_CONSENT[row.consent](state) : null;
      if (refusal) return blocked(refusal);
    }
    if (!receivingAccount(state, rid, true)) return blocked(FB.T('No treasury can receive it.'));
    const customary = FB.settlementActorFiscal(state, rid).tax;
    q.amount = Math.ceil(numeric(row.yield) * FB.taxSourceRevenue(state, rid, customary).total);
    if (!(q.amount > 0)) return blocked(FB.T('There is nothing to collect.'));
    return q;
  };
  /* The levy's terms as Details lines for its deed. */
  FB.extraordinaryLevyNotes = function (state, q) {
    const out = [], entry = q && own(compiledTaxes().levyRows, q.id) ? compiledTaxes().levyRows[q.id] : null;
    if (!entry) return out;
    if (q.amount > 0) out.push(FB.T('Collects {money:amount} now: {percent}% of a season’s tax.',
      { amount:q.amount, percent:Math.round(numeric(entry.row.yield) * 100) }));
    if (q.standing && q.realmId === 'player') out.push(FB.T('Standing with each of your {term:vassal.other}: {amount}.',
      { amount:(q.standing > 0 ? '+' : '') + q.standing }));
    if (q.support) out.push(FB.T('Popular support in your {term:county.other}: {amount} for {days} days.',
      { amount:(q.support > 0 ? '+' : '') + q.support, days:q.days }));
    if (entry.row.consent && own(LEVY_CONSENT, entry.row.consent) && LEVY_CONSENT[entry.row.consent] === LEVY_CONSENT.council)
      out.push(FB.T('Needs the consent of your {term:council}.'));
    else if (entry.row.consent && own(LEVY_CONSENT, entry.row.consent))
      out.push(FB.T('Needs the consent of the {term:estates.title} you sit in.'));
    return out;
  };
  /* Imposes a reviewed quote: the collection is credited to the realm's
     receiving account at once, the player's direct vassals lose its
     Standing once, and its support cost lasts its days. */
  FB.imposeExtraordinaryLevy = function (state, rid, id, reviewed) {
    const q = FB.extraordinaryLevyQuote(state, rid, id);
    if (q.reason || !reviewed || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    receivingAccount(state, rid, true).gold += q.amount;
    const all = state.extraordinaryLevies || (state.extraordinaryLevies = {});
    (own(all, rid) ? all[rid] : (all[rid] = {}))[id] = { start:state.turn, end:q.end };
    if (rid === 'player' && q.standing) for (const vid of FB.playerVassals(state))
      FB.adjustStanding(state, FB.political.realmReference(vid), q.standing, 'fiscal:' + id);
    if (q.support && FB.invalidateFiscalSupport) FB.invalidateFiscalSupport();
    if (rid === 'player') FB.news(state, FB.message('news.fiscal.levy', { amount:q.amount }));
    return true;
  };
  // Daily (FB.fiscalDay): drops the levies whose support cost has ended.
  FB.expireExtraordinaryLevies = function (state) {
    const all = state.extraordinaryLevies;
    if (!all) return;
    let ended = false;
    for (const rid of Object.keys(all)) {
      for (const id of Object.keys(all[rid])) {
        if (state.turn >= all[rid][id].end) { delete all[rid][id]; ended = true; }
      }
      if (!Object.keys(all[rid]).length) delete all[rid];
    }
    if (!Object.keys(all).length) delete state.extraordinaryLevies;
    if (ended && FB.invalidateFiscalSupport) FB.invalidateFiscalSupport();
  };
  /* Restore (js/save.js): keeps well-formed records of living realm ids.
     A record whose levy row a mod no longer has stays inert until it ends. */
  FB.ensureExtraordinaryLevies = function (state) {
    const all = state.extraordinaryLevies;
    if (all === undefined) return;
    if (!all || typeof all !== 'object' || Array.isArray(all)) { delete state.extraordinaryLevies; return; }
    for (const rid of Object.keys(all)) {
      const realm = all[rid];
      if (!realm || typeof realm !== 'object' || Array.isArray(realm) || !state.realms || !own(state.realms, rid)) {
        delete all[rid]; continue;
      }
      for (const id of Object.keys(realm)) {
        const r = realm[id];
        if (!r || typeof r !== 'object' || !Number.isSafeInteger(r.start) || !Number.isSafeInteger(r.end) || r.end <= r.start)
          delete realm[id];
        else realm[id] = { start:r.start, end:r.end };
      }
      if (!Object.keys(realm).length) delete all[rid];
    }
    if (!Object.keys(all).length) delete state.extraordinaryLevies;
  };
  /* ===== end typed taxes and levies ===== */

  FB.hostFieldUpkeepParts = function (state, host, batch) {
    batch = batch || { prices:Object.create(null), baskets:Object.create(null) };
    count('host reads');
    // Definitions stay fixed during the synchronous supply pass; troop counts do not.
    if (!batch.rates) {
      const sample = {};
      for (const id of FB.unitClassIds()) sample[id] = 100;
      batch.rates = FB.hostStandingUpkeepParts(sample, 0);
      batch.classes = Object.keys(batch.rates.byClass);
      count('military rate snapshots');
    }
    /* Economy as data: typed taxes and levies. The priced goods and the base
       basket are balance keys (data/tax_sources.js) read through
       FB.balanceFor once per batch for the whole campaign, since a county's
       quoted baskets serve every realm's hosts there. A typed upkeep basket
       extends this region. */
    if (!batch.upkeepGoods) {
      batch.upkeepGoods = FB.balanceFor(state, null, 'hostUpkeepPricedGoods');
      batch.upkeepBasket = FB.balanceFor(state, null, 'hostUpkeepBaseBasket');
    }
    const parts = batch.rates, units = FB.hostUnits(host);
    const pid = host.at;
    let prices = batch.prices[pid];
    if (!prices) {
      prices = batch.prices[pid] = {};
      for (const good of batch.upkeepGoods) {
        prices[good] = FB.marketPrice(state, pid, good);
        count('military price reads');
      }
      const baskets = batch.baskets[pid] = { byClass:Object.create(null),
        base:basketQuote(batch.upkeepBasket, prices) };
      for (const id of batch.classes) {
        baskets.byClass[id] = basketQuote(FBDATA.unitClasses[id].basket || {}, prices);
      }
      count('military basket snapshots');
    }
    const baskets = batch.baskets[pid];
    const out = { base:quote(parts.base, baskets.base), byClass:{}, mercenaries:0, campaignModifier:0 };
    let cost = out.base;
    for (const id of batch.classes) {
      const value = Math.max(0, Number(units[id]) || 0) / 100 * parts.byClass[id];
      out.byClass[id] = quote(value, baskets.byClass[id]);
      cost += out.byClass[id];
    }
    if (host.realm === 'player' && host.warId === 'holy' && FB.campaignHostModBonus) {
      out.campaignModifier = cost * Math.max(-1, FB.campaignHostModBonus(state, 'supplyUse'));
    }
    out.mercenaries = (FB.unitRoleMen(units, 'mercenary') / (FBDATA.balance.mercCompanySize || 150)) *
      (FBDATA.balance.hostLogisticsMercenaryCompany === undefined ? 4 : FBDATA.balance.hostLogisticsMercenaryCompany);
    out.total = cost + out.campaignModifier + out.mercenaries;
    return out;
  };
  function basketQuote(basket, prices) {
    let total = 0, weight = 0;
    for (const good in basket) {
      if (good === 'provisions') continue;
      const share = positive(basket[good]);
      total += share * (prices[good] === undefined ? 1 : prices[good]);
      weight += share;
    }
    return { total:total, weight:weight };
  }
  function quote(value, basket) {
    // Keep multiplication before division to preserve the original rounding.
    return basket.weight ? value * basket.total / basket.weight : value;
  }
  FB.treasuryCommitMilitary = function (state, batch) {
    if (!batch || state.treasuryAccounting.lastMilitaryTurn === state.turn) return;
    if (own(batch.costs,'player') && preservedOwner(state,'player') && !account(state,'player'))
      throw new Error(FB.T('Invalid adopted public treasury provenance.'));
    measured('military accrual', function () {
      for (const rid of Object.keys(batch.costs)) {
        if (rid === 'player') {
          // Contracted companies are charged once across all player banners.
          const men = batch.playerMercs || 0;
          const size = FBDATA.balance.mercCompanySize || 150;
          const contracted = state.military && state.military.player && state.military.player.mercCos;
          const rate = FBDATA.balance.hostLogisticsMercenaryCompany;
          const adjustment = ((contracted || Math.ceil(men / size)) - men / size) * rate / 90;
          const cost = batch.costs[rid] + adjustment;
          const publicAccount = account(state, rid);
          if (publicAccount) publicAccount.gold -= cost;
          else state.player.gold -= cost;
          state.treasuryAccounting.playerMilitary = positive(state.treasuryAccounting.playerMilitary) + cost;
        } else {
          const row = account(state, rid);
          if (row) row.militaryAccrued += batch.costs[rid];
        }
      }
      state.treasuryAccounting.lastMilitaryTurn = state.turn;
    });
  };
  FB.treasuryRevalue = function (state, ratio) {
    if (!state.treasuryAccounting || !(ratio > 0) || !isFinite(ratio)) return;
    measured('annual revaluation', function () {
      const baronies = state.settlementLordships && state.settlementLordships.accounts || {};
      for (const cid of Object.keys(baronies)) {
        const row = baronies[cid];
        if (row.lastRevaluedYear >= state.date.year) continue;
        if (row.gold > 0) row.gold *= ratio;
        row.lastRevaluedYear = state.date.year;
      }
      for (const rid of Object.keys(state.realms)) {
        const row = account(state, rid);
        if (!row || row.lastRevaluedYear >= state.date.year) continue;
        if (row.gold > 0) row.gold *= ratio;
        row.lastRevaluedYear = state.date.year;
      }
    });
  };
  FB.treasuryCreateRealm = function (state, rid, source, share) {
    if (!state.treasuryAccounting || !eligible(state.realms[rid], rid, state) || state.realms[rid].treasury) return;
    const from = account(state, source);
    const amount = from ? FB.treasuryAvailable(state, source) * Math.max(0, Math.min(1, numeric(share))) : 0;
    if (from) from.gold -= amount;
    state.realms[rid].treasury = empty(state, amount);
  };
  FB.treasuryCreateFromCounties = function (state, rid, provinces) {
    if (!state.treasuryAccounting || !eligible(state.realms[rid], rid, state) || state.realms[rid].treasury) return;
    const selected = Object.create(null), donors = Object.create(null);
    for (const pid of provinces) selected[pid] = true;
    // Creation is rare. One county pass handles multiple donors without one
    // full-world holdings query per donor, and ignores mere sovereign ownership.
    for (const pid of Object.keys(state.owner || {})) {
      count('creation county reads');
      const owner = (state.holder || {})[pid] || state.owner[pid];
      if (owner === rid || !account(state, owner)) continue;
      const row = donors[owner] || (donors[owner] = { held:0, granted:0 });
      row.held++;
      if (selected[pid]) row.granted++;
    }
    let gold = 0;
    for (const source of Object.keys(donors).sort()) {
      const row = donors[source];
      if (!row.granted) continue;
      const amount = FB.treasuryAvailable(state, source) * row.granted / row.held;
      account(state, source).gold -= amount;
      gold += amount;
    }
    state.realms[rid].treasury = empty(state, gold);
  };
  FB.treasuryRetireRealm = function (state, rid, recipient, options) {
    if (recipient === rid) return;
    const from = account(state, rid);
    if (!from) return;
    if (recipient === 'player' && options && options.publicAccession &&
        (preservedOwner(state,rid) ? !account(state,recipient) : FB.electiveCrown && FB.electiveCrown(state, rid) ||
          FB.officeMandates && FB.officeMandates.preservesAccount(state,rid))) {
      state.realms.player.treasury = from;
      delete state.realms[rid].treasury;
      if (preservedOwner(state,rid)) preservation(state).realmId = 'player';
      return;
    }
    const to = account(state, recipient);
    if (recipient === 'player' && preservedOwner(state,recipient) && !to)
      throw new Error(FB.T('Invalid adopted public treasury provenance.'));
    if (to) { to.gold += from.gold; to.militaryAccrued += from.militaryAccrued; }
    else if (recipient === 'player') {
      if (state.treasuryAccounting.mode === 'active') state.player.gold += from.gold - from.militaryAccrued;
      else state.treasuryAccounting.pendingPlayer += from.gold - from.militaryAccrued;
    }
    from.retirement = { recipient:recipient || null, gold:from.gold, accrued:from.militaryAccrued };
    from.gold = 0; from.militaryAccrued = 0; from.retired = true;
    if (preservedOwner(state,rid)) preservation(state).retirement = {turn:state.turn,recipientId:recipient || null};
  };
}());
