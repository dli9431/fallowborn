/* The travelling court.

   A sovereign ruler with the travelling_court power (data/government_powers.js)
   may move the court, once each season, to another county they hold
   themselves. Only the court moves: the capital, the household's home and the
   ruler's own journeys stay as they are. A court at home follows the ordinary
   rules.

   What a visit does:
     food      the county pays no tax. It feeds the court instead, up to what
               the court and its warriors eat. FB.playerTaxParts holds both sides.
     support   a season's stay wins popular support there. A hungry or ruined
               county feeds the court badly and loses support, and so does one
               that had the court too short a time ago.
     justice   the ruler holds court there (the ordinary Deed) and can settle
               one local matter: a dispute, a bad official or a late payment
     the road  the court goes through the ruler's own realm, around war and
               revolt, and less far in a bad season. It can always go home.
     danger    it flees home when war or revolt reaches the county

   The plan for the year names a county for each season and repeats by itself.
   It leaves out a county that cannot take the court well, and the court stays
   at home for that season.

   Saved on the player, only once needed:
     courtTravel { at, moved, plan, counties }
     at        the county where the court stays. At home there is none.
     moved     the last season in which the court moved
     plan      four county ids, or null for home, from spring to winter
     counties  county id to { visit, matter }: the days a stay was last counted
               and a matter last settled

   A king the player does not play may visit a county too
   (js/government_powers_ai.js). Such a visit is settled on the day it begins:
   the treasury pays the difference between the county's tax and its food, and
   support there rises. Only realm.courtVisits, county id to the day of the last
   visit, is saved.
   Reading draws no random number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var C = FB.courtTravel = {};
  var POWER = 'travelling_court', ME = 'player', ADULT = 16, DAYS = 90, FAR = 20;
  var SEASONS = ['spring', 'summer', 'autumn', 'winter'];

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  function part(fields) { return { type:'object', fields:fields }; }
  FB.governmentPowers.register(POWER, { numbers:{
    reach:part({ spring:whole(0, FAR), summer:whole(0, FAR), autumn:whole(0, FAR), winter:whole(0, FAR) }),
    food:whole(0, 300), welcome:whole(0, 100), rest:whole(1, 3600), overstay:whole(0, 100),
    poor:part({ price:{ type:'number', min:1, max:10 }, people:whole(0, 100), food:whole(0, 100), support:whole(0, 100) }),
    flight:whole(0, 1000),
    matters:part({
      dispute:part({ support:whole(0, 100), prestige:whole(0, 1000) }),
      official:part({ gold:whole(0, 10000), support:whole(0, 100) }),
      payment:part({ share:whole(1, 100), support:whole(0, 100) })
    })
  } });
  C.matters = ['dispute', 'official', 'payment'];

  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function blocked(text) { return { ok:false, blocker:text }; }
  function name(pid) { return FB.world.byId[pid].name; }
  function seasonKey(s) { return s.date.year * 4 + s.date.season; }
  function captive(s) { return !!(s.player.flags && s.player.flags.in_prison); }
  function child(s) { return FB.ageOf(s.chars[s.player.charId], s.date.year) < ADULT; }

  /* The power's numbers for the player, or null. Only a sovereign ruler. */
  C.terms = function (s) {
    var realm = s && s.realms && s.realms[ME];
    if (!realm || !realm.alive || realm.liege || s.player.liege) return null;
    var power = FB.governmentPowers.get(s, ME, POWER);
    return power ? power.numbers : null;
  };
  // The royal progress event is for a ruler whose court does not travel.
  FB.fns = FB.fns || {};
  FB.fns.court_stays_home = function (s) { return !C.terms(s); };

  /* ---------- the record ---------- */

  function record(s) {
    var row = s && s.player && s.player.courtTravel;
    return plain(row) ? row : null;
  }
  function ensure(s) { return record(s) || (s.player.courtTravel = {}); }
  function county(s, pid) {
    var row = record(s), rows = row && row.counties;
    return plain(rows) && plain(rows[pid]) ? rows[pid] : {};
  }
  function note(s, pid, key) {
    var row = ensure(s);
    if (!plain(row.counties)) row.counties = {};
    if (!plain(row.counties[pid])) row.counties[pid] = {};
    row.counties[pid][key] = s.turn;
  }
  function recent(turn, now, n) { return Number.isFinite(turn) && now - turn < n.rest; }
  function tidy(s, n) {
    var row = record(s);
    if (!C.plan(s).some(Boolean)) delete row.plan;
    Object.keys(plain(row.counties) ? row.counties : {}).forEach(function (pid) {
      var one = county(s, pid);
      if (!recent(one.visit, s.turn, n) && !recent(one.matter, s.turn, n)) delete row.counties[pid];
    });
    if (!plain(row.counties) || !Object.keys(row.counties).length) delete row.counties;
    if (!row.at && !row.plan && !row.counties && row.moved !== seasonKey(s)) delete s.player.courtTravel;
  }

  /* ---------- where the court is ---------- */

  function home(s) { return s.realms[ME].capital; }
  function held(s, pid) { return FB.realmHeldCounties(s, ME).indexOf(pid) >= 0; }
  function revolt(s, pid) {
    var now = FB.countyRevoltStatus(s, pid);
    return !!now && (now.phase === 'armed' || now.phase === 'occupied');
  }
  // A siege or occupation in one of the ruler's own wars. rid is the player's
  // realm when left out, here and below.
  function invaded(s, pid, rid) {
    return FB.realmWars(s, rid || ME).some(function (war) {
      var siege = war.occupations && war.occupations[pid];
      return !!siege && (!!siege.occupied || siege.progress > 0);
    });
  }
  function unsafe(s, pid, rid) { return FB.countyOccupiedOrBesieged(s, pid) || invaded(s, pid, rid) || revolt(s, pid); }
  /* Why the court cannot be where it last went, or '' when it can. */
  function trouble(s) {
    var row = record(s), pid = row && row.at;
    if (!pid) return '';
    if (!FB.world.byId[pid]) return 'home';
    if (!C.terms(s)) return 'power';
    if (pid === home(s)) return 'home';
    if (!held(s, pid)) return s.owner[pid] === ME ? 'given' : 'taken';
    return captive(s) ? 'captive' : unsafe(s, pid) ? 'war' : '';
  }
  /* The county that feeds the court now, or null while it is at home. */
  C.host = function (s) {
    var row = record(s);
    return row && row.at && !trouble(s) ? row.at : null;
  };
  function flee(s, why) {
    var row = record(s), n = C.terms(s), pid = row.at, lost = 0;
    delete row.at;
    if (why === 'home') return;
    if (n && (why === 'taken' || why === 'war')) {
      lost = Math.min(n.flight, Math.max(0, Math.floor(s.player.prestige)));
      s.player.prestige -= lost;
    }
    var params = { county:name(pid), prestige:lost };
    FB.news(s, why === 'taken' ? FB.msg('news.court.taken',
      '🏰 {county} is lost. Your court fled home. Prestige lost: {prestige}.', params)
      : why === 'war' ? FB.msg('news.court.war',
        '🏰 Fighting reached {county}. Your court fled home. Prestige lost: {prestige}.', params)
        : why === 'captive' ? FB.msg('news.court.captive', '🏰 You are a prisoner. Your court left {county} and went home.', params)
          : why === 'given' ? FB.msg('news.court.given', '🏰 You no longer hold {county} yourself. Your court went home.', params)
            : FB.msg('news.court.power', '🏰 Your court no longer travels. It left {county} and went home.', params));
  }
  /* Runs after each day and each event. A court at home costs one read. */
  C.notice = function (s) {
    var why = trouble(s);
    if (why) flee(s, why);
  };

  /* ---------- the road ---------- */

  /* Counties the court can reach through its own realm, with their distance.
     Dry or hard roads count for more, as on every journey. calm leaves present
     fighting out, for a plan. */
  function roads(s, from, limit, calm, rid) {
    var land = {}, cost = {}, open = [from], out = {};
    FB.realmTerritory(s, rid || ME).forEach(function (pid) { land[pid] = true; });
    cost[from] = 0;
    function enter(at) {
      return function (near) {
        var far = cost[at] + FB.landRouteUnits(at, near);
        if (!land[near] || far > limit || cost[near] <= far || !calm && unsafe(s, near, rid)) return;
        cost[near] = far;
        open.push(near);
      };
    }
    while (open.length) {
      open.sort(function (a, b) { return cost[a] - cost[b] || (a < b ? -1 : 1); });
      var at = open.shift();
      if (out[at] !== undefined) continue;
      out[at] = cost[at];
      Object.keys(FB.world.adj[at] || {}).forEach(enter(at));
    }
    return out;
  }
  function roadsNow(s, n) { return roads(s, C.host(s) || home(s), n.reach[SEASONS[s.date.season]], false); }

  /* ---------- what a county gives ---------- */

  function mood(s, pid, n, tired) {
    var food = FB.marketProvisionSnapshot(s, pid);
    var w = { hungry:!!food && food.price >= n.poor.price,
      ruined:FB.countyPopulation(s, pid) * 100 < FB.countyPopulationBaseline(s, pid) * n.poor.people, tired:tired };
    w.poor = w.hungry || w.ruined;
    w.change = w.poor || w.tired ? 0 - (w.poor ? n.poor.support : 0) - (w.tired ? n.overstay : 0) : n.welcome;
    return w;
  }
  /* How a county would take the court at the season's end on day end. */
  function welcome(s, pid, n, end) { return mood(s, pid, n, recent(county(s, pid).visit, end, n)); }
  function seasonEnd(s) { return s.turn + DAYS + 1 - s.date.day; }

  /* tax is what one county brings the ruler now. worth is what it could bring
     in. A ruler who holds too much loses most of that on the way, but not with
     the court on the spot. pays says what the ruler's own land there pays. */
  function yields(s, rid, pid, context, pays) {
    var direct = {}, count = FB.settlementVisibleCount(s, pid), tax = 0, worth = 0;
    FB.directSettlements(s, rid).forEach(function (site) { if (site.provinceId === pid) direct[site.settlement] = true; });
    for (var slot = 0; slot < count; slot++) {
      var fiscal = FB.settlementFiscalProjection(s, pid, slot, context), a = fiscal && fiscal.amounts;
      if (!a) continue;
      var paid = direct[slot] ? pays(a) : a.dues;
      tax += paid;
      worth += direct[slot] ? paid / (a.countyPenalty * a.settlementPenalty || 1) : paid;
    }
    tax = Math.max(0, tax);
    return { tax:tax, worth:Math.max(tax, worth) };
  }
  /* food is what the county gives the court instead of its tax. parts are the
     ruler's tax lines (FB.playerTaxParts), which count every county as if it
     paid. */
  C.exchange = function (s, pid, parts, context) {
    var n = C.terms(s), rent = parts.rentBase ? parts.rents / parts.rentBase : 1;
    // A county's share of the typed tax sources (census, tolls and the like)
    // follows its share of the customary assessment they are drawn from. What
    // the county itself is worth to the court does not change with them.
    var typed = parts.customary > 0 && parts.rentBase ? parts.rentBase / parts.customary : 1;
    var more = parts.taxable ? (parts.taxable + parts.national + parts.council + parts.positions + parts.monopoly +
      parts.papacy) / parts.taxable : 1;
    var gives = yields(s, ME, pid, context || {}, function (a) { return (a.tax * rent + a.tolls) * more; });
    var taxed = typed === 1 ? gives : yields(s, ME, pid, context || {}, function (a) { return (a.tax * rent * typed + a.tolls) * more; });
    var tax = taxed.tax, worth = Math.max(tax, gives.worth), rest = parts.total - (parts.hostTax || 0) - (parts.hostFood || 0) - tax;
    // Public money never feeds the household's own men.
    var eaten = FB.governmentCostParts(rest, (s.player.provs || []).length, FB.playerVassals(s).length, s.player, s).court +
      (FB.treasurySeparated(s, ME) ? 0 : FB.riseFollowers.seasonCost(s));
    var poor = welcome(s, pid, n, s.turn).poor;
    return { tax:tax, worth:worth, food:Math.min(eaten, worth * n.food / 100 * (poor ? n.poor.food / 100 : 1)) };
  };

  /* ---------- moving the court ---------- */

  function roadBlock(s, pid, near) {
    return !held(s, pid) || pid === home(s) ? 'lost' : unsafe(s, pid) ? 'war' : near[pid] === undefined ? 'far' : '';
  }
  function moveQuote(s, n, pid, near, parts) {
    var row = record(s), at = C.host(s), q = { provinceId:pid, distance:pid ? near[pid] : 0 };
    var why = pid ? roadBlock(s, pid, near) : '';
    if (pid && why !== 'lost') {
      q.welcome = welcome(s, pid, n, seasonEnd(s));
      q.exchange = C.exchange(s, pid, parts);
    }
    q.blocker = child(s) ? FB.T('You must be at least {age} years old.', { age:ADULT }) :
      captive(s) ? FB.T('You are a prisoner.') :
      pid === at ? pid ? FB.T('Your court is here now.') : FB.T('Your court is at home.') :
      pid && row && row.moved === seasonKey(s) ? FB.T('Your court already moved this season.') :
      why === 'lost' ? FB.T('You must hold this county yourself, and it must not be your capital.') :
      why === 'war' ? FB.T('There is fighting in this county.') :
      why === 'far' ? FB.T('Too far for this season, or no safe road.') : '';
    q.ok = !q.blocker;
    return q;
  }
  /* What a move costs and brings, and the first thing missing. No county means
     home, which the court can always reach. */
  C.quote = function (s, pid) {
    var n = s && C.terms(s);
    if (!n) return blocked(FB.T('Your court does not travel.'));
    return moveQuote(s, n, pid || null, pid ? roadsNow(s, n) : {}, pid ? FB.playerTaxParts(s) : null);
  };
  /* A quote for every county the court could stay in, nearest first. */
  C.choices = function (s) {
    var n = C.terms(s), near = roadsNow(s, n), parts = FB.playerTaxParts(s);
    function far(q) { return q.distance === undefined ? FAR + 1 : q.distance; }
    return FB.realmHeldCounties(s, ME).filter(function (pid) { return pid !== home(s); }).map(function (pid) {
      return moveQuote(s, n, pid, near, parts);
    }).sort(function (a, b) { return far(a) - far(b) || (a.provinceId < b.provinceId ? -1 : 1); });
  };
  function go(s, pid) {
    var row = ensure(s);
    row.moved = seasonKey(s);
    if (pid) row.at = pid;
    else delete row.at;
    FB.news(s, pid ? FB.msg('news.court.moved', '🏰 Your court moves to {county}. The county feeds it instead of paying tax.', {
      county:name(pid) }) : FB.msg('news.court.home', '🏰 Your court goes home.', {}));
  }
  C.move = function (s, pid) {
    var q = C.quote(s, pid);
    if (q.ok) go(s, pid || null);
    return q;
  };

  /* ---------- the plan for the year ---------- */

  C.plan = function (s) {
    var row = record(s), list = row && Array.isArray(row.plan) ? row.plan : [];
    return SEASONS.map(function (season, i) {
      return typeof list[i] === 'string' && FB.world.byId[list[i]] ? list[i] : null;
    });
  };
  /* Where the court can go in one season of the plan. It sets out from the
     county planned for the season before. */
  C.planRoads = function (s, season) {
    var before = C.plan(s)[(season + 3) % 4];
    return roads(s, before && held(s, before) ? before : home(s), C.terms(s).reach[SEASONS[season]], true);
  };
  /* What one season of the plan means, and the first thing missing. fault says
     why the court could not follow it, also for a choice made earlier. */
  C.quotePlan = function (s, season, pid, near) {
    var n = s && C.terms(s);
    if (!n || !SEASONS[season]) return blocked(FB.T('Your court does not travel.'));
    var plan = C.plan(s), same = plan[season] === (pid || null);
    var q = { season:season, provinceId:pid || null, change:0, tired:false };
    plan[season] = q.provinceId;
    if (pid) {
      // The same county again before it has had its rest.
      for (var back = 1; back <= 4; back++) if (plan[(season + 4 - back) % 4] === pid && back * DAYS < n.rest) q.tired = true;
      q.change = q.tired ? -n.overstay : n.welcome;
      near = near || C.planRoads(s, season);
    }
    q.fault = !pid ? '' : !held(s, pid) || pid === home(s) ? FB.T('You must hold this county yourself, and it must not be your capital.') :
      near[pid] === undefined ? FB.T('Too far from where the court is the season before.') : '';
    q.blocker = child(s) ? FB.T('You must be at least {age} years old.', { age:ADULT }) :
      same ? FB.T('This is your plan now.') : q.fault;
    q.ok = !q.blocker;
    return q;
  };
  C.setPlan = function (s, season, pid) {
    var q = C.quotePlan(s, season, pid), plan = C.plan(s);
    if (!q.ok) return q;
    plan[season] = q.provinceId;
    ensure(s).plan = plan;
    tidy(s, C.terms(s));
    return q;
  };
  C.clearPlan = function (s) {
    var n = C.terms(s);
    if (!n || child(s) || !record(s)) return false;
    delete record(s).plan;
    tidy(s, n);
    return true;
  };

  /* ---------- one local matter ---------- */

  C.quoteMatter = function (s, kind) {
    var n = s && C.terms(s), pid = n && C.host(s);
    if (!pid || C.matters.indexOf(kind) < 0) return blocked(FB.T('Your court is at home.'));
    var row = n.matters[kind], last = county(s, pid).matter;
    var q = { kind:kind, provinceId:pid, cost:row.gold || 0, gain:0, prestige:row.prestige || 0,
      support:kind === 'payment' ? -row.support : row.support, days:n.rest };
    if (kind === 'payment') q.gain = Math.floor(C.exchange(s, pid, FB.playerTaxParts(s)).worth * row.share / 100);
    q.blocker = child(s) ? FB.T('You must be at least {age} years old.', { age:ADULT }) :
      s.player.travel ? FB.T('You must be at your court.') :
      recent(last, s.turn, n) ? FB.T('You already settled a matter here. Ready in {days} days.', { days:last + n.rest - s.turn }) :
      kind === 'payment' && welcome(s, pid, n, s.turn).poor ? FB.T('People here have nothing to pay with.') :
      kind === 'payment' && q.gain < 1 ? FB.T('Nothing is owed here.') :
      FB.treasuryAvailable(s, ME) < q.cost ? FB.T('Requires {money:cost}.', { cost:q.cost }) : '';
    q.ok = !q.blocker;
    return q;
  };
  C.settle = function (s, kind) {
    var q = C.quoteMatter(s, kind);
    if (!q.ok) return q;
    // The money moves where the county's tax would go.
    if (q.cost && !FB.treasuryTransfer(s, ME, null, q.cost) || q.gain && !FB.treasuryTransfer(s, null, ME, q.gain))
      return blocked(FB.T('Requires {money:cost}.', { cost:q.cost }));
    note(s, q.provinceId, 'matter');
    s.player.prestige += q.prestige;
    FB.adjustCountySupport(s, q.provinceId, q.support);
    var params = { county:name(q.provinceId), gold:q.cost || q.gain, support:Math.abs(q.support), prestige:q.prestige };
    FB.news(s, kind === 'dispute' ? FB.msg('news.court.dispute',
      '⚖ You settle a dispute in {county}. Popular support there rises by {support}. Prestige gained: {prestige}.', params)
      : kind === 'official' ? FB.msg('news.court.official',
        '⚖ You replace a bad official in {county} and pay {money:gold} to the people they wronged. Popular support there rises by {support}.', params)
        : FB.msg('news.court.payment',
          '⚖ You collect a late payment of {money:gold} in {county}. Popular support there falls by {support}.', params));
    return q;
  };

  /* ---------- each season ---------- */

  function counted(s, n, pid) {
    var w = welcome(s, pid, n, s.turn), params = { county:name(pid), support:Math.abs(w.change) };
    note(s, pid, 'visit');
    FB.adjustCountySupport(s, pid, w.change);
    FB.news(s, w.poor ? FB.msg('news.court.poor',
      '🏰 {county} is hungry or ruined and could hardly feed your court. Popular support there falls by {support}.', params)
      : w.tired ? FB.msg('news.court.tired',
        '🏰 Your court stayed too long in {county} or came back too soon. Popular support there falls by {support}.', params)
        : FB.msg('news.court.fed', '🏰 {county} fed your court this season. Popular support there rises by {support}.', params));
  }
  function follow(s, n) {
    var pid = C.plan(s)[s.date.season], at = C.host(s);
    if (pid === home(s) || captive(s)) pid = null;
    var why = !pid || pid === at ? '' : roadBlock(s, pid, roadsNow(s, n));
    if (pid && !why && welcome(s, pid, n, s.turn).poor) why = 'poor';
    if (why) {
      var params = { county:name(pid) };
      FB.news(s, why === 'lost' ? FB.msg('news.court.skip_lost',
        '🏰 Your court stays at home this season. You do not hold {county} yourself.', params)
        : why === 'war' ? FB.msg('news.court.skip_war', '🏰 Your court stays at home this season. There is fighting in {county}.', params)
          : why === 'far' ? FB.msg('news.court.skip_far',
            '🏰 Your court stays at home this season. {county} is too far away or has no safe road.', params)
            : FB.msg('news.court.skip_poor', '🏰 Your court stays at home this season. {county} is hungry or ruined.', params));
      pid = null;
    }
    if (pid !== at) go(s, pid);
  }
  /* The season step, after the season's tax. The stay that ends is counted,
     then the plan decides where the court goes. */
  C.season = function (s) {
    if (s.player.courtTravel === undefined) return;
    var n = C.terms(s);
    C.notice(s);
    if (!n || !record(s)) { delete s.player.courtTravel; return; }
    var at = C.host(s);
    if (at) counted(s, n, at);
    if (C.plan(s).some(Boolean)) follow(s, n);
    tidy(s, n);
  };

  /* Everything the screen shows. null where the court does not travel. */
  C.view = function (s) {
    var n = C.terms(s), at = n && C.host(s);
    if (!n) return null;
    return { numbers:n, at:at, home:home(s), reach:n.reach[SEASONS[s.date.season]],
      welcome:at ? welcome(s, at, n, seasonEnd(s)) : null,
      exchange:at ? C.exchange(s, at, FB.playerTaxParts(s)) : null,
      plan:C.plan(s).map(function (pid, i) { return C.quotePlan(s, i, pid); }) };
  };

  /* ---------- a king the player does not play ---------- */

  function courtNumbers(s, rid) {
    var realm = rid !== ME && s.realms[rid];
    if (!realm || !realm.alive || realm.liege) return null;
    var power = FB.governmentPowers.get(s, rid, POWER);
    return power ? power.numbers : null;
  }
  function visits(s, rid) { return plain(s.realms[rid].courtVisits) ? s.realms[rid].courtVisits : {}; }
  /* The counties such a court can reach and would be welcome in, those with the
     least popular support first. */
  C.courtChoices = function (s, rid) {
    var n = courtNumbers(s, rid), seat = n && s.realms[rid].capital, seen = n && visits(s, rid);
    var land = n ? FB.realmHeldCounties(s, rid).filter(function (pid) { return pid !== seat && !recent(seen[pid], s.turn, n); }) : [];
    if (!land.length) return [];
    var near = roads(s, seat, n.reach[SEASONS[s.date.season]], false, rid);
    return land.filter(function (pid) {
      return near[pid] !== undefined && !unsafe(s, pid, rid) && mood(s, pid, n, false).change > 0;
    }).sort(function (a, b) {
      return FB.countyPopularSupport(s, a) - FB.countyPopularSupport(s, b) || (a < b ? -1 : 1);
    });
  };
  /* tax, worth and food are the player's (C.exchange). cost is what the treasury
     loses by the visit, below 0 for a gain. */
  C.courtQuote = function (s, rid, pid) {
    var n = courtNumbers(s, rid);
    if (!n || C.courtChoices(s, rid).indexOf(pid) < 0) return blocked(FB.T('Too far for this season, or no safe road.'));
    var q = yields(s, rid, pid, {}, function (a) { return a.tax + a.tolls + a.national; });
    var books = FB.treasurySummary(s, rid), eaten = books && books.last ? Math.max(0, Number(books.last.court) || 0) : 0;
    q.provinceId = pid;
    q.support = n.welcome;
    q.food = Math.min(eaten, q.worth * n.food / 100);
    q.cost = q.tax - q.food;
    q.blocker = FB.treasuryAvailable(s, rid) < q.cost ? FB.T('Requires {money:cost}.', { cost:q.cost }) : '';
    q.ok = !q.blocker;
    return q;
  };
  C.courtVisit = function (s, rid, pid, reserve) {
    var q = C.courtQuote(s, rid, pid), n = courtNumbers(s, rid);
    if (!q.ok) return q;
    if (q.cost > 0 ? !FB.treasurySpendOptional(s, rid, q.cost, reserve) : !FB.treasuryCredit(s, rid, -q.cost))
      return blocked(FB.T('Requires {money:cost}.', { cost:q.cost }));
    var seen = visits(s, rid), kept = {};
    Object.keys(seen).forEach(function (id) { if (recent(seen[id], s.turn, n)) kept[id] = seen[id]; });
    kept[pid] = s.turn;
    s.realms[rid].courtVisits = kept;
    FB.adjustCountySupport(s, pid, q.support);
    if (pid === s.player.provinceId) FB.news(s, FB.msg('news.court.other_king',
      '🏰 {ruler} brings the court to {county} this season. The county feeds it instead of paying tax. Popular support there rises by {support}.', {
        ruler:s.realms[rid].ruler.name, county:name(pid), support:q.support }));
    return q;
  };
})();
