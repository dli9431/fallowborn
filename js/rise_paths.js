/* Fallowborn: rise paths (FBDATA.risePaths, data/rise_*.js).
   A path belongs to people of some cultures, faiths and years and names their
   ranks 0 to 3. It may also give the player's household its own steps between
   those ranks, say what an heir receives, let the house keep sworn followers
   (js/rise_followers.js) or herds (js/rise_herds.js) and list its ways to
   freedom (js/rise_freedom.js). The path
   follows the person's present culture and religion and the current year, and
   may ask whether the campaign's era has landed lords at rank 3 (selector
   eraLandsLords). It is never saved. A person no path selects keeps the ordinary rank names
   (js/lexicon.js) and the steps of the era and government (js/station.js). */
window.FB = window.FB || {};

(function () {
  'use strict';
  var P = FB.risePaths = {};
  P.rankCount = 4;

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function overlaps(wanted, lineage) {
    return wanted.some(function (id) { return lineage.indexOf(id) >= 0; });
  }

  /* The profession FB.careerOf would read, without creating a career. */
  function careerId(state, person, isPlayer) {
    if (person.career && person.career.profession) return person.career.profession;
    return isPlayer ? state.player.professionBack || state.player.profession || null : null;
  }

  /* Whether the ladder of the campaign's era, before any government changes
     it, makes rank 3 a landed lord. A campaign keeps that ladder for good, so
     this tells which rules it began with and says nothing about the year. */
  function eraLandsLords(state) {
    var era = FBDATA.eras[FB.campaignEra(state)];
    return (era && era.ladder || FBDATA.stationLadders.feudal).bands[LORD].isLanded === true;
  }

  function selects(state, rule, person, isPlayer) {
    var year = state.date.year;
    if (rule.yearMin !== undefined && !(year >= rule.yearMin) ||
        rule.yearMax !== undefined && !(year <= rule.yearMax)) return false;
    if (rule.eraLandsLords !== undefined && rule.eraLandsLords !== eraLandsLords(state)) return false;
    if (rule.cultures && !overlaps(rule.cultures, FB.cultureLineage(person.culture, state))) return false;
    if (rule.traditions && rule.traditions.indexOf(
      FB.cultureValue(state, person.culture, 'tradition').value) < 0) return false;
    if (rule.faiths && !overlaps(rule.faiths, FB.faithLineage(person.religion, state))) return false;
    if (rule.career !== undefined && rule.career !== careerId(state, person, isPlayer)) return false;
    // Flags belong to the player's household, so they describe nobody else.
    return rule.flag === undefined ||
      isPlayer && own(state.player.flags, rule.flag) && !!state.player.flags[rule.flag];
  }

  /* The id of a person's path, or null. Every selector field present must
     match; cultures and faiths also match through their parents. The highest
     priority wins and the earlier definition wins a tie. person needs only
     culture and religion, so a review can ask about a changed copy. */
  P.idFor = function (state, person) {
    if (!state || !state.date || !person) return null;
    var table = FBDATA.risePaths, found = null;
    var isPlayer = !!state.player && !!person.id && person.id === state.player.charId;
    for (var id in table) if (own(table, id)) {
      if (found !== null && table[id].priority <= table[found].priority) continue;
      if (selects(state, table[id].selector, person, isPlayer)) found = id;
    }
    return found;
  };

  /* ---------- lordships ----------
     What rank 3 gives. band lists the rank 3 permissions that differ from the
     ladder of the household's government. A lordship without land never adds
     a permission the government withholds. A settlement is hereditary, so the
     rank it supports passes on also where the government's rank 3 does not. */
  var LANDLESS = { isBaron:false, isLanded:false, isFreeUnlanded:true, sitsInEstates:false,
    mayAdministerJustice:false, role:'gentry' };
  var UNARMED = Object.assign({ mayCommand:false }, LANDLESS);
  var REWARDS = {
    settlement:{ isBaron:true, isLanded:true, isFreeUnlanded:false, role:'lord', succession:'dynastic' },
    followers:LANDLESS,
    office:UNARMED,
    notable:UNARMED
  };
  // The ordinary rule a path may keep at each rank.
  var RULES = { 0:'freedom', 1:'manor', 2:'barony' };
  // The saved rank that carries a lordship.
  var LORD = 3;

  /* One rank 3 ladder value under the household's saved lordship. A lord
     without land may seek a county wherever the ladder leads past rank 3. */
  P.rankFlag = function (record, key, ladder) {
    var band = own(REWARDS, record.id) ? REWARDS[record.id] : null;
    if (band && !band.isLanded && key === 'maySeekCounty') return !!ladder('promotion');
    return own(band, key) ? band[key] : ladder(key);
  };

  /* The lordships a government may give: the form's own riseRewards list, or
     its row in FBDATA.riseRewards (data/eras.js). A form with no list gives
     what its ladder gives at rank 3: a settlement where rank 3 holds land,
     otherwise local standing. */
  P.allowedRewards = function (state, formId, era) {
    var forms = FBDATA.governmentForms, form = own(forms, formId) ? forms[formId] : null;
    if (form && form.riseRewards) return form.riseRewards;
    if (own(FBDATA.riseRewards, formId)) return FBDATA.riseRewards[formId];
    return [!FB.governments.selectsLeaders(formId) &&
      FB.station.isLanded({ tier:LORD, formId:formId, era:era }, state) ? 'settlement' : 'notable'];
  };

  /* A government that selects its own leaders may recognize a following or a
     local notable. It never gives land or a post this way. */
  P.rewardsValid = function (list, selectsLeaders) {
    return Array.isArray(list) && list.length > 0 && list.every(function (id, i) {
      return typeof id === 'string' && own(REWARDS, id) && list.indexOf(id) === i &&
        !(selectsLeaders && (id === 'settlement' || id === 'office'));
    });
  };

  /* The lordship the player's household holds without land, or null. A post
     belongs to the person who earned it, so an heir is a local notable. */
  P.landless = function (state) {
    var p = state.player, record = p && FB.station.same(p, LORD) && p.riseReward;
    if (!record || record.id === 'settlement' || !own(REWARDS, record.id)) return null;
    return record.id === 'office' && record.charId !== p.charId ? 'notable' : record.id;
  };

  function record(state, id) {
    state.player.riseReward = { id:id, charId:state.player.charId, turn:state.turn };
  }

  /* Call after the household gains a settlement lordship. Its rank 3 is then
     a landed one, also where the era's ladder has none. granted marks a
     settlement that itself raises the household to rank 3. */
  P.settled = function (state, holderId, granted) {
    var p = state.player, before = p && p.riseReward;
    if (!p || holderId !== p.charId || !before && !granted || FB.station.above(p, LORD, state)) return;
    delete p.riseReward;
    if (!FB.station.isLanded(LORD, state)) record(state, 'settlement');
    if (before && before.id !== 'settlement' && FB.station.same(p, LORD)) {
      if (FB.unassignEnterpriseWorker) FB.unassignEnterpriseWorker(state, p.charId);
      if (FB.syncPlayerCareer) FB.syncPlayerCareer(state);
      if (FB.validateFocus) FB.validateFocus(state);
    }
  };

  /* Record a lordship without land just before the household takes rank 3.
     A household that already holds a settlement is a landed lord instead. */
  P.award = function (state, id) {
    if (FB.directSettlements(state).length) P.settled(state, state.player.charId, true);
    else record(state, id);
  };

  /* ---------- steps ---------- */

  /* While a court changes its religion (js/court_change.js), faiths holds both
     the official one and the other one that still leads to lordship. */
  function rulerOf(state) {
    var id = FB.station.rulerRealm(state), realm = id && state.realms ? state.realms[id] : null;
    var context = FB.station.context(state.player, state);
    var faith = realm && realm.religion || null, other = realm && FB.courtChanges.otherFaith(state, id);
    return { id:id || null, faith:faith, faiths:[faith, other].filter(Boolean), formId:context.formId, era:context.era };
  }

  /* The lordships a government gives people of this path. settlementsFrom
     lists governments that give them settlements although the government's
     own list does not. One that selects its own leaders never does. */
  function rewardsFor(state, path, ruler) {
    var allowed = P.allowedRewards(state, ruler.formId, ruler.era);
    return !path.settlementsFrom || path.settlementsFrom.indexOf(ruler.formId) < 0 ||
      allowed.indexOf('settlement') >= 0 || FB.governments.selectsLeaders(ruler.formId)
      ? allowed : allowed.concat('settlement');
  }

  /* Every route of the path's step from the household's rank, open or closed
     under the present ruler. null outside ranks 0 to 2, on a path without this
     step and on a ladder that skips the next rank. The manor and barony rules
     need a government that gives settlements. */
  P.routes = function (state) {
    var p = state && state.player, me = p && state.chars && state.chars[p.charId];
    if (!me || !own(RULES, p.tier)) return null;
    var pathId = P.idFor(state, me), steps = pathId && FBDATA.risePaths[pathId].steps;
    if (!own(steps, p.tier)) return null;
    var step = steps[p.tier], ruler = rulerOf(state), kinds = [];
    if (!FB.station.has({ tier:p.tier + 1, formId:ruler.formId, era:ruler.era }, 'used', state)) return null;
    var allowed = p.tier ? rewardsFor(state, FBDATA.risePaths[pathId], ruler) : [];
    var lands = allowed.indexOf('settlement') >= 0;
    var reward = (step.rewards || []).filter(function (id) { return allowed.indexOf(id) >= 0; })[0] || null;
    var routes = Object.keys(step.routes).map(function (id) {
      var def = step.routes[id], wanted = def.ruler || {}, row = { id:id, def:def, kind:def.rule || 'standing' };
      row.faith = !wanted.faiths || ruler.faiths.some(function (faith) {
        return overlaps(wanted.faiths, FB.faithLineage(faith, state));
      });
      row.government = !wanted.governments || wanted.governments.indexOf(ruler.formId) >= 0;
      row.reward = def.rule ? def.rule === RULES[0] || lands : !step.rewards || !!reward;
      row.open = row.faith && row.government && row.reward;
      if (row.open && kinds.indexOf(row.kind) < 0) kinds.push(row.kind);
      return row;
    });
    return { pathId:pathId, next:p.tier + 1, reward:reward, routes:routes, kinds:kinds };
  };

  /* The household's own step to its next rank, or null where the era and
     government step applies: where the path has no routes for it, or while the
     present ruler leaves all of them closed. */
  P.step = function (state) {
    var step = P.routes(state);
    return step && step.kinds.length ? step : null;
  };

  /* Whether the household may now seek recognition, alone or beside an
     ordinary rule. */
  P.offersRecognition = function (state) {
    var step = P.step(state);
    return step ? step.kinds.indexOf('standing') >= 0 : FB.station.usesStanding(state.player, state);
  };

  /* The step as a ladder promotion rule, of the asked kind where offered.
     priced adds the cost of the recognition now open, as a ladder rule has.
     It counts an appointment that the reader is about to grant. */
  P.promotion = function (state, kind, priced) {
    var step = P.step(state);
    if (!step) return null;
    kind = step.kinds.indexOf(kind) >= 0 ? kind : step.kinds[0];
    var rule = kind === 'standing' ? { route:kind, next:step.next, pathId:step.pathId, reward:step.reward,
      routes:step.routes } : { route:kind, next:step.next };
    if (priced && step.kinds.indexOf('standing') >= 0) rule.cost = FB.standingElevationStatus(state, null, null, true).cost;
    return rule;
  };

  /* Whether the household's next rank is now won with a manor of plots. */
  P.nextNeedsPlots = function (state) {
    var step = P.step(state), rule = step ? null : FB.station.promotion(state.player, state);
    return step ? step.kinds.indexOf(RULES[1]) >= 0 : !!rule && rule.route === RULES[1];
  };

  /* ---------- what the heir receives ----------
     A path may name a rule for each of its ranks above bondage. kept passes
     the rank on. personal ends the rank with its holder and leaves the heir a
     free commoner. followers passes it on only if enough followers stay, and
     otherwise drops one rank. A rank without a rule, and bondage itself, keep
     the rule of the era and government (FB.heirOutlook, js/main.js). Land,
     money and settlements pass by their own rules in every case. */
  var COMMONER = 1;
  var HEIRS = {
    kept:function (rank) { return { tier:rank, why:'rank_passes' }; },
    personal:function (rank) { return { tier:COMMONER, why:rank === COMMONER ? 'rank_passes' : 'rank_ends' }; },
    followers:function (rank, state, heir) {
      return P.followersStay(state, heir) ? { tier:rank, why:'followers_stay' }
        : { tier:Math.max(COMMONER, FB.station.previous(rank, state) || 0), why:'followers_leave' };
    }
  };

  /* Whether enough followers stay with this heir (js/rise_followers.js). Must
     stay pure: the succession screens ask it before the handover does. */
  P.followersStay = function (state, heir) { return FB.riseFollowers.outlook(state, heir).enough; };

  /* Give back a rank the family lost with its followers, where the present
     government still has that rank. Rank 3 comes back without land, unless
     the household already holds a settlement. */
  P.regain = function (state, rank) {
    var at = FB.station.context(state.player, state);
    if (!FB.station.has({ tier:rank, formId:at.formId, era:at.era }, 'used', state)) return false;
    if (rank === LORD) {
      var allowed = P.allowedRewards(state, at.formId, at.era);
      var reward = ['followers', 'notable'].filter(function (id) { return allowed.indexOf(id) >= 0; })[0];
      if (!reward) return false;
      P.award(state, reward);
    }
    FB.setPlayerTier(state, rank, { attachLiege:false });
    return true;
  };

  /* The rank that counts at a handover. A see, an abbey or a castle post goes
     back when its holder dies or steps down, so only the rank held without it
     counts. A household with land of its own keeps the rank it has. */
  P.heldRank = function (state) {
    var p = state.player, post;
    if (FB.station.above(p, LORD, state) || p.provs && p.provs.length || FB.directSettlements(state).length) return p.tier;
    if (FB.abbeyOf(state)) return Math.min(p.tier, 2);
    post = FB.castellanyOf(state) || FB.bishopricSnapshot(state, state.chars[p.charId]);
    return post ? Math.min(p.tier, Math.max(2, post.previousTier || 2)) : p.tier;
  };

  /* The rule of the holder's present path for the rank they hold, or null.
     Rulers and popes hand over by the rules of their office. */
  P.heirRule = function (state) {
    var p = state.player, realm = state.realms && state.realms.player;
    if (FB.station.above(p, LORD, state) || realm && realm.alive || FB.playerPope(state)) return null;
    var pathId = P.idFor(state, state.chars[p.charId]), rank = P.heldRank(state);
    var rules = pathId && FBDATA.risePaths[pathId].inheritance;
    return own(rules, rank) ? rules[rank] : null;
  };

  /* The rank this heir takes under the path, or null where the era and
     government decide. A settlement that the household or the heir holds
     stays with the family together with the rank it supports. */
  P.inheritance = function (state, heir) {
    var rule = P.heirRule(state), from = P.heldRank(state);
    if (!rule || FB.directSettlements(state).length ||
        FB.directSettlements(state, { kind:'character', id:heir.id }).length) return null;
    var result = HEIRS[rule](from, state, heir);
    return { from:from, tier:result.tier, why:result.why };
  };

  /* Whether the path of any of these parents says that children are born
     free while the parent is bound. */
  P.childrenFree = function (state) {
    return Array.prototype.slice.call(arguments, 1).some(function (parent) {
      var pathId = parent ? P.idFor(state, parent) : null;
      return !!pathId && FBDATA.risePaths[pathId].childrenFree === true;
    });
  };

  /* ---------- battles won in service ---------- */

  function asksForBattles() {
    var table = FBDATA.risePaths;
    return Object.keys(table || {}).some(function (id) {
      var steps = table[id].steps || {};
      return Object.keys(steps).some(function (rank) {
        return Object.keys(steps[rank].routes).some(function (routeId) {
          return own(steps[rank].routes[routeId].requires, 'battles');
        });
      });
    });
  }

  function fightsWon(state, charId) {
    var row = state.player.riseBattles;
    return row && row.charId === charId ? Number(row.won) || 0 : 0;
  }

  /* Battles this person won in service: wartime fights won in events, and the
     victories in personal command that their life history records. */
  P.battlesWon = function (state, c) {
    var life = FB.lifeHistory(state, c.id);
    return fightsWon(state, c.id) + (life && life.entries || []).filter(function (entry) {
      return entry.msg.key === 'news.biography.command';
    }).length;
  };

  /* Count a wartime fight the player won in an event. Saved only while some
     path asks for battles. */
  P.noteVictory = function (state) {
    var p = state.player;
    if (asksForBattles()) p.riseBattles = { charId:p.charId, won:fightsWon(state, p.charId) + 1 };
  };

  /* ---------- people bought into service ----------
     A path chosen by a flag may follow one person in another's service. It may
     keep them unmarried until a rank, queue an event when their lord dies, and
     take in a captive whom raiders sell. */

  function pathOf(state, person) {
    var id = person ? P.idFor(state, person) : null;
    return id ? FBDATA.risePaths[id] : null;
  }

  /* The first rank at which the player's path lets the head of the house marry,
     or null while nothing stands in the way. */
  P.marriageWait = function (state) {
    var path = pathOf(state, state.chars[state.player.charId]), rank = path && path.marriageFrom;
    return rank && !FB.station.reaches(state.player, rank, state) ? rank : null;
  };

  /* The event that asks a free household what it does when its lord dies. A
     bound household has the review of its dues instead. */
  P.lordDeathEvent = function (state) {
    var me = state.chars[state.player.charId], path = me && !me.dead ? pathOf(state, me) : null;
    return path && path.lordDeath && !FB.station.isSerf(state.player, state) && P.climbing(state) ? path.lordDeath : null;
  };

  /* Whoever runs away leaves a path that a flag had chosen. */
  P.leave = function (state) {
    var path = pathOf(state, state.chars[state.player.charId]);
    if (path && path.selector.flag) delete state.player.flags[path.selector.flag];
  };

  /* The county of the nearest living ruler who buys such captives, or null. */
  function buyerCounty(state, wanted) {
    var home = FB.world.byId[state.player.provinceId], found = null, nearest = 0;
    Object.keys(state.realms).sort().forEach(function (id) {
      var realm = state.realms[id], county = realm && realm.alive && FB.world.byId[realm.capital];
      if (!county || county.wasteland || id === 'player' || county.id === home.id || !(realm.rank >= wanted.rank) ||
          !overlaps(wanted.faiths, FB.faithLineage(FB.realmReligionId(state, id), state))) return;
      var x = county.sx - home.sx, y = county.sy - home.sy, distance = x * x + y * y;
      if (!found || distance < nearest) { found = county.id; nearest = distance; }
    });
    return found;
  }

  /* Where these raiders would sell the head of the house, or null. Only a
     person alone is sold this way: no spouse and no living children. Pure. */
  P.captiveSale = function (state, raidProfile) {
    var me = state.chars[state.player.charId], table = FBDATA.risePaths, age;
    if (!me || me.dead || FB.spousesSnapshot(state, me).length || (me.childrenIds || []).some(function (id) {
      return state.chars[id] && !state.chars[id].dead;
    })) return null;
    age = FB.ageOf(me, state.date.year);
    for (var id in table) if (own(table, id) && table[id].captives) {
      var rule = table[id].captives, flag = table[id].selector.flag, then = Object.assign({}, state);
      then.player = Object.assign({}, state.player);
      then.player.flags = Object.assign({}, state.player.flags);
      then.player.flags[flag] = 1;
      if (rule.profiles.indexOf(raidProfile) < 0 || rule.sex && rule.sex !== me.sex || age < rule.ageMin ||
          age > rule.ageMax || P.idFor(then, me) !== id) continue;
      var county = buyerCounty(state, rule.ruler);
      if (county) return { pathId:id, flag:flag, career:table[id].boundCareer, destinationId:county };
    }
    return null;
  };

  /* Whether a start may put a bound person in this career although the career
     itself asks for a higher rank. flags are the ones the start sets. */
  P.startsBoundIn = function (careerId, flags, table) {
    return Object.keys(table || FBDATA.risePaths).some(function (id) {
      var path = (table || FBDATA.risePaths)[id], flag = path && path.selector && path.selector.flag;
      return !!flag && path.boundCareer === careerId && own(flags, flag) && !!flags[flag];
    });
  };

  /* ---------- the climb on screen ----------
     What the screens list and the messages say. Reading any of it draws no
     random number and changes nothing. */

  function head(state) {
    var p = state && state.player;
    return p && state.chars && state.chars[p.charId] || null;
  }

  /* The names of ranks 0 to 3 for a household on a path, or null. A household
     without a path keeps the ordinary wording. */
  P.names = function (state) {
    var me = head(state), names = [];
    if (!me || !P.idFor(state, me)) return null;
    for (var rank = 0; rank < P.rankCount; rank++) names.push(FB.titleWordFor(state, rank));
    return names;
  };

  /* One of those names for a saved message, or null without a path. */
  P.title = function (state, rank) {
    var me = head(state);
    return me && P.idFor(state, me) ? { $title:FB.rankTitleSnapshot(state, rank) } : null;
  };

  P.ruler = rulerOf;

  /* Whether the household is still on ranks 0 to 3 and rules no realm. */
  P.climbing = function (state) {
    var realm = state && state.realms && state.realms.player;
    return !!head(state) && !FB.station.above(state.player, LORD, state) && !(realm && realm.alive) &&
      !FB.playerPope(state);
  };

  /* Whether the screens offer that climb. A player without land who heads a
     following rises by winning or being granted land instead, so the climb is
     shown again only once they no longer head it. A person with a rank of
     their own held without land never climbs the household ranks, also
     after losing the following. Presentation only: events and rules keep
     reading climbing. */
  P.climbShown = function (state) {
    return P.climbing(state) && !(FB.mobile && FB.mobile.leaderRole && FB.mobile.leaderRole(state)) &&
      !FB.station.personalRank(state);
  };

  function check(id, met, text) { return { id:id, met:!!met, text:text }; }
  function ready(status) {
    return check('ready', status.ready, status.ready ? FB.T('Nothing else is missing') : status.reason);
  }
  function afford(state, cost) {
    var p = state.player;
    return check('cost', p.gold >= cost.gold && p.prestige >= cost.prestige && p.piety >= cost.piety,
      FB.T('Enough to pay the cost'));
  }
  function shown(id, kind, name, checks, cost) {
    return { id:id, kind:kind, name:name, checks:checks, cost:cost || null, closed:false,
      met:checks.every(function (row) { return row.met; }) };
  }

  /* One way out of bondage with what it asks. Old custom and flight come as
     events, so nobody can ask for them, except to leave an estate. */
  function freedomRoute(state, row, estate) {
    var checks = [], status;
    if (row.kind === 'outright') {
      status = FB.freedomPurchaseStatus(state);
      checks.push(check('price', status.gold >= status.quote.price, FB.T('{money:gold} to pay (now {money:current})', {
        gold:status.quote.price, current:state.player.gold })));
    } else if (row.kind === 'petition') {
      status = FB.freedomPetitionStatus(state);
      checks.push(check('patron', status.ready || status.invitation || status.standing >= status.threshold,
        FB.T('{needed} Standing with your lord (now {current})', {
          needed:status.threshold, current:Math.round(status.standing) })));
    } else if (row.agreed) status = FB.riseFreedom.status(state, row.route);
    else if (estate || row.kind === 'released_career') status = FB.colonateReleaseStatus(state, row.route);
    if (!status) checks.push({ id:'chance', met:false, chance:true, text:row.kind === 'escape'
      ? FB.T('A chance may come when your lord thinks badly of you.')
      : FB.T('A chance may come when your lord takes common land.') });
    else if (checks.every(function (item) { return item.met; })) checks.push(ready(status));
    return shown(row.route, 'freedom', row.name, checks);
  }

  /* The path's own ways to freedom, or the ordinary ones. An estate may also
     release its household for another calling. */
  function freedomRoutes(state, brief) {
    var F = FB.riseFreedom, estate = !!FB.colonateTenure(state), listed = F.listed(state);
    return FBDATA.freedomRoutes.filter(function (row) {
      return F.offered(state, row.route) && (listed || row.kind === 'outright' || row.kind === 'petition' ||
        (estate ? !!FB.colonateReleaseRoute(row.route) : row.kind !== 'released_career'));
    }).map(function (row) {
      var route = { route:row.route, kind:row.kind, agreed:!!row.terms, name:F.name(state, row.route) };
      return brief ? shown(route.route, 'freedom', route.name, []) : freedomRoute(state, route, estate);
    });
  }

  function heirHolds(met, names, text) {
    return check('generation', met, names ? FB.T('An heir of a later generation holding this rank') : text);
  }

  /* The conditions of FB.manorRequirements in the words of the path. */
  P.landChecks = function (state) {
    var names = P.names(state);
    return FB.manorRequirements(state).map(function (row) {
      return row.id === 'generation' ? heirHolds(row.met, names, row.text) : row;
    });
  };

  function landRoutes(state, names, next) {
    return [shown('manor', 'manor', names ? FB.T('Hold plots of land together') : FB.T('Declare a {term:manor}'),
      P.landChecks(state), FB.rankElevationCost(state, state.player.tier, next))];
  }

  /* A settlement may be asked for, founded, or won in battle by the first
     head of a house that has just risen. */
  function settlementRoutes(state, names, next) {
    var heirs = FB.gentryEstablished(state), project = FB.activeSettlementFounding(state);
    var charter = FB.settlementFoundingEligibility(state, state.player.provinceId);
    var held = heirHolds(heirs, names, FB.T('Gentry standing inherited by an heir of a later generation'));
    var out = [
      shown('barony', 'barony', names ? FB.T('Ask your lord for a settlement') : FB.T('Petition for a barony'),
        [held].concat(FB.baronyRequirements(state)), FB.rankElevationCost(state, state.player.tier, next)),
      shown('founding', 'founding', FB.T('Found a settlement'), project
        ? [check('ready', true, FB.T('Your charter is paid and the settlement is being built'))]
        : heirs ? [held, ready(charter)] : [held], project ? null : charter)
    ];
    if (!heirs) out.push(shown('command', 'command', FB.T('Win a battle for your ruler'),
      [ready(FB.militaryCommandStatus(state))]));
    return out;
  }

  function countyRoutes(state, names, next) {
    var p = state.player, B = FBDATA.balance, offer = FB.countyGrantCandidates(state)[0];
    var standing = offer ? FB.standingOf(state, FB.political.realmReference(offer.grantorId)) : 0;
    var cost = FB.rankElevationCost(state, p.tier, next);
    var out = [shown('county', 'county', FB.T('Ask a higher ruler for a county'), [
      check('grantor', offer, FB.T('A higher ruler with a county to give')),
      check('standing', offer && standing >= B.countyOpinion, FB.T('{needed} Standing with that ruler (now {current})', {
        needed:B.countyOpinion, current:Math.round(standing) })),
      check('prestige', p.prestige >= B.countyPrestige, FB.T('At least {needed} prestige (now {current})', {
        needed:B.countyPrestige, current:Math.floor(p.prestige) })),
      afford(state, cost)
    ], cost)];
    if (FB.landedBaron(state)) out.push(shown('challenge', 'county', FB.T('Challenge a count'), [
      check('settlement', true, FB.T('A settlement of your own in the county'))]));
    return out;
  }

  var ORDINARY = { manor:landRoutes, barony:settlementRoutes, county:countyRoutes };
  function ordinaryRoutes(state, kind, names, next, brief) {
    return kind === RULES[0] ? freedomRoutes(state, brief) : own(ORDINARY, kind) ? ORDINARY[kind](state, names, next) : [];
  }
  function recognitionRoutes(state, rows) {
    return rows.map(function (row, i) {
      return shown(row.id, row.kind, FB.T('Route {number}', { number:i + 1 }),
        row.open && row.cost ? row.checks.concat(afford(state, row.cost)) : row.checks, row.cost);
    });
  }

  /* The next rank, every route to it with each condition, and the reason when
     there is none. Routes of the path that the ruler closes come last, each
     with the first thing that closes it. brief leaves out the answers of
     today's lord, for a household that has not changed or moved yet. */
  P.climb = function (state, brief) {
    var p = state.player, names = P.names(state), all = P.routes(state), step = P.step(state);
    var next = FB.station.next(p, state), rule = step ? null : FB.station.promotion(p, state);
    var mine = all ? recognitionRoutes(state, FB.riseRouteRows(state, all.routes)) : [];
    var out = { names:names, next:next, title:next === null ? '' : FB.titleWordFor(state, next),
      reward:step ? step.reward : null, pathClosed:!!all && !step, routes:[], note:'' };
    if (next === null) out.note = P.landless(state)
      ? FB.T('This government gives no county to a lord without land. A change of ruler may open the way.')
      : FB.T('Your government offers your household no higher rank. A change of ruler or government may open the way.');
    else if (step) {
      out.routes = mine.filter(function (row, i) { return all.routes[i].open && row.kind === 'standing'; });
      // The ordinary ways to freedom stay open beside any path.
      (p.tier || step.kinds.indexOf(RULES[0]) >= 0 ? step.kinds : step.kinds.concat(RULES[0])).forEach(function (kind) {
        out.routes = out.routes.concat(ordinaryRoutes(state, kind, names, next, brief));
      });
    } else if (rule) out.routes = rule.route === 'standing' ? recognitionRoutes(state, FB.ladderRouteRows(state, rule))
      : ordinaryRoutes(state, rule.route, names, next, brief);
    var quote = brief || next === null ? null : FB.standingElevationStatus(state);
    // Childhood, a journey or a ruler with nothing to give can still stop a route that is met.
    if (quote && !quote.ready && out.routes.some(function (row) { return row.kind === 'standing' && row.met; }))
      out.note = quote.reason;
    mine.forEach(function (row, i) {
      if (all.routes[i].open) return;
      row.closed = true;
      row.checks = row.checks.filter(function (item) { return !item.met; }).slice(0, 1);
      out.routes.push(row);
    });
    return out;
  };

  /* The campaign as it would read after the head changes culture or religion,
     or the household moves to change.home, where holder and owner may then
     rule. tier is the rank a move leaves the head. A shallow copy, so the
     campaign itself stays as it is. */
  function changed(state, change) {
    var out = Object.assign({}, state), p = out.player = Object.assign({}, state.player);
    out.chars = Object.assign({}, state.chars);
    var me = out.chars[p.charId] = Object.assign({}, state.chars[p.charId]);
    if (change.culture) me.culture = change.culture;
    if (change.religion) me.religion = change.religion;
    if (change.tier !== undefined) {
      p.tier = change.tier;
      delete p.riseReward;
      out.realms = Object.assign({}, state.realms);
      delete out.realms.player;
    }
    if (change.home) {
      Object.assign(p, { provinceId:change.home, liege:null, travel:null });
      out.roles = {};
      ['holder', 'owner'].forEach(function (key) {
        if (!change[key]) return;
        out[key] = Object.assign({}, state[key]);
        out[key][change.home] = change[key];
      });
    }
    return out;
  }

  /* What decides the next step, without the household's progress toward it. */
  function stepKey(state) {
    var p = state.player, step = P.step(state), rule = step ? null : FB.station.promotion(p, state);
    return JSON.stringify([P.idFor(state, head(state)), FB.station.next(p, state),
      step ? [step.reward, step.routes.map(function (row) { return [row.id, row.open]; })]
        : rule && [rule.route, rule.cost, rule.paths],
      FB.station.isSerf(p, state) && FBDATA.freedomRoutes.map(function (row) {
        return FB.riseFreedom.offered(state, row.route);
      })]);
  }

  /* What a conversion or a move would do to the next step, as lines for its
     review. Empty where the step stays the same. */
  P.changeLines = function (state, change) {
    if (change.tier === undefined && !P.climbing(state)) return [];
    var then = changed(state, change);
    if (stepKey(state) === stepKey(then)) return [];
    var next = FB.station.next(state.player, state), now = next === null ? '' : FB.titleWordFor(state, next);
    var after = P.climb(then, true), freedom = [], lines = [];
    if (after.next === null) lines.push(FB.T('You would have no next rank. {reason}', { reason:after.note }));
    else if (!now) lines.push(FB.T('Your next rank would be {rank}.', { rank:after.title }));
    else lines.push(now === after.title
      ? FB.T('Your next rank would still be {rank}, but the ways to reach it change.', { rank:now })
      : FB.T('Your next rank would be {rank} instead of {now}.', { rank:after.title, now:now }));
    after.routes.forEach(function (row) {
      var needs = row.checks.map(function (item) { return item.text; }).join(' · ');
      if (row.closed) lines.push(FB.T('{route} would be closed. It needs: {requirement}', {
        route:row.name, requirement:needs }));
      else if (row.kind === 'freedom') freedom.push(row.name);
      else lines.push(FB.T('{route}: {requirements}', { route:row.name, requirements:needs }) +
        (row.cost ? ' · ' + FB.rankElevationCostText(row.cost) : ''));
    });
    if (freedom.length) lines.push(FB.T('Ways to freedom: {routes}.', { routes:freedom.join(FB.T('; ')) }));
    if (change.tier === undefined) lines.push(FB.T('You keep your present rank.'));
    return lines;
  };

  /* ---------- definition checks ---------- */

  function idList(table) {
    var items = { type:'string', pattern:'^[a-z][a-z0-9_]*$' };
    if (table) items.ref = { table:table };
    return { type:'array', minItems:1, maxItems:128, unique:true, items:items, optional:'absent' };
  }
  function amount(optional) {
    var spec = { type:'number', min:0, max:1000000 };
    if (optional) spec.optional = 'absent';
    return spec;
  }
  function whole(max) { return { type:'integer', min:1, max:max, optional:'absent' }; }
  var YES = { type:'boolean', value:true, optional:'absent' };

  /* The standing requirements of a ladder (js/progression.js) and the ones
     only a path route may ask for. */
  function requirementSpec(rank, known) {
    var fields = {
      wealth:amount(true), prestige:amount(true), years:amount(true), standing:amount(true), counties:whole(1000),
      office:YES, sovereign:YES,
      roles:{ type:'array', minItems:1, unique:true, items:{ enum:FB.station.workRoles }, optional:'absent' },
      source:{ type:'string', ref:{ table:'legitimacySources' }, optional:'absent' },
      plots:whole(99), battles:whole(99), learning:whole(99), martial:whole(99),
      sex:{ enum:['m', 'f'], optional:'absent' },
      patron:{ type:'object', fields:{
        role:{ type:'string', test:function (role) { return own(FB.risePatrons, role); } }, standing:amount()
      }, optional:'absent' },
      religiousRank:{ type:'object', minProperties:1, maxProperties:32, test:function (wanted, c) {
        var paths = (c.data || FBDATA).religiousPaths;
        return Object.keys(wanted).every(function (id) {
          return typeof wanted[id] === 'string' && (!known || own(paths, id) &&
            paths[id].ranks.some(function (row) { return row.id === wanted[id]; }));
        });
      }, optional:'absent' },
      enterprises:{ type:'object', fields:{ count:{ type:'integer', min:1, max:99 },
        types:idList(known && 'enterprises') }, optional:'absent' }
    };
    if (rank > 0) fields.laterGeneration = YES;
    // A bound household keeps no followers.
    if (rank > 0) fields.followers = FB.riseFollowers.requirementSpec();
    // A bound household cannot buy or breed animals.
    if (rank > 0) fields.herds = FB.riseHerds.requirementSpec();
    return { type:'object', minProperties:1, fields:fields, optional:'absent' };
  }

  /* A route either keeps the ordinary rule of its rank, with its own numbers
     and screens, or states its requirements and cost. */
  function stepSpec(rank, known) {
    var fields = { routes:{ type:'object', minProperties:1, maxProperties:16,
      keys:{ type:'string', pattern:'^[a-z][a-z0-9_]{0,79}$' },
      values:{ type:'object', fields:{
        rule:{ type:'string', value:RULES[rank], optional:'absent' },
        ruler:{ type:'object', minProperties:1, fields:{ faiths:idList(known && 'religions'),
          governments:idList(known && 'governmentForms') }, optional:'absent' },
        requires:requirementSpec(rank, known),
        cost:{ type:'object', fields:{ gold:amount(), prestige:amount(), piety:amount() }, optional:'absent' }
      }, test:function (route) {
        return own(route, 'rule') !== own(route, 'requires') && own(route, 'requires') === own(route, 'cost');
      } } } };
    if (rank === 2) fields.rewards = { type:'array', test:function (list) { return P.rewardsValid(list); },
      optional:'absent' };
    return { type:'object', fields:fields, test:function (step) {
      return rank !== 2 || own(step, 'rewards') === Object.keys(step.routes).some(function (id) {
        return !own(step.routes[id], 'rule');
      });
    }, optional:'absent' };
  }

  /* Dropping one rank from commoner would bind a free heir. */
  function heirSpec(rank) {
    return { enum:Object.keys(HEIRS).filter(function (id) {
      return rank > COMMONER || id !== 'followers';
    }), optional:'absent' };
  }

  /* Who raiders may sell into a path, and which rulers buy. rank is the lowest
     rank of the buying realm. Raid family ids are checked only on rows a mod
     authors: a mod that replaces the raid families leaves a shipped rule naming
     a removed one inert. */
  function captiveSpec(known) {
    var age = { type:'integer', min:16, max:80 }, faiths = idList(known && 'religions');
    var profile = { type:'string' };
    if (known) profile.test = function (id, c) {
      return own(((c.data || FBDATA).raidingTraditions || {}).profiles, id);
    };
    delete faiths.optional;
    return { type:'object', optional:'absent', fields:{
      profiles:{ type:'array', minItems:1, maxItems:32, unique:true, items:profile },
      sex:{ enum:['m', 'f'], optional:'absent' }, ageMin:age, ageMax:age,
      ruler:{ type:'object', fields:{ faiths:faiths, rank:{ type:'integer', min:1, max:5 } } }
    }, test:function (rule) { return rule.ageMin <= rule.ageMax; } };
  }
  /* An event that only the engine starts. */
  function queuedEvent(id, c) {
    return ((c.data || FBDATA).events || []).some(function (ev) {
      return ev.id === id && !!ev.trigger && ev.trigger.never === true;
    });
  }

  function catalogueSpec(known) {
    var id = { type:'string', pattern:'^[a-z][a-z0-9_]{0,79}$' };
    var year = { type:'integer', min:1, max:9999, optional:'absent' };
    var names = { type:'array', minItems:P.rankCount, maxItems:P.rankCount,
      items:{ type:'string', nonblank:true, maxLength:80 } };
    return { type:'object', maxProperties:256, keys:id, values:{ type:'object', fields:{
      priority:{ type:'integer', min:0, max:10000 },
      selector:{ type:'object', minProperties:1, fields:{
        cultures:idList(known && 'cultures'), traditions:idList('cultureTraditions'),
        faiths:idList(known && 'religions'), yearMin:year, yearMax:year,
        eraLandsLords:{ type:'boolean', optional:'absent' },
        career:{ type:'string', ref:{ table:'careers' }, optional:'absent' },
        flag:{ type:'string', pattern:id.pattern, optional:'absent' }
      }, test:function (rule) {
        return rule.yearMin === undefined || rule.yearMax === undefined || rule.yearMin <= rule.yearMax;
      } },
      rank:{ type:'object', fields:{ m:names, f:names } },
      steps:{ type:'object', minProperties:1, fields:{
        0:stepSpec(0, known), 1:stepSpec(1, known), 2:stepSpec(2, known)
      }, optional:'absent' },
      inheritance:{ type:'object', minProperties:1, fields:{ 1:heirSpec(1), 2:heirSpec(2), 3:heirSpec(3) },
        optional:'absent' },
      childrenFree:YES,
      settlementsFrom:idList(known && 'governmentForms'),
      followers:FB.riseFollowers.pathSpec(),
      herds:FB.riseHerds.pathSpec(),
      freedom:FB.riseFreedom.pathSpec(),
      boundCareer:{ type:'string', ref:{ table:'careers' }, optional:'absent' },
      marriageFrom:{ type:'integer', min:1, max:LORD, optional:'absent' },
      lordDeath:{ type:'string', pattern:id.pattern, test:queuedEvent, optional:'absent' },
      captives:captiveSpec(known)
    }, test:function (path) {
      // Only a flag can bring one bound person onto a path of their own.
      return FB.riseFollowers.routesFit(path) && FB.riseHerds.routesFit(path) &&
        (!path.boundCareer || !!path.selector.flag) && (!path.captives || !!path.boundCareer);
    } } };
  }

  /* Data faults of the whole table. A bundled path may name a culture, faith
     or government that a dated source has not published yet, so only the
     authored rows (a mod's own, or every row once all dates are published)
     must name known ones. */
  P.catalogFaults = function (data, authored) {
    var faults = FB.schema.faults(data.risePaths || {}, catalogueSpec(false), 'risePaths', { data:data });
    return faults.length || !authored ? faults
      : FB.schema.faults(authored, catalogueSpec(true), 'risePaths', { data:data });
  };
})();
