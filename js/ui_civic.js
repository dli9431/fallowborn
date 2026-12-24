/* Civic reviews use the shared cards and retained modal navigation. */
(function () {
  'use strict';
  var UI = FB.ui, SH = UI._shared, V = FB.civicGovernment, C = FB.governments.support;
  function esc(v) { return FB.esc(String(v)); }
  function kv(label,value) { return SH.kv(label,esc(value)); }
  function reason(id) {
    var labels = {
      missing_person:FB.T('That person is unavailable.'), not_local:FB.T('Local residence is required.'),
      minor:FB.T('Only an adult can hold this office.'), not_free:FB.T('A free household member is required.'),
      service:FB.T('More years of public service are required.'), skills:FB.T('Higher skills are required.'),
      qualification:FB.T('This person does not qualify for the office.'), membership:FB.T('Admission to the civic institution is required separately.'),
      unavailable:FB.T('Captivity or exile prevents holding this office.'), already_holds_office:FB.T('This person already holds another magistracy.'),
      no_vacancy:FB.T('The current office remains occupied.'), already_nominated:FB.T('The candidate is already nominated or the slate is full.'),
      funds:FB.T('The nomination fee is unaffordable.'), reserve:FB.T('The public reserve must remain funded.'),
      occupied:FB.T('Military occupation prevents this public act.'), no_mandate:FB.T('Too few officeholders are in place to decide this.'),
      withheld:FB.T('The required civic interests withhold assent.'), constituency_unresolved:FB.T('A represented interest is unavailable.'),
      unjustified:FB.T('Removal requires present evidence of neglect, overreach or ineligibility.'),
      outside_scope:FB.T('These terms exceed the institution’s public powers.'), partner_withheld:FB.T('The other polity withholds assent or cannot fund this commitment.'),
      source_assigned:FB.T('These receipts are already assigned.'), commitment_limit:FB.T('An existing commitment must end first.'),
      installment_amount:FB.T('An installment must be at least {minimum} and leave a balance.',{ minimum:debtMoney(FB.state,V.minimumInstallment) }),
      existing_dues:FB.T('Current extraordinary dues remain in force.'), inactive_institution:FB.T('This institution is no longer governing.'),
      existing_obligations:FB.T('Resolve existing war, public appointments or service contracts before changing this constitution.'),
      proposer:FB.T('Only the court’s ruler or one of its officeholders may propose a constitution.')
    };
    return labels[id] || FB.T('Review the current terms again.');
  }
  function officeName(s,rid,o) {
    var p = V.profile(s,rid), def = p.offices.filter(function (d) { return d.id === o.id; })[0];
    return FB.dataText(s,s.player.charId,'civicOffice',V.row(s,rid).profileId + '.' + o.id,def,'name',{});
  }
  function rightName(kind) { return { quarter:FB.T('Foreign quarter'),warehouse:FB.T('Warehouse right'),jurisdiction:FB.T('Limited jurisdiction'),
    revenue_share:FB.T('Assigned public receipts'),commercial:FB.T('Commercial agreement') }[kind] || FB.T('Foreign right'); }
  function debtMoney(s,amount) { return FB.money(amount,{ state:s,exact:true }); }
  function debtFacts(s,q) {
    var days = q.debt.dueTurn - q.stamp.turn;
    return kv(FB.T('Original lender'),s.realms[q.debt.lenderRealmId].name) +
      kv(FB.T('Outstanding public debt'),debtMoney(s,q.debt.remaining)) +
      kv(FB.T('Available above the public reserve'),debtMoney(s,q.paymentAvailable)) +
      kv(FB.T('Due date'),days > 0 ? FB.T('In {days} days',{ days:days }) :
        days < 0 ? FB.T('Overdue by {days} days',{ days:-days }) : FB.T('Due today'));
  }
  /* Retained property rows. The constitution sheet passes omitZero, which
     leaves out the rows that are zero; the review keeps every row. */
  function conversionPropertyFacts(s,rid,captured,omitZero) {
    var household = captured ? captured.household : s.player, economy = captured ? captured.finance : s.economy;
    var authority = captured ? captured.authority : s.authority, turn = captured ? captured.turn : s.turn;
    var scopes = captured ? captured.electorate.scopes : FB.realmHeldCounties(s,rid);
    var loans = economy ? FB.financeActiveLoans(s,economy) : [];
    var due = loans.reduce(function (n,loan) { return n + FB.financeDueNow(s,loan,economy); },0);
    function row(label,amount,value) { return omitZero && !amount ? '' : kv(label,value === undefined ? amount : value); }
    var html = row(FB.T('Public counties retained'),scopes.length,scopes.map(function (pid) { return FB.world.byId[pid].name; }).join(', ')) +
      row(FB.T('Household land plots retained'),(household.landPlots || []).length) +
      row(FB.T('Household enterprises retained'),(household.enterprises || []).length) +
      row(FB.T('Household debt retained'),due,FB.money(due,s));
    loans.forEach(function (loan) { html += kv(FB.T('Household obligation {id}',{ id:loan.id }),
      FB.T('{money:amount}; due in {days} days',{ amount:FB.financeDueNow(s,loan,economy),days:Math.max(0,loan.dueTurn - turn) })); });
    var rights = (authority && authority.rights || []).filter(function (right) {
      return right.status === 'active' && (right.issuer && right.issuer.id === rid || right.beneficiary && right.beneficiary.id === rid);
    });
    html += row(FB.T('Public rights retained'),rights.length);
    rights.slice(0,12).forEach(function (right) {
      var power = { ban:FB.T('Military command'),peace:FB.T('Public jurisdiction'),revenue:FB.T('Public receipts'),consent:FB.T('Reserved consent') }[right.power] || FB.T('Public authority');
      var scope = right.scope && (FB.world.byId[right.scope.id] || s.realms[right.scope.id]);
      html += kv(power,scope ? scope.name : FB.T('Existing grant'));
    });
    return html;
  }
  function rendered(s,message) { return FB.renderMessage(message,{ state:s,viewer:s.player.charId }); }
  function yearsText(s,years) {
    return rendered(s,FB.msg('fx.ui.civic_years',{ forms:{ select:'plural',param:'years',cases:{
      one:'{years} year',other:'{years} years' } } },{ years:years }));
  }
  function termText(s,def) {
    if (def.termDays === null) return FB.T('For life');
    if (def.termDays % 360 === 0) return yearsText(s,def.termDays / 360);
    return rendered(s,FB.msg('fx.ui.civic_days',{ forms:{ select:'plural',param:'days',cases:{
      one:'{days} day',other:'{days} days' } } },{ days:def.termDays }));
  }
  function skillsText(cp,values) {
    return Object.keys(cp.eligibility.skills).map(function (k,i) {
      return FB.T('{skill}: {value}',{ skill:FB.skillName(k),value:values ? values[i][1] : cp.eligibility.skills[k] });
    }).join(', ');
  }
  /* What would qualify a person for the offices of a constitution, in whole
     sentences: residence, age, skill, free status, service and sex. */
  function qualifyText(s,p,cp,scopes) {
    var e = cp.eligibility, skills = Object.keys(e.skills).length;
    var params = { places:scopes.map(function (pid) { return FB.world.byId[pid].name; }).join(', '),age:e.minAge,skills:skillsText(cp) };
    var text = e.free ? skills ? FB.T('A free resident of {places} aged {age} or more with {skills} would qualify.',params) :
      FB.T('A free resident of {places} aged {age} or more would qualify.',params) :
      skills ? FB.T('A resident of {places} aged {age} or more with {skills} would qualify.',params) :
        FB.T('A resident of {places} aged {age} or more would qualify.',params);
    if (e.minServiceYears > 0) text += ' ' + rendered(s,FB.msg('fx.ui.civic_service_needed',{ forms:{ select:'plural',param:'years',cases:{
      one:'They also need {years} year of public service.',other:'They also need {years} years of public service.' } } },{ years:e.minServiceYears }));
    if (p.eligibility.sex === 'm') text += ' ' + FB.T('Only men may hold these offices.');
    else if (p.eligibility.sex === 'f') text += ' ' + FB.T('Only women may hold these offices.');
    return text;
  }
  function appointmentRow(s,id) {
    return ((s.authority && s.authority.appointments) || []).filter(function (a) { return a.id === id; })[0] || null;
  }
  function proposerText(s,who) {
    var keep = FB.castellanyOf && FB.castellanyOf(s), row = who.appointments.length && appointmentRow(s,who.appointments[0]);
    if (who.rules) return FB.T('You, as the court’s ruler');
    if (row) return FB.T('You, as {office}',{ office:FB.officeText(s,row.officeId,'name') });
    if (who.castellany && keep) return FB.T('You, as castellan of {county}',{ county:FB.world.byId[keep.provinceId].name });
    return reason('proposer');
  }
  function endingText(s,ids) {
    return ids.map(function (id) { var row = appointmentRow(s,id); return row ? FB.officeText(s,row.officeId,'name') : ''; })
      .filter(Boolean).join(', ');
  }
  function realmName(s,id) { return s.realms[id] ? s.realms[id].name : FB.T('Another polity'); }
  /* The first condition that keeps the constitution from review, named. */
  function firstBlocker(s,rid,q,ob,nominees,officeLabel,offices) {
    if (!V.conversionApplies(s,rid)) return reason('outside_scope');
    var empty = nominees.indexOf(null);
    if (empty >= 0) return FB.T('No qualified person can serve as {office}.',{ office:officeLabel(offices[empty]) });
    if (!q) return reason(null);
    if (q.reason === 'existing_obligations') {
      if (ob.atWar) return ob.enemies.length ? FB.T('End the war with {realm} first.',{ realm:realmName(s,ob.enemies[0]) }) : FB.T('End the current war first.');
      var a = ob.appointments[0], holder = a && a.holder.kind === 'character' && s.chars[a.holder.id];
      if (a) return holder ? FB.T('The appointment of {person} as {office} must end first.',{ person:FB.fullName(holder),office:FB.officeText(s,a.officeId,'name') }) :
        FB.T('The public appointment as {office} must end first.',{ office:FB.officeText(s,a.officeId,'name') });
      var c = ob.contracts[0];
      if (c) return FB.T('The service contract with {realm} must end first.',{ realm:realmName(s,c.patronRealmId === rid ? c.federateRealmId : c.patronRealmId) });
    }
    var unfit = q.candidates.filter(function (x) { return !x.eligibility.allowed; })[0];
    if (q.reason === 'qualification' && unfit) return FB.T('{person} cannot serve: {reason}',{ person:FB.fullName(s.chars[unfit.characterId]),reason:reason(unfit.eligibility.reason) });
    var unsupported = q.candidates.filter(function (x) { return !x.support.allowed; })[0];
    if (q.reason === 'withheld' && unsupported) return FB.T('The founding interests withhold assent from {person}.',{ person:FB.fullName(s.chars[unsupported.characterId]) });
    return reason(q.reason);
  }
  /* The constitution sheet reads as a decision: what changes and who keeps
     what, what must end first, the constitution with its offices, terms and
     deciding interests, one row per office with its chosen person, then the
     review with the first missing condition beside it. */
  UI.showCivicConstitution = function (rid,view) {
    var s = FB.state, realm = s.realms[rid]; view = view || {};
    if (!realm) return;
    var profiles = Object.keys(FBDATA.civicProfiles), profileId = profiles.indexOf(view.profileId) >= 0 ? view.profileId : profiles[profiles.length - 1];
    var p = FBDATA.civicProfiles[profileId], cp = FBDATA.constituencyProfiles[p.constituency], scopes = FB.realmHeldCounties(s,rid);
    var people = V.conversionPeople(s,rid,profileId), byId = {}, used = {};
    people.forEach(function (x) { byId[x.id] = x; });
    var qualified = people.filter(function (x) { return x.allowed; });
    var nominees = p.offices.map(function (o,i) {
      var cid = view.nominees && view.nominees[i];
      if (!cid || !byId[cid] || used[cid]) return null;
      used[cid] = true; return cid;
    }).map(function (cid) {
      if (cid) return cid;
      var next = qualified.filter(function (x) { return !used[x.id]; })[0];
      if (!next) return null;
      used[next.id] = true; return next.id;
    });
    var q = V.conversionQuote(s,rid,{ profileId:profileId,incumbents:nominees });
    var ob = V.conversionObligations(s,rid), who = V.conversionProposer(s,rid), links = [];
    function officeLabel(o) { return FB.dataText(s,s.player.charId,'civicOffice',profileId + '.' + o.id,o,'name',{}); }
    function personRow(c,role,id) { links.push([id,c.id]); return SH.reviewPeopleHtml(SH.reviewPersonHtml(c,role,id)); }
    var head = FB.realmRulerCharacterSnapshot(s,rid), headPerson = head && s.chars[head.id] && !s.chars[head.id].dead ? s.chars[head.id] : null;
    var html = '<p class="civic-constitution-lead" data-civic-lead>' + esc(FB.T('{realm} would be governed by elected magistrates instead of its present ruler, {ruler}. The polity keeps its counties, treasury and public rights, and every household keeps its own property.',
      { realm:realm.name,ruler:headPerson ? FB.fullName(headPerson) : realm.ruler.name })) + '</p>';
    var ending = endingText(s,ob.ending);
    html += SH.reviewFactsCard(null,(headPerson ? personRow(headPerson,FB.T('Present ruler'),'civic-ruler') : '') +
      (who.allowed ? kv(FB.T('Proposed by'),proposerText(s,who)) + (ending ? kv(FB.T('Ends on adoption'),ending) : '') :
        '<p class="progressnote warnote">' + esc(reason('proposer')) + '</p>'),' data-civic-proposer');
    var duties = '';
    if (ob.atWar) duties += ob.enemies.length ? ob.enemies.map(function (id) { return kv(FB.T('War'),FB.T('War with {realm}',{ realm:realmName(s,id) })); }).join('') :
      kv(FB.T('War'),FB.T('A war is under way'));
    // One row per person, naming every office they hold from this court.
    var holders = [];
    ob.appointments.forEach(function (a) {
      var office = FB.officeText(s,a.officeId,'name'), c = a.holder.kind === 'character' && s.chars[a.holder.id];
      if (!c) { duties += kv(FB.T('Public appointment'),office); return; }
      var row = holders.filter(function (x) { return x.person === c; })[0];
      if (!row) holders.push(row = { person:c,offices:[] });
      if (row.offices.indexOf(office) < 0) row.offices.push(office);
    });
    holders.forEach(function (row,i) {
      duties += personRow(row.person,FB.T('Appointed by this court as {office}',{ office:row.offices.join(', ') }),'civic-holder-' + i);
    });
    ob.contracts.forEach(function (a) { duties += kv(FB.T('Service contract'),realmName(s,a.patronRealmId === rid ? a.federateRealmId : a.patronRealmId)); });
    if (duties) html += SH.reviewFactsCard(FB.T('Must end first'),duties,' data-civic-obligations');
    html += SH.formRowsHtml(SH.formRow({ id:'civic-profile',label:FB.T('Proposed constitution'),control:'<select class="field" id="civic-profile">' + profiles.map(function (id) {
      return '<option value="' + esc(id) + '"' + (id === profileId ? ' selected' : '') + '>' + esc(FB.dataText(s,s.player.charId,'civicProfile',id,FBDATA.civicProfiles[id],'name',{})) + '</option>';
    }).join('') + '</select>' }));
    var terms = '';
    p.offices.forEach(function (o) { terms += kv(officeLabel(o),termText(s,o)); });
    terms += kv(FB.T('Who decides'),cp.members.map(function (m) { return FB.dataText(s,s.player.charId,'constituencyMember',p.constituency + '.' + m.id,m,'name',{}); }).join(', ')) +
      kv(FB.T('Founding assent'),p.consent.conversion >= 1 ? FB.T('Every represented interest must agree') :
        FB.T('Interests holding {share}% of the influence must agree',{ share:Math.round(p.consent.conversion * 100) })) +
      kv(FB.T('Executive policy'),{ chief:FB.T('Chief magistrate'),majority:FB.T('Majority of magistrates'),unanimous:FB.T('All magistrates') }[p.executive]) +
      kv(FB.T('Who may serve'),qualifyText(s,p,cp,scopes));
    html += SH.reviewFactsCard(FB.T('Offices and terms'),terms,' data-civic-terms');
    var countNote = rendered(s,FB.msg('fx.ui.civic_qualified_count',{ forms:{ select:'plural',param:'count',cases:{
      one:'{count} qualified person lives here.',other:'{count} qualified people live here.' } } },{ count:qualified.length }));
    p.offices.forEach(function (o,i) {
      var x = nominees[i] && byId[nominees[i]], c = x && s.chars[x.id], face = '';
      if (c) {
        var role = !x.allowed ? FB.T('Age {age}. Cannot serve: {reason}',{ age:x.age,reason:reason(x.reason) }) :
          FB.T('Age {age}; {skills}',{ age:x.age,skills:skillsText(cp,x.skills) });
        face = personRow(c,role,'civic-person-' + i);
      } else {
        face = '<p class="civic-office-empty" data-civic-office-empty="' + i + '">' + esc((qualified.length ? FB.T('No other qualified person lives here.') :
          FB.T('No qualified person lives here.')) + ' ' + qualifyText(s,p,cp,scopes)) + '</p>';
      }
      html += SH.reviewFactsCard(officeLabel(o),face + SH.reviewActionsHtml(SH.reviewActionCardHtml({ id:'civic-founder-' + i,
        label:FB.T('Choose the {office}',{ office:officeLabel(o) }),note:countNote,data:{ civicChoose:i } })),' data-civic-office="' + i + '"');
    });
    var allowed = !!(q && q.allowed);
    html += SH.reviewActionsHtml(SH.reviewActionCardHtml({ id:'civic-conversion-review',label:FB.T('Review constitution'),disabled:!allowed,warn:!allowed,
      note:allowed ? FB.T('No charge; current rule and unanimous founding assent are reviewed.') : firstBlocker(s,rid,q,ob,nominees,officeLabel,p.offices),
      details:'<p>' + esc(FB.T('Existing public rights, household property, treasury and family records retain their owners. No historical foreign concession is awarded. War, active public commissions and service contracts require settlement first.')) + '</p>' +
        kv(FB.T('Polity'),realm.name) + kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) + kv(FB.T('Household money'),FB.money(s.player.gold,s)) +
        conversionPropertyFacts(s,rid,null,true) }));
    UI.openModal(FB.T('Civic constitution'),'<div data-modal-scroll>' + html + '</div>',{ modalClass:'fullsheet-modal' });
    var body = SH.$('gm-body');
    (view.details || []).forEach(function (id) { var n = body.querySelector('[aria-controls="' + id + '"]'); if (n) n.click(); });
    body.scrollTop = view.scroll || 0;
    FB.paintFaces(body,s);
    if (view.focus && SH.$(view.focus)) SH.$(view.focus).focus({ preventScroll:true });
    links.forEach(function (link) { var button = SH.$(link[0]); if (button) button.onclick = function () { UI.showCharModal(link[1]); }; });
    function position() { return { profileId:SH.$('civic-profile').value,nominees:nominees.slice(),
      scroll:body.scrollTop,focus:document.activeElement && document.activeElement.id,
      details:Array.from(body.querySelectorAll('.settcard-info[aria-expanded="true"]')).map(function (n) { return n.getAttribute('aria-controls'); }) }; }
    SH.$('civic-profile').onchange = function () { var pos = position(); delete pos.nominees; UI.showCivicConstitution(rid,pos); };
    p.offices.forEach(function (o,i) { SH.$('civic-founder-' + i).onclick = function () { openPicker(i); }; });
    /* The person list for one office, built from the shared assignment
       cards: the qualified first, then everyone else with the reason, and a
       person chosen for another office marked and not selectable. */
    function openPicker(i) {
      var pos = position(), o = p.offices[i], limit = 40, shown = people.slice(0,limit), taken = {};
      function back() { UI.showCivicConstitution(rid,pos); }
      if (nominees[i] && shown.indexOf(byId[nominees[i]]) < 0) shown.push(byId[nominees[i]]);
      nominees.forEach(function (cid,j) { if (cid && j !== i) taken[cid] = j; });
      function card(x) {
        var c = s.chars[x.id], other = taken[x.id] !== undefined, chosen = nominees[i] === x.id, skills = skillsText(cp,x.skills);
        var state = other ? FB.T('Chosen as {office}',{ office:officeLabel(p.offices[taken[x.id]]) }) : !x.allowed ? reason(x.reason) :
          chosen ? FB.T('Chosen. Age {age}; {skills}',{ age:x.age,skills:skills }) : FB.T('Age {age}; {skills}',{ age:x.age,skills:skills });
        if (x.head) state = FB.T('Present ruler. {state}',{ state:state });
        return UI.personAssignmentCard({ person:c,name:FB.fullName(c),selected:chosen,eligible:x.allowed && !other,eligibility:state,faceState:state,
          id:'civic-candidate-' + i + '-' + String(x.id).replace(/[^A-Za-z0-9_-]/g,'-'),data:{ civicCandidate:x.id,civicTaken:other ? 1 : 0 },
          rows:[{ label:'Age',value:x.age },{ label:'Skills',value:skills },
            { label:'Founding assent',value:x.support ? FB.T('The founding interests would assent') : FB.T('The founding interests would withhold assent') }] });
      }
      var fit = shown.filter(function (x) { return x.allowed; }), unfit = shown.filter(function (x) { return !x.allowed; });
      var count = !people.length ? FB.T('No one lives in these counties.') : shown.length < people.length ?
        rendered(s,FB.msg('fx.ui.civic_people_cut',{ forms:{ select:'plural',param:'count',cases:{
          one:'Showing {shown} of {count} person. The best qualified come first.',other:'Showing {shown} of {count} people. The best qualified come first.' } } },{ shown:shown.length,count:people.length })) :
        rendered(s,FB.msg('fx.ui.civic_people_all',{ forms:{ select:'plural',param:'count',cases:{
          one:'The one person of this court is listed.',other:'All {count} people of this court are listed.' } } },{ count:people.length }));
      var list = '<p class="civic-picker-count" data-civic-picker-count>' + esc(count) + '</p>' +
        (fit.length ? SH.reviewFactsCard(FB.T('Qualified'),'<div class="gm-list">' + fit.map(card).join('') + '</div>',' data-civic-qualified') :
          '<p class="civic-office-empty" data-civic-picker-empty>' + esc(FB.T('No qualified person lives here.') + ' ' + qualifyText(s,p,cp,scopes)) + '</p>') +
        (unfit.length ? SH.reviewFactsCard(FB.T('Not qualified'),'<div class="gm-list">' + unfit.map(card).join('') + '</div>',' data-civic-unqualified') : '');
      UI.openModal(FB.T('Choose the {office}',{ office:officeLabel(o) }),'<div data-modal-scroll data-civic-picker="' + i + '">' + list + '</div>',
        { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back });
      var root = SH.$('gm-body');
      FB.paintFaces(root,s);
      root.querySelectorAll('[data-civic-candidate]').forEach(function (button) {
        if (button.disabled) return;
        button.onclick = function () {
          pos.nominees = nominees.slice(); pos.nominees[i] = button.getAttribute('data-civic-candidate'); pos.focus = 'civic-founder-' + i;
          SH.modalHistoryBack(back);
        };
      });
      var start = root.querySelector('.person-assignment-card.selected:not([disabled])') || root.querySelector('.person-assignment-card:not([disabled])');
      if (start) start.focus({ preventScroll:true });
    }
    SH.$('civic-conversion-review').onclick = function () {
      var pos = position(); function back() { UI.showCivicConstitution(rid,pos); }
      var ends = endingText(s,q.ending);
      var facts = kv(FB.T('Current ruler'),q.stamp.realm.ruler.name) + kv(FB.T('Proposed by'),proposerText(s,q.proposer)) +
        (ends ? kv(FB.T('Ends on adoption'),ends) : '') +
        kv(FB.T('Public treasury'),FB.money(q.stamp.realm.treasury ? q.stamp.realm.treasury.gold : 0,s)) +
        kv(FB.T('Household money'),FB.money(q.stamp.household.gold,s)) + conversionPropertyFacts(s,rid,q.stamp) +
        kv(FB.T('Foreign concessions'),FB.T('No opening concession is created'));
      q.candidates.forEach(function (candidate,i) {
        var c = s.chars[candidate.characterId];
        facts += SH.reviewPeopleHtml(SH.reviewPersonHtml(c,FB.T('{office}; age {age}',{ office:officeLabel(p.offices[i]),age:s.date.year - c.born }),null));
      });
      UI.openModal(FB.T('Review constitution'),SH.reviewFactsCard(FB.T('Exact decision terms'),facts) +
        SH.reviewActionsHtml(SH.reviewActionCardHtml({ id:'civic-convert',label:FB.T('Adopt the constitution'),
          note:ends ? FB.T('No charge. Your appointment as {office} ends when the constitution is adopted.',{ office:ends }) : FB.T('No charge; the terms are checked again.') })),
        { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back });
      FB.paintFaces(SH.$('gm-body'),s);
      SH.$('civic-convert').onclick = function () {
        var success = s === FB.state && V.convert(s,q);
        UI.openModal(success ? FB.T('Constitution adopted') : FB.T('Terms changed'),'<p>' + esc(success ? FB.T('The civic institution now holds public authority. Your household keeps its property.') : FB.T('Review current terms again. Nothing was spent.')) + '</p>' +
          '<button class="actionbtn" type="button" id="civic-conversion-continue">' + esc(FB.T('Continue')) + '</button>',{ replaceView:true });
        SH.$('civic-conversion-continue').onclick = function () { SH.modalHistoryBack(success ? function () { UI.showCivicGovernment(rid); } : back); };
        if (SH.markActionsDirty) SH.markActionsDirty();
      };
    };
  };
  UI.showCivicGovernment = function (rid,view) {
    var s = FB.state, r = V.row(s,rid), p = V.profile(s,rid), cp = C.profile(s,rid);
    if (!r || !p || !cp) return;
    view = view || {};
    var entries = [], cards = '', actions = '', electorate = '', rights = '', debts = '';
    /* act names what the confirm button does; without it the row label is used. */
    function actionCard(label,q,apply,details,act,id) {
      if (!q) return '';
      var index = entries.length; entries.push({ label:label,q:q,apply:apply,act:act || label });
      var note = q.operation === 'repay' ? FB.T('Pay {payment}. Balance afterward: {balance}.',{
        payment:debtMoney(s,q.charge),balance:debtMoney(s,q.remainingAfter) }) :
        FB.T('Immediate cost: {money:amount}.',{ amount:q.cost || q.charge || 0 });
      return SH.reviewActionCardHtml({ id:id || 'civic-action-' + index,label:label,disabled:!q.allowed,warn:!q.allowed,
        note:q.allowed ? note : reason(q.reason),
        details:'<p>' + esc(details) + '</p>',data:{ civicReview:index } });
    }
    function add(label,q,apply,details,act) { actions += actionCard(label,q,apply,details,act); }
    var facts = kv(FB.T('Institution'),s.realms[rid].name) + kv(FB.T('Constitution'),FB.dataText(s,s.player.charId,'civicProfile',r.profileId,p,'name',{})) + kv(FB.T('Public treasury'),FB.money(FB.treasuryAvailable(s,rid),s)) +
      kv(FB.T('Household money'),FB.money(s.player.gold,s)) + kv(FB.T('Public reserve'),FB.money(cp.obligations.reserve,s)) +
      kv(FB.T('Minimum age'),cp.eligibility.minAge) + kv(FB.T('Required service'),yearsText(s,cp.eligibility.minServiceYears)) +
      kv(FB.T('Required skills'),Object.keys(cp.eligibility.skills).map(function (k) { return FB.T('{skill}: {value}',{ skill:FB.skillName(k),value:cp.eligibility.skills[k] }); }).join(', ')) +
      kv(FB.T('Office qualification'),{ m:FB.T('Male candidates'),f:FB.T('Female candidates'),any:FB.T('All candidates') }[p.eligibility.sex]) +
      kv(FB.T('Civic membership'),p.eligibility.membership ? r.citizens.indexOf(s.player.charId) >= 0 ? FB.T('Admitted') : FB.T('Separate admission required') : FB.T('Residence and qualification')) +
      kv(FB.T('Executive policy'),{ chief:FB.T('Chief magistrate'),majority:FB.T('Majority of magistrates'),unanimous:FB.T('All magistrates') }[p.executive]) +
      kv(FB.T('Vacancy administration'),FB.T('Civic interests retain ordinary administration and public property'));
    r.offices.forEach(function (o) {
      var c = V.incumbent(s,rid,o.id), def = p.offices.filter(function (d) { return d.id === o.id; })[0];
      var content = (c ? SH.reviewPeopleHtml(SH.reviewPersonHtml(c,FB.T('Public incumbent'),'civic-person-' + o.id)) : '') +
        kv(FB.T('Office'),officeName(s,rid,o)) + kv(FB.T('Status'),c ? FB.T('Occupied') : FB.T('Vacant or suspended')) +
        kv(FB.T('Tenure'),def.termDays === null ? FB.T('Life tenure; no family inheritance') : FB.T('{days} days',{ days:def.termDays })) +
        kv(FB.T('Remaining term'),o.endTurn === null ? FB.T('No scheduled expiry') : FB.T('{days} days',{ days:Math.max(0,o.endTurn - s.turn) })) +
        kv(FB.T('Seasonal salary'),FB.T('Up to {money:amount} from public funds',{ amount:def.salary })) +
        kv(FB.T('Your eligibility'),V.eligible(s,rid,s.player.charId,o.id).allowed ? FB.T('Eligible') : reason(V.eligible(s,rid,s.player.charId,o.id).reason));
      if (o.vacancy && o.vacancy.status === 'open') content += kv(FB.T('Nominations'),o.vacancy.nominations.map(function (cid) { return s.chars[cid].name; }).join(', ') || FB.T('None'));
      cards += SH.reviewFactsCard(officeName(s,rid,o),content);
      if (o.vacancy && o.vacancy.status === 'open') {
        add(FB.T('Seek office: {office}',{ office:officeName(s,rid,o) }),V.officeQuote(s,rid,o.id,'nominate',{ candidateId:s.player.charId }),V.officeApply,
          FB.T('The personal nomination fee buys no office or membership. Civic support and qualification decide selection.'));
        add(FB.T('Review selection: {office}',{ office:officeName(s,rid,o) }),V.officeQuote(s,rid,o.id,'recognize',{}),V.officeApply,
          FB.T('The city’s interests choose among the people nominated. A chosen magistrate gains the office; household rank and property do not change.'),FB.T('Complete the selection'));
      }
      if (c && c.id === s.player.charId) add(FB.T('Resign: {office}',{ office:officeName(s,rid,o) }),V.officeQuote(s,rid,o.id,'resign',{ characterId:c.id }),V.officeApply,
        FB.T('The public office becomes vacant. Your enterprises, household money and family remain yours.'));
      if (o.incumbentId) ['neglect','overreach','ineligible'].forEach(function (cause) {
        var q = V.officeQuote(s,rid,o.id,'remove',{ reason:cause });
        if (q.allowed) add(FB.T('Review lawful removal: {office}',{ office:officeName(s,rid,o) }),q,V.officeApply,
          FB.T('Removal needs evidence and the city’s assent. It ends the office only; public rights and private property stay.'),FB.T('Remove the officeholder'));
      });
    });
    if (p.eligibility.membership && r.citizens.indexOf(s.player.charId) < 0) add(FB.T('Seek civic admission'),
      V.officeQuote(s,rid,p.offices[0].id,'admit',{ candidateId:s.player.charId }),V.officeApply,
      FB.T('Admission requires qualification and civic assent. Wealth alone does not establish membership or award office.'));
    C.members(s,rid).forEach(function (m) {
      var def = cp.members.filter(function (d) { return d.id === m.id; })[0];
      electorate += kv(FB.dataText(s,s.player.charId,'constituencyMember',p.constituency + '.' + m.id,def,'name',{}),FB.T('Influence {weight}',{ weight:m.weight }));
    });
    var peers = Object.keys(s.realms).filter(function (id) { return id !== rid && s.realms[id].alive && FB.treasuryCounterparty(s,id); }).sort();
    var partner = peers.indexOf(view.partner) >= 0 ? view.partner : peers[0];
    var foreignCounties = Object.keys(s.holder).filter(function (pid) { return s.holder[pid] === partner && s.owner[pid] === partner; }).sort();
    var county = foreignCounties.indexOf(view.county) >= 0 ? view.county : foreignCounties[0];
    function selector(id,label,values,current,names) {
      return SH.formRow({ id:id,label:label,short:true,control:'<select class="field" id="' + id + '">' + values.map(function (v) {
        return '<option value="' + esc(v) + '"' + (v === current ? ' selected' : '') + '>' + esc(names(v)) + '</option>';
      }).join('') + '</select>' });
    }
    var selects = SH.formRowsHtml(selector('civic-partner',FB.T('Other polity'),peers,partner,function (id) { return s.realms[id].name; }) +
      selector('civic-county',FB.T('Foreign county'),foreignCounties,county,function (pid) { return FB.world.byId[pid].name; }));
    var actorId = s.player.charId, publicActor = V.isMagistrate(s,rid,actorId);
    if (publicActor) {
      add(FB.T('Review extraordinary dues'),V.proposalQuote(s,rid,'extraordinary_tax',{ amount:Math.min(5,cp.obligations.maxDues),duration:90 }),V.proposalApply,
        FB.T('The additional seasonal public receipts last 90 days and require civic assent. They never enter a magistrate’s private wallet.'),FB.T('Impose the dues'));
      if (partner) add(FB.T('Review public borrowing'),V.proposalQuote(s,rid,'pledge',{ lenderRealmId:partner,amount:Math.min(20,cp.obligations.maxDues * 5),interest:0.1,duration:360 }),V.proposalApply,
        FB.T('The lender pays the city’s public treasury. Repayment includes the quoted interest after 360 days. Household property is not collateral.'),FB.T('Take the loan'));
      if (partner && county) ['quarter','jurisdiction','revenue_share'].forEach(function (kind) {
        add(FB.T('Review right: {right}',{ right:rightName(kind) }),V.proposalQuote(s,rid,'treaty',{
          kind:kind,grantorRealmId:partner,provinceId:county,settlement:0,share:kind === 'revenue_share' ? 0.2 : 0,duration:360,price:5 }),V.proposalApply,
          FB.T('The city pays the host polity once. This is a limited right in one settlement for 360 days. The host retains its county and inhabitants. Assigned receipts are deducted from that settlement’s public revenue.'),FB.T('Buy the right'));
      });
      if (partner && county) add(FB.T('Review public campaign'),V.warQuote(s,rid,{ causes:[{ type:'aggression',enemy:partner,target:county }] }),V.launchWar,
        FB.T('Civic interests and the executive must assent. This begins an ordinary campaign; troops, equipment, travel and upkeep use their existing paid rules.'),FB.T('Launch the campaign'));
      FB.realmWars(s,rid).forEach(function (war) { add(FB.T('Review white peace'),V.peaceQuote(s,rid,{ warId:war.id }),V.makePeace,
        FB.T('Both polities must accept the current terms. This ends the named campaign through the ordinary peace settlement.'),FB.T('Make peace')); });
      if (partner) C.row(s,rid).scopes.filter(function (pid) { return pid !== s.realms[rid].capital; }).forEach(function (pid) {
        add(FB.T('Review county grant: {county}',{ county:FB.world.byId[pid].name }),V.proposalQuote(s,rid,'grant',{ provinceId:pid,recipientId:partner }),V.proposalApply,
          FB.T('This permanent public grant transfers the named county’s sovereignty and public holder to the accepting polity. Private households and enterprises retain their owners.'),FB.T('Grant the county'));
      });
    }
    r.debts.filter(function (d) { return d.status === 'active'; }).forEach(function (d) {
      var full = V.proposalQuote(s,rid,'repay',{ debtId:d.id }), id = 'civic-payment-' + d.id;
      var content = debtFacts(s,full);
      if (publicActor && V.localRealm(s) === rid) {
        var amount = Math.max(V.minimumInstallment,Math.floor(Math.min(d.remaining / 2,full.paymentAvailable) * 100) / 100);
        var partial = V.proposalQuote(s,rid,'repay',{ debtId:d.id,amount:amount });
        content += SH.reviewActionsHtml(actionCard(FB.T('Review installment'),partial,V.proposalApply,
          FB.T('The city pays the original lender now. The remaining balance keeps its original due date.'),FB.T('Pay the installment'),id + '-part') +
          actionCard(FB.T('Review full repayment'),full,V.proposalApply,
            FB.T('The city pays the original lender and clears this public debt.'),FB.T('Repay in full'),id + '-full'));
      }
      debts += SH.reviewFactsCard(FB.T('Public pledge'),content);
    });
    r.rights.forEach(function (right) {
      var site = FB.settlementsOf(s,right.provinceId)[right.settlement];
      rights += kv(rightName(right.kind),(site ? site.name : FB.world.byId[right.provinceId].name) + ', ' + s.realms[right.grantorRealmId].name) +
        kv(FB.T('Current right'),V.rightEffective(s,rid,right) ? FB.T('Effective') : FB.T('Inactive')) +
        kv(FB.T('Public receipt share'),FB.T('{percent}%',{ percent:Math.round(right.share * 100) }));
      if (publicActor && ['active','suspended'].indexOf(right.status) >= 0) add(FB.T('Review surrender of right'),V.proposalQuote(s,rid,'revoke',{ rightId:right.id }),V.proposalApply,
        FB.T('Only this institution-owned right ends. The host’s sovereignty and private household enterprises remain.'),FB.T('Give up the right'));
      if (publicActor && right.status === 'suspended') add(FB.T('Review renewed recognition'),V.proposalQuote(s,rid,'renew',{ rightId:right.id }),V.proposalApply,
        FB.T('Recognition requires the original host’s restored control and fresh assent; an expired right cannot be renewed by this review.'),FB.T('Renew the right'));
    });
    UI.openModal(FB.T('Civic government'),'<div data-civic-list data-modal-scroll>' + SH.reviewFactsCard(FB.T('Public institution'),facts) +
      cards + SH.reviewFactsCard(FB.T('Represented civic interests'),electorate) + SH.reviewFactsCard(FB.T('Foreign rights'),rights || esc(FB.T('No foreign rights'))) +
      SH.reviewFactsCard(FB.T('Proposal counterpart'),selects) + SH.reviewActionsHtml(actions) +
      '<div id="civic-debts" tabindex="-1">' + (debts || (view.debtReview ? SH.reviewFactsCard('',esc(FB.T('No outstanding public pledges'))) : '')) + '</div></div>',
      { modalClass:'fullsheet-modal',titleDetailsHtml:'<p>' + esc(FB.T('The numbers for influence, qualification and proposals are rules of the game, not historical records. Holding an office does not give you the city’s treasury or anyone’s property.')) + '</p>' });
    var body = SH.$('gm-body'), list = body.querySelector('[data-civic-list]');
    FB.paintFaces(body,s);
    function position() { return { partner:SH.$('civic-partner').value,county:SH.$('civic-county').value,
      scroll:list.scrollTop,bodyScroll:body.scrollTop,focus:document.activeElement && document.activeElement.id,
      details:Array.from(list.querySelectorAll('.settcard-info[aria-expanded="true"]')).map(function (n) { return n.getAttribute('aria-controls'); }) }; }
    (view.details || []).forEach(function (id) { var n = list.querySelector('[aria-controls="' + id + '"]'); if (n) n.click(); });
    list.scrollTop = view.scroll || 0; body.scrollTop = view.bodyScroll || 0;
    var focus = view.focus && SH.$(view.focus);
    if (focus && focus.disabled) focus = focus.closest('.review-action-card');
    if (!focus && view.debtReview) focus = SH.$('civic-debts');
    if (focus) focus.focus({ preventScroll:true });
    SH.$('civic-partner').onchange = function () { var v = position(); delete v.county; UI.showCivicGovernment(rid,v); };
    SH.$('civic-county').onchange = function () { UI.showCivicGovernment(rid,position()); };
    r.offices.forEach(function (o) { var button = SH.$('civic-person-' + o.id), c = V.incumbent(s,rid,o.id); if (button && c) button.onclick = function () { UI.showCharModal(c.id); }; });
    list.querySelectorAll('[data-civic-review]').forEach(function (button) {
      button.onclick = function () {
        var entry = entries[Number(button.getAttribute('data-civic-review'))], q = entry.q, pos = position();
        var repayment = q.operation === 'repay';
        if (repayment) { pos.debtReview = true; pos.focus = button.id; }
        function back() { UI.showCivicGovernment(rid,pos); }
        var detail = repayment ? debtFacts(s,q) + kv(FB.T('Payment now'),debtMoney(s,q.charge)) +
          kv(FB.T('Remaining liability'),debtMoney(s,q.remainingAfter)) +
          '<p>' + esc(FB.T('The city treasury pays this amount. Go back to defer payment and keep the current terms.')) + '</p>' :
          kv(FB.T('Immediate cost'),FB.money(q.cost || q.charge || 0,s));
        var other = q.terms.grantorRealmId || q.terms.lenderRealmId || q.terms.recipientId || q.partnerId;
        if (other) detail += kv(FB.T('Other polity'),s.realms[other].name);
        if (q.terms.provinceId) detail += kv(FB.T('County'),FB.world.byId[q.terms.provinceId].name);
        if (q.terms.settlement !== undefined) detail += kv(FB.T('Settlement'),FB.settlementsOf(s,q.terms.provinceId)[q.terms.settlement].name);
        if (q.terms.kind) detail += kv(FB.T('Right'),rightName(q.terms.kind));
        if (q.terms.causes) q.terms.causes.forEach(function (cause) { detail += kv(FB.T('Campaign objective'),FB.world.byId[cause.target].name + ', ' + s.realms[cause.enemy].name); });
        if (q.war) detail += kv(FB.T('Campaign'),s.realms[q.war.attacker].name + ', ' + s.realms[q.war.defender].name);
        if (!repayment && q.terms.amount !== undefined) detail += kv(FB.T('Public amount'),FB.money(q.terms.amount,s));
        if (q.terms.duration) detail += kv(FB.T('Duration'),FB.T('{days} days',{ days:q.terms.duration }));
        if (q.terms.interest !== undefined) detail += kv(FB.T('Repayment'),FB.money(q.terms.amount * (1 + q.terms.interest),s));
        if (q.terms.share !== undefined) detail += kv(FB.T('Receipt share'),FB.T('{percent}%',{ percent:Math.round(q.terms.share * 100) }));
        var cid = q.selectedId || q.terms.candidateId || q.terms.characterId;
        if (cid && s.chars[cid]) detail = SH.reviewPeopleHtml(SH.reviewPersonHtml(s.chars[cid],FB.T('Participant'),null)) + detail;
        if (repayment) q.decision.executive.forEach(function (o) {
          detail += kv(officeName(s,rid,{ id:o.officeId }),o.assent ? FB.T('Assent') : FB.T('Withheld'));
        });
        var ballots = repayment ? [] : q.ballots && q.ballots.length ? q.ballots : q.decision && q.decision.ballots || [];
        ballots.forEach(function (b) { var def = cp.members.filter(function (m) { return m.id === b.memberId; })[0];
          detail += kv(FB.dataText(s,s.player.charId,'constituencyMember',p.constituency + '.' + b.memberId,def,'name',{}),b.assent ? FB.T('Assent') : FB.T('Withheld')); });
        UI.openModal(entry.label,SH.reviewFactsCard(FB.T('Exact decision terms'),detail) + SH.reviewActionsHtml(SH.reviewActionCardHtml({
          id:'civic-confirm',label:entry.act,note:FB.T('Current office, civic interests, resources and exact terms are checked again.'),
          details:'<p>' + esc(FB.T('A changed review applies no charge or public authority.')) + '</p>' })),
          { modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back });
        FB.paintFaces(SH.$('gm-body'),s);
        SH.$('civic-confirm').onclick = function () {
          var success = s === FB.state && (!repayment || s.player.charId === actorId && V.localRealm(s) === rid &&
            V.isMagistrate(s,rid,actorId)) && entry.apply(s,q);
          UI.openModal(success ? FB.T('Decision recorded') : FB.T('Terms changed'),SH.reviewFactsCard('',
            '<p>' + esc(success ? FB.T('The civic decision is recorded.') : FB.T('Review current terms again. Nothing was spent.')) + '</p>') +
            '<button class="actionbtn" type="button" id="civic-continue">' + esc(FB.T('Continue')) + '</button>',{ replaceView:true });
          SH.$('civic-continue').onclick = function () { SH.modalHistoryBack(back); };
          if (SH.markActionsDirty) SH.markActionsDirty();
        };
      };
    });
  };
})();
