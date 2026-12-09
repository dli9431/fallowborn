/* What kings the player does not play do with their powers.

   A sovereign ruler with the king_choices power (data/government_powers.js) may
   make one choice each season. FB.generateVassalCampaigns (js/wars.js) asks each
   realm once a season, after its choice of war. The king goes through the
   choices below in order, and a roll under the chance the data gives decides
   whether the king looks at each one. The first that can be done and paid for is
   done.
     spoils    share what the player paid for peace (FB.warSpoils)
     shares    buy or claim the share of a weaker ruler of the old realm
     brothers  call a pact partner to war, guard a child, accept a new ruler or
               make a pact (FB.realmDivision)
     heirs     let a grown heir rule a share already
     gift      a feast or treasure for the warriors (FB.kingsWarband)
     travel    take the court to a county the king holds (FB.courtTravel)
   Each uses the player's numbers and prices and the same transactions. A king
   who cannot pay without touching the reserve does without.

   The data also keeps the map healthy. A king waits shareYears after a division
   before taking a share, so a realm is not one again at once, and the
   realm_division power limits how many kingdoms it can become.

   Saved on the realm once there is a choice:
     kingChoice { season, id }
   The rolls have their own seed, so they move no other chance in the game.
   Reading draws no random number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var A = FB.kingsAI = {}, D = FB.realmDivision, W = FB.kingsWarband, C = FB.courtTravel;
  var POWER = 'king_choices', ME = 'player', ADULT = 16, SEASON = 90, YEAR = 360;

  function whole(min, max) { return { type:'integer', min:min, max:max }; }
  var percent = whole(0, 100);
  FB.governmentPowers.register(POWER, { numbers:{
    keep:whole(0, 1000), heirAge:whole(ADULT, 120), heirs:whole(0, 8), shareYears:whole(0, 300),
    shareStrength:{ type:'number', min:0, max:100 },
    chances:{ type:'object', fields:{
      spoils:percent, shares:percent, brothers:percent, heirs:percent, gift:percent, travel:percent } }
  } });

  /* The power's numbers for a realm that decides for itself, or null. */
  A.terms = function (s, rid) {
    var realm = rid !== ME && s.realms[rid];
    if (!realm || !realm.alive || realm.liege || !realm.ruler) return null;
    var power = FB.governmentPowers.get(s, rid, POWER);
    return power ? power.numbers : null;
  };
  /* What the king keeps back, and what is left to spend. */
  A.reserve = function (s, rid, n) {
    var books = FB.treasurySummary(s, rid);
    return books && !books.recovering ? books.reserveTarget * n.keep / 100 : Infinity;
  };
  A.purse = function (s, rid, n) { return Math.max(0, FB.treasuryAvailable(s, rid) - A.reserve(s, rid, n)); };

  /* ---------- rulers who share a divided realm ---------- */

  var DEED = {};
  D.brotherDeeds.forEach(function (id) { DEED[id] = id; });

  function brothers(s, rid, n) {
    var list = [], mine = null;
    D.brotherKings(s, rid).forEach(function (old) {
      var ripe = s.turn - (old.until - old.terms.years * YEAR) >= n.shareYears * YEAR;
      old.kings.forEach(function (row) {
        if (mine === null) mine = FB.realmStrength(s, rid);
        var strength = FB.realmStrength(s, row.realmId);
        // A share this king may take: not from a partner or a ward.
        list.push({ row:row, strength:strength, weak:ripe && !row.pact && !row.guard && mine >= n.shareStrength * strength });
      });
    });
    return list;
  }
  function deal(s, rid, n, deed, on) {
    var q = D.quoteBrother(s, deed, rid, on);
    return q.ok && q.gold <= A.purse(s, rid, n) && D.dealBrother(s, deed, rid, on).ok ? { deed:deed, on:on } : null;
  }
  // A claim costs support. No king claims a share into an open revolt.
  function bearable(s, rid, on) {
    var q = D.quoteBrother(s, DEED.claim, rid, on);
    return q.ok && (!q.support || FB.realmHeldCounties(s, rid).every(function (pid) {
      return FB.countyPopularSupport(s, pid) - q.support > FBDATA.balance.revoltArmedSupport;
    }));
  }

  /* ---------- the choices, in order ---------- */

  var choices = {
    spoils:function (s, rid) { return FB.warSpoils.courtDecide(s, rid); },
    shares:function (s, rid, n) {
      var list = brothers(s, rid, n), done = null;
      // One open claim at a time.
      if (list.some(function (one) { return one.row.claim; })) return null;
      list.filter(function (one) {
        return one.weak && !FB.truceExpiry(s, rid, one.row.realmId);
      }).sort(function (a, b) { return a.strength - b.strength || (a.row.realmId < b.row.realmId ? -1 : 1); }).some(function (one) {
        var on = one.row.realmId;
        done = deal(s, rid, n, DEED.buy, on) ||
          (FB.realmsAdjacent(s, rid, on) && bearable(s, rid, on) ? deal(s, rid, n, DEED.claim, on) : null);
        return !!done;
      });
      return done;
    },
    brothers:function (s, rid, n) {
      var list = brothers(s, rid, n), done = null;
      [DEED.war, DEED.guard, DEED.accept, DEED.pact].some(function (deed) {
        return list.some(function (one) {
          // A ward is not called to war. A share the king may take gets no promise.
          if (deed === DEED.war ? !one.row.guard : !one.weak) done = deal(s, rid, n, deed, one.row.realmId);
          return !!done;
        });
      });
      return done;
    },
    heirs:function (s, rid, n) {
      if (!n.heirs || D.rulerAge(s, rid) < n.heirAge) return null;
      var view = D.courtShares(s, rid);
      var next = view && view.seated < n.heirs && view.heirs.filter(function (q) { return q.ok; })[0];
      var done = next && D.giveCourtShare(s, rid, next.memberId);
      return done && done.ok ? done : null;
    },
    gift:function (s, rid, n) {
      var band = W.courtBand(s, rid), done = null;
      if (!band || band.men >= band.terms.cap && band.gifted !== null &&
          s.turn - band.gifted < band.terms.king.giftDays - SEASON) return null;
      // Treasure comes out of plenty. A feast will do.
      var rich = FB.treasuryAvailable(s, rid) - (FB.treasurySummary(s, rid) || { reserveTarget:Infinity }).reserveTarget;
      [{ id:W.gifts[1], purse:band.men >= band.terms.cap ? Math.min(rich, A.purse(s, rid, n)) : -1 },
        { id:W.gifts[0], purse:A.purse(s, rid, n) }].some(function (one) {
        var q = W.courtQuote(s, rid, one.id);
        if (q.ok && q.gold <= one.purse) done = W.courtGive(s, rid, one.id, A.reserve(s, rid, n));
        return !!done && done.ok;
      });
      return done && done.ok ? done : null;
    },
    travel:function (s, rid, n) {
      var pid = FB.isRealmAtWar(s, rid) ? null : C.courtChoices(s, rid)[0];
      if (!pid) return null;
      var q = C.courtQuote(s, rid, pid);
      if (!q.ok || q.cost > A.purse(s, rid, n)) return null;
      var done = C.courtVisit(s, rid, pid, A.reserve(s, rid, n));
      return done.ok ? done : null;
    }
  };
  A.choices = Object.keys(choices);

  /* One realm's season. Returns the choice made, or null. */
  A.season = function (s, rid) {
    var n = A.terms(s, rid), realm = s.realms[rid], now = s.date.year * 4 + s.date.season, made = null;
    if (!n || realm.kingChoice && realm.kingChoice.season === now) return null;
    if (D.rulerAge(s, rid) < ADULT || FB.intrigueRealmRulerCaptive(s, rid)) return null;
    var rolls = FB.withSeed([POWER, s.seed, rid, now].join('|'), function () {
      return A.choices.map(function () { return FB.rng() * 100; });
    });
    A.choices.some(function (id, i) {
      var done = rolls[i] < n.chances[id] ? choices[id](s, rid, n) : null;
      if (done) made = { id:id, done:done };
      return !!done;
    });
    if (made) realm.kingChoice = { season:now, id:made.id };
    W.courtSeason(s, rid);
    return made;
  };
})();
