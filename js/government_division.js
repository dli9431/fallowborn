/* Dividing the realm between heirs.

   FB.realmDivision.seat makes an heir the ruler of a share and release sets
   shares free. Authored succession stories (js/story_settlements.js) and the
   rule below both use them.

   The rule is the realm_division power (data/government_powers.js). When a
   sovereign ruler who holds it dies, the realm is divided between the ruler's
   children. A dead child is represented by the next person in that line. Sons
   share while any son's line stands, otherwise daughters do, and a named heir
   always comes first. Shares are whole counties, as connected and even as the
   land allows, and a vassal's land is never split. The first heir keeps the
   capital. A realm too small to divide goes to one heir.

   What goes where. The old crown is the first heir's realm, or the player's
   realm when the player continues as one of the heirs.
     Vassals and buildings go with their land.
     A war of defense goes with the share that holds the county fought over.
     Every other war, the men in the field, debts, contracts and offices stay
     with the old crown.
     Every share keeps the late ruler's truces, and the heirs have a truce with
     each other.
     The public treasury is split by directly held counties. The household
     money, land and goods of a player ruler stay with the player.

   Saved in s.realmDivision, only once the player uses it:
     kingId   the ruler the next two belong to. They end with that ruler.
     heirs    the heirs the set shares were made for
     counties county id to heir id, the shares the ruler set out
     heirId   the one heir who takes everything
     claims   passed over heirs: charId, counties, until, chance, support
   Anything missing or out of date reads as the custom. Reading draws no random
   number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var D = FB.realmDivision = {};
  var POWER = 'realm_division', ME = 'player', ADULT = 16, YEAR = 360;

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  FB.governmentPowers.register(POWER, { numbers:{
    // A share needs a second county so that a capital can change hands.
    minCounties:whole(2, 100), maxShares:whole(2, 8), truceDays:whole(0, 7200),
    prestige:whole(0, 5000), support:whole(0, 100),
    claimYears:whole(0, 60), claimSupport:whole(-100, 100),
    claimChance:{ type:'number', min:0, max:1 }
  } });

  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function ids(list) { return Array.isArray(list) ? list.filter(function (id) { return typeof id === 'string'; }) : []; }
  function king(s) { return s.chars[s.player.charId]; }
  function holds(s, rid, pid) { return (s.holder[pid] || s.owner[pid]) === rid; }
  function join(list) { return list.join(', '); }
  function countyName(pid) { return FB.world.byId[pid] ? FB.world.byId[pid].name : pid; }

  /* ---------- the shared transaction ---------- */

  /* Makes a person the ruler of a new realm under rid and grants it the
     counties. warsGoOn lets the land change hands during a war. */
  D.seat = function (s, spec, charId, counties, warsGoOn) {
    var realm = FB.makeVassalRealm(s, spec);
    FB.assignRealmRulerCharacter(s, realm.id, charId);
    return FB.grantRoyalRegion(s, spec.liege, realm.id, counties, warsGoOn) ? realm : null;
  };
  /* Sets vassal realms free with all their land. Nothing changes unless every
     one of them can go. */
  D.release = function (s, rid, realmIds, warsGoOn) {
    if (realmIds.some(function (id) { return !FB.royalReleaseQuote(s, rid, id, undefined, warsGoOn); })) return false;
    return realmIds.every(function (id) { return FB.releaseRoyalRegion(s, rid, id, warsGoOn); });
  };

  /* ---------- who follows the custom ---------- */

  // An authored settlement that is still open decides its own realm.
  function storyDecides(s, rid) {
    return Object.keys(s.stories || {}).some(function (id) {
      var story = FB.stories && FB.stories.get(id), def = story && story.declaration;
      if (!def || !def.actor || !def.shares && !def.regions || s.stories[id].phase === 'resolved') return false;
      var realm = s.realms[def.actor.realmId];
      return FB.stories.definition(s, def).actor.realmId === rid ||
        rid === ME && !!realm && realm.settlementSuccessorId === ME;
    });
  }
  /* The custom's numbers for a realm it decides, or null. */
  D.custom = function (s, rid) {
    var realm = s && s.realms && s.realms[rid];
    if (!realm || !realm.alive || realm.liege || rid === ME && s.player.liege) return null;
    var power = FB.governmentPowers.get(s, rid, POWER);
    if (!power) return null;
    var G = FB.governments, court = realm.succession;
    if (G.successionForRealm(s, rid) !== G.strategy('succession', G.engineDefault) ||
        court && court.papalElective || FB.administrationProfile(s, rid) || FB.aristocracy.state(s, rid) ||
        FB.mobile.active(s, rid) || storyDecides(s, rid)) return null;
    return power.numbers;
  };

  /* ---------- the heirs ---------- */

  // The realm another heir already rules: under this crown, or elsewhere.
  function ruled(s, c) { return c && c.id !== s.player.charId ? FB.realmIdForRulerCharacter(s, c) : null; }
  function mayShare(s, rid, c) {
    if (!c) return true; // a court member without a full record yet
    if (c.dead || c.retired || FB.bishopricSnapshot(s, c) || FB.abbeyOf(s, c)) return false;
    var own = ruled(s, c), mine = s.realms[ME];
    if (c.id === s.player.charId && rid !== ME && mine && mine.alive) own = ME;
    return !own || s.realms[own].liege === rid;
  }
  function row(s, rid, c, memberId) {
    var own = ruled(s, c);
    return { charId:c ? c.id : null, memberId:memberId || null,
      sub:own && s.realms[own].alive && s.realms[own].liege === rid ? own : null };
  }
  function byBirth(list) {
    return list.slice().sort(function (a, b) {
      return a.sex !== b.sex ? a.sex === 'm' ? -1 : 1 : a.born - b.born || (a.id < b.id ? -1 : 1);
    });
  }
  function inLine(s, c, depth) {
    if (!c.dead) return mayShare(s, ME, c) ? c : null;
    if (depth > 6) return null;
    var line = byBirth(FB.childrenOf(s, c));
    for (var i = 0; i < line.length; i++) {
      var found = inLine(s, line[i], depth + 1);
      if (found) return found;
    }
    return null;
  }
  function playerHeirs(s) {
    var lines = [], named = s.chars[s.player.namedHeirId];
    byBirth(FB.childrenOf(s, king(s))).forEach(function (child) {
      var c = inLine(s, child, 0);
      if (c) lines.push({ sex:child.sex, c:c });
    });
    if (lines.some(function (line) { return line.sex === 'm'; }))
      lines = lines.filter(function (line) { return line.sex === 'm'; });
    var people = lines.map(function (line) { return line.c; });
    if (named && mayShare(s, ME, named)) people = [named].concat(people);
    return people.filter(function (c, i) { return people.indexOf(c) === i; })
      .map(function (c) { return row(s, ME, c); });
  }
  /* A court ruler's heirs, in the order the court already has. */
  function courtHeirs(s, rid) {
    var court = s.realms[rid].succession, late = court && court.rulerMemberId, seen = {}, lines = [];
    if (!court || !court.members || !Array.isArray(court.order)) return [];
    function parents(m) {
      return [m.parentId, m.fatherId, m.motherId].filter(function (id) { return id && court.members[id]; });
    }
    function childOfLate(m) {
      var passed = {};
      while (m && !passed[m.id]) {
        passed[m.id] = true;
        var up = parents(m);
        if (late ? up.indexOf(late) >= 0 : !up.length) return m;
        m = court.members[up[0]];
      }
      return null;
    }
    court.order.forEach(function (id, i) {
      var m = court.members[id], root = m && m.alive !== false ? childOfLate(m) : null;
      var c = m && m.charId ? s.chars[m.charId] : null;
      // The next ruler comes first. With no child next in line, nobody shares.
      if (!root || i && !lines.length || seen[root.id] || i && !mayShare(s, rid, c)) return;
      seen[root.id] = true;
      lines.push({ sex:root.sex, first:!i, row:row(s, rid, c, id) });
    });
    var sons = lines.some(function (line) { return line.sex === 'm'; });
    return lines.filter(function (line) { return !sons || line.first || line.sex === 'm'; })
      .map(function (line) { return line.row; });
  }

  /* ---------- the land ---------- */

  /* What can be given out: each county the ruler holds directly, and each
     direct vassal with all its land. */
  function units(s, rid) {
    var list = FB.realmHeldCounties(s, rid).filter(function (pid) { return s.owner[pid] === rid; })
      .map(function (pid) { return { id:pid, counties:[pid], direct:true }; });
    FB.realmDirectVassals(s, rid).forEach(function (vid) {
      var land = FB.realmTerritory(s, vid).slice();
      if (land.length) list.push({ id:land[0], counties:land, vassal:vid });
    });
    var at = {};
    list.forEach(function (unit, i) { unit.counties.forEach(function (pid) { at[pid] = i; }); });
    list.forEach(function (unit, i) {
      var near = {};
      unit.counties.forEach(function (pid) {
        Object.keys(FB.world.adj[pid] || {}).forEach(function (nb) {
          if (at[nb] !== undefined && at[nb] !== i) near[at[nb]] = true;
        });
      });
      unit.near = Object.keys(near).map(Number).sort(function (a, b) { return a - b; });
    });
    return list;
  }
  function apart(a, b) {
    var best = Infinity;
    a.counties.forEach(function (one) {
      b.counties.forEach(function (two) {
        var p = FB.world.byId[one], q = FB.world.byId[two];
        best = Math.min(best, (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
      });
    });
    return best;
  }
  function sum(list) { return list.reduce(function (total, n) { return total + n; }, 0); }

  /* One share for each heir, or null when the land does not reach that far.
     settled gives some units to an heir by index. The same land always gives
     the same answer. */
  function partition(land, heirs, capital, least, settled) {
    var of = land.map(function () { return -1; }), fixed = {}, seeds = [];
    function size(i) { return sum(land.map(function (unit, u) { return of[u] === i ? unit.counties.length : 0; })); }
    function members(i) { return land.map(function (unit, u) { return u; }).filter(function (u) { return of[u] === i; }); }
    function pin(u, i) { of[u] = i; fixed[u] = true; }
    function seated(i, without) {
      return members(i).some(function (u) {
        return u !== without && (land[u].direct || heirs[i].sub && land[u].vassal === heirs[i].sub);
      });
    }
    // How many separate pieces a share is in.
    function pieces(i, without) {
      var left = members(i).filter(function (u) { return u !== without; }), count = 0;
      while (left.length) {
        var queue = [left[0]];
        count++;
        left = left.slice(1);
        while (queue.length) {
          var near = land[queue.pop()].near;
          queue = queue.concat(left.filter(function (u) { return near.indexOf(u) >= 0; }));
          left = left.filter(function (u) { return near.indexOf(u) < 0; });
        }
      }
      return count;
    }
    function steps(from) {
      var far = {}, queue = from.slice();
      from.forEach(function (u) { far[u] = 0; });
      for (var q = 0; q < queue.length; q++) land[queue[q]].near.forEach(function (u) {
        if (far[u] === undefined) { far[u] = far[queue[q]] + 1; queue.push(u); }
      });
      return far;
    }
    land.forEach(function (unit, u) {
      var heir = heirs.map(function (h) { return !!unit.vassal && (h.sub || h.own) === unit.vassal; }).indexOf(true);
      if (unit.id === capital) pin(u, 0);
      else if (heir >= 0) pin(u, heir);
      else if (settled && settled[u] >= 0) pin(u, settled[u]);
    });
    // A seat for every heir, each as far as possible from the seats before it.
    for (var i = 0; i < heirs.length; i++) {
      if (!seated(i)) {
        var taken = land.map(function (unit, u) { return u; }).filter(function (u) { return of[u] >= 0; });
        var far = steps(taken), best = -1, gap = -1;
        for (var u = 0; u < land.length; u++) {
          if (of[u] >= 0 || !land[u].direct) continue;
          // Land cut off from the rest is a seat only when nothing else is left.
          var distance = far[u] === undefined ? 0 : far[u];
          if (distance > gap) { gap = distance; best = u; }
        }
        if (best < 0) return null;
        pin(best, i);
      }
      seeds.push(members(i)[0]);
    }
    // The smallest share takes the next county on its border.
    function grow() {
      for (;;) {
        var order = heirs.map(function (h, i) { return i; }).sort(function (a, b) { return size(a) - size(b) || a - b; });
        var moved = order.some(function (i) {
          var border = land.map(function (unit, u) { return u; }).filter(function (u) {
            return of[u] < 0 && land[u].near.some(function (n) { return of[n] === i; });
          }).sort(function (a, b) { return apart(land[a], land[seeds[i]]) - apart(land[b], land[seeds[i]]) || a - b; });
          if (border.length) of[border[0]] = i;
          return border.length > 0;
        });
        if (moved) continue;
        // Land cut off from every share goes to the nearest one.
        var next = null;
        land.forEach(function (unit, u) {
          if (of[u] < 0) land.forEach(function (other, o) {
            if (of[o] < 0) return;
            var way = apart(unit, other);
            if (!next || way < next.way) next = { u:u, i:of[o], way:way };
          });
        });
        if (!next) return;
        of[next.u] = next.i;
      }
    }
    grow();
    // Border counties move to a smaller neighbor while that makes them more even.
    for (var turns = 0; turns < 4 * land.length; turns++) {
      var sizes = heirs.map(function (h, i) { return size(i); }), move = null;
      land.forEach(function (unit, u) {
        var from = of[u], weight = unit.counties.length;
        if (fixed[u]) return;
        unit.near.forEach(function (n) {
          var to = of[n], gain = sizes[from] - sizes[to] - weight;
          if (to === from || gain <= 0 || move && gain <= move.gain) return;
          if (!seated(from, u) || pieces(from, u) > pieces(from)) return;
          move = { u:u, to:to, gain:gain };
        });
      });
      if (!move) break;
      of[move.u] = move.to;
    }
    if (heirs.some(function (h, i) { return size(i) < least; })) return null;
    return heirs.map(function (h, i) {
      var mine = members(i), counties = [], direct = [];
      mine.forEach(function (u) {
        counties = counties.concat(land[u].counties);
        if (land[u].direct) direct.push(land[u].id);
      });
      return { charId:h.charId, memberId:h.memberId, sub:h.sub, counties:counties, direct:direct };
    });
  }

  /* The county a share is ruled from: the old capital, a son's own capital, or
     the first county held directly. A player who has to move gets the first
     one in hand from FB.transferProvince, so the same order is used here. */
  function seatOf(s, rid, share, player) {
    var capital = s.realms[rid].capital, sub = share.sub && s.realms[share.sub];
    if (share.counties.indexOf(capital) >= 0) return capital;
    if (sub && !player) return sub.capital;
    return Object.keys(s.owner).filter(function (pid) {
      return share.direct.indexOf(pid) >= 0 || sub && s.holder[pid] === share.sub;
    })[0];
  }

  /* The shares of a realm. chosenId is the person the player continues as, who
     always has a share. settled is a county to heir table from the ruler. */
  function divide(s, rid, numbers, heirs, chosenId, settled) {
    var land = units(s, rid), total = sum(land.map(function (unit) { return unit.counties.length; }));
    if (chosenId && !heirs.some(function (h) { return h.charId === chosenId; }))
      heirs = heirs.concat([row(s, rid, s.chars[chosenId])]);
    heirs = heirs.map(function (h) {
      return Object.assign({ own:rid !== ME && h.charId === s.player.charId ? ME : null }, h);
    });
    for (var n = Math.min(heirs.length, numbers.maxShares, Math.floor(total / numbers.minCounties)); n > 1; n--) {
      var some = heirs.slice(0, n);
      if (chosenId && !some.some(function (h) { return h.charId === chosenId; }))
        some[n - 1] = heirs.filter(function (h) { return h.charId === chosenId; })[0];
      var given = settled && land.map(function (unit) {
        return some.map(function (h) { return h.charId; }).indexOf(settled[unit.id]);
      });
      var shares = given && n === heirs.length && partition(land, some, s.realms[rid].capital, numbers.minCounties, given) ||
        partition(land, some, s.realms[rid].capital, numbers.minCounties);
      if (shares) {
        shares.forEach(function (share) { share.seat = seatOf(s, rid, share, rid === ME && share.charId === chosenId); });
        return shares;
      }
    }
    return null;
  }

  /* ---------- what the living ruler decided ---------- */

  function saved(s) { return plain(s.realmDivision) ? s.realmDivision : {}; }
  function record(s) {
    if (!plain(s.realmDivision)) s.realmDivision = {};
    var rec = s.realmDivision;
    if (rec.kingId !== s.player.charId) {
      delete rec.heirs; delete rec.counties; delete rec.heirId;
      rec.kingId = s.player.charId;
    }
    return rec;
  }
  function heirIds(heirs) { return heirs.map(function (h) { return h.charId; }); }
  function will(s, heirs) {
    var rec = saved(s), current = rec.kingId === s.player.charId, list = heirIds(heirs);
    var made = ids(rec.heirs);
    return {
      heirId:current && list.indexOf(rec.heirId) >= 0 ? rec.heirId : null,
      // New or lost heirs need new shares, so the custom applies until then.
      counties:current && plain(rec.counties) && made.length === list.length &&
        made.every(function (id) { return list.indexOf(id) >= 0; }) ? rec.counties : null
    };
  }
  function claims(s) {
    return (Array.isArray(saved(s).claims) ? saved(s).claims : []).filter(function (claim) {
      var c = plain(claim) && s.chars[claim.charId];
      return c && !c.dead && c.id !== s.player.charId && claim.until > s.turn && ids(claim.counties).length > 0;
    });
  }

  /* What happens to a player ruler's realm if the player continues as this
     person: the shares, or one heir and the heirs who are passed over. null
     where the custom does not decide the realm. */
  D.outlook = function (s, chosenId) {
    var numbers = D.custom(s, ME);
    if (!numbers) return null;
    var heirs = playerHeirs(s), said = will(s, heirs);
    chosenId = chosenId || heirs.length && heirs[0].charId;
    if (!chosenId || !s.chars[chosenId]) return null;
    var single = said.heirId === chosenId;
    var shares = divide(s, ME, numbers, heirs, chosenId, said.counties);
    var mine = shares && shares.filter(function (share) { return share.charId === chosenId; })[0];
    return { numbers:numbers, kingId:s.player.charId, chosenId:chosenId, single:single,
      shares:single ? null : shares, mine:single ? null : mine,
      passed:single && shares ? shares.filter(function (share) { return share !== mine; }) : [] };
  };

  /* ---------- the division ---------- */

  function realmRank(s, rid) { return Math.max(1, Math.min(3, Number(s.realms[rid].rank) || 1)); }
  function newId(s, rid) {
    var match = /^heirs_(.+)_\d+$/.exec(rid), n = 1;
    var stem = 'heirs_' + (match ? match[1] : rid) + '_';
    while (s.realms[stem + n]) n++;
    return stem + n;
  }
  function spec(s, rid, seat, rank, c) {
    var kind = ['', 'duchy', 'kingdom'][realmRank(s, rid) - 1], place = countyName(seat);
    var out = { id:newId(s, rid), capital:seat, rank:rank, liege:rid, culture:c.culture, religion:c.religion };
    if (kind) out.nameStyle = { kind:kind, place:place };
    else out.name = place;
    return out;
  }
  /* A new realm of the house keeps the parent's government and laws. */
  function inheritRule(s, rid, realmId) {
    var identity = FB.political.governingIdentity(s, rid);
    if (!identity) return;
    FB.authoritySetGovernment(s, realmId, identity.formId);
    if (identity.declared) FB.authoritySetIdentity(s, realmId, identity);
  }
  // Colors of the same family that can still be told apart on the map.
  function shade(color, i) {
    var part = /^#(..)(..)(..)$/.exec(color || '');
    if (!part) return color;
    return '#' + [[2,3,1],[3,1,2],[2,1,3],[1,3,2],[3,2,1]][(i - 1) % 5].map(function (n) { return part[n]; }).join('');
  }
  function truce(s, a, b, until) {
    s.truces = s.truces || {};
    var key = JSON.stringify([a, b].sort());
    s.truces[key] = Math.max(Number(s.truces[key]) || 0, until);
  }
  function shareTruces(s, rid, realmIds) {
    Object.keys(s.truces || {}).forEach(function (key) {
      var pair = JSON.parse(key), at = pair.indexOf(rid), until = s.truces[key];
      if (at >= 0 && until > s.turn) realmIds.forEach(function (id) {
        if (pair[1 - at] !== id) truce(s, pair[1 - at], id, until);
      });
    });
  }
  /* The same enemy fights on against the heir who holds the county fought
     over. Only what lies in that share is still fought for. */
  function moveWar(s, rid, war, realmId) {
    var attacker = war.attacker, next = JSON.parse(JSON.stringify(war));
    if (attacker === realmId || FB.ordinaryWarBetween(s, attacker, realmId)) return;
    function here(pid) { return s.owner[pid] === realmId; }
    function aim(one) { if (one && one.enemy === rid) one.enemy = realmId; return one; }
    var objectives = (next.objectives || []).filter(function (one) { return here(one.target); }).map(aim), occupations = {};
    Object.keys(next.occupations || {}).filter(here).forEach(function (pid) { occupations[pid] = next.occupations[pid]; });
    if (rid !== ME) {
      FB.remapWarRealm(s, rid, realmId, war.id);
      war.objectives = objectives; war.occupations = occupations;
      (s.armies || []).forEach(function (army) {
        if (army.realm === rid && army.warId === war.id) { army.warId = null; army.path = []; army.goal = null; army.huntPrey = null; }
      });
      return;
    }
    // The player's own war closes first, with its camp and focus.
    FB.settleOrdinaryWar(s, war.id, 'invalid');
    FB.registerOrdinaryWar(s, attacker, { enemy:realmId, target:next.target, casus:aim(next.casus), objectives:objectives,
      occupations:occupations, years:next.years, seasons:next.seasons, startedTurn:next.startedTurn,
      wins:next.losses, losses:next.wins, legacy:false });
  }
  /* Offices and homes in land that changed hands answer to the new lord. */
  function landMoved(s, moved, serfBefore) {
    var p = s.player, mine = s.realms[ME], home = moved[p.provinceId];
    if (mine && mine.alive) {
      if ((mine.liege || null) !== (p.liege || null)) FB.changePlayerLiege(s, mine.liege, 'realm:division');
    } else if (home && FB.station.isBaron(p, s)) FB.changePlayerLiege(s, s.holder[p.provinceId], 'realm:division');
    FB.invalidateGuildMonopolies(s);
    FB.castellanyValidate(s, false);
    Object.keys(moved).forEach(function (pid) {
      if (moved[pid] !== s.owner[pid]) FB.papacyProvinceTransferred(s, pid, moved[pid], s.owner[pid]);
    });
    if (home) FB.syncHomeCountyLord(s);
    if (serfBefore) FB.noteSerfHomeTransition(s, 'county_transfer', serfBefore, FB.serfHomeAuthority(s));
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
  }
  function serfHome(s, counties) {
    var tenure = FB.activeSerfTenure(s);
    return tenure && counties.indexOf(tenure.provinceId) >= 0 ? FB.serfHomeAuthority(s) : null;
  }

  /* Gives every other heir a share of the old crown rid. holderId is the heir
     who has that crown now. Land that cannot be given stays with it. Returns
     the new kingdoms as { charId, realmId }. */
  function apply(s, rid, shares, holderId, numbers) {
    var crown = s.realms[rid], rank = realmRank(s, rid), capital = crown.capital, done = [], moved = {}, last = null;
    var held = FB.realmHeldCounties(s, rid).length, wars = FB.realmWars(s, rid).filter(function (war) {
      return war.defender === rid && war.target;
    });
    var purse = rid !== ME || FB.treasurySeparated(s, rid) ? FB.treasuryAvailable(s, rid) : 0;
    var serfBefore = serfHome(s, [].concat.apply([], shares.map(function (share) { return share.counties; })));
    shares.forEach(function (share) {
      var c = s.chars[share.charId];
      if (!c || c.dead || c.id === holderId) return;
      // A player's capital goes last, so the home moves once, to land they keep.
      var waits = rid === ME && share.counties.indexOf(capital) >= 0 && holds(s, rid, capital);
      var counties = share.counties.filter(function (pid) { return s.owner[pid] === rid && !(waits && pid === capital); });
      var direct = share.counties.filter(function (pid) { return holds(s, rid, pid); }).length;
      var sub = share.sub && s.realms[share.sub], realmId = null;
      if (!FB.royalRegionQuote(s, rid, counties, true)) return;
      if (sub && sub.alive && sub.liege === rid) {
        if (FB.grantRoyalRegion(s, rid, sub.id, counties, true)) realmId = sub.id;
      } else if (!FB.isReigningRealmRuler(s, c)) {
        var made = D.seat(s, spec(s, rid, share.seat, rank, c), c.id, counties, true);
        if (made) realmId = made.id;
        if (made) inheritRule(s, rid, made.id);
      }
      if (!realmId || !D.release(s, rid, [realmId], true)) return;
      var realm = s.realms[realmId], due = held ? purse * direct / held : 0;
      if (!sub) due -= FB.treasuryAvailable(s, realmId);
      if (purse && due > 0) FB.treasuryTransfer(s, rid, realmId, due);
      realm.rank = Math.max(realm.rank, rank);
      realm.aggression = rid === ME ? 1 : crown.aggression;
      realm.color = shade(crown.color, done.length + 1);
      counties.forEach(function (pid) { moved[pid] = rid; });
      if (waits) last = realmId;
      FB.noteLifeAccession(s, c, FB.realmRulerTitleSnapshot(s, realm, c));
      done.push({ charId:c.id, realmId:realmId, seat:share.seat });
    });
    if (!done.length) return done;
    if (last) {
      FB.transferProvince(s, capital, last);
      s.realms[last].capital = capital;
    }
    var made = done.map(function (entry) { return entry.realmId; });
    FB.invalidateRealmCache();
    wars.forEach(function (war) {
      if (war.status === 'active' && made.indexOf(s.owner[war.target]) >= 0) moveWar(s, rid, war, s.owner[war.target]);
    });
    FB.assignCampaignHosts(s);
    shareTruces(s, rid, made);
    [rid].concat(made).forEach(function (a, i, list) {
      list.slice(i + 1).forEach(function (b) { if (numbers.truceDays) truce(s, a, b, s.turn + numbers.truceDays); });
    });
    landMoved(s, moved, serfBefore);
    return done;
  }
  function tell(s, rid, late, done) {
    var realm = s.realms[rid], first = rid === ME ? king(s) : realm.ruler;
    FB.news(s, FB.msg('news.realm.divided', '👑 The kingdom of {ruler} is divided between the heirs: {heirs}.', {
      ruler:late,
      heirs:join([first.name + ' (' + countyName(realm.capital) + ')'].concat(done.map(function (entry) {
        return s.chars[entry.charId].name + ' (' + countyName(entry.seat) + ')';
      })))
    }));
  }

  /* A player ruler's death or handover. js/main.js reads the outlook before
     the heir takes over and settles it here afterwards. */
  D.settle = function (s, outlook) {
    var late = s.chars[outlook.kingId], numbers = outlook.numbers, left = claims(s);
    if (outlook.passed.length && numbers.claimYears) outlook.passed.forEach(function (share) {
      left.push({ charId:share.charId, counties:share.counties, until:s.turn + numbers.claimYears * YEAR,
        chance:numbers.claimChance, support:numbers.claimSupport });
    });
    if (left.length) s.realmDivision = { claims:left };
    else delete s.realmDivision;
    var realm = s.realms[ME];
    if (!outlook.shares || !realm || !realm.alive || realm.liege) return [];
    var done = apply(s, ME, outlook.shares, outlook.chosenId, numbers);
    if (done.length) {
      FB.notePlayerStatus(s);
      tell(s, ME, late ? FB.fullName(late) : '', done);
    }
    return done;
  };

  var advance = FB.advanceRealmSuccession;
  FB.advanceRealmSuccession = function (s, rid, opts) {
    var cause = opts && opts.cause || 'death', usual = !(opts && opts.repair) && (cause === 'death' || cause === 'abdication');
    var numbers = usual && rid !== ME ? D.custom(s, rid) : null;
    if (!numbers) return advance.apply(FB, arguments);
    FB.refreshRealmSuccession(s, rid);
    var late = s.realms[rid].ruler.name, shares = divide(s, rid, numbers, courtHeirs(s, rid));
    (shares || []).forEach(function (share) {
      var c = s.chars[share.charId] || FB.materializeRoyalMember(s, rid, share.memberId);
      share.charId = c ? c.id : null;
    });
    var heir = advance.apply(FB, arguments);
    if (!heir || !shares || heir.id !== shares[0].memberId) return heir;
    // A player who inherits joins the realm to their own.
    var crown = s.realms[rid].alive ? rid : ME, court = s.realms[rid].succession;
    var done = apply(s, crown, shares, heir.charId, numbers);
    if (!done.length) return heir;
    // Nobody waits to inherit a second share of the same realm.
    var gone = shares.filter(function (share) {
      return done.some(function (entry) { return entry.charId === share.charId; });
    }).map(function (share) { return share.memberId; });
    [court.order, court.dynasticOrder].forEach(function (list) {
      if (Array.isArray(list)) gone.forEach(function (id) { if (list.indexOf(id) >= 0) list.splice(list.indexOf(id), 1); });
    });
    if (crown !== ME) FB.refreshRealmSuccession(s, crown);
    tell(s, crown, late, done);
    done.forEach(function (entry) {
      if (entry.charId === s.player.charId) FB.absorbRealm(s, entry.realmId, king(s));
    });
    return heir;
  };

  /* ---------- decisions of a living player ruler ---------- */

  function blocked(text) { return { ok:false, blocker:text }; }
  function notHere() { return blocked(FB.T('Your realm does not divide its land between heirs.')); }

  /* Everything the review sheet shows. null where the custom does not apply. */
  D.review = function (s) {
    var numbers = D.custom(s, ME);
    if (!numbers) return null;
    var heirs = playerHeirs(s), said = will(s, heirs);
    var shares = divide(s, ME, numbers, heirs, null, said.counties);
    return { numbers:numbers, heirs:heirIds(heirs), shares:shares, singleId:said.heirId, set:!!said.counties && !!shares,
      land:units(s, ME).map(function (unit) {
        return { id:unit.id, counties:unit.counties, vassal:unit.vassal || null,
          fixed:unit.id === s.realms[ME].capital || heirs.some(function (h) { return !!h.sub && h.sub === unit.vassal; }),
          charId:(shares || []).filter(function (share) { return share.counties.indexOf(unit.id) >= 0; })
            .map(function (share) { return share.charId; })[0] || null };
      }), claims:claims(s) };
  };

  /* choices maps each piece of land in the review to an heir. */
  D.quoteShares = function (s, choices) {
    var view = D.review(s), given = {}, count = {}, direct = {};
    if (!view) return notHere();
    if (!view.shares || view.shares.length < view.heirs.length)
      return blocked(FB.T('The realm is too small to give every heir a share.'));
    view.land.forEach(function (unit) {
      var id = unit.fixed ? unit.charId : choices[unit.id];
      if (view.heirs.indexOf(id) < 0) id = unit.charId;
      unit.counties.forEach(function (pid) { given[pid] = id; });
      count[id] = (count[id] || 0) + unit.counties.length;
      if (!unit.vassal || unit.fixed) direct[id] = true;
    });
    var short = view.heirs.filter(function (id) { return (count[id] || 0) < view.numbers.minCounties; })[0];
    if (short) return blocked(FB.T('{name} needs at least {n} counties.', { name:s.chars[short].name, n:view.numbers.minCounties }));
    var seatless = view.heirs.filter(function (id) { return !direct[id]; })[0];
    if (seatless) return blocked(FB.T('{name} needs a county you hold yourself as a seat.', { name:s.chars[seatless].name }));
    return { ok:true, heirs:view.heirs, counties:given };
  };
  D.setShares = function (s, choices) {
    var quote = D.quoteShares(s, choices);
    if (!quote.ok) return quote;
    var rec = record(s);
    rec.heirs = quote.heirs; rec.counties = quote.counties;
    return quote;
  };
  D.clearShares = function (s) {
    var rec = record(s);
    delete rec.heirs; delete rec.counties;
  };

  /* A grown heir rules the share now, under the ruler. */
  D.quoteKingdom = function (s, charId) {
    var view = D.review(s), c = s.chars[charId];
    if (!view) return notHere();
    var share = (view.shares || []).filter(function (one) { return one.charId === charId; })[0];
    if (view.singleId) return blocked(FB.T('You have named a single heir.'));
    if (!share) return blocked(FB.T('This heir has no share.'));
    if (share.sub) return blocked(FB.T('{name} already rules a kingdom under you.', { name:c.name }));
    if (share.counties.indexOf(s.realms[ME].capital) >= 0) return blocked(FB.T('The heir who gets your capital has to wait for it.'));
    if (FB.ageOf(c, s.date.year) < ADULT) return blocked(FB.T('{name} must be at least {age} years old.', { name:c.name, age:ADULT }));
    if (FB.isRealmAtWar(s, ME)) return blocked(FB.T('You must be at peace.'));
    if (FB.isReigningRealmRuler(s, c) || !FB.royalRegionQuote(s, ME, share.counties))
      return blocked(FB.T('This land cannot be given now.'));
    return { ok:true, charId:charId, counties:share.counties, direct:share.direct, seat:share.seat };
  };
  D.giveKingdom = function (s, charId) {
    var quote = D.quoteKingdom(s, charId), c = s.chars[charId], moved = {};
    if (!quote.ok) return quote;
    var realm = D.seat(s, spec(s, ME, quote.seat, Math.max(1, realmRank(s, ME) - 1), c), charId, quote.counties);
    if (!realm) return blocked(FB.T('This land cannot be given now.'));
    inheritRule(s, ME, realm.id);
    quote.counties.forEach(function (pid) { moved[pid] = ME; });
    landMoved(s, moved, null);
    FB.news(s, FB.msg('news.realm.heir_kingdom', '👑 {name} now rules {county} and its lands under you.',
      { name:c.name, county:countyName(quote.seat) }));
    return Object.assign({ realmId:realm.id }, quote);
  };

  /* One heir takes the whole realm. The others keep a claim. */
  D.quoteSingle = function (s, charId) {
    var view = D.review(s);
    if (!view) return notHere();
    if (view.heirs.indexOf(charId) < 0) return blocked(FB.T('This heir has no share.'));
    if (view.singleId === charId) return blocked(FB.T('This is already your only heir.'));
    if (!view.shares) return blocked(FB.T('The whole realm already goes to one heir.'));
    if (s.player.prestige < view.numbers.prestige)
      return blocked(FB.T('You need {n} prestige.', { n:view.numbers.prestige }));
    return { ok:true, charId:charId, prestige:view.numbers.prestige, support:view.numbers.support,
      counties:FB.realmHeldCounties(s, ME).slice(), years:view.numbers.claimYears,
      passed:view.shares.filter(function (share) { return share.charId !== charId; }).map(function (share) { return share.charId; }) };
  };
  D.nameSingle = function (s, charId) {
    var quote = D.quoteSingle(s, charId);
    if (!quote.ok) return quote;
    s.player.prestige -= quote.prestige;
    quote.counties.forEach(function (pid) { FB.adjustCountySupport(s, pid, -quote.support); });
    record(s).heirId = charId;
    FB.news(s, FB.msg('news.realm.single_heir', '👑 You name {name} as the only heir to the realm.', { name:s.chars[charId].name }));
    return quote;
  };
  D.clearSingle = function (s) { delete record(s).heirId; };

  /* ---------- claims ---------- */

  function rise(s, claim) {
    var c = s.chars[claim.charId], realm = s.realms[ME], own = ruled(s, c);
    if (own && s.realms[own].liege !== ME || FB.ageOf(c, s.date.year) < ADULT) return false;
    var land = claim.counties.filter(function (pid) { return s.owner[pid] === ME; });
    if (!land.length || sum(land.map(function (pid) { return FB.countyPopularSupport(s, pid); })) / land.length >= claim.support ||
        !FB.chance(claim.chance)) return false;
    if (!own) {
      // Only whole pieces of land can follow, and never the capital.
      var counties = [], seat = null;
      units(s, ME).forEach(function (unit) {
        if (unit.id === realm.capital || unit.counties.some(function (pid) { return land.indexOf(pid) < 0; })) return;
        counties = counties.concat(unit.counties);
        if (unit.direct) seat = seat || unit.id;
      });
      var made = seat && D.seat(s, spec(s, ME, seat, Math.max(1, realmRank(s, ME) - 1), c), c.id, counties);
      if (!made) return false;
      inheritRule(s, ME, made.id);
      var moved = {};
      counties.forEach(function (pid) { moved[pid] = ME; });
      landMoved(s, moved, null);
      own = made.id;
    }
    FB.news(s, FB.msg('news.realm.heir_claim', '⚔ {name} claims a share of the realm and rises against you in {county}.',
      { name:c.name, county:countyName(s.realms[own].capital) }));
    return FB.vassalRises(s, own, c.id);
  }
  /* Once a year a passed over heir may fight for the lost share, while the
     realm is at peace and support there is low. */
  D.year = function (s) {
    if (!Array.isArray(saved(s).claims)) return;
    var realm = s.realms[ME], left = claims(s);
    if (realm && realm.alive && !realm.liege && !FB.isRealmAtWar(s, ME)) {
      for (var i = 0; i < left.length; i++) if (rise(s, left[i])) { left.splice(i, 1); break; }
    }
    if (left.length) s.realmDivision.claims = left;
    else delete s.realmDivision.claims;
  };
  var worldYear = FB.worldTick;
  FB.worldTick = function (s) {
    var result = worldYear.apply(FB, arguments);
    D.year(s);
    return result;
  };
})();
