/* Trouble at home for a religious ruler.

   One power (data/government_powers_church.js) opens this to a realm bound to a
   religious office (js/government_ecclesiastical.js):

   church_factions. Three groups stand around the ruler: the chapter or convent,
   the townspeople of the see and the local noble families. Each has a mood. From
   time to time a group asks for something: an office, lower dues, a town charter
   or a say in who comes next. The ruler may
     grant     pay the whole price and give what was asked,
     bargain   pay part of it for a lesser answer that buys less peace,
     refuse    pay nothing and lose the group's good will,
     play      one group against another: the one asking is pleased, the other
               loses good will.
   A demand left open makes the group angrier every season. A group in a bad mood
   withholds part of the money its lands would bring. A town in a worse one shuts
   its gates, so nothing new is done in the see. A group left angry long enough
   drives the ruler out for a time.

   The ruler in exile keeps the office. Nobody else is chosen, the land and the
   office's rank stay as they were, and nothing is done in the ruler's name until
   they return. They return by a deal (what the angry group wanted, and a price),
   by an ally who restores them (the lay superior or the protector, for a fee) or
   by force (the men cost money and the outcome is a seeded chance that grows with
   the protector's men). If none of these happens the exile ends by itself when
   its time runs out. Until then the rebels keep part of the lands' money.

   Rulers the player does not play answer by themselves once a season. They grant
   what they can pay for, bargain when they can pay only part, refuse when they
   cannot, and seek their return after half the time in exile. Answering is one
   of the church rulers' seasonal choices (js/government_church_ai.js), which
   may hold it back when another choice came first that season.

   Events may please or slight a group by a bargain's gain or a slight's loss,
   and may have the town press for its charter.

   The public treasury pays and is paid. Household money is never touched. Where
   the office has a chapter among the local institutions
   (js/institutions.js), the chapter's regard for the ruler moves with the mood
   of the chapter group.

   Saved in s.churchFactions[realmId], only once something happens:
     paid     the last season settled
     groups   group id to { mood, ask, since, hush, sore, low, stage }
     charter  the turn the town was given its charter
     say      group id to the turn it was given a say
     dues     { until, cut, group } while dues are lower
     offices  how many offices were granted
     exile    { id, start, until, refuge, by, ask, failed } while the ruler is out
     exiles, returns   how often the ruler was driven out and came back
   Anything missing or out of date reads as a content group. Reading draws no
   random number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var F = FB.churchFactions = {};
  var E = FB.ecclesiasticalGovernment, P = FB.governmentPowers;
  var POWER = 'church_factions', ME = 'player', SEASON = 90;

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  function amount(max) { return { type:'number', min:0, max:max }; }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function finite(n) { return Number.isFinite(n); }
  function round(n) { return Math.round(n * 10) / 10; }
  function period(s) { return Math.floor(s.turn / SEASON); }
  function year(s, turn) { return FB.dateAtTurn(s, turn).year; }
  function place(pid) { return FB.world.byId[pid].name; }

  /* The groups. chapter moves the chapter's standing among the local
     institutions, gates is the one whose gates can shut, charter the one a town
     charter pleases for good. */
  var GROUPS = {
    chapter:{ asks:'chapterAsks', chapter:true },
    town:{ asks:'townAsks', gates:true, charter:true },
    nobles:{ asks:'noblesAsks' }
  };

  /* What can be asked. gold and prestige are the price of a full grant. stop says
     why it cannot be given now. preview adds to a quote what it would bring.
     give does it, in full or in part. lasting asks are rights that are not
     given away lightly. */
  function none() { return 0; }
  function share(value, n, full) { return round(value * (full ? 100 : n.bargainShare) / 100); }
  function duesOn(s, rec) { return !!rec && plain(rec.dues) && finite(rec.dues.until) && rec.dues.until > s.turn; }
  var ASKS = {
    office:{ lasting:false,
      gold:function (n) { return n.officeCost; }, prestige:none,
      stop:function () { return ''; },
      preview:function () {},
      give:function (s, rid, g, n, rec, full) { if (full) rec.offices = (Number(rec.offices) || 0) + 1; } },
    dues:{ lasting:false,
      gold:none, prestige:none,
      stop:function (s, rec) { return duesOn(s, rec) ? FB.T('Lower dues are in force until {year}.', { year:year(s, rec.dues.until) }) : ''; },
      preview:function (q, n, full) { q.cut = share(n.duesCut, n, full); q.seasons = n.duesSeasons; },
      give:function (s, rid, g, n, rec, full) {
        rec.dues = { until:s.turn + n.duesSeasons * SEASON, cut:share(n.duesCut, n, full), group:g };
      } },
    charter:{ lasting:true,
      gold:function (n) { return n.charterCost; }, prestige:none,
      stop:function (s, rec) { return rec && finite(rec.charter) ? FB.T('The town already has its charter.') : ''; },
      preview:function (q, n, full) { q.support = Math.round(share(n.charterSupport, n, full)); },
      give:function (s, rid, g, n, rec, full) {
        FB.adjustCountySupport(s, s.realms[rid].capital, Math.round(share(n.charterSupport, n, full)));
        if (full) rec.charter = s.turn;
      } },
    say:{ lasting:true,
      gold:none, prestige:function (n) { return n.sayPrestige; },
      stop:function (s, rec, g) { return rec && plain(rec.say) && own(rec.say, g) ? FB.T('This group already has a say.') : ''; },
      preview:function () {},
      give:function (s, rid, g, n, rec, full) {
        if (!full) return;
        if (!plain(rec.say)) rec.say = {};
        rec.say[g] = s.turn;
      } }
  };

  var asksList = { type:'array', maxItems:4, unique:true, items:{ type:'string', enum:Object.keys(ASKS) } };
  P.register(POWER, { numbers:{
    chapterAsks:asksList, townAsks:asksList, noblesAsks:asksList,
    calm:whole(0, 100), recover:whole(0, 100), askBelow:whole(0, 100), askChance:whole(0, 100),
    quiet:whole(0, 40), bargainQuiet:whole(0, 40), ignoreLoss:whole(0, 100),
    grantGain:whole(0, 100), bargainGain:whole(0, 100), playGain:whole(0, 100),
    refuseLoss:whole(0, 100), playLoss:whole(0, 100), floor:whole(0, 100),
    officeCost:amount(10000), charterCost:amount(10000), playCost:amount(10000), bargainShare:whole(0, 100),
    duesCut:whole(0, 100), duesSeasons:whole(1, 40), charterSupport:whole(0, 100), sayPrestige:whole(0, 1000),
    withholdBelow:whole(0, 100), withholdShare:whole(0, 100), gatesBelow:whole(0, 100), gatesShare:whole(0, 100),
    gateSupport:whole(0, 100), revoltBelow:whole(0, 100), revoltSeasons:whole(1, 40),
    exileSeasons:whole(1, 40), exileShare:whole(0, 100), exilePrestige:whole(0, 1000),
    dealCost:amount(10000), allyRegard:whole(-100, 100), allyFee:amount(10000),
    forceCost:amount(10000), forceBase:whole(0, 100), forceMight:amount(100), forceMax:whole(0, 100),
    forceDelay:whole(0, 40), forceSupport:whole(0, 100),
    dealMood:whole(0, 100), allyMood:whole(0, 100), forceMood:whole(0, 100), timeMood:whole(0, 100)
  }, test:function (n) {
    // Anger deepens step by step: asking, withholding, shut gates, revolt.
    return n.revoltBelow <= n.gatesBelow && n.gatesBelow <= n.withholdBelow && n.withholdBelow <= n.askBelow && n.askBelow <= n.calm;
  } });

  function numbers(s, rid) {
    var found = E.active(s, rid) && E.row(s, rid) && P.get(s, rid, POWER);
    return found ? found.numbers : null;
  }

  /* ---------- saved records ---------- */

  function record(s, rid) {
    var all = s.churchFactions, rec = plain(all) && own(all, rid) ? all[rid] : null;
    return plain(rec) ? rec : null;
  }
  function begin(s, rid) {
    if (!plain(s.churchFactions)) s.churchFactions = {};
    // What begins this season is first settled at the next one.
    return record(s, rid) || (s.churchFactions[rid] = { paid:period(s) });
  }
  function grp(rec, g) {
    var row = rec && plain(rec.groups) && own(rec.groups, g) ? rec.groups[g] : null;
    return plain(row) && finite(row.mood) ? row : null;
  }
  function group(rec, g, n) {
    if (!plain(rec.groups)) rec.groups = {};
    return grp(rec, g) || (rec.groups[g] = { mood:n.calm });
  }
  function moodOf(s, rid, g, n) { var row = grp(record(s, rid), g); return row ? row.mood : n.calm; }
  function stageOf(g, mood, n) {
    return mood < n.revoltBelow ? 4 : GROUPS[g].gates && mood < n.gatesBelow ? 3 : mood < n.withholdBelow ? 2 : mood < n.askBelow ? 1 : 0;
  }
  function voice(rec, g) {
    return !!rec && (plain(rec.say) && own(rec.say, g) || !!GROUPS[g].charter && finite(rec.charter));
  }
  /* The exile of the sitting ruler, or null. A record for a ruler who is gone
     reads as no exile. */
  function exileOf(s, rid) {
    var rec = record(s, rid), ex = rec && rec.exile;
    if (!plain(ex) || !finite(ex.until) || !finite(ex.start)) return null;
    var c = E.incumbent(s, rid);
    return c && c.id === ex.id ? ex : null;
  }
  // Keeps nothing for a realm where nothing is going on.
  function tidy(s, rid) {
    var rec = record(s, rid), n = numbers(s, rid);
    if (!plain(s.churchFactions)) return;
    if (rec && n) {
      Object.keys(plain(rec.groups) ? rec.groups : {}).forEach(function (g) {
        var row = rec.groups[g];
        if (!grp(rec, g) || !own(GROUPS, g) || row.mood === n.calm && !row.ask && !(row.hush > s.turn) && !row.sore && !row.low && !row.stage)
          delete rec.groups[g];
      });
      if (!Object.keys(plain(rec.groups) ? rec.groups : {}).length) delete rec.groups;
      if (!rec.groups && !rec.exile && !rec.dues && !rec.say && !finite(rec.charter) && !rec.offices && !rec.exiles && !rec.returns)
        delete s.churchFactions[rid];
    } else delete s.churchFactions[rid];
    if (!Object.keys(s.churchFactions).length) delete s.churchFactions;
  }

  /* ---------- who rules, what money there is ---------- */

  function lands(s, rid) {
    var row = E.row(s, rid);
    return row ? row.scope.filter(function (pid) { return E.controlled(s, rid, pid); }) : [];
  }
  /* What the lands would bring the public treasury in a season at full output,
     the part the office holds and the dues of local lords. */
  function worth(s, rid) {
    var context = {}, total = 0;
    lands(s, rid).forEach(function (pid) {
      var count = FB.settlementVisibleCount(s, pid), custom = 0, full = 0, dues = 0;
      for (var slot = 0; slot < count; slot++) {
        var fiscal = FB.settlementFiscalProjection(s, pid, slot, context), a = fiscal && fiscal.amounts;
        if (a && fiscal.holder.id === rid) {
          custom += a.gross + a.national;
          full += (a.gross + a.national) / (a.countyPenalty * a.settlementPenalty || 1);
        } else if (a) dues += a.dues;
      }
      total += Math.max(Math.max(0, custom + dues), dues + full);
    });
    return round(total);
  }
  // Takes what the public treasury has, up to the amount. Nothing is created.
  function lose(s, rid, value) {
    var take = Math.min(round(value), FB.treasuryAvailable(s, rid));
    if (take > 0) FB.treasurySpend(s, rid, take);
    return take > 0 ? take : 0;
  }
  function mandate(s, rid, leaving) {
    if (!E.controlled(s, rid)) return FB.T('This office does not hold the land.');
    if (!E.incumbent(s, rid)) return FB.T('The office is vacant. Nothing new is decided until it is filled.');
    if (!leaving && exileOf(s, rid)) return FB.T('The ruler is in exile and cannot act.');
    if (!E.recognized(s, rid)) return FB.T('The ruler must be free and recognized first.');
    return '';
  }
  function funds(s, rid, cost) {
    var reserve = E.profile(s, rid).reserve;
    return !FB.treasuryPublicAccountSnapshot(s, rid) ? FB.T('There is no public treasury.') :
      cost > 0 && FB.treasuryAvailable(s, rid) - reserve < cost ?
        FB.T('Requires {money:cost} in the public treasury above its reserve of {money:reserve}.', { cost:cost, reserve:reserve }) : '';
  }
  function playerRules(s, rid) {
    var c = E.incumbent(s, rid);
    return !!c && c.id === s.player.charId;
  }
  function prestige(s, rid, change) {
    if (!change) return;
    if (playerRules(s, rid)) s.player.prestige = Math.max(0, (Number(s.player.prestige) || 0) + change);
    else if (s.realms[rid]) s.realms[rid].prestige = Math.max(0, (Number(s.realms[rid].prestige) || 0) + change);
  }
  function enough(s, rid, cost) {
    return !(cost > 0) || (playerRules(s, rid) ? Number(s.player.prestige) || 0 : Number(s.realms[rid].prestige) || 0) >= cost;
  }
  // Other rulers' business makes no news for the player.
  function tell(s, rid, message) { if (E.localRealm(s) === rid) FB.news(s, message); }
  function personName(s, id) { return s.chars[id] ? FB.fullName(s.chars[id]) : FB.T('Unknown'); }

  /* The chapter's regard among the local institutions moves with its mood. */
  function standing(s, rid, change) {
    var r = E.row(s, rid), def = r && r.institutionId && FB.localInstitutionDefinitions(s)[r.institutionId];
    var row = def && def.chapterId && s.localInstitutions && s.localInstitutions[def.chapterId], key = 'realm:' + rid;
    if (!change || !row || !plain(row.standing)) return;
    row.standing[key] = FB.clamp((Number(row.standing[key]) || 0) + change, -100, 100);
  }
  function setMood(s, rid, row, g, value) {
    var next = FB.clamp(Math.round(value), 0, 100), change = next - row.mood;
    row.mood = next;
    if (change && GROUPS[g].chapter) standing(s, rid, Math.round(change / 2));
  }

  /* ---------- gates and exile ---------- */

  /* Why the ruler cannot act in a county now, or nothing. A town with shut gates
     stops what the ruler does in the see, and a ruler in exile does nothing. */
  F.blocker = function (s, rid, pid) {
    var n = numbers(s, rid), rec = n && record(s, rid);
    if (!rec) return '';
    if (exileOf(s, rid)) return FB.T('The ruler is in exile and cannot act.');
    var realm = s.realms[rid];
    if (pid && realm && pid === realm.capital && Object.keys(GROUPS).some(function (g) {
      return !!GROUPS[g].gates && moodOf(s, rid, g, n) < n.gatesBelow;
    })) return FB.T('The gates of {place} are shut against the ruler.', { place:place(pid) });
    return '';
  };
  function wrapQuote(owner) {
    if (!owner || typeof owner.quote !== 'function') return;
    var quote = owner.quote;
    owner.quote = function (s, rid) {
      var q = quote.apply(owner, arguments), why = q && q.ok && F.blocker(s, rid, q.provinceId);
      if (why) { q.blocker = why; q.ok = false; }
      return q;
    };
  }
  wrapQuote(FB.churchLands);
  wrapQuote(FB.churchPeace);

  /* Where a ruler who is driven out goes: a county of the lay superior, else a
     neighbor's, else nowhere past the walls. */
  function refuge(s, rid) {
    var realm = s.realms[rid], mine = E.row(s, rid).scope, near = [];
    mine.forEach(function (pid) {
      Object.keys(FB.world.adj[pid] || {}).forEach(function (other) {
        var lord = s.holder[other];
        if (mine.indexOf(other) < 0 && near.indexOf(other) < 0 && lord && lord !== rid && FB.world.byId[other] && !FB.world.byId[other].wasteland)
          near.push(other);
      });
    });
    near.sort();
    var friend = near.filter(function (pid) { return !!realm.liege && FB.topRealm(s, s.holder[pid]) === FB.topRealm(s, realm.liege); });
    return friend[0] || near[0] || realm.capital;
  }
  function driveOut(s, rid, n, g) {
    var c = E.incumbent(s, rid), rec = record(s, rid);
    if (!c || !rec) return false;
    var row = grp(rec, g);
    rec.exile = { id:c.id, start:s.turn, until:s.turn + n.exileSeasons * SEASON, refuge:refuge(s, rid), by:g, ask:row && row.ask || null, failed:0 };
    rec.exiles = (Number(rec.exiles) || 0) + 1;
    prestige(s, rid, -n.exilePrestige);
    tell(s, rid, FB.msg('news.church_factions.exiled', '⚠ {name} is driven out of {place}. The office stays with them.',
      { name:personName(s, c.id), place:place(s.realms[rid].capital) }));
    return true;
  }
  function endExile(s, rid, n, mood) {
    var rec = record(s, rid);
    if (!rec) return;
    delete rec.exile;
    rec.returns = (Number(rec.returns) || 0) + 1;
    // The case that drove them out is settled by their return.
    Object.keys(GROUPS).forEach(function (g) {
      var row = group(rec, g, n);
      setMood(s, rid, row, g, mood);
      delete row.ask; delete row.since; delete row.sore;
      row.low = 0; row.stage = stageOf(g, row.mood, n);
      row.hush = s.turn + n.quiet * SEASON;
    });
    var c = E.incumbent(s, rid);
    tell(s, rid, FB.msg('news.church_factions.returned', '{name} returns to {place}.',
      { name:c ? personName(s, c.id) : FB.T('The ruler'), place:place(s.realms[rid].capital) }));
  }

  /* Rulers who could restore the office: the lay superior and the protector's
     lord, if they think well enough of the ruler and keep a public treasury. */
  F.allies = function (s, rid) {
    var n = numbers(s, rid), realm = s.realms[rid], out = [];
    if (!n || !realm) return out;
    var view = FB.churchLands && FB.churchLands.view(s, rid), guard = view && view.protector;
    [realm.liege, guard && guard.who && guard.who.lord].forEach(function (id) {
      var other = id && id !== rid && id !== ME && s.realms[id];
      if (other && other.alive && out.indexOf(id) < 0 && !!FB.treasuryPublicAccountSnapshot(s, id) &&
          !FB.ordinaryWarBetween(s, rid, id) && FB.rulerRegard(s, id, rid) >= n.allyRegard) out.push(id);
    });
    return out.sort();
  };
  function protectorMen(s, rid) {
    var view = FB.churchLands && FB.churchLands.view(s, rid);
    return view && view.protector ? Number(view.protector.men) || 0 : 0;
  }

  /* ---------- what the ruler can do ---------- */

  function open(s, q) {
    var rec = record(s, q.realmId), g = q.terms.group, row = own(GROUPS, g) ? grp(rec, g) : null;
    return row && row.ask && own(ASKS, row.ask) ? { rec:rec, row:row, g:g } : null;
  }
  function answering(full) {
    return function (s, q, n) {
      var found = open(s, q);
      if (!found) return null;
      var ask = ASKS[found.row.ask];
      q.group = found.g; q.ask = found.row.ask; q.mood = found.row.mood;
      q.cost = share(ask.gold(n), n, full);
      q.prestige = share(ask.prestige(n), n, full);
      q.change = full ? n.grantGain : n.bargainGain;
      q.quiet = full ? n.quiet : n.bargainQuiet;
      ask.preview(q, n, full);
      return ask.stop(s, found.rec, found.g) || (enough(s, q.realmId, q.prestige) ? '' : FB.T('Requires {prestige} prestige.', { prestige:q.prestige }));
    };
  }
  function answered(s, q, n, change, quiet, sore) {
    var rec = begin(s, q.realmId), row = group(rec, q.group, n);
    setMood(s, q.realmId, row, q.group, row.mood + change);
    delete row.ask; delete row.since;
    row.low = 0; row.stage = stageOf(q.group, row.mood, n);
    row.hush = s.turn + quiet * SEASON;
    if (sore) row.sore = true; else delete row.sore;
  }
  function giving(full) {
    return function (s, q, n) {
      var rec = begin(s, q.realmId);
      ASKS[q.ask].give(s, q.realmId, q.group, n, rec, full);
      prestige(s, q.realmId, -q.prestige);
      answered(s, q, n, q.change, q.quiet, false);
    };
  }
  function refuse(s, q, n) {
    var found = open(s, q);
    if (!found) return null;
    q.group = found.g; q.ask = found.row.ask; q.mood = found.row.mood;
    q.change = -n.refuseLoss; q.quiet = n.quiet;
    return '';
  }
  function play(s, q, n) {
    var found = open(s, q), other = q.terms.against;
    if (!found || !own(GROUPS, other) || other === found.g) return null;
    q.group = found.g; q.ask = found.row.ask; q.mood = found.row.mood; q.against = other;
    q.cost = n.playCost; q.change = n.playGain; q.loss = n.playLoss; q.quiet = n.quiet;
    q.otherMood = moodOf(s, q.realmId, other, n);
    return '';
  }

  /* A deal gives the group that drove the ruler out what it wanted, and costs a
     price besides. An ally is paid a fee. Force buys men, and may fail. */
  function leaving(s, q, n, how) {
    var ex = exileOf(s, q.realmId);
    if (!ex) return null;
    q.refuge = ex.refuge; q.by = ex.by; q.until = ex.until; q.mood = { deal:n.dealMood, ally:n.allyMood, force:n.forceMood }[how];
    return ex;
  }
  function deal(s, q, n) {
    var ex = leaving(s, q, n, 'deal');
    if (!ex) return null;
    var ask = ex.ask && own(ASKS, ex.ask) ? ASKS[ex.ask] : null, rec = record(s, q.realmId);
    q.ask = ask ? ex.ask : null;
    q.cost = round(n.dealCost + (ask ? ask.gold(n) : 0));
    q.prestige = ask ? ask.prestige(n) : 0;
    if (ask) ask.preview(q, n, true);
    // A demand already met in the meantime is simply let go.
    q.met = ask ? ask.stop(s, rec, ex.by) : '';
    return enough(s, q.realmId, q.prestige) ? '' : FB.T('Requires {prestige} prestige.', { prestige:q.prestige });
  }
  function help(s, q, n) {
    var ex = leaving(s, q, n, 'ally');
    if (!ex) return null;
    var id = q.terms.allyId;
    if (typeof id !== 'string' || F.allies(s, q.realmId).indexOf(id) < 0) return null;
    q.allyId = id; q.cost = n.allyFee; q.transfer = true;
    return '';
  }
  function force(s, q, n) {
    var ex = leaving(s, q, n, 'force');
    if (!ex) return null;
    q.cost = n.forceCost; q.men = protectorMen(s, q.realmId);
    q.chance = Math.min(n.forceMax, Math.round(n.forceBase + n.forceMight * q.men / 100));
    q.support = n.forceSupport; q.delay = n.forceDelay;
    return '';
  }

  var deeds = {
    answer_grant:{ mandate:false, quote:answering(true), run:giving(true) },
    answer_bargain:{ mandate:false, quote:answering(false), run:giving(false) },
    answer_refuse:{ mandate:false, quote:refuse, run:function (s, q, n) { answered(s, q, n, q.change, q.quiet, true); } },
    answer_play:{ mandate:false, quote:play, run:function (s, q, n) {
      answered(s, q, n, q.change, q.quiet, false);
      var rec = begin(s, q.realmId), row = group(rec, q.against, n);
      setMood(s, q.realmId, row, q.against, row.mood - q.loss);
      row.stage = stageOf(q.against, row.mood, n);
    } },
    return_deal:{ mandate:true, quote:deal, run:function (s, q, n) {
      var rec = begin(s, q.realmId);
      if (q.ask && !q.met) ASKS[q.ask].give(s, q.realmId, q.by, n, rec, true);
      prestige(s, q.realmId, -q.prestige);
      endExile(s, q.realmId, n, n.dealMood);
    } },
    return_ally:{ mandate:true, quote:help, run:function (s, q, n) { endExile(s, q.realmId, n, n.allyMood); } },
    return_force:{ mandate:true, quote:force, run:function (s, q, n) {
      var roll = FB.withSeed(['church_factions', 'force', s.seed, q.realmId, s.turn].join('|'), function () { return FB.rng() * 100; });
      var rec = record(s, q.realmId);
      if (roll < q.chance) {
        FB.adjustCountySupport(s, s.realms[q.realmId].capital, -q.support);
        endExile(s, q.realmId, n, n.forceMood);
      } else if (rec && rec.exile) {
        rec.exile.failed = (Number(rec.exile.failed) || 0) + 1;
        rec.exile.until += n.forceDelay * SEASON;
        tell(s, q.realmId, FB.msg('news.church_factions.force_failed', 'The men sent to retake {place} are beaten back.',
          { place:place(s.realms[q.realmId].capital) }));
      }
    } }
  };

  /* quote fills in what a deed costs and brings. It returns the first thing
     missing, or null where the deed does not apply. */
  F.quote = function (s, rid, deed, terms) {
    var spec = own(deeds, deed) && deeds[deed], n = spec && numbers(s, rid);
    if (!n) return null;
    var q = { realmId:rid, deed:deed, terms:copy(terms || {}), turn:s.turn, cost:0 };
    var missing = spec.quote(s, q, n);
    if (missing === null) return null;
    q.blocker = mandate(s, rid, spec.mandate) || missing || funds(s, rid, q.cost);
    q.ok = !q.blocker;
    return q;
  };
  /* Does exactly what was quoted, or nothing. */
  F.act = function (s, reviewed) {
    var q = reviewed && F.quote(s, reviewed.realmId, reviewed.deed, reviewed.terms);
    if (!q || !q.ok || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    if (q.transfer) {
      if (!FB.treasuryTransfer(s, q.realmId, q.allyId, q.cost)) return false;
    } else if (q.cost && !FB.treasurySpend(s, q.realmId, q.cost)) return false;
    deeds[q.deed].run(s, q, numbers(s, q.realmId));
    tidy(s, q.realmId);
    return true;
  };

  /* How things stand, or null where the ruler has no such power. */
  F.view = function (s, rid) {
    var n = numbers(s, rid);
    if (!n) return null;
    var rec = record(s, rid), ex = exileOf(s, rid), c = E.incumbent(s, rid);
    return {
      groups:Object.keys(GROUPS).map(function (g) {
        var row = grp(rec, g), mood = row ? row.mood : n.calm;
        return { id:g, mood:mood, stage:stageOf(g, mood, n), ask:row && row.ask || null, since:row && row.ask ? row.since : null,
          quiet:row && row.hush > s.turn ? row.hush : null, voice:voice(rec, g), gates:!!GROUPS[g].gates && mood < n.gatesBelow };
      }),
      charter:rec && finite(rec.charter) ? rec.charter : null,
      dues:duesOn(s, rec) ? { until:rec.dues.until, cut:rec.dues.cut } : null,
      offices:rec && rec.offices || 0, exiles:rec && rec.exiles || 0, returns:rec && rec.returns || 0,
      ruler:c ? c.id : null,
      exile:ex ? { id:ex.id, start:ex.start, until:ex.until, refuge:ex.refuge, by:ex.by, ask:ex.ask, failed:ex.failed || 0 } : null,
      allies:ex ? F.allies(s, rid) : [], worth:rec ? worth(s, rid) : 0
    };
  };
  /* The exile of a realm's ruler, or null. */
  F.exiled = function (s, rid) { var ex = exileOf(s, rid); return ex ? copy(ex) : null; };

  /* ---------- once a season ---------- */

  function askable(s, rec, g, n) {
    return (n[GROUPS[g].asks] || []).filter(function (kind) { return own(ASKS, kind) && !ASKS[kind].stop(s, rec, g); });
  }
  // A ruler the player does not play answers an old demand by what they can pay.
  function answerFor(s, rid, g, row) {
    var restless = row.mood < numbers(s, rid).askBelow, order = ASKS[row.ask].lasting && !restless ?
      ['answer_bargain', 'answer_refuse'] : ['answer_grant', 'answer_bargain', 'answer_refuse'];
    order.some(function (deed) {
      var q = F.quote(s, rid, deed, { group:g });
      return !!q && q.ok && F.act(s, q);
    });
  }
  // Whether a demand has waited a season for its answer.
  function due(s, row) { return !!row && !!row.ask && own(ASKS, row.ask) && row.since < s.turn; }
  /* A ruler the player does not play answers, at one sitting, every demand
     that has waited a season. Returns how many were answered. The church
     rulers' choices (js/government_church_ai.js) count it as one decision. */
  F.courtDay = function (s, rid) {
    var rec = record(s, rid), count = 0;
    if (!rec || !numbers(s, rid)) return 0;
    Object.keys(GROUPS).forEach(function (g) {
      var row = grp(rec, g);
      if (due(s, row)) { answerFor(s, rid, g, row); count++; }
    });
    return count;
  };
  /* A ruler the player does not play seeks a way home. True when they act. */
  F.seekReturn = function (s, rid) {
    var q = F.quote(s, rid, 'return_deal', {}), allies = F.allies(s, rid);
    if (q && q.ok && F.act(s, q)) return true;
    if (allies.length && (q = F.quote(s, rid, 'return_ally', { allyId:allies[0] })) && q.ok && F.act(s, q)) return true;
    q = F.quote(s, rid, 'return_force', {});
    return !!(q && q.ok) && F.act(s, q);
  };
  /* Whether a demand waits for an answer now. Pure. */
  F.waiting = function (s, rid) {
    var rec = numbers(s, rid) && !exileOf(s, rid) && record(s, rid);
    return !!rec && Object.keys(GROUPS).some(function (g) { return due(s, grp(rec, g)); });
  };

  /* ---------- what events read and change ---------- */

  F.groups = Object.keys(GROUPS);
  // The group a charter is for, and the ask that is a charter.
  var CHARTERED = F.groups.filter(function (g) { return !!GROUPS[g].charter; })[0];
  var CHARTER = Object.keys(ASKS).filter(function (kind) { return ASKS[kind] === ASKS.charter; })[0];
  // Kept on the module so other scripts never spell the ids out.
  F.charterGroup = CHARTERED;
  F.charterAsk = CHARTER;
  /* A group's mood, or null where the ruler has no such power. Pure. */
  F.mood = function (s, rid, g) {
    var n = numbers(s, rid);
    return n && own(GROUPS, g) ? moodOf(s, rid, g, n) : null;
  };
  /* What an event that pleases or slights a group does to its mood: a
     bargain's gain, or what being set aside costs. Pure. */
  F.swayBy = function (s, rid, pleased) {
    var n = numbers(s, rid);
    return !n ? 0 : pleased ? n.bargainGain : -n.playLoss;
  };
  /* Moves a group's mood as an event decides. Returns the change. The next
     season's settling tells of any new anger, as it does for any other change. */
  F.sway = function (s, rid, g, pleased) {
    var n = numbers(s, rid);
    if (!n || !own(GROUPS, g) || exileOf(s, rid)) return 0;
    var row = group(begin(s, rid), g, n), was = row.mood;
    setMood(s, rid, row, g, row.mood + F.swayBy(s, rid, pleased));
    var change = row.mood - was;
    tidy(s, rid);
    return change;
  };
  /* Whether the town may still ask for its charter: the data lets it, it has
     none and nothing of its own is waiting. Pure. */
  F.charterOpen = function (s, rid) {
    var n = numbers(s, rid), rec = record(s, rid), row = grp(rec, CHARTERED);
    return !!n && !!CHARTERED && !exileOf(s, rid) && (n[GROUPS[CHARTERED].asks] || []).indexOf(CHARTER) >= 0 &&
      !ASKS[CHARTER].stop(s, rec, CHARTERED) && !(row && row.ask);
  };
  /* The town presses for its charter now, as an event decides. True when it does. */
  F.press = function (s, rid) {
    if (!F.charterOpen(s, rid)) return false;
    var made = group(begin(s, rid), CHARTERED, numbers(s, rid));
    made.ask = CHARTER;
    made.since = s.turn;
    delete made.hush;
    tell(s, rid, FB.msg('news.church_factions.asked', 'Someone in your lands presses a demand. See Trouble at home in the church sheet.', {}));
    return true;
  };

  function settle(s, rid, n, local) {
    var rec = record(s, rid);
    if (rec && rec.paid >= period(s)) return;
    if (rec) rec.paid = period(s);
    if (rec && rec.exile && !exileOf(s, rid)) { endExile(s, rid, n, n.timeMood); rec = record(s, rid); }
    var ex = exileOf(s, rid);
    if (ex) {
      lose(s, rid, worth(s, rid) * n.exileShare / 100);
      if (s.turn >= ex.until) endExile(s, rid, n, n.timeMood);
      else if (!local && s.turn >= ex.start + Math.ceil(n.exileSeasons / 2) * SEASON) F.seekReturn(s, rid);
      return;
    }
    var names = Object.keys(GROUPS);
    if (rec && duesOn(s, rec) === false && rec.dues) delete rec.dues;
    // Old demands are answered first by a ruler nobody plays.
    if (rec && !local) F.courtDay(s, rid);
    // An answer may have tidied the record away.
    rec = record(s, rid);
    if (rec) {
      var share = 0, shut = false;
      names.forEach(function (g) {
        var row = grp(rec, g);
        if (!row) return;
        var m = row.mood;
        if (row.sore && !(row.hush > s.turn)) delete row.sore;
        if (row.ask) m -= n.ignoreLoss;
        else if (!row.sore) m = m < n.calm ? Math.min(n.calm, m + n.recover) : Math.max(n.calm, m - n.recover);
        if (voice(rec, g)) m = Math.max(m, n.floor);
        setMood(s, rid, row, g, m);
        row.low = row.mood < n.revoltBelow ? (Number(row.low) || 0) + 1 : 0;
        var stage = stageOf(g, row.mood, n);
        if (stage >= 2 && stage > (row.stage || 0)) tell(s, rid, FB.msg('news.church_factions.angry',
          'Anger grows in {place}. Money is held back and the gates may shut.', { place:place(s.realms[rid].capital) }));
        row.stage = stage;
        if (row.mood < n.withholdBelow) share += n.withholdShare;
        if (GROUPS[g].gates && row.mood < n.gatesBelow) { share += n.gatesShare; shut = true; }
      });
      if (duesOn(s, rec)) share += rec.dues.cut;
      if (share > 0) lose(s, rid, worth(s, rid) * Math.min(100, share) / 100);
      if (shut) FB.adjustCountySupport(s, s.realms[rid].capital, -n.gateSupport);
      var rebels = names.filter(function (g) { var row = grp(rec, g); return !!row && row.low >= n.revoltSeasons; });
      if (rebels.length && driveOut(s, rid, n, rebels[0])) return;
    }
    // New demands. The same draws are made each season whatever came before.
    var rolls = FB.withSeed(['church_factions', s.seed, rid, period(s)].join('|'), function () {
      return names.map(function () { return [FB.rng() * 100, FB.rng()]; });
    });
    names.forEach(function (g, i) {
      var row = grp(rec, g);
      if (row && (row.ask || row.hush > s.turn)) return;
      var kinds = askable(s, rec, g, n), mood = row ? row.mood : n.calm;
      if (!kinds.length || rolls[i][0] >= n.askChance + Math.max(0, n.askBelow - mood)) return;
      var made = group(begin(s, rid), g, n);
      made.ask = kinds[Math.min(kinds.length - 1, Math.floor(rolls[i][1] * kinds.length))];
      made.since = s.turn;
      delete made.hush;
      if (!local) return;
      tell(s, rid, FB.msg('news.church_factions.asked', 'Someone in your lands presses a demand. See Trouble at home in the church sheet.', {}));
    });
  }

  F.season = function (s) {
    if (!(s.authority && plain(s.authority.governments))) return;
    Object.keys(s.authority.governments).sort().forEach(function (rid) {
      if (!E.row(s, rid)) return;
      var realm = s.realms[rid], n = realm && realm.alive && numbers(s, rid);
      if (!n) { if (record(s, rid)) delete s.churchFactions[rid]; tidy(s, rid); return; }
      // Only the ruler the player plays waits for the player to answer.
      settle(s, rid, n, rid === ME || playerRules(s, rid));
      tidy(s, rid);
    });
  };
  var authoritySeason = FB.authoritySeason;
  FB.authoritySeason = function (s) {
    var result = authoritySeason.apply(FB, arguments);
    F.season(s);
    return result;
  };
})();
