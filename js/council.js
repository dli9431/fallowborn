/* Fallowborn — the Royal Council (tier 6+): the great officers of the crown.
   A king does not rule alone: his vassal magnates fill five household offices
   (Seneschal, Constable, Treasurer, Almoner, Chamberlain), each granting a
   bonus while its holder serves. But magnates have tempers — flatterers curry
   Standing, the ambitious scheme, and high-handed rule (extraordinary taxes,
   revocations) raises crown authority while souring Standing, until the
   council forces a charter of liberties on an over-mighty king. Authority
   below balance.councilConsentBelow means the great deeds (extraordinary
   taxes, revoking fiefs) are beyond the crown's reach. See docs/designs/council.md. */
window.FB = window.FB || {};

(function () {
  'use strict';

  function seatRecord(id, def) {
    const seat = { id:id };
    for (const key in def) {
      if (Object.prototype.hasOwnProperty.call(def, key)) seat[key] = def[key];
    }
    return seat;
  }

  /* Definitions stay in insertion order so the five baseline offices keep
     their historical filling and UI order. Passing state filters seats whose
     activation tier has not been reached; no-state callers receive the full
     catalogue for validation and compatibility inspection. When a change of
     faith or culture closes the council, officers already seated keep their
     places and no vacant seat is offered. A period council that an
     availability row opens for the player's realm (FB.periodInstitution)
     replaces the catalogue with its own seats, whether or not the
     royal_council system is on. */
  FB.councilSeats = function (state) {
    const period = state ? periodCouncil(state) : null;
    const enabled = function (context) { return FB.systemEnabled(state, 'royal_council', context); };
    const open = !state || !!period || enabled();
    const seated = !open && state.council && state.council.seats;
    const kept = seated ? { standing:true } : undefined;
    if (!open && (!seated || !enabled(kept))) return [];
    const out = [];
    const table = period ? period.def.seats || {} : FBDATA.councilSeats || {};
    for (const id in table) {
      if (!Object.prototype.hasOwnProperty.call(table, id)) continue;
      const def = table[id];
      if (!def || (state && (!FB.station.has(state.player, def.station || 'mayHoldCouncil', state) ||
          def.station === undefined && def.tierMin !== undefined &&
            !FB.station.reaches(state.player, def.tierMin, state) ||
          !FB.systemContentEnabled(state, def, kept)))) continue;
      const seat = seatRecord(id, def);
      if (seated && !FB.councilHolderEligible(state, seat, seated[id], false)) continue;
      out.push(seat);
    }
    return out;
  };
  FB.councilSeat = function (id, state) {
    const seats = FB.councilSeats(state);
    for (const seat of seats) if (seat.id === id) return seat;
    return null;
  };
  /* A seat of the period council in force, else the catalogue seat. */
  function seatDefinition(state, id) {
    const period = state ? periodCouncil(state) : null;
    const seats = period && period.def.seats;
    if (seats && Object.prototype.hasOwnProperty.call(seats, id)) return seats[id];
    return FBDATA.councilSeats && FBDATA.councilSeats[id];
  }
  /* A court of hereditary magnates seats its declared interests instead of
     offices, so the seat's name is the interest's own name. */
  function interestSeatName(state, id) {
    const profile = state && FB.aristocracy && FB.aristocracy.profile(state, 'player');
    const court = profile && FB.aristocracy.state(state, 'player');
    const row = court && (profile.interests || []).filter(function (item) { return item.id === id; })[0];
    return row ? FB.dataText(state, state.player.charId,
      'aristocraticInterest', court.profileId + '.' + id, row, 'name', {}) : '';
  }
  FB.councilSeatName = function (state, id) {
    const def = seatDefinition(state, id);
    return def ? FB.dataText(state, state && state.player.charId,
      'councilSeat', id, def, 'name', {}) : interestSeatName(state, id) || id;
  };
  FB.councilSeatIcon = function (state, id) {
    const def = seatDefinition(state, id);
    return def && def.icon || '🏛';
  };
  FB.councilSeatDescription = function (state, id) {
    const def = seatDefinition(state, id);
    return def && def.desc ? FB.dataText(state, state && state.player.charId,
      'councilSeat', id, def, 'desc', {}) : '';
  };

  function standing(state, rid) {
    return FB.standingOf(state, { kind:'realm', id:rid });
  }

  function adjustStanding(state, rid, amount, source) {
    return FB.adjustStanding(state, { kind:'realm', id:rid }, amount,
      'council:' + source);
  }

  function schemerTraits() {
    const rules = FBDATA.councilRules || {};
    return Array.isArray(rules.schemerTraits) ? rules.schemerTraits : [];
  }

  /* ---------- Economy as data: council and Estates ----------
     Crown authority and its yearly drift, the seat and temper thresholds and
     every Standing and authority delta are balance keys
     (data/institution_rules.js) read through FB.institutionValue with the
     player's realm as the subject: the first institutionRules row matching
     the realm's government form and ruler culture applies over
     FB.balanceFor. FB.institutionBalanceFaults checks the council and
     Estates keys of a composed balance table. The rule rows, holder
     eligibility kinds (councilEligibility), period councils and assemblies
     with their availability rows, and the seat effect key consumer live here;
     the motion and agenda effect vocabulary lives in js/parliament.js. Each
     table is compiled once per table object, and the default tables take
     the plain balance path, so the customary council costs no extra work. */
  /* The institution and period kinds (institutionRules.institution and
     institutionAvailability.kind). */
  const COUNCIL = 'council', ESTATES = 'estates', ASSEMBLY = 'assembly';
  function own(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }
  function listed(list, value) {
    return !Array.isArray(list) || !list.length || list.indexOf(value) >= 0;
  }
  function plainRow(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  /* The facts a rule, availability row or eligibility kind reads for one
     realm: its government form, its ruler's culture and its faith. */
  function realmFacts(state, rid) {
    const realm = state && state.realms && own(state.realms, rid) ? state.realms[rid] : null;
    if (!realm) return { form:null, culture:null, faith:null };
    const form = FB.governments && FB.governments.forRealm
      ? FB.governments.forRealm(state, rid) : null;
    const ruler = rid === 'player' ? state.chars[state.player.charId]
      : FB.realmRulerCharacterSnapshot ? FB.realmRulerCharacterSnapshot(state, rid) : null;
    return {
      form:form && form.id || null,
      culture:ruler && ruler.culture || realm.ruler && realm.ruler.culture || null,
      faith:FB.realmReligionId ? FB.realmReligionId(state, rid) : null
    };
  }

  /* Rule rows by institution: conditioned rows in table order, then the
     first unconditioned row as the default. tuned is false while no row
     names a value, which keeps every read on FB.balanceFor. */
  let rulesIndex = null;
  function compiledRules() {
    const table = FBDATA.institutionRules || {};
    if (rulesIndex && rulesIndex.table === table) return rulesIndex;
    const out = { table:table, tuned:false, byInstitution:{} };
    for (const id in table) {
      if (!own(table, id) || !plainRow(table[id])) continue;
      const row = table[id], institution = row.institution;
      if (typeof institution !== 'string') continue;
      const bucket = out.byInstitution[institution] ||
        (out.byInstitution[institution] = { specific:[], fallback:null });
      const conditioned = Array.isArray(row.governmentForms) && row.governmentForms.length > 0 ||
        Array.isArray(row.cultures) && row.cultures.length > 0;
      if (conditioned) bucket.specific.push({ id:id, row:row });
      else if (!bucket.fallback) bucket.fallback = { id:id, row:row };
      if (conditioned || plainRow(row.balance) && Object.keys(row.balance).length ||
          plainRow(row.blocWeights) && Object.keys(row.blocWeights).length) out.tuned = true;
    }
    rulesIndex = out;
    return out;
  }

  /* Availability rows by kind (council or assembly), in table order. */
  let availabilityIndex = null;
  function compiledAvailability() {
    const table = FBDATA.institutionAvailability || {};
    if (availabilityIndex && availabilityIndex.table === table) return availabilityIndex;
    const out = { table:table, count:0, byKind:{} };
    for (const id in table) {
      if (!own(table, id) || !plainRow(table[id]) || typeof table[id].kind !== 'string') continue;
      (out.byKind[table[id].kind] || (out.byKind[table[id].kind] = [])).push({ id:id, row:table[id] });
      out.count++;
    }
    availabilityIndex = out;
    return out;
  }
  FB.institutionVocabularyChanged = function () {
    rulesIndex = null;
    availabilityIndex = null;
    seatFxIndex = null;
  };

  /* The period council or assembly an availability row opens: for the
     council, the player's realm; for an assembly, the liege's realm whose
     Estates the player attends. null when no row applies. */
  const PERIOD_TABLES = {
    council:{ subject:function (state) { return 'player'; },
      table:function () { return FBDATA.periodCouncils; } },
    assembly:{ subject:function (state) { return state.player.liege; },
      table:function () { return FBDATA.periodAssemblies; } }
  };
  FB.periodInstitution = function (state, kind) {
    const spec = own(PERIOD_TABLES, kind) ? PERIOD_TABLES[kind] : null;
    if (!spec || !state || !state.player) return null;
    const rows = compiledAvailability().byKind[kind];
    if (!rows || !rows.length) return null;
    const rid = spec.subject(state);
    if (!rid || !state.realms || !own(state.realms, rid) || !state.realms[rid].alive) return null;
    const table = spec.table() || {};
    const year = state.date && state.date.year;
    let facts = null;
    for (const entry of rows) {
      const row = entry.row;
      if (typeof row.institution !== 'string' || !own(table, row.institution)) continue;
      if (typeof row.yearMin === 'number' && !(year >= row.yearMin)) continue;
      if (typeof row.yearMax === 'number' && !(year <= row.yearMax)) continue;
      facts = facts || realmFacts(state, rid);
      if (!listed(row.faiths, facts.faith) || !listed(row.cultures, facts.culture) ||
          !listed(row.governmentForms, facts.form)) continue;
      return { id:row.institution, availabilityId:entry.id, realmId:rid, def:table[row.institution] };
    }
    return null;
  };
  function periodCouncil(state) {
    return compiledAvailability().count ? FB.periodInstitution(state, COUNCIL) : null;
  }

  /* The rule row in force for an institution (council or estates) and the
     realm it reads: a period council's or assembly's own rules row, else the
     first conditioned row matching the realm, else the default row. */
  const PERIOD_KIND = { council:COUNCIL, estates:ASSEMBLY };
  FB.institutionRule = function (state, institution, rid) {
    const index = compiledRules();
    const bucket = index.byInstitution[institution];
    if (state && own(PERIOD_KIND, institution) && compiledAvailability().count) {
      const period = FB.periodInstitution(state, PERIOD_KIND[institution]);
      const named = period && period.def && period.def.rules;
      if (typeof named === 'string' && own(index.table, named)) {
        return { id:named, row:index.table[named] };
      }
    }
    if (!bucket) return null;
    if (bucket.specific.length && state && rid) {
      const facts = realmFacts(state, rid);
      for (const entry of bucket.specific) {
        if (listed(entry.row.governmentForms, facts.form) && listed(entry.row.cultures, facts.culture)) {
          return entry;
        }
      }
    }
    return bucket.fallback;
  };

  /* One council or Estates value for a realm: the rule row's value for the
     key, else the layered balance value (FB.balanceFor). */
  FB.institutionValue = function (state, institution, rid, key) {
    if (compiledRules().tuned || compiledAvailability().count) {
      const entry = FB.institutionRule(state, institution, rid);
      const values = entry && entry.row.balance;
      if (plainRow(values) && own(values, key)) return values[key];
    }
    return FB.balanceFor(state, rid, key);
  };
  function rule(state, key) { return FB.institutionValue(state, COUNCIL, 'player', key); }
  const INSTITUTION_RANGES = {
    councilAuthorityStart:{ min:0, max:100 },
    councilAuthorityRest:{ min:0, max:100 },
    councilAuthorityYearlyFall:{ min:0, max:100 },
    councilAuthorityYearlyRise:{ min:0, max:100 },
    councilFeudMembers:{ min:0, max:64, integer:true },
    councilGiftTakeGold:{ min:0, max:100000 },
    councilWarChestGold:{ min:0, max:100000 },
    parliamentVoteRankByTier:{ list:true, length:16, min:-1, max:1 },
    parliamentVotePrestigeDivisor:{ min:1, max:1000000 },
    parliamentVoteStandingDivisor:{ min:1, max:1000000 },
    parliamentVoteMin:{ min:0, max:1 },
    parliamentVoteMax:{ min:0, max:1 },
    parliamentMotionDays:{ min:1, max:3600, integer:true }
  };
  FB.institutionBalanceFaults = function (balance) {
    const out = FB.balanceLayers.rangeFaults(balance, INSTITUTION_RANGES);
    if (balance && typeof balance.parliamentVoteMin === 'number' &&
        typeof balance.parliamentVoteMax === 'number' &&
        balance.parliamentVoteMin > balance.parliamentVoteMax) {
      out.push(FB.T('Balance key {key} must not exceed {other}.',
        { key:'parliamentVoteMin', other:'parliamentVoteMax' }));
    }
    return out;
  };

  /* Holder eligibility kinds (FBDATA.councilEligibility). Every kind admits
     only living realms sworn directly to the player; a kind's fields narrow
     that. A seat naming no known kind has no eligible holder. */
  function eligibilityKind(seat) {
    const kinds = FBDATA.councilEligibility || {};
    return seat && typeof seat.holderEligibility === 'string' &&
      own(kinds, seat.holderEligibility) && plainRow(kinds[seat.holderEligibility])
      ? kinds[seat.holderEligibility] : null;
  }
  function kindNarrows(kind) {
    return !!(kind.sameCulture || kind.sameFaith || kind.householdOffice || kind.officeHolder ||
      Array.isArray(kind.governmentForms) && kind.governmentForms.length ||
      Array.isArray(kind.cultures) && kind.cultures.length ||
      Array.isArray(kind.faiths) && kind.faiths.length);
  }
  function householdOfficer(state, cid) {
    const offices = state.player.familyOffices;
    if (!cid || !plainRow(offices)) return false;
    for (const office in offices) {
      if (own(offices, office) && String(offices[office]) === String(cid)) return true;
    }
    return false;
  }
  function publicOfficer(state, cid) {
    if (!cid || !FB.publicOfficeRows) return false;
    return FB.publicOfficeRows(state, 'player').some(function (row) {
      return row.effective && row.holder && String(row.holder.id) === String(cid) &&
        !!state.chars[row.holder.id];
    });
  }
  function kindAdmits(state, kind, rid) {
    const facts = realmFacts(state, rid);
    if (!listed(kind.governmentForms, facts.form) || !listed(kind.cultures, facts.culture) ||
        !listed(kind.faiths, facts.faith)) return false;
    if (kind.sameCulture || kind.sameFaith) {
      const mine = realmFacts(state, 'player');
      if (kind.sameCulture && (!facts.culture || facts.culture !== mine.culture)) return false;
      if (kind.sameFaith && (!facts.faith || facts.faith !== mine.faith)) return false;
    }
    if (kind.householdOffice || kind.officeHolder) {
      const ruler = FB.realmRulerCharacterSnapshot ? FB.realmRulerCharacterSnapshot(state, rid) : null;
      const cid = ruler && ruler.id;
      const household = householdOfficer(state, cid);
      if (kind.householdOffice && !household) return false;
      if (kind.officeHolder && !household && !publicOfficer(state, cid)) return false;
    }
    return true;
  }
  FB.councilHolderEligible = function (state, seat, rid, appointment) {
    const realm = rid && state.realms[rid];
    const kind = eligibilityKind(seat);
    if (!kind || !realm || !realm.alive || realm.liege !== 'player') return false;
    if (kindNarrows(kind) && !kindAdmits(state, kind, rid)) return false;
    return !(appointment && FB.intrigueRealmRulerCaptive &&
      FB.intrigueRealmRulerCaptive(state, rid));
  };
  /* Whether a seat's kind narrows the direct vassals; the vacancy fill only
     filters candidates for such seats. */
  FB.councilSeatNarrowsHolders = function (seat) {
    const kind = eligibilityKind(seat);
    return !!kind && kindNarrows(kind);
  };

  /* Seat bonus keys. The five keys of FBDATA.councilBonusConsumers keep their
     own consumers (FB.councilBonus). Any other key must be a realm-scope key
     of the effect key registry; the council adds its seats' bonus to the
     player's realm effects, which every consumer of that key reads through
     FB.realmModBonus. The index lists the keys some seat names, so a key no
     seat names costs one lookup. */
  let seatFxIndex = null;
  function seatTables() {
    const tables = [FBDATA.councilSeats || {}];
    const periods = FBDATA.periodCouncils || {};
    for (const id in periods) {
      if (own(periods, id) && plainRow(periods[id]) && plainRow(periods[id].seats)) tables.push(periods[id].seats);
    }
    return tables;
  }
  function compiledSeatFx() {
    if (seatFxIndex && seatFxIndex.seats === FBDATA.councilSeats &&
        seatFxIndex.periods === FBDATA.periodCouncils) return seatFxIndex;
    const consumers = FBDATA.councilBonusConsumers || [];
    const keys = Object.create(null);
    seatTables().forEach(function (table) {
      for (const id in table) {
        const key = own(table, id) && plainRow(table[id]) ? table[id].bonusKey : null;
        if (typeof key === 'string' && consumers.indexOf(key) < 0) keys[key] = true;
      }
    });
    seatFxIndex = { seats:FBDATA.councilSeats, periods:FBDATA.periodCouncils, keys:keys };
    return seatFxIndex;
  }
  /* A fault for one seat bonus key against a data catalogue, or null. */
  FB.councilBonusKeyFault = function (key, data) {
    data = data || FBDATA;
    if (typeof key !== 'string' || !key) return FB.T('must name a bonus key.');
    if ((data.councilBonusConsumers || []).indexOf(key) >= 0) return null;
    const row = data.fxKeys && own(data.fxKeys, key) ? data.fxKeys[key] : null;
    if (!row) return FB.T('{key} is neither a council bonus key nor a registered effect key.', { key:key });
    if (!Array.isArray(row.scopes) || row.scopes.indexOf('realm') < 0) {
      return FB.T('Effect key {key} does not apply to a realm.', { key:key });
    }
    return null;
  };
  /* Pure checks of the council and Estates tables of a data catalogue (a
     staged mod catalogue or FBDATA). Each returns worded faults. */
  const INSTITUTIONS = { council:true, estates:true };
  const PERIOD_KINDS = { council:true, assembly:true };
  const ID = /^[a-z][a-z0-9_]*$/;
  function faultList(out, at) {
    return function (text) { out.push(at + ' ' + text); };
  }
  function checkFields(row, allowed, fault) {
    for (const key in row) if (own(row, key) && !own(allowed, key)) fault('has unsupported field ' + key + '.');
  }
  function checkIds(list, table, label, fault) {
    if (list === undefined) return;
    if (!Array.isArray(list) || !list.length || list.length > 64 ||
        list.some(function (id, i) { return !own(table, id) || list.indexOf(id) !== i; })) {
      fault(label + ' must list one to 64 distinct known ids.');
    }
  }
  function checkBooleans(row, names, fault) {
    names.forEach(function (name) {
      if (row[name] !== undefined && typeof row[name] !== 'boolean') fault(name + ' must be true or false.');
    });
  }
  FB.institutionRuleFaults = function (data) {
    const out = [];
    const table = data.institutionRules;
    if (!plainRow(table)) return ['institutionRules must be an object keyed by id.'];
    const defaults = {};
    for (const id in table) {
      if (!own(table, id)) continue;
      const row = table[id], fault = faultList(out, 'institutionRules.' + id);
      if (!ID.test(id)) fault('needs a lowercase id.');
      if (!plainRow(row)) { fault('must be an object.'); continue; }
      checkFields(row, { institution:true, governmentForms:true, cultures:true, balance:true, blocWeights:true }, fault);
      if (!own(INSTITUTIONS, row.institution)) fault('institution must be council or estates.');
      checkIds(row.governmentForms, data.governmentForms || {}, 'governmentForms', fault);
      checkIds(row.cultures, data.cultures || {}, 'cultures', fault);
      if (row.governmentForms === undefined && row.cultures === undefined) defaults[row.institution] = true;
      const values = row.balance === undefined ? {} : row.balance;
      if (!plainRow(values)) fault('balance must be an object.');
      else {
        for (const key in values) {
          if (!own(values, key)) continue;
          const base = data.balance && data.balance[key];
          if (!/^(council|parliament)[A-Z]/.test(key) || base === undefined) {
            fault('balance names ' + key + ', which is not a council or Estates balance key.');
          } else if (Array.isArray(base) !== Array.isArray(values[key]) || typeof base !== typeof values[key]) {
            fault('balance key ' + key + ' must keep the type of its default.');
          }
        }
        FB.institutionBalanceFaults(Object.assign({}, data.balance, values)).forEach(fault);
      }
      if (row.blocWeights !== undefined) {
        if (row.institution !== ESTATES || !plainRow(row.blocWeights)) {
          fault('blocWeights must be an object on an Estates row.');
        } else {
          for (const bloc in row.blocWeights) {
            const weight = row.blocWeights[bloc];
            if (own(row.blocWeights, bloc) && (!own(data.politicalBlocs || {}, bloc) ||
                typeof weight !== 'number' || !isFinite(weight) || weight < 0 || weight > 100)) {
              fault('blocWeights maps bloc ids to weights from 0 to 100.');
            }
          }
        }
      }
    }
    Object.keys(INSTITUTIONS).forEach(function (institution) {
      if (!defaults[institution]) out.push('institutionRules needs a default ' + institution + ' row without conditions.');
    });
    return out;
  };
  FB.councilEligibilityFaults = function (data) {
    const out = [];
    const table = data.councilEligibility;
    if (!plainRow(table)) return ['councilEligibility must be an object keyed by id.'];
    for (const id in table) {
      if (!own(table, id)) continue;
      const row = table[id], fault = faultList(out, 'councilEligibility.' + id);
      if (!ID.test(id)) fault('needs a lowercase id.');
      if (!plainRow(row)) { fault('must be an object.'); continue; }
      checkFields(row, { governmentForms:true, cultures:true, faiths:true, sameCulture:true,
        sameFaith:true, householdOffice:true, officeHolder:true }, fault);
      checkIds(row.governmentForms, data.governmentForms || {}, 'governmentForms', fault);
      checkIds(row.cultures, data.cultures || {}, 'cultures', fault);
      checkIds(row.faiths, data.religions || {}, 'faiths', fault);
      checkBooleans(row, ['sameCulture', 'sameFaith', 'householdOffice', 'officeHolder'], fault);
    }
    return out;
  };
  /* One council seat: the catalogue's and a period council's share it. */
  FB.councilSeatFaults = function (seatId, def, data, at) {
    const out = [], fault = faultList(out, at);
    if (!ID.test(seatId)) fault('has an invalid seat id.');
    if (!plainRow(def)) { fault('must be an object.'); return out; }
    const keyFault = FB.councilBonusKeyFault(def.bonusKey, data);
    if (keyFault) fault('bonusKey: ' + keyFault);
    if (typeof def.bonusAmount !== 'number' || !isFinite(def.bonusAmount) ||
        def.bonusAmount < 0 || def.bonusAmount > 100) fault('bonusAmount must be a number from 0 to 100.');
    if (typeof def.holderEligibility !== 'string' || !own(data.councilEligibility || {}, def.holderEligibility)) {
      fault('holderEligibility must name a councilEligibility kind.');
    }
    return out;
  };
  FB.periodInstitutionFaults = function (data) {
    const out = [];
    const councils = data.periodCouncils, assemblies = data.periodAssemblies;
    const availability = data.institutionAvailability;
    const rules = plainRow(data.institutionRules) ? data.institutionRules : {};
    function rulesFault(row, institution, fault) {
      if (row.rules !== undefined && (!own(rules, row.rules) || rules[row.rules].institution !== institution)) {
        fault('rules must name an institutionRules row of the same institution.');
      }
    }
    function text(value, label, fault) {
      if (typeof value !== 'string' || !value.trim() || value.length > 120) fault(label + ' must be text of at most 120 characters.');
    }
    if (!plainRow(councils)) out.push('periodCouncils must be an object keyed by id.');
    else for (const id in councils) {
      if (!own(councils, id)) continue;
      const row = councils[id], fault = faultList(out, 'periodCouncils.' + id);
      if (!ID.test(id)) fault('needs a lowercase id.');
      if (!plainRow(row)) { fault('must be an object.'); continue; }
      checkFields(row, { name:true, seats:true, rules:true }, fault);
      text(row.name, 'name', fault);
      rulesFault(row, COUNCIL, fault);
      if (!plainRow(row.seats) || !Object.keys(row.seats).length || Object.keys(row.seats).length > 16) {
        fault('seats must hold one to 16 seats.');
        continue;
      }
      for (const seatId in row.seats) {
        if (!own(row.seats, seatId)) continue;
        const seat = row.seats[seatId], at = 'periodCouncils.' + id + '.seats.' + seatId;
        Array.prototype.push.apply(out, FB.councilSeatFaults(seatId, seat, data, at));
        if (!plainRow(seat)) continue;
        const seatFault = faultList(out, at);
        checkFields(seat, { name:true, desc:true, icon:true, bonusKey:true, bonusAmount:true,
          holderEligibility:true, roles:true, station:true, tierMin:true }, seatFault);
        text(seat.name, 'name', seatFault);
        if (seat.desc !== undefined) text(seat.desc, 'desc', seatFault);
        if (seat.icon !== undefined && (typeof seat.icon !== 'string' || seat.icon.length > 16)) seatFault('icon must be at most 16 characters.');
        if (seat.roles !== undefined && (!Array.isArray(seat.roles) || seat.roles.some(function (role) {
          return typeof role !== 'string' || !ID.test(role);
        }))) seatFault('roles must list lowercase role ids.');
        if (seat.station !== undefined && FB.station.meanings.indexOf(seat.station) < 0) seatFault('station must name a station permission.');
        if (seat.tierMin !== undefined && (!Number.isInteger(seat.tierMin) || seat.tierMin < 0 || seat.tierMin > 7)) {
          seatFault('tierMin must be a whole number from 0 to 7.');
        }
      }
    }
    if (!plainRow(assemblies)) out.push('periodAssemblies must be an object keyed by id.');
    else for (const id in assemblies) {
      if (!own(assemblies, id)) continue;
      const row = assemblies[id], fault = faultList(out, 'periodAssemblies.' + id);
      if (!ID.test(id)) fault('needs a lowercase id.');
      if (!plainRow(row)) { fault('must be an object.'); continue; }
      checkFields(row, { name:true, tiers:true, rules:true, agendas:true }, fault);
      text(row.name, 'name', fault);
      rulesFault(row, ESTATES, fault);
      if (!Array.isArray(row.tiers) || !row.tiers.length || row.tiers.some(function (tier, i) {
        return !Number.isInteger(tier) || tier < 0 || tier > 7 || row.tiers.indexOf(tier) !== i;
      })) fault('tiers must list distinct whole tiers from 0 to 7.');
      checkIds(row.agendas, data.parliamentAgendas || {}, 'agendas', fault);
    }
    if (!plainRow(availability)) out.push('institutionAvailability must be an object keyed by id.');
    else for (const id in availability) {
      if (!own(availability, id)) continue;
      const row = availability[id], fault = faultList(out, 'institutionAvailability.' + id);
      if (!ID.test(id)) fault('needs a lowercase id.');
      if (!plainRow(row)) { fault('must be an object.'); continue; }
      checkFields(row, { institution:true, kind:true, yearMin:true, yearMax:true, faiths:true,
        cultures:true, governmentForms:true }, fault);
      if (!own(PERIOD_KINDS, row.kind)) fault('kind must be council or assembly.');
      else if (!own(row.kind === COUNCIL ? councils : assemblies, row.institution)) {
        fault('institution must name a period ' + row.kind + '.');
      }
      ['yearMin', 'yearMax'].forEach(function (key) {
        if (row[key] !== undefined && (!Number.isInteger(row[key]) || row[key] < -5000 || row[key] > 5000)) {
          fault(key + ' must be a whole year.');
        }
      });
      if (Number.isInteger(row.yearMin) && Number.isInteger(row.yearMax) && row.yearMin > row.yearMax) {
        fault('yearMin must not exceed yearMax.');
      }
      checkIds(row.faiths, data.religions || {}, 'faiths', fault);
      checkIds(row.cultures, data.cultures || {}, 'cultures', fault);
      checkIds(row.governmentForms, data.governmentForms || {}, 'governmentForms', fault);
    }
    return out;
  };

  if (FB.realmModBonus) {
    const realmModBonus = FB.realmModBonus;
    FB.realmModBonus = function (state, key, rid) {
      const base = realmModBonus(state, key, rid);
      return rid === 'player' && compiledSeatFx().keys[key] ? base + FB.councilBonus(state, key) : base;
    };
  }

  FB.councilActive = function (state) {
    return !!(state && state.player && FB.councilSeats(state).length);
  };

  /* create/heal the council: forms when the player is crowned (also heals
     old saves), drops seat-holders who died or turned, fills ordinary
     vacancies with the best available vassal, leaves chartered confirmation
     seats vacant for nomination, and repairs vassal rulers missing a trait */
  FB.councilEnsure = function (state) {
    if (!FB.councilActive(state)) return null;
    const fresh = !state.council;
    if (fresh) state.council = { authority: rule(state, 'councilAuthorityStart'), seats: {} };
    const c = state.council;
    if (!c.seats) c.seats = {};
    if (c.authority === undefined) c.authority = rule(state, 'councilAuthorityStart');
    const seats = FB.councilSeats(state);
    for (const vid of FB.playerVassals(state)) {
      const r = state.realms[vid];
      if (r && r.ruler && !r.ruler.trait) {
        r.ruler.trait = FB.pick(FBDATA.rulerTraits);
      }
    }
    // a seat whose holder no longer kneels, or already holds an earlier
    // active office, falls vacant
    const seated = {};
    for (const s of seats) {
      const rid = c.seats[s.id];
      if (rid && (!FB.councilHolderEligible(state, s, rid, false) || seated[rid])) {
        c.seats[s.id] = null;
      } else if (rid) {
        seated[rid] = 1;
      }
    }
    // fill ordinary vacancies: the greatest vassals first (rank, then Standing)
    const cand = FB.playerVassals(state).filter(function (vid) {
      return !seated[vid] && !FB.isProtected(state, 'councilRealm', vid);
    });
    cand.sort(function (a, b) {
      const ra = state.realms[a], rb = state.realms[b];
      if ((rb.rank || 1) !== (ra.rank || 1)) return (rb.rank || 1) - (ra.rank || 1);
      return standing(state, b) - standing(state, a) ||
        (a < b ? -1 : a > b ? 1 : 0);
    });
    for (const s of seats) {
      if (!c.seats[s.id] && cand.length &&
          !(FB.councilSeatRequiresConfirmation &&
            FB.councilSeatRequiresConfirmation(state, s.id))) {
        /* A seat whose eligibility kind narrows the direct vassals offers
           only the candidates that kind admits. */
        const pool = FB.councilSeatNarrowsHolders(s) ? cand.filter(function (vid) {
          return FB.councilHolderEligible(state, s, vid, false);
        }) : cand.slice();
        if (!pool.length) continue;
        const chosen = FB.governments.call(state, 'player', 'council', 'vacancy', {
          seat:s, candidates:pool
        });
        if (cand.indexOf(chosen) >= 0) {
          c.seats[s.id] = chosen;
          cand.splice(cand.indexOf(chosen), 1);
        }
      }
    }
    if (fresh) {
      FB.news(state, FB.msg('news.council.forms',
        '👑 The great officers of the crown gather — your royal council now sits. Magnates will serve you, flatter you, and weigh your every act.',
        {}));
    }
    return c;
  };

  FB.councilMembers = function (state) {
    if (!FB.councilActive(state)) return [];
    const c = FB.councilEnsure(state);
    const out = [];
    if (!c) return out;
    for (const s of FB.councilSeats(state)) {
      const rid = c.seats[s.id];
      if (rid && state.realms[rid]) out.push({ seat: s, rid: rid, realm: state.realms[rid] });
    }
    return out;
  };

  /* Locale-neutral, RNG-free projection for Governance and other overview
     surfaces. Unlike councilEnsure, reading this never forms the council,
     fills a vacancy, repairs a ruler trait, or writes a Chronicle notice. */
  FB.councilSummary = function (state) {
    if (!FB.councilActive(state)) return null;
    const council = state.council;
    const seats = [];
    const seated = {};
    const schemers = [];
    const sycophants = [];
    const traits = schemerTraits();
    const effectiveAbove = rule(state, 'councilSeatEffectiveAbove');
    const schemerAtMost = rule(state, 'councilSchemerStandingAtMost');
    const sycophantFrom = rule(state, 'councilSycophantStandingFrom');
    let memberStanding = 0;
    let memberCount = 0;
    for (const seat of FB.councilSeats(state)) {
      const holderId = council && council.seats &&
        council.seats[seat.id] || null;
      const realm = holderId && state.realms[holderId];
      const valid = FB.councilHolderEligible(state, seat, holderId, false);
      const value = valid ? standing(state, holderId) : 0;
      const effective = valid && value > effectiveAbove;
      if (valid) {
        seated[holderId] = seat.id;
        memberStanding += value;
        memberCount++;
        if (traits.indexOf((realm.ruler || {}).trait) >= 0 &&
            value <= schemerAtMost) schemers.push(holderId);
        if (value >= sycophantFrom) sycophants.push(holderId);
      }
      seats.push({
        id:seat.id,
        holderId:valid ? holderId : null,
        staleHolderId:holderId && !valid ? holderId : null,
        standing:value,
        effective:effective,
        bonusKey:seat.bonusKey,
        bonusAmount:effective ? seat.bonusAmount : 0
      });
    }
    const vassalIds = FB.playerVassals(state).slice().sort();
    let vassalStanding = 0;
    for (const rid of vassalIds) vassalStanding += standing(state, rid);
    const authority = council && isFinite(Number(council.authority))
      ? FB.effectiveCrownAuthority(state) : rule(state, 'councilAuthorityStart');
    return {
      formed:!!council,
      authority:authority,
      consentBelow:rule(state, 'councilConsentBelow') || 35,
      charterAbove:rule(state, 'councilCharterAbove') || 70,
      needsConsent:!!council &&
        authority < (rule(state, 'councilConsentBelow') || 35),
      seats:seats,
      seated:seated,
      vacancyIds:seats.filter(function (seat) {
        return !seat.holderId;
      }).map(function (seat) {
        return seat.id;
      }),
      averageMemberStanding:memberCount
        ? memberStanding / memberCount : 0,
      averageVassalStanding:vassalIds.length
        ? vassalStanding / vassalIds.length : 0,
      schemerIds:schemers,
      sycophantIds:sycophants
    };
  };

  /* Read-only recommendation used by Council management. Reservations affect
     automatic filling and this suggestion, but never prevent manual choice. */
  FB.councilRecommendation = function (state, seatId) {
    const summary = FB.councilSummary(state);
    const seat = FB.councilSeat(seatId, state);
    if (!summary || !seat) return null;
    const candidates = FB.playerVassals(state).filter(function (rid) {
      return !summary.seated[rid] &&
        FB.councilHolderEligible(state, seat, rid, true) &&
        !FB.isProtected(state, 'councilRealm', rid);
    });
    candidates.sort(function (a, b) {
      const ra = state.realms[a], rb = state.realms[b];
      const rank = (rb && rb.rank || 1) - (ra && ra.rank || 1);
      if (rank) return rank;
      const value = standing(state, b) - standing(state, a);
      if (value) return value;
      return a < b ? -1 : a > b ? 1 : 0;
    });
    return FB.governments.call(state, 'player', 'council', 'vacancy', { seat:seat, candidates:candidates });
  };

  /* sum of office bonuses of one key (tax/levy/build/piety/plot) */
  FB.councilBonus = function (state, key) {
    const summary = FB.councilSummary(state);
    if (!summary || !summary.formed) return 0;
    let sum = 0;
    for (const seat of summary.seats) {
      if (seat.bonusKey === key) sum += seat.bonusAmount;
    }
    return sum;
  };

  FB.councilAvgStanding = function (state) {
    const summary = FB.councilSummary(state);
    return summary ? summary.averageMemberStanding : 0;
  };
  FB.councilAvgOpinion = FB.councilAvgStanding;

  FB.effectiveCrownAuthority = function (state) {
    const base = state.council && state.council.authority !== undefined
      ? state.council.authority : rule(state, 'councilAuthorityStart');
    return FB.clamp(base + (FB.fiscalAuthority ? FB.fiscalAuthority(state) : 0), 0, 100);
  };

  FB.councilAuthority = function (state, amt) {
    if (!FB.councilActive(state)) return;
    /* Authority is often changed after an explicit dismissal or punishment.
       Re-healing an already assembled board here would fill that vacancy in
       the middle of the same action, sometimes with the officer just removed. */
    const c = state.council || FB.councilEnsure(state);
    if (!c) return;
    if (c.authority === undefined) c.authority = rule(state, 'councilAuthorityStart');
    c.authority = FB.clamp(c.authority + amt, 0, 100);
  };

  /* below this the great deeds are beyond the crown: the council will not
     suffer extraordinary taxes or revoked fiefs */
  FB.councilNeedsConsent = function (state) {
    return FB.political.consent(state, { kind:'realm', id:'player' },
      'extraordinary_tax', {}).reason === 'council_consent';
  };

  /* the slow gravity of custom: over-mighty authority erodes, a cowed crown
     quietly reasserts itself — resting near the middle */
  FB.councilYearly = function (state) {
    const c = FB.councilEnsure(state);
    if (!c) return;
    const rest = rule(state, 'councilAuthorityRest');
    if (c.authority > rest) c.authority = Math.max(rest, c.authority - rule(state, 'councilAuthorityYearlyFall'));
    else if (c.authority < rest) c.authority = Math.min(rest, c.authority + rule(state, 'councilAuthorityYearlyRise'));
  };

  FB.councilAppoint = function (state, seatId, rid, options) {
    options = options || {};
    const c = FB.councilEnsure(state);
    const seat = FB.councilSeat(seatId, state);
    const r = rid && state.realms[rid];
    if (!c || !seat || !r || !FB.councilHolderEligible(state, seat, rid, true)) return;
    if (!options.confirmed && FB.councilAppointmentStatus) {
      const status = FB.councilAppointmentStatus(state, seatId, rid);
      if (!status.ready) return false;
      if (status.requiresConfirmation) {
        const election = FB.beginCouncilConfirmation(state, seatId, rid);
        return election ? { pending:true, election:election } : false;
      }
    }
    // no man holds two offices; the displaced go back to the benches
    for (const s of FB.councilSeats(state)) {
      if (c.seats[s.id] === rid) c.seats[s.id] = null;
    }
    const old = c.seats[seatId];
    c.seats[seatId] = rid;
    adjustStanding(state, rid, rule(state, 'councilAppointStanding'), 'appointment');
    if (old && old !== rid) adjustStanding(state, old, rule(state, 'councilAppointReplacedStanding'), 'replacement');
    FB.councilAuthority(state, rule(state, 'councilAppointAuthority')); // every appointment embeds a magnate
    FB.news(state, FB.msg('news.council.appointed',
      '🏛 {ruler} of {realm} is raised to your council.', { ruler: r.ruler.name, realm: FB.realmNameParam(state, r) }));
    return { appointed:true, seatId:seatId, holderId:rid };
  };

  FB.councilDismiss = function (state, seatId) {
    const c = FB.councilEnsure(state);
    const seat = FB.councilSeat(seatId, state);
    if (!c || !seat) return;
    const rid = c.seats[seatId];
    if (!rid) return;
    if (FB.councilDismissalStatus) {
      const status = FB.councilDismissalStatus(state, seatId);
      if (!status.ready) return false;
    }
    c.seats[seatId] = null;
    const r = state.realms[rid];
    adjustStanding(state, rid, rule(state, 'councilDismissStanding'), 'dismissal');
    FB.councilAuthority(state, rule(state, 'councilDismissAuthority')); // the crown asserts its prerogative
    FB.news(state, FB.msg('news.council.dismissed',
      '🏛 {ruler} of {realm} is dismissed from your council — and will not forget it.',
      { ruler: r ? r.ruler.name : '?', realm: r ? FB.realmNameParam(state, r) : '?' }));
    return true;
  };

  /* Compatibility entry point: Council callers use the same rank-priced,
     recipient-cooled ruler gift as every ruler sheet. */
  FB.councilGift = function (state, rid) {
    const r = rid && state.realms[rid];
    if (!r || !r.alive || r.liege !== 'player' || !FB.giveRulerCashGift) return false;
    return FB.giveRulerCashGift(state, rid);
  };

  /* ---------- event helpers (FB.fns.council_* — triggers & effects) ---------- */

  function memberByTemper(state, traits, minOp, maxOp) {
    const ms = FB.councilMembers(state);
    const pool = [];
    for (const m of ms) {
      const op = standing(state, m.rid);
      if (traits && traits.indexOf(m.realm.ruler.trait) < 0) continue;
      if (minOp !== undefined && op < minOp) continue;
      if (maxOp !== undefined && op > maxOp) continue;
      pool.push(m);
    }
    return pool.length ? FB.pick(pool) : null;
  }
  FB.councilSchemers = function (state) {
    const out = [];
    const summary = FB.councilSummary(state);
    if (!summary || !summary.formed) return out;
    for (const seat of summary.seats) {
      if (!seat.holderId ||
          summary.schemerIds.indexOf(seat.holderId) < 0) continue;
      const realm = state.realms[seat.holderId];
      if (!realm) continue;
      out.push({
        seat:FB.councilSeat(seat.id, state),
        rid:seat.holderId,
        realm:realm
      });
    }
    out.sort(function (a, b) {
      return a.rid < b.rid ? -1 : (a.rid > b.rid ? 1 : 0);
    });
    return out;
  };
  function schemer(state) {
    const pool = FB.councilSchemers(state);
    return pool.length ? FB.pick(pool) : null;
  }
  function sycophant(state) {
    return memberByTemper(state, null, rule(state, 'councilSycophantStandingFrom'));
  }
  FB.councilDecisionSeat = function (state, role) {
    const summary = FB.councilSummary(state);
    if (!summary || !summary.formed) return null;
    for (const seat of summary.seats) {
      // A period seat declares its own roles.
      const def = FBDATA.councilSeatRoles[seat.id] ? null : seatDefinition(state, seat.id);
      const roles = FBDATA.councilSeatRoles[seat.id] || def && def.roles || [];
      if (roles.indexOf(role) >= 0 && seat.effective) return seat;
    }
    return null;
  };
  function homeCounty(state) {
    const pid = state.player.provinceId;
    return pid && FB.world.byId[pid] ? pid : null;
  }
  function localModifier(state, id) {
    const pid = homeCounty(state);
    return !!(pid && FB.hasModifier && FB.hasModifier(state, id, pid));
  }
  /* Economy as data: the council targets of the effect vocabulary
     (js/parliament.js runs the steps). Each returns the realms a standing
     step names, with today's selection and draw order: member is a
     flatterer or any member (one draw), random_member draws among the
     members, seat is the effective holder of the step's role, board is every
     member, board_first the first count members, vassals every direct vassal
     and unseated_schemer the first unseated vassal with a schemer trait. A
     target marked skipZero changes no Standing for a zero amount. */
  function unseatedSchemer(state) {
    const c = state.council;
    if (!c) return null;
    const traits = schemerTraits();
    const seated = {};
    for (const s of FB.councilSeats(state)) if (c.seats[s.id]) seated[c.seats[s.id]] = 1;
    for (const vid of FB.playerVassals(state)) {
      if (!seated[vid] && traits.indexOf((state.realms[vid].ruler || {}).trait) >= 0) return vid;
    }
    return null;
  }
  FB.councilEffectTargets = {
    member:function (state) {
      const m = sycophant(state) || FB.pick(FB.councilMembers(state));
      return m ? [m.rid] : [];
    },
    random_member:function (state) {
      const ms = FB.councilMembers(state);
      return ms.length ? [FB.pick(ms).rid] : [];
    },
    schemer:function (state) {
      const m = schemer(state);
      return m ? [m.rid] : [];
    },
    seat:function (state, step) {
      const seat = FB.councilDecisionSeat(state, step.role);
      return seat && seat.holderId ? [seat.holderId] : [];
    },
    board:function (state) {
      return FB.councilMembers(state).map(function (m) { return m.rid; });
    },
    board_first:function (state, step, count) {
      return FB.councilMembers(state).slice(0, count).map(function (m) { return m.rid; });
    },
    vassals:function (state) { return FB.playerVassals(state); },
    unseated_schemer:function (state) {
      const vid = unseatedSchemer(state);
      return vid ? [vid] : [];
    }
  };
  FB.councilEffectTargets.seat.skipZero = true;
  FB.councilEffectTargets.board.skipZero = true;
  FB.councilEffectTargets.board_first.counted = true;
  FB.councilAdjustStanding = adjustStanding;
  FB.councilRule = rule;

  FB.fns = FB.fns || {};
  /* triggers */
  FB.fns.council_has_members = function (state) { return FB.councilMembers(state).length > 0; };
  FB.fns.council_two_members = function (state) { return FB.councilMembers(state).length >= 2; };
  FB.fns.council_has_schemer = function (state) {
    return FB.councilSchemers(state).length > 0;
  };
  FB.fns.council_has_sycophant = function (state) { return !!sycophant(state); };
  FB.fns.council_market_charter_due = function (state) {
    return (!FB.hasCapability ||
      (FB.hasCapability(state, 'permanent_markets') &&
       FB.hasCapability(state, 'sealed_documents'))) &&
      !!FB.councilDecisionSeat(state, 'market') && !!homeCounty(state) &&
      !localModifier(state, 'market_charter') &&
      !localModifier(state, 'contested_tolls');
  };
  FB.fns.council_muster_due = function (state) {
    return !!FB.councilDecisionSeat(state, 'muster') && !!homeCounty(state) &&
      !localModifier(state, 'muster_burden') &&
      !localModifier(state, 'levy_exemption');
  };
  FB.fns.council_domain_pressure_due = function (state) {
    const summary = FB.councilSummary(state);
    return !!summary && summary.formed &&
      summary.authority < summary.charterAbove &&
      summary.seats.some(function (seat) { return !!seat.holderId; }) &&
      !!homeCounty(state) && FB.domainOver(state) > 0;
  };
  FB.fns.council_sanctuary_due = function (state) {
    return !!FB.councilDecisionSeat(state, 'almonry') && !!homeCounty(state) &&
      !localModifier(state, 'levy_exemption') &&
      !localModifier(state, 'contested_tolls');
  };
  FB.fns.council_scheme_ripe = function (state) {
    // the plot thickens while no Chamberlain watches the shadows
    if (!FB.fns.council_has_schemer(state)) return false;
    const c = state.council;
    return !(c && c.seats && c.seats.chamberlain);
  };
  FB.fns.council_scheme_watched = function (state) {
    if (!schemer(state)) return false;
    const c = state.council;
    return !!(c && c.seats && c.seats.chamberlain);
  };
  FB.fns.council_charter_due = function (state) {
    const c = FB.councilEnsure(state);
    if (!c || !FB.councilMembers(state).length) return false;
    return FB.effectiveCrownAuthority(state) >= (rule(state, 'councilCharterAbove') || 70) &&
      FB.councilAvgStanding(state) < rule(state, 'councilCharterStandingBelow');
  };
  FB.fns.council_has_unseated = function (state) {
    const c = FB.councilEnsure(state);
    if (!c) return false;
    const seats = FB.councilSeats(state);
    const traits = schemerTraits();
    const seated = {};
    for (const s of seats) if (c.seats[s.id]) seated[c.seats[s.id]] = 1;
    for (const vid of FB.playerVassals(state)) {
      if (!seated[vid] &&
          traits.indexOf((state.realms[vid].ruler || {}).trait) >= 0) return true;
    }
    return false;
  };

  /* effects. The flattery, favour, refused seat, mercy, festering scheme,
     charter, defiance held, waved gift, feud outcome and seat and board
     decision effects are rows of the effect vocabulary
     (FBDATA.institutionEffects, run by js/parliament.js); the effects below
     choose seats, dismiss, pay or pair members and stay in code. */
  FB.fns.council_seat_demand_yes = function (state) {
    const c = FB.councilEnsure(state);
    if (!c) return;
    const seats = FB.councilSeats(state);
    const traits = schemerTraits();
    const seated = {};
    for (const s of seats) if (c.seats[s.id]) seated[c.seats[s.id]] = 1;
    let who = null;
    for (const vid of FB.playerVassals(state)) {
      if (!seated[vid] &&
          traits.indexOf((state.realms[vid].ruler || {}).trait) >= 0) {
        who = vid;
        break;
      }
    }
    if (!who) return;
    // a vacant office first; else he elbows out the least-loved officer
    let seatId = null;
    for (const s of seats) if (!c.seats[s.id]) { seatId = s.id; break; }
    if (!seatId) {
      let worstOp = Infinity;
      for (const s of seats) {
        const op = standing(state, c.seats[s.id]);
        if (op < worstOp) { worstOp = op; seatId = s.id; }
      }
    }
    const appointed = FB.councilAppoint(state, seatId, who);
    if (!appointed) return;
    adjustStanding(state, who, rule(state, 'councilSeatDemandYesStanding'), 'seat_demand_yes');
    FB.councilAuthority(state, rule(state, 'councilSeatDemandYesAuthority'));
  };
  FB.fns.council_scheme_punish = function (state) {
    const m = schemer(state);
    if (!m) return;
    const c = state.council;
    const dismissal = FB.councilDismissalStatus
      ? FB.councilDismissalStatus(state, m.seat.id) : { ready:true };
    if (!dismissal.ready) {
      adjustStanding(state, m.rid, rule(state, 'councilSchemePunishStanding'), 'scheme_exposed');
      FB.councilAuthority(state, rule(state, 'councilSchemePunishAuthority'));
      FB.news(state, FB.msg('news.council.scheme_holder_protected',
        '🕸 Evidence stains {ruler} of {realm}, but the charter keeps the confirmed officer at the board for the protected term.',
        { ruler:m.realm.ruler.name, realm:FB.realmNameParam(state, m.realm) }));
      return;
    }
    if (c && c.seats[m.seat.id] === m.rid) c.seats[m.seat.id] = null;
    adjustStanding(state, m.rid, rule(state, 'councilSchemePunishStanding'), 'scheme_punish');
    FB.councilAuthority(state, rule(state, 'councilSchemePunishAuthority'));
    FB.news(state, FB.msg('news.council.scheme_punished',
      '🕸 {ruler} of {realm} is dragged from the council board in disgrace.',
      { ruler: m.realm.ruler.name, realm: FB.realmNameParam(state, m.realm) }));
  };
  FB.fns.council_scheme_rooted = function (state) {
    // the king's own hunt finds the spider (skill-chance success path)
    FB.fns.council_scheme_punish(state);
  };
  /* Council lines the effect vocabulary's news step names. */
  FB.councilEffectNews = {
    charter_sealed:function (state) {
      FB.news(state, FB.msg('news.council.charter_sealed',
        '📜 You set your seal to the charter of liberties. The {term:baron.other} disperse, satisfied — for now.', {}));
    }
  };
  FB.fns.council_defy_fail = function (state) {
    // the angriest magnate answers defiance with steel
    const vs = FB.playerVassals(state);
    if (!vs.length) return;
    let worst = vs[0];
    for (const v of vs) {
      if (standing(state, v) < standing(state, worst)) worst = v;
    }
    adjustStanding(state, worst, rule(state, 'councilDefyFailStanding'), 'defy_fail');
    FB.queueEvent(state, 'vassal_revolt', { rid:worst });
  };
  FB.fns.council_gift_take = function (state, ctx) {
    if (ctx && ctx.treasuryPaid) return false;
    const m = sycophant(state) || FB.pick(FB.councilMembers(state));
    if (!FB.treasuryTransfer(state, m ? FB.treasuryCounterparty(state, m.rid) : null, 'player',
      rule(state, 'councilGiftTakeGold'), true)) return false;
    if (ctx) ctx.treasuryPaid = true;
    if (m) adjustStanding(state, m.rid, rule(state, 'councilGiftTakeStanding'), 'gift_take');
  };
  FB.fns.council_feud_side = function (state) {
    const ms = FB.councilMembers(state);
    if (ms.length < 2) return;
    const a = FB.pick(ms);
    let b = FB.pick(ms);
    let guard = 0;
    while (b.rid === a.rid && guard++ < 10) b = FB.pick(ms);
    const side = rule(state, 'councilFeudSideStanding');
    adjustStanding(state, a.rid, side, 'feud_side');
    adjustStanding(state, b.rid, -side, 'feud_side');
  };

  function councilPlotMember(state, ctx) {
    if (!FB.activePlotContext ||
        !FB.activePlotContext(state, 'council_counter', ctx)) return null;
    for (const member of FB.councilSchemers(state)) {
      if (ctx && member.rid === ctx.realmId) return member;
    }
    return null;
  }

  FB.fns.plot_council_expose = function (state, ctx) {
    const member = councilPlotMember(state, ctx);
    if (!member) {
      if (state.player.plot && state.player.plot.id === 'council_counter') {
        FB.fns.plot_end(state);
      }
      return false;
    }
    const dismissal = FB.councilDismissalStatus
      ? FB.councilDismissalStatus(state, member.seat.id) : { ready:true };
    if (!dismissal.ready) {
      adjustStanding(state, member.rid, rule(state, 'councilPlotExposeStanding'), 'plot_exposed_protected');
      FB.councilAuthority(state, rule(state, 'councilPlotExposeAuthority'));
      FB.news(state, FB.msg('news.council.plot_exposed_protected',
        '🕸 {ruler} of {realm} is exposed before the board, but the charter preserves the confirmed term.',
        { ruler:member.realm.ruler.name, realm:FB.realmNameParam(state, member.realm) }));
      FB.fns.plot_end(state);
      return true;
    }
    if (state.council && state.council.seats[member.seat.id] === member.rid) {
      state.council.seats[member.seat.id] = null;
    }
    adjustStanding(state, member.rid, rule(state, 'councilPlotExposeStanding'), 'plot_exposed');
    FB.councilAuthority(state, rule(state, 'councilPlotExposeAuthority'));
    FB.news(state, FB.msg('news.council.plot_exposed',
      '🕸 {ruler} of {realm} is exposed and driven from the Council board.',
      { ruler:member.realm.ruler.name, realm:FB.realmNameParam(state, member.realm) }));
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_council_mercy = function (state, ctx) {
    const member = councilPlotMember(state, ctx);
    if (!member) {
      if (state.player.plot && state.player.plot.id === 'council_counter') {
        FB.fns.plot_end(state);
      }
      return false;
    }
    adjustStanding(state, member.rid, rule(state, 'councilPlotMercyStanding'), 'plot_mercy');
    FB.councilAuthority(state, rule(state, 'councilPlotMercyAuthority'));
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_council_manufacture = function (state, ctx) {
    const member = councilPlotMember(state, ctx);
    if (!member) {
      if (state.player.plot && state.player.plot.id === 'council_counter') {
        FB.fns.plot_end(state);
      }
      return false;
    }
    state.player.prestige += rule(state, 'councilPlotManufacturePrestige');
    return FB.fns.plot_council_expose(state, ctx);
  };

  FB.fns.plot_council_failure = function (state, ctx) {
    const member = councilPlotMember(state, ctx);
    if (member) adjustStanding(state, member.rid, rule(state, 'councilPlotFailureStanding'), 'plot_failure');
    FB.councilAuthority(state, rule(state, 'councilPlotFailureAuthority'));
    FB.fns.plot_end(state);
    return !!member;
  };

  FB.fns.plot_council_discovery = function (state, ctx) {
    const member = councilPlotMember(state, ctx);
    if (member) adjustStanding(state, member.rid, rule(state, 'councilPlotDiscoveryStanding'), 'plot_discovery');
    FB.councilAuthority(state, rule(state, 'councilPlotDiscoveryAuthority'));
    FB.fns.plot_end(state);
    return !!member;
  };
  FB.fns.council_war_chest = function (state) {
    const p = state.player;
    const ms = FB.councilMembers(state);
    const share = rule(state, 'councilWarChestGold');
    const gold = share * Math.max(1, ms.length);
    if (ms.length) {
      for (const m of ms) FB.treasuryTransfer(state, FB.treasuryCounterparty(state, m.rid), 'player', share, true);
    } else FB.treasuryTransfer(state, null, 'player', gold, true);
    FB.councilAuthority(state, rule(state, 'councilWarChestAuthority'));
    const chestStanding = rule(state, 'councilWarChestStanding');
    for (const m of ms) adjustStanding(state, m.rid, chestStanding, 'war_chest');
    FB.news(state, FB.msg('news.council.war_chest',
      '💰 The council grants a war subsidy of {money:gold} — and notes the precedent.', { gold: gold }));
  };
})();
