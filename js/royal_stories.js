/* The people and places of a king's events.

   An event names one of these lists as its contextSelector
   (FB.eventContextOptions, js/actions.js). Each list gives the living people, the
   other ruler or the county the event can be about, and is empty for anybody but
   a sovereign ruler. The event is dropped when its people or place no longer fit.

     royal_heirs          elder, younger: two grown heirs who will share the realm
     royal_consort        queen: a wife of the ruler
     royal_consort_child  queen, child: a wife and her child under 16 by the ruler
     royal_daughter       daughter: a grown daughter who rules nothing and has no
                          share in the realm
     court_host           the county where the travelling court stays
     court_poor_host      the same, when that county is hungry or ruined
     brother_king         another ruler of the family's divided realm

   Reading draws no random number and changes nothing. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var R = FB.royalStories = {}, ME = 'player', ADULT = 16;

  function king(s) { return s.chars[s.player.charId]; }
  function reigns(s) { return FB.isPlayerSovereign(s) && !s.player.liege; }
  function young(s, c) { return FB.ageOf(c, s.date.year) < ADULT; }
  function people(named) { return { participants:named }; }
  function wives(s) {
    return reigns(s) ? FB.spousesSnapshot(s, king(s)).filter(function (c) { return c.sex === 'f'; }) : [];
  }
  function children(s) {
    return FB.childrenOf(s, king(s)).filter(function (c) { return !c.dead; });
  }
  // The heirs who will share the realm.
  function sharers(s) {
    var view = reigns(s) ? FB.realmDivision.review(s) : null;
    return view && view.shares && !view.singleId ? view.shares.map(function (share) { return share.charId; }) : [];
  }

  R.royal_heirs = function (s) {
    var grown = sharers(s).filter(function (id) { return s.chars[id] && !young(s, s.chars[id]); });
    return grown.slice(1).map(function (id) { return people({ elder:grown[0], younger:id }); });
  };
  R.royal_consort = function (s) {
    return wives(s).map(function (c) { return people({ queen:c.id }); });
  };
  R.royal_consort_child = function (s) {
    var out = [];
    wives(s).forEach(function (queen) {
      children(s).forEach(function (c) {
        if (c.motherId === queen.id && young(s, c)) out.push(people({ queen:queen.id, child:c.id }));
      });
    });
    return out;
  };
  R.royal_daughter = function (s) {
    if (!reigns(s)) return [];
    var daughters = children(s).filter(function (c) {
      return c.sex === 'f' && !young(s, c) && !FB.isReigningRealmRuler(s, c);
    });
    var heirs = daughters.length ? sharers(s) : [];
    return daughters.filter(function (c) { return heirs.indexOf(c.id) < 0; })
      .map(function (c) { return people({ daughter:c.id }); });
  };
  R.court_host = function (s) {
    var at = reigns(s) ? FB.courtTravel.host(s) : null;
    return at ? [{ locationId:at }] : [];
  };
  R.court_poor_host = function (s) {
    return R.court_host(s).filter(function () { return FB.courtTravel.view(s).welcome.poor; });
  };
  R.brother_king = function (s) {
    var out = [];
    (reigns(s) ? FB.realmDivision.brotherKings(s, ME) : []).forEach(function (old) {
      old.kings.forEach(function (row) {
        if (row.kin) out.push({ realmId:row.realmId, rulerGeneration:FB.realmRulerGeneration(s, row.realmId) });
      });
    });
    return out;
  };

  /* Whether a ruler has anything to see on the kingdom screen
     (js/ui_government_powers.js). */
  FB.royalKingdom = function (s) {
    return !!s && !!s.realms && !!s.realms[ME] && !!(FB.kingsWarband.terms(s, ME) || FB.warSpoils.terms(s) ||
      FB.courtTravel.terms(s) || FB.realmDivision.custom(s, ME) || FB.realmDivision.brotherKings(s, ME).length);
  };
})();
