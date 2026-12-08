/* Court changes. A court that gets a new official religion changes over years,
   in the steps that FBDATA.courtChanges (data/court_changes.js) gives for the
   old and the new family of religions. While it changes, the laws and listed
   systems move one step at a time, and both religions lead to lordship until
   the last step begins. Nobody loses a rank, land, office or contract.

   Saved in s.courtChanges[realm id], only while that court is changing:
     rowId, fromFaithId, toFaithId
     stage      how many steps are finished
     days       days spent in the present step
     direction  1 toward the new religion, -1 back to the old one
     since      turn of the last start or turn
     turn       turn up to which days are counted
     haltUntil  the change stands still until this turn
     pace       the player's paid pace for the present step
   A record whose row is gone or has fewer steps reads as no change. Reading
   draws no random number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var C = FB.courtChanges = {};
  var YEAR = 360, ME = 'player';
  // A row uses any of these steps, in this order.
  var KINDS = { clergy:1, dues:1, laws:1, grants:1, offices:1 };
  var KIND_IDS = Object.keys(KINDS), LAWS = KIND_IDS[2], GRANTS = KIND_IDS[3];
  var PACES = { fast:1, slow:1 };

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function overlaps(a, b) { return a.some(function (id) { return b.indexOf(id) >= 0; }); }
  function table() { return FBDATA.courtChanges || {}; }
  function get(s, rid) {
    var rec = rid && s && own(s.courtChanges, rid) ? s.courtChanges[rid] : null;
    var row = rec && own(table(), rec.rowId) ? table()[rec.rowId] : null;
    return row && rec.stage < row.stages.length ? { id:rid, rec:rec, row:row } : null;
  }
  function drop(s, rid) {
    if (!s.courtChanges) return;
    delete s.courtChanges[rid];
    if (!Object.keys(s.courtChanges).length) delete s.courtChanges;
  }
  function last(c) { return c.row.stages.length - 1; }
  function length(c, index) { return c.row.stages[index].years * YEAR; }
  function person(s, rid) {
    return rid === ME ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s, rid);
  }

  /* ---------- sides ---------- */

  // 1 for the first test alone, -1 for the second alone, 0 for both or neither.
  function only(a, b) { return a === b ? 0 : a ? 1 : -1; }
  function related(s, a, b) { return overlaps(FB.faithLineage(a, s), FB.faithLineage(b, s)); }
  /* 1 for a follower of the new religion, -1 for the old one, 0 for neither.
     The exact religion answers first, then its communion, then its family. */
  function sideOf(s, rec, faith) {
    if (!faith) return 0;
    if (faith === rec.toFaithId || faith === rec.fromFaithId) return faith === rec.toFaithId ? 1 : -1;
    return only(FB.faithInFold(s, faith, rec.toFaithId), FB.faithInFold(s, faith, rec.fromFaithId)) ||
      only(related(s, faith, rec.toFaithId), related(s, faith, rec.fromFaithId));
  }
  /* The row for one pair of religions. The highest priority wins, and the
     earlier row wins a tie. */
  function choose(s, from, to, takeover) {
    if (!from || !to || FB.faithInFold(s, from, to)) return null;
    var rows = table(), old = FB.faithLineage(from, s), next = FB.faithLineage(to, s);
    return Object.keys(rows).reduce(function (best, id) {
      var row = rows[id];
      if (takeover && row.conversionOnly || !overlaps(row.to, next) ||
          (row.from ? !overlaps(row.from, old) : overlaps(row.to, old))) return best;
      return !best || row.priority > rows[best].priority ? id : best;
    }, null);
  }

  /* ---------- news ---------- */

  // The player's own court and the courts above the household.
  function near(s, rid) {
    var p = s.player || {};
    return rid === ME || [p.liege, s.holder && s.holder[p.provinceId] || s.owner[p.provinceId]].some(function (start) {
      return !!start && FB.liegeChain(s, start).indexOf(rid) >= 0;
    });
  }
  function years(days) { return Math.max(1, Math.round(days / YEAR)); }
  function faithParam(id) { return { $data:'religion', id:id }; }
  var NEWS = {
    begins:function (p) { return FB.msg('news.court_change.begins', 'The court of {realm} begins to change from {old} to {faith}. This will take about {years} years.', p); },
    clergy:function (p) { return FB.msg('news.court_change.clergy', 'Clergy of {faith} now serve the court of {realm}.', p); },
    dues:function (p) { return FB.msg('news.court_change.dues', 'Dues in {realm} now support the clergy of {faith}.', p); },
    laws:function (p) { return FB.msg('news.court_change.laws', 'Where religion sets the law, the judges of {realm} now follow {faith}.', p); },
    grants:function (p) { return FB.msg('news.court_change.grants', 'Followers of {faith} now come first when {realm} makes new grants.', p); },
    offices:function (p) { return FB.msg('news.court_change.offices', 'New offices in {realm} now go to followers of {faith}.', p); },
    closing:function (p) { return FB.msg('news.court_change.closing', 'In {realm}, the customs of {old} no longer lead to new lordships. Every lordship already held stays.', p); },
    done:function (p) { return FB.msg('news.court_change.done', 'The court of {realm} now follows {faith} in full. Lands, ranks and offices already held stay.', p); },
    back:function (p) { return FB.msg('news.court_change.back', 'The court of {realm} turns back to {old}.', p); },
    again:function (p) { return FB.msg('news.court_change.again', 'The court of {realm} moves toward {faith} again.', p); },
    undone:function (p) { return FB.msg('news.court_change.undone', 'The court of {realm} has returned to {old} in full.', p); },
    warStops:function (p) { return FB.msg('news.court_change.war_stops', 'After a lost war, {realm} stops changing toward {faith} for now.', p); },
    warTurns:function (p) { return FB.msg('news.court_change.war_turns', 'After a lost war, the court of {realm} returns to {old}.', p); },
    revoltStops:function (p) { return FB.msg('news.court_change.revolt_stops', 'Revolt stops the change toward {faith} in {realm} for now.', p); },
    revoltTurns:function (p) { return FB.msg('news.court_change.revolt_turns', 'Revolt forces the court of {realm} to return to {old}.', p); }
  };
  function tell(s, c, id) {
    if (!near(s, c.id)) return;
    var total = c.row.stages.reduce(function (sum, stage, i) { return sum + length(c, i); }, 0);
    FB.news(s, NEWS[id]({ realm:FB.realmNameParam(s, c.id), old:faithParam(c.rec.fromFaithId),
      faith:faithParam(c.rec.toFaithId), years:years(total) }));
  }

  /* ---------- time ---------- */

  function speed(c) {
    var rule = c.rec.direction > 0 && c.rec.pace && c.row.pace && c.row.pace[c.rec.pace];
    return rule ? rule.speed : 1;
  }
  // The days to add since the record was last counted. Halted days add none.
  function elapsed(s, c) {
    return Math.round(Math.max(0, s.turn - Math.max(c.rec.turn, c.rec.haltUntil || 0)) * speed(c));
  }
  /* Count the time up to today, inside the present step. Call this before
     anything that changes the direction, the pace or a halt. */
  function settle(s, c) {
    var rec = c.rec;
    rec.days = FB.clamp(rec.days + rec.direction * elapsed(s, c), 0, length(c, rec.stage));
    rec.turn = s.turn;
    if (rec.haltUntil <= s.turn) delete rec.haltUntil;
  }
  function share(s, rec, pid, side) {
    var total = 0, count = 0;
    FB.countyCommunities(s, pid).forEach(function (row) {
      total += row.count;
      if (sideOf(s, rec, row.religion) === side) count += row.count;
    });
    return total ? count / total : 0;
  }
  // A finished step moves support in the ruler's counties. An undone one moves it back.
  function shiftSupport(s, c, stage, sign) {
    var by = stage.support;
    if (by) FB.realmHeldCounties(s, c.id).forEach(function (pid) {
      var change = Math.round((by.old || 0) * share(s, c.rec, pid, -1) + (by.new || 0) * share(s, c.rec, pid, 1));
      if (change) FB.adjustCountySupport(s, pid, sign * change);
    });
  }
  /* Once new grants follow the new religion, the grown kin of an AI ruler
     accept it too. Devout kin and the player's household decide for
     themselves, so an heir of the old religion can still turn the court. */
  function kinFollow(s, c) {
    var line = s.realms[c.id].succession, members = line && line.members || {};
    if (c.id === ME) return;
    var me = s.player && s.chars[s.player.charId], home = me ? FB.householdMembers(s) : [];
    Object.keys(members).forEach(function (id) {
      var kin = s.chars[members[id].charId];
      if (kin && !kin.dead && home.indexOf(kin) < 0 && sideOf(s, c.rec, kin.religion) < 0 &&
          !(FB.traitMechanic(kin, 'conversionResistance', true) > 0)) kin.religion = c.rec.toFaithId;
    });
  }
  function finish(s, c) {
    var rec = c.rec, stage = c.row.stages[rec.stage], end = rec.stage === last(c);
    shiftSupport(s, c, stage, 1);
    if (stage.kind === GRANTS) kinFollow(s, c);
    if (end) {
      if (c.id !== ME) C.reform(s, C.governmentQuote(s, c.id));
      tell(s, c, 'done');
      drop(s, c.id);
      return;
    }
    rec.days -= length(c, rec.stage);
    rec.stage++;
    delete rec.pace;
    tell(s, c, rec.stage === last(c) ? 'closing' : stage.kind);
  }
  function undo(s, c) {
    var rec = c.rec;
    if (!rec.stage) {
      tell(s, c, 'undone');
      drop(s, c.id);
      return;
    }
    rec.stage--;
    shiftSupport(s, c, c.row.stages[rec.stage], -1);
    rec.days += length(c, rec.stage);
  }
  function advance(s, rid) {
    var c = get(s, rid), rec = c.rec;
    rec.days += rec.direction * elapsed(s, c);
    rec.turn = s.turn;
    if (rec.haltUntil <= s.turn) delete rec.haltUntil;
    while (own(s.courtChanges, rid) && (rec.direction > 0 ? rec.days >= length(c, rec.stage) : rec.days <= 0)) {
      if (rec.direction > 0) finish(s, c);
      else undo(s, c);
    }
  }

  /* ---------- starts and turns ---------- */

  function establish(s, rid, before, faith) {
    var g = s.authority && s.authority.governments && s.authority.governments[rid];
    if (g && g.eliteFaithId !== undefined && g.eliteFaithId === before) g.eliteFaithId = faith;
    s.realms[rid].religion = faith;
  }
  function turnTo(s, c, direction) {
    settle(s, c);
    c.rec.direction = direction;
    c.rec.since = s.turn;
    delete c.rec.haltUntil;
    delete c.rec.pace;
  }
  function name(rec, side, faith) { rec[side > 0 ? 'toFaithId' : 'fromFaithId'] = faith; }
  /* The official religion goes from one to another. Inside a running change it
     picks the direction and goes on from the present step. A third religion
     starts a change of its own. Answers whether something started or turned. */
  function change(s, rid, from, to, takeover) {
    if (!to) return false;
    var c = get(s, rid), side = c ? sideOf(s, c.rec, to) : 0;
    if (side) {
      if (side === c.rec.direction) {
        if (!takeover) {
          turnTo(s, c, side);
          name(c.rec, side, to);
        }
        return false;
      }
      turnTo(s, c, side);
      name(c.rec, side, to);
      tell(s, c, side > 0 ? 'again' : 'back');
      return true;
    }
    var rowId = choose(s, from, to, takeover);
    if (rowId || !takeover) drop(s, rid);
    if (!rowId) return false;
    if (!s.courtChanges) s.courtChanges = {};
    s.courtChanges[rid] = { rowId:rowId, fromFaithId:from, toFaithId:to, stage:0, days:0,
      direction:1, since:s.turn, turn:s.turn };
    tell(s, get(s, rid), 'begins');
    return true;
  }
  // A ruler has changed the official religion of the court.
  C.converted = function (s, rid, from, to) {
    var r = s.realms && s.realms[rid];
    return !!r && r.alive && from !== to && change(s, rid, from, to, false);
  };
  /* A new ruler has the court, whose official religion was before. The ruler's
     own religion becomes official when it starts or turns a change. Republics,
     church lands and other governments that select their leaders keep theirs. */
  C.takeover = function (s, rid, before) {
    var r = s.realms && s.realms[rid], ruler = r && r.alive && person(s, rid);
    if (!ruler || ruler.dead || !before || FB.governments.selectsLeaders(FB.governments.forRealm(s, rid).id) ||
        !change(s, rid, before, ruler.religion, true)) return false;
    establish(s, rid, before, ruler.religion);
    return true;
  };
  /* A setback returns the official religion to the old one. The ruler's own
     religion stays, and a ruling player may proclaim the new one again. */
  function forceBack(s, c) {
    var records = s.rulerFaithDecisions && s.rulerFaithDecisions.conversions;
    turnTo(s, c, -1);
    establish(s, c.id, FB.realmReligionId(s, c.id), c.rec.fromFaithId);
    if (c.id !== ME) return;
    delete s.player.realmFaithConversion;
    if (records) delete records[ME];
  }

  /* ---------- setbacks ---------- */

  function lost(w, rid) {
    if (w.attacker !== rid && w.defender !== rid) return false;
    if (w.result) return w.result === (w.attacker === rid ? 'defeat' : 'victory');
    // A player's war that ended by terms keeps only its count of battles.
    var score = w.attacker === ME || w.defender === ME ? (w.wins || 0) - (w.losses || 0) : 0;
    return rid === ME ? score < 0 : score > 0;
  }
  // The turn of the latest war this court has lost since its change last turned.
  function defeatTurn(s, c) {
    var turn = 0;
    for (var id in s.wars || {}) {
      var w = s.wars[id];
      if (w && w.endedTurn > c.rec.since && w.endedTurn > turn && lost(w, c.id)) turn = w.endedTurn;
    }
    return turn;
  }
  function setback(s, c, rule, turn, stops, turns) {
    if (rule.reverse) {
      forceBack(s, c);
      tell(s, c, turns);
      return;
    }
    var until = turn + rule.stopYears * YEAR, halt = c.rec.haltUntil || 0;
    if (until <= Math.max(halt, s.turn)) return;
    settle(s, c);
    c.rec.haltUntil = until;
    if (halt <= s.turn) tell(s, c, stops);
  }
  /* Lost wars and strong revolts, read every day while a court moves toward
     the new religion. After each start or turn a ruler has one year to settle
     a revolt before it counts. A court on its way back has nothing more to lose. */
  C.watch = function (s) {
    if (!s || !s.courtChanges) return;
    Object.keys(s.courtChanges).sort().forEach(function (rid) {
      var c = get(s, rid), r = s.realms[rid], rules = c && c.rec.direction > 0 && c.row.setbacks;
      if (!rules || !r || !r.alive) return;
      var held = rules.revolt && s.turn - c.rec.since >= YEAR ? FB.realmHeldCounties(s, rid) : [];
      var risen = held.filter(function (pid) { return !!FB.countyInOpenRevolt(s, pid); }).length;
      if (risen && risen >= held.length * rules.revolt.share) setback(s, c, rules.revolt, s.turn, 'revoltStops', 'revoltTurns');
      var turn = rules.war && c.rec.direction > 0 ? defeatTurn(s, c) : 0;
      if (turn) setback(s, c, rules.war, turn, 'warStops', 'warTurns');
    });
  };
  /* The yearly step. A step of the change only ever ends here. */
  C.year = function (s) {
    if (!s || !s.courtChanges) return;
    Object.keys(s.courtChanges).forEach(function (rid) {
      if (!s.realms[rid] || !s.realms[rid].alive) drop(s, rid);
    });
    C.watch(s);
    Object.keys(s.courtChanges || {}).sort().forEach(function (rid) {
      var c = get(s, rid), official = FB.realmReligionId(s, rid);
      if (!c) return;
      // Another rule may have set the official religion since last year.
      if (sideOf(s, c.rec, official) !== c.rec.direction)
        change(s, rid, c.rec.direction > 0 ? c.rec.toFaithId : c.rec.fromFaithId, official, false);
      if (get(s, rid)) advance(s, rid);
    });
  };

  /* ---------- readers ---------- */

  /* The second religion that still leads to lordship here: the old one until
     the last step begins, or the new one on the way back until every step is
     undone. The official religion always does. */
  C.otherFaith = function (s, rid) {
    var c = get(s, rid);
    if (!c) return null;
    return c.rec.direction > 0 ? c.rec.stage < last(c) ? c.rec.fromFaithId : null : c.rec.stage ? c.rec.toFaithId : null;
  };
  function faithAt(c, test) {
    if (!c) return null;
    for (var i = 0; i <= last(c); i++)
      if (test(c.row.stages[i])) return c.rec.stage > i ? c.rec.toFaithId : c.rec.fromFaithId;
    return null;
  }
  // The religion whose law the court follows, or null where the change says nothing.
  C.lawFaith = function (s, rid) {
    return faithAt(get(s, rid), function (stage) { return stage.kind === LAWS; });
  };
  // The religion that answers for one system of the court, or null.
  C.systemFaith = function (s, rid, system) {
    return faithAt(get(s, rid), function (stage) { return !!stage.systems && stage.systems.indexOf(system) >= 0; });
  };
  // The facts of a change that can alter a live rule.
  C.stamp = function (s, rid) {
    var c = get(s, rid);
    return c ? [c.rec.rowId, c.rec.stage, c.rec.direction, c.rec.fromFaithId, c.rec.toFaithId] : null;
  };
  /* What people can see of a court's change, or null. left is the number of
     days until it ends at the present pace, with any halt. */
  C.view = function (s, rid) {
    var c = get(s, rid);
    if (!c) return null;
    var rec = c.rec, forward = rec.direction > 0, size = length(c, rec.stage);
    var days = FB.clamp(rec.days + rec.direction * elapsed(s, c), 0, size);
    var halted = Math.max(0, (rec.haltUntil || 0) - s.turn), rest = forward ? Math.ceil((size - days) / speed(c)) : days;
    var later = 0;
    c.row.stages.forEach(function (stage, i) { if (forward ? i > rec.stage : i < rec.stage) later += length(c, i); });
    return { realmId:rid, from:rec.fromFaithId, to:rec.toFaithId, back:!forward, stage:rec.stage, last:rec.stage === last(c),
      stages:c.row.stages.map(function (stage, i) { return { kind:stage.kind, done:i < rec.stage, present:i === rec.stage }; }),
      halted:halted, stageLeft:halted + rest, left:halted + rest + later, pace:rec.pace || null, other:C.otherFaith(s, rid) };
  };
  /* Whether the player may proclaim the religion they already hold, because a
     setback took it away from their court. */
  C.mayResume = function (s, faith) {
    var c = s && s.player && get(s, ME);
    return !!c && c.rec.direction < 0 && person(s, ME).religion === faith && sideOf(s, c.rec, faith) > 0 &&
      FB.realmReligionId(s, ME) !== faith;
  };

  /* ---------- the ruling player ---------- */

  // How many new years pass before the present step ends at one speed.
  function newYears(s, left, rate) {
    var days = (4 - s.date.season) * YEAR / 4 - s.date.day + 1;
    return Math.max(0, Math.ceil((left / rate - days) / YEAR));
  }
  C.paces = function (s) {
    var c = get(s, ME);
    return Object.keys(PACES).filter(function (id) { return !!c && own(c.row.pace, id); });
  };
  /* The price of a pace for the present step. null is the ordinary pace and
     costs nothing. Every county in the ruler's own hand pays the support. */
  C.paceQuote = function (s, pace) {
    var c = get(s, ME), rule = c && pace && own(PACES, pace) && own(c.row.pace, pace) ? c.row.pace[pace] : null;
    var q = { pace:pace || null, allowed:false, reason:'', support:rule && rule.support || 0, piety:rule && rule.piety || 0,
      counties:c ? FB.realmHeldCounties(s, ME).length : 0, stageLeft:0 };
    var view = C.view(s, ME), left = view ? length(c, c.rec.stage) - FB.clamp(c.rec.days + elapsed(s, c), 0, length(c, c.rec.stage)) : 0;
    if (!view || s.player.dead || !FB.station.rulesRealm(s.player, s)) q.reason = FB.T('Only a living ruler may make this decision.');
    else if (view.back) q.reason = FB.T('The court is turning back.');
    else if (pace && !rule) q.reason = FB.T('This court cannot change at that pace.');
    else if ((pace || null) === view.pace) q.reason = FB.T('This is already the pace of your court.');
    else if (view.halted) q.reason = FB.T('The change has stopped for now.');
    else if (rule && newYears(s, left, rule.speed) === newYears(s, left, speed(c)))
      q.reason = FB.T('This step would end at the same new year.');
    else if ((Number(s.player.piety) || 0) < q.piety)
      q.reason = FB.T('Requires {needed} piety; currently {current}.', { needed:q.piety, current:Math.floor(Number(s.player.piety) || 0) });
    if (view) q.stageLeft = view.halted + Math.ceil(left / (rule ? rule.speed : 1));
    q.allowed = !q.reason;
    q.stamp = JSON.stringify([q, c && c.rec, s.turn, s.player.charId, s.player.piety]);
    return q;
  };
  C.setPace = function (s, reviewed) {
    var q = reviewed && C.paceQuote(s, reviewed.pace), c = get(s, ME);
    if (!q || !q.allowed || q.stamp !== reviewed.stamp) return false;
    settle(s, c);
    if (q.piety) s.player.piety -= q.piety;
    if (q.support) FB.realmHeldCounties(s, ME).forEach(function (pid) { FB.adjustCountySupport(s, pid, -q.support); });
    if (q.pace) c.rec.pace = q.pace;
    else delete c.rec.pace;
    return true;
  };
  /* The government this court may take in its last step, or null. The row must
     name it, the present government must declare it as a target, and the
     present court must accept it under its own rules. */
  C.governmentQuote = function (s, rid) {
    var c = get(s, rid), formId = c && c.rec.direction > 0 && c.rec.stage === last(c) ? FB.governments.forRealm(s, rid).id : null;
    var target = formId && own(c.row.governments, formId) ? c.row.governments[formId] : null;
    var option = target && FB.governments.transformationTargets(formId).filter(function (row) { return row.formId === target; })[0];
    if (!option) return null;
    var selection = FB.governmentSelection, aristocracy = FB.aristocracy, actor = FB.political.realmReference(rid);
    var forms = FBDATA.governmentForms, q = { realmId:rid, formId:target, name:option.name, way:null, quote:null };
    if (selection.state(s, rid)) {
      q.way = 'selection';
      q.quote = selection.quote(s, rid, { action:'transform', actor:actor, formId:target });
    } else if (aristocracy.state(s, rid)) {
      q.way = 'aristocracy';
      q.quote = aristocracy.conversionQuote(s, actor, rid, target);
    }
    q.allowed = q.quote ? !!q.quote.allowed : !FB.governments.selectsLeaders(formId) &&
      forms[formId].succession === forms[target].succession && !FB.governments.problems(target).length;
    q.reason = q.allowed ? '' : q.quote && q.quote.reason || FB.T('The present government cannot change into this one.');
    return q;
  };
  C.reform = function (s, reviewed) {
    var q = reviewed && C.governmentQuote(s, reviewed.realmId);
    if (!q || !q.allowed || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    return q.way === 'selection' ? !!FB.governmentSelection.apply(s, q.quote) :
      q.way ? !!FB.aristocracy.convert(s, q.quote) : !!FB.authoritySetGovernment(s, q.realmId, q.formId);
  };

  /* ---------- events ---------- */

  /* own reads the court the player rules. ruler reads the nearest changing
     court above the household. */
  var COURTS = {
    own:function (s) { return FB.station.rulesRealm(s.player, s) ? get(s, ME) : null; },
    ruler:function (s) {
      var p = s.player;
      if (!p.liege && FB.station.rulesRealm(p, s)) return null;
      var rid = FB.liegeChain(s, p.liege || s.holder[p.provinceId] || s.owner[p.provinceId]).filter(function (id) {
        return id !== ME && !!get(s, id);
      })[0];
      return rid ? get(s, rid) : null;
    }
  };
  var SIDES = { old:-1, new:1 };
  var FAITH = { type:'string', ref:{ table:'religions' }, optional:'absent' };
  FB.eventStateReaders.register({ id:'court_change', system:'authority',
    args:{ type:'object', fields:{ court:{ type:'string', enum:Object.keys(COURTS) }, from:FAITH, to:FAITH,
      side:{ type:'string', enum:Object.keys(SIDES), optional:'absent' },
      stages:{ type:'array', minItems:1, unique:true, items:{ type:'string', enum:KIND_IDS }, optional:'absent' },
      back:{ type:'boolean', optional:'absent' } } },
    read:function (s, a) {
      var c = s.courtChanges && COURTS[a.court](s);
      return !!c && (a.from === undefined || FB.faithIsA(c.rec.fromFaithId, a.from, s)) &&
        (a.to === undefined || FB.faithIsA(c.rec.toFaithId, a.to, s)) &&
        (a.side === undefined || sideOf(s, c.rec, s.chars[s.player.charId].religion) === SIDES[a.side]) &&
        (a.stages === undefined || a.stages.indexOf(c.row.stages[c.rec.stage].kind) >= 0) &&
        (a.back === undefined || c.rec.direction < 0 === a.back);
    } });

  /* ---------- rulers come and go ---------- */

  function move(s, from, to) {
    if (!own(s.courtChanges, from)) return;
    s.courtChanges[to] = s.courtChanges[from];
    delete s.courtChanges[from];
  }
  // The realm that the player is giving up, which goes on under another id.
  var leaving = null;
  function rekey(s) {
    if (!leaving || s.realms[ME] === leaving) return;
    var rid = Object.keys(s.realms).filter(function (id) { return s.realms[id] === leaving; })[0];
    if (rid) move(s, ME, rid);
  }
  function leave(s, run) {
    leaving = s.courtChanges && s.realms[ME] || null;
    try { return run(); } finally { rekey(s); leaving = null; }
  }
  var release = FB.governmentSelection.releasePlayerCourt;
  FB.governmentSelection.releasePlayerCourt = function (s) {
    var args = arguments;
    return leave(s, function () { return release.apply(FB.governmentSelection, args); });
  };
  var abdicate = FB.abdicatePlayerRealmToHeir;
  FB.abdicatePlayerRealmToHeir = function (s) {
    var args = arguments, before = FB.realmReligionId(s, ME);
    var realm = leave(s, function () { return abdicate.apply(FB, args); });
    if (realm) C.takeover(s, realm.id, before);
    return realm;
  };
  function incumbent(s, rid) {
    var line = s.realms[rid] && s.realms[rid].succession, member = line && line.members && line.members[line.rulerMemberId];
    return member && member.charId && s.chars[member.charId] || null;
  }
  /* An heir who shares the late ruler's religion brings nothing new, unless
     the court is already changing. */
  var succeed = FB.advanceRealmSuccession;
  FB.advanceRealmSuccession = function (s, rid, opts) {
    rekey(s);
    var before = FB.realmReligionId(s, rid), old = incumbent(s, rid), faith = old && old.religion;
    var result = succeed.apply(FB, arguments), heir = result && !(opts && opts.repair) && rid !== ME && person(s, rid);
    if (heir && (get(s, rid) || !faith || !FB.faithInFold(s, faith, heir.religion))) C.takeover(s, rid, before);
    return result;
  };
  var absorb = FB.absorbRealm;
  FB.absorbRealm = function (s, rid) {
    var mine = s.realms[ME] && s.realms[ME].alive ? FB.realmReligionId(s, ME) : null, theirs = FB.realmReligionId(s, rid);
    var result = absorb.apply(FB, arguments);
    if (!result) return result;
    if (!mine) move(s, rid, ME);
    else drop(s, rid);
    C.takeover(s, ME, mine || theirs);
    return result;
  };
  var assign = FB.assignRealmRulerCharacter;
  FB.assignRealmRulerCharacter = function (s, rid, charId, options) {
    var before = FB.realmReligionId(s, rid), result = assign.apply(FB, arguments);
    if (result && options && options.replaceAuthored) C.takeover(s, rid, before);
    return result;
  };
  var found = FB.foundFaith;
  FB.foundFaith = function (s) {
    var r = s && s.realms && s.realms[ME], before = r && r.alive ? FB.realmReligionId(s, ME) : null;
    var result = found.apply(FB, arguments);
    if (before) C.converted(s, ME, before, FB.realmReligionId(s, ME));
    return result;
  };
  var worldYear = FB.worldTick;
  FB.worldTick = function (s) {
    var result = worldYear.apply(FB, arguments);
    C.year(s);
    return result;
  };
  var rebellions = FB.rebellionsAfterArmies;
  FB.rebellionsAfterArmies = function (s) {
    var result = rebellions.apply(FB, arguments);
    C.watch(s);
    return result;
  };

  /* ---------- checks ---------- */

  function followsCourt(id) { return FB.systems.known(id) && !!FB.systems.subject(id).court; }
  function rowsSpec(known) {
    var id = { type:'string', pattern:'^[a-z][a-z0-9_]{0,79}$' };
    function ref(name) { return known ? Object.assign({ ref:{ table:name } }, id) : id; }
    function faiths(optional) {
      var spec = { type:'array', minItems:1, maxItems:64, unique:true, items:ref('religions') };
      if (optional) spec.optional = 'absent';
      return spec;
    }
    function number(type, min, max) { return { type:type, min:min, max:max, optional:'absent' }; }
    function setback(fields) {
      return { type:'object', optional:'absent', fields:Object.assign({ stopYears:number('integer', 1, 10),
        reverse:{ type:'boolean', value:true, optional:'absent' } }, fields),
      test:function (rule) { return own(rule, 'stopYears') !== own(rule, 'reverse'); } };
    }
    function pace(min, max) {
      return { type:'object', optional:'absent', fields:{ speed:{ type:'number', min:min, max:max },
        support:number('integer', 1, 30), piety:number('integer', 1, 2000) },
      test:function (rule) { return rule.speed !== 1 && (own(rule, 'support') || own(rule, 'piety')); } };
    }
    return { type:'object', maxProperties:128, keys:id, values:{ type:'object', fields:{
      priority:{ type:'integer', min:0, max:10000 },
      from:faiths(true), to:faiths(), conversionOnly:{ type:'boolean', value:true, optional:'absent' },
      stages:{ type:'array', minItems:2, maxItems:KIND_IDS.length, items:{ type:'object', fields:{
        kind:{ type:'string', enum:KIND_IDS }, years:{ type:'integer', min:1, max:12 },
        support:{ type:'object', optional:'absent', minProperties:1,
          fields:{ old:number('number', -30, 30), new:number('number', -30, 30) } },
        systems:{ type:'array', optional:'absent', minItems:1, maxItems:32, unique:true,
          items:{ type:'string', test:followsCourt } } } } },
      setbacks:{ type:'object', optional:'absent', minProperties:1, fields:{ war:setback(),
        revolt:setback({ share:{ type:'number', exclusiveMin:0, max:1 } }) } },
      pace:{ type:'object', optional:'absent', minProperties:1, fields:{ fast:pace(1, 4), slow:pace(0.25, 1) } },
      governments:{ type:'object', optional:'absent', minProperties:1, maxProperties:64,
        keys:ref('governmentForms'), values:ref('governmentForms') }
    }, test:function (row) {
      var systems = [], total = 0;
      var ordered = row.stages.every(function (stage, i) {
        total += stage.years;
        systems = systems.concat(stage.systems || []);
        return !i || KIND_IDS.indexOf(stage.kind) > KIND_IDS.indexOf(row.stages[i - 1].kind);
      });
      return ordered && total >= 5 && total <= 30 && systems.every(function (system, i) { return systems.indexOf(system) === i; });
    } } };
  }
  /* A bundled row may name a religion that a dated source has not published
     yet, so only a mod's own rows must name known ones. */
  C.faults = function (authored) {
    var path = 'courtChanges', faults = FB.schema.faults(table(), rowsSpec(false), path);
    return faults.length || !authored ? faults : FB.schema.faults(authored, rowsSpec(true), path);
  };
  // The path of the first bad saved record, or null.
  C.stateFault = function (s) {
    var all = s.courtChanges;
    function whole(n, min, max) { return Number.isInteger(n) && n >= min && n <= max; }
    if (all === undefined) return null;
    if (!plain(all)) return 'state.courtChanges';
    var bad = Object.keys(all).filter(function (rid) {
      var r = all[rid];
      return !plain(r) || typeof r.rowId !== 'string' || !r.rowId || r.fromFaithId === r.toFaithId ||
        !FB.faithExists(r.fromFaithId, s) || !FB.faithExists(r.toFaithId, s) ||
        !whole(r.stage, 0, KIND_IDS.length - 1) || !whole(r.days, 0, 12 * YEAR) || r.direction !== 1 && r.direction !== -1 ||
        !whole(r.since, 0, s.turn) || !whole(r.turn, r.since, s.turn) ||
        r.haltUntil !== undefined && !whole(r.haltUntil, 0, s.turn + 10 * YEAR) || r.pace !== undefined && !own(PACES, r.pace);
    })[0];
    return bad === undefined ? null : 'state.courtChanges.' + bad;
  };
})();
