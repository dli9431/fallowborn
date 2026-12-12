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
     kingdoms the divided realms their rulers still remember, written by any
              division where the ruler holds the brother_kings power (below)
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
    claimChance:{ type:'number', min:0, max:1 },
    mostKingdoms:{ type:'integer', min:2, max:100, optional:'absent' }
  } });
  var KINGS = 'brother_kings', GUARD = 'brother_guardian';
  FB.governmentPowers.register(KINGS, { numbers:{
    years:whole(1, 300), gathered:whole(1, 100), reunionPrestige:whole(0, 5000),
    standing:whole(0, 100), pactStanding:whole(-100, 100), giftGold:whole(0, 10000), warGold:whole(0, 10000),
    guardPrestige:whole(0, 5000), heirDays:whole(0, 3600), truceDays:whole(0, 7200),
    buyGold:whole(0, 10000), buyStrength:{ type:'number', min:0, max:100 },
    claimYears:whole(1, 60), claimSupport:whole(0, 100)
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

  // The realm a line of divided kingdoms began with. Their ids keep it.
  function root(rid) {
    var match = /^heirs_(.+)_\d+$/.exec(rid);
    return match ? match[1] : rid;
  }
  /* How many kingdoms this one may become. Where the custom sets a limit, the
     kingdoms that other heirs of the same old realm rule count against it. */
  function room(s, rid, numbers) {
    if (numbers.mostKingdoms === undefined) return Infinity;
    var first = root(rid), old = kingdoms(s).filter(function (m) { return isKin(m, rid); });
    return numbers.mostKingdoms - Object.keys(s.realms).filter(function (id) {
      return id !== rid && rules(s, id) && (root(id) === first || old.some(function (m) { return isKin(m, id); }));
    }).length;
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
    var most = Math.min(heirs.length, numbers.maxShares, Math.floor(total / numbers.minCounties), room(s, rid, numbers));
    for (var n = most; n > 1; n--) {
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
    var stem = 'heirs_' + root(rid) + '_', n = 1;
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
    var before = memoryOf(s, rid), held = FB.realmHeldCounties(s, rid).length, wars = FB.realmWars(s, rid).filter(function (war) {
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
    remember(s, rid, made, before);
    return done;
  }
  function tell(s, rid, late, done) {
    var realm = s.realms[rid], first = rid === ME ? king(s) : realm.ruler;
    FB.news(s, FB.msg('news.realm.divided', '👑 The {term:kingdom} of {ruler} is divided between the heirs: {heirs}.', {
      ruler:late,
      heirs:join([first.name + ' (' + countyName(realm.capital) + ')'].concat(done.map(function (entry) {
        return s.chars[entry.charId].name + ' (' + countyName(entry.seat) + ')';
      })))
    }));
  }

  /* A player ruler's death or handover. js/main.js reads the outlook before
     the heir takes over and settles it here afterwards. */
  D.settle = function (s, outlook) {
    var late = s.chars[outlook.kingId], numbers = outlook.numbers, left = claims(s), old = kingdoms(s);
    if (outlook.passed.length && numbers.claimYears) outlook.passed.forEach(function (share) {
      left.push({ charId:share.charId, counties:share.counties, until:s.turn + numbers.claimYears * YEAR,
        chance:numbers.claimChance, support:numbers.claimSupport });
    });
    delete s.realmDivision;
    if (left.length || old.length) s.realmDivision = {};
    if (left.length) s.realmDivision.claims = left;
    if (old.length) s.realmDivision.kingdoms = old;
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
    var late = s.realms[rid].ruler.name, heirs = courtHeirs(s, rid), shares = divide(s, rid, numbers, heirs);
    (shares || []).forEach(function (share) {
      var c = s.chars[share.charId] || FB.materializeRoyalMember(s, rid, share.memberId);
      share.charId = c ? c.id : null;
    });
    var heir = advance.apply(FB, arguments);
    // An heir who already ruled a part of the realm joins it to the crown.
    var part = heir && heirs.length && heir.id === heirs[0].memberId && heirs[0].sub;
    if (part && s.realms[rid].alive && alive(s, part) && s.realms[part].liege === rid) FB.absorbRoyalBranch(s, rid, part);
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
      room:room(s, ME, numbers),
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
      return blocked(view.room < view.heirs.length ? FB.T('Your family’s old realm cannot be split into that many {term:kingdom.other}.') :
        FB.T('The realm is too small to give every heir a share.'));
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

  /* A grown heir rules the share now, under the ruler. who is the heir's record
     at court or in the family, c the full character if there is one. */
  function lowerRank(s, rid) { return Math.max(1, realmRank(s, rid) - 1); }
  function earlyQuote(s, rid, share, who, c) {
    if (share.sub) return blocked(FB.T('{name} already rules a {term:kingdom} under you.', { name:who.name }));
    if (share.counties.indexOf(s.realms[rid].capital) >= 0) return blocked(FB.T('The heir who gets your capital has to wait for it.'));
    if (FB.ageOf(who, s.date.year) < ADULT) return blocked(FB.T('{name} must be at least {age} years old.', { name:who.name, age:ADULT }));
    if (FB.isRealmAtWar(s, rid)) return blocked(FB.T('You must be at peace.'));
    if (c && FB.isReigningRealmRuler(s, c) || !FB.royalRegionQuote(s, rid, share.counties))
      return blocked(FB.T('This land cannot be given now.'));
    return { ok:true, charId:share.charId, counties:share.counties, direct:share.direct, seat:share.seat };
  }
  function seatEarly(s, rid, quote, c) {
    var moved = {}, before = rid === ME ? null : serfHome(s, quote.counties);
    var realm = D.seat(s, spec(s, rid, quote.seat, lowerRank(s, rid), c), c.id, quote.counties);
    if (!realm) return null;
    inheritRule(s, rid, realm.id);
    quote.counties.forEach(function (pid) { moved[pid] = rid; });
    landMoved(s, moved, before);
    return realm;
  }
  D.quoteKingdom = function (s, charId) {
    var view = D.review(s), c = s.chars[charId];
    if (!view) return notHere();
    var share = (view.shares || []).filter(function (one) { return one.charId === charId; })[0];
    if (view.singleId) return blocked(FB.T('You have named a single heir.'));
    if (!share) return blocked(FB.T('This heir has no share.'));
    return earlyQuote(s, ME, share, c, c);
  };
  D.giveKingdom = function (s, charId) {
    var quote = D.quoteKingdom(s, charId), c = s.chars[charId];
    if (!quote.ok) return quote;
    var realm = seatEarly(s, ME, quote, c);
    if (!realm) return blocked(FB.T('This land cannot be given now.'));
    FB.news(s, FB.msg('news.realm.heir_kingdom', '👑 {name} now rules {county} and its lands under you.',
      { name:c.name, county:countyName(quote.seat) }));
    return Object.assign({ realmId:realm.id }, quote);
  };

  /* The same choice for a ruler the player does not play. seated counts the
     heirs who already rule their share, and heirs quotes the others. A vassal
     too high to serve the heir, or a ruler too low to have one, keeps the share
     from being given early. */
  D.courtShares = function (s, rid) {
    var numbers = rid === ME ? null : D.custom(s, rid);
    if (!numbers) return null;
    var family = s.realms[rid].succession, shares = divide(s, rid, numbers, courtHeirs(s, rid)) || [];
    var high = FB.realmDirectVassals(s, rid).filter(function (id) { return realmRank(s, id) >= lowerRank(s, rid); });
    return { seated:shares.filter(function (share) { return !!share.sub; }).length,
      heirs:shares.filter(function (share) { return !share.sub && share.charId !== s.player.charId; }).map(function (share) {
        var q = earlyQuote(s, rid, share, family.members[share.memberId], s.chars[share.charId]);
        if (q.ok && (realmRank(s, rid) < 2 || high.some(function (id) { return share.counties.indexOf(s.realms[id].capital) >= 0; })))
          q = blocked(FB.T('This land cannot be given now.'));
        return Object.assign(q, { memberId:share.memberId });
      }) };
  };
  D.giveCourtShare = function (s, rid, memberId) {
    var view = D.courtShares(s, rid);
    var quote = view && view.heirs.filter(function (one) { return one.memberId === memberId; })[0];
    if (!quote || !quote.ok) return quote || notHere();
    var c = FB.materializeRoyalMember(s, rid, memberId), late = ruler(s, rid).name;
    var realm = c && !FB.isReigningRealmRuler(s, c) && seatEarly(s, rid, quote, c);
    if (!realm) return blocked(FB.T('This land cannot be given now.'));
    if (FB.game.observe || rid === FB.playerRealmId(s)) FB.news(s, FB.msg('news.realm.court_heir_kingdom',
      '👑 {ruler} lets {name} rule {county} and its lands.', { ruler:late, name:c.name, county:countyName(quote.seat) }));
    return Object.assign({ realmId:realm.id }, quote, { charId:c.id });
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

  /* Whether a relative is free to take up arms: no office in the church, and no
     realm outside the player's. */
  D.mayRise = function (s, c) { return mayShare(s, ME, c); };
  /* The realm a rebel fights from: the one they rule under the player, or a new
     one in this land. Only whole pieces of land can follow, and never the
     capital. null if no land can. */
  D.rebelRealm = function (s, c, land) {
    var own = ruled(s, c), counties = [], seat = null;
    if (own) return s.realms[own].liege === ME ? own : null;
    units(s, ME).forEach(function (unit) {
      if (unit.id === s.realms[ME].capital || unit.counties.some(function (pid) { return land.indexOf(pid) < 0; })) return;
      counties = counties.concat(unit.counties);
      if (unit.direct) seat = seat || unit.id;
    });
    var made = seat && D.seat(s, spec(s, ME, seat, Math.max(1, realmRank(s, ME) - 1), c), c.id, counties);
    if (!made) return null;
    inheritRule(s, ME, made.id);
    var moved = {};
    counties.forEach(function (pid) { moved[pid] = ME; });
    landMoved(s, moved, null);
    return made.id;
  };
  function rise(s, claim) {
    var c = s.chars[claim.charId], own = ruled(s, c);
    if (own && s.realms[own].liege !== ME || FB.ageOf(c, s.date.year) < ADULT) return false;
    var land = claim.counties.filter(function (pid) { return s.owner[pid] === ME; });
    if (!land.length || sum(land.map(function (pid) { return FB.countyPopularSupport(s, pid); })) / land.length >= claim.support ||
        !FB.chance(claim.chance)) return false;
    own = D.rebelRealm(s, c, land);
    if (!own) return false;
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

  /* ---------- rulers who share a divided realm ----------

     Where the late ruler held the brother_kings power, the heirs remember the
     realm they divided. Everything they can do about each other uses the
     ordinary alliances, truces, vassals and wars. A claim, or a war that a pact
     partner is fighting, only gives a just cause (D.warRights, js/wars.js).

     Saved for each divided realm in s.realmDivision.kingdoms:
       name, nameStyle, titleKind, titleId, color   what the old realm was called
       until   when it is forgotten
       terms   the power's numbers on the day of the division
       lines   one for each heir: the counties of the share, and the realms that
               line rules (a share can be divided again)
       kings   the last ruler seen in each realm: gen, id
       open    a realm with a new ruler: until, and done, the realms that have
               accepted that ruler
       claims  by, on, until */

  function kingdoms(s) {
    return plain(s.realmDivision) && Array.isArray(s.realmDivision.kingdoms) ? s.realmDivision.kingdoms : [];
  }
  function alive(s, rid) { return !!s.realms[rid] && s.realms[rid].alive; }
  function rules(s, rid) { return alive(s, rid) && !s.realms[rid].liege; }
  function unique(list) { return list.filter(function (one, i) { return list.indexOf(one) === i; }); }
  function members(m) { return unique([].concat.apply([], m.lines.map(function (line) { return line.realms; }))); }
  function oldLand(m) { return [].concat.apply([], m.lines.map(function (line) { return line.counties; })); }
  function isKin(m, rid) { return m.lines.some(function (line) { return line.realms.indexOf(rid) >= 0; }); }
  function owned(s, counties, rid) { return counties.filter(function (pid) { return s.owner[pid] === rid; }).length; }
  function kingOf(s, rid) {
    var c = rid === ME ? king(s) : FB.realmRulerCharacterSnapshot(s, rid);
    return { gen:FB.realmRulerGeneration(s, rid), id:c ? c.id : null };
  }
  function ruler(s, rid) {
    var c = s.chars[kingOf(s, rid).id], court = s.realms[rid].ruler;
    return { name:c ? c.name : court.name,
      age:c ? FB.ageOf(c, s.date.year) : court.born === undefined ? court.age : s.date.year - court.born };
  }

  D.rulerAge = function (s, rid) { return ruler(s, rid).age; };

  /* What is remembered of a realm, read before its land is divided. */
  function memoryOf(s, rid) {
    var realm = s.realms[rid], m = { color:realm.color };
    if (realm.nameStyle) m.nameStyle = { kind:realm.nameStyle.kind, place:realm.nameStyle.place };
    else m.name = realm.name;
    if (realm.titleKind && realm.titleId) { m.titleKind = realm.titleKind; m.titleId = realm.titleId; }
    return m;
  }
  function remember(s, rid, made, m) {
    // A share that is divided again stays with the same line of the family.
    kingdoms(s).forEach(function (older) {
      if (isKin(older, rid)) made.forEach(function (id) {
        older.kings[id] = kingOf(s, id);
        older.open[id] = { until:s.turn + older.terms.heirDays, done:[] };
      });
      older.lines.forEach(function (line) {
        if (line.realms.indexOf(rid) >= 0) line.realms = line.realms.concat(made);
      });
      older.claims.filter(function (claim) { return claim.on === rid; }).forEach(function (claim) {
        made.forEach(function (id) { older.claims.push({ by:claim.by, on:id, until:claim.until }); });
      });
    });
    var power = FB.governmentPowers.get(s, rid, KINGS);
    if (!power) return;
    m.until = s.turn + power.numbers.years * YEAR;
    m.terms = JSON.parse(JSON.stringify(power.numbers));
    m.kings = {}; m.open = {}; m.claims = [];
    m.lines = [rid].concat(made).map(function (id) {
      m.kings[id] = kingOf(s, id);
      return { counties:FB.realmTerritory(s, id).slice(), realms:[id] };
    });
    if (!plain(s.realmDivision)) s.realmDivision = {};
    s.realmDivision.kingdoms = kingdoms(s).concat([m]);
  }

  /* The newest divided realm two rulers have to do with. The second may also be
     a stranger who holds some of its land. */
  function bond(s, rid, on) {
    if (rid === on || !rules(s, rid) || !rules(s, on)) return null;
    return kingdoms(s).filter(function (m) {
      return m.until > s.turn && isKin(m, rid) && (isKin(m, on) || owned(s, oldLand(m), on) > 0);
    }).pop() || null;
  }
  function pactWith(s, rid) {
    var pact = FB.allianceSnapshot(s, rid), other = pact && (pact.a === rid ? pact.b : pact.a);
    var m = other && bond(s, rid, other);
    return m && isKin(m, other) ? other : null;
  }
  function guards(s, rid, on) {
    var pact = FB.allianceSnapshot(s, rid);
    return !!pact && pact.source === GUARD && (pact.a === on || pact.b === on) && ruler(s, on).age < ADULT;
  }
  /* A new ruler this one has not accepted yet. */
  function unsettled(s, m, rid, on) {
    var open = m.open[on];
    return open && open.until > s.turn && open.done.indexOf(rid) < 0 ? open : null;
  }
  function claimOf(s, m, rid, on) {
    return m.claims.filter(function (claim) { return claim.by === rid && claim.on === on && claim.until > s.turn; })[0] || null;
  }

  /* The just causes a county gives a realm. */
  D.warRights = function (s, rid, pid) {
    var all = kingdoms(s), holder = s.owner[pid], out = [];
    if (!all.length || !holder || holder === rid) return out;
    if (all.some(function (m) { return m.until > s.turn && claimOf(s, m, rid, holder) && oldLand(m).indexOf(pid) >= 0; }))
      out.push({ id:'share:' + holder, basis:'share_claim' });
    // A partner's war opens only the counties on this realm's own border.
    var ally = pactWith(s, rid);
    if (ally && ally !== holder && FB.ordinaryWarBetween(s, ally, holder) &&
        Object.keys(FB.world.adj[pid] || {}).some(function (near) { return s.owner[near] === rid; }))
      out.push({ id:'pact:' + ally, basis:'brother_war' });
    return out;
  };

  /* ---------- what they can do about each other ---------- */

  function addPrestige(s, rid, n) {
    if (rid === ME) s.player.prestige += n;
    else s.realms[rid].prestige = (Number(s.realms[rid].prestige) || 0) + n;
  }
  function allyBlocker(s, rid, on) {
    return FB.allianceSnapshot(s, rid) ? FB.T('Your realm already has one defensive ally.') :
      FB.allianceSnapshot(s, on) ? FB.T('This realm already has one defensive ally.') :
      FB.isRealmAtWar(s, rid) || FB.isRealmAtWar(s, on) ? FB.T('Both realms must be at peace.') : '';
  }
  /* The county a pact partner can attack in a war this ruler is fighting. The
     county already fought over comes first. */
  function commonCause(s, rid, on) {
    var land = FB.realmTerritory(s, on), wars = FB.realmWars(s, rid), found = null;
    wars.some(function (war) {
      var enemy = war.attacker === rid ? war.defender : war.attacker;
      if (enemy === on || FB.ordinaryWarBetween(s, on, enemy)) return false;
      return FB.realmTerritory(s, enemy).filter(function (pid) {
        return land.some(function (mine) { return !!(FB.world.adj[mine] || {})[pid]; });
      }).sort(function (a, b) { return (b === war.target) - (a === war.target) || (a < b ? -1 : 1); }).some(function (pid) {
        var right = FB.territorialWarRights(s, on, pid).filter(function (one) { return one.basis === 'brother_war'; })[0];
        if (!right || FB.sameFaithHeadWarPolicy(s, FB.realmReligionId(s, on), enemy, pid)) return false;
        var cause = Object.assign({ enemy:enemy }, right), preview = FB.warDeclarationPreview(s, on, [cause]);
        if (preview.valid && !preview.unlawful) found = { enemy:enemy, cause:cause, preview:preview };
        return !!found;
      });
    });
    return found;
  }
  // A name for a realm that no longer stands for the whole.
  function localName(s, rid) {
    var realm = s.realms[rid], kind = ['', 'duchy', 'kingdom'][realmRank(s, rid) - 1], place = countyName(realm.capital);
    delete realm.titleKind; delete realm.titleId;
    if (!kind) realm.name = place;
    else {
      realm.nameStyle = { kind:kind, place:place };
      FB.bindRealmName(s, realm);
    }
  }
  /* A ruler gives up the crown and holds the same land as a vassal. Vassals too
     high to serve a lesser lord answer to the new one directly. */
  function submit(s, rid, on) {
    var realm = s.realms[on], land = FB.realmTerritory(s, on).slice(), moved = {}, before = serfHome(s, land);
    var rank = Math.min(realmRank(s, on), realmRank(s, rid) - 1);
    FB.realmDirectVassals(s, on).slice().forEach(function (id) { if (realmRank(s, id) >= rank) s.realms[id].liege = rid; });
    realm.rank = rank; realm.liege = rid;
    realm.favor = 20;
    delete realm.feudalContract;
    land.forEach(function (pid) { moved[pid] = on; s.owner[pid] = rid; });
    localName(s, on);
    FB.invalidateRealmCache();
    landMoved(s, moved, before);
  }

  /* quote gives null where a deed does not apply, or what it costs and brings
     and the first thing missing. run says whether it could be done. asks marks
     a deed the other ruler has to agree to, so it never binds the player. */
  var deeds = {
    pact:{ asks:true, quote:function (s, m, rid, on) {
      var now = FB.rulerRegard(s, on, rid), need = m.terms.pactStanding;
      if (!isKin(m, on) || pactWith(s, rid) === on) return null;
      return { gold:m.terms.giftGold, blocker:allyBlocker(s, rid, on) || (now < need ?
        FB.T('Requires {needed} Standing; currently {current}.', { needed:need, current:Math.round(now) }) : '') };
    }, run:function (s, m, rid, on) {
      if (!FB.formAlliance(s, rid, on, KINGS)) return false;
      FB.news(s, FB.msg('news.realm.brother_pact', '🤝 {a} and {b} make a pact. They will defend each other while both live.',
        { a:ruler(s, rid).name, b:ruler(s, on).name }));
      return true;
    } },
    war:{ asks:true, quote:function (s, m, rid, on) {
      if (pactWith(s, rid) !== on || !FB.realmWars(s, rid).length) return null;
      var busy = FB.isRealmAtWar(s, on), found = busy ? null : commonCause(s, rid, on), name = ruler(s, on).name;
      return { gold:m.terms.warGold, cause:found && found.cause, preview:found && found.preview,
        blocker:busy ? FB.T('{name} is already at war.', { name:name }) :
          found ? '' : FB.T('{name} cannot reach your enemy.', { name:name }) };
    }, run:function (s, m, rid, on, q) {
      var enemy = q.cause.enemy, mine = enemy === ME;
      var war = FB.registerOrdinaryWar(s, mine ? ME : on, { enemy:mine ? on : enemy, defending:mine, target:q.cause.target,
        legacy:false, casus:q.cause, objectives:[Object.assign({}, q.cause)] });
      if (!war) return false;
      FB.recordWarDeclaration(s, war, q.preview);
      FB.news(s, FB.msg('news.realm.brother_war', '⚔ {name} joins the war of {ally} against {enemy}.',
        { name:ruler(s, on).name, ally:ruler(s, rid).name, enemy:FB.realmNameParam(s, enemy) }));
      if (mine) FB.withOrdinaryWar(s, war.id, function () { FB.warFooting(s); FB.announcePlayerDefense(s, war); });
      return true;
    } },
    guard:{ asks:true, quote:function (s, m, rid, on) {
      var age = ruler(s, on).age;
      if (!isKin(m, on) || age >= ADULT || guards(s, rid, on)) return null;
      return { gold:m.terms.giftGold, prestige:m.terms.guardPrestige, until:s.turn + (ADULT - age) * YEAR,
        blocker:ruler(s, rid).age < ADULT ? FB.T('You must be at least {age} years old.', { age:ADULT }) : allyBlocker(s, rid, on) };
    }, run:function (s, m, rid, on, q) {
      if (!FB.formAlliance(s, rid, on, GUARD)) return false;
      truce(s, rid, on, q.until);
      m.claims = m.claims.filter(function (claim) { return claim.by !== rid || claim.on !== on; });
      if (unsettled(s, m, rid, on)) m.open[on].done.push(rid);
      FB.adjustRulerRegard(s, on, rid, m.terms.standing, 'division:guardian');
      addPrestige(s, rid, q.prestige);
      FB.news(s, FB.msg('news.realm.brother_guardian', '🛡 {name} becomes the guardian of the young ruler {ward}.',
        { name:ruler(s, rid).name, ward:ruler(s, on).name }));
      return true;
    } },
    accept:{ quote:function (s, m, rid, on) {
      return isKin(m, on) && unsettled(s, m, rid, on) ? { gold:0, days:m.terms.truceDays } : null;
    }, run:function (s, m, rid, on, q) {
      m.open[on].done.push(rid);
      if (q.days) truce(s, rid, on, s.turn + q.days);
      FB.adjustRulerRegard(s, on, rid, m.terms.standing, 'division:accepted');
      return true;
    } },
    buy:{ asks:true, quote:function (s, m, rid, on) {
      var name = ruler(s, on).name;
      if (!isKin(m, on) || !unsettled(s, m, rid, on)) return null;
      return { gold:m.terms.buyGold * FB.realmTerritory(s, on).length,
        blocker:realmRank(s, rid) < 2 ? FB.T('Your rank is too low for such a {term:vassal}.') :
          FB.isRealmAtWar(s, rid) || FB.isRealmAtWar(s, on) ? FB.T('Both realms must be at peace.') :
          FB.allianceSnapshot(s, on) ? FB.T('{name} has an ally and refuses.', { name:name }) :
          FB.realmStrength(s, rid) < m.terms.buyStrength * FB.realmStrength(s, on) ?
            FB.T('{name} refuses. You must be at least {n} times as strong.', { name:name, n:m.terms.buyStrength }) : '' };
    }, run:function (s, m, rid, on) {
      submit(s, rid, on);
      FB.news(s, FB.msg('news.realm.brother_bought', '🪙 {name} gives up the crown for gold and becomes a {term:vassal} of {lord}.',
        { name:ruler(s, on).name, lord:ruler(s, rid).name }));
      return true;
    } },
    claim:{ quote:function (s, m, rid, on) {
      var counties = owned(s, oldLand(m), on);
      if (!counties || claimOf(s, m, rid, on)) return null;
      return { gold:0, support:unsettled(s, m, rid, on) ? 0 : m.terms.claimSupport, counties:counties, years:m.terms.claimYears,
        blocker:guards(s, rid, on) ? FB.T('You are the guardian of {name}.', { name:ruler(s, on).name }) : '' };
    }, run:function (s, m, rid, on, q) {
      if (q.support) FB.realmHeldCounties(s, rid).forEach(function (pid) { FB.adjustCountySupport(s, pid, -q.support); });
      if (FB.areAlliedSnapshot(s, rid, on)) FB.breakAlliance(s, rid, on);
      FB.adjustRulerRegard(s, on, rid, -m.terms.standing, 'division:claim');
      m.claims = m.claims.filter(function (claim) { return claim.by !== rid || claim.on !== on; })
        .concat([{ by:rid, on:on, until:s.turn + q.years * YEAR }]);
      FB.news(s, FB.msg('news.realm.brother_claim', '📜 {name} claims the share of {other}.',
        { name:ruler(s, rid).name, other:ruler(s, on).name }));
      return true;
    } }
  };
  D.brotherDeeds = Object.keys(deeds);

  /* hidden marks a deed that does not apply to these two rulers now. */
  D.quoteBrother = function (s, deed, rid, on) {
    var m = bond(s, rid, on), q = m && deeds[deed].quote(s, m, rid, on);
    if (!q || deeds[deed].asks && on === ME) return Object.assign(blocked(FB.T('This cannot be done now.')), { hidden:true });
    if (!q.blocker && q.gold > FB.treasuryAvailable(s, rid)) q.blocker = FB.T('Requires {money:cost}.', { cost:q.gold });
    q.ok = !q.blocker;
    return q;
  };
  D.dealBrother = function (s, deed, rid, on) {
    var q = D.quoteBrother(s, deed, rid, on);
    if (!q.ok) return q;
    if (!deeds[deed].run(s, bond(s, rid, on), rid, on, q)) return blocked(FB.T('This cannot be done now.'));
    if (q.gold) FB.treasuryTransfer(s, rid, on, q.gold);
    return q;
  };

  function gathered(s, m, rid) {
    return m.lines.filter(function (line) {
      return owned(s, line.counties, rid) * 100 >= m.terms.gathered * line.counties.length;
    }).length;
  }
  // The old realm as a ruler would name it.
  function oldRealm(s, m, rid) {
    var realm = Object.assign({}, s.realms[rid]);
    delete realm.nameStyle;
    if (m.nameStyle) { realm.nameStyle = m.nameStyle; FB.bindRealmName(s, realm); }
    else realm.name = m.name;
    return realm;
  }
  /* The divided realms a ruler remembers, newest first, and the other rulers
     in each. A ruler is listed once. */
  D.brotherKings = function (s, rid) {
    var shown = {};
    shown[rid] = true;
    if (!rules(s, rid)) return [];
    return kingdoms(s).filter(function (m) { return m.until > s.turn && isKin(m, rid); }).reverse().map(function (m) {
      var land = oldLand(m), holders = land.map(function (pid) { return s.owner[pid]; });
      return { name:oldRealm(s, m, rid).name, until:m.until, terms:m.terms, shares:m.lines.length, gathered:gathered(s, m, rid),
        kings:unique(members(m).concat(holders)).filter(function (on) {
          var fresh = !!on && !shown[on] && rules(s, on);
          if (fresh) shown[on] = true;
          return fresh;
        }).map(function (on) {
          var claim = claimOf(s, m, rid, on), open = unsettled(s, m, rid, on), who = ruler(s, on);
          return { realmId:on, name:who.name, age:who.age, kin:isKin(m, on), counties:owned(s, land, on),
            pact:pactWith(s, rid) === on, guard:guards(s, rid, on), claim:claim ? claim.until : 0, open:open ? open.until : 0 };
        }) };
    });
  };

  /* ---------- the passing of time ---------- */

  /* Sees each new ruler once. heirId is a realm that just passed to its lawful
     heir, however distant. A realm somebody outside the family was given or
     took leaves the line. */
  function newKings(s, heirId) {
    var told = {};
    kingdoms(s).forEach(function (m) {
      members(m).forEach(function (rid) {
        if (!alive(s, rid)) return;
        var seen = m.kings[rid], now = kingOf(s, rid);
        if (seen && seen.gen === now.gen) return;
        m.kings[rid] = now;
        if (!seen) return;
        var late = s.chars[seen.id], heir = s.chars[now.id];
        if (rid !== heirId && rid !== ME && late && heir && late.dyn !== heir.dyn &&
            FB.kinshipDegreeSnapshot(s, late, heir) === 'unrelated') {
          m.lines.forEach(function (line) { line.realms = line.realms.filter(function (id) { return id !== rid; }); });
          delete m.open[rid];
          return;
        }
        m.open[rid] = { until:s.turn + m.terms.heirDays, done:[] };
        if (told[rid] || rid === ME || !rules(s, rid) || !rules(s, ME) || !isKin(m, ME)) return;
        told[rid] = true;
        FB.news(s, FB.msg('news.realm.brother_heir',
          '👑 {name} now rules {realm}, a share of your family’s old realm. For {days} days you can accept the new ruler, buy the share or claim it at no cost.',
          { name:ruler(s, rid).name, realm:FB.realmNameParam(s, rid), days:m.terms.heirDays }));
      });
    });
  }
  function reunite(s, m, rid) {
    var realm = s.realms[rid], old = oldRealm(s, m, rid).name;
    members(m).forEach(function (id) { if (id !== rid && alive(s, id) && s.realms[id].name === old) localName(s, id); });
    if (m.nameStyle) {
      realm.nameStyle = { kind:m.nameStyle.kind, place:m.nameStyle.place };
      FB.bindRealmName(s, realm);
    } else realm.name = m.name;
    if (m.titleId) { realm.titleKind = m.titleKind; realm.titleId = m.titleId; }
    if (m.color) realm.color = m.color;
    addPrestige(s, rid, m.terms.reunionPrestige);
    FB.news(s, FB.msg('news.realm.reunited', '👑 {name} holds every share of the divided realm. {realm} is one again.',
      { name:ruler(s, rid).name, realm:FB.realmNameParam(s, realm) }));
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
  }
  /* Once a season: a ruler who has gathered every share reunites the realm. It
     is forgotten in time, or when only one line of the family still rules. */
  D.season = function (s) {
    if (!kingdoms(s).length) return;
    newKings(s);
    var left = kingdoms(s).filter(function (m) {
      if (m.until <= s.turn) return false;
      var family = members(m), land = oldLand(m);
      var one = family.filter(function (rid) {
        return rules(s, rid) && gathered(s, m, rid) === m.lines.length && !land.some(function (pid) {
          return s.owner[pid] !== rid && family.indexOf(s.owner[pid]) >= 0;
        });
      })[0];
      if (one) reunite(s, m, one);
      m.claims = m.claims.filter(function (claim) { return claim.until > s.turn && rules(s, claim.by) && rules(s, claim.on); });
      Object.keys(m.open).forEach(function (rid) { if (m.open[rid].until <= s.turn || !alive(s, rid)) delete m.open[rid]; });
      return !one && m.lines.some(function (a, i) {
        return a.realms.some(function (rid) {
          return alive(s, rid) && m.lines.some(function (b, j) {
            return i !== j && b.realms.some(function (id) { return id !== rid && alive(s, id); });
          });
        });
      });
    });
    if (left.length) s.realmDivision.kingdoms = left;
    else delete s.realmDivision.kingdoms;
  };

  var warSeason = FB.playerWarTick;
  FB.playerWarTick = function (s) {
    var result = warSeason.apply(FB, arguments);
    D.season(s);
    return result;
  };
  var succeed = FB.advanceRealmSuccession;
  FB.advanceRealmSuccession = function (s, rid) {
    var heir = succeed.apply(FB, arguments);
    newKings(s, rid);
    return heir;
  };
  /* A realm that becomes the player's, or stops being the player's, keeps its
     place in the family. */
  var remap = FB.remapWarRealm;
  FB.remapWarRealm = function (s, from, to, warId) {
    var result = remap.apply(FB, arguments);
    function turn(id) { return id === from ? to : id; }
    if (!warId) kingdoms(s).forEach(function (m) {
      if (isKin(m, from) && alive(s, to)) m.kings[to] = kingOf(s, to);
      delete m.kings[from]; delete m.open[from];
      m.lines.forEach(function (line) { line.realms = unique(line.realms.map(turn)); });
      m.claims = m.claims.map(function (claim) { return { by:turn(claim.by), on:turn(claim.on), until:claim.until }; })
        .filter(function (claim) { return claim.by !== claim.on; });
    });
    return result;
  };
})();
