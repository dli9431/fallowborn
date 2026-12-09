/* What religious rulers the player does not play decide, and what events ask
   about religious rule.

   A realm bound to a religious office (js/government_ecclesiastical.js) whose
   ruler the player does not play, with the church_choices power
   (data/government_powers_church.js), makes at most one choice each season.
   It weighs them in this order:
     answer     the demands that have waited a season (js/government_church_factions.js)
     home       a way back from exile, after half its time
     peace      a holy peace, on the seeded aiChance of church_peace
                (js/government_church_peace.js). A ruler with demands waiting
                answers them first.
     protector  take a lord as protector, or go to law against one who holds a
                county (js/government_church_lands.js)
     lease      lease an outlying county to the richest neighboring lord
   The first three already happen as their own systems settle each season. This
   file only lets the first of them in a season go ahead. The last two are new
   here and come after everything else is settled, so what begins this season is
   settled at the next one, as for the player. A roll under the chance the data
   gives decides whether the ruler looks at each of them.

   Each choice is the player's deed with the player's prices, quoted and done
   the same way. The public treasury pays. A ruler keeps back the office's
   reserve and keep more, and pays a protector in gold only with guardSeasons
   of wages in hand. Otherwise they promise a share of the income.

   A realm without the power plays as before: every system decides for itself.

   Saved on the realm once there is a choice:
     churchChoice { season, id }
   The rolls have their own seed, so they move no other chance in the game.
   Reading draws no random number and changes nothing.

   Events read religious rule with the church_rule state condition:
     holder   true for the ruler the player plays, false for someone who lives
              under a ruler they do not play
     power    the realm has this power
     seized   a protector holds one of its counties
     guarded  it has a protector
     leased   for the ruler, some county is leased. For someone under them,
              the county they live in is.
     charter  the town may still ask for its charter
     peace    the ruler's holy peace covers the see, or the county where the
              player lives
   Their choices may use these custom effects on that realm:
     church_protector_leaves          the protector gives back what they hold
     church_<group>_pleased/_slighted a group's mood moves by a bargain's gain
                                      or a slight's loss (church_factions)
     church_town_presses              the town presses for its charter */
