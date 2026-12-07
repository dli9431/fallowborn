/* Fallowborn — durable political blocs for the player's relevant court.
   Only allegiance and live motion commitments are saved. Court membership,
   influence, interests, postures, probabilities, tallies, and localized
   explanations are deterministic projections. */
window.FB = window.FB || {};

(function () {
  'use strict';

  var MAGNATE_PREFIX = 'magnate:';
  var INDEPENDENT_PREFIX = 'independent:';

  /* The same weighted ballot accepts court blocs, election benches and local
     institutions. Explicit commitments consume no RNG; undecided rows retain
     the caller's order and exactly one seeded draw each. */
  FB.politicalBallot = function (rows) {
    var outcomes = {}, support = 0, total = 0;
    rows.forEach(function (row) {
      var weight = row.weight === undefined ? row.influence : row.weight;
      var posture = row.posture;
      var committed = posture && posture !== 'undecided';
      var backed = committed ? posture === 'support' :
        FB.rng() < (row.supportChance === undefined ? row.naturalSupportChance : row.supportChance);
      outcomes[row.id] = committed ? posture : backed ? 'support' : 'oppose';
      total += weight;
      if (backed) support += weight;
    });
    return { outcomes:outcomes, supportWeight:support, totalWeight:total,
      majority:Math.floor(total / 2) + 1, passed:support > total / 2 };
  };

  /* The Estates policy catalog (data/policies.js). The two original motions
     remain the fallback when the catalog data is absent (stripped by a mod),
     so a pending redress/scutage campaign in an old save still resolves. */
  var FALLBACK_POLICIES = { redress:1, scutage:1 };

  function policyCatalog() {
    var defs = FBDATA.policies;
    return defs && typeof defs === 'object' && !Array.isArray(defs) &&
      Object.keys(defs).length ? defs : FALLBACK_POLICIES;
  }

  function policyDef(id) {
    var defs = policyCatalog();
    var def = defs[id];
    return def && typeof def === 'object' ? def :
      (defs === FALLBACK_POLICIES && def
        ? { id:id, redressEvidence:id === 'redress' } : null);
  }
  FB.policyDef = policyDef;

  function policyIds() {
    return Object.keys(policyCatalog()).sort(compareId);
  }

  /* Ordered catalog entries ({ id, def }) for UI pickers. */
  FB.policyList = function (state) {
    var defs = policyCatalog();
    var out = [];
    for (var id in defs) {
      if (!own(defs, id)) continue;
      var def = defs[id];
      if (!def || typeof def !== 'object') continue;
      if (state && !FB.systemContentEnabled(state, def)) continue;
      out.push({ id:id, def:def });
    }
    out.sort(function (a, b) {
      var ao = isFinite(Number(a.def.order)) ? Number(a.def.order) : 99;
      var bo = isFinite(Number(b.def.order)) ? Number(b.def.order) : 99;
      return ao - bo || compareId(a.id, b.id);
    });
    return out;
  };

  function own(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj || {}, key);
  }

  function compareId(a, b) {
    a = String(a);
    b = String(b);
    return a < b ? -1 : (a > b ? 1 : 0);
  }

  function blocDef(id) {
    var defs = FBDATA.politicalBlocs || {};
    return defs[id] || null;
  }

  function threshold(id, fallback) {
    var def = blocDef(id);
    var value = Number(def && def.affiliationThreshold);
    return isFinite(value) ? value : fallback;
  }

  function realmTerritory(state, rid) {
    if (rid === 'player') {
      if (state.realms.player && state.realms.player.alive) {
        return FB.realmTerritory(state, 'player').slice();
      }
      return [];
    }
    return FB.realmTerritory(state, rid).slice();
  }

  function directlyHeld(state, rid) {
    if (rid === 'player') {
      return state.realms.player && state.realms.player.alive
        ? (state.player.provs || []).slice() : [];
    }
    return FB.realmHeldCounties(state, rid).slice();
  }

  function councilSeatId(state, polityId, houseId) {
    if (polityId !== 'player' || houseId === 'player' ||
        !state.council || !state.council.seats) return null;
    var seats = FB.councilSeats ? FB.councilSeats(state) : [];
    for (var i = 0; i < seats.length; i++) {
      if (state.council.seats[seats[i].id] === houseId) return seats[i].id;
    }
    return null;
  }

  function houseStanding(state, polityId, houseId, rulerHouseId) {
    if (houseId === rulerHouseId) return 100;
    if (houseId === 'player') {
      return polityId === state.player.liege
        ? FB.standingOf(state, { kind:'realm', id:polityId }) : 0;
    }
    if (polityId === 'player') {
      return FB.standingOf(state, { kind:'realm', id:houseId });
    }
    var realm = state.realms[houseId];
    return realm && isFinite(Number(realm.favor)) ? Number(realm.favor) : 0;
  }

  function houseTrait(state, houseId) {
    if (houseId === 'player') {
      var me = state.chars[state.player.charId];
      return me && me.traits && me.traits.length ? me.traits[0] : null;
    }
    var realm = state.realms[houseId];
    var rulerCharacter = FB.realmRulerCharacterSnapshot
      ? FB.realmRulerCharacterSnapshot(state, houseId) : null;
    if (rulerCharacter && rulerCharacter.traits &&
        rulerCharacter.traits.length) return rulerCharacter.traits[0];
    return realm && realm.ruler ? realm.ruler.trait || null : null;
  }

  function houseMartial(state, houseId) {
    if (houseId === 'player') {
      var player = state.chars[state.player.charId];
      return FB.skillSnapshot
        ? FB.skillSnapshot(state, player, 'mar')
        : FB.skillOf(player, 'mar');
    }
    var realm = state.realms[houseId];
    var rulerCharacter = FB.realmRulerCharacterSnapshot
      ? FB.realmRulerCharacterSnapshot(state, houseId) : null;
    if (rulerCharacter) {
      return FB.skillSnapshot
        ? FB.skillSnapshot(state, rulerCharacter, 'mar')
        : FB.skillOf(rulerCharacter, 'mar');
    }
    return realm && realm.ruler && isFinite(Number(realm.ruler.mar))
      ? Number(realm.ruler.mar) : 0;
  }

  function countyDevelopment(state, provinceId) {
    var value = state.dev && Number(state.dev[provinceId]);
    if (isFinite(value) && value > 0) return value;
    var province = FB.world && FB.world.byId && FB.world.byId[provinceId];
    value = Number(province && province.dev0);
    return isFinite(value) && value > 0 ? value : 1;
  }

  function houseRulerAge(state, player, realm, rulerCharacter) {
    var born = rulerCharacter && rulerCharacter.born;
    if (born !== undefined && born !== null && born !== '' &&
        isFinite(Number(born))) {
      return Math.max(0, state.date.year - Number(born));
    }
    if (player) {
      var current = state.chars[state.player.charId];
      var playerBorn = current && current.born;
      if (playerBorn !== undefined && playerBorn !== null && playerBorn !== '' &&
          isFinite(Number(playerBorn))) {
        return Math.max(0, state.date.year - Number(playerBorn));
      }
    }
    var rulerBorn = realm && realm.ruler && realm.ruler.born;
    if (rulerBorn !== undefined && rulerBorn !== null && rulerBorn !== '' &&
        isFinite(Number(rulerBorn))) {
      return Math.max(0, state.date.year - Number(rulerBorn));
    }
    var fallback = realm && realm.ruler && realm.ruler.age;
    return fallback !== undefined && fallback !== null && fallback !== '' &&
      isFinite(Number(fallback)) ? Math.max(0, Number(fallback)) : 40;
  }

  function houseEconomicPower(state, held, territory) {
    var heldSet = {};
    var total = 0;
    var i;
    for (i = 0; i < held.length; i++) {
      heldSet[held[i]] = 1;
      total += countyDevelopment(state, held[i]);
    }
    for (i = 0; i < territory.length; i++) {
      if (!heldSet[territory[i]]) {
        total += countyDevelopment(state, territory[i]) / 2;
      }
    }
    return Math.round(total * 10) / 10;
  }

  function makeHouse(state, polityId, rulerHouseId, houseId) {
    var player = houseId === 'player';
    var realm = player ? state.realms.player : state.realms[houseId];
    var me = state.chars[state.player.charId];
    var capital = realm && FB.world.byId[realm.capital];
    var held = directlyHeld(state, houseId);
    var territory = realmTerritory(state, houseId);
    var rulerCharacter = !player && FB.realmRulerCharacterSnapshot
      ? FB.realmRulerCharacterSnapshot(state, houseId) : null;
    var rank = player
      ? Math.max(0, FB.station.realmRank(state.player, state))
      : Math.max(0, Number(realm && realm.rank) || 0);
    var seatId = councilSeatId(state, polityId, houseId);
    var influence = 1 + rank * 2 + held.length +
      Math.floor(Math.max(0, territory.length - held.length) / 2) +
      (seatId ? 1 : 0);
    var culture = player ? (me && me.culture) :
      (rulerCharacter && rulerCharacter.culture) ||
      (realm && realm.ruler && realm.ruler.culture) ||
      (capital && capital.culture) || null;
    var religion = player ? (me && me.religion) :
      (rulerCharacter && rulerCharacter.religion) ||
      (FB.realmReligionId ? FB.realmReligionId(state, houseId) :
        (realm && realm.religion)) || null;
    return {
      id:houseId,
      realmId:player && !(realm && realm.alive) ? null : houseId,
      isPlayer:player,
      isRuler:houseId === rulerHouseId,
      name:player
        ? ((me && me.dyn) || (realm && realm.name) ||
          (me && me.name) || houseId)
        : realm.name,
      rulerName:player
        ? (me ? FB.fullName(me) : '')
        : (rulerCharacter
          ? FB.fullName(rulerCharacter)
          : (realm.ruler ? realm.ruler.name : realm.name)),
      rulerCharacterId:player
        ? (me && me.id) : (rulerCharacter && rulerCharacter.id),
      rank:rank,
      culture:culture,
      religion:religion,
      traitId:houseTrait(state, houseId),
      martial:houseMartial(state, houseId),
      rulerAge:houseRulerAge(state, player, realm,
        player ? me : rulerCharacter),
      economicPower:houseEconomicPower(state, held, territory),
      standing:houseStanding(state, polityId, houseId, rulerHouseId),
      councilSeatId:seatId,
      directlyHeldCountyIds:held.sort(compareId),
      territoryCountyIds:territory.sort(compareId),
      influence:Math.max(1, influence)
    };
  }

  /* The court is deliberately direct: ruler, direct vassal houses, and the
     player's house when sworn there. Empty placeholders, remote sovereign
     trees, and generated realms without a ruler or territory never enter. */
  FB.politicalCourt = function (state) {
    if (!state || !state.player || !state.realms ||
        state.player.dead || !FB.station.isLanded(state.player, state) ||
        (FB.game && FB.game.observe)) return null;
    var polityId = state.player.liege || (
      state.realms.player && state.realms.player.alive ? 'player' : null);
    var polity = polityId && state.realms[polityId];
    if (!polityId || !polity || !polity.alive ||
        (polityId !== 'player' && !polity.ruler)) return null;
    var rulerHouseId = polityId;
    var ids = [rulerHouseId];
    var directVassals = FB.realmDirectVassals
      ? FB.realmDirectVassals(state, polityId) : Object.keys(state.realms);
    for (var directIndex = 0; directIndex < directVassals.length;
        directIndex++) {
      var rid = directVassals[directIndex];
      if (rid === 'player') continue;
      var realm = state.realms[rid];
      if (!realm || !realm.alive || !realm.ruler ||
          realm.liege !== polityId || !realmTerritory(state, rid).length) {
        continue;
      }
      ids.push(rid);
    }
    if (state.player.liege === polityId && ids.indexOf('player') < 0) {
      ids.push('player');
    }
    ids = ids.filter(function (id, index) {
      return ids.indexOf(id) === index;
    });
    ids.sort(function (a, b) {
      if (a === rulerHouseId) return -1;
      if (b === rulerHouseId) return 1;
      if (a === 'player') return 1;
      if (b === 'player') return -1;
      return compareId(a, b);
    });
    var houses = [];
    for (var i = 0; i < ids.length; i++) {
      houses.push(makeHouse(state, polityId, rulerHouseId, ids[i]));
    }
    return {
      polityId:polityId,
      rulerHouseId:rulerHouseId,
      playerHouseId:'player',
      houses:houses
    };
  };

  function courtHouseMap(court) {
    var out = {};
    for (var i = 0; i < court.houses.length; i++) {
      out[court.houses[i].id] = court.houses[i];
    }
    return out;
  }

  function reason(id, value, extra) {
    var out = { id:id, value:value };
    extra = extra || {};
    for (var key in extra) if (own(extra, key)) out[key] = extra[key];
    return out;
  }

  function crownInterest(state, court, house, rulerHouse) {
    var reasons = [];
    if (house.isRuler) {
      reasons.push(reason('ruler_house', 100));
      return { score:100, reasons:reasons };
    }
    var score = 0;
    var standing = house.standing;
    var standingScore = standing >= 40 ? 45 :
      (standing >= 20 ? 30 : (standing >= 0 ? 15 :
        (standing >= -20 ? 5 : -20)));
    score += standingScore;
    reasons.push(reason('standing', standingScore, {
      standing:standing
    }));
    if (house.councilSeatId) {
      score += 35;
      reasons.push(reason('council_office', 35, {
        councilSeatId:house.councilSeatId
      }));
    }
    var ruler = rulerHouse !== undefined ? rulerHouse :
      courtHouseMap(court)[court.rulerHouseId];
    if (ruler && ruler.religion &&
        FB.faithInFold(state, house.religion, ruler.religion)) {
      score += 12;
      reasons.push(reason('shared_faith', 12));
    }
    var temperament = { trait:house.traitId };
    var traitScore = FB.traitMechanic(temperament, 'courtLoyalty', true);
    if (ruler && FB.faithInFold(state, ruler.religion, house.religion)) {
      traitScore += FB.traitMechanic(temperament, 'courtSharedFaithLoyalty', true);
    }
    if (traitScore) {
      score += traitScore;
      reasons.push(reason('temperament', traitScore, {
        traitId:house.traitId
      }));
    }
    return { score:score, reasons:reasons };
  }

  function playerCommerce(state) {
    var me = state.chars[state.player.charId];
    var career = me && me.career;
    var guildRanks = {
      member:25, master:35, officer:40, guildmaster:45
    };
    var reasons = [];
    var guildRank = career && career.guildRank;
    if ((!guildRank || guildRank === 'none') &&
        state.player.flags && state.player.flags.guild_member) {
      guildRank = 'member';
    }
    var score = guildRanks[guildRank] || 0;
    if (score) {
      reasons.push(reason('guild_membership', score, {
        guildRank:guildRank
      }));
    }
    var monopolies = state.player.guildMonopolies;
    var monopolyCount = 0;
    if (monopolies && monopolies.incoming) monopolyCount++;
    if (monopolies && monopolies.outgoing) monopolyCount++;
    if (monopolyCount) {
      var monopolyScore = monopolyCount * 30;
      score += monopolyScore;
      reasons.push(reason('monopolies', monopolyScore, {
        count:monopolyCount
      }));
    }
    var enterprises = Array.isArray(state.player.enterprises)
      ? state.player.enterprises.length : 0;
    if (enterprises) {
      var enterpriseScore = Math.min(30, enterprises * 10);
      score += enterpriseScore;
      reasons.push(reason('enterprises', enterpriseScore, {
        count:enterprises
      }));
    }
    var investments = state.economy && Array.isArray(state.economy.investments)
      ? state.economy.investments : [];
    var activeTrade = 0;
    for (var i = 0; i < investments.length; i++) {
      if (investments[i] && investments[i].status === 'active' &&
          (!investments[i].kind ||
           investments[i].kind === 'trade_partnership' ||
           investments[i].kind === 'trade_venture')) activeTrade++;
    }
    if (activeTrade) {
      var tradeScore = Math.min(25, activeTrade * 10);
      score += tradeScore;
      reasons.push(reason('trade_contracts', tradeScore, {
        count:activeTrade
      }));
    }
    return { score:score, reasons:reasons };
  }

  function commercialCountyInterest(state, house) {
    if (!FB.countyModifierSnapshot) return { score:0, reasons:[] };
    var count = 0;
    var ids = ['market_charter', 'contested_tolls', 'roads_patrolled'];
    for (var i = 0; i < house.territoryCountyIds.length; i++) {
      var records = FB.countyModifierSnapshot(
        state, house.territoryCountyIds[i]);
      for (var j = 0; j < records.length; j++) {
        if (ids.indexOf(records[j].id) >= 0) {
          count++;
          break;
        }
      }
    }
    var score = Math.min(40, count * 12);
    return {
      score:score,
      reasons:score ? [reason('commercial_counties', score, {
        count:count
      })] : []
    };
  }

  function mercantileInterest(state, house) {
    var out = house.isPlayer
      ? playerCommerce(state) : { score:0, reasons:[] };
    var counties = commercialCountyInterest(state, house);
    out.score += counties.score;
    out.reasons = out.reasons.concat(counties.reasons);
    return out;
  }

  function housesAdjacent(a, b) {
    var bSet = {};
    var i;
    for (i = 0; i < b.territoryCountyIds.length; i++) {
      bSet[b.territoryCountyIds[i]] = 1;
    }
    for (i = 0; i < a.territoryCountyIds.length; i++) {
      var adjacent = FB.world.adj[a.territoryCountyIds[i]] || {};
      for (var pid in adjacent) if (bSet[pid]) return true;
    }
    return false;
  }

  function storedBlocId(stored, houseId) {
    var entry = stored && stored[houseId];
    return typeof entry === 'string' ? entry :
      (entry && typeof entry.blocId === 'string' ? entry.blocId : null);
  }

  function chooseMagnateLeaders(court, crown, mercantile, stored) {
    var byId = courtHouseMap(court);
    var leaders = [];
    for (var houseId in stored || {}) {
      var blocId = storedBlocId(stored, houseId);
      if (!blocId || blocId.indexOf(MAGNATE_PREFIX) !== 0) continue;
      var leaderId = blocId.slice(MAGNATE_PREFIX.length);
      if (leaderId !== court.rulerHouseId && byId[leaderId] &&
          storedBlocId(stored, leaderId) === blocId &&
          leaders.indexOf(leaderId) < 0) leaders.push(leaderId);
    }
    leaders.sort(function (a, b) {
      return byId[b].influence - byId[a].influence ||
        compareId(a, b);
    });
    if (leaders.length > 2) leaders.length = 2;
    var candidates = court.houses.filter(function (house) {
      return !house.isRuler && leaders.indexOf(house.id) < 0 &&
        crown[house.id].score < threshold('crown', 35) &&
        mercantile[house.id].score < threshold('mercantile', 30);
    });
    candidates.sort(function (a, b) {
      return b.influence - a.influence || compareId(a.id, b.id);
    });
    while (leaders.length < 2 && candidates.length) {
      leaders.push(candidates.shift().id);
    }
    return leaders;
  }

  function magnateInterest(state, house, leader) {
    var reasons = [];
    if (house.id === leader.id) {
      reasons.push(reason('magnate_leader', 60, {
        leaderHouseId:leader.id
      }));
      return { score:60, reasons:reasons };
    }
    var score = 0;
    if (house.culture && leader.culture === house.culture) {
      score += 16;
      reasons.push(reason('shared_culture', 16, {
        leaderHouseId:leader.id
      }));
    }
    if (house.religion &&
        FB.faithInFold(state, leader.religion, house.religion)) {
      score += 14;
      reasons.push(reason('shared_faith', 14, {
        leaderHouseId:leader.id
      }));
    }
    if (housesAdjacent(house, leader)) {
      score += 18;
      reasons.push(reason('adjacent_lands', 18, {
        leaderHouseId:leader.id
      }));
    }
    var rankScore = leader.rank * 5;
    if (rankScore) {
      score += rankScore;
      reasons.push(reason('leader_rank', rankScore, {
        leaderHouseId:leader.id,
        rank:leader.rank
      }));
    }
    if (FB.rulerRegard) {
      var regard = FB.rulerRegard(state, house.id, leader.id);
      var regardScore = FB.clamp(Math.round(regard / 4), -25, 25);
      if (regardScore) {
        score += regardScore;
        reasons.push(reason('ruler_relationship', regardScore, {
          leaderHouseId:leader.id, regard:regard
        }));
      }
    }
    return { score:score, reasons:reasons };
  }

  function evaluateCourt(state, court, stored) {
    var crownEnabled = FB.systemEnabled(state, 'crown_bloc', { realm:court.polityId }) &&
      FB.systemContentEnabled(state, FBDATA.politicalBlocs.crown, { realm:court.polityId });
    var crown = {};
    var mercantile = {};
    var i;
    /* one house map for the whole evaluation: crownInterest used to rebuild
       it per house */
    var byId = courtHouseMap(court);
    var rulerHouse = byId[court.rulerHouseId];
    for (i = 0; i < court.houses.length; i++) {
      var house = court.houses[i];
      crown[house.id] = crownEnabled ? crownInterest(state, court, house, rulerHouse) : { score:0, reasons:[] };
      mercantile[house.id] = mercantileInterest(state, house);
    }
    var leaderIds = chooseMagnateLeaders(
      court, crown, mercantile, stored || {});
    var interests = {};
    for (i = 0; i < court.houses.length; i++) {
      var member = court.houses[i];
      var options = {
        crown:crown[member.id],
        mercantile:mercantile[member.id]
      };
      if (!crownEnabled) delete options.crown;
      for (var j = 0; j < leaderIds.length; j++) {
        options[MAGNATE_PREFIX + leaderIds[j]] =
          magnateInterest(state, member, byId[leaderIds[j]]);
      }
      options[INDEPENDENT_PREFIX + member.id] = {
        score:0,
        reasons:[reason('no_strong_allegiance', 0)]
      };
      interests[member.id] = options;
    }
    return {
      interests:interests,
      magnateLeaderIds:leaderIds
    };
  }

  function candidateAllowed(blocId, option) {
    if (!option) return false;
    if (blocId === 'crown') {
      return option.score >= threshold('crown', 35);
    }
    if (blocId === 'mercantile') {
      return option.score >= threshold('mercantile', 30);
    }
    if (blocId.indexOf(MAGNATE_PREFIX) === 0) {
      return option.score >= threshold('magnate', 30);
    }
    return blocId.indexOf(INDEPENDENT_PREFIX) === 0;
  }

  function bestAllegiance(house, evaluation) {
    var options = evaluation.interests[house.id];
    if (house.isRuler && options.crown) return 'crown';
    /* Crown office/favor and concrete commercial constituencies are direct
       commitments. Once their threshold is met they take precedence over a
       stronger ambient magnate affinity; the latter remains the scored
       fallback for houses without either institutional alignment. */
    if (candidateAllowed('crown', options.crown)) return 'crown';
    if (candidateAllowed('mercantile', options.mercantile)) {
      return 'mercantile';
    }
    var bestId = INDEPENDENT_PREFIX + house.id;
    var bestScore = 0;
    var ids = Object.keys(options).sort(compareId);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (!candidateAllowed(id, options[id])) continue;
      if (options[id].score > bestScore ||
          (options[id].score === bestScore && compareId(id, bestId) < 0)) {
        bestId = id;
        bestScore = options[id].score;
      }
    }
    return bestId;
  }

  function validAllegiance(house, blocId, evaluation) {
    if (!blocId || !evaluation.interests[house.id] ||
        !evaluation.interests[house.id][blocId]) return false;
    if (house.isRuler && evaluation.interests[house.id].crown) return blocId === 'crown';
    if (blocId === 'mercantile') {
      return evaluation.interests[house.id][blocId].score > 0;
    }
    if (blocId === 'crown') {
      return evaluation.interests[house.id][blocId].score > 0;
    }
    if (blocId.indexOf(MAGNATE_PREFIX) === 0) {
      return evaluation.interests[house.id][blocId].score > 0;
    }
    return blocId === INDEPENDENT_PREFIX + house.id;
  }

  function affiliationEntry(blocId, year) {
    return { blocId:blocId, reviewedYear:year };
  }

  function allegianceReviewYear(entry, fallback) {
    var value = entry && typeof entry === 'object' &&
      !Array.isArray(entry) ? Number(entry.reviewedYear) : NaN;
    return isFinite(value) ? value : fallback;
  }

  function initialAllegiances(court, evaluation, year) {
    var out = {};
    for (var i = 0; i < court.houses.length; i++) {
      var house = court.houses[i];
      out[house.id] = affiliationEntry(
        bestAllegiance(house, evaluation), year);
    }
    return out;
  }

  function reconcileAllegiances(state, politics, court, annualReview, evaluation) {
    var old = politics.allegiances || {};
    /* repairPolitics already evaluated the court with these same stored
       allegiances — take it over instead of scoring every house twice */
    evaluation = evaluation || evaluateCourt(state, court, old);
    var next = {};
    var pending = !!politics.pendingMotion;
    for (var i = 0; i < court.houses.length; i++) {
      var house = court.houses[i];
      var oldId = storedBlocId(old, house.id);
      var bestId = bestAllegiance(house, evaluation);
      var chosen = oldId;
      if (!validAllegiance(house, oldId, evaluation)) {
        chosen = bestId;
      } else if (annualReview && !pending && bestId !== oldId) {
        var currentScore = evaluation.interests[house.id][oldId].score;
        var bestScore = evaluation.interests[house.id][bestId].score;
        if (bestScore >= currentScore + 25) chosen = bestId;
      }
      next[house.id] = affiliationEntry(chosen,
        annualReview ? state.date.year :
          allegianceReviewYear(old[house.id],
            pending ? state.date.year - 1 : state.date.year));
    }
    politics.allegiances = next;
    return evaluation;
  }

  function pendingValid(state, court, pending) {
    return !!(pending && FB.systemContentEnabled(state, policyDef(pending.motionId)) &&
      pending.id && pending.polityId === court.polityId &&
      isFinite(Number(pending.startedTurn)) &&
      isFinite(Number(pending.expiresTurn)) &&
      (pending.result ||
       state.turn < Number(pending.expiresTurn)) &&
      state.player.liege === court.polityId &&
      FB.station.sitsInEstates(state.player, state));
  }

  function repairPendingRecord(pending) {
    if (!pending) return true;
    if (!pending.pledges || typeof pending.pledges !== 'object' ||
        Array.isArray(pending.pledges)) pending.pledges = {};
    for (var blocId in pending.pledges) {
      if (pending.pledges[blocId] !== 'support' &&
          pending.pledges[blocId] !== 'oppose') {
        delete pending.pledges[blocId];
      }
    }
    if (!pending.lobby || typeof pending.lobby !== 'object' ||
        Array.isArray(pending.lobby)) {
      pending.lobby = { used:false, blocId:null, success:null };
    } else {
      pending.lobby.used = !!pending.lobby.used;
      if (!pending.lobby.used) {
        pending.lobby.blocId = null;
        pending.lobby.success = null;
      } else {
        if (typeof pending.lobby.blocId !== 'string') return false;
        if (pending.lobby.success !== true &&
            pending.lobby.success !== false) pending.lobby.success = false;
      }
    }
    if (pending.result === undefined) pending.result = null;
    if (pending.result !== null) {
      if (!pending.result || typeof pending.result !== 'object' ||
          Array.isArray(pending.result) ||
          typeof pending.result.passed !== 'boolean' ||
          !pending.result.outcomes ||
          typeof pending.result.outcomes !== 'object' ||
          Array.isArray(pending.result.outcomes) ||
          !isFinite(Number(pending.result.talliedTurn))) return false;
      for (blocId in pending.result.outcomes) {
        if (pending.result.outcomes[blocId] !== 'support' &&
            pending.result.outcomes[blocId] !== 'oppose') return false;
      }
    }
    return true;
  }

  var repairedState = null;
  var repairedRealmRevision = -1;
  var repairedInputSignature = '';
  var repairedYear = -Infinity;
  var politicsInputRevision = 0;

  FB.invalidatePoliticsState = function () {
    politicsInputRevision++;
  };

  function politicsInputSignature(state) {
    var p = state.player;
    var me = state.chars && state.chars[p.charId];
    var career = me && me.career || {};
    var monopolies = p.guildMonopolies || {};
    var activeTrade = FB.financeInvestmentSchedule(state).activeTrade;
    /* Central relationship mutations advance a transient revision. This avoids
       serializing every peer relation and scanning every realm's favor here. */
    return [
      p.charId, p.tier, p.liege || '', p.provinceId || '',
      me && me.culture || '', me && me.religion || '',
      me && Array.isArray(me.traits) ? me.traits.join(',') : '',
      career.profession || p.profession || '', career.guildRank || '',
      p.flags && p.flags.guild_member ? 1 : 0,
      Array.isArray(p.enterprises) ? p.enterprises.length : 0,
      activeTrade,
      monopolies.incoming && (monopolies.incoming.contractId ||
        monopolies.incoming.id) || '',
      monopolies.outgoing && (monopolies.outgoing.contractId ||
        monopolies.outgoing.id) || '',
      Number(p.liegeOp) || 0,
      JSON.stringify(state.council || null),
      FB.systemEnabled(state, 'crown_bloc', { realm:p.liege || 'player' }) ? 1 : 0,
      politicsInputRevision,
      FB.modifierStateRevision ? FB.modifierStateRevision() : state.turn
    ].join('|');
  }

  function rememberRepair(state, politics) {
    repairedState = state;
    repairedRealmRevision = FB.realmStateRevision
      ? FB.realmStateRevision() : state.turn;
    repairedInputSignature = politicsInputSignature(state);
    repairedYear = state.date.year;
    return politics;
  }

  FB.repairPolitics = function (state, opts) {
    if (!state || !state.player) return null;
    opts = opts || {};
    var court = FB.politicalCourt(state);
    var politics = state.politics;
    if (!politics || typeof politics !== 'object' ||
        Array.isArray(politics)) {
      politics = state.politics = {
        polityId:null, allegiances:{}, pendingMotion:null
      };
    }
    if (!politics.allegiances ||
        typeof politics.allegiances !== 'object' ||
        Array.isArray(politics.allegiances)) politics.allegiances = {};
    delete politics.reviewYear;
    if (!court) {
      politics.polityId = null;
      politics.allegiances = {};
      politics.pendingMotion = null;
      return rememberRepair(state, politics);
    }
    if (politics.polityId !== court.polityId) {
      politics.polityId = court.polityId;
      politics.allegiances = {};
      politics.pendingMotion = null;
    }
    if (politics.pendingMotion &&
        (!repairPendingRecord(politics.pendingMotion) ||
         !pendingValid(state, court, politics.pendingMotion) ||
         (!politics.pendingMotion.result &&
          state.turn >= Number(politics.pendingMotion.expiresTurn)))) {
      politics.pendingMotion = null;
    }
    var annualDue = !!opts.annual;
    if (!annualDue) {
      for (var houseId in politics.allegiances) {
        if (allegianceReviewYear(
            politics.allegiances[houseId], state.date.year - 1) !==
            state.date.year) {
          annualDue = true;
          break;
        }
      }
    }
    var annual = annualDue && !politics.pendingMotion;
    var evaluation = evaluateCourt(state, court, politics.allegiances);
    if (!Object.keys(politics.allegiances).length) {
      politics.allegiances = initialAllegiances(
        court, evaluation, state.date.year);
    } else {
      reconcileAllegiances(state, politics, court, annual, evaluation);
    }
    return rememberRepair(state, politics);
  };
  FB.ensurePolitics = FB.repairPolitics;

  FB.politicsDay = function (state) {
    var politics = state && state.politics;
    var revision = FB.realmStateRevision
      ? FB.realmStateRevision() : state.turn;
    var expectedPolity = null;
    if (state && state.player && !state.player.dead &&
        FB.station.isLanded(state.player, state) && !(FB.game && FB.game.observe)) {
      expectedPolity = state.player.liege ||
        (state.realms.player && state.realms.player.alive ? 'player' : null);
      var expectedRealm = expectedPolity && state.realms[expectedPolity];
      if (!expectedRealm || !expectedRealm.alive ||
          (expectedPolity !== 'player' && !expectedRealm.ruler)) {
        expectedPolity = null;
      }
    }
    var pending = politics && politics.pendingMotion;
    var pendingDue = !!(pending && !pending.result &&
      (!isFinite(Number(pending.expiresTurn)) ||
       state.turn >= Number(pending.expiresTurn)));
    var inputSignature = politicsInputSignature(state);
    /* Court alignment has no turn-based drift. Between an actual realm,
       standing, commerce, council, modifier, relationship, or yearly change,
       the complete evaluation would reproduce the same answer. Retaining it
       removes the largest peaceful daily whole-realm calculation. */
    if (politics && typeof politics === 'object' &&
        !Array.isArray(politics) && repairedState === state &&
        repairedRealmRevision === revision && repairedYear === state.date.year &&
        repairedInputSignature === inputSignature && !pendingDue) {
      return politics;
    }
    /* Ineligible players have no court. Eligible courts fall through only
       after one of the compact inputs above changes or a motion becomes due. */
    if (politics && typeof politics === 'object' &&
        !Array.isArray(politics) && repairedState === state &&
        repairedRealmRevision === revision &&
        expectedPolity === null && politics.polityId === null && !pendingDue) {
      return politics;
    }
    return FB.repairPolitics(state);
  };

  FB.politicsYearly = function (state) {
    return FB.repairPolitics(state, { annual:true });
  };

  /* Event condition over the stored allegiances. A sworn player is `aligned`
     with or `opposed` to the ruling house; a ruling player is `supported` or
     `challenged` by at least one direct vassal house. Standing must also have
     moved well away from what faith alone gives, so a new campaign holds no
     position. */
  var CROWN_POSITION_STANDING = 20;
  FB.crownBlocPosition = function (state, position) {
    var p = state && state.player;
    var politics = state && state.politics;
    if (!p || p.dead || !politics || !politics.allegiances) return false;
    var polityId = p.liege || 'player';
    var sworn = position === 'aligned' || position === 'opposed';
    var withRuler = position === 'aligned' || position === 'supported';
    if (politics.polityId !== polityId || sworn !== (polityId !== 'player') ||
        !FB.station.isLanded(p, state) ||
        !state.realms[polityId] || !state.realms[polityId].alive ||
        !FB.systemEnabled(state, 'crown_bloc', { realm:polityId }) ||
        !FB.systemContentEnabled(state, blocDef('crown'), { realm:polityId })) return false;
    var houseIds = sworn ? ['player'] : FB.realmDirectVassals(state, 'player');
    return houseIds.some(function (houseId) {
      var realmId = sworn ? polityId : houseId;
      var realm = state.realms[realmId];
      if (!sworn && (houseId === 'player' || !realm || !realm.alive ||
          realm.liege !== 'player')) return false;
      var blocId = storedBlocId(politics.allegiances, houseId);
      if (!blocId || (blocId === 'crown') !== withRuler) return false;
      var ref = { kind:'realm', id:realmId };
      var earned = FB.standingOf(state, ref) - FB.standingFaithBaseline(state, ref);
      return withRuler ? earned >= CROWN_POSITION_STANDING
        : earned <= -CROWN_POSITION_STANDING;
    });
  };

  function snapshotAllegiances(state, court) {
    var stored = state.politics &&
      state.politics.polityId === court.polityId &&
      state.politics.allegiances &&
      typeof state.politics.allegiances === 'object'
      ? state.politics.allegiances : {};
    var evaluation = evaluateCourt(state, court, stored);
    var initial = initialAllegiances(court, evaluation, state.date.year);
    var out = {};
    for (var i = 0; i < court.houses.length; i++) {
      var house = court.houses[i];
      var savedId = storedBlocId(stored, house.id);
      out[house.id] = validAllegiance(house, savedId, evaluation)
        ? savedId : initial[house.id].blocId;
    }
    return { ids:out, evaluation:evaluation };
  }

  function archetypeOf(blocId) {
    if (blocId === 'crown' || blocId === 'mercantile') return blocId;
    if (blocId.indexOf(MAGNATE_PREFIX) === 0) return 'magnate';
    return 'independent';
  }

  function groupLeader(group, court) {
    if (group.archetypeId === 'crown') return court.rulerHouseId;
    if (group.archetypeId === 'magnate') {
      return group.id.slice(MAGNATE_PREFIX.length);
    }
    var members = group.members.slice().sort(function (a, b) {
      return b.influence - a.influence || compareId(a.id, b.id);
    });
    return members.length ? members[0].id : court.rulerHouseId;
  }

  function buildSummary(state) {
    var court = FB.politicalCourt(state);
    if (!court) return null;
    var snapshot = snapshotAllegiances(state, court);
    var groups = {};
    var total = 0;
    for (var i = 0; i < court.houses.length; i++) {
      var house = court.houses[i];
      var blocId = snapshot.ids[house.id];
      var archetypeId = archetypeOf(blocId);
      if (!FB.systemContentEnabled(state, blocDef(archetypeId), { realm:court.polityId })) continue;
      if (!groups[blocId]) {
        groups[blocId] = {
          id:blocId,
          archetypeId:archetypeId,
          members:[],
          influence:0,
          interests:[]
        };
      }
      groups[blocId].members.push(house);
      groups[blocId].influence += house.influence;
      total += house.influence;
      var option = snapshot.evaluation.interests[house.id][blocId];
      var reasons = option ? option.reasons : [];
      for (var j = 0; j < reasons.length; j++) {
        var copied = {};
        for (var key in reasons[j]) if (own(reasons[j], key)) {
          copied[key] = reasons[j][key];
        }
        copied.houseId = house.id;
        groups[blocId].interests.push(copied);
      }
    }
    var blocs = [];
    for (var id in groups) {
      var group = groups[id];
      group.leaderHouseId = groupLeader(group, court);
      group.members.sort(function (a, b) {
        return b.influence - a.influence || compareId(a.id, b.id);
      });
      group.averageRulerAge = weightedMemberAverage(
        group, function (house) { return house.rulerAge; });
      group.averageEconomicPower = weightedMemberAverage(
        group, function (house) { return house.economicPower; });
      blocs.push(group);
    }
    blocs.sort(function (a, b) {
      var ad = blocDef(a.archetypeId) || {};
      var bd = blocDef(b.archetypeId) || {};
      var ao = isFinite(Number(ad.order)) ? Number(ad.order) : 99;
      var bo = isFinite(Number(bd.order)) ? Number(bd.order) : 99;
      return ao - bo || b.influence - a.influence || compareId(a.id, b.id);
    });
    var pending = state.politics &&
      state.politics.polityId === court.polityId &&
      pendingValid(state, court, state.politics.pendingMotion)
      ? state.politics.pendingMotion : null;
    var courtEconomicPowerAverage = total ?
      court.houses.reduce(function (sum, house) {
        return sum + house.economicPower * house.influence;
      }, 0) / total : 0;
    return {
      polityId:court.polityId,
      rulerHouseId:court.rulerHouseId,
      houses:court.houses,
      blocs:blocs,
      totalInfluence:total,
      majority:Math.floor(total / 2) + 1,
      courtEconomicPowerAverage:courtEconomicPowerAverage,
      pendingMotion:pending
    };
  }

  function policyPosture(motionId) {
    var def = policyDef(motionId);
    if (def && def.posture && typeof def.posture === 'object' &&
        !Array.isArray(def.posture)) return def.posture;
    return FBDATA.authoringDefaults.motionPostures[motionId] || {};
  }

  function weightedMemberAverage(bloc, getter) {
    var total = 0;
    var weight = 0;
    for (var i = 0; i < bloc.members.length; i++) {
      var house = bloc.members[i];
      total += getter(house) * house.influence;
      weight += house.influence;
    }
    return weight ? total / weight : 0;
  }

  FB.governmentMotionScore = function (state, bloc, motionId, courtEconomicPowerAverage) {
    var court = FB.politicalCourt(state), preference = FB.aiDecisions.parameters(state,court && court.polityId,'diplomacy');
    var def = blocDef(bloc.archetypeId) || {};
    var motions = def.motions || {};
    var base = isFinite(Number(motions[motionId]))
      ? Number(motions[motionId]) : 0;
    var reasons = [reason('bloc_posture', base, {
      archetypeId:bloc.archetypeId
    })];
    var posture = policyPosture(motionId);
    var terms = FB.parliamentTerms ? FB.parliamentTerms(state) : {
      aid:(FBDATA.balance.parliamentAidBase || 0.25)
    };
    var customary = FBDATA.balance.parliamentAidBase || 0.25;
    var aid = terms.aid === undefined ? customary : terms.aid;
    var aidSlope = isFinite(Number(posture.aidSlope)) ?
      Number(posture.aidSlope) : 0;
    var aidValue = aidSlope ? Math.round((aid - customary) * aidSlope) : 0;
    if (aidValue) reasons.push(reason('current_aid', aidValue, {
      aid:aid
    }));
    var traitValues = posture.traits || {};
    var traits = Math.round(weightedMemberAverage(bloc, function (house) {
      return traitValues[house.traitId] || 0;
    }));
    if (traits) reasons.push(reason('ruler_traits', traits));
    var martial = 0;
    var martialSlope = isFinite(Number(posture.martialSlope)) ?
      Number(posture.martialSlope) : 0;
    if (martialSlope) {
      var averageMartial = weightedMemberAverage(bloc, function (house) {
        return house.martial;
      });
      martial = FB.clamp(Math.round((preference.courtMartialCenter-averageMartial)*martialSlope),
        -preference.courtMartialCap,preference.courtMartialCap);
      if (martial) reasons.push(reason('martial_inclination', martial, {
        martial:Math.round(averageMartial * 10) / 10
      }));
    }
    var age = 0;
    var ageSlope = isFinite(Number(posture.ageSlope))
      ? Number(posture.ageSlope) : 0;
    if (ageSlope) {
      var averageAge = bloc.averageRulerAge;
      age = FB.clamp(Math.round(
        ((averageAge-preference.courtAgeCenter)/preference.courtAgeScale)*ageSlope),-preference.courtAgeCap,preference.courtAgeCap);
      reasons.push(reason('average_ruler_age', age, {
        averageAge:averageAge,
        slope:ageSlope
      }));
    }
    var economicPower = 0;
    var economicPowerSlope = isFinite(Number(posture.economicPowerSlope))
      ? Number(posture.economicPowerSlope) : 0;
    if (economicPowerSlope) {
      var averageEconomicPower = bloc.averageEconomicPower;
      var relativeEconomicPower = courtEconomicPowerAverage > 0
        ? (averageEconomicPower - courtEconomicPowerAverage) /
          courtEconomicPowerAverage : 0;
      economicPower = FB.clamp(Math.round(
        relativeEconomicPower*economicPowerSlope),-preference.courtEconomicCap,preference.courtEconomicCap);
      reasons.push(reason('economic_power', economicPower, {
        averageEconomicPower:averageEconomicPower,
        courtEconomicPowerAverage:courtEconomicPowerAverage,
        relativeDifference:relativeEconomicPower,
        slope:economicPowerSlope
      }));
    }
    var relationships = 0;
    if (FB.rulerRegard) {
      relationships = Math.round(weightedMemberAverage(bloc, function (house) {
        if (house.isPlayer) return 0;
        return FB.clamp(FB.rulerRegard(state,house.id,'player')/preference.relationshipDivisor,
          -preference.relationshipCap,preference.relationshipCap);
      }));
      if (relationships) {
        reasons.push(reason('player_relationship', relationships));
      }
    }
    var ambitions = 0;
    if (FB.rulerAimMotionValue) {
      ambitions = Math.round(weightedMemberAverage(bloc, function (house) {
        return house.isPlayer ? 0 :
          FB.rulerAimMotionValue(state, house.id, motionId);
      }));
      if (ambitions) reasons.push(reason('ruler_ambitions', ambitions));
    }
    return {
      score:base + aidValue + traits + martial + age + economicPower +
        relationships + ambitions,
      reasons:reasons
    };
  };

  function pendingPledge(pending, blocId) {
    var value = pending && pending.pledges && pending.pledges[blocId];
    return value === 'support' || value === 'oppose' ? value : null;
  }

  function resultPledge(pending, blocId) {
    var outcomes = pending && pending.result && pending.result.outcomes;
    var value = outcomes && outcomes[blocId];
    return value === 'support' || value === 'oppose' ? value : null;
  }

  FB.politicalMotionForecast = function (state, motionId) {
    var motionDef = policyDef(motionId);
    if (!FB.systemContentEnabled(state, motionDef)) return null;
    if (!motionDef) return null;
    /* Crown-side royal policy is proclaimed, not moved before the Estates;
       it never enters the bloc forecast. */
    if (motionDef.institution && motionDef.institution !== 'estates') {
      return null;
    }
    if (FB.parliamentActive && !FB.parliamentActive(state)) return null;
    var summary = buildSummary(state);
    if (!summary) return null;
    var pending = summary.pendingMotion &&
      summary.pendingMotion.motionId === motionId
      ? summary.pendingMotion : null;
    var blocs = [];
    var support = 0;
    var opposition = 0;
    var uncertain = 0;
    for (var i = 0; i < summary.blocs.length; i++) {
      var bloc = summary.blocs[i];
      var scored = FB.governmentMotionScore(state, bloc, motionId,
        summary.courtEconomicPowerAverage);
      var probability = FB.clamp((50 + scored.score) / 100, 0.15, 0.85);
      var pledge = resultPledge(pending, bloc.id) ||
        pendingPledge(pending, bloc.id);
      var posture = pledge || (
        scored.score >= 25 ? 'support' :
          (scored.score <= -25 ? 'oppose' : 'undecided'));
      if (posture === 'support') support += bloc.influence;
      else if (posture === 'oppose') opposition += bloc.influence;
      else uncertain += bloc.influence;
      var copy = {};
      for (var key in bloc) if (own(bloc, key)) copy[key] = bloc[key];
      copy.score = scored.score;
      copy.motionReasons = scored.reasons;
      copy.naturalSupportChance = probability;
      copy.posture = posture;
      copy.pledged = !!pledge;
      copy.locked = !pledge && posture !== 'undecided';
      blocs.push(copy);
    }
    var playerChance = FB.parliamentVoteChance
      ? FB.parliamentVoteChance(state, !!motionDef.redressEvidence) : 0.5;
    return {
      motionId:motionId,
      polityId:summary.polityId,
      blocs:blocs,
      totalInfluence:summary.totalInfluence,
      majority:summary.majority,
      courtEconomicPowerAverage:summary.courtEconomicPowerAverage,
      supportInfluence:support,
      oppositionInfluence:opposition,
      uncertainInfluence:uncertain,
      majoritySecured:support >= summary.majority,
      majorityBlocked:opposition >= summary.majority,
      playerVoteChance:playerChance,
      pendingMotion:pending
    };
  };

  FB.politicalSummary = function (state) {
    var summary = buildSummary(state);
    if (!summary) return null;
    var forecasts = {};
    var ids = policyIds();
    for (var i = 0; i < ids.length; i++) {
      var forecast = FB.politicalMotionForecast(state, ids[i]);
      if (forecast) forecasts[ids[i]] = forecast;
    }
    summary.forecasts = Object.keys(forecasts).length ? forecasts : null;
    summary.motion = summary.pendingMotion
      ? (summary.forecasts &&
        summary.forecasts[summary.pendingMotion.motionId] || null) : null;
    return summary;
  };
})();


