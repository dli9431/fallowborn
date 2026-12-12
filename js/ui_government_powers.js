/* The kingdom screen of an early king, opened from Deeds. It shows the warband,
   where the court is, the planned shares and the brother kings. The card under
   each part opens the sheet where the ruler acts, and Back returns here to the
   same place. A custom the people does not have is said in one line. */
(function () {
  'use strict';
  var UI = FB.ui, SH = UI._shared, ME = 'player';
  function esc(v) { return FB.esc(String(v)); }
  function row(label, value) { return SH.rawKv(label, esc(value)); }
  function line(text) { return text ? '<p class="adesc">' + esc(text) + '</p>' : ''; }
  function county(pid) { return FB.L(FB.world.byId[pid].name); }
  function year(s, turn) { return FB.dateAtTurn(s, turn).year; }
  function part(id, title, html, cards) {
    return SH.reviewFactsCard(title, html, ' data-kingdom-part="' + id + '"') + SH.reviewActionsHtml(cards);
  }

  function warband(s, card) {
    var band = FB.kingsWarband.view(s), spoils = FB.warSpoils.terms(s), pot = spoils && FB.warSpoils.pot(s), html, cards = '';
    if (band) {
      html = row(FB.T('Warriors at your court'), FB.T('{used} of {capacity}', { used:band.now.count, capacity:band.terms.cap })) +
        (band.now.count ? row(FB.T('Loyalty of your warriors'), FB.T('{loyalty} of 100', { loyalty:band.now.loyalty })) +
          line(band.giftDue === 0 ? FB.T('Your warriors feel insulted. They have waited too long for a gift.') :
            band.giftDue === null ? '' : FB.T('They expect another gift within {days} days.', { days:band.giftDue })) :
          line(FB.T('Nobody has sworn to you yet. Hold a feast to win your first warriors.'))) +
        (band.rival ? line(FB.T('{name} is turning your old warriors against you.', { name:s.chars[band.rival.charId].name })) : '');
      cards += card('kingdom-warband', FB.T('Feast and reward your warriors'), FB.T('Feasts, treasure, weapons and villages.'), UI.showWarband);
    } else html = line(FB.T('By custom you keep no warband.'));
    if (spoils) cards += card('kingdom-spoils', FB.T('Share the spoils'), pot ? FB.T('Spoils wait to be shared.') :
      FB.T('Choose your custom for what war brings in.'), UI.showSpoils);
    return part('sworn-men',FB.T('Your warband'), html, cards);
  }

  function court(s, card) {
    var C = FB.courtTravel, travels = C.terms(s), at = travels && C.host(s), next = travels && C.plan(s)[(s.date.season + 1) % 4];
    return part('court', FB.T('Your court'), row(FB.T('Your court stays'), county(at || s.realms[ME].capital)) +
      (travels ? row(FB.T('Plan for next season'), next ? county(next) : FB.T('At home')) +
        line(at ? FB.T('This county feeds your court instead of paying tax.') : FB.T('At home, every county pays its usual tax.')) :
        line(FB.T('By custom your court does not travel.'))),
    travels ? card('kingdom-court', FB.T('Move your court or plan the year'), at ? FB.T('You can settle a local matter here.') :
      FB.T('Another county can feed your court.'), UI.showTravellingCourt) : '');
  }

  function shares(s, card) {
    var view = FB.realmDivision.review(s), single = view && view.singleId && s.chars[view.singleId], html;
    if (!view) html = line(FB.T('By custom the realm is not divided between heirs.'));
    else if (single) html = line(FB.T('{name} is your only heir.', { name:single.name }));
    else if (view.shares) html = view.shares.map(function (share) {
      return row(s.chars[share.charId].name, FB.T('{counties}, seat at {seat}', {
        counties:SH.countyCountText(s, share.counties.length), seat:county(share.seat) }));
    }).join('') + line(view.set ? FB.T('You have set out these shares.') : FB.T('By custom your heirs divide the realm like this.'));
    else html = line(view.heirs.length > 1 ? FB.T('The realm is too small to divide. It goes to one heir.') :
      FB.T('The realm goes whole to one heir.'));
    return part('shares', FB.T('Shares of the realm'), html, view ? card('kingdom-shares', FB.T('Decide about your heirs'),
      FB.T('Set out the shares, let an heir rule early or name one heir.'), UI.showRealmDivision) : '');
  }

  function brothers(s, card) {
    var realms = FB.realmDivision.brotherKings(s, ME);
    return part('brothers', FB.T('Brother {term:king.other}'), realms.map(function (old) {
      return row(FB.L(old.name), FB.T('You hold {n} of {total} shares', { n:old.gathered, total:old.shares })) +
        old.kings.map(function (king) {
          return row(king.name, FB.L(s.realms[king.realmId].name)) + line([
            king.age < 16 ? FB.T('A child of {age}.', { age:king.age }) : '',
            king.guard ? FB.T('You are the guardian of {name}.', { name:king.name }) : king.pact ? FB.T('You have a pact.') : '',
            king.claim ? FB.T('You claim this share until {year}.', { year:year(s, king.claim) }) : '',
            king.open ? FB.T('A new ruler. You can decide what to do for {days} more days.', { days:king.open - s.turn }) : ''
          ].filter(Boolean).join(' '));
        }).join('');
    }).join('') || line(FB.T('No other ruler shares an old realm with your family.')),
    realms.length ? card('kingdom-brothers', FB.T('Deal with the brother {term:king.other}'),
      FB.T('Make a pact, protect a child or claim a share.'), UI.showBrotherKings) : '');
  }

  /* view restores the place a player came back to. */
  UI.showKingdom = function (view) {
    var s = FB.state, open = {}, body;
    if (!FB.royalKingdom(s)) {
      if (view) UI.closeModal();
      return false;
    }
    FB.game.setPaused(true);
    function card(id, label, note, show) {
      open[id] = show;
      return SH.reviewActionCardHtml({ id:id, label:label, note:note });
    }
    UI.openModal(FB.T('Your {term:kingdom}'), '<div class="gm-body-text" data-kingdom>' + warband(s, card) + court(s, card) +
      shares(s, card) + brothers(s, card) + '</div><div class="gm-footer"><button type="button" class="btn" id="kingdom-close">' +
      esc(FB.T('Close')) + '</button></div>', { modalClass:'fullsheet-modal', historyView:true, noFocus:!!view });
    body = SH.$('gm-body');
    SH.$('kingdom-close').addEventListener('click', UI.closeModal);
    Object.keys(open).forEach(function (id) {
      var button = SH.$(id);
      if (view && view.focus === id) button.focus({ preventScroll:true });
      button.addEventListener('click', function () {
        var place = { top:body.scrollTop, focus:id };
        open[id](null, function () { UI.showKingdom(place); });
      });
    });
    if (view) body.scrollTop = view.top;
    return true;
  };
})();
