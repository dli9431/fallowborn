/* Peace, sanctuary and pilgrims of religious rulers.

   Three powers (data/government_powers_church.js) open this to a realm bound to
   a religious office (js/government_ecclesiastical.js):

   church_peace. The ruler proclaims a holy peace for a number of seasons over
   the office's own counties and the neighboring counties whose lords agree. The
   peace never stops anyone. Whoever raids a county under it, or declares one of
   the listed kinds of war against it, pays the cost the data names: popular
   support and piety for the player, prestige for another ruler, and the regard
   of the ruler who proclaimed it. A peace that ends with nobody having broken
   it brings the ruler prestige. The terms are copied into the peace when it is
   proclaimed, so a later change of year, ruler or data does not alter it.

   church_sanctuary. Someone named in an open case of the justice system
   (js/justice.js), who lives in the office's lands, may be sheltered or turned
   away. Sheltering pleases the people and the church and angers whoever pursues
   them. Turning them away pleases the pursuer, angers the people and costs the
   ruler piety, and the pursuer may then take them by the ordinary arrest.
   While sheltered nobody can arrest them.

   pilgrim_care. Where the office holds a real place, the see itself or a
   county with a listed building, the ruler may pay for a hostel (it needs a
   guesthouse standing there and has an upkeep), safe roads or a festival.
   Each lasts a number of seasons. Pilgrims then leave offerings in the public
   treasury, and a festival brings standing. Nothing is paid where nobody can
   come to worship.

   The public treasury pays and is paid. Household money is never touched.

   Saved in s.churchPeace[realmId], only once the ruler uses a power:
     paid     the last season settled
     peace    { start, end, counties, terms, broken, breaches }
     kept     peaces that ended unbroken
     lost     peaces that were broken
     shelter  offense id to { accused, county, until }
     refused  offense id to the turn the ruler turned them away
     care     county id to { hostel, road, festival } end turns and last,
              { pilgrims, gold } what the last season brought
   Anything missing or out of date reads as nothing was done. Reading draws no
   random number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var C = FB.churchPeace = {};
  var E = FB.ecclesiasticalGovernment, P = FB.governmentPowers;
  var PEACE = 'church_peace', REFUGE = 'church_sanctuary', CARE = 'pilgrim_care', ME = 'player', SEASON = 90;
  var MEASURES = { care_hostel:'hostel', care_road:'road', care_festival:'festival' };

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  function amount(max) { return { type:'number', min:0, max:max }; }
  function names(table, max) {
    return { type:'array', minItems:1, maxItems:max, unique:true, items:{ type:'string', nonblank:true, ref:{ table:table } } };
  }
  P.register(PEACE, { numbers:{
    seasons:whole(1, 40), fee:amount(1000), reach:whole(0, 32), agreeRegard:whole(-100, 100),
    warCauses:{ type:'array', minItems:1, maxItems:16, unique:true, items:{ type:'string', nonblank:true } },
    breakSupport:whole(0, 100), breakPiety:whole(0, 100), breakRegard:whole(0, 100),
    keptPrestige:whole(0, 1000), aiChance:whole(0, 100)
  } });
  P.register(REFUGE, { numbers:{
    seasons:whole(1, 40), grantCost:amount(1000), grantSupport:whole(0, 100), grantAnger:whole(0, 100), grantPiety:whole(0, 100),
    refuseFavor:whole(0, 100), refuseSupport:whole(0, 100), refusePiety:whole(0, 100)
  } });
  P.register(CARE, { numbers:{
    sites:names('buildings', 8), hostelBuilding:{ type:'string', ref:{ table:'buildings' } },
    seasons:whole(1, 40), pilgrims:whole(0, 10000), offering:amount(100),
    hostelFee:amount(10000), hostelKeep:amount(1000), hostelGain:whole(0, 1000),
    roadFee:amount(10000), roadGain:whole(0, 1000),
    festivalFee:amount(10000), festivalGain:whole(0, 1000), festivalStanding:whole(0, 1000)
  } });

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function finite(n) { return Number.isFinite(n); }
  function round(n) { return Math.round(n * 10) / 10; }
  function period(s) { return Math.floor(s.turn / SEASON); }
  function year(s, turn) { return FB.dateAtTurn(s, turn).year; }
  function place(pid) { return FB.world.byId[pid].name; }
  function numbers(s, rid, power) {
    var found = E.active(s, rid) && E.row(s, rid) && P.get(s, rid, power);
    return found ? found.numbers : null;
  }

  /* ---------- saved records ---------- */

  function record(s, rid) {
    var all = s.churchPeace, rec = plain(all) && own(all, rid) ? all[rid] : null;
    return plain(rec) ? rec : null;
  }
  function begin(s, rid) {
    if (!plain(s.churchPeace)) s.churchPeace = {};
    // What begins this season is first settled at the next one.
    return record(s, rid) || (s.churchPeace[rid] = { paid:period(s) });
  }
  function sub(rec, key) { if (!plain(rec[key])) rec[key] = {}; return rec[key]; }
  function peaceOf(rec) {
    var p = rec && rec.peace;
    return plain(p) && finite(p.end) && Array.isArray(p.counties) && plain(p.terms) && Array.isArray(p.terms.warCauses) ? p : null;
  }
  function care(rec, pid) {
    var row = rec && plain(rec.care) && own(rec.care, pid) ? rec.care[pid] : null;
    return plain(row) ? row : null;
  }
  function empty(o) { return !plain(o) || !Object.keys(o).length; }
  // Keeps nothing for a realm that has nothing.
  function tidy(s, rid) {
    var rec = record(s, rid);
    if (!plain(s.churchPeace)) return;
    if (rec) {
      ['shelter', 'refused', 'care'].forEach(function (key) { if (own(rec, key) && empty(rec[key])) delete rec[key]; });
      if (!peaceOf(rec) && !rec.kept && !rec.lost && !rec.shelter && !rec.refused && !rec.care) delete s.churchPeace[rid];
    } else delete s.churchPeace[rid];
    if (!Object.keys(s.churchPeace).length) delete s.churchPeace;
  }

  /* ---------- who rules, what money there is ---------- */

  function lands(s, rid) {
    var row = E.row(s, rid);
    return row ? row.scope.filter(function (pid) { return E.controlled(s, rid, pid); }) : [];
  }
  function mandate(s, rid) {
    if (!E.controlled(s, rid)) return FB.T('This office does not hold the land.');
    if (!E.incumbent(s, rid)) return FB.T('The office is vacant. Nothing new is decided until it is filled.');
    if (!E.recognized(s, rid)) return FB.T('The ruler must be free and recognized first.');
    return '';
  }
  function funds(s, rid, cost) {
    var reserve = E.profile(s, rid).reserve;
    return !FB.treasuryPublicAccountSnapshot(s, rid) ? FB.T('There is no public treasury.') :
      cost > 0 && FB.treasuryAvailable(s, rid) - reserve < cost ?
        FB.T('Requires {money:cost} in the public treasury above its reserve of {money:reserve}.', { cost:cost, reserve:reserve }) : '';
  }
  // Is the player the one who rules, and so feels what the office feels?
  function playerRules(s, rid) {
    var c = E.incumbent(s, rid);
    return !!c && c.id === s.player.charId;
  }
  function piety(s, rid, change) {
    if (change && playerRules(s, rid)) s.player.piety = Math.max(0, (Number(s.player.piety) || 0) + change);
  }
  function prestige(s, rid, change) {
    if (!change) return;
    if (playerRules(s, rid)) s.player.prestige = (Number(s.player.prestige) || 0) + change;
    else if (s.realms[rid]) s.realms[rid].prestige = (Number(s.realms[rid].prestige) || 0) + change;
  }
  // Other rulers' business makes no news for the player.
  function tell(s, rid, message) { if (E.localRealm(s) === rid) FB.news(s, message); }
  function personName(s, id) { return s.chars[id] ? FB.fullName(s.chars[id]) : FB.T('Unknown'); }

  /* ---------- the holy peace ---------- */

  /* The counties a peace proclaimed now would cover. The office's own are
     there whatever anyone thinks. A neighbor's county joins only where its lord
     thinks well enough of the ruler. The player is never made to agree. */
  function covered(s, rid, n) {
    var mine = lands(s, rid), seen = {}, near = [], players = FB.realmIdForRulerCharacter(s, s.player.charId);
    mine.forEach(function (pid) {
      Object.keys(FB.world.adj[pid] || {}).forEach(function (other) {
        var lord = s.holder[other];
        if (seen[other] || mine.indexOf(other) >= 0 || !lord || lord === rid || lord === ME || lord === players) return;
        seen[other] = true;
        var realm = s.realms[lord];
        if (realm && realm.alive && !FB.ordinaryWarBetween(s, rid, lord) && FB.rulerRegard(s, lord, rid) >= n.agreeRegard) near.push(other);
      });
    });
    near.sort();
    return { own:mine, near:near.slice(0, n.reach) };
  }
  function active(s, rec) { var p = peaceOf(rec); return p && p.end > s.turn ? p : null; }

  /* The peace over a county, or null. Reads only what the peace itself saved. */
  function guarding(s, pid) {
    if (!plain(s.churchPeace) || !pid) return null;
    var ids = Object.keys(s.churchPeace).sort();
    for (var i = 0; i < ids.length; i++) {
      var rec = record(s, ids[i]), p = active(s, rec), realm = s.realms[ids[i]];
      if (p && realm && realm.alive && p.counties.indexOf(pid) >= 0) return { realmId:ids[i], peace:p };
    }
    return null;
  }
  C.guarding = function (s, pid) {
    var g = guarding(s, pid);
    return g ? { realmId:g.realmId, until:g.peace.end, breaches:Number(g.peace.breaches) || 0 } : null;
  };

  /* Someone breaks a peace. They pay what the peace says, once, and it is kept. */
  function breach(s, g, breaker, how, pid) {
    var p = g.peace, t = p.terms, rid = g.realmId;
    var self = breaker === ME ? FB.realmIdForRulerCharacter(s, s.player.charId) : breaker;
    if (!breaker || self === rid || !(breaker === ME || s.realms[breaker])) return;
    p.breaches = (Number(p.breaches) || 0) + 1;
    if (!Array.isArray(p.broken)) p.broken = [];
    p.broken.push({ by:breaker, turn:s.turn, county:pid, how:how });
    if (p.broken.length > 8) p.broken.shift();
    if (breaker === ME) {
      s.player.piety = Math.max(0, (Number(s.player.piety) || 0) - (Number(t.breakPiety) || 0));
      if (t.breakSupport && s.player.provinceId) FB.adjustCountySupport(s, s.player.provinceId, -t.breakSupport);
    } else s.realms[breaker].prestige = Math.max(0, (Number(s.realms[breaker].prestige) || 0) - (Number(t.breakPiety) || 0));
    if (t.breakRegard) FB.adjustRulerRegard(s, rid, breaker, -t.breakRegard, 'church_peace');
    if (breaker === ME) FB.news(s, FB.msg('news.church_peace.broken_by_you',
      '⚠ You break the holy peace over {place}. Your people and the church think less of you.', { place:place(pid) }));
    else if (E.localRealm(s) === rid) FB.news(s, FB.msg('news.church_peace.broken',
      '⚠ The holy peace over {place} is broken by {name}.', { place:place(pid), name:FB.realmNameParam(s, breaker) }));
  }

  /* A raid costs whoever makes it, and still goes ahead. */
  var executeRaid = FB.executeRaid;
  FB.executeRaid = function (s, pid) {
    var g = guarding(s, pid), done = executeRaid.apply(FB, arguments);
    if (done && g) breach(s, g, ME, 'raided', pid);
    return done;
  };
  /* So does a war for a county, of the kinds the peace lists. */
  var registerWar = FB.registerOrdinaryWar;
  FB.registerOrdinaryWar = function (s, owner, war) {
    var known = !!(war && war.id && s.wars && s.wars[war.id] === war);
    var w = registerWar.apply(FB, arguments);
    if (w && !known && w === war && plain(s.churchPeace)) {
      var list = (w.objectives || []).concat(w.target ? [{ target:w.target, type:w.casus && w.casus.type }] : []);
      list.some(function (o) {
        var g = o && guarding(s, o.target);
        if (!g || g.peace.terms.warCauses.indexOf(o.type || 'border') < 0) return false;
        breach(s, g, w.attacker, 'warred', o.target);
        return true;
      });
    }
    return w;
  };

  /* ---------- sanctuary ---------- */

  function sheltered(s, id) {
    if (!plain(s.churchPeace)) return null;
    var found = null;
    Object.keys(s.churchPeace).sort().some(function (rid) {
      var rec = record(s, rid), shelter = rec && plain(rec.shelter) ? rec.shelter : {};
      return Object.keys(shelter).some(function (offense) {
        var row = shelter[offense], c = s.chars[id];
        if (!plain(row) || row.accused !== id || !(row.until > s.turn) || !c || c.dead ||
          FB.characterResidence(s, c) !== row.county) return false;
        found = { realmId:rid, offenseId:offense, until:row.until };
        return true;
      });
    });
    return found;
  }
  C.sheltered = function (s, id) { return sheltered(s, id); };
  /* Nobody can arrest someone under sanctuary. */
  var arrest = FB.justiceArrestProjection, ignoring = false;
  FB.justiceArrestProjection = function (s, actor, target) {
    var p = arrest.apply(FB, arguments);
    if (p && p.ready && !ignoring && sheltered(s, target)) { p.ready = false; p.blocker = 'under_shelter'; }
    return p;
  };
  // Whether the pursuer could arrest them if the shelter were gone.
  function arrestable(s, actor, target, offenseId) {
    ignoring = true;
    try { return !!arrest.call(FB, s, actor, target, offenseId).ready; } finally { ignoring = false; }
  }

  /* An open case against someone who lives in the office's lands, whom the
     ruler could shelter or turn away. */
  function claim(s, rid, row) {
    if (!plain(row) || row.closed) return null;
    var c = s.chars[row.accusedId];
    if (!c || c.dead || c.id === s.player.charId || FB.isHouseholdCharacter(s, c.id) || FB.justiceCustodyOf(s, c.id) ||
      FB.realmIdForRulerCharacter(s, c.id)) return null;
    var county = FB.characterResidence(s, c);
    if (lands(s, rid).indexOf(county) < 0) return null;
    var pursuer = row.actorId === s.player.charId ? ME : FB.realmIdForRulerCharacter(s, row.actorId) || null;
    if (pursuer === rid || row.actorId === (E.incumbent(s, rid) || {}).id) return null;
    return { offenseId:row.id, accusedId:c.id, pursuerId:row.actorId, pursuerRealm:pursuer, county:county,
      kind:row.kind, severity:row.severity };
  }
  function cases(s) { return s.justice && Array.isArray(s.justice.offenses) ? s.justice.offenses : []; }
  /* People who could be sheltered, the gravest charge first. */
  C.fugitives = function (s, rid) {
    if (!numbers(s, rid, REFUGE)) return [];
    var rec = record(s, rid), shelter = rec && plain(rec.shelter) ? rec.shelter : {}, refused = rec && plain(rec.refused) ? rec.refused : {};
    return cases(s).map(function (row) { return claim(s, rid, row); }).filter(function (c) {
      return !!c && !own(refused, c.offenseId) && !(own(shelter, c.offenseId) && shelter[c.offenseId].until > s.turn);
    }).sort(function (a, b) { return b.severity - a.severity || (a.offenseId < b.offenseId ? -1 : 1); });
  };
  function offense(s, id) {
    var rows = cases(s).filter(function (row) { return plain(row) && row.id === id; });
    return rows.length ? rows[0] : null;
  }

  /* ---------- pilgrims ---------- */

  /* The real places in a county: the see itself and each listed building. */
  function places(s, rid, pid, n) {
    var count = n.sites.reduce(function (sum, id) { return sum + FB.buildingCountIn(s, pid, id, false); }, 0);
    return count + (s.realms[rid].capital === pid ? 1 : 0);
  }
  function on(row, key, turn) { return !!row && finite(row[key]) && row[key] > turn; }
  function visit(s, rid, pid, n, held) {
    var pct = 100 + (held.hostel ? n.hostelGain : 0) + (held.road ? n.roadGain : 0) + (held.festival ? n.festivalGain : 0);
    var pilgrims = Math.round(places(s, rid, pid, n) * n.pilgrims * pct / 100);
    return { pilgrims:pilgrims, gold:round(pilgrims * n.offering) };
  }
  function held(row, turn) { return { hostel:on(row, 'hostel', turn), road:on(row, 'road', turn), festival:on(row, 'festival', turn) }; }

  /* ---------- what the ruler can do ---------- */

  function measure(s, q, n) {
    var pid = q.terms.provinceId, key = MEASURES[q.deed], row = care(record(s, q.realmId), pid);
    if (!E.row(s, q.realmId) || E.row(s, q.realmId).scope.indexOf(pid) < 0) return null;
    q.provinceId = pid;
    q.cost = n[key + 'Fee'];
    q.end = s.turn + n.seasons * SEASON;
    var now = held(row, s.turn), after = Object.assign({}, now);
    after[key] = true;
    q.pilgrims = visit(s, q.realmId, pid, n, after).pilgrims;
    q.gold = visit(s, q.realmId, pid, n, after).gold;
    q.keep = after.hostel ? n.hostelKeep : 0;
    if (key === 'festival') q.standing = n.festivalStanding;
    if (!E.controlled(s, q.realmId, pid)) return FB.T('This office does not hold the land.');
    if (!places(s, q.realmId, pid, n)) return FB.T('No shrine or see stands here.');
    if (key === 'hostel' && !FB.buildingCountIn(s, pid, n.hostelBuilding, false)) return FB.T('A guesthouse must stand here first.');
    return on(row, key, s.turn) ? FB.T('Already in place until {year}.', { year:year(s, row[key]) }) : '';
  }
  function plea(s, q, n) {
    var row = offense(s, q.terms.offenseId), found = row && claim(s, q.realmId, row);
    if (!found) return null;
    var rec = record(s, q.realmId), shelter = rec && plain(rec.shelter) && own(rec.shelter, found.offenseId) ? rec.shelter[found.offenseId] : null;
    var asked = shelter && shelter.until > s.turn, refused = rec && plain(rec.refused) && own(rec.refused, found.offenseId);
    Object.keys(found).forEach(function (key) { q[key] = found[key]; });
    q.provinceId = found.county;
    if (q.deed === 'sanctuary_grant') {
      q.cost = n.grantCost;
      q.until = s.turn + n.seasons * SEASON;
      q.support = n.grantSupport; q.anger = n.grantAnger; q.piety = n.grantPiety;
      return asked ? null : refused ? FB.T('You have already turned them away.') : '';
    }
    q.favor = n.refuseFavor; q.support = n.refuseSupport; q.piety = n.refusePiety;
    q.handover = !!found.pursuerId && arrestable(s, found.pursuerId, found.accusedId, found.offenseId);
    return refused && !asked ? null : '';
  }

  /* quote fills in what a deed costs and brings. It returns the first thing
     missing, or null where the deed does not apply. */
  var deeds = {
    peace_proclaim:{ power:PEACE, quote:function (s, q, n) {
      var rec = record(s, q.realmId), p = active(s, rec), area = covered(s, q.realmId, n);
      q.counties = area.own.concat(area.near);
      q.own = area.own.length;
      q.cost = round(n.fee * q.counties.length);
      q.end = s.turn + n.seasons * SEASON;
      q.rules = { breakSupport:n.breakSupport, breakPiety:n.breakPiety, breakRegard:n.breakRegard, warCauses:n.warCauses.slice() };
      return p ? FB.T('A peace is in force until {year}.', { year:year(s, p.end) }) :
        q.own ? '' : FB.T('This office holds no land.');
    }, run:function (s, q, n) {
      var rec = begin(s, q.realmId);
      // An earlier peace that ran out is kept or lost before this one begins.
      settlePeace(s, q.realmId, rec, n);
      rec.peace = { start:s.turn, end:q.end, counties:q.counties.slice(), terms:copy(q.rules), broken:[], breaches:0 };
      tell(s, q.realmId, FB.msg('news.church_peace.proclaimed', 'A holy peace is proclaimed over {count} counties until {year}.',
        { count:q.counties.length, year:year(s, q.end) }));
    } },

    sanctuary_grant:{ power:REFUGE, quote:plea, run:function (s, q, n) {
      sub(begin(s, q.realmId), 'shelter')[q.offenseId] = { accused:q.accusedId, county:q.county, until:q.until };
      FB.adjustCountySupport(s, q.county, q.support);
      if (q.pursuerRealm) FB.adjustRulerRegard(s, q.pursuerRealm, q.realmId, -q.anger, 'church_sanctuary');
      piety(s, q.realmId, q.piety);
    } },

    sanctuary_refuse:{ power:REFUGE, quote:plea, run:function (s, q, n) {
      var rec = begin(s, q.realmId);
      if (plain(rec.shelter)) delete rec.shelter[q.offenseId];
      sub(rec, 'refused')[q.offenseId] = s.turn;
      FB.adjustCountySupport(s, q.county, -q.support);
      if (q.pursuerRealm) FB.adjustRulerRegard(s, q.pursuerRealm, q.realmId, q.favor, 'church_sanctuary');
      piety(s, q.realmId, -q.piety);
      // The pursuer may now take them by the ordinary law.
      if (q.handover) FB.justiceAttemptArrest(s, q.pursuerId, q.accusedId, q.offenseId);
    } }
  };
  Object.keys(MEASURES).forEach(function (id) {
    deeds[id] = { power:CARE, quote:measure, run:function (s, q) {
      var rec = begin(s, q.realmId);
      sub(rec, 'care');
      if (!care(rec, q.provinceId)) rec.care[q.provinceId] = {};
      rec.care[q.provinceId][MEASURES[id]] = q.end;
    } };
  });

  C.quote = function (s, rid, deed, terms) {
    var spec = own(deeds, deed) && deeds[deed], n = spec && numbers(s, rid, spec.power);
    if (!n) return null;
    var q = { realmId:rid, deed:deed, terms:copy(terms || {}), turn:s.turn, cost:0 };
    var missing = spec.quote(s, q, n);
    if (missing === null) return null;
    q.blocker = mandate(s, rid) || missing || funds(s, rid, q.cost);
    q.ok = !q.blocker;
    return q;
  };
  /* Does exactly what was quoted, or nothing. */
  C.act = function (s, reviewed) {
    var q = reviewed && C.quote(s, reviewed.realmId, reviewed.deed, reviewed.terms);
    if (!q || !q.ok || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    if (q.cost) FB.treasurySpend(s, q.realmId, q.cost);
    deeds[q.deed].run(s, q, numbers(s, q.realmId, deeds[q.deed].power));
    tidy(s, q.realmId);
    return true;
  };

  /* How things stand, or null where the ruler has none of these powers. */
  C.view = function (s, rid) {
    var peace = numbers(s, rid, PEACE), refuge = numbers(s, rid, REFUGE), pilgrims = numbers(s, rid, CARE);
    if (!peace && !refuge && !pilgrims) return null;
    var rec = record(s, rid), p = active(s, rec);
    return { peace:!!peace, refuge:!!refuge, pilgrims:!!pilgrims, kept:rec && rec.kept || 0, lost:rec && rec.lost || 0,
      now:p ? { end:p.end, counties:p.counties.slice(), breaches:Number(p.breaches) || 0, broken:copy(p.broken || []) } : null,
      fugitives:refuge ? C.fugitives(s, rid) : [],
      sheltered:rec && plain(rec.shelter) ? Object.keys(rec.shelter).sort().filter(function (id) {
        return rec.shelter[id].until > s.turn;
      }).map(function (id) { return { offenseId:id, accusedId:rec.shelter[id].accused, county:rec.shelter[id].county, until:rec.shelter[id].until }; }) : [],
      counties:pilgrims ? lands(s, rid).filter(function (pid) { return places(s, rid, pid, pilgrims) > 0; }).map(function (pid) {
        var row = care(rec, pid), now = held(row, s.turn);
        return { id:pid, places:places(s, rid, pid, pilgrims), held:now, ends:row ? copy(row) : {},
          last:row && plain(row.last) ? copy(row.last) : null };
      }) : [] };
  };

  /* ---------- once a season ---------- */

  function settleCare(s, rid, rec, n) {
    Object.keys(plain(rec.care) ? rec.care : {}).sort().forEach(function (pid) {
      var row = care(rec, pid);
      if (!row || !E.controlled(s, rid, pid) || !places(s, rid, pid, n)) { delete rec.care[pid]; return; }
      // A measure counts for the season that has just ended.
      var turn = s.turn - SEASON, now = held(row, turn), keep = now.hostel ? n.hostelKeep : 0;
      if (keep > 0 && funds(s, rid, keep)) {
        delete row.hostel; now.hostel = false; keep = 0;
        tell(s, rid, FB.msg('news.church_peace.hostel_closed', 'The hostel at {place} closes. The public treasury cannot pay for it.', { place:place(pid) }));
      } else if (keep > 0) FB.treasurySpend(s, rid, keep);
      if (!now.hostel && !now.road && !now.festival) { delete rec.care[pid]; return; }
      var seen = visit(s, rid, pid, n, now);
      if (seen.gold > 0) FB.treasuryCredit(s, rid, seen.gold);
      if (now.festival) prestige(s, rid, n.festivalStanding);
      row.last = { pilgrims:seen.pilgrims, gold:round(seen.gold - keep) };
    });
  }
  function settleShelter(s, rec) {
    ['shelter', 'refused'].forEach(function (key) {
      Object.keys(plain(rec[key]) ? rec[key] : {}).forEach(function (id) {
        var row = offense(s, id), entry = rec[key][id], c = row && s.chars[row.accusedId];
        var gone = !row || row.closed || !c || c.dead || FB.justiceCustodyOf(s, c.id);
        if (gone || key === 'shelter' && !(plain(entry) && entry.until > s.turn)) delete rec[key][id];
      });
    });
  }
  /* A peace that has run its course is kept or lost. */
  function settlePeace(s, rid, rec, n) {
    var p = peaceOf(rec);
    if (!p || p.end > s.turn) return;
    if (p.breaches) rec.lost = (rec.lost || 0) + 1;
    else {
      rec.kept = (rec.kept || 0) + 1;
      if (n) prestige(s, rid, n.keptPrestige);
      tell(s, rid, FB.msg('news.church_peace.kept', 'The holy peace has been kept. The ruler’s name is honored.', {}));
    }
    delete rec.peace;
  }
  /* A ruler the player does not play proclaims a peace when they can pay for
     it, on a seeded roll of their own. True when they do. The church rulers'
     choices (js/government_church_ai.js) count it as the season's decision. */
  C.aiProclaim = function (s, rid, n) {
    var q = C.quote(s, rid, 'peace_proclaim', {});
    if (!q || !q.ok || !n.aiChance) return false;
    var roll = FB.withSeed(['church_peace', s.seed, rid, period(s)].join('|'), function () { return FB.rng() * 100; });
    return roll < n.aiChance && C.act(s, q);
  };

  C.season = function (s) {
    Object.keys(plain(s.churchPeace) ? s.churchPeace : {}).sort().forEach(function (rid) {
      var rec = record(s, rid), realm = s.realms[rid];
      if (!rec || rec.paid >= period(s)) return;
      rec.paid = period(s);
      var alive = !!(realm && realm.alive), pilgrims = alive && numbers(s, rid, CARE);
      settlePeace(s, rid, rec, alive && numbers(s, rid, PEACE));
      if (!alive || !numbers(s, rid, REFUGE)) { delete rec.shelter; delete rec.refused; } else settleShelter(s, rec);
      if (!pilgrims) delete rec.care; else settleCare(s, rid, rec, pilgrims);
      tidy(s, rid);
    });
    // Once a season, for the rulers the player does not play. A peace in force
    // is never proclaimed twice, so a second call in a season does nothing.
    var local = E.localRealm(s);
    if (s.authority && plain(s.authority.governments)) Object.keys(s.authority.governments).sort().forEach(function (rid) {
      if (rid === ME || rid === local || !E.row(s, rid)) return;
      var n = s.realms[rid] && s.realms[rid].alive && numbers(s, rid, PEACE);
      if (n) C.aiProclaim(s, rid, n);
    });
  };
  var authoritySeason = FB.authoritySeason;
  FB.authoritySeason = function (s) {
    var result = authoritySeason.apply(FB, arguments);
    C.season(s);
    return result;
  };
})();
