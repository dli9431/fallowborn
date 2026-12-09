/* Mobile command opens on a short overview: who leads, the four facts, the most
   urgent problem, one card per column, host or camp and one row per subject.
   Each card and row opens its own sheet of facts and reviewed actions. The
   engine still owns every review, permission and commit; the sheets only
   group them. Shared fact/action cards and modal history throughout. */
(function () {
  'use strict';
  var UI = FB.ui, SH = UI._shared, M = FB.mobile;
  var INPUTS = ['mobile-county','mobile-count','mobile-price','mobile-days','mobile-other-column','mobile-unit',
    'mobile-commander','mobile-funding','mobile-public-source'];
  /* Refusals that depend only on the kind of following (separate columns or
     dispersed camps), never on current resources, consent or position. */
  var STRUCTURAL = ['column_operation','camp_operation'];
  /* The overview names a food stock that lasts fewer days than this. */
  var URGENT_FOOD_DAYS = 30;
  var SUP = 'subject-supplies', WAR = 'subject-war', AGR = 'subject-agreements', MEM = 'subject-members',
    FUN = 'subject-contributions', SET = 'subject-settling', HOST = 'field-host';
  var SUBJECTS = [SUP, WAR, AGR, MEM, FUN, SET];
  function esc(v) { return FB.esc(String(v)); }
  function kv(k,v) { return SH.kv(k,esc(v)); }
  function subjectTitle(key) {
    return {'subject-supplies':FB.T('Camp and supplies'),'subject-war':FB.T('War and peace'),
      'subject-agreements':FB.T('Agreements'),'subject-members':FB.T('Members and leadership'),
      'subject-contributions':FB.T('Contributions'),'subject-settling':FB.T('Settling down')}[key];
  }
  function reason(id) {
    var messages = {
      inactive:FB.T('This coalition is no longer mobile.'), principal:FB.T('The acting person lacks this member or leadership mandate.'),
      candidate:FB.T('An eligible living member principal and an open leadership review are required.'),
      withheld:FB.T('Members must approve these exact terms before the leader can act.'),
      command:FB.T('A current command mandate and permission for this operation are required.'),
      commitment:FB.T('Finish current service, movement or military commitments first.'),
      following:FB.T('The pledged following cannot supply this many fighters.'),
      technology:FB.T('The chosen unit requires its normal equipment, culture and technology qualifications.'),
      funds:FB.T('The paying treasury lacks the exact cost.'), access:FB.T('Every peaceful route county requires current access.'),
      provisioning:FB.T('The current ration target, cash reserve, stock or eligible fighters leave no affordable replenishment.'),
      capacity:FB.T('The site lacks unallocated capacity, or the commitment limit has been reached.'),
      partner:FB.T('The living outside court must accept an unchanged offer.'),
      population:FB.T('The transfer exceeds available people or would deplete the local population floor.'),
      award:FB.T('Settlement requires owned land or an ordinary consented land award.'), food:FB.T('The relevant food stock cannot cover this transaction.'),
      funding:FB.T('Funding requires consent, a permitted source, distinct available accounts and an active command.'),
      policy:FB.T('The profile does not permit these operation terms.'),
      cooldown:FB.T('This host must finish the interval after its last raid.'),
      ground:FB.T('Select a declared neighboring seasonal ground.'),
      guard:FB.T('Release requires the original available hosting ruler, unchanged lawful local authority and presence with the original party.')
    };
    return messages[id] || FB.T('Review the current terms again.');
  }
  function county(pid) { return FB.world.byId[pid] && FB.world.byId[pid].name || pid; }
  function realmName(s,id) { return s.realms[id] ? s.realms[id].name : FB.T('Unknown court'); }
  function opponent(war,rid) { return war.attacker ? (war.attacker===rid ? war.defender : war.attacker) : war.enemy; }
  function columnHost(s,rid,c) {
    return (s.armies || []).filter(function (a) {return a.id===c.hostId && a.realm===rid && a.mobileFollowing;})[0] || null;
  }
  /* Columns are named after their commanders, with the place where the host
     stands; two otherwise identical names also carry their number. */
  function columnLabels(s,rid) {
    var r=M.row(s,rid), entries=r && r.columns ? r.columns.entries : [], labels={}, seen={};
    entries.forEach(function (c) {
      var person=s.chars[c.commanderId], name=person ? person.name : FB.T('Unavailable member'), host=columnHost(s,rid,c);
      labels[c.id]=host ? FB.T('{name}’s column, {place}',{name:name,place:county(host.at)}) : FB.T('{name}’s column',{name:name});
      seen[labels[c.id]]=(seen[labels[c.id]] || 0)+1;
    });
    entries.forEach(function (c,index) {
      if (seen[labels[c.id]]>1) labels[c.id]=FB.T('Column {number}: {label}',{number:index+1,label:labels[c.id]});
    });
    return labels;
  }
  function campLabels(s,rid) {
    var r=M.row(s,rid), labels={}, seen={};
    (r && r.camps ? r.camps.entries : []).forEach(function (c,index) {
      var info=FB.world.sitesByProv[c.countyId], site=info && info.list.filter(function (v) {return v.site===c.siteId;})[0];
      labels[c.id]=site ? FB.T('{site}, {place}',{site:site.name,place:county(c.countyId)}) :
        FB.T('Camp {number}, {place}',{number:index+1,place:county(c.countyId)});
      seen[labels[c.id]]=(seen[labels[c.id]] || 0)+1;
    });
    (r && r.camps ? r.camps.entries : []).forEach(function (c,index) {
      if (seen[labels[c.id]]>1) labels[c.id]=FB.T('Camp {number}: {label}',{number:index+1,label:labels[c.id]});
    });
    return labels;
  }
  function termsHtml(s,t,rid) {
    var text = '';
    if (t.proposal) return termsHtml(s,t.proposal,rid);
    if (rid && t.agreementId) {
      var agreement=M.agreement(s,rid,t.agreementId);
      if (agreement) return termsHtml(s,agreement,rid);
    }
    var row=rid && M.row(s,rid);
    if (rid && t.groundId) {
      var policy=M.profile(s,rid).seasonalRound;
      var ground=policy && policy.grounds.filter(function (g) {return g.id===t.groundId;})[0];
      if (ground) text+=kv(FB.T('Seasonal ground'),groundName(s,rid,ground))+kv(FB.T('County'),county(ground.countyId));
    }
    function columnName(id) {return columnLabels(s,rid)[id] || FB.T('Unavailable column');}
    if (t.columnId) text+=kv(FB.T('Field command'),columnName(t.columnId));
    if (t.campId && row && row.camps) text+=kv(FB.T('Civilian camp'),campLabels(s,rid)[t.campId] || FB.T('Unavailable camp'));
    if (t.otherColumnId) text+=kv(FB.T('Other column'),columnName(t.otherColumnId));
    if (t.unitId && FBDATA.unitClasses[t.unitId]) text+=kv(FB.T('Unit class'),FB.dataText(s,null,'unitClass',t.unitId,FBDATA.unitClasses[t.unitId],'name',{}));
    if (t.causes) text+=kv(FB.T('Campaign objective'),t.causes.map(function (c) {return county(c.target);}).join(', '));
    if (t.fundingKind) text += kv(FB.T('Paying account'),t.fundingKind === 'private' ? FB.T('Your private purse') :
      FB.T('Public treasury of {realm}',{realm:s.realms[t.payerRealmId].name})) +
      kv(FB.T('Recipient'),s.realms[t.recipientRealmId].name) + kv(FB.T('Contribution'),FB.money(t.amount,s));
    if (t.count !== undefined) text += kv(FB.T('People or food units'),t.count);
    if (t.countyId) text += kv(FB.T('County'),county(t.countyId));
    if (t.countyIds) text += kv(FB.T('Access corridor'),t.countyIds.map(county).join(', '));
    if (t.partnerId) text += kv(FB.T('Outside court'),s.realms[t.partnerId].name);
    if (t.accessOrigin) text += kv(FB.T('Original outside ruler'),s.chars[t.accessOrigin.chain[0].personId].name);
    if (t.capacity !== undefined) text += kv(FB.T('Seasonal capacity'),t.capacity);
    if (t.duration) text += kv(FB.T('Duration'),FB.T('{days} days',{days:t.duration}));
    if (t.price !== undefined) text += kv(FB.T('Payment on acceptance'),FB.money(t.price,s));
    if (t.kind==='demand' || t.extraction) text+=kv(FB.T('Declared threat'),FB.T('A local raid; refusal starts no war'))+
      kv(FB.T('Paying account'),FB.T('Outside public treasury'));
    if (t.final !== undefined) text += kv(FB.T('Settlement'),t.final ? FB.T('Entire following and territorial government') : FB.T('Partial civilian settlement; mobile court continues'));
    if (t.candidateId) text += kv(FB.T('Candidate'),s.chars[t.candidateId].name);
    if (t.partyIds) text += kv(FB.T('Original personal party'),t.partyIds.map(function (id) {return s.chars[id].name;}).join(', ')) +
      '<p>'+esc(FB.T('Release costs nothing and ends only this protective restriction. Nobody moves. Command still requires actual presence at the civilian camp; ordinary custody, travel costs and access remain binding.'))+'</p>';
    if (t.allowRecruit !== undefined) text += kv(FB.T('Local voluntary recruitment'),t.allowRecruit ? FB.T('Allowed by this offer') : FB.T('Excluded'));
    if (t.contractId) {
      var contract=FB.political.contract(s,t.contractId);
      if (contract) text += kv(FB.T('Land-grant patron'),s.realms[contract.patronRealmId].name)+
        kv(FB.T('Promised counties'),contract.settlementCountyIds.map(county).join(', '))+
        kv(FB.T('Seasonal service pay'),FB.money(contract.payPerSeason,s))+
        kv(FB.T('Initial service pay'),FB.money(contract.initialPay || 0,s))+
        kv(FB.T('Duration'),FB.T('{days} days',{days:Math.max(0,contract.endTurn-s.turn)}));
    }
    if (t.kind==='hire' && rid) {
      var host=M.host(s,rid), service=host && FB.political.contractTerms(s,t.templateId,
        {patronRealmId:t.partnerId,federateRealmId:rid,hostId:host.id,settlementCountyIds:[]});
      if (service) text+=extractionHtml(s,{serviceTerms:service});
    }
    return text;
  }
  function routeHtml(s,q) {
    return q.path && q.stop!==undefined ? kv(FB.T('Reviewed route'),q.path.length ? q.path.map(county).join(', ') : FB.T('Remain at the current location'))+
      kv(FB.T('Route ends at'),county(q.stop))+kv(FB.T('Travel time'),FB.T('{days} days',{days:q.days})) : '';
  }
  function groundName(s,rid,g) {return FB.dataText(s,null,'mobileGround',M.row(s,rid).profileId+'.'+g.id,g,'name',{});}
  function roundHtml(s,q) {
    if (!q.round) return '';
    var p=q.round.pasture, neighbors=Object.keys(FB.world.adj[q.round.countyId] || {}).filter(function (pid) {return !!s.owner[pid];});
    return kv(FB.T('Travel food surcharge'),q.round.food)+
      kv(FB.T('Daily pasture food at present'),p.food.toFixed(2))+
      kv(FB.T('Remaining shared grazing capacity'),p.remaining)+
      kv(FB.T('Ground suited to the local season'),p.suited ? FB.T('Yes') : FB.T('No'))+
      kv(FB.T('Neighboring counties and courts'),neighbors.map(function (pid) {
        return FB.T('{place}: {realm}',{place:county(pid),realm:s.realms[s.holder[pid]].name});
      }).join('; '))+
      '<p>'+esc(FB.T('Travel food is spent on departure, in addition to ordinary daily rations. The camp follows actual host arrivals. Daily grazing consumes finite shared capacity; remaining here can exhaust it. No animals are tracked.'))+'</p>';
  }
  function extractionHtml(s,q) {
    var text='';
    if (q.distribution) {
      var d=q.distribution, names={raid:FB.T('Raid spoils'),agreement:FB.T('Agreement payment'),
        service_initial:FB.T('Initial service pay'),service_season:FB.T('Seasonal service pay')};
      text+=kv(FB.T('Receipt'),names[d.receipt.source])+kv(FB.T('Received coin'),FB.money(d.receipt.gold,s))+
        kv(FB.T('Received food'),d.receipt.food)+kv(FB.T('Food consumed in household allotments'),d.food)+
        '<p>'+esc(FB.T('Shared coin enters the named members’ private purses. Shared food is consumed by their households now. Retained resources remain available to the coalition.'))+'</p>';
      d.rows.forEach(function (part) {
        text+=SH.reviewPersonHtml(s.chars[part.characterId],FB.T('Member allotment'))+
          kv(FB.T('Private coin'),FB.money(part.gold,s))+kv(FB.T('Household food'),part.food)+
          kv(FB.T('Support after distribution'),part.support.toFixed(1));
      });
    }
    if (q.raid) text+=kv(FB.T('Raid outcome'),q.raid.success ? FB.T('Local defenders overcome') : FB.T('Repelled; no spoils'))+
      kv(FB.T('Defending fighters'),q.raid.defenders)+kv(FB.T('Fighters lost'),q.raid.casualties)+
      kv(FB.T('Coin transferred'),FB.money(q.raid.gold,s))+kv(FB.T('Food transferred'),q.raid.food);
    if (q.response) text+=kv(FB.T('Outside response forecast'),q.response.accept ? FB.T('Likely to accept') : FB.T('Likely to refuse'))+
      kv(FB.T('Coalition fighters'),q.response.strength)+kv(FB.T('Outside defensive strength'),q.response.defense);
    if (q.serviceTerms) text+=kv(FB.T('Initial service pay'),FB.money(q.serviceTerms.initialPay || 0,s))+
      kv(FB.T('Seasonal service pay'),FB.money(q.serviceTerms.payPerSeason,s))+
      kv(FB.T('Service duration'),FB.T('{days} days',{days:q.serviceTerms.endTurn-s.turn}));
    return text;
  }
  function currentFollowing(s,rid,row,migration,at) {
    return s === FB.state && M.localRealms(s).indexOf(rid) >= 0 &&
      M.row(s,rid) === row && M.migration(s,rid) === migration && migration.at === at;
  }
  function unavailable(view) {
    UI.openModal(FB.T('Following unavailable'),SH.reviewFactsCard('',
      '<p>'+esc(FB.T('This following has moved, ended or changed. Choose it again from the current local followings before reviewing a decision.'))+'</p>'),
      {modalClass:'fullsheet-modal',historyView:true,replaceView:!!(view && view.replace)});
  }
  UI.showMobileFollowings = function () {
    var s=FB.state, ids=M.localRealms(s);
    if (ids.length === 1) { UI.showMobileConfederation(ids[0]); return; }
    var cards=ids.map(function (rid,index) {
      var migration=M.migration(s,rid);
      return SH.reviewActionCardHtml({id:'mobile-following-'+index,label:s.realms[rid].name,
        note:FB.T('Camp at {place}',{place:county(migration.at)}),
        details:'<p>'+esc(FB.T('Review this following’s people, agreements and available funding. Each decision requires its own confirmation.'))+'</p>',
        data:{mobileFollowing:rid}});
    }).join('');
    UI.openModal(FB.T('Local followings'),'<div id="mobile-followings" data-modal-scroll>'+
      (cards ? SH.reviewActionsHtml(cards) : '<p>'+esc(FB.T('No following is currently available here.'))+'</p>')+'</div>',
      {modalClass:'fullsheet-modal',historyView:true});
    SH.$('mobile-followings').querySelectorAll('[data-mobile-following]').forEach(function (button) {
      var rid=button.getAttribute('data-mobile-following'), row=M.row(s,rid), migration=M.migration(s,rid), at=migration.at;
      button.onclick=function () {
        button.focus({preventScroll:true});
        if (!currentFollowing(s,rid,row,migration,at)) { unavailable(); return; }
        UI.showMobileConfederation(rid);
      };
    });
  };
  function campaignLabel(s,enemy) {
    return enemy && s.realms[enemy] ? FB.T('Review campaign against {realm}',{realm:s.realms[enemy].name}) : FB.T('Review campaign');
  }
  /* Builds every candidate action with its current engine review, grouped by
     the sheet that hosts it. scope limits the column, camp and host sheets to
     the one being shown ('' is the overview); null builds all of them. Each
     sheet keeps its own entered values in the flow; a value given when the
     command was opened seeds every sheet. Pure: reviews spend nothing. */
  function build(s,rid,flow,scope) {
    var r=M.row(s,rid), migration=M.migration(s,rid), profile=M.profile(s,rid);
    var actor={kind:'character',id:s.player.charId}, leader=M.leader(s,rid), host=M.host(s,rid);
    var columns=M.columnSnapshot && M.columnSnapshot(s,rid), camps=M.campSnapshot(s,rid);
    var command=r.command ? M.commandSnapshot(s,rid) : null;
    var external=!!(command && command.authority && command.authority.kind==='external_authority');
    var ownMember=M.members(s,rid).filter(function (m) {return m.principal.id===actor.id;})[0];
    var supply=M.supplySnapshot(s,rid), outlook=M.foodOutlook ? M.foodOutlook(s,rid) : null;
    var model={r:r,migration:migration,profile:profile,leader:leader,host:host,columns:columns,camps:camps,command:command,
      external:external,supply:supply,outlook:outlook,columnLabels:columnLabels(s,rid),campLabels:campLabels(s,rid),
      actions:[],facts:{},cards:{},details:{},always:{},urgent:null};
    function input(key,id,fallback) {
      var own=flow.inputs[key];
      if (own && own[id]!==undefined) return own[id];
      return flow.seed[id]!==undefined ? flow.seed[id] : fallback;
    }
    function wanted(key) {return scope===null || scope===key;}
    function push(key,entry) {
      entry.sheet=key;entry.index=model.actions.length;entry.uses=entry.uses || [];
      entry.omitted=STRUCTURAL.indexOf(entry.review.review.reason)>=0;
      model.actions.push(entry);
    }
    function add(key,label,action,terms,details,opts) {
      opts=opts || {};
      var columnReview=!!opts.column, campReview=!!opts.camp;
      var transition=action==='appoint' || action==='recall';
      var permission=action==='load' || action==='unload' || action==='distribute' ? 'trade' : action==='decline' ? 'accept' : action;
      if (columnReview) permission=action==='assign' || action==='stop' ? 'march' :
        action==='merge' ? 'demuster' : action==='split' ? 'recruit' : permission;
      if (action==='round') permission='move';
      if (r.command && !transition && command.operations.indexOf(permission)<0) return;
      if (r.command && !campReview && opts.commandLabel) {
        label=opts.commandLabel;
        details=FB.T('The commander acts within the declared mandate. Ordinary local rights, outside consent, existing service, conserved people, supplies and public funds are checked again.');
      }
      var request={realmId:rid,commandId:r.command && r.command.id,action:action,actor:actor};
      if (terms && terms.candidateId) request.candidateId=terms.candidateId;
      var review = transition ? M.reviewCommand(s,request) : (campReview ? M.reviewCamp : columnReview ? M.reviewColumns : M.review)(s,
        {realmId:rid,action:action,terms:terms || {},actor:actor});
      push(key,{label:label,action:action,review:review,details:details,uses:opts.uses,distinct:opts.distinct,
        fn:transition ? 'command' : campReview ? 'camp' : columnReview ? 'columns' : 'review',terms:terms || {}});
    }
    function addProposal(key,label,operation,terms,details,uses) {
      add(key,label,'propose',{operation:operation,proposal:terms},details,{uses:uses});
    }
    var guard=M.guardSnapshot && M.guardSnapshot(s,rid);
    if (guard) {
      var guardReview=M.reviewGuard(s,{realmId:rid,action:'release',actor:actor});
      push(MEM,{label:FB.T('Review protective release'),action:'guard-release',review:guardReview,guard:true,fn:'guard-release',terms:{}});
      model.guardAllowed=guardReview.review.allowed;
    }
    var seasonal=M.roundSnapshot(s,rid);
    model.seasonal=seasonal;
    if (seasonal) {
      profile.seasonalRound.grounds.forEach(function (g) {
        var name=groundName(s,rid,g), pasture=M.roundPasture(s,rid,g.countyId), access=M.roundAccessTerms(s,rid,g.id);
        add(SUP,FB.T('Review ground: {name}',{name:name}),'round',{groundId:g.id},
          FB.T('Stay here or move along a declared neighboring route. Current access, food and the ordinary route must permit departure. Cancellation spends nothing.'));
        if (!pasture.access) {
          add(SUP,FB.T('Propose ground access: {name}',{name:name}),'propose',{operation:'agreement',proposal:access},
            FB.T('Members review the ground’s declared capacity, price, recruitment permission and finite term. The actual local holder decides separately.'));
          add(SUP,FB.T('Seek approved ground access: {name}',{name:name}),'offer',access,
            FB.T('Record the approved offer without moving or paying. Only outside acceptance transfers the stated public payment and grants finite access; refusal leaves another ground to choose.'),
            {commandLabel:FB.T('Offer ground access: {name}',{name:name})});
        }
      });
    }
    if (s.greatHolyWar && r.command && FB.mobileGreatHolyWarReview) {
      var holyJoin = FB.mobileGreatHolyWarReview(s,rid,actor.id,'join');
      var holyLeave = FB.mobileGreatHolyWarReview(s,rid,actor.id,'withdraw');
      [holyJoin,holyLeave].forEach(function (q) {
        var label = q.action === 'join' ? FB.T('Pledge the existing host') : FB.T('Withdraw the host from the holy war');
        push(WAR,{label:label,action:q.action,holy:true,review:{review:q},fn:'holy',terms:{}});
      });
      model.holyJoin=holyJoin.allowed;
    }
    if (camps) camps.forEach(function (c) {
      var key='camp-'+c.id;
      if (!wanted(key)) return;
      var amount=Number(input(key,'mobile-count',50));
      add(key,FB.T('Buy selected camp supplies'),'trade',{campId:c.id,count:amount,direction:'buy'},FB.T('Buy only at this camp’s actual local market. The public treasury pays the current owner; other camps and field hosts receive no stock.'),{camp:true,uses:['mobile-count']});
      add(key,FB.T('Sell selected camp supplies'),'trade',{campId:c.id,count:amount,direction:'sell'},FB.T('Sell only this camp’s actual stock to its local market. Proceeds enter the one public treasury.'),{camp:true,uses:['mobile-count']});
      add(key,FB.T('Work at selected camp'),'work',{campId:c.id},FB.T('An adult physically present in this county earns 0.2 from the public treasury and consumes one local food unit. Exact-site work requires a separate presence contract.'),{camp:true});
      add(key,FB.T('Settle selected camp civilians'),'settle',{campId:c.id,count:amount},FB.T('Settle only these actual civilians in their current owned county. Their proportional local food enters its market. Other camps and military hosts remain where they are. Exact-site settlement is unavailable.'),{camp:true,uses:['mobile-count']});
    });
    if (columns) columns.entries.forEach(function (c) {
      var key='column-'+c.id;
      if (!wanted(key)) return;
      var chosen=c.id, others=columns.entries.filter(function (o) {return o.id!==chosen;});
      var other=input(key,'mobile-other-column',others.length ? others[0].id : chosen);
      if (!others.some(function (o) {return o.id===other;})) other=others.length ? others[0].id : chosen;
      var unit=input(key,'mobile-unit',FB.unitRoleClass('levy_infantry')), candidate=input(key,'mobile-commander',r.leaderId);
      var destination=input(key,'mobile-county',migration.at), amount=Number(input(key,'mobile-count',50));
      add(key,FB.T('Order selected column'),'march',{columnId:chosen,countyId:destination},FB.T('Only this field host follows the ordinary route. Other columns and the civilian camp keep their actual positions.'),{column:true,uses:['mobile-county']});
      add(key,FB.T('Move camp with selected column'),'move',{columnId:chosen,countyId:destination},FB.T('The overall commander selects one escort already at camp. The camp follows actual arrivals; every peaceful route county needs access.'),{column:true,uses:['mobile-county']});
      add(key,FB.T('Halt selected column'),'stop',{columnId:chosen},FB.T('Halt this host and leave the camp at its last committed location.'),{column:true});
      add(key,FB.T('Assign selected commander'),'assign',{columnId:chosen,candidateId:candidate},FB.T('The overall commander assigns an existing eligible member to this column. Its current order stops. This grants no authority over other columns.'),{column:true,uses:['mobile-commander']});
      add(key,FB.T('Divide into retired column'),'split',{columnId:chosen,otherColumnId:other,unitId:unit,count:amount},FB.T('Move this many existing fighters of the selected class, their demographic roster and proportional carried food into the other retired slot. Both hosts must retain the normal minimum.'),{column:true,uses:['mobile-other-column','mobile-unit','mobile-count']});
      add(key,FB.T('Reunite into selected column'),'merge',{columnId:chosen,otherColumnId:other},FB.T('Both hosts must be halted at the same place with the same war commitment. Their exact units, people and food join the selected column; the other slot retires.'),{column:true,uses:['mobile-other-column']});
      add(key,FB.T('Demuster selected column'),'demuster',{columnId:chosen},FB.T('After actual camp reunion and completion of military service, surviving fighters enter their member resting pools and carried food returns to camp.'),{column:true});
      add(key,FB.T('Recruit for selected column'),'recruit',{columnId:chosen,unitId:unit,count:amount},FB.T('Train the selected class from currently pledged people at camp, paying the public treasury cost. Normal equipment and technology gates apply. A remote host cannot receive replacements.'),{column:true,uses:['mobile-unit','mobile-count']});
      if (supply) {
        ['trade','load','unload'].forEach(function (action) {
          var review=M.columnSupplyReview(s,rid,chosen,action,actor);
          var labels={trade:FB.T('Buy selected column supplies'),load:FB.T('Load selected column from camp'),unload:FB.T('Return selected column food to camp')};
          add(key,labels[action],action,review.request.terms,
            FB.T('A halted column buys only at its actual local market within its carrying target and the public cash reserve. Camp transfers require actual reunion and preserve one day of camp rations when loading.'),{column:true});
        });
      }
      var objective={type:'aggression',enemy:FB.warTargetDefender(s,rid,destination),target:destination};
      add(key,FB.T('Review selected column campaign'),'war',{columnId:chosen,causes:[objective]},FB.T('The overall commander reviews an ordinary connected war objective from this host. Other hosts keep their existing campaigns. A separate field order is required to march.'),
        {column:true,uses:['mobile-county'],commandLabel:campaignLabel(s,objective.enemy)});
    });
    var fundingPolicy = FB.homeAuthority.fundingPolicy(s,rid);
    model.fundingPolicy=fundingPolicy;
    if (fundingPolicy) {
      var funds = Number(input(FUN,'mobile-funding',10)), payer = input(FUN,'mobile-public-source','player');
      model.payer=payer;
      var funding=function (label,source,uses) {
        var q = FB.homeAuthority.fundingQuote(s,{source:source,recipientRealmId:rid,amount:funds,characterId:s.player.charId});
        push(FUN,{label:label,action:source.kind,review:{review:q},funding:true,uses:uses,fn:'fund',terms:{}});
      };
      if (fundingPolicy.privateContributions) funding(FB.T('Contribute private funds'),{kind:'private',characterId:s.player.charId},['mobile-funding']);
      if (fundingPolicy.publicGrants) funding(FB.T('Grant public funds'),{kind:'public',realmId:payer},['mobile-funding','mobile-public-source']);
    }
    if (r.cohesion) {
      var selected=input(MEM,'mobile-favorites',[]);
      model.favorites=selected;model.always[MEM]=['mobile-favorites'];
      r.cohesion.receipts.forEach(function (receipt,index) {
        var number=index+1, detail=FB.T('Review already received resources. This decision is free to cancel. Sharing spends public coin and consumes camp food once; keeping changes support without moving resources. Unreviewed receipts remain spendable. Review one of the 32 pending receipts before collecting another payment or raid.');
        add(MEM,FB.T('Keep receipt {number} in the treasury',{number:number}),'distribute',{receiptId:receipt.id,mode:'keep',memberIds:[]},detail);
        add(MEM,FB.T('Share receipt {number} by weight',{number:number}),'distribute',{receiptId:receipt.id,mode:'weight',memberIds:[]},detail);
        add(MEM,FB.T('Give receipt {number} to favored members',{number:number}),'distribute',{receiptId:receipt.id,mode:'favor',memberIds:selected},detail,{uses:['mobile-favorites']});
      });
    }
    if (r.command && command.superior && !external) {
      r.members.forEach(function (m) {
        var person=s.chars[m.principal.id];
        add(MEM,FB.T('Commission {name}',{name:person.name}),'appoint',{candidateId:person.id},
          FB.T('Only the living appointing superior may commission an eligible member. This costs no money and transfers no people, property or private rank. Existing host orders stop for review.'));
      });
      add(MEM,FB.T('Recall commander'),'recall',{},FB.T('Only the living appointing superior may recall this mandate. Existing host orders stop; people, supplies and public money remain with the following.'));
    }
    var supplyCount=Number(input(SUP,'mobile-count',50));
    add(SUP,FB.T('Buy food'),'trade',{countyId:migration.at,count:supplyCount,direction:'buy'},FB.T('The coalition pays the county treasury and removes real food stock from the local market.'),{uses:['mobile-count']});
    if (supply) {
      add(SUP,FB.T('Replenish supplies'),'trade',supply.purchase,
        FB.T('Buy only the current ration shortfall available locally and affordable above the public cash reserve. A remote host keeps its own food.'));
      if (profile.supplyPolicy.replacement) add(SUP,FB.T('Replace pledged fighters'),'recruit',supply.replacement ||
        (columns ? {columnId:columns.entries[0].id,count:0,provisioning:true} : {provisioning:true}),
        FB.T('Replace the configured shortfall from eligible pledged people, within the training budget and public cash reserve. Current rations, ordinary unit qualifications and actual camp presence remain required.'),{column:!!columns});
    }
    add(SUP,FB.T('Sell food'),'trade',{countyId:migration.at,count:supplyCount,direction:'sell'},FB.T('The county treasury pays for food delivered from the coalition’s actual stock.'),{uses:['mobile-count']});
    add(SUP,FB.T('Work with the following'),'work',{},FB.T('A local adult can take one paid service per day. The coalition pays from its treasury and consumes one food unit.'));
    var joining=Number(input(MEM,'mobile-count',50));
    add(MEM,FB.T('Join with a civilian following'),'join',{countyId:migration.at,count:joining},FB.T('People leave the local population through a conserved transfer. The local court must have allowed voluntary recruitment in its access agreement. Joining grants a member voice, not county ownership.'),{uses:['mobile-count']});
    if (ownMember) {
      add(MEM,ownMember.allegiance ? FB.T('Withhold allegiance') : FB.T('Renew allegiance'),'pledge',{
        memberId:ownMember.id,allegiance:!ownMember.allegiance,pledge:ownMember.pledge},FB.T('Only this member principal can change its allegiance. Existing deployed fighters and obligations remain recorded.'));
      add(MEM,FB.T('Pledge fighters'),'pledge',{memberId:ownMember.id,allegiance:true,pledge:profile.recruitShare},FB.T('Pledges set the maximum share that the leader may recruit. Recruitment still needs living people and training money.'));
      add(MEM,FB.T('Leave and settle locally'),'leave',{memberId:ownMember.id,countyId:migration.at},FB.T('The member must recover its deployed fighters and finish outside commitments. Its people and share of camp food enter the local county; its coalition voice ends.'));
    }
    if (r.selection) M.members(s,rid).forEach(function (m) {
      var c = s.chars[m.principal.id];
      add(MEM,FB.T('Support {name}',{name:c.name}),'support',{candidateId:c.id},FB.T('The living principal records its own support. Dead, captive, excluded or departed candidates cannot accede.'));
      add(MEM,FB.T('Confirm {name} as leader',{name:c.name}),'select',{candidateId:c.id},FB.T('The shared selection review checks the full current constituency and the required weighted majority again.'));
    });
    r.members.filter(function (m) {return s.chars[m.principal.id] && s.chars[m.principal.id].dead;}).forEach(function (m) {
      add(MEM,FB.T('Represent an unled following'),'replace_member',{memberId:m.id,candidateId:actor.id},FB.T('A local adult with diplomacy of at least 3 can represent a following whose principal has died. The existing leader must appoint a replacement, or all former principals must be unavailable. Leadership still requires the current members’ separate support.'),
        {distinct:s.chars[m.principal.id].name});
    });
    if (r.decision) {
      add(MEM,FB.T('Assent to the pending terms'),'assent',{assent:true},FB.T('The current terms receive this principal’s assent. A changed proposal needs new assent.'));
      add(MEM,FB.T('Withhold assent'),'assent',{assent:false},FB.T('Remove this member’s approval of the pending proposal.'));
    }
    if (wanted(HOST)) {
      var hostTarget=input(HOST,'mobile-county',migration.at), recruits=Number(input(HOST,'mobile-count',50));
      add(HOST,FB.T('Recruit fighters'),'recruit',{count:recruits,unitId:FB.unitRoleClass('levy_infantry')},FB.T('The fighters leave civilian or resting pools. Deployment creates no extra people; ordinary equipment gates and upkeep still apply.'),{uses:['mobile-count']});
      add(HOST,FB.T('Return the host to its following'),'demuster',{},FB.T('Reunite the host with its camp before demustering. Surviving fighters become resting fighters. Lost fighters never return.'));
      add(HOST,FB.T('Move court and following'),'move',{countyId:hostTarget},FB.T('The ordinary host carries the court. Every peaceful route county needs an access agreement; pasture use grants no land.'),{uses:['mobile-county']});
      add(HOST,FB.T('Order the field host'),'march',{countyId:hostTarget},FB.T('The civilian court stays at camp. The host carries its remaining supply and must return to the camp for food.'),{uses:['mobile-county']});
    }
    var place=input(AGR,'mobile-county',migration.at), capacity=Number(input(AGR,'mobile-count',50));
    var price=Number(input(AGR,'mobile-price',profile.accessPrice)), days=Number(input(AGR,'mobile-days',profile.accessDays));
    var agreementUses=['mobile-county','mobile-count','mobile-price','mobile-days'], paymentUses=['mobile-county','mobile-price','mobile-days'];
    var terms = {kind:'access',partnerId:s.owner[place],countyIds:[place],capacity:capacity,allowRecruit:true,price:price,duration:days};
    addProposal(AGR,FB.T('Propose seasonal access to members'),'agreement',terms,FB.T('Members review capacity, payment, recruitment rights and duration. The outside owner must then accept the exact offer.'),agreementUses);
    add(AGR,FB.T('Offer approved seasonal access'),'offer',terms,FB.T('This creates a bounded offer. Access starts only after the outside court accepts and the treasury pays.'),
      {uses:agreementUses,commandLabel:FB.T('Offer seasonal access')});
    var tribute={kind:'tribute',partnerId:s.owner[place],levy:0,price:price,duration:days};
    var protection={kind:'protection',partnerId:s.owner[place],levy:capacity,price:price,duration:days};
    add(AGR,FB.T('Propose tribute to members'),'propose',{operation:'agreement',proposal:tribute},FB.T('This pays the outside treasury once on acceptance and binds the coalition for the stated duration.'),{uses:paymentUses});
    add(AGR,FB.T('Offer approved tribute'),'offer',tribute,FB.T('Both living courts must accept the exact bounded commitment.'),{uses:paymentUses,commandLabel:FB.T('Offer tribute')});
    add(AGR,FB.T('Propose protection service'),'propose',{operation:'agreement',proposal:protection},FB.T('The outside treasury pays once for the stated troop commitment. The same fighters cannot be pledged beyond the host’s actual strength.'),{uses:agreementUses});
    add(AGR,FB.T('Offer approved protection'),'offer',protection,FB.T('Members and the outside court must consent. Ordinary campaigns, actual fighters and finite supplies govern service.'),
      {uses:agreementUses,commandLabel:FB.T('Offer protection service')});
    var target=input(WAR,'mobile-county',migration.at);
    var extraction=profile.extractionPolicy;
    model.warFacts='';
    if (extraction && !r.command && !columns && !camps) {
      var levy=Number(input(WAR,'mobile-count',50)), demanded=Number(input(WAR,'mobile-price',profile.accessPrice)), term=Number(input(WAR,'mobile-days',profile.accessDays));
      var extractionAction=function (key,label,t,detail,uses) {
        addProposal(key,FB.T('Propose {operation} to members',{operation:label}),'extraction',t,detail,uses);
        add(key,label,'extract',t,detail,{uses:uses});
      };
      if (extraction.demand) extraction.demand.kinds.forEach(function (kind) {
        extractionAction(WAR,kind==='tribute' ? FB.T('Demand tribute') : FB.T('Demand a protection payment'),
          {kind:'demand',countyId:target,agreementKind:kind,threat:'raid',price:demanded,duration:term,levy:kind==='protection' ? levy : 0},
          FB.T('The outside treasury pays once if its ruler accepts. A halted nearby host backs a declared raid threat. Refusal ends the offer without war. Member assent and the outside decision are separate.'),
          kind==='protection' ? ['mobile-county','mobile-count','mobile-price','mobile-days'] : ['mobile-county','mobile-price','mobile-days']);
      });
      if (extraction.raid) extractionAction(WAR,FB.T('Raid the selected county'),{kind:'raid',countyId:target},
        FB.T('A halted host at camp makes a local sortie. Existing defenders and forts determine fighter losses; a rout retains ordinary following losses. Only actual holder coin and market food transfer. No claim, occupation or settlement is created.'),['mobile-county']);
      if (extraction.hire) extraction.hire.templateIds.forEach(function (id) {
        extractionAction(AGR,FB.T('Offer the host for paid service'),{kind:'hire',partnerId:s.holder[place],templateId:id},
          FB.T('Members approve this host and the stated pay and term. The ordinary service contract requires the paying court’s separate consent and real funds. No land is promised.'),['mobile-county']);
      });
      if (extraction.demand) model.warFacts+=kv(FB.T('Maximum demanded payment'),FB.money(extraction.demand.maxPayment,s))+
        kv(FB.T('Maximum demand term'),FB.T('{days} days',{days:extraction.demand.maxDays}));
      if (extraction.raid) model.warFacts+=kv(FB.T('Raid interval'),FB.T('{days} days',{days:extraction.raid.cooldownDays}));
      if (r.lastRaid) model.warFacts+=extractionHtml(s,{raid:r.lastRaid});
    }
    model.agreementCards='';
    M.agreements(s,rid).forEach(function (a) {
      model.agreementCards += SH.reviewFactsCard(FB.T('Outside agreement'),termsHtml(s,a,rid)+kv(FB.T('Status'),a.status==='active' ? FB.T('Active') : a.status==='offered' ? FB.T('Awaiting outside consent') : FB.T('Ended')));
      var where=a.countyIds ? a.countyIds.map(county).join(', ') : realmName(s,a.partnerId);
      if (a.status==='offered') add(AGR,FB.T('Accept as the outside court'),'accept',{agreementId:a.id},FB.T('Only the actual outside ruler can accept. Current ownership, capacity, rulers and funds are checked again.'),{distinct:where});
      if (a.status==='offered' && (a.accessOrigin || a.extraction || a.kind==='access')) add(AGR,FB.T('Decline as the outside court'),'decline',{agreementId:a.id},
        FB.T('Only the actual outside ruler can decline this request. Refusal grants no payment or passage.'),{distinct:where});
      if(a.kind==='protection' && a.status==='active') FB.realmWars(s,a.partnerId).forEach(function (war) {
        var label=FB.T('Fulfil protection service against {realm}',{realm:realmName(s,opponent(war,a.partnerId))});
        add(WAR,label,'service',{agreementId:a.id,warId:war.id},FB.T('The existing host joins an ordinary defensive campaign. No troops are created or drawn from the protected county.'),
          {commandLabel:label,distinct:realmName(s,a.partnerId)});
      });
    });
    var enemy=FB.warTargetDefender(s,rid,target), warTerms={causes:[{type:'aggression',enemy:enemy,target:target}]};
    add(WAR,FB.T('Propose a campaign to members'),'propose',{operation:'war',proposal:warTerms},FB.T('The ordinary war review checks a live opponent, truce and a connected objective beside the current court.'),{uses:['mobile-county']});
    add(WAR,FB.T('Launch the approved campaign'),'war',warTerms,FB.T('The field host fights an ordinary campaign while civilian households remain at camp. Victories do not automatically settle them.'),
      {uses:['mobile-county'],commandLabel:campaignLabel(s,enemy)});
    var wars=FB.realmWars(s,rid);
    model.wars=wars;
    wars.forEach(function (war) {
      var name=realmName(s,opponent(war,rid));
      add(WAR,FB.T('Propose white peace with {realm}',{realm:name}),'propose',{operation:'treaty',proposal:{warId:war.id}},FB.T('Members review an end to the campaign without a land award.'));
      add(WAR,FB.T('Conclude approved white peace with {realm}',{realm:name}),'peace',{warId:war.id},FB.T('The ordinary war owner records the outcome; surviving people and finite supplies remain in the coalition.'),
        {commandLabel:FB.T('Conclude white peace with {realm}',{realm:name})});
    });
    var settleAt=input(SET,'mobile-county',migration.at), settlers=Number(input(SET,'mobile-count',50));
    var land={countyId:settleAt};
    add(SET,FB.T('Propose a consented land request'),'propose',{operation:'land',proposal:land},FB.T('Members approve asking the current patron for the camp county. This request grants no sovereignty.'),{uses:['mobile-county']});
    add(SET,FB.T('Request approved land terms'),'land',land,FB.T('The ordinary service owner offers land and payment terms. Both courts must consent before settlement.'),
      {uses:['mobile-county'],commandLabel:FB.T('Request land terms')});
    (s.authority.contracts || []).filter(function (c) {return c.status==='offered' && [c.patronRealmId,c.federateRealmId].indexOf(rid)>=0;}).forEach(function (c) {
      var terms=M.contractTerms(s,c.id), patron=realmName(s,c.patronRealmId);
      add(AGR,FB.T('Propose offered land and service terms'),'propose',{operation:'contract',proposal:terms},FB.T('Members review the exact current shared contract. A change to promised land, pay, duration or rulers requires new assent.'),{distinct:patron});
      add(AGR,FB.T('Accept approved land and service terms'),'contract',terms,FB.T('The ordinary contract owner records this court\'s consent and any due payment. Settlement still requires a separate decision about actual people.'),
        {commandLabel:FB.T('Accept service terms'),distinct:patron});
      if (profile.extractionPolicy && profile.extractionPolicy.hire && profile.extractionPolicy.hire.templateIds.indexOf(c.templateId)>=0) {
        add(AGR,FB.T('Accept service as the paying court'),'hire_answer',Object.assign({},terms,{accept:true}),
          FB.T('The actual paying ruler approves this exact host, pay and term. Initial pay transfers once from its treasury; seasonal wages retain the ordinary contract owner.'),{distinct:patron});
        add(AGR,FB.T('Refuse service as the paying court'),'hire_answer',Object.assign({},terms,{accept:false}),
          FB.T('End this offered service contract without payment, war or land transfer.'),{distinct:patron});
      }
    });
    var partial = {countyId:settleAt,count:settlers,final:false}, final = {countyId:settleAt,count:M.total(s,rid),final:true};
    add(SET,FB.T('Propose partial settlement'),'propose',{operation:'settle',proposal:partial},FB.T('Members approve the exact civilian transfer. Owned land or an ordinary award is required.'),{uses:['mobile-county','mobile-count']});
    add(SET,FB.T('Settle the approved civilians'),'settle',partial,FB.T('The county gains exactly the people who leave the following. The mobile government and court continue.'),
      {uses:['mobile-county','mobile-count'],commandLabel:FB.T('Review partial civilian settlement')});
    add(SET,FB.T('Propose final settlement'),'propose',{operation:'settle',proposal:final},FB.T('All remaining civilians and fighters enter the county. The coalition changes to its declared territorial form after member assent.'),{uses:['mobile-county']});
    add(SET,FB.T('Complete approved settlement'),'settle',final,FB.T('Settlement preserves local inhabitants, food, treasury and the living leader. Current military service must finish first.'),
      {uses:['mobile-county'],commandLabel:FB.T('Review final settlement')});
    uniqueLabels(model);
    model.urgent=urgentLine(s,rid,model);
    return model;
  }
  /* No two listed buttons in one sheet share a name: a repeated label first
     takes its own place, partner or person, then its number. */
  function uniqueLabels(model) {
    var bySheet={};
    model.actions.forEach(function (e) {if (!e.omitted) (bySheet[e.sheet]=bySheet[e.sheet] || []).push(e);});
    Object.keys(bySheet).forEach(function (key) {
      var list=bySheet[key];
      function tally() {var n={};list.forEach(function (e) {n[e.label]=(n[e.label] || 0)+1;});return n;}
      var count=tally();
      list.forEach(function (e) {if (count[e.label]>1 && e.distinct) e.label=FB.T('{label}: {detail}',{label:e.label,detail:e.distinct});});
      count=tally();
      var seen={}, ordinal={};
      list.forEach(function (e) {
        if (count[e.label]>1) {seen[e.label]=(seen[e.label] || 0)+1;e.label=FB.T('{label} ({number})',{label:e.label,number:seen[e.label]});}
        var action=(e.holy ? 'holy-' : '')+e.action;
        ordinal[action]=(ordinal[action] || 0)+1;
        e.id='mobile-action-'+String(action).replace(/[^A-Za-z0-9_-]/g,'-')+'-'+ordinal[action];
      });
    });
  }
  function foodText(s,days,name) {
    return FB.renderMessage(FB.msg('fx.ui.mobile_food_runs_short',{forms:{select:'plural',param:'days',cases:{
      one:'{name} has food for {days} day.',other:'{name} has food for {days} days.'}}},{name:name,days:days}),
      {state:s,viewer:s.player.charId});
  }
  /* The single most urgent problem, in a fixed order: an ended commission, an
     allowed guard release (which ends a guard's suspension), a suspended
     command, the food stock that runs out first, a pending member decision,
     the seasonal round, receipts and a holy war call. */
  function urgentLine(s,rid,model) {
    var command=model.command, first=model.outlook && model.outlook.first;
    if (command && model.external && !command.superior) return FB.T('The commission from {authority} has ended.',{authority:command.authority.name});
    if (model.guardAllowed) return FB.T('The protective guard can be released.');
    if (command && !command.effective) return FB.T('Command is suspended. Public operations need a current mandate.');
    if (first && first.days<URGENT_FOOD_DAYS) {
      var name=first.columnId ? model.columnLabels[first.columnId] : first.campId ? model.campLabels[first.campId] :
        first.hostId ? FB.T('The field host') : FB.T('The camp');
      return foodText(s,first.days,name);
    }
    if (model.r.decision) return FB.T('A member decision is waiting for assent.');
    if (model.seasonal && model.seasonal.due) return FB.T('Choose this season’s ground.');
    if (model.r.cohesion && model.r.cohesion.receipts.length) return FB.T('Receipts awaiting review: {count}',{count:model.r.cohesion.receipts.length});
    if (model.holyJoin) return FB.T('The host may join the holy war.');
    return null;
  }
  function entries(model,key) {return model.actions.filter(function (e) {return e.sheet===key && !e.omitted;});}
  function cardHtml(s,rid,e) {
    var q=e.review.review, note, details;
    if (e.holy) {
      note=q.allowed ? FB.T('No immediate payment. Review before committing.') :
        FB.T('A current war mandate, compatible faith and available host are required. Existing vows cannot be enrolled again.');
      details='<p>'+esc(FB.T('The vow requests honor for four seasons of service. Only the existing field host serves; the civilian camp stays in place. No fighters, food, land or personal vow are granted. Withdrawal retains losses and recorded service; an unfinished vow is broken.'))+'</p>';
    } else if (e.funding) {
      note=q.allowed ? FB.T('Contribution: {money:cost}. Review the paying account before confirming.',{cost:q.cost}) : reason(q.reason);
      details='<p>'+esc(FB.T('The selected account pays once into this command’s separate public treasury. No private rank, rights, credit or supplies are created.'))+'</p>'+termsHtml(s,q.terms);
    } else if (e.guard) {
      note=q.allowed ? FB.T('Immediate cost: {money:cost}. Review before committing.',{cost:0}) : reason('guard');
      details=termsHtml(s,q.terms,rid);
    } else {
      var accessTerms=q.terms.proposal || q.terms;
      note=q.allowed ? q.round ? FB.T('Travel: {days} days; food surcharge: {food}; daily pasture: {yield}.',
        {days:q.days,food:q.round.food,yield:q.round.pasture.food.toFixed(2)}) : q.distribution ?
        FB.T('Public coin: {money:cost}; food consumed: {food}. Review member support.',{cost:q.cost || 0,food:q.distribution.food}) :
        accessTerms.kind==='access' ? FB.T('On acceptance: {money:price}; capacity {capacity}; term {days} days. No payment now.',
          {price:accessTerms.price,capacity:accessTerms.capacity,days:accessTerms.duration}) :
        FB.T('Immediate cost: {money:cost}. Review before committing.',{cost:q.cost || 0}) : reason(q.reason);
      if (!q.allowed && q.round) note+=' '+FB.T('Travel: {days} days; food surcharge: {food}.',{days:q.round.days,food:q.round.food});
      details='<p>'+esc(e.details)+'</p>'+termsHtml(s,q.terms,rid)+routeHtml(s,q)+roundHtml(s,q)+extractionHtml(s,q);
    }
    return SH.reviewActionCardHtml({id:e.id,label:e.label,disabled:!q.allowed,warn:!q.allowed,note:note,details:details,data:{mobileReview:e.index}});
  }
  function countyOptions(s,selected) {
    return Object.keys(s.owner).filter(function (pid) {return !!s.owner[pid];}).sort().map(function (pid) {
      return '<option value="'+esc(pid)+'"'+(selected===pid ? ' selected' : '')+'>'+esc(county(pid))+'</option>';
    }).join('');
  }
  /* The retained review inputs, each placed only in the sheets whose listed
     actions use it, labelled for what it means in that sheet. */
  function controlsHtml(s,rid,model,key,flow) {
    var used={}, own=flow.inputs[key] || {};
    entries(model,key).forEach(function (e) {e.uses.forEach(function (id) {used[id]=true;});});
    (model.always[key] || []).forEach(function (id) {used[id]=true;});
    function value(id,fallback) {return own[id]!==undefined ? own[id] : flow.seed[id]!==undefined ? flow.seed[id] : fallback;}
    function field(id,label,control,short) {return SH.formRow({id:id,label:label,control:control,short:short});}
    var html='', r=model.r, profile=model.profile, columns=model.columns;
    if (used['mobile-county']) html+=field('mobile-county',key===WAR ? FB.T('Campaign or demand county') : key===AGR ? FB.T('Agreement county') :
      key===SET ? FB.T('Settlement county') : FB.T('Destination county'),'<select id="mobile-county">'+countyOptions(s,value('mobile-county',model.migration.at))+'</select>');
    if (used['mobile-count']) {
      var countLabel=key===SUP ? FB.T('Food units') : key===HOST ? FB.T('Fighters to recruit') : key.indexOf('column-')===0 ? FB.T('Fighters') :
        key===AGR ? FB.T('Capacity or fighters') : key===WAR ? FB.T('Fighters for protection') : key===MEM ? FB.T('People to join') :
        key===SET ? FB.T('People to settle') : FB.T('People or food units');
      html+=field('mobile-count',countLabel,'<input id="mobile-count" type="number" min="1" max="1000000" step="1" value="'+esc(Number(value('mobile-count',50)))+'">',true);
    }
    if (used['mobile-price']) html+=field('mobile-price',FB.T('Agreement price'),'<input id="mobile-price" type="number" min="0" step="1" value="'+esc(Number(value('mobile-price',profile.accessPrice)))+'">',true);
    if (used['mobile-days']) html+=field('mobile-days',FB.T('Agreement duration in days'),'<input id="mobile-days" type="number" min="1" max="1440" step="1" value="'+esc(Number(value('mobile-days',profile.accessDays)))+'">',true);
    if (columns && key.indexOf('column-')===0) {
      var chosen=key.slice(7), others=columns.entries.filter(function (c) {return c.id!==chosen;});
      if (used['mobile-other-column'] && others.length) {
        var other=value('mobile-other-column',others[0].id);
        if (!others.some(function (c) {return c.id===other;})) other=others[0].id;
        html+=field('mobile-other-column',FB.T('Other column'),'<select id="mobile-other-column">'+others.map(function (c) {
          return '<option value="'+esc(c.id)+'"'+(c.id===other ? ' selected' : '')+'>'+esc(model.columnLabels[c.id])+'</option>';
        }).join('')+'</select>',true);
      }
      var unit=value('mobile-unit',FB.unitRoleClass('levy_infantry')), candidate=value('mobile-commander',r.leaderId);
      if (used['mobile-unit']) html+=field('mobile-unit',FB.T('Unit class'),'<select id="mobile-unit">'+Object.keys(FBDATA.unitClasses).filter(function (id) {
        return !FBDATA.unitClasses[id].hired;
      }).map(function (id) {return '<option value="'+esc(id)+'"'+(id===unit ? ' selected' : '')+'>'+esc(FB.dataText(s,null,'unitClass',id,FBDATA.unitClasses[id],'name',{}))+'</option>';}).join('')+'</select>',true);
      if (used['mobile-commander']) html+=field('mobile-commander',FB.T('Member commander'),'<select id="mobile-commander">'+r.openingBindings.map(function (b) {
        var person=s.chars[b.characterId];return '<option value="'+esc(person.id)+'"'+(person.id===candidate ? ' selected' : '')+'>'+esc(person.name)+'</option>';
      }).join('')+'</select>',true);
    }
    if (used['mobile-funding'] && model.fundingPolicy) html+=field('mobile-funding',FB.T('Contribution amount'),'<input id="mobile-funding" type="number" min="1" max="'+
      esc(model.fundingPolicy.maximum)+'" step="1" value="'+esc(Number(value('mobile-funding',10)))+'">',true);
    if (used['mobile-public-source']) {
      var sources=Object.keys(s.realms).filter(function (source) {
        return source !== rid && FB.homeAuthority.fundingQuote(s,{source:{kind:'public',realmId:source},
          recipientRealmId:rid,amount:1,characterId:s.player.charId}).allowed;
      }).sort().map(function (source) {
        return '<option value="'+esc(source)+'"'+(source === model.payer ? ' selected' : '')+'>'+esc(s.realms[source].name)+'</option>';
      }).join('');
      html+=field('mobile-public-source',FB.T('Public paying account'),'<select id="mobile-public-source"><option value="">'+esc(FB.T('Choose a public account'))+'</option>'+sources+'</select>',true);
    }
    if (used['mobile-favorites']) {
      var selected=model.favorites || [];
      html+=field('mobile-favorites',FB.T('Favored members (select one or more)'),'<select id="mobile-favorites" multiple size="3">'+
        M.members(s,rid).filter(function (m) {return m.allegiance;}).map(function (m) {
          return '<option value="'+esc(m.id)+'"'+(selected.indexOf(m.id)>=0 ? ' selected' : '')+'>'+esc(s.chars[m.principal.id].name)+'</option>';
        }).join('')+'</select>');
    }
    return html ? SH.reviewFactsCard(FB.T('Review inputs'),SH.formRowsHtml(html)) : '';
  }
  function commandTerm(s,model) {
    var command=model.command;
    if (model.external) return command.superior ? FB.T('Commission from {authority}. Days left: {days}.',
      {authority:command.authority.name,days:Math.max(0,command.authority.endTurn-s.turn)}) :
      FB.T('Commission from {authority} has ended.',{authority:command.authority.name});
    if (command.landed) return FB.T('Personal term. Days left: {days}.',{days:Math.max(0,command.landed.endTurn-s.turn)});
    var superior=command.superior && s.chars[command.superior.characterId];
    return superior ? FB.T('Appointed by {name}',{name:superior.name}) : FB.T('No fixed term');
  }
  function overviewHtml(s,rid,model) {
    var r=model.r, leader=model.leader, columns=model.columns, host=model.host, outlook=model.outlook;
    var role=r.command ? FB.T('Commander') : FB.T('Coalition leader');
    var fighters=columns ? columns.entries.reduce(function (n,c) {return n+(c.host ? c.host.men : 0);},0) : host ? host.men : 0;
    var summary=(leader ? SH.reviewPeopleHtml(SH.reviewPersonHtml(leader,role,'mobile-leader')) : kv(role,FB.T('No one can act as leader now')))+
      kv(FB.T('Fighters'),fighters)+
      (outlook && outlook.days!==null ? kv(FB.T('Days of food'),outlook.days) : '')+
      kv(r.command ? FB.T('Public treasury') : FB.T('Coalition treasury'),FB.money(FB.treasuryAvailable(s,rid),s))+
      (r.command ? kv(FB.T('Command'),commandTerm(s,model)) : kv(FB.T('Members'),M.members(s,rid).length))+
      (model.urgent ? '<div class="progressnote warnote" data-mobile-urgent>'+esc(model.urgent)+'</div>' : '');
    function stockFor(test) {return outlook ? outlook.stocks.filter(test)[0] : null;}
    function strength(men,stock,status) {
      var days=stock && stock.days!==null ? stock.days : null;
      if (status) return days===null ? FB.T('Fighters: {men}. Suspended.',{men:men}) : FB.T('Fighters: {men}. Days of food: {days}. Suspended.',{men:men,days:days});
      return days===null ? FB.T('Fighters: {men}.',{men:men}) : FB.T('Fighters: {men}. Days of food: {days}.',{men:men,days:days});
    }
    var forces='';
    function card(key,label,note) {
      forces+=SH.reviewActionCardHtml({id:'mobile-sheet-'+key.replace(/[^A-Za-z0-9_-]/g,'-'),label:label,note:note,data:{mobileSheet:key}});
    }
    if (columns) columns.entries.forEach(function (c) {
      card('column-'+c.id,model.columnLabels[c.id],c.host ? strength(c.host.men,stockFor(function (x) {return x.columnId===c.id;}),!c.effective) : FB.T('Retired'));
    });
    else card(HOST,host ? FB.T('Field host, {place}',{place:county(host.at)}) : FB.T('Field host'),
      host ? strength(host.men,stockFor(function (x) {return x.hostId===host.id;}),false) : FB.T('No deployed host; the court survives'));
    if (model.camps) model.camps.forEach(function (c) {
      var stock=stockFor(function (x) {return x.campId===c.id;}), people=c.civilians+c.reserve;
      var note=stock && stock.days!==null ? FB.T('People: {people}. Days of food: {days}.',{people:people,days:stock.days}) : FB.T('People: {people}.',{people:people});
      if (!c.access) note=stock && stock.days!==null ? FB.T('People: {people}. Days of food: {days}. No hosting access.',{people:people,days:stock.days}) :
        FB.T('People: {people}. No hosting access.',{people:people});
      card('camp-'+c.id,model.campLabels[c.id],note);
    });
    var subjects=SUBJECTS.filter(function (key) {return subjectShown(model,key);}).map(function (key) {
      var available=entries(model,key).filter(function (e) {return e.review.review.allowed;}).length;
      return SH.reviewActionCardHtml({id:'mobile-sheet-'+key,label:subjectTitle(key),
        note:FB.T('Actions available: {count}',{count:available}),data:{mobileSheet:key}});
    }).join('');
    return SH.reviewFactsCard(s.realms[rid].name,summary,' data-mobile-summary')+
      '<div class="mobile-overview-forces">'+SH.reviewActionsHtml(forces)+'</div>'+
      '<div class="mobile-overview-subjects">'+SH.reviewActionsHtml(subjects)+'</div>';
  }
  function subjectShown(model,key) {
    if (key===SUP || key===MEM) return true;
    if (entries(model,key).length) return true;
    if (key===WAR) return !!(model.warFacts || model.wars.length);
    if (key===AGR) return !!model.agreementCards;
    return false;
  }
  function membersFacts(s,rid,model) {
    var r=model.r, profile=model.profile, command=model.command, facts='', details='';
    var membership = r.members.map(function (m) {
      var c = s.chars[m.principal.id];
      var values={weight:m.weight,percent:Math.round(m.pledge*100),status:m.allegiance ? FB.T('Allegiant') : FB.T('Withheld')};
      return (r.cohesion && c ? SH.reviewPersonHtml(c,FB.T('Member principal')) : '')+
        kv(c ? c.name : FB.T('Unavailable member'),r.command ? FB.T('Pledge {percent}%; {status}',values) :
        FB.T('Weight {weight}; pledge {percent}%; {status}',values))+
        (r.cohesion ? kv(FB.T('Member support'),m.support.toFixed(1)) : '');
    }).join('');
    if (!r.command) facts += kv(FB.T('Leadership and settlement threshold'),FB.T('{percent}% of living member weight',{percent:Math.round(profile.threshold*100)}));
    else {
      var superior=command.superior && s.chars[command.superior.characterId];
      if (command.landed) {
        var homeId=FB.startRealmId(s,command.landed.link.homeRealmId);
        facts+=kv(FB.T('Home office'),s.realms[homeId].name)+
          kv(FB.T('Personal command term'),FB.T('{days} days remaining',{days:Math.max(0,command.landed.endTurn-s.turn)}));
        details+='<p>'+esc(FB.T('This command belongs to the original home officeholder. It cannot pass to an heir or another member. Home decisions require local presence or an existing deputy with the exact civil power.'))+'</p>';
      }
      facts += kv(FB.T('Command mandate'),command.effective ? FB.T('Active') : FB.T('Suspended')) +
        kv(FB.T('Appointing superior'),model.external ? command.authority.name : superior ? superior.name : FB.T('No current appointing superior'));
      details+='<p>'+esc(FB.T('Public command grants no private rank, land or county income. Death, custody, recall or a changed issuer requires a fresh mandate. A retained following has no automatic replacement rule.'))+'</p>';
      if (model.external) {
        facts += kv(FB.T('External commission'),command.superior ?
          FB.T('{days} days remaining',{days:Math.max(0,command.authority.endTurn-s.turn)}) : FB.T('Expired'));
        details+='<p>'+esc(FB.T('This outside authority has no local person or treasury. Local actors cannot appoint a successor or renew its commission.'))+'</p>';
      }
    }
    if (model.migration.sponsorship) {
      facts += kv(FB.T('Expedition sponsor'),FB.T('Independent'));
      details+='<p>'+esc(FB.T('The origin is a place, not a sponsor. Local access, paid service and land require their own lawful agreements.'))+'</p>';
    }
    var guard=M.guardSnapshot && M.guardSnapshot(s,rid);
    if (guard) {
      var guardLabels={guarded:FB.T('Under protective guard'),expired:FB.T('Term expired; release unresolved'),
        interrupted:FB.T('Authority interrupted; release unresolved'),released:FB.T('Released')};
      facts+=kv(FB.T('Original personal party'),guard.characterIds.map(function (id) {return s.chars[id].name;}).join(', '))+
        kv(FB.T('Actual party positions'),guard.characterIds.map(function (id) {
          return FB.T('{name} at {place}',{name:s.chars[id].name,place:county(FB.characterLocation(s,s.chars[id]))});
        }).join('; '))+
        kv(FB.T('Guard locality'),county(guard.location.countyId))+
        kv(FB.T('Hosting ruler'),s.chars[guard.authority.characterId].name)+
        kv(FB.T('Protective guard'),guardLabels[guard.status])+
        kv(FB.T('Guard term'),FB.T('{days} days remaining',{days:Math.max(0,guard.endTurn-s.turn)}));
    }
    if (r.cohesion) {
      var policy=profile.cohesionPolicy;
      membership+=kv(FB.T('Scarcity days'),r.cohesion.scarcityDays)+
        kv(FB.T('Leader Standing'),M.cohesionSnapshot(s,rid).standing.toFixed(1))+
        kv(FB.T('Support thresholds'),FB.T('Withhold service at {withhold}; depart at {depart}; rival vote at {rival}',policy.thresholds));
      details+='<p>'+esc(FB.T('Victory, defeat, actual receipt shares, scarce rations, seasons without gain and leader Standing change member support. Departure still requires recovered fighters and lawful local settlement.'))+'</p>';
    }
    var cards=SH.reviewFactsCard(FB.T('Members and commitments'),membership);
    if (r.cohesion && r.cohesion.lastDistribution) cards+=SH.reviewFactsCard(FB.T('Last distribution'),
      extractionHtml(s,{distribution:{receipt:r.cohesion.lastDistribution.receipt,rows:r.cohesion.lastDistribution.rows,
        food:r.cohesion.lastDistribution.rows.reduce(function (n,part) {return n+part.food;},0)}}));
    if (r.decision) cards+=SH.reviewFactsCard(FB.T('Pending member decision'),termsHtml(s,r.decision.terms));
    return {facts:facts,cards:cards,details:details};
  }
  function sheetFacts(s,rid,model,key) {
    var r=model.r, migration=model.migration, camps=model.camps, columns=model.columns, host=model.host, supply=model.supply;
    var outlook=model.outlook;
    function stockFor(test) {return outlook ? outlook.stocks.filter(test)[0] : null;}
    function daysRow(label,stock) {return stock && stock.days!==null ? kv(label,stock.days) : '';}
    if (key===SUP) {
      var facts=kv(camps ? FB.T('Command contact') : FB.T('Court and civilian camp'),county(migration.at)) +
        kv(FB.T('Civilian following'),camps ? camps.reduce(function (n,c) {return n+c.civilians;},0) : r.members.reduce(function (n,m) {return n + m.civilians.reduce(function (v,c) {return v+c.count;},0);},0)) +
        kv(FB.T('Resting fighters'),camps ? camps.reduce(function (n,c) {return n+c.reserve;},0) : r.members.reduce(function (n,m) {return n + m.reserve.reduce(function (v,c) {return v+c.count;},0);},0)) +
        kv(columns ? FB.T('Camp food stock') : FB.T('Food stock'),Math.floor(camps ? camps.reduce(function (n,c) {return n+c.food;},0) : r.food)) +
        daysRow(FB.T('Days of food at camp'),camps ? null : stockFor(function (x) {return !x.hostId && !x.campId;})) +
        kv(FB.T('Local inhabitants'),s.population.counties[migration.at].count) +
        kv(FB.T('County sovereignty'),s.realms[s.owner[migration.at]].name);
      if (supply) facts += kv(FB.T('Ration target'),FB.T('{days} days',{days:supply.targetDays})) +
        kv(FB.T('Camp food target'),Math.ceil(supply.campTarget)) +
        kv(FB.T('Host carrying limit'),FB.T('{days} days',{days:supply.carryDays})) +
        kv(FB.T('Public cash reserve'),FB.money(supply.cashReserve,s));
      if (model.seasonal) facts+=kv(FB.T('Seasonal round'),model.seasonal.due ? FB.T('Review this season’s ground') : FB.T('Choice recorded this season'));
      return {facts:facts};
    }
    if (key===HOST) return {facts:kv(FB.T('Field host'),host ? FB.T('{men} fighters at {place}',{men:host.men,place:county(host.at)}) : FB.T('No deployed host; the court survives'))+
      kv(FB.T('Carried host food'),host ? Math.floor(host.mobileFood || 0) : 0)+
      daysRow(FB.T('Days of food'),host && stockFor(function (x) {return x.hostId===host.id;}))};
    if (key.indexOf('column-')===0) {
      var c=columns.entries.filter(function (v) {return 'column-'+v.id===key;})[0], commander=s.chars[c.commanderId];
      var entry=supply && supply.entries && supply.entries.filter(function (e) {return e.columnId===c.id;})[0];
      return {facts:(commander ? SH.reviewPeopleHtml(SH.reviewPersonHtml(commander,FB.T('Column commander'),'mobile-column-commander')) : '')+
        (c.host ? kv(FB.T('Field position'),county(c.host.at))+kv(FB.T('Fighters'),c.host.men)+
          kv(FB.T('Carried food'),Math.floor(c.host.mobileFood))+daysRow(FB.T('Days of food'),stockFor(function (x) {return x.columnId===c.id;}))+
          kv(FB.T('Column command'),c.effective ? FB.T('Active') : FB.T('Suspended')) : kv(FB.T('Column command'),FB.T('Retired')))+
        (entry ? kv(FB.T('Column food target'),Math.ceil(entry.target))+kv(FB.T('Column daily rations'),entry.daily.toFixed(2)) : ''),commander:commander};
    }
    if (key.indexOf('camp-')===0) {
      var camp=camps.filter(function (v) {return 'camp-'+v.id===key;})[0];
      var info=FB.world.sitesByProv[camp.countyId],site=info && info.list.filter(function (v) {return v.site===camp.siteId;})[0];
      return {facts:kv(FB.T('Camp location'),county(camp.countyId)+(site ? ', '+site.name : ''))+
        kv(FB.T('Civilians and resting fighters'),camp.civilians+camp.reserve)+kv(FB.T('Local food stock'),Math.floor(camp.food))+
        kv(FB.T('Daily rations'),camp.daily.toFixed(2))+daysRow(FB.T('Days of food'),stockFor(function (x) {return x.campId===camp.id;}))+
        kv(FB.T('Hosting access'),camp.access ? FB.T('Active') : FB.T('Unavailable'))};
    }
    if (key===WAR) {
      var wars=model.wars.length ? kv(FB.T('At war with'),model.wars.map(function (w) {return realmName(s,opponent(w,rid));}).join(', ')) : '';
      if (s.greatHolyWar && r.command && FB.mobileGreatHolyWarReview) {
        var holyTarget=FBDATA.kingdoms[s.greatHolyWar.targetKingdom];
        wars+=kv(FB.T('Religious campaign'),FB.holyWarName(s,s.greatHolyWar.callingReligion))+
          kv(FB.T('Target'),holyTarget ? holyTarget.name : s.greatHolyWar.targetKingdom);
      }
      return {facts:wars+model.warFacts};
    }
    if (key===AGR) return {cards:model.agreementCards};
    if (key===MEM) return membersFacts(s,rid,model);
    if (key===FUN) return {facts:kv(r.command ? FB.T('Public treasury') : FB.T('Coalition treasury'),FB.money(FB.treasuryAvailable(s,rid),s))+
      (model.fundingPolicy ? kv(FB.T('Largest contribution'),FB.money(model.fundingPolicy.maximum,s)) : '')};
    if (key===SET) return {facts:kv(FB.T('People in the following'),M.total(s,rid))};
    return {facts:''};
  }
  function sheetTitle(model,key) {
    if (key===HOST) return FB.T('Field host');
    if (key.indexOf('column-')===0) return model.columnLabels[key.slice(7)];
    if (key.indexOf('camp-')===0) return model.campLabels[key.slice(5)];
    return subjectTitle(key);
  }
  function validSheet(model,key) {
    if (!key) return '';
    if (SUBJECTS.indexOf(key)>=0) return key;
    if (key===HOST) return model.columns ? '' : key;
    if (key.indexOf('column-')===0) return model.columns && model.columnLabels[key.slice(7)] ? key : '';
    if (key.indexOf('camp-')===0) return model.camps && model.campLabels[key.slice(5)] ? key : '';
    return '';
  }
  /* Opens the overview, or with view.sheet one column, host, camp or subject
     sheet. A sheet opened from the overview returns to a rebuilt overview with
     its scroll, Details and focus; reviews return to a rebuilt sheet. */
  UI.showMobileConfederation = function (rid,view) {
    var s = FB.state, r = M.row(s,rid), migration = M.migration(s,rid), profile = M.profile(s,rid);
    if (!r || !migration || !profile || M.localRealms(s).indexOf(rid) < 0) { unavailable(view); return; }
    view = view || {};
    var flow = view.flow || {inputs:{},seed:{}};
    INPUTS.concat(['mobile-favorites']).forEach(function (id) {if (view[id] !== undefined) flow.seed[id]=view[id];});
    var reviewedAt=migration.at, probe={columns:M.columnSnapshot && M.columnSnapshot(s,rid),camps:M.campSnapshot(s,rid),
      columnLabels:columnLabels(s,rid),campLabels:campLabels(s,rid)};
    var key=validSheet(probe,view.sheet || '');
    var model=build(s,rid,flow,key), leader=model.leader, body, title, details='', commander=null;
    var listed=key ? entries(model,key) : [];
    var open=listed.filter(function (e) {return e.review.review.allowed;}), blocked=listed.filter(function (e) {return !e.review.review.allowed;});
    var blockedOpen=!!view.blocked || blocked.some(function (e) {return e.id===view.focus;});
    if (!key) {
      title=r.command ? FB.T('Mobile command') : FB.T('Mobile coalition');
      body=overviewHtml(s,rid,model);
    } else {
      var part=sheetFacts(s,rid,model,key);
      title=sheetTitle(model,key);details=part.details || '';commander=part.commander || null;
      body=(part.facts ? SH.reviewFactsCard('',part.facts) : '')+(part.cards || '')+controlsHtml(s,rid,model,key,flow)+
        (open.length ? SH.reviewActionsHtml(open.map(function (e) {return cardHtml(s,rid,e);}).join('')) :
          listed.length ? '<p class="mobile-none-available">'+esc(FB.T('No action is available now.'))+'</p>' : '')+
        (blocked.length ? '<section class="mobile-blocked"><button type="button" class="large-list-section-toggle" id="mobile-blocked-toggle" '+
          'aria-expanded="'+blockedOpen+'" aria-controls="mobile-blocked"><span class="large-list-section-title">'+
          esc(FB.T('Not available now: {count}',{count:blocked.length}))+'</span><span class="large-list-section-caret" aria-hidden="true">'+
          (blockedOpen ? '▾' : '▸')+'</span></button><div class="large-list-section-body'+(blockedOpen ? '' : ' hidden')+'" id="mobile-blocked">'+
          SH.reviewActionsHtml(blocked.map(function (e) {return cardHtml(s,rid,e);}).join(''))+'</div></section>' : '');
    }
    var parent=view.parent;
    UI.openModal(title,'<div id="mobile-list" data-modal-scroll'+(key ? ' data-mobile-view="'+esc(key)+'"' : ' data-mobile-overview')+'>'+body+'</div>',
      {modalClass:'fullsheet-modal',historyView:true,replaceView:!!view.replace,titleDetailsHtml:details || undefined,
        historyBackRender:parent ? function () {var v=copyView(parent);v.replace=true;v.flow=flow;UI.showMobileConfederation(rid,v);} : undefined});
    function position() {
      var list = SH.$('mobile-list'), bodyNode=SH.$('gm-body'), toggle=SH.$('mobile-blocked-toggle');
      var v = {sheet:key,scroll:list ? list.scrollTop : 0,bodyScroll:bodyNode.scrollTop,details:[],
        focus:document.activeElement && document.activeElement.id,blocked:!!toggle && toggle.getAttribute('aria-expanded')==='true'};
      if (list) list.querySelectorAll('.settcard-info[aria-expanded="true"]').forEach(function (d) {v.details.push(d.getAttribute('aria-controls'));});
      if (key) {
        var stored=flow.inputs[key] || (flow.inputs[key]={});
        INPUTS.forEach(function (id) {if (SH.$(id)) stored[id]=SH.$(id).value;});
        if (SH.$('mobile-favorites')) stored['mobile-favorites']=Array.prototype.filter.call(SH.$('mobile-favorites').options,function (o) {return o.selected;}).map(function (o) {return o.value;});
      }
      return v;
    }
    function rerender(v) {v.replace=true;v.flow=flow;UI.showMobileConfederation(rid,v);}
    var list = SH.$('mobile-list');
    FB.paintFaces(SH.$('gm-body'),s);
    var toggle=SH.$('mobile-blocked-toggle');
    if (toggle) toggle.onclick=function () {
      var opened=toggle.getAttribute('aria-expanded')!=='true';
      toggle.setAttribute('aria-expanded',String(opened));
      toggle.querySelector('.large-list-section-caret').textContent=opened ? '▾' : '▸';
      SH.$('mobile-blocked').classList.toggle('hidden',!opened);
    };
    (view.details || []).forEach(function (id) {var node=list.querySelector('[aria-controls="'+id+'"]');if(node) node.click();});
    list.scrollTop = view.scroll || 0; SH.$('gm-body').scrollTop=view.bodyScroll || 0;
    var focus=view.focus && SH.$(view.focus);
    if (focus && focus.disabled) focus=focus.closest('.review-action-card[tabindex]');
    if (focus) focus.focus({preventScroll:true});
    INPUTS.concat(['mobile-favorites']).forEach(function (id) {
      if (SH.$(id)) SH.$(id).onchange=function () {rerender(position());};
    });
    if(SH.$('mobile-leader')) SH.$('mobile-leader').onclick=function () {UI.showCharModal(leader.id);};
    if(SH.$('mobile-column-commander') && commander) SH.$('mobile-column-commander').onclick=function () {UI.showCharModal(commander.id);};
    list.querySelectorAll('[data-mobile-sheet]').forEach(function (button) {
      button.onclick=function () {
        if (!currentFollowing(s,rid,r,migration,reviewedAt)) { unavailable(); return; }
        button.focus({preventScroll:true});
        var pos=position();pos.focus=button.id;
        UI.showMobileConfederation(rid,{sheet:button.getAttribute('data-mobile-sheet'),flow:flow,parent:pos});
      };
    });
    list.querySelectorAll('[data-mobile-review]').forEach(function (button) {
      button.onclick=function () {
        var entry=model.actions[Number(button.getAttribute('data-mobile-review'))], pos=position(), q=entry.review.review;
        function back() {var v=copyView(pos);rerender(v);}
        if (!currentFollowing(s,rid,r,migration,reviewedAt)) { unavailable(); return; }
        button.focus({preventScroll:true}); pos.focus=button.id;
        UI.openModal(entry.label,SH.reviewFactsCard(FB.T('Exact terms'),(entry.holy ?
          '<p>'+esc(FB.T('This binds the current commander and existing field host to the current religious campaign, requesting honor for four seasons of service. The civilian camp remains separate. No troops, supplies, land or personal vow are created. Withdrawal preserves casualties and earlier service.'))+'</p>' :
          '<p>'+esc(entry.details || '')+'</p>'+termsHtml(s,q.terms,rid)+routeHtml(s,q)+roundHtml(s,q)+extractionHtml(s,q))+
          kv(FB.T('Following'),s.realms[rid].name)+kv(FB.T('Immediate cost'),FB.money(q.cost || 0,s)))+SH.reviewActionsHtml(SH.reviewActionCardHtml({
            id:'mobile-confirm',label:FB.T('Confirm decision'),note:FB.T('Current people, principals, position, ownership, stock and funds are checked again.'),
            details:'<p>'+esc(FB.T('A stale review spends nothing and transfers no people.'))+'</p>'})),
          {modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back});
        FB.paintFaces(SH.$('gm-body'),s);
        SH.$('mobile-confirm').onclick=function () {
          var success=currentFollowing(s,rid,r,migration,reviewedAt) && (entry.holy ? FB.commitMobileGreatHolyWar(s,q) :
            entry.funding ? FB.homeAuthority.fund(s,q) : M.commit(s,entry.review));
          UI.openModal(success ? FB.T('Decision recorded') : FB.T('Terms changed'),
            SH.reviewFactsCard('', '<p>'+esc(success ? FB.T('The decision is recorded.') : FB.T('Review the current terms again.'))+'</p>')+
            '<button type="button" class="actionbtn" id="mobile-continue">'+esc(FB.T('Continue'))+'</button>',{replaceView:true});
          SH.$('mobile-continue').onclick=function () {SH.modalHistoryBack(back);};
          if(SH.markActionsDirty) SH.markActionsDirty();
        };
      };
    });
  };
  /* Pure read for tests and audits: every candidate action of this following
     with its sheet, label, engine verdict and whether it was left out as
     inapplicable to this kind of following. Builds every sheet; spends nothing. */
  UI.mobileCommandModel = function (rid) {
    var s=FB.state;
    if (!M.row(s,rid) || !M.migration(s,rid) || !M.profile(s,rid)) return null;
    var model=build(s,rid,{inputs:{},seed:{}},null);
    var sheets=SUBJECTS.filter(function (key) {return subjectShown(model,key);});
    if (model.columns) model.columns.entries.forEach(function (c) {sheets.push('column-'+c.id);});
    else sheets.push(HOST);
    if (model.camps) model.camps.forEach(function (c) {sheets.push('camp-'+c.id);});
    return {sheets:sheets,urgent:model.urgent,actions:model.actions.map(function (e) {
      return {sheet:e.sheet,label:e.label,action:e.action,id:e.id || null,allowed:!!e.review.review.allowed,
        reason:e.review.review.reason || null,omitted:e.omitted,fn:e.fn,terms:JSON.parse(JSON.stringify(e.terms))};
    })};
  };
  function copyView(v) {return JSON.parse(JSON.stringify(v));}
})();
