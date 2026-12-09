/* Fallowborn: sworn followers.
   A rise path (js/rise_paths.js) may let its households keep followers: free
   people who chose to serve the head of the house and may leave. Nobody owns
   them. The path says how many a house can keep and how many go to war. The
   other numbers are the follower* keys of FBDATA.balance.
   A king's warband is the same record under a king's terms
   (js/government_warband.js).

   Saved only while the house has followers, or may still win old ones back:
   player.riseFollowers { count, loyalty, gifts, faith, court, fightTurn, lost, gifted, rival }
   gifts  goodwill from recent gifts, remembered by the followers
   faith, court  the religion of the head and of the ruler's court, as last seen
   lost   followers who left a young heir: { charId, count, from, to, asked }
   gifted, rival  only for a king: the day of the last gift, and the relative
          whom men who left now back: { charId, count } */
window.FB = window.FB || {};

(function () {
  'use strict';
  var F = FB.riseFollowers = {};
  FB.fns = FB.fns || {};
  var MOST = 200, FULL = 100;

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function rule(key) { return Number(FBDATA.balance[key]) || 0; }
  function head(state) { return state.chars[state.player.charId]; }

  /* ---------- definitions ---------- */

  function whole(min, max) { return { type:'integer', min:min, max:max, optional:'absent' }; }

  /* The optional followers field of a rise path. */
  F.pathSpec = function () {
    return { type:'object', optional:'absent', fields:{
      cap:{ type:'integer', min:1, max:MOST },
      war:{ type:'integer', min:0, max:MOST },
      upkeep:{ type:'number', min:0, max:10, optional:'absent' },
      stay:{ type:'object', minProperties:1, fields:{ 2:whole(1, MOST), 3:whole(1, MOST) }, optional:'absent' }
    }, test:function (row) {
      return row.war <= row.cap && Object.keys(row.stay || {}).every(function (rank) {
        return row.stay[rank] <= row.cap;
      });
    } };
  };
  /* What a route of a path may ask for. */
  F.requirementSpec = function () {
    return { type:'object', optional:'absent', fields:{
      count:{ type:'integer', min:1, max:MOST }, loyalty:whole(1, FULL)
    } };
  };
  /* A route may ask only for followers that the same path lets a house keep. */
  F.routesFit = function (path) {
    var steps = path.steps || {};
    return Object.keys(steps).every(function (rank) {
      return Object.keys(steps[rank].routes).every(function (id) {
        var need = (steps[rank].routes[id].requires || {}).followers;
        return !need || !!path.followers && need.count <= path.followers.cap;
      });
    });
  };

  /* A condition of an event, a Deed or a focus. It asks about a household's
     followers unless of says a king's warband or any. */
  var CONDITION = { type:'object', minProperties:1, fields:{
    min:whole(0, MOST), max:whole(0, MOST), loyaltyMin:whole(0, FULL), loyaltyMax:whole(0, FULL),
    of:{ type:'string', enum:['household', 'king', 'any'], optional:'absent' }
  } };
  /* An effect of an event option or a Deed. back settles the one chance to
     win back followers who left a young heir. */
  var EFFECT = { type:'object', minProperties:1, fields:{
    count:{ type:'integer', min:-MOST, max:MOST, optional:'absent' },
    loyalty:{ type:'integer', min:-FULL, max:FULL, optional:'absent' },
    gifts:whole(0, FULL), back:{ type:'boolean', optional:'absent' }
  } };
  F.conditionFault = function (value) {
    return FB.schema.valid(value, CONDITION, { data:FBDATA }) ? null
      : 'must hold whole numbers for min, max, loyaltyMin or loyaltyMax, or household, king or any for of.';
  };
  F.effectFault = function (value) {
    return FB.schema.valid(value, EFFECT, { data:FBDATA }) ? null
      : 'must hold whole numbers for count, loyalty or gifts, or true or false for back.';
  };
  F.eventFaults = function (ev) {
    var faults = [];
    function check(effects, path) {
      if (!plain(effects) || !own(effects, 'followers')) return;
      var fault = F.effectFault(effects.followers);
      if (fault) faults.push('events.' + ev.id + path + '.effects.followers ' + fault);
    }
    (ev.options || []).forEach(function (option, i) {
      if (!option) return;
      var path = '.options[' + i + ']';
      check(option.effects, path);
      check(option.success && option.success.effects, path + '.success');
      check(option.failure && option.failure.effects, path + '.failure');
    });
    return faults;
  };

  /* ---------- the record ---------- */

  /* The terms of this person's path, or null. A bound household keeps none. A
     king's terms come first and carry the power's numbers as king. */
  F.terms = function (state, person) {
    if (!state || !state.player || !state.chars || FB.station.isSerf(state.player, state)) return null;
    var king = !person || person === head(state) ? FB.kingsWarband.terms(state, 'player') : null;
    if (king) return king;
    var id = FB.risePaths.idFor(state, person || head(state));
    return id && FBDATA.risePaths[id].followers || null;
  };
  F.record = function (state) {
    var saved = state && state.player && state.player.riseFollowers;
    return plain(saved) && Number.isInteger(saved.count) && saved.count > 0 &&
      typeof saved.loyalty === 'number' && isFinite(saved.loyalty) ? saved : null;
  };
  F.lost = function (state) {
    var saved = state && state.player && state.player.riseFollowers, lost = plain(saved) && saved.lost;
    return plain(lost) && typeof lost.charId === 'string' && Number.isInteger(lost.count) && lost.count > 0 ? lost : null;
  };
  /* Whole numbers for screens, quotes and event receipts. */
  F.tally = function (state) {
    var saved = F.record(state);
    return { count:saved ? saved.count : 0, loyalty:saved ? Math.floor(saved.loyalty) : 0 };
  };
  F.meets = function (state, wanted) {
    var saved = F.record(state), now = F.tally(state);
    if (now.count < (wanted.min || 0) || wanted.max !== undefined && now.count > wanted.max ||
        !saved && (wanted.loyaltyMin !== undefined || wanted.loyaltyMax !== undefined) ||
        wanted.loyaltyMin !== undefined && now.loyalty < wanted.loyaltyMin ||
        wanted.loyaltyMax !== undefined && now.loyalty > wanted.loyaltyMax) return false;
    var terms = F.terms(state);
    return !!terms && (wanted.of === 'any' || (wanted.of === 'king') === !!terms.king);
  };

  function courtOf(state) {
    var id = FB.station.rulerRealm(state);
    return { realm:id || null, faith:id && id !== 'player' ? FB.realmReligionId(state, id) || null : null };
  }
  function rival(state) { return FB.kingsWarband.rival(state); }
  function ensure(state) {
    var saved = F.record(state), lost = F.lost(state), other = rival(state);
    if (saved) return saved;
    saved = state.player.riseFollowers = { count:0, loyalty:rule('followerStart'), gifts:0,
      faith:head(state).religion, court:courtOf(state) };
    if (lost) saved.lost = lost;
    if (other) saved.rival = other;
    return saved;
  }
  function tidy(state) {
    if (!F.record(state) && !F.lost(state) && !rival(state)) delete state.player.riseFollowers;
  }
  function leave(state, number) {
    var saved = F.record(state);
    saved.count = Math.max(0, saved.count - number);
    tidy(state);
  }

  /* What an effect would really change, within the house's limit. Pure. */
  F.change = function (state, fx) {
    var terms = F.terms(state), saved = F.record(state), lost = fx.back ? F.lost(state) : null;
    var have = saved ? saved.count : 0, wanted = (fx.count || 0) + (lost ? lost.count : 0);
    if (!terms) return { count:0, loyalty:0 };
    var count = wanted > 0 ? Math.min(wanted, Math.max(0, terms.cap - have)) : Math.max(wanted, -have);
    if (have + count <= 0) return { count:count, loyalty:0 };
    var before = saved ? saved.loyalty : rule('followerStart');
    return { count:count, loyalty:FB.clamp(before + (fx.loyalty || 0), 0, FULL) - before };
  };
  F.apply = function (state, fx) {
    var change = F.change(state, fx), lost = F.lost(state);
    if (change.count > 0 || F.record(state)) {
      var saved = ensure(state);
      saved.count += change.count;
      saved.loyalty += change.loyalty;
      saved.gifts = FB.clamp((Number(saved.gifts) || 0) + (fx.gifts || 0), 0, rule('followerGiftMost'));
      if (fx.gifts && (F.terms(state) || {}).king) saved.gifted = state.turn;
    }
    if (lost && own(fx, 'back')) {
      delete state.player.riseFollowers.lost;
      if (fx.back) cameBack(state, lost, change.count);
    }
    tidy(state);
    return change;
  };
  /* A day of keeping them company, from a focus. amount is for one season. */
  F.company = function (state, amount) {
    var saved = F.terms(state) && F.record(state);
    if (saved) saved.loyalty = FB.clamp(saved.loyalty + amount / 90, 0, FULL);
  };

  /* ---------- each season ---------- */

  /* Food and lodging at the local price of food. */
  F.seasonCost = function (state) {
    var saved = F.record(state), terms = saved && F.terms(state);
    if (!terms) return 0;
    return FB.marketCostQuote(state, Math.min(saved.count, terms.cap) *
      (terms.upkeep === undefined ? rule('followerUpkeep') : terms.upkeep), { provisions:1 }, state.player.provinceId);
  };
  function leadSkill(c) { return Math.max(FB.skillOf(c, 'mar'), FB.skillOf(c, 'dip')); }
  function grown(state, c) { return FB.ageOf(c, state.date.year) >= 16; }
  /* Loyalty won or lost each season by the way the head leads. */
  F.leading = function (state) {
    var c = head(state);
    return grown(state, c) ? FB.clamp(Math.floor((leadSkill(c) - rule('followerLeadSkill')) / 2), -3, 3) : -3;
  };
  F.seasonChange = function (state, paid) {
    return F.leading(state) - rule('followerDrift') - (paid ? 0 : rule('followerUnpaid')) - FB.kingsWarband.slight(state);
  };
  F.season = function (state) {
    var p = state.player;
    if (p.riseFollowers === undefined) return;
    askBack(state);
    var saved = F.record(state), terms = F.terms(state), gone;
    if (!saved) { FB.kingsWarband.season(state, 0); tidy(state); return; }
    if (!terms) {
      gone = Math.min(saved.count, Math.max(2, Math.ceil(saved.count / 4)));
      leave(state, gone);
      FB.news(state, FB.msg('news.followers.no_place',
        '🛡 Your household no longer keeps sworn followers. Followers who went home: {count}.', { count:gone }));
      FB.kingsWarband.season(state, 0);
      tidy(state);
      return;
    }
    if (saved.count > terms.cap) {
      FB.news(state, FB.msg('news.followers.too_many',
        '🛡 Your household can keep {cap} followers. Followers who went home: {count}.', {
          cap:terms.cap, count:saved.count - terms.cap }));
      saved.count = terms.cap;
    }
    var cost = F.seasonCost(state), paid = p.gold + 0.0001 >= cost;
    if (paid) p.gold -= cost;
    saved.loyalty = FB.clamp(saved.loyalty + F.seasonChange(state, paid), 0, FULL);
    saved.gifts = Math.max(0, (Number(saved.gifts) || 0) - rule('followerGiftFade'));
    if (!paid) FB.news(state, FB.msg('news.followers.unpaid',
      '🛡 You could not feed your followers this season. Their loyalty is now {loyalty}.', {
        loyalty:Math.floor(saved.loyalty) }));
    var limit = rule('followerLeave');
    if (saved.loyalty >= limit) { FB.kingsWarband.season(state, 0); return; }
    gone = Math.min(saved.count, Math.max(1, Math.ceil(saved.count * (limit - saved.loyalty) / (2 * limit))));
    FB.news(state, FB.msg('news.followers.left',
      '🛡 Their loyalty is low. Followers who left you this season: {count}.', { count:gone }));
    saved.count -= gone;
    FB.kingsWarband.season(state, gone);
    tidy(state);
  };

  /* ---------- battles and raids ---------- */

  /* One result counts each day, so an event fight and the battle it stands
     for are not counted twice. */
  F.fight = function (state, won, raid) {
    var terms = F.terms(state), saved = F.record(state);
    if (!terms || !saved && !won || saved && saved.fightTurn === state.turn) return;
    var change = F.apply(state, won ? { count:rule(raid ? 'followerRaidGain' : 'followerBattleGain'),
      loyalty:rule('followerVictory') } : { loyalty:-rule('followerDefeat') });
    saved = F.record(state);
    if (!saved) return;
    saved.fightTurn = state.turn;
    var params = { count:change.count, loyalty:Math.floor(saved.loyalty) };
    if (!won) FB.news(state, FB.msg('news.followers.defeat',
      '🛡 Your followers remember the defeat. Their loyalty is now {loyalty}.', params));
    else if (change.count) FB.news(state, FB.msg('news.followers.victory',
      '🛡 Word of your victory spreads. New followers: {count}. Their loyalty is now {loyalty}.', params));
  };
  /* A king's warriors stand in the middle of the host, so they fall in the same
     part as the host does. */
  F.fallen = function (state, before, after) {
    var terms = F.terms(state), men = terms && terms.king ? F.warMen(state) : 0;
    var dead = men && before > after ? Math.min(men, Math.round(men * (before - after) / before)) : 0;
    if (!dead) return;
    FB.news(state, FB.msg('news.followers.fallen', '🛡 Warriors of your court who fell in the battle: {count}.', { count:dead }));
    leave(state, dead);
  };
  /* Followers who go to war with the household's own men. */
  F.warMen = function (state) {
    var saved = F.record(state), terms = saved && F.terms(state);
    return terms ? Math.min(saved.count, terms.war) : 0;
  };

  /* ---------- a change of religion ---------- */

  /* How far such a change moves loyalty. It never takes the last of it at
     once. Pure. */
  F.shiftBy = function (state, amount) {
    var saved = F.record(state), before = saved ? saved.loyalty : 0;
    return saved ? Math.max(Math.min(before, rule('followerFloor')), Math.min(FULL, before + amount)) - before : 0;
  };
  F.shift = function (state, amount) {
    var moved = F.shiftBy(state, amount);
    if (moved) F.record(state).loyalty += moved;
    return moved;
  };
  /* What the head's own change of religion costs. Pure. */
  F.conversionLoss = function (state) {
    return F.terms(state) ? Math.round(Math.abs(F.shiftBy(state, -rule('followerConversion')))) : 0;
  };
  /* Runs after each day and each event. It compares two facts. */
  F.notice = function (state) {
    var saved = F.record(state), me = saved && head(state);
    if (!me) return;
    if (saved.faith !== me.religion) {
      saved.faith = me.religion;
      var turned = F.shift(state, -rule('followerConversion'));
      if (turned && F.terms(state)) FB.news(state, FB.msg('news.followers.converted',
        '🛡 You changed religion. Your followers lose {change} loyalty and now have {loyalty}.', {
          change:Math.round(-turned), loyalty:Math.floor(saved.loyalty) }));
    }
    var before = plain(saved.court) ? saved.court : {}, court = courtOf(state);
    if (before.realm === court.realm && before.faith === court.faith) return;
    saved.court = court;
    // A new ruler after a move or a war is not a change at the old court.
    if (before.realm !== court.realm || !before.faith || !court.faith) return;
    var shared = court.faith === me.religion;
    var moved = F.shift(state, rule('followerCourt') * (shared ? 1 : -1));
    if (!moved || !F.terms(state)) return;
    var params = { change:Math.round(Math.abs(moved)), loyalty:Math.floor(saved.loyalty) };
    FB.news(state, shared ? FB.msg('news.followers.court_shared',
      '🛡 Your ruler’s court now shares your religion. Your followers gain {change} loyalty and now have {loyalty}.', params)
      : FB.msg('news.followers.court_changed',
        '🛡 Your ruler’s court changed its religion. Your followers lose {change} loyalty and now have {loyalty}.', params));
  };

  /* ---------- what an heir receives ---------- */

  function needed(terms, rank) {
    return terms && own(terms.stay, rank) ? terms.stay[rank] : rule('followerStay');
  }
  /* How many followers would stay with this heir, and whether that is enough
     to keep the rank now held. Each part is a share of 100. disgrace counts only
     for a king's heir. Pure. */
  F.outlook = function (state, heir) {
    var saved = F.record(state), terms = F.terms(state), age = FB.ageOf(heir, state.date.year);
    var out = { count:saved ? saved.count : 0, staying:0, needed:needed(terms, FB.risePaths.heldRank(state)),
      loyalty:saved ? Math.floor(saved.loyalty) : 0, grief:-rule('followerGrief'),
      skill:Math.round(FB.clamp(2 * (leadSkill(heir) - rule('followerLeadSkill')), -20, 30)),
      age:age < 16 ? -30 : age < 21 || age >= 60 ? -10 : 0,
      gifts:saved ? Math.round(Number(saved.gifts) || 0) : 0, disgrace:0 - FB.kingsWarband.disgrace(terms, heir), enough:false };
    out.share = FB.clamp(out.loyalty + out.grief + out.skill + out.age + out.gifts + out.disgrace, 0, FULL);
    out.staying = Math.round(out.count * out.share / FULL);
    out.enough = !!terms && out.staying >= out.needed;
    return out;
  };
  /* Apply the outlook read before the handover. inherited is the rank result
     of js/rise_paths.js, or null. */
  F.handover = function (state, heir, outlook, inherited) {
    var p = state.player, saved = F.record(state), king = (F.terms(state) || {}).king, other = rival(state);
    // The relative they backed is the new head, so they come home.
    var home = other && other.charId === heir.id ? other.count : 0;
    if (!saved && !home) {
      delete p.riseFollowers;
      if (other) p.riseFollowers = { count:0, rival:other };
      return;
    }
    saved = saved || { count:0, loyalty:rule('followerStart') };
    var gone = saved.count - outlook.staying;
    if (saved.count) FB.news(state, FB.msg('news.followers.handover', '🛡 Followers who stay with {heir}: {staying} of {count}.', {
      heir:FB.fullName(heir), staying:outlook.staying, count:saved.count }));
    p.riseFollowers = { count:outlook.staying + home, loyalty:king ? Math.min(saved.loyalty, king.oath) : saved.loyalty,
      gifts:0, faith:heir.religion, court:courtOf(state) };
    if (king) p.riseFollowers.gifted = state.turn;
    if (home) FB.news(state, FB.msg('news.followers.backers_home', '🛡 Warriors who backed {heir} and now return to the court: {count}.', {
      heir:FB.fullName(heir), count:home }));
    else if (other) p.riseFollowers.rival = other;
    if (gone > 0 && !grown(state, heir)) {
      var lost = p.riseFollowers.lost = { charId:heir.id, count:gone };
      if (inherited && inherited.why === 'followers_leave') {
        lost.from = inherited.from;
        lost.to = inherited.tier;
      }
    }
    tidy(state);
  };

  /* An heir who was too young gets one chance, on coming of age. The event
     is the one that checks itself with followers_return_valid. */
  function askBack(state) {
    var p = state.player, lost = F.lost(state);
    if (!lost || lost.asked !== undefined && lost.charId === p.charId) return;
    if (lost.charId !== p.charId) { delete p.riseFollowers.lost; return; }
    if (!grown(state, head(state)) || !F.terms(state)) return;
    var ev = FBDATA.events.filter(function (row) { return row.contextValidator === 'followers_return_valid'; })[0];
    if (ev && FB.queueEvent(state, ev.id, { protagonistId:p.charId })) lost.asked = state.turn;
  }
  FB.fns.followers_return_valid = function (state) {
    var lost = F.lost(state);
    return !!lost && lost.charId === state.player.charId && lost.asked !== undefined;
  };
  /* The family also takes back the rank it lost with them, if it has not
     changed rank since and enough followers are there. */
  function cameBack(state, lost, count) {
    FB.news(state, FB.msg('news.followers.returned', '🛡 Old followers of your family who came back: {count}.', { count:count }));
    if (lost.from === undefined || !FB.station.same(state.player, lost.to) ||
        F.tally(state).count < needed(F.terms(state), lost.from) || !FB.risePaths.regain(state, lost.from)) return;
    FB.news(state, FB.msg('news.followers.rank_back', '👑 With its followers back, the family is {title} again.', {
      title:{ $title:FB.titleSnapshot(state) } }), { kind:'rank' });
  }
})();
