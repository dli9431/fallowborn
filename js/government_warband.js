/* The king's warband.

   A sovereign ruler with the royal_warband power (data/government_powers.js)
   keeps sworn warriors at court. They are the same saved record as a
   household's followers (js/rise_followers.js) and live by the same rules: they
   are fed each season, go to war as household men, remember gifts, dislike
   defeat and test each heir. A king's terms only change the numbers, and the
   size of the realm sets how many the king can keep.

   What a king adds:
     gifts      a feast, treasure, a weapon from the armory, or a village. Money
                and goods come from the king's own household.
     insult     warriors who get no gift for a long time lose loyalty
     the host   they fall in battle in the same part as the host does
     neighbors  a generous king draws warriors from a weaker neighbor who holds
                this power. Men who leave a weak king join a stronger one.
     a rival    men who leave may back a relative who dislikes the king. When
                enough do, the relative rises with them.

   Another king's warriors are part of the host that realm already raises. Only
   a change is saved, on that realm, once there is one:
     realm.warband { men, turn, fade }
     men    warriors who came (above 0) or left (below 0) on that turn
     fade   how many of them are made good each season after it
   A king who makes choices (js/government_powers_ai.js) also has
     realm.warbandGifts { gifted, goodwill, feast, treasure }
     gifted            the day of the last gift, from which goodwill fades
     feast, treasure   the day of the last such gift
   Such a king pays the player's price for a feast or treasure. A feast wins men
   back, and goodwill keeps men from leaving for a generous neighbor. Without a
   gift for too long some leave, never more than neighbors could draw away.
   Reading draws no random number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var W = FB.kingsWarband = {}, F = FB.riseFollowers;
  var POWER = 'royal_warband', ME = 'player', ADULT = 16, SEASON = 90, MOST = 200;

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  function part(fields) { return { type:'object', fields:fields }; }
  function real(min, max) { return { type:'number', min:min, max:max }; }
  FB.governmentPowers.register(POWER, { numbers:{
    base:whole(1, MOST), perCounty:real(0, MOST), most:whole(1, MOST), war:whole(0, 100), upkeep:real(0, 10),
    table:whole(1, MOST),
    gifts:part({
      feast:part({ gold:real(0, 100), men:whole(0, MOST), loyalty:whole(0, 100), goodwill:whole(1, 100), days:whole(1, 3600) }),
      treasure:part({ gold:real(0, 100), loyalty:whole(0, 100), goodwill:whole(1, 100), days:whole(1, 3600) }),
      weapon:part({ goodwill:whole(1, 100), days:whole(1, 3600) }),
      land:part({ loyalty:whole(0, 100), goodwill:whole(1, 100), days:whole(1, 3600) })
    }),
    giftDays:whole(SEASON, 3600), insult:whole(0, 100),
    draw:part({ goodwill:whole(0, 100), men:whole(0, MOST), share:whole(0, 100), recover:whole(1, MOST) }),
    rival:part({ standing:whole(-100, 101), men:whole(1, MOST) }),
    oath:whole(0, 100),
    disgrace:{ type:'object', keys:{ type:'string', ref:{ table:'traits' } }, values:whole(1, 100) }
  } });

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function king(s) { return s.chars[s.player.charId]; }
  function blocked(text) { return { ok:false, blocker:text }; }
  function start() { return Number(FBDATA.balance.followerStart) || 0; }

  /* ---------- how many a ruler keeps ---------- */

  /* A sovereign ruler's terms in the shape of a rise path's followers, with the
     power's numbers as king. null for everybody else. */
  W.terms = function (s, rid) {
    var realm = s && s.realms && s.realms[rid];
    if (!realm || !realm.alive || realm.liege || rid === ME && s.player.liege) return null;
    var power = FB.governmentPowers.get(s, rid, POWER), n = power && power.numbers;
    var land = n ? FB.realmTerritory(s, rid).length : 0;
    if (!land) return null;
    var cap = Math.min(n.most, Math.floor(n.base + n.perCounty * land));
    return { cap:cap, war:Math.floor(cap * n.war / 100), upkeep:n.upkeep, king:n };
  };
  function numbers(s) { return (W.terms(s, ME) || {}).king || null; }

  /* The relative whom warriors now back, or null. */
  W.rival = function (s) {
    var saved = s && s.player && s.player.riseFollowers, row = plain(saved) && saved.rival;
    return plain(row) && typeof row.charId === 'string' && Number.isInteger(row.count) && row.count > 0 ? row : null;
  };
  /* Loyalty lost each season because no gift came for too long. */
  W.slight = function (s) {
    var band = F.record(s), n = band && numbers(s);
    return n && Number.isFinite(band.gifted) && s.turn - band.gifted >= n.giftDays ? n.insult : 0;
  };
  /* How much a king's heir loses for a bad name, as a share of 100. */
  W.disgrace = function (terms, heir) {
    var list = terms && terms.king ? terms.king.disgrace : {};
    return (heir.traits || []).reduce(function (sum, id) { return sum + (own(list, id) ? list[id] : 0); }, 0);
  };

  /* ---------- other kings' warriors ---------- */

  /* Warriors who came to this realm or left it, as far as not made good yet. */
  W.change = function (s, rid) {
    var row = s.realms[rid] && s.realms[rid].warband;
    if (!plain(row) || !Number.isFinite(row.men) || !Number.isFinite(row.turn) || !Number.isFinite(row.fade)) return 0;
    var left = Math.max(0, Math.abs(row.men) - Math.max(0, Math.floor((s.turn - row.turn) / SEASON)) * row.fade);
    return row.men < 0 ? -left : left;
  };
  function move(s, rid, men, fade) {
    s.realms[rid].warband = { men:W.change(s, rid) + men, turn:s.turn, fade:fade };
    if (!s.realms[rid].warband.men) delete s.realms[rid].warband;
    FB.militaryInputRevision = (FB.militaryInputRevision || 0) + 1;
  }
  var fieldHost = FB.aiBaseHost;
  FB.aiBaseHost = function (s, rid) {
    var base = fieldHost.apply(FB, arguments);
    return base && s.realms[rid] && s.realms[rid].warband ? Math.max(0, base + W.change(s, rid)) : base;
  };

  /* Kings across the border who keep a warband too, weakest first. */
  function neighbors(s) {
    var found = {};
    FB.realmTerritory(s, ME).forEach(function (pid) {
      Object.keys(FB.world.adj[pid] || {}).forEach(function (near) { if (s.owner[near]) found[s.owner[near]] = true; });
    });
    delete found[ME];
    return Object.keys(found).filter(function (rid) { return !!W.terms(s, rid); }).map(function (rid) {
      return { id:rid, strength:FB.realmStrength(s, rid) };
    }).sort(function (a, b) { return a.strength - b.strength || (a.id < b.id ? -1 : 1); });
  }
  W.generous = function (s) {
    var band = F.record(s), n = band && numbers(s);
    return !!n && n.draw.men > 0 && (Number(band.gifts) || 0) >= n.draw.goodwill && band.loyalty >= start();
  };
  function draw(s, terms) {
    var band = F.record(s), n = terms.king.draw, room = terms.cap - band.count, mine = FB.realmStrength(s, ME);
    if (room <= 0 || !W.generous(s)) return;
    neighbors(s).some(function (other) {
      if (other.strength >= mine) return true;
      if (W.courtBand(s, other.id).generous) return false;
      var left = Math.floor(W.terms(s, other.id).cap * n.share / 100) + Math.min(0, W.change(s, other.id));
      var men = Math.min(n.men, room, left);
      if (men <= 0) return false;
      band.count += men;
      move(s, other.id, -men, n.recover);
      FB.news(s, FB.msg('news.followers.drawn', '🛡 People talk of your gifts. Warriors who left {realm} to serve you: {count}.', {
        realm:FB.realmNameParam(s, other.id), count:men }));
      return true;
    });
  }

  /* ---------- a rival relative ---------- */

  /* The county a relative without land would rise in: the one that likes the
     king least. The capital never follows. */
  function openCounty(s) {
    return FB.realmHeldCounties(s, ME).filter(function (pid) {
      return pid !== s.realms[ME].capital && !!FB.royalRegionQuote(s, ME, [pid], true);
    }).sort(function (a, b) {
      return FB.countyPopularSupport(s, a) - FB.countyPopularSupport(s, b) || (a < b ? -1 : 1);
    })[0] || null;
  }
  function mayRise(s, c) {
    return !!c && !c.dead && c.id !== s.player.charId && FB.ageOf(c, s.date.year) >= ADULT &&
      !!FB.kinOf(s).byId[c.id] && FB.realmDivision.mayRise(s, c) &&
      (!!FB.realmIdForRulerCharacter(s, c) || !!openCounty(s));
  }
  function able(c) { return FB.skillOf(c, 'mar') + FB.skillOf(c, 'dip'); }
  function findRival(s, n) {
    var kin = FB.kinOf(s);
    return Object.keys(kin.byId).filter(function (id) {
      return !kin.stepchildren.some(function (row) { return row.c.id === id; }) && mayRise(s, s.chars[id]);
    }).map(function (id) {
      return { c:s.chars[id], standing:FB.standingOf(s, { kind:'character', id:id }) };
    }).filter(function (row) { return row.standing < n.rival.standing; }).sort(function (a, b) {
      return a.standing - b.standing || able(b.c) - able(a.c) || (a.c.id < b.c.id ? -1 : 1);
    }).map(function (row) { return row.c; })[0] || null;
  }
  /* Where warriors go who leave the king. */
  function leaveFor(s, n, men) {
    var saved = s.player.riseFollowers, other = W.rival(s), c = other ? s.chars[other.charId] : findRival(s, n);
    if (c) {
      saved.rival = { charId:c.id, count:(other ? other.count : 0) + men };
      FB.news(s, FB.msg('news.followers.back_rival',
        '🛡 Warriors who left you now back {name}: {count}. With {needed} of them, {name} will rise against you.', {
          name:FB.fullName(c), count:saved.rival.count, needed:n.rival.men }));
      return;
    }
    var strong = neighbors(s).pop();
    if (!strong || strong.strength <= FB.realmStrength(s, ME)) return;
    move(s, strong.id, men, n.draw.recover);
    FB.news(s, FB.msg('news.followers.joined_other', '🛡 Warriors who left you for the ruler of {realm}: {count}.', {
      realm:FB.realmNameParam(s, strong.id), count:men }));
  }
  function comeBack(s, terms, other) {
    var band = F.record(s), men = Math.min(Math.ceil(other.count / 2), terms.cap - band.count);
    if (men <= 0) return;
    band.count += men;
    if (men === other.count) delete band.rival;
    else band.rival = { charId:other.charId, count:other.count - men };
    FB.news(s, FB.msg('news.followers.left_rival', '🛡 Warriors who left {name} and came back to you: {count}.', {
      name:FB.fullName(s.chars[other.charId]), count:men }));
  }
  function rise(s, n, other) {
    var c = s.chars[other.charId], pid = openCounty(s), rid = FB.realmDivision.rebelRealm(s, c, pid ? [pid] : []);
    if (!rid) return;
    delete s.player.riseFollowers.rival;
    move(s, rid, other.count, n.draw.recover);
    FB.news(s, FB.msg('news.followers.rival_rises', '⚔ {name} rises against you in {county}. Your old warriors who fight there: {count}.', {
      name:FB.fullName(c), county:FB.world.byId[s.realms[rid].capital].name, count:other.count }));
    FB.vassalRises(s, rid, c.id);
  }

  /* The king's part of the season step of js/rise_followers.js. gone is how
     many warriors just left. */
  W.season = function (s, gone) {
    var saved = s.player.riseFollowers;
    if (!plain(saved)) return;
    var terms = W.terms(s, ME), n = terms && terms.king, band = F.record(s);
    if (W.rival(s) && (!n || !mayRise(s, s.chars[saved.rival.charId]))) delete saved.rival;
    if (!n) return;
    if (band && !Number.isFinite(band.gifted)) band.gifted = s.turn;
    if (band && W.slight(s)) FB.news(s, FB.msg('news.followers.slighted',
      '🛡 Your warriors have had no gift for {days} days and feel insulted. Their loyalty is now {loyalty}.', {
        days:s.turn - band.gifted, loyalty:Math.floor(band.loyalty) }));
    if (gone) leaveFor(s, n, gone);
    else if (band) {
      if (W.rival(s) && band.loyalty >= start()) comeBack(s, terms, W.rival(s));
      draw(s, terms);
    }
    var other = W.rival(s);
    if (other && other.count >= n.rival.men && !FB.isRealmAtWar(s, ME)) rise(s, n, other);
  };

  /* ---------- gifts ---------- */

  // The fewest warriors who must be at court for each gift.
  var NEEDS = { feast:0, treasure:1, weapon:1, land:2 };
  W.gifts = Object.keys(NEEDS);

  /* Things in the armory that can be given: not pledged, worn or sacred. */
  W.items = function (s) {
    return FB.shopSellables(s).map(function (row) { return FB.resolveItemReadOnly(s, row.ref); }).filter(function (item) {
      return item && !(item.def.artifact && item.def.artifact.sacred);
    }).map(function (item) { return { id:item.ref, loyalty:FB.giftOpinion(item) }; });
  };
  /* Villages that can be given by the rules of every other settlement grant. */
  W.sites = function (s) {
    var p = s.player;
    return FB.playerSettlementGrantSites(s).filter(function (site) {
      var pid = site.provinceId, slot = site.settlement;
      return s.holder[pid] === ME && !FB.settlementGrantReserved(s, pid, slot) && !FB.countyOccupiedOrBesieged(s, pid) &&
        !(pid === p.provinceId && slot === (p.homeSettlement || 0)) &&
        FB.political.consent(s, FB.political.realmReference(ME), 'grant', { provinceId:pid, settlement:slot }).allowed;
    }).map(function (site) {
      return { id:site.provinceId + ':' + site.settlement, provinceId:site.provinceId, settlement:site.settlement };
    });
  };
  var CHOICES = { weapon:'items', land:'sites' };
  function price(n, row, men) { return row.gold ? Math.ceil(row.gold * Math.max(n.table, men)) : 0; }

  /* What a gift costs and brings, and the first thing missing. id names the
     item or village. Without one the quote says whether any can be given. */
  W.quote = function (s, gift, id) {
    var n = s && numbers(s);
    if (!n || !own(NEEDS, gift)) return blocked(FB.T('You do not keep a warband.'));
    var p = s.player, row = n.gifts[gift], have = F.tally(s).count, list = own(CHOICES, gift) ? W[CHOICES[gift]](s) : null;
    var chosen = list && id !== undefined ? list.filter(function (one) { return one.id === id; })[0] : null;
    var last = (p.cooldowns || {})[POWER + ':' + gift], wait = last === undefined ? 0 : last + row.days - s.turn;
    var fx = { count:gift === 'feast' ? row.men : gift === 'land' ? -1 : 0, gifts:row.goodwill,
      loyalty:row.loyalty === undefined ? chosen ? chosen.loyalty : 0 : row.loyalty };
    var change = F.change(s, fx), q = { gift:gift, gold:price(n, row, have), fx:fx,
      chosen:chosen, count:change.count, loyalty:Math.round(change.loyalty), days:row.days };
    q.blocker = FB.ageOf(king(s), s.date.year) < ADULT ? FB.T('You must be at least {age} years old.', { age:ADULT }) :
      p.travel || p.flags && p.flags.in_prison ? FB.T('You must be at your court.') :
      have < NEEDS[gift] ? FB.T('Warriors needed at court: {needed}. You have {current}.', { needed:NEEDS[gift], current:have }) :
      list && !list.length ? gift === 'land' ? FB.T('You have no village to give. A county seat cannot be given.') :
        FB.T('Your armory has nothing to give.') :
      list && id !== undefined && !chosen ? FB.T('You can no longer give this.') :
      wait > 0 ? FB.T('Ready in {days} days.', { days:wait }) :
      p.gold < q.gold ? FB.T('Requires {money:cost}.', { cost:q.gold }) : '';
    q.ok = !q.blocker;
    return q;
  };
  /* One warrior leaves the court to hold the village. */
  function settle(s, site) {
    var me = king(s), place = FB.world.byId[site.provinceId], c = FB.makeCharacter(s, { culture:me.culture, religion:me.religion,
      born:s.date.year - FB.ri(22, 45), station:3, role:'notable', dyn:place.name, quality:2 });
    c.homeProvinceId = site.provinceId;
    if (!FB.assignSettlementLordship(s, site.provinceId, site.settlement, c.id)) return false;
    FB.news(s, FB.msg('news.lordship.player_grant', 'You grant {settlement} to {baron} and their heirs.', {
      settlement:FB.settlementsOf(s, site.provinceId)[site.settlement].name, baron:FB.fullName(c) }));
    return true;
  }
  W.give = function (s, gift, id) {
    var q = W.quote(s, gift, id), p = s.player;
    if (q.ok && own(CHOICES, gift) && !q.chosen) return blocked(FB.T('You can no longer give this.'));
    if (!q.ok) return q;
    if (gift === 'weapon' && !FB.destroyItem(s, id) || gift === 'land' && !settle(s, q.chosen))
      return blocked(FB.T('You can no longer give this.'));
    p.gold -= q.gold;
    p.cooldowns = p.cooldowns || {};
    p.cooldowns[POWER + ':' + gift] = s.turn;
    F.apply(s, q.fx);
    var now = F.tally(s);
    FB.news(s, FB.msg('news.followers.royal_gift', '🛡 Your warriors remember your gift. Warriors at court: {count}. Their loyalty is now {loyalty}.', {
      count:now.count, loyalty:now.loyalty }));
    return q;
  };

  /* Everything the king's screen shows. null where the ruler keeps no warband. */
  W.view = function (s) {
    var terms = W.terms(s, ME), band = F.record(s), other = W.rival(s), n = terms && terms.king;
    if (!n) return null;
    return { terms:terms, now:F.tally(s), goodwill:band ? Math.round(Number(band.gifts) || 0) : 0, generous:W.generous(s),
      giftDue:band && Number.isFinite(band.gifted) ? Math.max(0, band.gifted + n.giftDays - s.turn) : null,
      rival:other && s.chars[other.charId] ? { charId:other.charId, count:other.count, needed:n.rival.men } : null };
  };

  /* ---------- a king the player does not play ---------- */

  /* The warriors at such a court. null where the ruler keeps no warband. */
  W.courtBand = function (s, rid) {
    var terms = rid === ME ? null : W.terms(s, rid), row = terms && s.realms[rid].warbandGifts;
    if (!terms) return null;
    var given = plain(row) && Number.isFinite(row.gifted), seasons = given ? Math.floor((s.turn - row.gifted) / SEASON) : 0;
    var goodwill = given ? Math.max(0, (Number(row.goodwill) || 0) - seasons * (Number(FBDATA.balance.followerGiftFade) || 0)) : 0;
    return { terms:terms, men:Math.max(0, terms.cap + Math.min(0, W.change(s, rid))), gifted:given ? row.gifted : null,
      goodwill:goodwill, generous:goodwill > 0 && goodwill >= terms.king.draw.goodwill };
  };
  /* Adds goodwill after a gift. gift names a feast or treasure. */
  W.courtThanks = function (s, rid, goodwill, gift) {
    var band = W.courtBand(s, rid), realm = s.realms[rid], row = plain(realm.warbandGifts) ? realm.warbandGifts : {};
    if (!band) return;
    row.goodwill = Math.min(Number(FBDATA.balance.followerGiftMost) || 0, band.goodwill + goodwill);
    row.gifted = s.turn;
    if (gift) row[gift] = s.turn;
    realm.warbandGifts = row;
  };
  W.courtQuote = function (s, rid, gift) {
    var band = W.courtBand(s, rid), n = band && band.terms.king, row = n && n.gifts[gift];
    if (!row || row.gold === undefined) return blocked(FB.T('You do not keep a warband.'));
    var last = (plain(s.realms[rid].warbandGifts) ? s.realms[rid].warbandGifts : {})[gift];
    var wait = Number.isFinite(last) ? last + row.days - s.turn : 0;
    var q = { gift:gift, gold:price(n, row, band.men), men:Math.min(row.men || 0, band.terms.cap - band.men), goodwill:row.goodwill };
    q.blocker = wait > 0 ? FB.T('Ready in {days} days.', { days:wait }) :
      !band.men && !q.men ? FB.T('Warriors needed at court: {needed}. You have {current}.', { needed:1, current:0 }) :
      FB.treasuryAvailable(s, rid) < q.gold ? FB.T('Requires {money:cost}.', { cost:q.gold }) : '';
    q.ok = !q.blocker;
    return q;
  };
  /* reserve is what the ruler keeps back for other needs. */
  W.courtGive = function (s, rid, gift, reserve) {
    var q = W.courtQuote(s, rid, gift);
    if (!q.ok) return q;
    if (!FB.treasurySpendOptional(s, rid, q.gold, reserve)) return blocked(FB.T('Requires {money:cost}.', { cost:q.gold }));
    W.courtThanks(s, rid, q.goodwill, gift);
    if (q.men > 0) move(s, rid, q.men, W.terms(s, rid).king.draw.recover);
    return q;
  };
  /* Warriors who had no gift for too long leave. The wait starts when the king
     is first seen. */
  W.courtSeason = function (s, rid) {
    var band = W.courtBand(s, rid), n = band && band.terms.king;
    if (!n) return;
    if (band.gifted === null) { s.realms[rid].warbandGifts = { gifted:s.turn, goodwill:0 }; return; }
    if (s.turn - band.gifted < n.giftDays) return;
    var cap = band.terms.cap, gone = Math.min(Math.ceil(cap * n.insult / 100),
      Math.floor(cap * n.draw.share / 100) + Math.min(0, W.change(s, rid)));
    if (gone > 0) move(s, rid, -gone, n.draw.recover);
  };
})();

