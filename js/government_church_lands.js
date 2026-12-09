/* Lands and lay protectors of religious rulers.

   Two powers (data/government_powers_church.js) open this to a realm bound to
   a religious office (js/government_ecclesiastical.js), whatever its religion.

   church_lands. Each county the office holds is run by custom until its ruler
   chooses otherwise:
     a steward   someone who lives in these lands runs it for a wage
     a lease     a neighboring lord pays a fine now and a fixed rent each season,
                 and keeps what the county brings in until the lease ends
     farming     the office stocks and works the land itself, at a cost in
                 popular support
   A ruler who holds too much loses most of what each county could bring in.
   Any of the three brings in at least landYield percent of it.

   lay_protector. A neighboring lord or a captain defends the lands for pay or a
   share of their income. Their men join the defending host the way an ally's
   do (FB.alliedReinforcement). A lord never sends more than a part of the men
   their own realm can raise. The stronger a protector is beside the office's
   own men, the likelier they are to seize a county's dues. A lord left alone
   there comes to hold court by custom, as an ordinary authority right. The
   ruler can settle it by charter, find someone as strong, go to court or appeal
   to a superior.

   The public treasury pays and is paid. Household money is never touched.
   Everything the ruler decides needs a sitting, recognized ruler, and new grants
   need the chapter's assent where there is one. In a vacancy what was granted
   goes on and nothing new is granted.

   Saved in s.churchLands[realmId], only once a ruler uses it or opens with a
   protector:
     paid       the last season settled
     counties   county id to one of { steward }, { tenant, rent, end } or
                { farmed }, each with last, what it changed last season
     protector  lord or captain, men, pay or share, since, quiet (no seizure
                before this turn), unpaid, tried (last day in court) and
                held: { county, since, rightId }
   Anything missing or out of date reads as the custom. Reading draws no random
   number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var L = FB.churchLands = {};
  var E = FB.ecclesiasticalGovernment, Q = FB.political, P = FB.governmentPowers;
  var LANDS = 'church_lands', GUARD = 'lay_protector', ME = 'player', ADULT = 16, YEAR = 360;
  // The skills that count: running a county, leading men, pleading a case.
  var STEWARD = 'ste', CAPTAIN = 'mar', JUDGE = 'lea';

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  function amount(max) { return { type:'number', min:0, max:max }; }
  P.register(LANDS, { numbers:{
    landYield:whole(0, 100),
    stewardFee:whole(0, 1000), stewardGain:amount(20), stewardWage:whole(0, 100),
    farmFee:whole(0, 1000), farmGain:whole(0, 100), farmSupport:whole(0, 100),
    leaseYears:whole(1, 60), leaseRent:whole(1, 200), leaseFine:whole(0, 1000), leaseGain:whole(0, 100)
  } });
  P.register(GUARD, { numbers:{
    lordMen:whole(1, 100), captainMen:whole(1, 200), maxMen:whole(1, 10000), menPay:amount(1000), shareMax:whole(1, 100),
    risk:whole(0, 100), riskMax:whole(0, 100), shareRisk:whole(0, 500), seized:whole(0, 100),
    rightYears:whole(0, 60), rightBasis:{ type:'string', ref:{ table:'customaryBases' } },
    confirmRaise:whole(0, 200), quietYears:whole(0, 60), standing:whole(0, 100),
    courtGold:whole(0, 10000), courtBase:whole(0, 100), courtSkill:amount(20), courtMight:amount(100), courtYears:whole(0, 60),
    appealGold:whole(0, 10000), appealFavor:whole(-100, 100)
  } });

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function finite(n) { return Number.isFinite(n); }
  function round(n) { return Math.round(n * 10) / 10; }
  function part(n, percent) { return round(n * percent / 100); }
  function period(s) { return Math.floor(s.turn / 90); }
  function year(s, turn) { return FB.dateAtTurn(s, turn).year; }
  function place(pid) { return FB.world.byId[pid].name; }
  function numbers(s, rid, power) {
    var found = E.active(s, rid) && E.row(s, rid) && P.get(s, rid, power);
    return found ? found.numbers : null;
  }

  /* ---------- saved records ---------- */

  function record(s, rid) {
    var all = s.churchLands, rec = plain(all) && own(all, rid) ? all[rid] : null;
    return plain(rec) ? rec : null;
  }
  function land(s, rid, pid) {
    var rec = record(s, rid), row = rec && plain(rec.counties) && own(rec.counties, pid) ? rec.counties[pid] : null;
    return plain(row) && (row.steward || row.farmed || row.tenant && finite(row.rent) && finite(row.end)) ? row : null;
  }
  function protector(s, rid) {
    var rec = record(s, rid), p = rec && rec.protector;
    return plain(p) && (p.lord || p.captain) && finite(p.men) && (finite(p.pay) || finite(p.share)) ? p : null;
  }
  function held(p) { return p && plain(p.held) && FB.world.byId[p.held.county] ? p.held : null; }
  function begin(s, rid) {
    if (!plain(s.churchLands)) s.churchLands = {};
    // What begins this season is first settled at the next one.
    var rec = record(s, rid) || (s.churchLands[rid] = { paid:period(s) });
    if (!plain(rec.counties)) rec.counties = {};
    return rec;
  }
  // Keeps nothing for a realm that has nothing.
  function tidy(s, rid) {
    var rec = record(s, rid);
    if (!plain(s.churchLands)) return;
    if (!rec || !protector(s, rid) && !(plain(rec.counties) && Object.keys(rec.counties).length)) delete s.churchLands[rid];
    if (!Object.keys(s.churchLands).length) delete s.churchLands;
  }

  /* ---------- land, people and lords ---------- */

  function lands(s, rid) {
    var row = E.row(s, rid);
    return row ? row.scope.filter(function (pid) { return E.controlled(s, rid, pid); }) : [];
  }
  /* A county in a season. custom is what it brings the public treasury. full is
     the part the office holds itself, without what is lost when a ruler holds
     too much. dues come from local lords either way. */
  function output(s, rid, pid, context) {
    var out = { custom:0, full:0, dues:0 }, count = FB.settlementVisibleCount(s, pid);
    for (var slot = 0; slot < count; slot++) {
      var fiscal = FB.settlementFiscalProjection(s, pid, slot, context), a = fiscal && fiscal.amounts;
      if (a && fiscal.holder.id === rid) {
        out.custom += a.gross + a.national;
        out.full += (a.gross + a.national) / (a.countyPenalty * a.settlementPenalty || 1);
      } else if (a) out.dues += a.dues;
    }
    out.custom = Math.max(0, out.custom + out.dues);
    return out;
  }
  function receipts(s, rid, pid, context) { return output(s, rid, pid, context).custom; }
  // What a steward, a tenant or the office's own farming starts from.
  function worth(out, n) { return Math.max(out.custom, out.dues + out.full * n.landYield / 100); }
  // What the office has from a county, with what its arrangement changed last season.
  function income(s, rid, pid, context) {
    var row = land(s, rid, pid);
    return Math.max(0, receipts(s, rid, pid, context) + (row && finite(row.last) ? row.last : 0));
  }
  function allIncome(s, rid, context) {
    return lands(s, rid).reduce(function (sum, pid) { return sum + income(s, rid, pid, context); }, 0);
  }
  /* A lay ruler at peace with the office who can keep a bargain. Nothing here
     binds the player. */
  function layLord(s, rid, id) {
    var realm = s.realms[id];
    return id !== rid && id !== ME && !!realm && realm.alive && !E.active(s, id) &&
      !!FB.treasuryPublicAccountSnapshot(s, id) && !FB.ordinaryWarBetween(s, rid, id);
  }
  function neighbors(s, rid) {
    var seen = {};
    lands(s, rid).forEach(function (pid) {
      Object.keys(FB.world.adj[pid] || {}).forEach(function (near) { if (s.holder[near]) seen[s.holder[near]] = true; });
    });
    return Object.keys(seen).filter(function (id) { return layLord(s, rid, id); }).sort();
  }
  /* The player's household never serves here, so its money stays its own. */
  function free(s, c) {
    return !!c && !c.dead && !c.captive && !c.exiled && FB.ageOf(c, s.date.year) >= ADULT &&
      c.id !== s.player.charId && !FB.isHouseholdCharacter(s, c.id) &&
      !FB.justiceCustodyOf(s, c.id) && !FB.realmIdForRulerCharacter(s, c.id);
  }
  function serves(s, cid) {
    return plain(s.churchLands) && Object.keys(s.churchLands).some(function (rid) {
      var rec = record(s, rid), p = protector(s, rid);
      return !!p && p.captain === cid || !!rec && plain(rec.counties) && Object.keys(rec.counties).some(function (pid) {
        var row = land(s, rid, pid);
        return !!row && row.steward === cid;
      });
    });
  }
  // The roles any religious office asks of its holder.
  function clergy(s) {
    var offices = FB.religiousOffices(s), roles = {};
    Object.keys(offices).forEach(function (id) { if (offices[id].head.holderRole) roles[offices[id].head.holderRole] = true; });
    return roles;
  }
  /* Asks whether someone lives in these lands and could serve. A captain is a
     lay person. */
  function suits(s, rid, skill) {
    var counties = lands(s, rid), roles = skill === CAPTAIN ? clergy(s) : {};
    return function (c) {
      return !!c && !c.dead && !roles[c.role] && !(c.career && roles[c.career.profession]) &&
        counties.indexOf(FB.characterResidence(s, c)) >= 0 && free(s, c) && !serves(s, c.id) && FB.skillSnapshot(s, c, skill) > 0;
    };
  }
  // The most skilled first.
  function people(s, rid, skill) {
    var fits = suits(s, rid, skill), skills = {};
    return Object.keys(s.chars).filter(function (id) {
      if (!fits(s.chars[id])) return false;
      skills[id] = FB.skillSnapshot(s, s.chars[id], skill);
      return true;
    }).sort(function (a, b) { return skills[b] - skills[a] || (a < b ? -1 : 1); });
  }

  L.stewards = function (s, rid) { return numbers(s, rid, LANDS) ? people(s, rid, STEWARD) : []; };
  /* Neighboring lords who could lease or protect, in id order. */
  L.lords = function (s, rid) { return numbers(s, rid, LANDS) || numbers(s, rid, GUARD) ? neighbors(s, rid) : []; };
  /* Lords who could lease, the richest first. */
  L.tenants = function (s, rid) {
    return !numbers(s, rid, LANDS) ? [] : neighbors(s, rid).sort(function (a, b) {
      return FB.treasuryAvailable(s, b) - FB.treasuryAvailable(s, a) || (a < b ? -1 : 1);
    });
  };
  /* Who could be protector: { lord } or { captain }, the weakest first. */
  L.protectors = function (s, rid) {
    var n = numbers(s, rid, GUARD);
    if (!n) return [];
    return neighbors(s, rid).map(function (id) { return { lord:id }; })
      .concat(people(s, rid, CAPTAIN).slice(0, 3).map(function (id) { return { captain:id }; }))
      .map(function (who) { return { who:who, men:strength(s, rid, who, n) }; })
      .filter(function (entry) { return entry.men > 0; })
      .sort(function (a, b) { return a.men - b.men; })
      .map(function (entry) { return entry.who; });
  };

  /* ---------- a protector's men ---------- */

  function levy(s, id, capacity) { return capacity ? capacity(id) : FB.aiBaseHost(s, id); }
  function strength(s, rid, who, n, capacity) {
    // A vassal of the office already serves in its host.
    if (who.lord) return FB.warRealmContains(s, rid, who.lord) ? 0 :
      Math.min(n.maxMen, Math.round(levy(s, who.lord, capacity) * n.lordMen / 100));
    return Math.min(n.maxMen, Math.round(FB.skillSnapshot(s, s.chars[who.captain], CAPTAIN) * n.captainMen));
  }
  /* The men a protector brings to a defender now. A lord whose men already
     serve that defender, or a war of their own or their sovereign's, brings no
     others. */
  function serving(s, rid, p, defender, capacity) {
    var n = numbers(s, rid, GUARD);
    if (!n || p.unpaid) return 0;
    if (p.lord) return !s.realms[p.lord] || !s.realms[p.lord].alive || FB.warRealmContains(s, defender, p.lord) ||
      FB.isRealmAtWar(s, p.lord) || FB.isRealmAtWar(s, FB.topRealm(s, p.lord)) ? 0 :
      Math.min(p.men, strength(s, rid, p, n, capacity));
    return free(s, s.chars[p.captain]) ? p.men : 0;
  }
  /* The office defends itself. A sovereign above it has the protector's help
     where the attacker wants the office's land. */
  function covers(s, rid, defender) {
    return rid === defender || FB.topRealm(s, rid) === defender && FB.realmWars(s, defender).some(function (war) {
      return war.defender === defender && s.holder[war.target] === rid;
    });
  }
  function reinforced(s, defender, found, capacity) {
    if (!s || !plain(s.churchLands)) return found;
    var men = 0, ally = found.ally;
    Object.keys(s.churchLands).sort().forEach(function (rid) {
      var p = protector(s, rid);
      if (!p || p.lord && p.lord === found.ally || !covers(s, rid, defender)) return;
      var more = serving(s, rid, p, defender, capacity);
      if (more) { men += more; ally = ally || p.lord || p.captain; }
    });
    return men ? { ally:ally, men:found.men + men } : found;
  }
  var allied = FB.alliedReinforcement, alliedSnapshot = FB.alliedReinforcementSnapshot;
  FB.alliedReinforcement = function (s, defender, capacity) {
    return reinforced(s, defender, allied.apply(FB, arguments), capacity);
  };
  FB.alliedReinforcementSnapshot = function (s, defender) {
    return reinforced(s, defender, alliedSnapshot.apply(FB, arguments));
  };

  /* The chance each season, in percent, that a protector seizes a county. */
  function risk(s, rid, men, share, n) {
    return Math.min(n.riskMax, Math.round(n.risk * men / Math.max(1, FB.aiBaseHost(s, rid)) * (share ? 1 + n.shareRisk / 100 : 1)));
  }
  function name(s, p) {
    var c = p.captain && s.chars[p.captain];
    return p.lord ? s.realms[p.lord] ? FB.L(s.realms[p.lord].name) : p.lord : c ? FB.fullName(c) : FB.T('The captain');
  }
  function wage(men, n) { return round(men * n.menPay / 100); }
  // The share of the income that pays that wage.
  function shareFor(s, rid, men, n) {
    return Math.max(1, Math.ceil(100 * wage(men, n) / Math.max(0.1, allIncome(s, rid, {}))));
  }
  function dues(s, rid, p, context) {
    return finite(p.share) ? part(allIncome(s, rid, context || {}), p.share) : p.pay;
  }

  /* ---------- what the ruler can do ---------- */

  function mandate(s, rid, grants, pid) {
    if (!E.controlled(s, rid, pid)) return FB.T('This office does not hold the land.');
    if (!E.incumbent(s, rid)) return FB.T('The office is vacant. Nothing new is granted until it is filled.');
    if (!E.recognized(s, rid)) return FB.T('The ruler must be free and recognized first.');
    return !grants || Q.consent(s, Q.realmReference(rid), 'grant', pid ? { provinceId:pid } : null).allowed ? '' :
      FB.T('The chapter has not agreed to new grants.');
  }
  function funds(s, rid, cost) {
    var reserve = E.profile(s, rid).reserve;
    return !FB.treasuryPublicAccountSnapshot(s, rid) ? FB.T('There is no public treasury.') :
      cost > 0 && FB.treasuryAvailable(s, rid) - reserve < cost ?
        FB.T('Requires {money:cost} in the public treasury above its reserve of {money:reserve}.', { cost:cost, reserve:reserve }) : '';
  }
  // What a county brings in under a steward, after the wage.
  function stewardship(s, c, value, n) {
    return value * (100 + FB.skillSnapshot(s, c, STEWARD) * n.stewardGain - n.stewardWage) / 100;
  }
  function leased(s, row) {
    return row && row.tenant ? FB.T('Leased until {year}.', { year:year(s, row.end) }) : '';
  }
  /* Why a county cannot change hands, or null where it is not the office's. */
  function county(s, q, n) {
    var row = E.row(s, q.realmId), pid = q.terms.provinceId;
    if (row.scope.indexOf(pid) < 0) return null;
    var out = E.controlled(s, q.realmId, pid) ? output(s, q.realmId, pid, {}) : { custom:0, full:0, dues:0 };
    q.provinceId = pid;
    q.receipts = round(out.custom);
    q.worth = round(worth(out, n));
    return leased(s, land(s, q.realmId, pid)) || (q.worth > 0 ? '' : FB.T('This county brings in nothing now.'));
  }
  function arrange(s, q, row) { begin(s, q.realmId).counties[q.provinceId] = row; }

  function superior(s, rid, p) {
    var row = E.row(s, rid), office = FB.religiousOffices(s)[row.officeId];
    var head = office && FB.religiousHeadSnapshot(s, office.religionId);
    return [s.realms[rid].liege, p.lord && s.realms[p.lord] && s.realms[p.lord].liege,
      head && (s.realms[head.id] ? head.id : FB.realmIdForRulerCharacter(s, head.id))].filter(function (id) {
      return id && id !== rid && id !== p.lord && id !== ME && s.realms[id] && s.realms[id].alive &&
        !!FB.treasuryPublicAccountSnapshot(s, id);
    })[0] || null;
  }
  function offend(s, rid, p, n) {
    if (p.lord && s.realms[p.lord] && s.realms[p.lord].alive) FB.adjustRulerRegard(s, p.lord, rid, -n.standing, GUARD);
  }
  /* The protector gives the county back, with any right to hold court there. */
  function release(s, rid, p) {
    var grip = held(p);
    if (grip && grip.rightId) FB.authorityRevokeRight(s, grip.rightId, Q.realmReference(rid));
    delete p.held;
  }
  // One made to give it back tries nothing until the court would sit again.
  function yieldCounty(s, rid, p, n) {
    release(s, rid, p);
    p.quiet = Math.max(p.quiet || 0, s.turn + n.courtYears * YEAR);
  }

  /* quote fills in what a deed costs and brings. It returns the first thing
     missing, or null where the deed does not apply. grants marks a deed that
     needs the chapter. */
  var deeds = {
    land_steward:{ power:LANDS, grants:true, quote:function (s, q, n) {
      var missing = county(s, q, n), row = land(s, q.realmId, q.provinceId), c = s.chars[q.terms.stewardId];
      if (missing === null || row && row.steward) return null;
      q.cost = part(q.worth, n.stewardFee);
      q.change = c ? round(stewardship(s, c, q.worth, n) - q.receipts) : 0;
      return missing || (suits(s, q.realmId, STEWARD)(c) ? '' : FB.T('Nobody who lives in these lands can serve.'));
    }, run:function (s, q) { arrange(s, q, { steward:q.terms.stewardId }); } },

    land_lease:{ power:LANDS, grants:true, quote:function (s, q, n) {
      var missing = county(s, q, n), id = q.terms.tenantId;
      if (missing === null || leased(s, land(s, q.realmId, q.provinceId))) return null;
      q.rent = part(q.worth, n.leaseRent);
      q.fine = part(q.worth, n.leaseFine);
      q.end = s.turn + n.leaseYears * YEAR;
      return missing || (neighbors(s, q.realmId).indexOf(id) < 0 ? FB.T('No neighboring lord can take a lease.') :
        FB.treasuryAvailable(s, id) < q.fine ? FB.T('{name} cannot pay {money:cost}.', { name:FB.L(s.realms[id].name), cost:q.fine }) : '');
    }, run:function (s, q) {
      FB.treasuryTransfer(s, q.terms.tenantId, q.realmId, q.fine);
      arrange(s, q, { tenant:q.terms.tenantId, rent:q.rent, end:q.end });
    } },

    land_farm:{ power:LANDS, grants:false, quote:function (s, q, n) {
      var missing = county(s, q, n), row = land(s, q.realmId, q.provinceId);
      if (missing === null || row && row.farmed) return null;
      q.cost = part(q.worth, n.farmFee);
      q.change = round(q.worth * (100 + n.farmGain) / 100 - q.receipts);
      q.support = n.farmSupport;
      return missing;
    }, run:function (s, q) {
      if (q.support) FB.adjustCountySupport(s, q.provinceId, -q.support);
      arrange(s, q, { farmed:true });
    } },

    /* Back to custom. A lease has to run out. */
    land_recall:{ power:LANDS, grants:false, quote:function (s, q, n) {
      var missing = county(s, q, n), row = land(s, q.realmId, q.provinceId);
      return missing === null || !row || row.tenant ? null : '';
    }, run:function (s, q) { delete record(s, q.realmId).counties[q.provinceId]; } },

    /* Take a protector, or replace the one there is. */
    guard_hire:{ power:GUARD, grants:true, quote:function (s, q, n) {
      var t = q.terms, rid = q.realmId, p = protector(s, rid), grip = held(p);
      var who = t.lord ? { lord:t.lord } : { captain:t.captain };
      if (t.lord ? !s.realms[t.lord] : !s.chars[t.captain] || t.captain === s.player.charId) return null;
      if (p && p.lord === who.lord && p.captain === who.captain) return null;
      q.men = strength(s, rid, who, n);
      q.risk = risk(s, rid, q.men, t.share, n);
      if (t.share) q.share = shareFor(s, rid, q.men, n);
      else q.pay = q.cost = wage(q.men, n);
      return !q.men || (t.lord ? neighbors(s, rid).indexOf(t.lord) < 0 : !suits(s, rid, CAPTAIN)(s.chars[t.captain])) ?
        FB.T('{name} cannot serve now.', { name:name(s, who) }) :
        q.share > n.shareMax ? FB.T('{name} would want {share}% of the income. The most you can promise is {most}%.', {
          name:name(s, who), share:q.share, most:n.shareMax }) :
        grip && q.men < p.men ? FB.T('{name} holds {place} and only gives way to someone at least as strong.', {
          name:name(s, p), place:place(grip.county) }) : '';
    }, run:function (s, q, n) {
      var rid = q.realmId, t = q.terms, rec = begin(s, rid), old = protector(s, rid);
      if (old) { offend(s, rid, old, n); release(s, rid, old); }
      var p = t.lord ? { lord:t.lord } : { captain:t.captain };
      p.men = q.men; p.since = s.turn;
      if (t.share) p.share = q.share; else p.pay = q.pay;
      pay(s, rid, p, q.cost);
      rec.protector = p;
    } },

    /* A charter fixes the protector's rights and pay. */
    guard_confirm:{ power:GUARD, grants:true, quote:function (s, q, n) {
      var p = protector(s, q.realmId);
      if (!p) return null;
      q.cost = dues(s, q.realmId, p);
      if (finite(p.share)) q.share = Math.min(100, Math.ceil(p.share * (100 + n.confirmRaise) / 100));
      else q.pay = part(p.pay, 100 + n.confirmRaise);
      q.until = s.turn + n.quietYears * YEAR;
      return !held(p) && p.quiet > s.turn ? FB.T('Their rights are settled until {year}.', { year:year(s, p.quiet) }) : '';
    }, run:function (s, q) {
      var p = protector(s, q.realmId);
      pay(s, q.realmId, p, q.cost);
      release(s, q.realmId, p);
      if (finite(p.share)) p.share = q.share; else p.pay = q.pay;
      p.quiet = q.until;
      delete p.unpaid;
    } },

    guard_dismiss:{ power:GUARD, grants:false, quote:function (s, q) {
      var p = protector(s, q.realmId), grip = held(p);
      return !p ? null : grip ? FB.T('{name} holds {place} and will not leave.', { name:name(s, p), place:place(grip.county) }) : '';
    }, run:function (s, q, n) {
      offend(s, q.realmId, protector(s, q.realmId), n);
      delete record(s, q.realmId).protector;
    } },

    /* The ruler judges the seizure in the office's own court. */
    guard_court:{ power:GUARD, grants:false, quote:function (s, q, n) {
      var rid = q.realmId, p = protector(s, rid), grip = held(p), c = E.incumbent(s, rid);
      if (!grip) return null;
      q.provinceId = grip.county;
      q.cost = n.courtGold;
      q.chance = FB.clamp(Math.round(n.courtBase + (c ? FB.skillSnapshot(s, c, JUDGE) * n.courtSkill : 0) -
        p.men * n.courtMight / 100), 5, 95);
      return p.tried + n.courtYears * YEAR > s.turn ?
        FB.T('The court will hear you again in {days} days.', { days:p.tried + n.courtYears * YEAR - s.turn }) :
        c && FB.justiceCivilRentJurisdiction(s, c.id, rid, grip.county) ? '' : FB.T('You cannot hold court there now.');
    }, run:function (s, q, n) {
      var rid = q.realmId, p = protector(s, rid), won = FB.chance(q.chance / 100);
      FB.treasurySpend(s, rid, q.cost);
      p.tried = s.turn;
      offend(s, rid, p, n);
      if (won) {
        yieldCounty(s, rid, p, n);
        FB.authorityJudgment(s, Q.realmReference(rid), q.provinceId, GUARD + ':' + rid + ':' + s.turn);
      }
      tell(s, rid, won ? FB.msg('news.church_lands.court_won', '⚖ The court orders {name} out of {place}.',
        { name:title(s, p), place:place(q.provinceId) }) :
        FB.msg('news.church_lands.court_lost', '⚖ The court does not move {name}, who keeps the dues of {place}.',
          { name:title(s, p), place:place(q.provinceId) }));
    } },

    /* Whoever stands above the office, the protector or the faith decides by
       how they regard each side. */
    guard_appeal:{ power:GUARD, grants:false, quote:function (s, q, n) {
      var rid = q.realmId, p = protector(s, rid), grip = held(p);
      if (!grip) return null;
      q.provinceId = grip.county;
      q.cost = n.appealGold;
      q.superior = superior(s, rid, p);
      if (!q.superior) return FB.T('There is no superior to hear you.');
      return FB.rulerRegard(s, q.superior, rid) + n.appealFavor >= (p.lord ? FB.rulerRegard(s, q.superior, p.lord) : 0) ? '' :
        FB.T('{name} favors your protector.', { name:FB.L(s.realms[q.superior].name) });
    }, run:function (s, q, n) {
      var p = protector(s, q.realmId);
      FB.treasuryTransfer(s, q.realmId, q.superior, q.cost);
      yieldCounty(s, q.realmId, p, n);
      offend(s, q.realmId, p, n);
      tell(s, q.realmId, FB.msg('news.church_lands.appeal', '📜 {superior} tells {name} to give up {place}.',
        { superior:FB.realmNameParam(s, q.superior), name:title(s, p), place:place(q.provinceId) }));
    } }
  };

  /* What a deed costs and brings, with blocker naming the first thing missing.
     null where it does not apply. */
  L.quote = function (s, rid, deed, terms) {
    var spec = own(deeds, deed) && deeds[deed], n = spec && numbers(s, rid, spec.power);
    if (!n) return null;
    var q = { realmId:rid, deed:deed, terms:copy(terms || {}), turn:s.turn, cost:0 };
    var missing = spec.quote(s, q, n);
    if (missing === null) return null;
    q.blocker = mandate(s, rid, spec.grants, q.provinceId) || missing || funds(s, rid, q.cost);
    q.ok = !q.blocker;
    return q;
  };
  /* Does exactly what was quoted, or nothing. */
  L.act = function (s, reviewed) {
    var q = reviewed && L.quote(s, reviewed.realmId, reviewed.deed, reviewed.terms);
    if (!q || !q.ok || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    var spec = deeds[q.deed];
    if (spec.power === LANDS && q.cost) FB.treasurySpend(s, q.realmId, q.cost);
    spec.run(s, q, numbers(s, q.realmId, spec.power));
    tidy(s, q.realmId);
    return true;
  };
  function pay(s, rid, p, cost) {
    return cost <= 0 || (p.lord ? FB.treasuryTransfer(s, rid, p.lord, cost) : FB.treasurySpend(s, rid, cost));
  }

  /* How the lands stand, or null where the ruler has no such powers. */
  L.view = function (s, rid) {
    var can = numbers(s, rid, LANDS), guarded = numbers(s, rid, GUARD);
    if (!can && !guarded) return null;
    var context = {}, p = protector(s, rid), grip = held(p);
    return { lands:!!can, guarded:!!guarded,
      counties:lands(s, rid).map(function (pid) {
        var row = land(s, rid, pid);
        return { id:pid, receipts:round(receipts(s, rid, pid, context)), row:row ? copy(row) : null };
      }),
      protector:p ? { who:p.lord ? { lord:p.lord } : { captain:p.captain }, name:name(s, p), men:p.men,
        pay:dues(s, rid, p, context), share:finite(p.share) ? p.share : null, unpaid:!!p.unpaid,
        quiet:p.quiet > s.turn ? p.quiet : null, held:grip ? grip.county : null, court:!!(grip && grip.rightId),
        serves:serving(s, rid, p, rid) } : null };
  };
  /* What events ask: whether a protector serves, the county they hold and the
     counties under a lease. Reads only the saved record. */
  L.status = function (s, rid) {
    var rec = record(s, rid), p = protector(s, rid), grip = held(p);
    return { guarded:!!p, seized:grip ? grip.county : null,
      leased:Object.keys(rec && plain(rec.counties) ? rec.counties : {}).filter(function (pid) {
        var row = land(s, rid, pid);
        return !!row && !!row.tenant && row.end > s.turn;
      }).sort() };
  };
  /* The protector gives back the county they hold, as an event decides.
     Returns that county, or null. */
  L.yieldHeld = function (s, rid) {
    var p = protector(s, rid), grip = held(p), n = numbers(s, rid, GUARD);
    if (!grip || !n) return null;
    yieldCounty(s, rid, p, n);
    tell(s, rid, FB.msg('news.church_lands.given_back', '{name} gives back {place}.',
      { name:title(s, p), place:place(grip.county) }));
    return grip.county;
  };

  /* ---------- a new campaign ---------- */

  /* A realm bound to a religious office may say how its ruler stands when a
     campaign opens:
       churchOpening:{ recognized:true, protector:'<county id>' }
     recognized  the realm above already recognizes the sitting ruler
     protector   whoever holds that neighboring county protects these lands for
                 a share of their income, and seizes nothing for quietYears
     Either may be left out. A lord who cannot serve is passed over. */
  L.openingFaults = function (d, formId, bookmark) {
    var o = d.churchOpening, errors = [];
    if (o === undefined) return errors;
    var form = FBDATA.governmentForms[formId], rule = form && FB.governments.strategy('succession', form.succession);
    var profile = d.ecclesiastical && FBDATA.ecclesiasticalProfiles[d.ecclesiastical.profileId];
    if (!rule || !rule.officeBound || !profile) return ['churchOpening requires a realm bound to a religious office'];
    if (!plain(o) || Object.keys(o).length !== (o.recognized !== undefined) + (o.protector !== undefined))
      return ['churchOpening takes only recognized and protector'];
    if (o.recognized !== undefined && (typeof o.recognized !== 'boolean' || o.recognized && !profile.layRecognition))
      errors.push('churchOpening.recognized must be true or false, and true only where a superior recognizes the ruler');
    if (o.protector !== undefined && !(bookmark && bookmark.provinces || []).some(function (p) {
      return p && p.id === o.protector && !p.wasteland && p.realm !== d.id;
    })) errors.push('churchOpening.protector must name a county another realm holds');
    return errors;
  };
  var definitionFaults = E.definitionFaults;
  E.definitionFaults = function (d, formId, bookmark) {
    return definitionFaults.apply(E, arguments).concat(L.openingFaults(d, formId, bookmark));
  };

  /* Once, when a new campaign's rulers and treasuries are in place. */
  L.open = function (s, definitions) {
    definitions.forEach(function (d) {
      var o = d.churchOpening, rid = d.id;
      if (!o || !s.realms[rid] || !s.realms[rid].alive || !E.active(s, rid) || !E.row(s, rid)) return;
      if (o.recognized) E.openRecognized(s, rid);
      var n = o.protector && !protector(s, rid) && numbers(s, rid, GUARD), lord = s.holder[o.protector];
      var men = n && neighbors(s, rid).indexOf(lord) >= 0 ? strength(s, rid, { lord:lord }, n) : 0;
      if (men) begin(s, rid).protector = { lord:lord, men:men, since:s.turn,
        share:Math.min(n.shareMax, shareFor(s, rid, men, n)), quiet:s.turn + n.quietYears * YEAR };
    });
  };

  /* ---------- once a season ---------- */

  // Other rulers' lands make no news for the player.
  function tell(s, rid, message) { if (E.localRealm(s) === rid) FB.news(s, message); }
  function title(s, p) { return p.lord ? FB.realmNameParam(s, p.lord) : name(s, p); }

  /* Settles one county. False once its arrangement is over. */
  function settleLand(s, rid, pid, row, n, context) {
    var out = output(s, rid, pid, context), custom = out.custom, value = worth(out, n), change = 0;
    if (row.farmed) change = value * (100 + n.farmGain) / 100 - custom;
    else if (row.steward) {
      if (!free(s, s.chars[row.steward])) {
        tell(s, rid, FB.msg('news.church_lands.steward_gone', 'The steward of {place} no longer serves. The county is run by custom again.',
          { place:place(pid) }));
        return false;
      }
      change = stewardship(s, s.chars[row.steward], value, n) - custom;
    } else {
      var kept = value * (100 + n.leaseGain) / 100, able = layLord(s, rid, row.tenant);
      // No rent is due while a vacancy suspends the office's income.
      if (able && (value > 0 || E.recognized(s, rid))) {
        able = FB.treasuryAvailable(s, row.tenant) + kept >= row.rent;
        if (able) {
          // The tenant gathers the county's income, then pays the rent.
          FB.treasuryTransfer(s, rid, row.tenant, custom, true);
          FB.treasuryCredit(s, row.tenant, kept - custom);
          FB.treasuryTransfer(s, row.tenant, rid, row.rent, true);
          row.last = round(row.rent - custom);
        }
      } else row.last = 0;
      if (!able) tell(s, rid, FB.msg('news.church_lands.lease_broken',
        'The tenant of {place} can no longer keep the lease. The county is run by custom again.', { place:place(pid) }));
      else if (row.end <= s.turn) tell(s, rid, FB.msg('news.church_lands.lease_over', 'The lease of {place} has run out.', { place:place(pid) }));
      return able && row.end > s.turn;
    }
    if (change >= 0) FB.treasuryCredit(s, rid, change);
    else FB.treasuryTransfer(s, rid, null, -change, true);
    row.last = round(change);
    return true;
  }

  function seize(s, rid, p) {
    var capital = s.realms[rid].capital, choice = lands(s, rid);
    if (!choice.length) return;
    var outer = choice.filter(function (pid) { return pid !== capital; });
    p.held = { county:FB.pick(outer.length ? outer : choice), since:s.turn };
    tell(s, rid, FB.msg('news.church_lands.seized', '⚠ {name}, the protector of these lands, now takes the dues of {place}.',
      { name:title(s, p), place:place(p.held.county) }));
  }
  /* Settles the protector. False once the bargain is over. */
  function settleGuard(s, rid, p, n, context) {
    if (p.lord ? !layLord(s, rid, p.lord) : !free(s, s.chars[p.captain])) {
      tell(s, rid, FB.msg('news.church_lands.protector_gone', 'These lands no longer have a protector.', {}));
      return false;
    }
    if (pay(s, rid, p, dues(s, rid, p, context))) delete p.unpaid;
    else if (p.captain) {
      tell(s, rid, FB.msg('news.church_lands.captain_unpaid', '⚠ {name} was not paid and leaves these lands.', { name:title(s, p) }));
      return false;
    } else p.unpaid = true;
    var grip = held(p);
    if (grip && !E.controlled(s, rid, grip.county)) { release(s, rid, p); grip = null; }
    if (grip) {
      var taken = Math.min(FB.treasuryAvailable(s, rid), income(s, rid, grip.county, context) * n.seized / 100);
      pay(s, rid, p, taken);
      if (p.lord && !grip.rightId && s.turn - grip.since >= n.rightYears * YEAR) {
        var right = FB.authorityEstablishRight(s, { issuer:Q.realmReference(rid), beneficiary:Q.realmReference(p.lord),
          scope:{ kind:'county', id:grip.county }, power:'peace', basis:n.rightBasis, basisRef:GUARD + ':' + rid + ':' + s.turn });
        if (right) {
          grip.rightId = right.id;
          tell(s, rid, FB.msg('news.church_lands.right', '⚠ {name} now holds court in {place} as a matter of custom.',
            { name:title(s, p), place:place(grip.county) }));
        }
      }
    } else if (p.unpaid || !(p.quiet > s.turn) && FB.chance(risk(s, rid, p.men, finite(p.share), n) / 100)) seize(s, rid, p);
    return true;
  }

  L.season = function (s) {
    if (!plain(s.churchLands)) return;
    Object.keys(s.churchLands).sort().forEach(function (rid) {
      var rec = record(s, rid), realm = s.realms[rid], context = {};
      if (rec && rec.paid >= period(s)) return;
      var alive = !!(rec && realm && realm.alive), n = alive && numbers(s, rid, LANDS), g = alive && numbers(s, rid, GUARD);
      if (rec) {
        rec.paid = period(s);
        Object.keys(plain(rec.counties) ? rec.counties : {}).sort().forEach(function (pid) {
          var row = land(s, rid, pid);
          if (!n || !row || !E.controlled(s, rid, pid) || !settleLand(s, rid, pid, row, n, context)) delete rec.counties[pid];
        });
        var p = protector(s, rid);
        if (p && (!g || !settleGuard(s, rid, p, g, context))) {
          if (alive) release(s, rid, p);
          delete rec.protector;
        }
      }
      tidy(s, rid);
    });
  };
  var authoritySeason = FB.authoritySeason;
  FB.authoritySeason = function (s) {
    var result = authoritySeason.apply(FB, arguments);
    L.season(s);
    return result;
  };

  /* Stewards and captains stay on record while they serve. */
  var retained = FB.courtRecordRetained;
  FB.courtRecordRetained = function (s, c) {
    return !!(s && c && serves(s, c.id)) || retained.apply(FB, arguments);
  };
  /* A bargain follows a lord's realm to its new name. It ends when the realm
     becomes the player's, who never agreed to it. */
  var remap = FB.remapWarRealm;
  FB.remapWarRealm = function (s, from, to, warId) {
    var result = remap.apply(FB, arguments);
    if (!warId && plain(s.churchLands)) Object.keys(s.churchLands).forEach(function (rid) {
      var rec = record(s, rid), p = protector(s, rid);
      Object.keys(rec && plain(rec.counties) ? rec.counties : {}).forEach(function (pid) {
        var row = land(s, rid, pid);
        if (!row || row.tenant !== from) return;
        if (to === ME) delete rec.counties[pid]; else row.tenant = to;
      });
      if (p && p.lord === from) {
        if (to === ME) { release(s, rid, p); delete rec.protector; } else p.lord = to;
      }
      tidy(s, rid);
    });
    return result;
  };
})();
