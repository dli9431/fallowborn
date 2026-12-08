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
     places and no vacant seat is offered. */
  FB.councilSeats = function (state) {
    const enabled = function (context) { return FB.systemEnabled(state, 'royal_council', context); };
    const open = !state || enabled();
    const seated = !open && state.council && state.council.seats;
    const kept = seated ? { standing:true } : undefined;
    if (!open && (!seated || !enabled(kept))) return [];
    const out = [];
    const table = FBDATA.councilSeats || {};
    for (const id in table) {
      if (!Object.prototype.hasOwnProperty.call(table, id)) continue;
      const def = table[id];
      if (!def || (state && (!FB.station.has(state.player, def.station || 'mayHoldCouncil', state) ||
          def.station === undefined && !FB.station.reaches(state.player, def.tierMin, state) ||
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
  FB.councilSeatName = function (state, id) {
    const def = FBDATA.councilSeats && FBDATA.councilSeats[id];
    return def ? FB.dataText(state, state && state.player.charId,
      'councilSeat', id, def, 'name', {}) : id;
  };
  FB.councilSeatDescription = function (state, id) {
    const def = FBDATA.councilSeats && FBDATA.councilSeats[id];
    return def ? FB.dataText(state, state && state.player.charId,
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

  FB.councilHolderEligible = function (state, seat, rid, appointment) {
    const realm = rid && state.realms[rid];
    if (!seat || seat.holderEligibility !== 'direct_vassal' ||
        !realm || !realm.alive || realm.liege !== 'player') return false;
    return !(appointment && FB.intrigueRealmRulerCaptive &&
      FB.intrigueRealmRulerCaptive(state, rid));
  };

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
    if (fresh) state.council = { authority: 60, seats: {} };
    const c = state.council;
    if (!c.seats) c.seats = {};
    if (c.authority === undefined) c.authority = 60;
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
        const chosen = FB.governments.call(state, 'player', 'council', 'vacancy', {
          seat:s, candidates:cand.slice()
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
    let memberStanding = 0;
    let memberCount = 0;
    for (const seat of FB.councilSeats(state)) {
      const holderId = council && council.seats &&
        council.seats[seat.id] || null;
      const realm = holderId && state.realms[holderId];
      const valid = FB.councilHolderEligible(state, seat, holderId, false);
      const value = valid ? standing(state, holderId) : 0;
      const effective = valid && value > -50;
      if (valid) {
        seated[holderId] = seat.id;
        memberStanding += value;
        memberCount++;
        if (traits.indexOf((realm.ruler || {}).trait) >= 0 &&
            value <= -1) schemers.push(holderId);
        if (value >= 20) sycophants.push(holderId);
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
      ? FB.effectiveCrownAuthority(state) : 60;
    return {
      formed:!!council,
      authority:authority,
      consentBelow:FBDATA.balance.councilConsentBelow || 35,
      charterAbove:FBDATA.balance.councilCharterAbove || 70,
      needsConsent:!!council &&
        authority < (FBDATA.balance.councilConsentBelow || 35),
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
    const base = state.council && state.council.authority !== undefined ? state.council.authority : 60;
    return FB.clamp(base + (FB.fiscalAuthority ? FB.fiscalAuthority(state) : 0), 0, 100);
  };

  FB.councilAuthority = function (state, amt) {
    if (!FB.councilActive(state)) return;
    /* Authority is often changed after an explicit dismissal or punishment.
       Re-healing an already assembled board here would fill that vacancy in
       the middle of the same action, sometimes with the officer just removed. */
    const c = state.council || FB.councilEnsure(state);
    if (!c) return;
    if (c.authority === undefined) c.authority = 60;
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
    if (c.authority > 50) c.authority = Math.max(50, c.authority - 2);
    else if (c.authority < 50) c.authority = Math.min(50, c.authority + 1);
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
    adjustStanding(state, rid, 10, 'appointment');
    if (old && old !== rid) adjustStanding(state, old, -8, 'replacement');
    FB.councilAuthority(state, -2); // every appointment embeds a magnate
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
    adjustStanding(state, rid, -15, 'dismissal');
    FB.councilAuthority(state, 4); // the crown asserts its prerogative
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
  function sycophant(state) { return memberByTemper(state, null, 20); }
  FB.councilDecisionSeat = function (state, role) {
    const summary = FB.councilSummary(state);
    if (!summary || !summary.formed) return null;
    for (const seat of summary.seats) {
      const roles = FBDATA.councilSeatRoles[seat.id] || [];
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
  function noteSeatDecision(state, role, authority, seatStanding, source) {
    const seat = FB.councilDecisionSeat(state, role);
    FB.councilAuthority(state, authority);
    if (seat && seat.holderId && seatStanding) {
      adjustStanding(state, seat.holderId, seatStanding, source);
    }
  }
  function noteBoardDecision(state, authority, memberStanding, source) {
    FB.councilAuthority(state, authority);
    for (const member of FB.councilMembers(state)) {
      if (memberStanding) {
        adjustStanding(state, member.rid, memberStanding, source);
      }
    }
  }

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
    return FB.effectiveCrownAuthority(state) >= (FBDATA.balance.councilCharterAbove || 70) &&
      FB.councilAvgStanding(state) < -5;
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

  /* effects */
  FB.fns.council_flatter_kind = function (state) {
    const m = sycophant(state) || FB.pick(FB.councilMembers(state));
    if (m) adjustStanding(state, m.rid, 8, 'flatter_kind');
  };
  FB.fns.council_flatter_cold = function (state) {
    const m = sycophant(state) || FB.pick(FB.councilMembers(state));
    if (m) adjustStanding(state, m.rid, -8, 'flatter_cold');
    FB.councilAuthority(state, 2);
  };
  FB.fns.council_pet_grant = function (state) {
    const ms = FB.councilMembers(state);
    if (ms.length) adjustStanding(state, FB.pick(ms).rid, 12, 'pet_grant');
  };
  FB.fns.council_pet_deny = function (state) {
    const ms = FB.councilMembers(state);
    if (ms.length) adjustStanding(state, FB.pick(ms).rid, -8, 'pet_deny');
  };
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
    adjustStanding(state, who, 5, 'seat_demand_yes');
    FB.councilAuthority(state, -1);
  };
  FB.fns.council_seat_demand_no = function (state) {
    const c = FB.councilEnsure(state);
    if (!c) return;
    const seats = FB.councilSeats(state);
    const traits = schemerTraits();
    const seated = {};
    for (const s of seats) if (c.seats[s.id]) seated[c.seats[s.id]] = 1;
    for (const vid of FB.playerVassals(state)) {
      if (!seated[vid] &&
          traits.indexOf((state.realms[vid].ruler || {}).trait) >= 0) {
        adjustStanding(state, vid, -12, 'seat_demand_no');
        break;
      }
    }
    FB.councilAuthority(state, 2);
  };
  FB.fns.council_scheme_punish = function (state) {
    const m = schemer(state);
    if (!m) return;
    const c = state.council;
    const dismissal = FB.councilDismissalStatus
      ? FB.councilDismissalStatus(state, m.seat.id) : { ready:true };
    if (!dismissal.ready) {
      adjustStanding(state, m.rid, -10, 'scheme_exposed');
      FB.councilAuthority(state, 3);
      FB.news(state, FB.msg('news.council.scheme_holder_protected',
        '🕸 Evidence stains {ruler} of {realm}, but the charter keeps the confirmed officer at the board for the protected term.',
        { ruler:m.realm.ruler.name, realm:FB.realmNameParam(state, m.realm) }));
      return;
    }
    if (c && c.seats[m.seat.id] === m.rid) c.seats[m.seat.id] = null;
    adjustStanding(state, m.rid, -10, 'scheme_punish');
    FB.councilAuthority(state, 3);
    FB.news(state, FB.msg('news.council.scheme_punished',
      '🕸 {ruler} of {realm} is dragged from the council board in disgrace.',
      { ruler: m.realm.ruler.name, realm: FB.realmNameParam(state, m.realm) }));
  };
  FB.fns.council_scheme_mercy = function (state) {
    const m = schemer(state);
    if (m) adjustStanding(state, m.rid, 12, 'scheme_mercy');
  };
  FB.fns.council_scheme_rooted = function (state) {
    // the king's own hunt finds the spider (skill-chance success path)
    FB.fns.council_scheme_punish(state);
  };
  FB.fns.council_scheme_fest = function (state) {
    // whispers turn the board: one random officer thinks less of you
    const ms = FB.councilMembers(state);
    if (ms.length) adjustStanding(state, FB.pick(ms).rid, -10, 'scheme_fest');
  };
  FB.fns.council_charter_seal = function (state) {
    FB.councilAuthority(state, -25);
    for (const vid of FB.playerVassals(state)) {
      adjustStanding(state, vid, 15, 'charter_seal');
    }
    if (FB.grantPrivilege) {
      FB.grantPrivilege(state, 'office_confirmation', {
        sourceType:'charter', sourceId:'council_charter',
        grantorType:'realm', grantorId:'player'
      });
    }
    FB.news(state, FB.msg('news.council.charter_sealed',
      '📜 You set your seal to the charter of liberties. The {term:baron.other} disperse, satisfied — for now.', {}));
  };
  FB.fns.council_defy_hold = function (state) {
    FB.councilAuthority(state, 5);
    for (const vid of FB.playerVassals(state)) {
      adjustStanding(state, vid, -5, 'defy_hold');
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
    adjustStanding(state, worst, -25, 'defy_fail');
    FB.queueEvent(state, 'vassal_revolt', { rid:worst });
  };
  FB.fns.council_gift_take = function (state, ctx) {
    if (ctx && ctx.treasuryPaid) return false;
    const m = sycophant(state) || FB.pick(FB.councilMembers(state));
    if (!FB.treasuryTransfer(state, m ? FB.treasuryCounterparty(state, m.rid) : null, 'player', 20, true)) return false;
    if (ctx) ctx.treasuryPaid = true;
    if (m) adjustStanding(state, m.rid, 5, 'gift_take');
  };
  FB.fns.council_gift_wave = function (state) {
    const m = sycophant(state) || FB.pick(FB.councilMembers(state));
    if (m) adjustStanding(state, m.rid, -3, 'gift_wave');
  };
  FB.fns.council_feud_side = function (state) {
    const ms = FB.councilMembers(state);
    if (ms.length < 2) return;
    const a = FB.pick(ms);
    let b = FB.pick(ms);
    let guard = 0;
    while (b.rid === a.rid && guard++ < 10) b = FB.pick(ms);
    adjustStanding(state, a.rid, 10, 'feud_side');
    adjustStanding(state, b.rid, -10, 'feud_side');
  };
  FB.fns.council_feud_peace = function (state) {
    const ms = FB.councilMembers(state);
    for (const m of ms.slice(0, 3)) {
      adjustStanding(state, m.rid, 8, 'feud_peace');
    }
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
      adjustStanding(state, member.rid, -10, 'plot_exposed_protected');
      FB.councilAuthority(state, 3);
      FB.news(state, FB.msg('news.council.plot_exposed_protected',
        '🕸 {ruler} of {realm} is exposed before the board, but the charter preserves the confirmed term.',
        { ruler:member.realm.ruler.name, realm:FB.realmNameParam(state, member.realm) }));
      FB.fns.plot_end(state);
      return true;
    }
    if (state.council && state.council.seats[member.seat.id] === member.rid) {
      state.council.seats[member.seat.id] = null;
    }
    adjustStanding(state, member.rid, -10, 'plot_exposed');
    FB.councilAuthority(state, 3);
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
    adjustStanding(state, member.rid, 12, 'plot_mercy');
    FB.councilAuthority(state, -6);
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
    state.player.prestige += 5;
    return FB.fns.plot_council_expose(state, ctx);
  };

  FB.fns.plot_council_failure = function (state, ctx) {
    const member = councilPlotMember(state, ctx);
    if (member) adjustStanding(state, member.rid, -10, 'plot_failure');
    FB.councilAuthority(state, 6);
    FB.fns.plot_end(state);
    return !!member;
  };

  FB.fns.plot_council_discovery = function (state, ctx) {
    const member = councilPlotMember(state, ctx);
    if (member) adjustStanding(state, member.rid, -6, 'plot_discovery');
    FB.councilAuthority(state, 4);
    FB.fns.plot_end(state);
    return !!member;
  };
  FB.fns.council_feud_fail = function (state) {
    const ms = FB.councilMembers(state);
    for (const m of ms.slice(0, 3)) {
      adjustStanding(state, m.rid, -6, 'feud_fail');
    }
  };
  FB.fns.council_market_concession = function (state) {
    noteSeatDecision(state, 'market', -3, 5, 'market_concession');
  };
  FB.fns.council_market_prerogative = function (state) {
    noteSeatDecision(state, 'market', 4, 8, 'market_prerogative');
  };
  FB.fns.council_toll_refusal = function (state) {
    noteSeatDecision(state, 'market', 2, -5, 'toll_refusal');
  };
  FB.fns.council_muster_impose = function (state) {
    noteSeatDecision(state, 'muster', 3, 6, 'muster_impose');
  };
  FB.fns.council_muster_concede = function (state) {
    noteSeatDecision(state, 'muster', -4, -6, 'muster_concede');
  };
  FB.fns.council_muster_supply = function (state) {
    noteSeatDecision(state, 'muster', -1, 2, 'muster_supply');
  };
  FB.fns.council_domain_prepare = function (state) {
    noteBoardDecision(state, -4, 3, 'domain_prepare');
  };
  FB.fns.council_domain_custom = function (state) {
    noteBoardDecision(state, -2, 1, 'domain_custom');
  };
  FB.fns.council_domain_refuse = function (state) {
    noteBoardDecision(state, 4, -5, 'domain_refuse');
  };
  FB.fns.council_sanctuary_confirm = function (state) {
    noteSeatDecision(state, 'almonry', -3, 6, 'sanctuary_confirm');
  };
  FB.fns.council_sanctuary_tax = function (state) {
    noteSeatDecision(state, 'almonry', 3, -8, 'sanctuary_tax');
  };
  FB.fns.council_sanctuary_relief = function (state) {
    noteSeatDecision(state, 'almonry', -1, 4, 'sanctuary_relief');
  };
  FB.fns.council_war_chest = function (state) {
    const p = state.player;
    const ms = FB.councilMembers(state);
    const gold = 10 * Math.max(1, ms.length);
    if (ms.length) {
      for (const m of ms) FB.treasuryTransfer(state, FB.treasuryCounterparty(state, m.rid), 'player', 10, true);
    } else FB.treasuryTransfer(state, null, 'player', gold, true);
    FB.councilAuthority(state, -6);
    for (const m of ms) adjustStanding(state, m.rid, -5, 'war_chest');
    FB.news(state, FB.msg('news.council.war_chest',
      '💰 The council grants a war subsidy of {money:gold} — and notes the precedent.', { gold: gold }));
  };
})();