/* Shared political facts. These projections never repair saved records or
   create courts. Small identity/office views are read afresh; territory uses
   the world's existing indices. See docs/designs/authority.md. */
(function () {
  'use strict';
  var Q = {};
  FB.political = Q;

  function own(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }
  function detached(value) {
    return value === undefined ? null : JSON.parse(JSON.stringify(value));
  }
  function person(state, id) {
    var c = state && state.chars && own(state.chars, id) && state.chars[id];
    return c && !c.dead ? c : null;
  }
  function realm(state, id) {
    var r = state && state.realms && own(state.realms, id) && state.realms[id];
    return r && r.alive ? r : null;
  }
  function validRef(ref, kind) {
    return !!(ref && ref.kind === kind && typeof ref.id === 'string' && ref.id);
  }
  function ruler(state, rid) {
    if (rid === 'player') return person(state, state.player && state.player.charId);
    return FB.realmRulerCharacterSnapshot(state, rid);
  }

  Q.actor = function (state, ref) {
    if (!state || !state.player) return null;
    var c = null, r = null, rid = null;
    if (validRef(ref, 'realm')) {
      rid = ref.id; r = realm(state, rid);
      if (!r) return null;
      c = ruler(state, rid);
    } else if (validRef(ref, 'character')) {
      c = person(state, ref.id);
      if (!c) return null;
      rid = c.id === state.player.charId
        ? (realm(state, 'player') ? 'player' : null)
        : FB.realmIdForRulerCharacter(state, c);
      r = rid && realm(state, rid);
    } else return null;
    var isPlayer = ref.kind === 'character' && ref.id === state.player.charId;
    var succession = r && r.succession;
    var home = isPlayer ? state.player.provinceId :
      (r ? r.capital : c && c.homeProvinceId);
    var liege = isPlayer ? state.player.liege : r && r.liege;
    return {
      ref:{ kind:ref.kind, id:ref.id },
      characterId:c && c.id || null,
      realmId:rid || null,
      /* The legacy player institutional key also appears on incoming
         relationships before a territorial player realm exists. */
      relationshipId:isPlayer ? 'player' : rid || null,
      station:c ? FB.stationOf(c) : null,
      rank:r && r.rank !== undefined ? r.rank : null,
      tier:isPlayer ? state.player.tier : null,
      rulerMemberId:succession && succession.rulerMemberId || null,
      rulerGeneration:r ? FB.realmRulerGeneration(state, rid) : null,
      liegeId:liege || null,
      sovereignId:isPlayer ? FB.playerRealmId(state) : rid
        ? FB.topRealm(state, rid) : (home && state.owner && state.owner[home] || null),
      provinceId:home || null,
      cultureId:c && c.culture || r && r.ruler && r.ruler.culture || null,
      religionId:c && c.religion || null,
      realmReligionId:r ? FB.realmReligionId(state, rid) : null
    };
  };

  Q.place = function (state, ref) {
    if (!state || !ref) return null;
    var site = ref.kind === 'settlement';
    var pid = site ? ref.provinceId : ref.kind === 'county' ? ref.id : null;
    if (typeof pid !== 'string' || !FB.world || !own(FB.world.byId, pid)) return null;
    var holder = site ? FB.settlementHolder(state, pid, ref.settlement) : null;
    if (site && !holder) return null;
    var rid = FB.settlementCountyHolder(state, pid);
    return {
      ref:site ? { kind:'settlement', provinceId:pid, settlement:ref.settlement }
        : { kind:'county', id:pid },
      provinceId:pid,
      ownerId:state.owner && state.owner[pid] || null,
      holderId:rid,
      holder:holder ? detached(holder) : rid ? { kind:'realm', id:rid } : null,
      ruler:rid ? Q.actor(state, { kind:'realm', id:rid }) : null
    };
  };

  Q.relationship = function (state, actorRef, otherRef) {
    var a = Q.actor(state, actorRef), b = Q.actor(state, otherRef);
    if (!a || !b) return null;
    var chain = a.liegeId ? FB.liegeChain(state, a.liegeId) : [];
    var reverse = b.liegeId ? FB.liegeChain(state, b.liegeId) : [];
    return {
      actor:a, other:b,
      sameActor:actorRef.kind === otherRef.kind && actorRef.id === otherRef.id,
      sameRealm:!!a.realmId && a.realmId === b.realmId,
      sameSovereign:!!a.sovereignId && a.sovereignId === b.sovereignId,
      directLiege:!!b.realmId && a.liegeId === b.realmId,
      higherLiege:!!b.realmId && chain.indexOf(b.realmId) >= 0,
      directVassal:!!a.relationshipId && b.liegeId === a.relationshipId,
      subordinate:!!a.relationshipId && reverse.indexOf(a.relationshipId) >= 0,
      liegeChain:chain.slice()
    };
  };

  Q.territory = function (state, ref, scope) {
    if (!validRef(ref, 'realm') || !realm(state, ref.id)) return [];
    if (scope === 'direct') return FB.realmHeldCounties(state, ref.id).slice();
    if (scope === 'subtree') return FB.realmTerritory(state, ref.id).slice();
    if (scope === 'sovereign') {
      return FB.realmProvinces(state, FB.topRealm(state, ref.id)).slice();
    }
    return [];
  };

  Q.role = function (state, roleId, context) {
    if (!state || typeof roleId !== 'string') return null;
    context = context || {};
    if (roleId === 'lord') {
      var place = Q.place(state, { kind:'county', id:context.provinceId });
      return place && place.ruler || null;
    }
    var cid = state.roles && own(state.roles, roleId) && state.roles[roleId];
    if (roleId === 'suitor') cid = state.player && state.player.courtingId;
    if (roleId === 'spouse') {
      var me = person(state, state.player && state.player.charId);
      /* spouseOf repairs stale links; a read must leave them for repair. */
      var spouse = me && person(state, me.spouseId);
      cid = spouse && spouse.id;
    }
    return cid ? Q.actor(state, { kind:'character', id:cid }) : null;
  };

  /* Office rows describe existing appointments, never grant permission by
     themselves. Recorded personal/household terms can await normal repair;
     only the owning operation determines their legal effect. */
  Q.offices = function (state, ref) {
    var a = Q.actor(state, ref);
    if (!a) return [];
    var out = [], c = a.characterId && person(state, a.characterId);
    function add(institutionId, officeId, holder, scope, source, terms, status) {
      out.push({
        ref:{ kind:'office', institutionId:institutionId, officeId:officeId,
          source:source, holder:detached(holder) },
        holder:detached(holder), scope:detached(scope),
        status:status || 'recorded', terms:detached(terms)
      });
    }
    if (a.realmId) {
      var summary = FB.councilSummary(state);
      if (summary) for (var seat of summary.seats) {
        if (seat.holderId === a.realmId) {
          add('council:player', seat.id, { kind:'realm', id:a.realmId },
            { kind:'realm', id:'player' }, 'council.seats', null, 'active');
        }
      }
      var seen = Object.create(null);
      for (var faithId of FB.religionIds(state)) {
        var officeId = FB.faithOfficeId(faithId, state);
        if (!officeId || seen[officeId]) continue;
        seen[officeId] = true;
        var head = FB.religiousHeadSnapshot(state, faithId);
        if (head && head.id === a.realmId) {
          add('religion:' + officeId, officeId, { kind:'realm', id:a.realmId },
            { kind:'religious-office', id:officeId }, 'religiousHeads', null, 'active');
        }
      }
    }
    if (!c) return out;
    var holder = { kind:'character', id:c.id };
    var characterOffices = FB.religiousOffices(state);
    for (var headOfficeId in characterOffices) {
      var headOffice = characterOffices[headOfficeId];
      if (headOffice.head.holderKind !== 'character') continue;
      var characterHead = FB.religiousOfficeSnapshot(state, headOfficeId, characterOffices);
      if (characterHead && characterHead.id === c.id) {
        add('religion:' + headOfficeId, headOfficeId, holder,
          { kind:'religious-office', id:headOfficeId }, 'religiousHeads', null, 'active');
      }
    }
    var bishop = FB.bishopricSnapshot(state, c);
    if (bishop) add('see:' + (bishop.seeProvinceId || a.provinceId || c.id),
      'bishop', holder, { kind:'county', id:bishop.seeProvinceId || a.provinceId },
      'character.bishopric', bishop, 'active');
    var papal = FB.papalOfficeOf(state, c);
    if (papal) add('papacy', papal.office, holder,
      { kind:'obedience', id:papal.obedienceId || null }, 'papacy.cardinals', papal);
    var p = state.player;
    if (c.id === p.charId) {
      var castellany = FB.castellanyOf(state);
      if (castellany) add('realm:' + castellany.appointerId, 'castellan', holder,
        { kind:'county', id:castellany.provinceId }, 'player.castellany', castellany);
      var command = FB.activeMilitaryCommand(state);
      if (command) {
        var commandHost = command.hostId ? null : FB.hostOf(state, command.sovereignRealmId);
        add('realm:' + command.patronRealmId, 'military_command', holder,
          { kind:'host', id:command.hostId || commandHost && commandHost.id || null },
          'player.militaryCommand', command, 'active');
      }
    }
    var family = p.familyOffices || {};
    for (var id in family) if (own(family, id) && family[id] === c.id) {
      add('household:player', id, holder, { kind:'household', id:'player' },
        'player.familyOffices', null);
    }
    for (var record of (Array.isArray(p.retainers) ? p.retainers : [])) {
      if (record && record.charId === c.id) add('household:player', record.office,
        holder, { kind:'household', id:'player' }, 'player.retainers', record);
    }
    /* Guild officers remain career/term records, not territorial rulers. */
    var career = c.career;
    if (career && (career.guildRank === 'officer' || career.guildRank === 'guildmaster')) {
      add('guild:' + career.profession, career.guildRank, holder,
        { kind:'county', id:p.provinceId }, 'character.career',
        { profession:career.profession, guildRank:career.guildRank });
    }
    return out;
  };

  Q.office = function (state, ref) {
    if (!ref || ref.kind !== 'office') return null;
    var rows = Q.offices(state, ref.holder);
    for (var row of rows) {
      if (row.ref.institutionId === ref.institutionId &&
          row.ref.officeId === ref.officeId && row.ref.source === ref.source) return row;
    }
    return null;
  };

  /* Only converted operations are accepted. Price and the complete stale
     review signature still belong to the owning subsystem's quote. */
  Q.permission = function (state, ref, operation, context) {
    if (operation !== 'grant_settlement') {
      return { allowed:false, reason:'unsupported_operation' };
    }
    if (!validRef(ref, 'realm') || !realm(state, ref.id)) {
      return { allowed:false, reason:'invalid_actor' };
    }
    context = context || {};
    return FB.settlementGrantEligibility(state, context.provinceId,
      context.settlement, context.recipientId, ref.id);
  };
})();