window.FB = window.FB || {};
(function () {
  'use strict';
  var A = FB.churchAI = {};
  var E = FB.ecclesiasticalGovernment, P = FB.governmentPowers;
  var L = FB.churchLands, C = FB.churchPeace, F = FB.churchFactions;
  var POWER = 'church_choices', ME = 'player', SEASON = 90;

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  function amount(max) { return { type:'number', min:0, max:max }; }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  var percent = whole(0, 100);
  P.register(POWER, { numbers:{
    keep:amount(10000), guardSeasons:whole(0, 40), leaseMost:percent,
    chances:{ type:'object', fields:{ protector:percent, lease:percent } }
  } });

  // Each choice is named by its own key.
  var KIND = { answer:0, home:0, peace:0, protector:0, lease:0 };
  Object.keys(KIND).forEach(function (id) { KIND[id] = id; });

  function now(s) { return Math.floor(s.turn / SEASON); }

  /* The power's numbers for a ruler who decides for themselves, or null. */
  A.terms = function (s, rid) {
    var realm = rid !== ME && s.realms[rid];
    var c = realm && realm.alive && E.active(s, rid) && E.row(s, rid) && E.incumbent(s, rid);
    if (!c || c.id === s.player.charId) return null;
    var power = P.get(s, rid, POWER);
    return power ? power.numbers : null;
  };
  /* What a ruler may spend: the public treasury above the reserve and keep. */
  A.purse = function (s, rid, n) {
    var profile = E.profile(s, rid);
    return Math.max(0, FB.treasuryAvailable(s, rid) - (profile ? profile.reserve : 0) - n.keep);
  };
  /* The choice a realm made this season, or null. */
  A.decided = function (s, rid) {
    var realm = s.realms[rid], made = realm && realm.churchChoice;
    return plain(made) && made.season === now(s) && typeof made.id === 'string' ? made.id : null;
  };
  function may(s, rid, id) { var made = A.decided(s, rid); return !made || made === id; }
  function claim(s, rid, id) { s.realms[rid].churchChoice = { season:now(s), id:id }; }

  /* ---------- what the other systems already decide ---------- */

  /* Answering every waiting demand at one sitting is one choice. */
  var courtDay = F.courtDay;
  F.courtDay = function (s, rid) {
    if (!A.terms(s, rid)) return courtDay.apply(F, arguments);
    if (!may(s, rid, KIND.answer)) return 0;
    var count = courtDay.apply(F, arguments);
    if (count) claim(s, rid, KIND.answer);
    return count;
  };
  var seekReturn = F.seekReturn;
  F.seekReturn = function (s, rid) {
    if (!A.terms(s, rid)) return seekReturn.apply(F, arguments);
    if (!may(s, rid, KIND.home)) return false;
    var done = seekReturn.apply(F, arguments);
    if (done) claim(s, rid, KIND.home);
    return done;
  };
  /* A ruler with people waiting for an answer proclaims no peace first. */
  var proclaim = C.aiProclaim;
  C.aiProclaim = function (s, rid) {
    if (!A.terms(s, rid)) return proclaim.apply(C, arguments);
    if (!may(s, rid, KIND.peace) || F.waiting(s, rid)) return false;
    var done = proclaim.apply(C, arguments);
    if (done) claim(s, rid, KIND.peace);
    return done;
  };

  /* ---------- the choices made here ---------- */

  function good(q, purse) { return !!q && q.ok && !(q.cost > purse); }
  function weakest(a, b) { return a.men - b.men || (a.terms.lord < b.terms.lord ? -1 : 1); }
  function hires(s, rid, share) {
    return L.lords(s, rid).map(function (lord) { return L.quote(s, rid, 'guard_hire', { lord:lord, share:share }); })
      .filter(function (q) { return !!q && q.ok; }).sort(weakest);
  }
  /* Each returns the quote it carried out, or null. */
  var choices = {
    /* Against a protector who holds a county: the superior, then the court.
       Without one: the weakest lord the ruler can pay for guardSeasons, or the
       weakest who serves for a share. */
    protector:function (s, rid, n, purse) {
      var view = L.view(s, rid), q = null;
      if (!view || !view.guarded) return null;
      if (view.protector) {
        if (!view.protector.held) return null;
        q = [L.quote(s, rid, 'guard_appeal', {}), L.quote(s, rid, 'guard_court', {})].filter(function (row) {
          return good(row, purse);
        })[0];
      } else {
        q = hires(s, rid, false).filter(function (row) { return row.cost * Math.max(1, n.guardSeasons) <= purse; })[0] ||
          hires(s, rid, true)[0];
      }
      return q && L.act(s, q) ? q : null;
    },
    /* The first outlying county that a lease would pay no less for, to the
       richest neighboring lord, while fewer than leaseMost percent are leased. */
    lease:function (s, rid, n) {
      var view = L.view(s, rid), tenants = L.tenants(s, rid), found = null;
      if (!view || !view.lands || !tenants.length) return null;
      var leased = L.status(s, rid).leased.length, capital = s.realms[rid].capital;
      var held = view.protector && view.protector.held;
      if ((leased + 1) * 100 > n.leaseMost * view.counties.length) return null;
      view.counties.some(function (c) {
        if (c.id === capital || c.id === held || c.row) return false;
        var q = L.quote(s, rid, 'land_lease', { provinceId:c.id, tenantId:tenants[0] });
        if (q && q.ok && q.rent >= q.receipts) found = q;
        return !!found;
      });
      return found && L.act(s, found) ? found : null;
    }
  };
  A.choices = Object.keys(choices);

  /* One realm's season. Returns { id, done } for the choice made, or null. */
  A.season = function (s, rid) {
    var n = A.terms(s, rid), made = null;
    if (!n || A.decided(s, rid) || F.exiled(s, rid)) return null;
    var purse = A.purse(s, rid, n);
    // The deeds' own chances draw from this seed too, so nothing else moves.
    FB.withSeed([POWER, s.seed, rid, now(s)].join('|'), function () {
      var rolls = A.choices.map(function () { return FB.rng() * 100; });
      A.choices.some(function (id, i) {
        var done = rolls[i] < n.chances[id] ? choices[id](s, rid, n, purse) : null;
        if (done) made = { id:id, done:done };
        return !!done;
      });
    });
    if (made) claim(s, rid, made.id);
    return made;
  };
  /* Every religious realm once, in id order, after the season is settled. */
  A.seasonAll = function (s) {
    if (!(s.authority && plain(s.authority.governments))) return;
    Object.keys(s.authority.governments).sort().forEach(function (rid) {
      if (E.row(s, rid)) A.season(s, rid);
    });
  };
  var authoritySeason = FB.authoritySeason;
  FB.authoritySeason = function (s) {
    var result = authoritySeason.apply(FB, arguments);
    A.seasonAll(s);
    return result;
  };

  /* ---------- events ---------- */

  // The religious realm the player rules, or null.
  function ruled(s) {
    var rid = FB.realmIdForRulerCharacter(s, s.player.charId);
    var c = rid && E.active(s, rid) && E.row(s, rid) && E.incumbent(s, rid);
    return c && c.id === s.player.charId ? rid : null;
  }
  // The religious realm someone who rules nothing lives under, or null.
  function under(s) {
    if (FB.realmIdForRulerCharacter(s, s.player.charId)) return null;
    var rid = E.localRealm(s), c = rid && E.incumbent(s, rid);
    return c && c.id !== s.player.charId ? rid : null;
  }
  /* The realm an event is about. Pure. */
  A.eventRealm = function (s, holder) { return holder ? ruled(s) : under(s); };
  // What an event's choice acts on.
  function target(s) { return ruled(s) || under(s); }

  var FLAG = { type:'boolean', optional:'absent' };
  FB.eventStateReaders.register({ id:'church_rule', system:'governments',
    args:{ type:'object', fields:{ holder:{ type:'boolean' },
      power:{ type:'string', optional:'absent', test:function (id) { return P.registered().indexOf(id) >= 0; } },
      seized:FLAG, guarded:FLAG, leased:FLAG, charter:FLAG, peace:FLAG } },
    read:function (s, a) {
      var rid = A.eventRealm(s, a.holder);
      if (!rid || a.power !== undefined && !P.get(s, rid, a.power)) return false;
      var st = L.status(s, rid), home = a.holder ? s.realms[rid].capital : s.player.provinceId;
      var lease = a.holder ? st.leased.length > 0 : st.leased.indexOf(s.player.provinceId) >= 0;
      var g = a.peace === undefined ? null : C.guarding(s, home);
      return (a.seized === undefined || !!st.seized === a.seized) &&
        (a.guarded === undefined || st.guarded === a.guarded) &&
        (a.leased === undefined || lease === a.leased) &&
        (a.charter === undefined || F.charterOpen(s, rid) === a.charter) &&
        (a.peace === undefined || (!!g && g.realmId === rid) === a.peace);
    } });

  FB.fns = FB.fns || {};
  FB.eventImpactAdapters = FB.eventImpactAdapters || {};
  // A convent stands in for the chapter where the office is a monastic one.
  function convent(s, rid) {
    var row = rid && E.row(s, rid), defs = row && row.institutionId && FB.localInstitutionDefinitions(s);
    return !!defs && FB.localInstitutionMonastic(defs[row.institutionId]);
  }
  // What a record tells: a county given back, a mood moved, a charter pressed.
  var SAID = { gives:0, mood:0, press:0 };
  Object.keys(SAID).forEach(function (id) { SAID[id] = id; });
  function record(action, fields, resolved) {
    var out = Object.assign({ type:'churchRule', action:action }, fields);
    if (resolved) out.resolved = true;
    return out;
  }

  var LEAVES = 'church_protector_leaves';
  function seized(s) { var rid = target(s); return rid ? L.status(s, rid).seized : null; }
  FB.fns[LEAVES] = function (s) { var rid = target(s); return !!rid && !!L.yieldHeld(s, rid); };
  FB.eventImpactAdapters[LEAVES] = {
    preview:function (s) { var pid = seized(s); return pid ? [record(SAID.gives, { county:pid })] : []; },
    capture:function (s) { return seized(s); },
    report:function (s, before) { return before && !seized(s) ? [record(SAID.gives, { county:before }, true)] : []; }
  };

  F.groups.forEach(function (g) {
    [true, false].forEach(function (pleased) {
      var id = 'church_' + g + (pleased ? '_pleased' : '_slighted');
      FB.fns[id] = function (s) { var rid = target(s); return !!rid && F.sway(s, rid, g, pleased) !== 0; };
      FB.eventImpactAdapters[id] = {
        preview:function (s) {
          var rid = target(s), by = rid && F.mood(s, rid, g) !== null && !F.exiled(s, rid) ? F.swayBy(s, rid, pleased) : 0;
          return by ? [record(SAID.mood, { group:g, amount:by, convent:convent(s, rid) })] : [];
        },
        capture:function (s) { var rid = target(s); return rid ? F.mood(s, rid, g) : null; },
        report:function (s, before) {
          var rid = target(s), after = rid ? F.mood(s, rid, g) : null;
          return before !== null && after !== null && after !== before ?
            [record(SAID.mood, { group:g, amount:after - before, convent:convent(s, rid) }, true)] : [];
        }
      };
    });
  });

  var PRESSES = 'church_' + F.charterGroup + '_presses';
  function open(s) { var rid = target(s); return !!rid && F.charterOpen(s, rid); }
  FB.fns[PRESSES] = function (s) { var rid = target(s); return !!rid && F.press(s, rid); };
  FB.eventImpactAdapters[PRESSES] = {
    preview:function (s) { return open(s) ? [record(SAID.press, {})] : []; },
    capture:function (s) { return open(s); },
    report:function (s, before) { return before && !open(s) ? [record(SAID.press, {}, true)] : []; }
  };

  /* What these records say. Gains are only hinted before a choice is made. */
  var SAYS = {
    chapter:function (r, done) {
      if (r.amount < 0) return r.convent ? FB.T('The convent thinks less of you ({change})', { change:r.amount }) :
        FB.T('The chapter thinks less of you ({change})', { change:r.amount });
      if (!done) return r.convent ? FB.T('The convent may think better of you') : FB.T('The chapter may think better of you');
      return r.convent ? FB.T('The convent thinks better of you (+{change})', { change:r.amount }) :
        FB.T('The chapter thinks better of you (+{change})', { change:r.amount });
    },
    town:function (r, done) {
      if (r.amount < 0) return FB.T('The townspeople think less of you ({change})', { change:r.amount });
      return done ? FB.T('The townspeople think better of you (+{change})', { change:r.amount }) :
        FB.T('The townspeople may think better of you');
    },
    nobles:function (r, done) {
      if (r.amount < 0) return FB.T('The local families think less of you ({change})', { change:r.amount });
      return done ? FB.T('The local families think better of you (+{change})', { change:r.amount }) :
        FB.T('The local families may think better of you');
    }
  };
  var impactText = FB.eventImpactText;
  FB.eventImpactText = function (s, r, mode) {
    if (!r || r.type !== 'churchRule') return impactText.apply(FB, arguments);
    if (r.action === SAID.gives) {
      var place = FB.world.byId[r.county];
      return FB.T('The protector gives back {place}', { place:place ? place.name : r.county });
    }
    if (r.action === SAID.mood && own(SAYS, r.group)) return SAYS[r.group](r, mode === 'resolved');
    if (r.action === SAID.press) return FB.T('The townspeople press for a charter');
    return impactText.apply(FB, arguments);
  };
})();
