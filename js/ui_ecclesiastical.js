/* Retained shared government review; spiritual and temporal facts stay distinct. */
(function () {
  'use strict';
  var UI = FB.ui, SH = UI._shared, E = FB.ecclesiasticalGovernment;
  function esc(v) { return FB.esc(String(v)); }
  function kv(k,v) { return SH.kv(k,esc(v)); }
  function reason(id) {
    return {
      occupied:FB.T('The institution does not control this jurisdiction.'),
      vacancy:FB.T('The church office is vacant.'),
      recognition:FB.T('The selected incumbent still needs temporal recognition.'),
      chapter:FB.T('The chapter has not assented to the current government.'),
      canonical_election:FB.T('Selection belongs to the existing religious election.'),
      qualification:FB.T('The candidate must qualify for the church office and live at the see.'),
      occupied_office:FB.T('The spiritual office already has an incumbent.'),
      petition_required:FB.T('File your candidacy through Bishoprics for the next institution session.'),
      no_incumbent:FB.T('Only the current incumbent may resign.'),
      no_cause:FB.T('Only someone who no longer qualifies for the church office can be removed.'),
      funds:FB.T('The public treasury cannot pay this cost while retaining its reserve.'),
      rights:FB.T('You have no right to make this decision here.'),
      consent:FB.T('The required members have not assented.'),
      unavailable:FB.T('The religious community is unavailable at this place or date.'),
      lay_refusal:FB.T('The lay superior cannot or will not recognize these temporal rights.'),
      already_recognized:FB.T('No new temporal recognition is required.'),
      different_incumbent:FB.T('The ruler of this land must already hold the church office.'),
      outside_scope:FB.T('Resolve occupation, war, subordinate courts or an existing managed constitution first.'),
      missing_binding:FB.T('This needs a church office, its institution and land to govern.'),
      duplicate_binding:FB.T('This church office already governs other land.'),
      withheld:FB.T('The existing government withholds consent.')
    }[id] || FB.T('Review the current terms again.');
  }
  function powerName(id) { return { revenue:FB.T('Public receipts'),peace:FB.T('Local jurisdiction'),defence:FB.T('Local defence'),levy:FB.T('Military service') }[id] || id; }
  E.conversionBindings = function (s,rid) {
    var ruler = FB.realmRulerCharacterSnapshot(s,rid), out = [], defs = FB.localInstitutionDefinitions(s);
    if (!ruler || E.active(s,rid)) return out;
    Object.keys(FB.religiousOffices(s)).forEach(function (id) {
      var o = FB.religiousOffices(s)[id], holder = FB.religiousOfficeSnapshot(s,id), localId = null;
      if (o.head.local) Object.keys(defs).some(function (key) { if (defs[key].officeId === id) { localId = key; return true; } return false; });
      var c = o.head.succession === 'papal_election' ? holder && holder.id === rid && FB.papalOfficeIncumbentSnapshot(s,id) : holder;
      if (!c || c.id !== ruler.id) return;
      Object.keys(FBDATA.ecclesiasticalProfiles).forEach(function (profileId) {
        var p = FBDATA.ecclesiasticalProfiles[profileId];
        if (p.source === 'papal_election' ? o.head.succession === 'papal_election' : !!o.head.local)
          out.push({ profileId:profileId,officeId:id,institutionId:localId });
      });
    });
    return out;
  };
  /* What a ruler the player does not play chose this season
     (js/government_church_ai.js). */
  function choiceText(id) {
    return { answer:FB.T('Answered the demands that were waiting'),home:FB.T('Sought a way home from exile'),
      peace:FB.T('Proclaimed a holy peace'),protector:FB.T('Took a protector or went to law against one'),
      lease:FB.T('Leased a county') }[id] || '';
  }
  /* What each power's card says now, and whether something waits for the ruler. */
  function landsStatus(s,rid) {
    var L = FB.churchLands,now = L.view(s,rid),p = now.protector,parts = [];
    if (now.guarded) parts.push(!p ? FB.T('Nobody protects these lands.') : p.held ?
      FB.T('{name} takes the dues of {place}.',{ name:p.name,place:FB.world.byId[p.held].name }) : FB.T('Protector: {name}.',{ name:p.name }));
    if (now.lands) parts.push(FB.T('Counties leased: {leased} of {count}.',{ leased:L.status(s,rid).leased.length,count:now.counties.length }));
    return { note:parts.join(' '),warn:!!p && (!!p.held || p.unpaid) };
  }
  function peaceStatus(s,rid) {
    var now = FB.churchPeace.view(s,rid),parts = [];
    if (now.peace) parts.push(now.now ? FB.T('A holy peace holds until {year}.',{ year:yearAt(s,now.now.end) }) : FB.T('No holy peace is proclaimed.'));
    if (now.refuge && now.fugitives.length) parts.push(FB.T('People asking for sanctuary: {count}.',{ count:now.fugitives.length }));
    if (now.pilgrims) parts.push(FB.T('Places of pilgrimage: {count}.',{ count:now.counties.length }));
    return { note:parts.join(' '),warn:now.refuge && now.fugitives.length > 0 };
  }
  function factionsStatus(s,rid) {
    var now = FB.churchFactions.view(s,rid),parts = [];
    var waiting = now.groups.filter(function (g) { return !!g.ask; }).length,shut = now.groups.some(function (g) { return g.gates; });
    if (now.exile) return { note:FB.T('In exile until {year}.',{ year:yearAt(s,now.exile.until) }),warn:true };
    if (shut) parts.push(FB.T('The gates of {place} are shut.',{ place:place(s,rid) }));
    parts.push(waiting ? FB.T('Demands waiting for an answer: {count}.',{ count:waiting }) : FB.T('Nobody asks for anything now.'));
    return { note:parts.join(' '),warn:shut || waiting > 0 };
  }
  function powerCard(id,label,status,about) {
    return SH.reviewActionCardHtml({ id:id,label:label,warn:status.warn,note:status.note,details:'<p>' + esc(about) + '</p>' });
  }

  /* The ruler's sheet. The actions come first, then the person and the money,
     then the legal terms behind one disclosure. */
  UI.showEcclesiasticalGovernment = function (rid,view) {
    var s = FB.state,r = E.row(s,rid),p = E.profile(s,rid),entries = [],facts = '',actions = '',people = '',summary = '';
    view = view || {};
    function add(label,q,apply,details,act) {
      if (!q) return;
      var index = entries.length; entries.push({ label:label,q:q,apply:apply,act:act });
      actions += SH.reviewActionCardHtml({ id:'ecclesiastical-action-' + index,label:label,
        disabled:!q.allowed,warn:!q.allowed,note:q.allowed ? FB.T('Immediate cost: {money:amount}.',{ amount:q.cost }) : reason(q.reason),
        details:'<p>' + esc(details) + '</p>',data:{ ecclesiasticalReview:index } });
    }
    if (r && p) {
      var c = E.incumbent(s,rid),def = r.institutionId && FB.localInstitutionDefinitions(s)[r.institutionId];
      var exile = FB.churchFactions && FB.churchFactions.exiled(s,rid),chosen = FB.churchAI && FB.churchAI.decided(s,rid);
      summary = kv(FB.T('Spiritual status'),c ? FB.T('Occupied') : FB.T('Vacant')) +
        kv(FB.T('Temporal status'),exile ? FB.T('In exile until {year}',{ year:yearAt(s,exile.until) }) :
          E.recognized(s,rid) ? FB.T('Recognized') : FB.T('Interim administration')) +
        (chosen && !(c && c.id === s.player.charId) ? kv(FB.T('This season'),choiceText(chosen)) : '') +
        kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) + kv(FB.T('Public reserve'),FB.money(p.reserve,s)) +
        kv(FB.T('Household money'),FB.money(s.player.gold,s));
      facts = kv(FB.T('Institution'),s.realms[rid].name) +
        kv(FB.T('Constitution'),FB.dataText(s,s.player.charId,'ecclesiasticalProfile',r.profileId,p,'name',{})) +
        kv(FB.T('Spiritual office'),def ? FB.localInstitutionName(r.institutionId,s) : FB.religiousHeadTitle(s,s.realms[rid].religion)) +
        kv(FB.T('Vacancy powers'),p.interim.map(powerName).join(', ')) +
        kv(FB.T('Chapter assent'),!p.chapter ? FB.T('Not separately required') : E.chapter(s,rid) ? FB.T('Assent') : FB.T('Withheld')) +
        kv(FB.T('Lay superior'),s.realms[rid].liege ? s.realms[s.realms[rid].liege].name : FB.T('None'));
      if (c) people = SH.reviewPeopleHtml(SH.reviewPersonHtml(c,FB.T('Holder of the church office'),'ecclesiastical-person'));
      r.scope.forEach(function (pid) { facts += kv(FB.world.byId[pid].name,E.controlled(s,rid,pid) ? FB.T('Institutional public jurisdiction') : FB.T('Outside current temporal control')); });
      var rights = (s.authority.rights || []).filter(function (right) { return right.beneficiary && right.beneficiary.kind === 'realm' && right.beneficiary.id === rid && right.status === 'active'; });
      facts += kv(FB.T('Existing institutional rights'),rights.length) + kv(FB.T('Succession'),FB.T('Office and public property are not inherited by the incumbent’s household'));
      if (p.layRecognition) add(FB.T('Review temporal recognition'),E.review(s,rid,'recognize',{}),E.apply,
        FB.T('The lay superior recognizes public jurisdiction only. This neither elects nor consecrates a spiritual incumbent.'),FB.T('Give recognition'));
      if (p.source === 'local_office' || p.source === 'institution_profile') {
        add(FB.T('Review your appointment'),E.review(s,rid,'appoint',{ candidateId:s.player.charId }),E.apply,
          FB.T('The chapter, office qualification, residence and actual public funds are checked. Standing or wealth alone grants no spiritual office.'),FB.T('Take the office'));
        if (c && c.id === s.player.charId) add(FB.T('Review resignation'),E.review(s,rid,'resign',
          p.source === 'institution_profile' ? {} : { characterId:c.id }),E.apply,
          FB.T('Resignation vacates the spiritual office. The institution retains its public property and obligations; your household retains its own possessions.'),FB.T('Resign the office'));
        if (!c) add(FB.T('Review removal of an ineligible holder'),E.review(s,rid,'remove',{}),E.apply,
          FB.T('Only a recorded holder who no longer meets the spiritual office requirements may be removed through this review.'),FB.T('Remove the holder'));
      }
    } else {
      summary = kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s));
      facts = kv(FB.T('Institution'),s.realms[rid].name);
      E.conversionBindings(s,rid).forEach(function (t) {
        var def = FBDATA.ecclesiasticalProfiles[t.profileId];
        add(FB.T('Review constitution: {name}',{ name:FB.dataText(s,s.player.charId,'ecclesiasticalProfile',t.profileId,def,'name',{}) }),
          E.conversionQuote(s,rid,t),E.convert,FB.T('Bind existing temporal jurisdiction to the current spiritual incumbent. No election, new person, property transfer or household confiscation takes place.'));
      });
    }
    // What the ruler does each season comes before the rarer reviews.
    var powers = (FB.churchLands.view(s,rid) ? powerCard('ecclesiastical-lands',FB.T('Lands and protector'),landsStatus(s,rid),
        FB.T('See how each county is run and who defends it.')) : '') +
      (FB.churchPeace && FB.churchPeace.view(s,rid) ? powerCard('ecclesiastical-peace',FB.T('Peace, sanctuary and pilgrims'),peaceStatus(s,rid),
        FB.T('Proclaim a holy peace, shelter or turn away the pursued and look after pilgrims.')) : '') +
      (FB.churchFactions && FB.churchFactions.view(s,rid) ? powerCard('ecclesiastical-factions',FB.T('Trouble at home'),factionsStatus(s,rid),
        FB.T('Answer the chapter, the townspeople and the local families, or win back the see if you are driven out.')) : '');
    var legal = !!view.legal;
    UI.openModal(FB.T('Ecclesiastical government'),'<div data-ecclesiastical-list data-modal-scroll>' +
      SH.reviewActionsHtml(powers + actions) + SH.reviewFactsCard(FB.T('Office and public money'),people + summary) +
      '<section class="ecclesiastical-legal"><button type="button" class="large-list-section-toggle" id="ecclesiastical-legal-toggle" ' +
      'aria-expanded="' + legal + '" aria-controls="ecclesiastical-legal"><span class="large-list-section-title">' + esc(FB.T('Legal details')) +
      '</span><span class="large-list-section-caret" aria-hidden="true">' + (legal ? '▾' : '▸') + '</span></button>' +
      '<div class="large-list-section-body' + (legal ? '' : ' hidden') + '" id="ecclesiastical-legal">' +
      SH.reviewFactsCard(FB.T('Office and temporal jurisdiction'),facts) + '</div></section></div>',
      { modalClass:'fullsheet-modal',titleDetailsHtml:'<p>' + esc(FB.T('Religious office, temporal control, institutional property and private household property have separate authority. Military obligations still require ordinary troops, supplies and public funds.')) + '</p>' });
    var body = SH.$('gm-body'), list = body.querySelector('[data-ecclesiastical-list]'), toggle = SH.$('ecclesiastical-legal-toggle');
    FB.paintFaces(body,s);
    function position() { return { scroll:list.scrollTop,bodyScroll:body.scrollTop,focus:document.activeElement && document.activeElement.id,
      legal:toggle.getAttribute('aria-expanded') === 'true',
      details:Array.from(list.querySelectorAll('.settcard-info[aria-expanded="true"]')).map(function (n) { return n.getAttribute('aria-controls'); }) }; }
    toggle.onclick = function () {
      var open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded',String(open));
      toggle.querySelector('.large-list-section-caret').textContent = open ? '▾' : '▸';
      SH.$('ecclesiastical-legal').classList.toggle('hidden',!open);
    };
    (view.details || []).forEach(function (id) { var n = list.querySelector('[aria-controls="' + id + '"]'); if (n) n.click(); });
    list.scrollTop = view.scroll || 0; body.scrollTop = view.bodyScroll || 0;
    if (view.focus && SH.$(view.focus)) SH.$(view.focus).focus({ preventScroll:true });
    var landsCard = SH.$('ecclesiastical-lands');
    if (landsCard) landsCard.onclick = function () {
      var pos = position();
      UI.showChurchLands(rid,{ up:function () { UI.showEcclesiasticalGovernment(rid,pos); } });
    };
    var peaceCard = SH.$('ecclesiastical-peace');
    if (peaceCard) peaceCard.onclick = function () {
      var pos = position();
      UI.showChurchPeace(rid,{ up:function () { UI.showEcclesiasticalGovernment(rid,pos); } });
    };
    var factionsCard = SH.$('ecclesiastical-factions');
    if (factionsCard) factionsCard.onclick = function () {
      var pos = position();
      UI.showChurchFactions(rid,{ up:function () { UI.showEcclesiasticalGovernment(rid,pos); } });
    };
    var person = SH.$('ecclesiastical-person');
    if (person) person.onclick = function () {
      var incumbent = E.incumbent(s,rid);
      if (incumbent) UI.showCharModal(incumbent.id, {
        view:'ecclesiastical-government',realmId:rid,restore:position()
      });
    };
    list.querySelectorAll('[data-ecclesiastical-review]').forEach(function (button) {
      button.onclick = function () {
        var entry = entries[Number(button.getAttribute('data-ecclesiastical-review'))],q = entry.q,pos = position();
        function back() { UI.showEcclesiasticalGovernment(rid,pos); }
        var binding = r || q.terms, institution = binding.institutionId && FB.localInstitutionDefinitions(s)[binding.institutionId];
        var detail = kv(FB.T('Institution'),s.realms[rid].name) +
          kv(FB.T('Spiritual office'),institution ? FB.localInstitutionName(binding.institutionId,s) : FB.religiousHeadTitle(s,s.realms[rid].religion)) +
          kv(FB.T('Public cost'),FB.money(q.cost,s)) + kv(FB.T('Household property'),FB.T('Retained by its existing owners'));
        var cid = q.terms.candidateId || q.terms.characterId || q.stamp.incumbent && q.stamp.incumbent.id || q.stamp.office && q.stamp.office.id;
        if (cid && s.chars[cid]) detail = SH.reviewPeopleHtml(SH.reviewPersonHtml(s.chars[cid],FB.T('Participant'),null)) + detail;
        (r ? r.scope : q.scopes).forEach(function (pid) { detail += kv(FB.T('County'),FB.world.byId[pid].name); });
        if (institution && institution.chapterId) detail += kv(FB.T('Chapter'),FB.localInstitutionName(institution.chapterId,s));
        if (s.realms[rid].liege) detail += kv(FB.T('Lay superior'),s.realms[s.realms[rid].liege].name);
        UI.openModal(entry.label,SH.reviewFactsCard(FB.T('Exact decision terms'),detail) +
          SH.reviewActionsHtml(SH.reviewActionCardHtml({ id:'ecclesiastical-confirm',label:entry.act || entry.label,
            note:FB.T('Office, consent, control and public funds are checked again.') })),
          { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back });
        FB.paintFaces(SH.$('gm-body'),s);
        SH.$('ecclesiastical-confirm').onclick = function () {
          var success = s === FB.state && entry.apply(s,q);
          var heirs = success && q.action === 'resign' && FB.game.officeHandoverHeirs ? FB.game.officeHandoverHeirs(s) : [];
          if (heirs.length) { showOfficeHandover(s,heirs,back); return; }
          UI.openModal(success ? FB.T('Decision recorded') : FB.T('Terms changed'),SH.reviewFactsCard('',
            esc(success ? FB.T('The institutional decision is recorded.') : FB.T('Review current terms again. Nothing was spent.'))) +
            '<button class="actionbtn" type="button" id="ecclesiastical-continue">' + esc(FB.T('Continue')) + '</button>',{ replaceView:true });
          SH.$('ecclesiastical-continue').onclick = function () { SH.modalHistoryBack(back); };
          if (SH.markActionsDirty) SH.markActionsDirty();
        };
      };
    });
  };

  /* After resigning a church office the campaign opened with, the player may
     go on at once as a relative, as at the holder's death. Staying keeps the
     former holder as head of the house. */
  function showOfficeHandover(s,heirs,back) {
    var me = s.chars[s.player.charId], cards = heirs.map(function (c) {
      return SH.reviewActionCardHtml({ id:'office-handover-' + c.id,label:FB.T('Continue as {name}',{ name:FB.fullName(c) }),
        note:FB.T('Age {age}',{ age:FB.ageOf(c,s.date.year) }),data:{ officeHeir:c.id } });
    }).join('') + SH.reviewActionCardHtml({ id:'office-handover-stay',label:FB.T('Stay as head of the house'),
      note:FB.T('Keep playing as {name}.',{ name:FB.fullName(me) }) });
    UI.openModal(FB.T('Hand over the house'),SH.reviewFactsCard(FB.T('Decision recorded'),
      esc(FB.T('You no longer hold the office. Its own rules choose the next holder, and its lands stay with it. A relative can take over the house now, with the family’s own money and land.'))) +
      SH.reviewActionsHtml(cards),{ replaceView:true,modalClass:'fullsheet-modal' });
    SH.$('office-handover-stay').onclick = function () { SH.modalHistoryBack(back); };
    heirs.forEach(function (c) {
      SH.$('office-handover-' + c.id).onclick = function () {
        UI.closeModal();
        if (s === FB.state && FB.game.officeHandover(c.id) !== false) UI.refresh();
      };
    });
    if (SH.markActionsDirty) SH.markActionsDirty();
  }

  /* ---------- lands and protector (js/government_church_lands.js) ---------- */

  function yearAt(s,turn) { return FB.dateAtTurn(s,turn).year; }
  function lordName(s,id) { return s.realms[id] ? FB.L(s.realms[id].name) : id; }
  function personName(s,id) { return s.chars[id] ? FB.fullName(s.chars[id]) : FB.T('Unknown'); }
  function changeText(change) {
    return change >= 0 ? FB.T('about {money:amount} more each season',{ amount:change }) :
      FB.T('about {money:amount} less each season',{ amount:-change });
  }
  function payText(q) {
    return q.share ? FB.T('{share}% of the income each season',{ share:q.share }) : FB.T('{money:pay} each season',{ pay:q.pay });
  }
  function runBy(s,row) {
    return !row ? FB.T('Custom') : row.steward ? FB.T('Steward: {name}',{ name:personName(s,row.steward) }) :
      row.farmed ? FB.T('Farmed directly') :
      FB.T('Leased to {name} until {year}',{ name:lordName(s,row.tenant),year:yearAt(s,row.end) });
  }
  /* What a deed is called, what it brings and what to know about it. */
  function landDeed(s,q) {
    var t = q.terms,place = q.provinceId && FB.world.byId[q.provinceId].name;
    return {
      land_steward:function () { return { label:t.stewardId ? FB.T('Send {name} as steward',{ name:personName(s,t.stewardId) }) : FB.T('Send a steward'),
        result:FB.T('Income: {change}',{ change:changeText(q.change) }),
        about:FB.T('A steward who lives in these lands runs the county for a wage. The better their stewardship, the more it brings in.') }; },
      land_lease:function () { return { label:t.tenantId ? FB.T('Lease to {name}',{ name:lordName(s,t.tenantId) }) : FB.T('Lease this county'),
        result:FB.T('You get {money:fine} now and {money:rent} each season until {year}.',{ fine:q.fine,rent:q.rent,year:yearAt(s,q.end) }),
        about:FB.T('The tenant keeps what the county brings in. The rent stays the same until the lease ends, and you cannot end it early.') }; },
      land_farm:function () { return { label:FB.T('Farm it directly'),
        result:FB.T('Income: {change}. Popular support: -{support}.',{ change:changeText(q.change),support:q.support }),
        about:FB.T('You pay to stock the land and work it yourself. People lose their holdings and resent it.') }; },
      land_recall:function () { return { label:FB.T('Return it to custom'),
        result:FB.T('The county is run by custom again.'),about:FB.T('What you paid to begin is not returned.') }; },
      guard_hire:function () { var name = t.lord ? lordName(s,t.lord) : personName(s,t.captain); return { label:FB.T('Take {name} as protector',{ name:name }),
        result:FB.T('{men} for {pay}. Chance to seize a county: {risk}% each season.',{ men:SH.menText(s,q.men),pay:payText(q),risk:q.risk }),
        about:FB.T('They defend these lands with their own men. The stronger they are beside you, the likelier they are to treat the land as their own. This replaces any protector you have.') }; },
      guard_confirm:function () { return { label:FB.T('Confirm the protector by charter'),
        result:FB.T('Their pay becomes {pay}. They seize nothing before {year}.',{ pay:payText(q),year:yearAt(s,q.until) }),
        about:FB.T('A charter fixes what the protector may take. They give back any county they hold.') }; },
      guard_dismiss:function () { return { label:FB.T('Dismiss the protector'),
        result:FB.T('These lands lose their protector.'),about:FB.T('A lord who is dismissed thinks less of you.') }; },
      guard_court:function () { return { label:FB.T('Take the protector to court'),
        result:FB.T('{chance}% chance to win back {place}.',{ chance:q.chance,place:place }),
        about:FB.T('Your learning helps. A strong protector is harder to move. A lord you take to court thinks less of you, win or lose.') }; },
      guard_appeal:function () { return { label:q.superior ? FB.T('Appeal to {name}',{ name:lordName(s,q.superior) }) : FB.T('Appeal to a superior'),
        result:FB.T('The protector must give back {place}.',{ place:place }),
        about:FB.T('A superior helps if they think at least as well of you as of your protector.') }; }
    }[q.deed]();
  }
  function costText(q) { return q.cost > 0 ? FB.T('Costs {money:cost}.',{ cost:q.cost }) : FB.T('No cost.'); }

  /* view.up draws the sheet this one was opened from. */
  UI.showChurchLands = function (rid,view) {
    var s = FB.state,L = FB.churchLands,now = L.view(s,rid),c = E.incumbent(s,rid),mine = !!c && c.id === s.player.charId,entries = [];
    view = view || {};
    function up() { if (view.up) view.up(); else UI.showEcclesiasticalGovernment(rid); }
    if (!now) return up();
    // One card for one deed, whatever the number of ways to pay for it.
    function card(deed,choices) {
      var quotes = choices.map(function (terms) { return L.quote(s,rid,deed,terms); }).filter(Boolean);
      if (!mine || !quotes.length) return '';
      var open = quotes.filter(function (q) { return q.ok; }),q = open[0] || quotes[0],text = landDeed(s,q),index = entries.length;
      entries.push({ label:text.label,about:text.about,quotes:open });
      return SH.reviewActionCardHtml({ id:'church-lands-action-' + index,label:text.label,disabled:!open.length,warn:!open.length,
        note:open.length ? costText(q) + ' ' + text.result : q.blocker,
        details:'<p>' + esc(text.about) + '</p>',data:{ churchLandsReview:index,deed:deed } });
    }
    var p = now.protector,steward = mine && now.lands ? L.stewards(s,rid)[0] : null,tenant = mine && now.lands ? L.tenants(s,rid)[0] : null;
    var html = SH.reviewFactsCard(FB.T('Public money'),
      kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) + kv(FB.T('Public reserve'),FB.money(E.profile(s,rid).reserve,s)) +
      kv(FB.T('Household money'),FB.T('Never used here')) +
      (c ? '' : kv(FB.T('Vacant'),FB.T('Leases and protectors go on. Nothing new is granted.'))));
    if (now.guarded) {
      html += SH.reviewFactsCard(FB.T('Protector'),p ? kv(FB.T('Name'),p.name) + kv(FB.T('Promised'),SH.menText(s,p.men)) +
        kv(FB.T('Ready to defend you now'),SH.menText(s,p.serves)) +
        kv(FB.T('Pay'),p.share === null ? FB.T('{money:pay} each season',{ pay:p.pay }) :
          FB.T('{share}% of the income, now {money:pay} each season',{ share:p.share,pay:p.pay })) +
        (p.unpaid ? kv(FB.T('Last payment'),FB.T('Missed. They will not defend you until they are paid.')) : '') +
        (p.quiet ? kv(FB.T('Rights settled until'),yearAt(s,p.quiet)) : '') +
        (p.held ? kv(FB.T('Takes the dues of'),FB.world.byId[p.held].name) : '') +
        (p.court ? kv(FB.T('Court'),FB.T('Held by the protector as a matter of custom')) : '') : esc(FB.T('Nobody protects these lands.')));
      html += SH.reviewActionsHtml(card('guard_confirm',[{}]) + card('guard_court',[{}]) + card('guard_appeal',[{}]) + card('guard_dismiss',[{}]));
    }
    now.counties.forEach(function (entry) {
      var pid = entry.id,row = entry.row;
      html += SH.reviewFactsCard(FB.world.byId[pid].name,kv(FB.T('Income by custom'),FB.T('{money:amount} each season',{ amount:entry.receipts })) +
        (now.lands ? kv(FB.T('Run by'),runBy(s,row)) : '') +
        (row && Number.isFinite(row.last) ? kv(FB.T('Changed last season'),changeText(row.last)) : '')) +
        SH.reviewActionsHtml(card('land_lease',[{ provinceId:pid,tenantId:tenant }]) + card('land_steward',[{ provinceId:pid,stewardId:steward }]) +
          card('land_farm',[{ provinceId:pid }]) + card('land_recall',[{ provinceId:pid }]));
    });
    if (mine && now.guarded) {
      var hires = L.protectors(s,rid).map(function (who) {
        return card('guard_hire',[Object.assign({ share:false },who),Object.assign({ share:true },who)]);
      }).join('');
      html += SH.reviewFactsCard(p ? FB.T('Other protectors') : FB.T('Possible protectors'),
        esc(hires ? FB.T('Neighboring lords and captains, the weakest first.') : FB.T('Nobody nearby can serve.'))) + SH.reviewActionsHtml(hires);
    }
    UI.openModal(FB.T('Lands and protector'),'<div data-church-lands data-modal-scroll>' + html + '</div>',
      { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:up });
    var body = SH.$('gm-body'),list = body.querySelector('[data-church-lands]');
    list.scrollTop = view.scroll || 0; body.scrollTop = view.bodyScroll || 0;
    if (view.focus && SH.$(view.focus)) SH.$(view.focus).focus({ preventScroll:true });
    list.querySelectorAll('[data-church-lands-review]').forEach(function (button) {
      button.onclick = function () {
        var entry = entries[Number(button.getAttribute('data-church-lands-review'))];
        var pos = { up:view.up,scroll:list.scrollTop,bodyScroll:body.scrollTop,focus:button.id };
        function back() { UI.showChurchLands(rid,pos); }
        UI.openModal(entry.label,SH.reviewFactsCard(FB.T('Exact decision terms'),
          (entry.quotes[0].provinceId ? kv(FB.T('County'),FB.world.byId[entry.quotes[0].provinceId].name) : '') +
          kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) + kv(FB.T('Household money'),FB.T('Never used here')) +
          '<p>' + esc(entry.about) + '</p>') +
          SH.reviewActionsHtml(entry.quotes.map(function (q,index) {
            return SH.reviewActionCardHtml({ id:'church-lands-confirm-' + index,label:entry.quotes.length < 2 ? entry.label :
              q.share ? FB.T('Promise a share') : FB.T('Promise pay'),note:costText(q) + ' ' + landDeed(s,q).result });
          }).join('')),{ modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back });
        entry.quotes.forEach(function (q,index) {
          SH.$('church-lands-confirm-' + index).onclick = function () {
            var success = s === FB.state && L.act(s,q),after = success && L.view(s,rid);
            UI.openModal(success ? FB.T('Decision recorded') : FB.T('Terms changed'),SH.reviewFactsCard('',
              esc(!success ? FB.T('Review current terms again. Nothing was spent.') : q.deed !== 'guard_court' ? landDeed(s,q).result :
                after.protector.held ? FB.T('You lost the case. The protector keeps the dues.') : FB.T('You won the case. The county is yours again.'))) +
              '<button class="actionbtn" type="button" id="church-lands-continue">' + esc(FB.T('Continue')) + '</button>',{ replaceView:true });
            SH.$('church-lands-continue').onclick = function () { SH.modalHistoryBack(back); };
            if (SH.markActionsDirty) SH.markActionsDirty();
          };
        });
      };
    });
  };

  /* ---------- peace, sanctuary and pilgrims (js/government_church_peace.js) ---------- */

  function chargeText(kind) {
    return {
      assassination:FB.T('Murder'),abduction:FB.T('Abduction'),fabricated_charge:FB.T('A false charge'),sabotage:FB.T('Sabotage'),
      blackmail:FB.T('Blackmail'),rebellion:FB.T('Rebellion'),industry_violation:FB.T('Breaking the craft laws')
    }[kind] || FB.T('A crime');
  }
  function pursuerText(s,q) {
    return q.pursuerRealm ? lordName(s,q.pursuerRealm) : FB.T('A feuding lord');
  }
  /* What a deed is called, what it brings and what to know about it. */
  function peaceDeed(s,q) {
    var t = q.terms,place = q.provinceId && FB.world.byId[q.provinceId].name;
    var seasons = q.end ? Math.round((q.end - q.turn) / 90) : 0;
    function care(label,about) {
      return { label:label,about:about,
        result:FB.T('About {pilgrims} pilgrims and {money:gold} each season until {year}.',{ pilgrims:q.pilgrims,gold:q.gold,year:yearAt(s,q.end) }) +
          (q.keep ? ' ' + FB.T('Keeping it costs {money:keep} each season.',{ keep:q.keep }) : '') +
          (q.standing ? ' ' + FB.T('Standing: +{standing} each season.',{ standing:q.standing }) : '') };
    }
    return {
      peace_proclaim:function () { return { label:FB.T('Proclaim a holy peace'),
        result:FB.T('{count} counties for {seasons} seasons, until {year}.',{ count:q.counties.length,seasons:seasons,year:yearAt(s,q.end) }),
        about:FB.T('Your own lands and the neighboring counties whose lords agree are covered. Nobody is stopped. Whoever raids there or makes war for land loses support, piety or standing with the church. A peace that is kept brings you honor.') }; },
      sanctuary_grant:function () { return { label:FB.T('Shelter {name}',{ name:personName(s,q.accusedId) }),
        result:FB.T('Support in {place}: +{support}. {name} thinks less of you by {anger}. Piety: +{piety}.',{ place:place,support:q.support,name:pursuerText(s,q),anger:q.anger,piety:q.piety }),
        about:FB.T('Nobody can arrest them while they stay in your lands, until {year}. The people and the church are glad of it. Whoever pursues them is not.',{ year:yearAt(s,q.until) }) }; },
      sanctuary_refuse:function () { return { label:FB.T('Turn {name} away',{ name:personName(s,q.accusedId) }),
        result:FB.T('{name} thinks better of you by {favor}. Support in {place}: -{support}. Piety: -{piety}.',{ name:pursuerText(s,q),favor:q.favor,place:place,support:q.support,piety:q.piety }),
        about:q.handover ? FB.T('Their pursuer may take them into custody under the ordinary law.') : FB.T('Their pursuer must still find a way to take them under the ordinary law.') }; },
      care_hostel:function () { return care(FB.T('Open a hostel at {place}',{ place:place }),FB.T('Pilgrims find food and a bed. It needs a guesthouse in the county and its upkeep is paid every season.')); },
      care_road:function () { return care(FB.T('Make the roads safe near {place}',{ place:place }),FB.T('Guards and repairs bring more pilgrims to the shrine.')); },
      care_festival:function () { return care(FB.T('Hold a festival at {place}',{ place:place }),FB.T('Crowds come for the feast. The ruler gains standing from it.')); }
    }[q.deed]();
  }

  /* view.up draws the sheet this one was opened from. */
  UI.showChurchPeace = function (rid,view) {
    var s = FB.state,C = FB.churchPeace,now = C.view(s,rid),c = E.incumbent(s,rid),mine = !!c && c.id === s.player.charId,entries = [];
    view = view || {};
    function up() { if (view.up) view.up(); else UI.showEcclesiasticalGovernment(rid); }
    if (!now) return up();
    function card(deed,terms) {
      var q = C.quote(s,rid,deed,terms);
      if (!mine || !q) return '';
      var text = peaceDeed(s,q),index = entries.length;
      entries.push({ label:text.label,about:text.about,q:q,result:text.result });
      return SH.reviewActionCardHtml({ id:'church-peace-action-' + index,label:text.label,disabled:!q.ok,warn:!q.ok,
        note:q.ok ? costText(q) + ' ' + text.result : q.blocker,
        details:'<p>' + esc(text.about) + '</p>',data:{ churchPeaceReview:index,deed:deed } });
    }
    var html = SH.reviewFactsCard(FB.T('Public money'),
      kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) + kv(FB.T('Public reserve'),FB.money(E.profile(s,rid).reserve,s)) +
      kv(FB.T('Household money'),FB.T('Never used here')));
    if (now.peace) {
      html += SH.reviewFactsCard(FB.T('Holy peace'),
        (now.now ? kv(FB.T('In force until'),yearAt(s,now.now.end)) + kv(FB.T('Counties covered'),now.now.counties.length) +
          kv(FB.T('Times broken'),now.now.breaches) : kv(FB.T('In force until'),FB.T('No peace is proclaimed'))) +
        kv(FB.T('Peaces kept'),now.kept) + kv(FB.T('Peaces broken'),now.lost)) + SH.reviewActionsHtml(card('peace_proclaim',{}));
    }
    if (now.refuge) {
      var people = now.sheltered.map(function (row) {
        return kv(personName(s,row.accusedId),FB.T('Sheltered in {place} until {year}',{ place:FB.world.byId[row.county].name,year:yearAt(s,row.until) }));
      }).join('');
      html += SH.reviewFactsCard(FB.T('Sanctuary'),people || esc(now.fugitives.length ? FB.T('People pursued by the law have come to your lands.') : FB.T('Nobody asks for sanctuary.')));
      now.fugitives.forEach(function (f) {
        html += SH.reviewFactsCard(personName(s,f.accusedId),kv(FB.T('Charge'),chargeText(f.kind)) + kv(FB.T('Pursued by'),pursuerText(s,f)) +
          kv(FB.T('Lives in'),FB.world.byId[f.county].name)) +
          SH.reviewActionsHtml(card('sanctuary_grant',{ offenseId:f.offenseId }) + card('sanctuary_refuse',{ offenseId:f.offenseId }));
      });
    }
    if (now.pilgrims) {
      html += SH.reviewFactsCard(FB.T('Pilgrims'),esc(now.counties.length ? FB.T('Hostels, safe roads and festivals are paid for in places of pilgrimage.') :
        FB.T('No place of pilgrimage is in your lands.')));
      now.counties.forEach(function (entry) {
        var ends = entry.ends;
        html += SH.reviewFactsCard(FB.world.byId[entry.id].name,
          kv(FB.T('Hostel'),entry.held.hostel ? yearAt(s,ends.hostel) : FB.T('None')) + kv(FB.T('Safe roads'),entry.held.road ? yearAt(s,ends.road) : FB.T('None')) +
          kv(FB.T('Festival'),entry.held.festival ? yearAt(s,ends.festival) : FB.T('None')) +
          (entry.last ? kv(FB.T('Last season'),FB.T('{pilgrims} pilgrims, {money:gold}',{ pilgrims:entry.last.pilgrims,gold:entry.last.gold })) : '')) +
          SH.reviewActionsHtml(card('care_hostel',{ provinceId:entry.id }) + card('care_road',{ provinceId:entry.id }) + card('care_festival',{ provinceId:entry.id }));
      });
    }
    UI.openModal(FB.T('Peace, sanctuary and pilgrims'),'<div data-church-peace data-modal-scroll>' + html + '</div>',
      { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:up });
    var body = SH.$('gm-body'),list = body.querySelector('[data-church-peace]');
    list.scrollTop = view.scroll || 0; body.scrollTop = view.bodyScroll || 0;
    if (view.focus && SH.$(view.focus)) SH.$(view.focus).focus({ preventScroll:true });
    list.querySelectorAll('[data-church-peace-review]').forEach(function (button) {
      button.onclick = function () {
        var entry = entries[Number(button.getAttribute('data-church-peace-review'))],q = entry.q;
        var pos = { up:view.up,scroll:list.scrollTop,bodyScroll:body.scrollTop,focus:button.id };
        function back() { UI.showChurchPeace(rid,pos); }
        UI.openModal(entry.label,SH.reviewFactsCard(FB.T('Exact decision terms'),
          (q.provinceId ? kv(FB.T('County'),FB.world.byId[q.provinceId].name) : '') +
          kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) + kv(FB.T('Household money'),FB.T('Never used here')) +
          '<p>' + esc(entry.about) + '</p>') +
          SH.reviewActionsHtml(SH.reviewActionCardHtml({ id:'church-peace-confirm',label:entry.label,note:costText(q) + ' ' + entry.result })),
          { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back });
        SH.$('church-peace-confirm').onclick = function () {
          var success = s === FB.state && C.act(s,q);
          UI.openModal(success ? FB.T('Decision recorded') : FB.T('Terms changed'),SH.reviewFactsCard('',
            esc(success ? entry.result : FB.T('Review current terms again. Nothing was spent.'))) +
            '<button class="actionbtn" type="button" id="church-peace-continue">' + esc(FB.T('Continue')) + '</button>',{ replaceView:true });
          SH.$('church-peace-continue').onclick = function () { SH.modalHistoryBack(back); };
          if (SH.markActionsDirty) SH.markActionsDirty();
        };
      };
    });
  };

  /* ---------- trouble at home (js/government_church_factions.js) ---------- */

  function groupName(s,rid,g) {
    var r = E.row(s,rid), def = r && r.institutionId && FB.localInstitutionDefinitions(s)[r.institutionId];
    return {
      chapter:def && FB.localInstitutionMonastic(def) ? FB.T('The convent') : FB.T('The chapter'),
      town:FB.T('The townspeople'),nobles:FB.T('The local families')
    }[g];
  }
  function askName(kind) {
    return {
      office:FB.T('An office for one of their own'),dues:FB.T('Lower dues'),charter:FB.T('A town charter'),say:FB.T('A say in who comes next')
    }[kind] || FB.T('A favor');
  }
  function stageName(stage) {
    return [FB.T('Content'),FB.T('Restless'),FB.T('Withholding money'),FB.T('Gates shut'),FB.T('Ready to drive you out')][stage];
  }
  /* What a deed is called, what it brings and what to know about it. */
  function troubleDeed(s,q) {
    var who = q.group && groupName(s,q.realmId,q.group),what = q.ask && askName(q.ask);
    function more(extra) {
      return (q.prestige ? ' ' + FB.T('Prestige: -{prestige}.',{ prestige:q.prestige }) : '') +
        (q.cut ? ' ' + FB.T('Dues are {cut}% lower for {seasons} seasons.',{ cut:q.cut,seasons:q.seasons }) : '') +
        (q.support ? ' ' + FB.T('Popular support: +{support}.',{ support:q.support }) : '') + (extra ? ' ' + extra : '');
    }
    return {
      answer_grant:function () { return { label:FB.T('Grant: {what}',{ what:what }),
        result:FB.T('{who} grow content: +{change}.',{ who:who,change:q.change }) + more(),
        about:FB.T('You give them what they ask for in full. Rights given in this way are not taken back.') }; },
      answer_bargain:function () { return { label:FB.T('Bargain: {what}',{ what:what }),
        result:FB.T('{who} are eased: +{change}. They ask again in {seasons} seasons.',{ who:who,change:q.change,seasons:q.quiet }) + more(),
        about:FB.T('You pay part of the price for a lesser answer. It buys less peace than a grant and no lasting right.') }; },
      answer_refuse:function () { return { label:FB.T('Refuse: {what}',{ what:what }),
        result:FB.T('{who} lose good will: {change}. They stay sore for {seasons} seasons.',{ who:who,change:q.change,seasons:q.quiet }),
        about:FB.T('It costs nothing now. A group that is refused again and again withholds money, shuts the gates and drives you out.') }; },
      answer_play:function () { return { label:FB.T('Favor {other} against {who}',{ other:groupName(s,q.realmId,q.against),who:who }),
        result:FB.T('{who}: +{change}. {other}: -{loss}.',{ who:who,change:q.change,other:groupName(s,q.realmId,q.against),loss:q.loss }),
        about:FB.T('You take their side against the other group and dismiss the demand. Nothing lasting is granted, and the group you set aside is not pleased.') }; },
      return_deal:function () { return { label:FB.T('Return by a deal'),
        result:FB.T('You return to {place}. Every group is at {mood}.',{ place:place(s,q.realmId),mood:q.mood }) + (q.ask && !q.met ? ' ' + FB.T('You give them what they asked: {what}.',{ what:what }) : '') + more(),
        about:FB.T('You give the group that drove you out what it wanted and pay a price besides. Your office never left you.') }; },
      return_ally:function () { return { label:FB.T('Return with the help of {name}',{ name:lordName(s,q.allyId) }),
        result:FB.T('{name} restores you to {place}. Every group is at {mood}.',{ name:lordName(s,q.allyId),place:place(s,q.realmId),mood:q.mood }),
        about:FB.T('A friend with power puts you back, for a fee. The groups are not satisfied, only held in check.') }; },
      return_force:function () { return { label:FB.T('Retake the see by force'),
        result:FB.T('{chance}% chance with {men} protector men. Popular support: -{support}.',{ chance:q.chance,men:q.men,support:q.support }),
        about:FB.T('The men cost money whether or not they win. If they fail the exile lasts {seasons} seasons longer.',{ seasons:q.delay }) }; }
    }[q.deed]();
  }
  function place(s,rid) { return FB.world.byId[s.realms[rid].capital].name; }

  /* view.up draws the sheet this one was opened from. */
  UI.showChurchFactions = function (rid,view) {
    var s = FB.state,F = FB.churchFactions,now = F.view(s,rid),c = E.incumbent(s,rid),mine = !!c && c.id === s.player.charId,entries = [];
    view = view || {};
    function up() { if (view.up) view.up(); else UI.showEcclesiasticalGovernment(rid); }
    if (!now) return up();
    function card(deed,terms) {
      var q = F.quote(s,rid,deed,terms);
      if (!mine || !q) return '';
      var text = troubleDeed(s,q),index = entries.length;
      entries.push({ label:text.label,about:text.about,q:q,result:text.result });
      return SH.reviewActionCardHtml({ id:'church-factions-action-' + index,label:text.label,disabled:!q.ok,warn:!q.ok,
        note:q.ok ? costText(q) + ' ' + text.result : q.blocker,
        details:'<p>' + esc(text.about) + '</p>',data:{ churchFactionsReview:index,deed:deed } });
    }
    var html = SH.reviewFactsCard(FB.T('Public money'),
      kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) + kv(FB.T('Public reserve'),FB.money(E.profile(s,rid).reserve,s)) +
      kv(FB.T('Household money'),FB.T('Never used here')));
    html += SH.reviewFactsCard(FB.T('Trouble at home'),
      kv(FB.T('Town charter'),now.charter === null ? FB.T('None') : yearAt(s,now.charter)) +
      kv(FB.T('Lower dues'),now.dues ? FB.T('{cut}% until {year}',{ cut:now.dues.cut,year:yearAt(s,now.dues.until) }) : FB.T('None')) +
      kv(FB.T('Offices granted'),now.offices) + kv(FB.T('Times driven out'),now.exiles) + kv(FB.T('Times returned'),now.returns));
    if (now.exile) {
      html += SH.reviewFactsCard(FB.T('In exile'),
        kv(FB.T('Ruler'),personName(s,now.exile.id)) + kv(FB.T('Staying in'),FB.world.byId[now.exile.refuge].name) +
        kv(FB.T('Driven out by'),groupName(s,rid,now.exile.by)) + kv(FB.T('Ends at the latest'),yearAt(s,now.exile.until)) +
        kv(FB.T('The office'),FB.T('Still yours')) + '<p>' + esc(FB.T('Nobody else is chosen. Nothing is decided in your name until you return.')) + '</p>') +
        SH.reviewActionsHtml(card('return_deal',{}) + now.allies.map(function (id) { return card('return_ally',{ allyId:id }); }).join('') + card('return_force',{}));
    }
    now.groups.forEach(function (g) {
      var others = now.groups.filter(function (o) { return o.id !== g.id; });
      html += SH.reviewFactsCard(groupName(s,rid,g.id),
        kv(FB.T('Mood'),FB.T('{mood} of 100, {state}',{ mood:g.mood,state:stageName(g.stage) })) +
        kv(FB.T('Asks for'),g.ask ? askName(g.ask) : FB.T('Nothing now')) + kv(FB.T('Has a say'),g.voice ? FB.T('Yes') : FB.T('No')) +
        (g.quiet ? kv(FB.T('Quiet until'),yearAt(s,g.quiet)) : '')) +
        (g.ask ? SH.reviewActionsHtml(card('answer_grant',{ group:g.id }) + card('answer_bargain',{ group:g.id }) + card('answer_refuse',{ group:g.id }) +
          others.map(function (o) { return card('answer_play',{ group:g.id,against:o.id }); }).join('')) : '');
    });
    UI.openModal(FB.T('Trouble at home'),'<div data-church-factions data-modal-scroll>' + html + '</div>',
      { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:up });
    var body = SH.$('gm-body'),list = body.querySelector('[data-church-factions]');
    list.scrollTop = view.scroll || 0; body.scrollTop = view.bodyScroll || 0;
    if (view.focus && SH.$(view.focus)) SH.$(view.focus).focus({ preventScroll:true });
    list.querySelectorAll('[data-church-factions-review]').forEach(function (button) {
      button.onclick = function () {
        var entry = entries[Number(button.getAttribute('data-church-factions-review'))],q = entry.q;
        var pos = { up:view.up,scroll:list.scrollTop,bodyScroll:body.scrollTop,focus:button.id };
        function back() { UI.showChurchFactions(rid,pos); }
        UI.openModal(entry.label,SH.reviewFactsCard(FB.T('Exact decision terms'),
          kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) + kv(FB.T('Household money'),FB.T('Never used here')) +
          '<p>' + esc(entry.about) + '</p>') +
          SH.reviewActionsHtml(SH.reviewActionCardHtml({ id:'church-factions-confirm',label:entry.label,note:costText(q) + ' ' + entry.result })),
          { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back });
        SH.$('church-factions-confirm').onclick = function () {
          var success = s === FB.state && F.act(s,q);
          UI.openModal(success ? FB.T('Decision recorded') : FB.T('Terms changed'),SH.reviewFactsCard('',
            esc(success ? entry.result : FB.T('Review current terms again. Nothing was spent.'))) +
            '<button class="actionbtn" type="button" id="church-factions-continue">' + esc(FB.T('Continue')) + '</button>',{ replaceView:true });
          SH.$('church-factions-continue').onclick = function () { SH.modalHistoryBack(back); };
          if (SH.markActionsDirty) SH.markActionsDirty();
        };
      };
    });
  };
})();