/* Sharing the spoils.

   A sovereign ruler with the shared_spoils power (data/government_powers.js)
   decides who gets what war really brought in: the plunder of a raid, a tribute
   or reparations paid into the ruler's own purse, or a thing taken on a
   battlefield. As for everybody else, the money is already in the purse and the
   thing in the armory. Sharing only moves them, so no share is ever worth more
   than what was gained. Money that goes to a separate public treasury is not
   part of the spoils.

   The ruler never has to answer at once. Gains wait together until the ruler
   decides. At the end of a season after that, the ruler's custom decides: it
   shares money and keeps every thing.

   Saved on the player, only once needed:
     spoils        { gold, items, turn } not yet shared. turn is the first gain.
     spoilsCustom  the way chosen as the ruler's custom
   Reading draws no random number and changes nothing. */
(function () {
  'use strict';
  var S = FB.warSpoils = {}, W = FB.kingsWarband, F = FB.riseFollowers;
  var POWER = 'shared_spoils', ME = 'player', ADULT = 16;
  var WAYS = S.ways = ['to_warriors', 'to_great_men', 'to_religion', 'keep_all'];

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  function part(fields) { return { type:'object', fields:fields }; }
  FB.governmentPowers.register(POWER, { numbers:{
    custom:{ type:'string', enum:WAYS }, part:whole(1, 100), days:whole(0, 360),
    warriors:part({ gold:{ type:'number', min:0.01, max:100 }, table:whole(1, 200), loyalty:whole(0, 100), goodwill:whole(0, 100) }),
    great:part({ gold:whole(1, 10000), standing:whole(0, 100) }),
    religion:part({ gold:whole(1, 10000), piety:whole(0, 1000) }),
    anger:whole(0, 100)
  } });

  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function blocked(text) { return { ok:false, blocker:text }; }

  /* The power's numbers for the player, or null. Only a sovereign ruler. */
  S.terms = function (s) {
    var realm = s && s.realms && s.realms[ME];
    if (!realm || !realm.alive || realm.liege || s.player.liege) return null;
    var power = FB.governmentPowers.get(s, ME, POWER);
    return power ? power.numbers : null;
  };
  /* Gains not yet shared, or null. */
  S.pot = function (s) {
    var row = s && s.player && s.player.spoils;
    return plain(row) && Number.isFinite(row.gold) && row.gold >= 0 && Array.isArray(row.items) &&
      Number.isFinite(row.turn) ? row : null;
  };
  S.custom = function (s) {
    var n = S.terms(s);
    if (!n) return null;
    return WAYS.indexOf(s.player.spoilsCustom) >= 0 ? s.player.spoilsCustom : n.custom;
  };
  S.setCustom = function (s, way) {
    if (!S.terms(s) || WAYS.indexOf(way) < 0) return false;
    s.player.spoilsCustom = way;
    return true;
  };

  /* ---------- what war brings in ---------- */

  function hold(s, gold, item) {
    var n = S.terms(s);
    if (!n) return;
    var pot = S.pot(s);
    if (!pot) {
      pot = s.player.spoils = { gold:0, items:[], turn:s.turn };
      FB.news(s, FB.msg('news.spoils.waiting',
        '⚖ War has brought you spoils. You may share them. After {days} days, your custom decides at the end of a season.', {
          days:n.days }));
    }
    pot.gold += gold;
    if (item) pot.items.push(item);
  }
  /* Money war has just put in the ruler's purse. */
  S.gain = function (s, amount) { if (amount > 0) hold(s, amount, null); };

  // A tribute, a payment for peace, or what is paid when the prize slips away.
  function counted(run) {
    return function (s) {
      var before = s.player.gold, out = run.apply(this, arguments);
      S.gain(s, s.player.gold - before);
      return out;
    };
  }
  FB.fns.war_accept_tribute = counted(FB.fns.war_accept_tribute);
  FB.warCapture = counted(FB.warCapture);
  FB.proposeWarPeace = counted(FB.proposeWarPeace);
  // A thing found among the spoils of a won battle.
  var loot = FB.lootItem;
  FB.lootItem = function (s, rarity, source) {
    var ref = loot.apply(this, arguments);
    if (ref && source === 'spoils') hold(s, 0, ref);
    return ref;
  };

  /* ---------- the choice ---------- */

  function warriors(s) { return W.terms(s, ME) ? F.tally(s).count : 0; }
  function portion(full, value, need) { return Math.round(full * Math.min(1, value / need)); }
  /* What one way would do now. things says whether things taken go along. */
  function plan(s, n, way, things) {
    var pot = S.pot(s) || { gold:0, items:[] }, band = warriors(s), great = FB.playerVassals(s);
    var q = { way:way, gain:pot.gold, coin:0, items:[], loyalty:0, goodwill:0, standing:0, great:great.length, piety:0, fx:null };
    var nobody = way === 'to_warriors' && !band || way === 'to_great_men' && !great.length;
    if (way !== 'keep_all' && !nobody) {
      q.coin = Math.max(0, Math.min(Math.ceil(pot.gold * n.part / 100), Math.floor(pot.gold), Math.floor(s.player.gold)));
      if (things) q.items = W.items(s).filter(function (item) { return pot.items.indexOf(item.id) >= 0; });
    }
    var worth = q.items.reduce(function (sum, item) { return sum + item.loyalty; }, 0);
    var given = q.coin > 0 || q.items.length > 0;
    q.kept = way === 'keep_all' || !given && pot.gold >= 1;
    if (q.kept) {
      if (band) q.fx = { loyalty:-n.anger };
    } else if (!given) {
      return q;
    } else if (way === 'to_warriors') {
      var need = n.warriors.gold * Math.max(n.warriors.table, band);
      q.goodwill = portion(n.warriors.goodwill, q.coin, need) + q.items.length * W.terms(s, ME).king.gifts.weapon.goodwill;
      q.fx = { loyalty:portion(n.warriors.loyalty, q.coin, need) + worth, gifts:q.goodwill };
    } else if (way === 'to_great_men') {
      q.standing = portion(n.great.standing, q.coin, n.great.gold * great.length) +
        (worth ? Math.max(1, Math.round(worth / great.length)) : 0);
    } else q.piety = portion(n.religion.piety, q.coin, n.religion.gold) + worth;
    if (q.fx) q.loyalty = Math.round(F.change(s, q.fx).loyalty);
    return q;
  }

  /* What a way costs and brings, and the first thing missing. */
  S.quote = function (s, way) {
    var n = s && S.terms(s);
    if (!n || WAYS.indexOf(way) < 0) return blocked(FB.T('Your rule has no custom of sharing spoils.'));
    if (!S.pot(s)) return blocked(FB.T('You have no spoils to share.'));
    var q = plan(s, n, way, true), p = s.player;
    q.blocker = FB.ageOf(s.chars[p.charId], s.date.year) < ADULT ? FB.T('You must be at least {age} years old.', { age:ADULT }) :
      p.flags && p.flags.in_prison ? FB.T('You must be at your court.') :
      way === 'to_warriors' && !warriors(s) ? FB.T('No warriors serve at your court.') :
      way === 'to_great_men' && !q.great ? FB.T('No great man holds land under you.') :
      way !== 'keep_all' && !q.coin && !q.items.length ? FB.T('Nothing is left of the spoils to give.') : '';
    q.ok = !q.blocker;
    return q;
  };

  function settle(s, q) {
    var p = s.player;
    delete p.spoils;
    q.items.forEach(function (item) {
      var name = FB.itemParam(s, item.id, true);
      if (FB.destroyItem(s, item.id)) FB.news(s, FB.msg('news.spoils.thing', '🎒 You give away {item} with the spoils.', { item:name }));
    });
    p.gold -= q.coin;
    if (q.fx) F.apply(s, q.fx);
    if (q.kept) {
      FB.news(s, q.fx ? FB.msg('news.spoils.kept_angry',
        '💰 You keep all the spoils. Your warriors are angry. Their loyalty is now {loyalty}.', { loyalty:F.tally(s).loyalty })
        : FB.msg('news.spoils.kept', '💰 You keep all the spoils.', {}));
    } else if (!q.coin && !q.items.length) {
      return;
    } else if (q.way === 'to_warriors') {
      FB.news(s, FB.msg('news.spoils.warriors', '🛡 Your warriors get {money:gold} of the spoils. Their loyalty is now {loyalty}.', {
        gold:q.coin, loyalty:F.tally(s).loyalty }));
    } else if (q.way === 'to_great_men') {
      FB.playerVassals(s).forEach(function (rid) {
        var account = FB.treasuryCounterparty(s, rid);
        if (account && q.coin) FB.treasuryTransfer(s, null, account, q.coin / q.great, true);
        FB.adjustStanding(s, FB.political.realmReference(rid), q.standing, POWER);
      });
      FB.news(s, FB.msg('news.spoils.great',
        '👑 Your great men get {money:gold} of the spoils. Standing with each of them rises by {standing}.', {
          gold:q.coin, standing:q.standing }));
    } else {
      p.piety += q.piety;
      FB.news(s, FB.msg('news.spoils.religion', '🕯 You give {money:gold} of the spoils to your religion. Piety gained: {piety}.', {
        gold:q.coin, piety:q.piety }));
    }
  }
  S.decide = function (s, way) {
    var q = S.quote(s, way);
    if (q.ok) settle(s, q);
    return q;
  };

  /* The season step: gains that waited long enough follow the ruler's custom.
     A ruler who no longer shares spoils simply keeps them. */
  S.season = function (s) {
    if (s.player.spoils === undefined) return;
    var n = S.terms(s), pot = S.pot(s);
    if (!n || !pot) delete s.player.spoils;
    else if (s.turn - pot.turn >= n.days) settle(s, plan(s, n, S.custom(s), false));
  };
  var season = F.season;
  F.season = function (s) {
    S.season(s);
    return season.apply(this, arguments);
  };

  /* ---------- a king the player does not play ----------

     Other wars pay such a king nothing, so the spoils are what the player pays
     for peace, as reparations or as a ransom. They wait in the king's treasury:
       realm.spoils { gold, turn }
     The king shares them by the same numbers with the warriors or the great men,
     and first with whoever the custom names. Warriors who had gifts enough come
     after the great men. A custom of keeping everything gives nothing away. */

  S.courtPot = function (s, rid) {
    var row = rid !== ME && s.realms[rid] && s.realms[rid].spoils;
    return plain(row) && row.gold > 0 && Number.isFinite(row.gold) && Number.isFinite(row.turn) ? row : null;
  };
  function courtNumbers(s, rid) {
    var power = FB.kingsAI.terms(s, rid) && FB.governmentPowers.get(s, rid, POWER);
    return power ? power.numbers : null;
  }
  S.courtGain = function (s, rid, amount) {
    if (!(amount > 0) || !courtNumbers(s, rid)) return;
    var pot = S.courtPot(s, rid) || { gold:0, turn:s.turn };
    pot.gold += amount;
    s.realms[rid].spoils = pot;
  };
  function paid(run) {
    return function (s) {
      var rid = s.player.war && s.player.war.enemy, king = rid && courtNumbers(s, rid);
      var before = king ? FB.treasuryAvailable(s, rid) : 0, out = run.apply(this, arguments);
      if (king) S.courtGain(s, rid, FB.treasuryAvailable(s, rid) - before);
      return out;
    };
  }
  FB.warLoseProvince = paid(FB.warLoseProvince);
  FB.fns.war_terms = paid(FB.fns.war_terms);
  FB.fns.war_submission_tribute = paid(FB.fns.war_submission_tribute);
  FB.fns.prison_pay = paid(FB.fns.prison_pay);

  /* What sharing would cost the treasury and bring. */
  S.courtQuote = function (s, rid, way) {
    var n = courtNumbers(s, rid), pot = n && S.courtPot(s, rid), band = pot && W.courtBand(s, rid);
    if (!pot) return blocked(FB.T('You have no spoils to share.'));
    var great = FB.realmDirectVassals(s, rid).slice(), warband = way === WAYS[0], men = band ? band.men : 0;
    var q = { way:way, gain:pot.gold, goodwill:0, standing:0, great:great,
      coin:Math.max(0, Math.min(Math.ceil(pot.gold * n.part / 100), Math.floor(pot.gold), Math.floor(FB.treasuryAvailable(s, rid)))) };
    if (warband) q.goodwill = portion(n.warriors.goodwill, q.coin, n.warriors.gold * Math.max(n.warriors.table, men));
    else q.standing = portion(n.great.standing, q.coin, n.great.gold * Math.max(1, great.length));
    q.blocker = way !== WAYS[0] && way !== WAYS[1] ? FB.T('Your rule has no custom of sharing spoils.') :
      warband && !men ? FB.T('No warriors serve at your court.') :
      !warband && !great.length ? FB.T('No great man holds land under you.') :
      !q.coin ? FB.T('Nothing is left of the spoils to give.') : '';
    q.ok = !q.blocker;
    return q;
  };
  S.courtShare = function (s, rid, way) {
    var q = S.courtQuote(s, rid, way);
    if (!q.ok) return q;
    delete s.realms[rid].spoils;
    if (way === WAYS[0]) {
      FB.treasurySpend(s, rid, q.coin);
      W.courtThanks(s, rid, q.goodwill);
      return q;
    }
    q.great.forEach(function (id) {
      var part = q.coin / q.great.length, account = FB.treasuryCounterparty(s, id);
      FB.treasuryTransfer(s, rid, account, part, true);
      FB.adjustRulerRegard(s, id, rid, q.standing, POWER);
      if (id === ME) FB.news(s, FB.msg('news.spoils.court_great',
        '👑 {ruler} shares the spoils of war with the great men. You get {money:gold}.', { ruler:s.realms[rid].ruler.name, gold:part }));
    });
    return q;
  };
  /* The king's own choice. null when there is nothing to share, or the king
     keeps it. */
  S.courtDecide = function (s, rid) {
    if (!S.courtPot(s, rid)) return null;
    var n = courtNumbers(s, rid), band = n && W.courtBand(s, rid);
    var first = n && n.custom === WAYS[1] || band && band.generous ? [WAYS[1], WAYS[0]] : [WAYS[0], WAYS[1]];
    var way = n && n.custom !== WAYS[3] ? first.filter(function (one) { return S.courtQuote(s, rid, one).ok; })[0] : null;
    if (way) return S.courtShare(s, rid, way);
    delete s.realms[rid].spoils;
    return null;
  };
})();
