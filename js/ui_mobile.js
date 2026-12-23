/* Mobile command opens on a short overview: who leads, the four facts, the most
   urgent problem, one card per column, host or camp and one row per subject.
   Each card and row opens its own sheet of facts and reviewed actions. An
   action that needs a choice asks for it in its own review, with its limits,
   and updates its terms there as they change. The engine still owns every
   review, permission and commit; the sheets only group them. Shared
   fact/action cards and modal history throughout. */
(function () {
  'use strict';
  var UI = FB.ui, SH = UI._shared, M = FB.mobile;
  /* Values a caller may pass when opening the command, by field. Each seeds
     every action that uses that field until the player changes it there. */
  var SEEDS = ['mobile-county','mobile-count','mobile-price','mobile-days','mobile-other-column','mobile-unit',
    'mobile-commander','mobile-funding','mobile-public-source','mobile-favorites','mobile-relief'];
  /* A destination list starts with this many nearest counties; a search
     lists at most this many matches. */
  var NEAREST = 12, SEARCHED = 30;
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
      guard:FB.T('Release requires the original available hosting ruler, unchanged lawful local authority and presence with the original party.'),
      captain_request:FB.T('A captain’s relief request must be answered first.'),
      relief_request:FB.T('No relief request is open for this answer.'),
      no_superior:FB.T('Only a living superior who issued the commission can recall a captain.'),
      deployed:FB.T('The captain’s host must be halted at camp outside any war, with none of the captain’s fighters in other hosts.')
    };
    return messages[id] || FB.T('Review the current terms again.');
  }
  /* A captain's loyalty: the band names, its causes and the rules behind them. */
  function bandName(band) {
    return band==='lowest' ? FB.T('Breaking point') : band==='strained' ? FB.T('Strained') : FB.T('Steady');
  }
  function loyaltyNumber(v) {return String(Math.round(v*10)/10);}
  function loyaltyCause(id) {
    var names={shared_receipt:FB.T('Shared receipt'),victory:FB.T('Victory'),defeat:FB.T('Defeat'),hunger:FB.T('Hunger'),
      idleness:FB.T('Long idleness'),refused_request:FB.T('Refused relief request')};
    return Object.prototype.hasOwnProperty.call(names,id) ? names[id] : FB.T('Other cause');
  }
  function loyaltyRequestText(s,read) {
    if (read.request.refused) return FB.T('Refused; the captain leaves once the departure review allows it.');
    if (read.departureDue) return FB.T('Unanswered; the captain leaves once the departure review allows it.');
    return FB.T('Open; days left to answer: {days}',{days:Math.max(0,read.request.dueTurn-s.turn)});
  }
  function loyaltyDetails(s,read) {
    var p=read.policy;
    var rules=FB.T('Shared receipts and victories raise a captain’s loyalty; defeats, hunger, long idleness and a refused relief request lower it. Below {strained} the host fights at {percent}% less strength. Below {lowest} the captain asks at the next season to be relieved; if refused, or unanswered after {days} days, the captain leaves with the column through the ordinary departure review.',
      {strained:p.bands.strained,lowest:p.bands.lowest,percent:Math.round(p.readiness*100),days:p.waitDays});
    if (read.source==='member') rules+=' '+FB.T('This following tracks member support, so the captain’s member support is the loyalty.');
    var rows=read.reasons.slice().reverse().map(function (x) {
      return kv(loyaltyCause(x.cause),FB.T('{amount}, {days} days ago',{amount:(x.amount>0 ? '+' : '')+loyaltyNumber(x.amount),days:s.turn-x.turn}));
    }).join('');
    var pressures=(read.pressures.hungry ? kv(FB.T('Hunger'),FB.T('Carried food is below {days} days of rations',{days:p.hunger.days})) : '')+
      (read.source==='column' ? kv(FB.T('Seasons without gain'),FB.T('{count} of {limit}',{count:read.pressures.idleSeasons,limit:read.pressures.idleLimit})) : '');
    return '<p>'+esc(rules)+'</p>'+(rows || pressures ? SH.reviewFactsCard(FB.T('Recent causes'),rows+pressures) : '');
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
  function unitName(s,id) {return FBDATA.unitClasses[id] ? FB.dataText(s,null,'unitClass',id,FBDATA.unitClasses[id],'name',{}) : String(id);}
  /* countLabel names the count as the reviewing action's own field does. */
  function termsHtml(s,t,rid,countLabel) {
    var text = '';
    if (t.proposal) return termsHtml(s,t.proposal,rid,countLabel);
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
    if (t.intoCamp) text+=kv(FB.T('Relief'),FB.T('Return the column to camp'));
    if (t.unitId && FBDATA.unitClasses[t.unitId]) text+=kv(FB.T('Unit class'),unitName(s,t.unitId));
    if (t.causes) text+=kv(FB.T('Campaign objective'),t.causes.map(function (c) {return county(c.target);}).join(', '));
    if (t.fundingKind) text += kv(FB.T('Paying account'),t.fundingKind === 'private' ? FB.T('Your private purse') :
      FB.T('Public treasury of {realm}',{realm:s.realms[t.payerRealmId].name})) +
      kv(FB.T('Recipient'),s.realms[t.recipientRealmId].name) + kv(FB.T('Contribution'),FB.money(t.amount,s));
    if (t.count !== undefined) text += kv(countLabel || FB.T('People or food units'),t.count);
    if (t.countyId) text += kv(FB.T('County'),county(t.countyId));
    if (t.countyIds) text += kv(FB.T('Access corridor'),t.countyIds.map(county).join(', '));
    if (t.partnerId) text += kv(FB.T('Outside court'),s.realms[t.partnerId].name);
    if (t.accessOrigin) text += kv(FB.T('Original outside ruler'),s.chars[t.accessOrigin.chain[0].personId].name);
    if (t.capacity !== undefined) text += kv(FB.T('Seasonal capacity'),t.capacity);
    if (t.duration) text += kv(FB.T('Duration'),FB.T('{days} days',{days:t.duration}));
    if (t.price !== undefined) text += kv(FB.T('Payment on acceptance'),FB.money(t.price,s));
    if (t.levy) text += kv(FB.T('Fighters promised'),t.levy);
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
  function num(v) {return typeof v==='number' ? v : String(v===undefined || v===null ? '' : v).trim()==='' ? NaN : Number(v);}
  function fold(text) {
    var v=String(text || '');
    return (v.normalize ? v.normalize('NFD') : v).replace(new RegExp('[\\u0300-\\u036f]','g'),'').toLowerCase();
  }
  function plural(key,param,one,other,params) {
    return FB.renderMessage(FB.msg(key,{forms:{select:'plural',param:param,cases:{one:one,other:other}}},params),
      {state:FB.state,viewer:FB.state.player.charId});
  }
  /* Field declarations. A form lists the fields its action uses, in the order
     their defaults depend on each other. A number names the engine limit
     (bound) that applies to it; a fallback may be a function of the values
     chosen before it. A county field offers held counties near its origin
     that pass its accept test; an order never starts on its origin. */
  function countField(label,bound,fallback) {return {id:'mobile-count',number:true,label:label,bound:bound,fallback:fallback};}
  function priceField(fallback) {
    return {id:'mobile-price',number:true,money:true,label:FB.T('Payment on acceptance'),bound:'price',fallback:fallback};
  }
  function daysField(fallback) {return {id:'mobile-days',number:true,label:FB.T('Term in days'),bound:'duration',fallback:fallback};}
  function countyField(s,label,o) {
    var f={id:'mobile-county',county:true,label:label,origin:o.origin,army:o.army || null,order:!!o.order,accept:o.accept || null};
    f.usable=function (pid) {
      var place=FB.world.byId[pid];
      return !!place && !place.wasteland && !!s.owner[pid] && (!f.accept || f.accept(pid)) && !(f.order && pid===f.origin);
    };
    f.fallback=function () {
      if (!f.order && o.prefer && f.usable(o.prefer)) return o.prefer;
      var near=nearest(s,f,1)[0];
      return near ? near.countyId : '';
    };
    return f;
  }
  function nearest(s,f,limit) {
    if (!f.near || f.nearLimit<limit) {
      f.near=M.nearbyCounties(s,f.origin,{limit:limit,army:f.army,includeOrigin:!f.order,accept:f.accept});
      f.nearLimit=limit;
    }
    return f.near.slice(0,limit);
  }
  function fallbackOf(f,values) {return typeof f.fallback==='function' ? f.fallback(values) : f.fallback;}
  function optionsOf(f) {return f.cached || (f.cached=f.options ? f.options() : f.candidates ? f.candidates() : []);}
  function choiceValues(f) {return f.person ? optionsOf(f) : optionsOf(f).map(function (o) {return o.value;});}
  function fieldOf(entry,id) {return entry.form.fields.filter(function (f) {return f.id===id;})[0] || null;}
  /* The current limits of every bounded field, read once per set of terms. */
  function boundsOf(entry,values) {
    var terms=entry.termsOf(values), memo=JSON.stringify([terms,entry.form.bounds ? values : null]);
    if (entry.boundsMemo && entry.boundsMemo.key===memo) return entry.boundsMemo.value;
    var value=(entry.form.bounds ? entry.form.bounds(values) : entry.limits(terms)) || {};
    entry.boundsMemo={key:memo,value:value};
    return value;
  }
  function boundOf(entry,f,values) {return f.bound ? boundsOf(entry,values)[f.bound] || null : null;}
  function open(b) {return !b || b.max===null || b.max>=b.min;}
  /* A field's first value: its fallback, moved inside its current limits or
     onto an offered choice. */
  function fieldDefault(entry,f,values) {
    var v=fallbackOf(f,values);
    if (f.number) {
      var b=boundOf(entry,f,values);
      if (b && open(b)) {
        if (!Number.isFinite(v) || v<b.min) v=b.min;
        if (b.max!==null && v>b.max) v=b.max;
      }
      return v;
    }
    if ((f.choice && !f.lazy) || f.person) {
      var list=choiceValues(f);
      return list.indexOf(v)>=0 || !list.length ? v : list[0];
    }
    return v;
  }
  /* Whether another value of this field could be chosen at all. */
  function choosable(entry,id,values) {
    var f=fieldOf(entry,id);
    if (!f) return false;
    if (f.county) return true;
    if (f.number) return open(boundOf(entry,f,values));
    if (f.multi) return optionsOf(f).length>0;
    return choiceValues(f).length>(f.person ? 0 : 1);
  }
  /* Problems with the entered values, by field: a number that is not whole or
     lies outside its limits, a missing choice, or the review's refusal when
     the form names the field that causes it. fixable says whether another
     value of that field could change the answer. */
  function fieldErrors(entry,values,q) {
    var out={}, all=boundsOf(entry,values);
    entry.form.fields.forEach(function (f) {
      var v=values[f.id], b=f.bound ? all[f.bound] || null : null;
      if (f.number) {
        var n=num(v);
        if (!Number.isSafeInteger(n) || n<0) out[f.id]={text:FB.T('Enter a whole number.'),fixable:true};
        else if (!open(b)) out[f.id]={text:FB.T('None can be chosen now.'),fixable:false};
        else if (b && n<b.min) out[f.id]={text:f.money ? FB.T('The least you can choose is {money:min}.',{min:b.min}) :
          FB.T('The least you can choose is {min}.',{min:b.min}),fixable:true};
        else if (b && b.max!==null && n>b.max) out[f.id]={text:f.money ? FB.T('The most you can choose now is {money:max}.',{max:b.max}) :
          FB.T('The most you can choose now is {max}.',{max:b.max}),fixable:true};
      } else if (f.multi && !(v || []).length) out[f.id]={text:FB.T('Choose at least one member.'),fixable:optionsOf(f).length>0};
      else if (f.county && !v) out[f.id]={text:FB.T('Choose a county.'),fixable:true};
      else if ((f.choice || f.person) && !v) out[f.id]={text:FB.T('Make a choice first.'),fixable:choosable(entry,f.id,values)};
    });
    var blame=q && !q.allowed && q.reason && Object.prototype.hasOwnProperty.call(entry.form.blame,q.reason) ?
      entry.form.blame[q.reason] : null;
    if (typeof blame==='function') blame=blame(values);
    if (blame && !out[blame]) out[blame]={text:entry.form.texts[q.reason] || reason(q.reason),fixable:choosable(entry,blame,values)};
    return out;
  }
  function hasErrors(errors) {return Object.keys(errors || {}).length>0;}
  function fixable(errors) {return Object.keys(errors || {}).some(function (id) {return errors[id].fixable;});}
  /* Limits as the field's hint: "1 to 240" or "0 or more", in money for a payment. */
  function hintText(entry,f,values) {
    var b=boundOf(entry,f,values);
    if (!b || !open(b)) return '';
    if (b.max===null) return f.money ? FB.T('{money:min} or more',{min:b.min}) : FB.T('{min} or more',{min:b.min});
    return f.money ? FB.T('{money:min} to {money:max}',{min:b.min,max:b.max}) : FB.T('{min} to {max}',{min:b.min,max:b.max});
  }
  /* The counties a county field lists: the nearest, or the held matches of a
     search by name. The chosen county stays listed. */
  function countyChoices(s,f,value,query) {
    var known={}, list;
    nearest(s,f,NEAREST).forEach(function (c) {known[c.countyId]=c.days;});
    if (query) {
      var wanted=fold(query);
      list=Object.keys(FB.world.byId).filter(function (pid) {return f.usable(pid) && fold(county(pid)).indexOf(wanted)>=0;})
        .sort(function (a,b) {var x=fold(county(a)), y=fold(county(b));return x<y ? -1 : x>y ? 1 : a<b ? -1 : 1;}).slice(0,SEARCHED)
        .map(function (pid) {return {countyId:pid,days:known[pid]===undefined ? null : known[pid]};});
    } else list=nearest(s,f,NEAREST).slice();
    if (value && FB.world.byId[value] && !list.some(function (c) {return c.countyId===value;}) && (!query || !list.length))
      list.unshift({countyId:value,days:known[value]===undefined ? null : known[value]});
    return list;
  }
  function countyOptionsHtml(s,f,list,value) {
    return list.map(function (c) {
      var days=c.days===null || c.days===undefined ? null : Math.ceil(c.days), place=county(c.countyId);
      var text=c.countyId===f.origin ? FB.T('{place} (here)',{place:place}) : days===null ? place :
        plural('fx.ui.mobile_destination_days','days','{place}: {days} day','{place}: {days} days',{place:place,days:days});
      return '<option value="'+esc(c.countyId)+'"'+(c.countyId===value ? ' selected' : '')+'>'+esc(text)+'</option>';
    }).join('');
  }
  /* Builds every candidate action with its current engine review, grouped by
     the sheet that hosts it. scope limits the column, camp and host sheets to
     the one being shown ('' is the overview); null builds all of them. An
     action that needs a choice carries its own form. Its values come from its
     own review during this visit, then unchanged from a value given when the
     command opened, then from the form's defaults, which start from a pending
     member decision on the same terms. Pure: reviews spend nothing. */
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
      actions:[],facts:{},cards:{},details:{},urgent:null,loyalty:{}};
    if (columns && M.captainLoyalty) columns.entries.forEach(function (c) {model.loyalty[c.id]=M.captainLoyalty(s,rid,c.id);});
    var trained=null;
    function trainable() {return trained || (trained=M.trainableUnits(s,rid));}
    /* The terms of the pending member decision on this operation (any, when
       null) that pass the test; the matching proposal and action start from
       them. */
    function pending(operation,test) {
      var d=r.decision;
      return d && d.terms && (operation===null || d.operation===operation) && (!test || test(d.terms)) ? d.terms : null;
    }
    function wanted(key) {return scope===null || scope===key;}
    function push(key,entry) {
      entry.sheet=key;entry.index=model.actions.length;
      entry.omitted=STRUCTURAL.indexOf(entry.review.review.reason)>=0;
      model.actions.push(entry);
    }
    function evaluate(entry,values) {
      var terms=entry.termsOf(values), review=entry.run(terms,values);
      return {terms:terms,review:review,errors:fieldErrors(entry,values,review.review)};
    }
    /* Runs the entry's review on its current values and lists it. A refused
       entry can still open when one of its own fields could change. */
    function register(key,entry,fixed) {
      if (!entry.form) {entry.terms=fixed || {};entry.review=entry.run(entry.terms,{});entry.errors={};}
      else {
        var edited=flow.inputs[entry.form.key];
        var valuesOf=function (own) {
          var values={};
          entry.form.fields.forEach(function (f) {
            var v=own[f.id]!==undefined ? own[f.id] : flow.seed[f.id]!==undefined ? flow.seed[f.id] : fieldDefault(entry,f,values);
            values[f.id]=f.normalize ? f.normalize(v) : v;
          });
          return values;
        };
        var values=valuesOf(edited || {});
        // The open review runs the same evaluation again on every change.
        entry.evaluate=function (current) {return evaluate(entry,current);};
        var result=evaluate(entry,values);
        entry.values=values;entry.terms=result.terms;entry.review=result.review;entry.errors=result.errors;
      }
      /* A review the player already changed stays open so its terms can be
         changed back, but only while its starting terms would be allowed or
         correctable: once the action itself is unavailable, it closes. */
      var reopen=function () {
        var start=evaluate(entry,valuesOf({}));
        return !!start.review.review.allowed || fixable(start.errors);
      };
      entry.openable=!!entry.review.review.allowed || !!entry.form && (fixable(entry.errors) || !!edited && reopen());
      push(key,entry);
    }
    /* blame names the field that causes a refusal reason (or a function of the
       values that does); texts words a reason for that field. */
    function form(key,name,fields,make,blame,texts) {
      return {key:key+'|'+name,name:name,fields:fields,make:make,blame:blame || {},texts:texts || {}};
    }
    function add(key,label,action,terms,details,opts) {
      opts=opts || {};
      var columnReview=!!opts.column, campReview=!!opts.camp;
      var transition=action==='appoint' || action==='recall';
      var permission=action==='load' || action==='unload' || action==='distribute' ? 'trade' : action==='decline' ? 'accept' : action;
      if (columnReview) permission=action==='assign' || action==='stop' ? 'march' :
        action==='merge' ? 'demuster' : action==='split' ? 'recruit' : permission;
      if (action==='round') permission='move';
      // Answering a captain's relief request is not a declared command operation.
      if (r.command && !transition && !opts.relief && command.operations.indexOf(permission)<0) return;
      var commanded=r.command && !campReview && opts.commandLabel;
      if (commanded) details=FB.T('The commander acts within the declared mandate. Ordinary local rights, outside consent, existing service, conserved people, supplies and public funds are checked again.');
      var entry={label:label,action:action,details:details,distinct:opts.distinct,form:opts.form || null,confirm:opts.confirm || null,
        travel:!!opts.travel,army:opts.army || null,missing:!!opts.missing,fn:transition ? 'command' : campReview ? 'camp' : columnReview ? 'columns' : 'review'};
      entry.run=function (t) {
        if (transition) {
          var request={realmId:rid,commandId:r.command && r.command.id,action:action,actor:actor};
          if (t && t.candidateId) request.candidateId=t.candidateId;
          return M.reviewCommand(s,request);
        }
        return (campReview ? M.reviewCamp : columnReview ? M.reviewColumns : M.review)(s,{realmId:rid,action:action,terms:t || {},actor:actor});
      };
      entry.limits=function (t) {return (campReview ? M.campTermLimits : columnReview ? M.columnTermLimits : M.termLimits)(s,rid,action,t);};
      entry.termsOf=function (values) {var t=entry.form.make(values);return opts.wrap ? opts.wrap(t) : t;};
      entry.commit=function (reviewed) {return M.commit(s,reviewed);};
      if (commanded && typeof opts.commandLabel!=='function') entry.label=opts.commandLabel;
      register(key,entry,terms);
      if (commanded && typeof opts.commandLabel==='function') entry.label=opts.commandLabel(entry.terms);
    }
    function addProposal(key,label,operation,terms,details,opts) {
      opts=opts || {};
      add(key,label,'propose',opts.form ? null : {operation:operation,proposal:terms},details,
        {form:opts.form,confirm:opts.confirm,wrap:function (t) {return {operation:operation,proposal:t};}});
    }
    /* An already reviewed entry outside the shared review sources. */
    function special(key,entry,commit) {
      entry.run=function () {return entry.review;};
      entry.commit=commit;
      entry.terms=entry.terms || {};
      entry.errors={};
      entry.openable=!!entry.review.review.allowed;
      push(key,entry);
    }
    function foreign(pid) {return !!s.owner[pid] && s.owner[pid]!==rid;}
    /* A county held by this realm, preferring the camp county. */
    function heldBy(realmId) {
      if (!realmId) return null;
      if (s.owner[migration.at]===realmId) return migration.at;
      var near=M.nearbyCounties(s,migration.at,{limit:1,accept:function (pid) {return s.owner[pid]===realmId;}})[0];
      return near ? near.countyId : null;
    }
    function trainUnit() {
      var levy=FB.unitRoleClass('levy_infantry');
      return {id:'mobile-unit',choice:true,label:FB.T('Unit class'),fallback:levy,name:function (v) {return unitName(s,v);},
        options:function () {return trainable().trainable.map(function (id) {return {value:id,label:unitName(s,id)};});}};
    }
    function objective(pid) {return {type:'aggression',enemy:pid ? FB.warTargetDefender(s,rid,pid) : '',target:pid || ''};}
    var guard=M.guardSnapshot && M.guardSnapshot(s,rid);
    if (guard) {
      var guardReview=M.reviewGuard(s,{realmId:rid,action:'release',actor:actor});
      special(MEM,{label:FB.T('Review protective release'),action:'guard-release',review:guardReview,guard:true,fn:'guard-release',terms:{},
        confirm:function () {return FB.T('Release the protective guard');}},function (reviewed) {return M.commit(s,reviewed);});
      model.guardAllowed=guardReview.review.allowed;
    }
    var seasonal=M.roundSnapshot(s,rid);
    model.seasonal=seasonal;
    if (seasonal) {
      profile.seasonalRound.grounds.forEach(function (g) {
        var name=groundName(s,rid,g), pasture=M.roundPasture(s,rid,g.countyId), access=M.roundAccessTerms(s,rid,g.id);
        add(SUP,FB.T('Review ground: {name}',{name:name}),'round',{groundId:g.id},
          FB.T('Stay here or move along a declared neighboring route. Current access, food and the ordinary route must permit departure. Cancellation spends nothing.'),
          {confirm:function () {return FB.T('Choose {name} for this season',{name:name});}});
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
        special(WAR,{label:label,action:q.action,holy:true,review:{review:q},fn:'holy',terms:{}},
          function (reviewed) {return FB.commitMobileGreatHolyWar(s,reviewed.review);});
      });
      model.holyJoin=holyJoin.allowed;
    }
    if (camps) camps.forEach(function (c) {
      var key='camp-'+c.id;
      if (!wanted(key)) return;
      var name=model.campLabels[c.id];
      function trade(direction,label) {
        return form(key,'camp-'+direction,[countField(label,'count',50)],
          function (v) {return {campId:c.id,count:num(v['mobile-count']),direction:direction};},{food:'mobile-count',funds:'mobile-count'});
      }
      add(key,FB.T('Buy selected camp supplies'),'trade',null,FB.T('Buy only at this camp’s actual local market. The public treasury pays the current owner; other camps and field hosts receive no stock.'),
        {camp:true,form:trade('buy',FB.T('Food to buy')),confirm:function (v,t) {return FB.T('Buy {count} food at {camp}',{count:t.count,camp:name});}});
      add(key,FB.T('Sell selected camp supplies'),'trade',null,FB.T('Sell only this camp’s actual stock to its local market. Proceeds enter the one public treasury.'),
        {camp:true,form:trade('sell',FB.T('Food to sell')),confirm:function (v,t) {return FB.T('Sell {count} food at {camp}',{count:t.count,camp:name});}});
      add(key,FB.T('Work at selected camp'),'work',{campId:c.id},FB.T('An adult physically present in this county earns 0.2 from the public treasury and consumes one local food unit. Exact-site work requires a separate presence contract.'),{camp:true});
      add(key,FB.T('Settle selected camp civilians'),'settle',null,FB.T('Settle only these actual civilians in their current owned county. Their proportional local food enters its market. Other camps and military hosts remain where they are. Exact-site settlement is unavailable.'),
        {camp:true,form:form(key,'camp-settle',[countField(FB.T('Civilians to settle'),'count',50)],
          function (v) {return {campId:c.id,count:num(v['mobile-count'])};},{population:'mobile-count'}),
        confirm:function (v,t) {
          return plural('fx.ui.mobile_confirm_camp_settle','count','Settle {count} civilian from {camp}','Settle {count} civilians from {camp}',{count:t.count,camp:name});
        }});
    });
    if (columns) columns.entries.forEach(function (c) {
      var key='column-'+c.id;
      if (!wanted(key)) return;
      var chosen=c.id, name=model.columnLabels[c.id], others=columns.entries.filter(function (o) {return o.id!==chosen;});
      var origin=c.host ? c.host.at : migration.at;
      function other(v) {return others.filter(function (o) {return o.id===v['mobile-other-column'];})[0] || null;}
      /* The other column: a retired slot to divide into, or a standing host
         to reunite. A value that names no other column falls back to the
         first one, as before. */
      function otherField(test) {
        return {id:'mobile-other-column',choice:true,label:FB.T('Other column'),fallback:others.length ? others[0].id : chosen,
          name:function (v) {return model.columnLabels[v] || v;},
          options:function () {return others.filter(test).map(function (o) {return {value:o.id,label:model.columnLabels[o.id]};});},
          normalize:function (v) {return others.some(function (o) {return o.id===v;}) ? v : others.length ? others[0].id : chosen;}};
      }
      function order(formName) {
        return form(key,formName,[countyField(s,FB.T('Destination'),{origin:origin,army:c.host,order:true})],
          function (v) {return {columnId:chosen,countyId:v['mobile-county']};},{access:'mobile-county'});
      }
      /* A captain's pending relief request: grant it through the ordinary
         reassignment, reunion or camp review, ask the commissioning superior
         to recall the captain through the same review, or refuse it. */
      var loyal=model.loyalty[chosen];
      if (loyal && loyal.request) {
        var captain=s.chars[loyal.commanderId].name;
        var reliefChoices=M.captainReliefOptions(s,rid,chosen).map(function (t) {
          return t.candidateId ? {value:'assign:'+t.candidateId,label:FB.T('Give the column to {name}',{name:s.chars[t.candidateId].name}),terms:t} :
            t.otherColumnId ? {value:'merge:'+t.otherColumnId,label:FB.T('Reunite into {other}',{other:model.columnLabels[t.otherColumnId]}),terms:t} :
            {value:'intoCamp',label:FB.T('Return the column to camp'),terms:t};
        });
        var reliefChoice=function (v) {return reliefChoices.filter(function (o) {return o.value===v;})[0] || reliefChoices[0];};
        // The first choice the review allows now, else the first listed.
        var reliefDefault=(reliefChoices.filter(function (o) {
          return M.reviewColumns(s,{realmId:rid,action:'relieve',terms:o.terms,actor:actor}).review.allowed;
        })[0] || reliefChoices[0]).value;
        var reliefForm=function (formName) {
          return form(key,formName,[{id:'mobile-relief',choice:true,label:FB.T('Relief'),fallback:reliefDefault,
            name:function (v) {return reliefChoice(v).label;},
            options:function () {return reliefChoices.map(function (o) {return {value:o.value,label:o.label};});},
            normalize:function (v) {return reliefChoice(v).value;}}],
            function (v) {return reliefChoice(v['mobile-relief']).terms;},
            {commitment:'mobile-relief',principal:'mobile-relief',capacity:'mobile-relief'},
            {commitment:FB.T('This choice needs halted hosts together, or at camp, outside war and service. Choose another.')});
        };
        add(key,FB.T('Grant {name}’s relief',{name:captain}),'relieve',null,
          FB.T('Relieve this captain through the ordinary review: give the column to an eligible member, reunite it into another halted host, or return it to camp. The captain stays in the following without a command. Granting costs the captain’s goodwill.'),
          {column:true,relief:true,form:reliefForm('column-relief'),
            confirm:function () {return FB.T('Relieve {name} of {column}',{name:captain,column:name});}});
        var superior=command && command.superior && command.superior.characterId && s.chars[command.superior.characterId];
        if (superior) add(key,FB.T('Ask {superior} to recall {name}',{superior:superior.name,name:captain}),'request_recall',null,
          FB.T('The superior who issued the commission recalls this captain through the same review. The cost falls on Standing with the superior instead of the captain’s goodwill.'),
          {column:true,relief:true,form:reliefForm('column-recall'),
            confirm:function () {return FB.T('Ask {superior} to recall {name}',{superior:superior.name,name:captain});}});
        if (!loyal.request.refused) add(key,FB.T('Refuse {name}’s request',{name:captain}),'refuse_relief',{columnId:chosen},
          FB.T('The captain keeps the column and loyalty falls further. A refused captain still at breaking point leaves with the column through the ordinary departure review.'),
          {column:true,relief:true,confirm:function () {return FB.T('Refuse {name}’s request',{name:captain});}});
      }
      add(key,FB.T('Order selected column'),'march',null,FB.T('Only this field host follows the ordinary route. Other columns and the civilian camp keep their actual positions.'),
        {column:true,form:order('column-order'),travel:true,confirm:function (v,t) {return FB.T('Send {name} to {place}',{name:name,place:county(t.countyId)});}});
      add(key,FB.T('Move camp with selected column'),'move',null,FB.T('The overall commander selects one escort already at camp. The camp follows actual arrivals; every peaceful route county needs access.'),
        {column:true,form:order('column-escort'),travel:true,confirm:function (v,t) {return FB.T('Move the camp with {name} to {place}',{name:name,place:county(t.countyId)});}});
      add(key,FB.T('Halt selected column'),'stop',{columnId:chosen},FB.T('Halt this host and leave the camp at its last committed location.'),
        {column:true,confirm:function () {return FB.T('Halt {column}',{column:name});}});
      add(key,FB.T('Assign selected commander'),'assign',null,FB.T('The overall commander assigns an existing eligible member to this column. Its current order stops. This grants no authority over other columns.'),
        {column:true,form:form(key,'column-assign',[{id:'mobile-commander',person:true,label:FB.T('Member commander'),fallback:r.leaderId,
          candidates:function () {return M.columnCommanderCandidates(s,rid,chosen);}}],
          function (v) {return {columnId:chosen,candidateId:v['mobile-commander']};},{principal:'mobile-commander'}),
        confirm:function (v,t) {
          return FB.T('Make {name} commander of {column}',{name:s.chars[t.candidateId] ? s.chars[t.candidateId].name : t.candidateId,column:name});
        }});
      add(key,FB.T('Divide into retired column'),'split',null,FB.T('Move this many existing fighters of the selected class, their demographic roster and proportional carried food into the other retired slot. Both hosts must retain the normal minimum.'),
        {column:true,form:form(key,'column-divide',[otherField(function (o) {return !o.host;}),
          {id:'mobile-unit',choice:true,label:FB.T('Unit class'),fallback:FB.unitRoleClass('levy_infantry'),name:function (v) {return unitName(s,v);},options:function () {
            var units=c.host && c.host.units || {};
            return Object.keys(units).filter(function (id) {return units[id]>0 && FBDATA.unitClasses[id];}).map(function (id) {
              return {value:id,label:FB.T('{unit}: {count}',{unit:unitName(s,id),count:units[id]})};
            });
          }},countField(FB.T('Fighters to move'),'count',50)],
          function (v) {return {columnId:chosen,otherColumnId:v['mobile-other-column'],unitId:v['mobile-unit'],count:num(v['mobile-count'])};},
          {commitment:function (v) {
            var o=other(v);
            return !o || o.host ? 'mobile-other-column' : !(c.host && c.host.units && c.host.units[v['mobile-unit']]>0) ? 'mobile-unit' : null;
          }},{commitment:FB.T('Choose a retired column and a class this host has.')}),
        confirm:function (v,t) {
          return plural('fx.ui.mobile_confirm_divide','count','Move {count} fighter into {other}','Move {count} fighters into {other}',
            {count:t.count,other:model.columnLabels[t.otherColumnId] || t.otherColumnId});
        }});
      add(key,FB.T('Reunite into selected column'),'merge',null,FB.T('Both hosts must be halted at the same place with the same war commitment. Their exact units, people and food join the selected column; the other slot retires.'),
        {column:true,form:form(key,'column-reunite',[otherField(function (o) {return !!o.host;})],
          function (v) {return {columnId:chosen,otherColumnId:v['mobile-other-column']};},
          {commitment:function (v) {var o=other(v);return !o || !o.host || !c.host || o.host.at!==c.host.at ? 'mobile-other-column' : null;}},
          {commitment:FB.T('Both hosts must be halted at the same place with the same war commitment.')}),
        confirm:function (v,t) {return FB.T('Reunite {other} into {column}',{other:model.columnLabels[t.otherColumnId] || t.otherColumnId,column:name});}});
      add(key,FB.T('Demuster selected column'),'demuster',{columnId:chosen},FB.T('After actual camp reunion and completion of military service, surviving fighters enter their member resting pools and carried food returns to camp.'),{column:true});
      add(key,FB.T('Recruit for selected column'),'recruit',null,FB.T('Train the selected class from currently pledged people at camp, paying the public treasury cost. Normal equipment and technology gates apply. A remote host cannot receive replacements.'),
        {column:true,missing:true,form:form(key,'column-train',[trainUnit(),countField(FB.T('Fighters to train'),'count',50)],
          function (v) {return {columnId:chosen,unitId:v['mobile-unit'],count:num(v['mobile-count'])};},
          {technology:'mobile-unit',following:'mobile-count',funds:'mobile-count'}),
        confirm:function (v,t) {
          return plural('fx.ui.mobile_confirm_train','count','Train {count} fighter as {unit} for {column}','Train {count} fighters as {unit} for {column}',
            {count:t.count,unit:unitName(s,t.unitId),column:name});
        }});
      if (supply) {
        ['trade','load','unload'].forEach(function (action) {
          var review=M.columnSupplyReview(s,rid,chosen,action,actor);
          var labels={trade:FB.T('Buy selected column supplies'),load:FB.T('Load selected column from camp'),unload:FB.T('Return selected column food to camp')};
          add(key,labels[action],action,review.request.terms,
            FB.T('A halted column buys only at its actual local market within its carrying target and the public cash reserve. Camp transfers require actual reunion and preserve one day of camp rations when loading.'),{column:true});
        });
      }
      add(key,FB.T('Review selected column campaign'),'war',null,FB.T('The overall commander reviews an ordinary connected war objective from this host. Other hosts keep their existing campaigns. A separate field order is required to march.'),
        {column:true,form:form(key,'column-target',[countyField(s,FB.T('Campaign objective'),{origin:origin,prefer:migration.at,accept:foreign})],
          function (v) {return {columnId:chosen,causes:[objective(v['mobile-county'])]};},{award:'mobile-county'},
          {award:FB.T('This county is not a lawful connected objective now.')}),
        commandLabel:function (t) {return campaignLabel(s,t.causes[0].enemy);},
        confirm:function (v,t) {return FB.T('Begin the campaign against {realm}',{realm:realmName(s,t.causes[0].enemy)});}});
    });
    var fundingPolicy = FB.homeAuthority.fundingPolicy(s,rid);
    model.fundingPolicy=fundingPolicy;
    if (fundingPolicy) {
      /* A contribution asks for its amount, and a public grant also for the
         paying account. The limit is the policy maximum or what the paying
         account holds now, whichever is lower. */
      var funding=function (label,formName,fields,sourceOf,available,confirm) {
        var amount={id:'mobile-funding',number:true,money:true,label:FB.T('Contribution amount'),bound:'funding',fallback:10};
        var entry={label:label,action:sourceOf({}).kind,funding:true,fn:'fund',
          details:FB.T('The selected account pays once into this command’s separate public treasury. No private rank, rights, credit or supplies are created.'),
          form:form(FUN,formName,fields.concat([amount]),function () {return {};},{funding:fields.length ? fields[0].id : null}),
          confirm:confirm};
        entry.form.bounds=function (v) {
          return {funding:{min:1,max:Math.max(0,Math.floor(Math.min(fundingPolicy.maximum,available(v))))}};
        };
        entry.run=function (t,v) {
          return {review:FB.homeAuthority.fundingQuote(s,{source:sourceOf(v),recipientRealmId:rid,amount:num(v['mobile-funding']),characterId:s.player.charId})};
        };
        entry.commit=function (reviewed) {return FB.homeAuthority.fund(s,reviewed.review);};
        entry.limits=function () {return {};};
        entry.termsOf=function () {return {};};
        register(FUN,entry);
      };
      if (fundingPolicy.privateContributions) funding(FB.T('Contribute private funds'),'fund-private',[],
        function () {return {kind:'private',characterId:s.player.charId};},function () {return Math.max(0,s.player.gold);},
        function (v) {return FB.T('Contribute {money:amount} from your purse',{amount:num(v['mobile-funding'])});});
      if (fundingPolicy.publicGrants) funding(FB.T('Grant public funds'),'fund-public',[{id:'mobile-public-source',choice:true,lazy:true,
        label:FB.T('Public paying account'),fallback:'player',name:function (v) {return realmName(s,v);},options:function () {
          return Object.keys(s.realms).filter(function (source) {
            return source !== rid && FB.homeAuthority.fundingQuote(s,{source:{kind:'public',realmId:source},
              recipientRealmId:rid,amount:1,characterId:s.player.charId}).allowed;
          }).sort().map(function (source) {return {value:source,label:s.realms[source].name};});
        }}],function (v) {return {kind:'public',realmId:v['mobile-public-source']};},function (v) {
          var account=v['mobile-public-source'] && FB.treasuryPublicAccountSnapshot(s,v['mobile-public-source']);
          return account ? Math.max(0,account.available) : 0;
        },function (v) {
          return FB.T('Grant {money:amount} from {account}',{amount:num(v['mobile-funding']),account:realmName(s,v['mobile-public-source'])});
        });
    }
    if (r.cohesion) {
      // Favored members start as the profile's number of most supportive members.
      var favorites=(profile.cohesionPolicy && profile.cohesionPolicy.distribution.favorites) || 1;
      var favored=M.members(s,rid).filter(function (m) {return m.allegiance;}).sort(function (a,b) {
        return (b.support || 0)-(a.support || 0) || (a.id<b.id ? -1 : a.id>b.id ? 1 : 0);
      }).slice(0,favorites).map(function (m) {return m.id;});
      r.cohesion.receipts.forEach(function (receipt,index) {
        var number=index+1, detail=FB.T('Review already received resources. This decision is free to cancel. Sharing spends public coin and consumes camp food once; keeping changes support without moving resources. Unreviewed receipts remain spendable. Review one of the 32 pending receipts before collecting another payment or raid.');
        add(MEM,FB.T('Keep receipt {number} in the treasury',{number:number}),'distribute',{receiptId:receipt.id,mode:'keep',memberIds:[]},detail);
        add(MEM,FB.T('Share receipt {number} by weight',{number:number}),'distribute',{receiptId:receipt.id,mode:'weight',memberIds:[]},detail);
        add(MEM,FB.T('Give receipt {number} to favored members',{number:number}),'distribute',null,detail,{
          form:form(MEM,'receipt-favor',[{id:'mobile-favorites',multi:true,label:FB.T('Favored members'),fallback:favored,options:function () {
            return M.members(s,rid).filter(function (m) {return m.allegiance;}).map(function (m) {return {value:m.id,label:s.chars[m.principal.id].name};});
          }}],function (v) {return {receiptId:receipt.id,mode:'favor',memberIds:(v['mobile-favorites'] || []).slice()};},{policy:'mobile-favorites'}),
          confirm:function () {return FB.T('Give receipt {number} to the chosen members',{number:number});}});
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
    function food(direction,label) {
      return form(SUP,'food-'+direction,[countField(label,'count',50)],
        function (v) {return {countyId:migration.at,count:num(v['mobile-count']),direction:direction};},{food:'mobile-count',funds:'mobile-count'});
    }
    add(SUP,FB.T('Buy food'),'trade',null,FB.T('The coalition pays the county treasury and removes real food stock from the local market.'),
      {form:food('buy',FB.T('Food to buy')),confirm:function (v,t) {return FB.T('Buy {count} food',{count:t.count});}});
    if (supply) {
      add(SUP,FB.T('Replenish supplies'),'trade',supply.purchase,
        FB.T('Buy only the current ration shortfall available locally and affordable above the public cash reserve. A remote host keeps its own food.'));
      if (profile.supplyPolicy.replacement) add(SUP,FB.T('Replace pledged fighters'),'recruit',supply.replacement ||
        (columns ? {columnId:columns.entries[0].id,count:0,provisioning:true} : {provisioning:true}),
        FB.T('Replace the configured shortfall from eligible pledged people, within the training budget and public cash reserve. Current rations, ordinary unit qualifications and actual camp presence remain required.'),{column:!!columns});
    }
    add(SUP,FB.T('Sell food'),'trade',null,FB.T('The county treasury pays for food delivered from the coalition’s actual stock.'),
      {form:food('sell',FB.T('Food to sell')),confirm:function (v,t) {return FB.T('Sell {count} food',{count:t.count});}});
    add(SUP,FB.T('Work with the following'),'work',{},FB.T('A local adult can take one paid service per day. The coalition pays from its treasury and consumes one food unit.'));
    add(MEM,FB.T('Join with a civilian following'),'join',null,FB.T('People leave the local population through a conserved transfer. The local court must have allowed voluntary recruitment in its access agreement. Joining grants a member voice, not county ownership.'),
      {form:form(MEM,'join-count',[countField(FB.T('People who join'),'count',50)],
        function (v) {return {countyId:migration.at,count:num(v['mobile-count'])};},{population:'mobile-count'}),
      confirm:function (v,t) {return plural('fx.ui.mobile_confirm_join','count','Join with {count} person','Join with {count} people',{count:t.count});}});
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
      var hostOrigin=host ? host.at : migration.at;
      var hostOrder=function (formName) {
        return form(HOST,formName,[countyField(s,FB.T('Destination'),{origin:hostOrigin,army:host,order:true})],
          function (v) {return {countyId:v['mobile-county']};},{access:'mobile-county'});
      };
      add(HOST,FB.T('Recruit fighters'),'recruit',null,FB.T('The fighters leave civilian or resting pools. Deployment creates no extra people; ordinary equipment gates and upkeep still apply.'),
        {missing:true,form:form(HOST,'host-train',[trainUnit(),countField(FB.T('Fighters to train'),'count',50)],
          function (v) {return {count:num(v['mobile-count']),unitId:v['mobile-unit']};},{technology:'mobile-unit',following:'mobile-count',funds:'mobile-count'}),
        confirm:function (v,t) {
          return plural('fx.ui.mobile_confirm_recruit','count','Recruit {count} fighter as {unit}','Recruit {count} fighters as {unit}',{count:t.count,unit:unitName(s,t.unitId)});
        }});
      add(HOST,FB.T('Return the host to its following'),'demuster',{},FB.T('Reunite the host with its camp before demustering. Surviving fighters become resting fighters. Lost fighters never return.'));
      add(HOST,FB.T('Move court and following'),'move',null,FB.T('The ordinary host carries the court. Every peaceful route county needs an access agreement; pasture use grants no land.'),
        {form:hostOrder('host-move'),travel:true,army:host,confirm:function (v,t) {return FB.T('Move the court and following to {place}',{place:county(t.countyId)});}});
      add(HOST,FB.T('Order the field host'),'march',null,FB.T('The civilian court stays at camp. The host carries its remaining supply and must return to the camp for food.'),
        {form:hostOrder('host-order'),travel:true,army:host,confirm:function (v,t) {return FB.T('Send the field host to {place}',{place:county(t.countyId)});}});
    }
    /* Agreement terms: a county held by the outside court, and the capacity
       or promised fighters, payment and term that the kind uses. The
       proposal and the offer each keep their own values, and both start from
       a pending member decision on the same kind. */
    function agreementForm(formName,kind) {
      var d=pending('agreement',function (t) {return t.kind===kind;});
      var prefer=d ? (kind==='access' ? d.countyIds && d.countyIds[0] : heldBy(d.partnerId)) || migration.at : migration.at;
      var fields=[countyField(s,kind==='access' ? FB.T('Hosting county') : FB.T('County of the outside court'),{origin:migration.at,prefer:prefer,accept:foreign})];
      if (kind==='access') fields.push(countField(FB.T('People hosted'),'capacity',d ? d.capacity : 50));
      if (kind==='protection') fields.push(countField(FB.T('Fighters promised'),'pledged',d ? d.levy : 50));
      fields.push(priceField(d ? d.price : profile.accessPrice),daysField(d ? d.duration : profile.accessDays));
      return form(AGR,formName,fields,function (v) {
        var place=v['mobile-county'], price=num(v['mobile-price']), days=num(v['mobile-days']);
        if (kind==='access') return {kind:kind,partnerId:s.owner[place],countyIds:[place],capacity:num(v['mobile-count']),allowRecruit:true,price:price,duration:days};
        return {kind:kind,partnerId:s.owner[place],levy:kind==='protection' ? num(v['mobile-count']) : 0,price:price,duration:days};
      },{capacity:'mobile-county',partner:'mobile-county',following:kind==='protection' ? 'mobile-count' : null},
      {capacity:FB.T('This county’s holder cannot host that many people now.')});
    }
    function parties(v,t) {return {realm:realmName(s,t.partnerId),place:county(v['mobile-county'])};}
    addProposal(AGR,FB.T('Propose seasonal access to members'),'agreement',null,FB.T('Members review capacity, payment, recruitment rights and duration. The outside owner must then accept the exact offer.'),
      {form:agreementForm('propose-access','access'),confirm:function (v,t) {return FB.T('Propose access in {place} to members',parties(v,t));}});
    add(AGR,FB.T('Offer approved seasonal access'),'offer',null,FB.T('This creates a bounded offer. Access starts only after the outside court accepts and the treasury pays.'),
      {form:agreementForm('offer-access','access'),commandLabel:FB.T('Offer seasonal access'),
      confirm:function (v,t) {return FB.T('Offer access in {place} to {realm}',parties(v,t));}});
    add(AGR,FB.T('Propose tribute to members'),'propose',null,FB.T('This pays the outside treasury once on acceptance and binds the coalition for the stated duration.'),
      {form:agreementForm('propose-tribute','tribute'),wrap:function (t) {return {operation:'agreement',proposal:t};},
      confirm:function (v,t) {return FB.T('Propose tribute to {realm} to members',parties(v,t));}});
    add(AGR,FB.T('Offer approved tribute'),'offer',null,FB.T('Both living courts must accept the exact bounded commitment.'),
      {form:agreementForm('offer-tribute','tribute'),commandLabel:FB.T('Offer tribute'),
      confirm:function (v,t) {return FB.T('Offer tribute to {realm}',parties(v,t));}});
    add(AGR,FB.T('Propose protection service'),'propose',null,FB.T('The outside treasury pays once for the stated troop commitment. The same fighters cannot be pledged beyond the host’s actual strength.'),
      {form:agreementForm('propose-protection','protection'),wrap:function (t) {return {operation:'agreement',proposal:t};},
      confirm:function (v,t) {return FB.T('Propose protection for {realm} to members',parties(v,t));}});
    add(AGR,FB.T('Offer approved protection'),'offer',null,FB.T('Members and the outside court must consent. Ordinary campaigns, actual fighters and finite supplies govern service.'),
      {form:agreementForm('offer-protection','protection'),commandLabel:FB.T('Offer protection service'),
      confirm:function (v,t) {return FB.T('Offer protection to {realm}',parties(v,t));}});
    var extraction=profile.extractionPolicy;
    model.warFacts='';
    if (extraction && !r.command && !columns && !camps) {
      /* Each extraction asks for the county it concerns and, for a demand,
         its payment, term and any promised fighters. */
      var extractionForm=function (formName,key,kind,agreementKind) {
        var d=pending('extraction',function (t) {return t.kind===kind && (kind==='hire' ? t.templateId : t.agreementKind)===agreementKind;});
        var prefer=d ? (kind==='hire' ? heldBy(d.partnerId) : d.countyId) || migration.at : migration.at;
        var fields=[countyField(s,kind==='hire' ? FB.T('County of the paying court') : FB.T('County to demand from'),
          {origin:migration.at,prefer:prefer,accept:kind==='hire' ? function (pid) {return !!s.holder[pid] && s.holder[pid]!==rid;} : foreign})];
        if (kind==='raid') fields[0].label=FB.T('County to raid');
        if (agreementKind==='protection') fields.push(countField(FB.T('Fighters promised'),'pledged',d ? d.levy : 50));
        if (kind==='demand') fields.push(priceField(d ? d.price : profile.accessPrice),daysField(d ? d.duration : profile.accessDays));
        return function (proposal) {
          return form(key,(proposal ? 'propose-' : '')+formName,fields,function (v) {
            var place=v['mobile-county'];
            if (kind==='hire') return {kind:kind,partnerId:s.holder[place],templateId:agreementKind};
            if (kind==='raid') return {kind:kind,countyId:place};
            return {kind:kind,countyId:place,agreementKind:agreementKind,threat:'raid',price:num(v['mobile-price']),duration:num(v['mobile-days']),
              levy:agreementKind==='protection' ? num(v['mobile-count']) : 0};
          },proposal ? {} : {access:'mobile-county',partner:'mobile-county'},
          {access:FB.T('The host must be halted near this county.'),partner:FB.T('This court cannot hire the host now.')});
        };
      };
      var extractionAction=function (key,label,proposal,forms,detail,confirm) {
        addProposal(key,proposal,'extraction',null,detail,
          {form:forms(true),confirm:function (v,t) {return FB.T('Propose to members: {action}',{action:confirm(v,t)});}});
        add(key,label,'extract',null,detail,{form:forms(false),confirm:confirm});
      };
      if (extraction.demand) extraction.demand.kinds.forEach(function (kind) {
        extractionAction(WAR,kind==='tribute' ? FB.T('Demand tribute') : FB.T('Demand a protection payment'),
          kind==='tribute' ? FB.T('Propose to demand tribute') : FB.T('Propose to demand a protection payment'),
          extractionForm(kind==='tribute' ? 'demand-tribute' : 'demand-protection',WAR,'demand',kind),
          FB.T('The outside treasury pays once if its ruler accepts. A halted nearby host backs a declared raid threat. Refusal ends the offer without war. Member assent and the outside decision are separate.'),
          function (v,t) {
            return kind==='tribute' ? FB.T('Demand tribute from {realm}',{realm:realmName(s,s.holder[t.countyId])}) :
              FB.T('Demand a protection payment from {realm}',{realm:realmName(s,s.holder[t.countyId])});
          });
      });
      if (extraction.raid) extractionAction(WAR,FB.T('Raid the selected county'),FB.T('Propose a raid on the selected county'),extractionForm('raid-target',WAR,'raid',null),
        FB.T('A halted host at camp makes a local sortie. Existing defenders and forts determine fighter losses; a rout retains ordinary following losses. Only actual holder coin and market food transfer. No claim, occupation or settlement is created.'),
        function (v,t) {return FB.T('Raid {place}',{place:county(t.countyId)});});
      if (extraction.hire) extraction.hire.templateIds.forEach(function (id,index) {
        extractionAction(AGR,FB.T('Offer the host for paid service'),FB.T('Propose to offer the host for paid service'),extractionForm('hire-partner'+(index ? '-'+index : ''),AGR,'hire',id),
          FB.T('Members approve this host and the stated pay and term. The ordinary service contract requires the paying court’s separate consent and real funds. No land is promised.'),
          function (v,t) {return FB.T('Offer the host to {realm}',{realm:realmName(s,t.partnerId)});});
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
    /* A campaign asks for its objective county; the proposal and the launch
       start from a pending campaign decision. */
    var campaign=function (formName) {
      var d=pending(null,function (t) {return Array.isArray(t.causes) && t.causes[0];});
      return form(WAR,formName,[countyField(s,FB.T('Campaign objective'),{origin:migration.at,prefer:d ? d.causes[0].target : migration.at,accept:foreign})],
        function (v) {return {causes:[objective(v['mobile-county'])]};},{award:'mobile-county'},{award:FB.T('This county is not a lawful connected objective now.')});
    };
    add(WAR,FB.T('Propose a campaign to members'),'propose',null,FB.T('The ordinary war review checks a live opponent, truce and a connected objective beside the current court.'),
      {form:campaign('propose-war-target'),wrap:function (t) {return {operation:'war',proposal:t};},
      confirm:function (v,t) {return FB.T('Propose a campaign against {realm}',{realm:realmName(s,t.causes[0].enemy)});}});
    add(WAR,FB.T('Launch the approved campaign'),'war',null,FB.T('The field host fights an ordinary campaign while civilian households remain at camp. Victories do not automatically settle them.'),
      {form:campaign('war-target'),commandLabel:function (t) {return campaignLabel(s,t.causes[0].enemy);},
      confirm:function (v,t) {return FB.T('Begin the campaign against {realm}',{realm:realmName(s,t.causes[0].enemy)});}});
    var wars=FB.realmWars(s,rid);
    model.wars=wars;
    wars.forEach(function (war) {
      var name=realmName(s,opponent(war,rid));
      add(WAR,FB.T('Propose white peace with {realm}',{realm:name}),'propose',{operation:'treaty',proposal:{warId:war.id}},FB.T('Members review an end to the campaign without a land award.'));
      add(WAR,FB.T('Conclude approved white peace with {realm}',{realm:name}),'peace',{warId:war.id},FB.T('The ordinary war owner records the outcome; surviving people and finite supplies remain in the coalition.'),
        {commandLabel:FB.T('Conclude white peace with {realm}',{realm:name})});
    });
    // Land and settlement concern only the camp county, so they ask for no county.
    var land={countyId:migration.at};
    add(SET,FB.T('Propose a consented land request'),'propose',{operation:'land',proposal:land},FB.T('Members approve asking the current patron for the camp county. This request grants no sovereignty.'));
    add(SET,FB.T('Request approved land terms'),'land',land,FB.T('The ordinary service owner offers land and payment terms. Both courts must consent before settlement.'),
      {commandLabel:FB.T('Request land terms')});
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
    var settling=function (formName) {
      var d=pending('settle',function (t) {return t.final===false;});
      return form(SET,formName,[countField(FB.T('Civilians to settle'),'count',d ? d.count : 50)],
        function (v) {return {countyId:migration.at,count:num(v['mobile-count']),final:false};},{population:'mobile-count'});
    };
    var settleConfirm=function (v,t) {
      return plural('fx.ui.mobile_confirm_settle','count','Settle {count} civilian in {place}','Settle {count} civilians in {place}',{count:t.count,place:county(t.countyId)});
    };
    var final = {countyId:migration.at,count:M.total(s,rid),final:true};
    add(SET,FB.T('Propose partial settlement'),'propose',null,FB.T('Members approve the exact civilian transfer. Owned land or an ordinary award is required.'),
      {form:settling('propose-settle-partial'),wrap:function (t) {return {operation:'settle',proposal:t};},
      confirm:function (v,t) {return FB.T('Propose to members: {action}',{action:settleConfirm(v,t)});}});
    add(SET,FB.T('Settle the approved civilians'),'settle',null,FB.T('The county gains exactly the people who leave the following. The mobile government and court continue.'),
      {form:settling('settle-partial'),commandLabel:FB.T('Review partial civilian settlement'),confirm:settleConfirm});
    add(SET,FB.T('Propose final settlement'),'propose',{operation:'settle',proposal:final},FB.T('All remaining civilians and fighters enter the county. The coalition changes to its declared territorial form after member assent.'));
    add(SET,FB.T('Complete approved settlement'),'settle',final,FB.T('Settlement preserves local inhabitants, food, treasury and the living leader. Current military service must finish first.'),
      {commandLabel:FB.T('Review final settlement')});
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
     command, a captain's due or blocked departure, then a captain's pending
     relief request, the food stock that runs out first, a pending member decision,
     the seasonal round, receipts and a holy war call. */
  function urgentLine(s,rid,model) {
    var command=model.command, first=model.outlook && model.outlook.first;
    if (command && model.external && !command.superior) return FB.T('The commission from {authority} has ended.',{authority:command.authority.name});
    if (model.guardAllowed) return FB.T('The protective guard can be released.');
    if (command && !command.effective) return FB.T('Command is suspended. Public operations need a current mandate.');
    var asking=Object.keys(model.loyalty).map(function (id) {return model.loyalty[id];}).filter(function (v) {return v && v.request;});
    var leaving=asking.filter(function (v) {return v.departureDue;})[0];
    if (leaving) return leaving.blocked ?
      FB.T('{name}’s departure is blocked; {column} is suspended.',{name:s.chars[leaving.commanderId].name,column:model.columnLabels[leaving.columnId]}) :
      FB.T('{name} is about to leave with {column}.',{name:s.chars[leaving.commanderId].name,column:model.columnLabels[leaving.columnId]});
    if (asking.length) return FB.T('{name} asks to be relieved of {column}. Days left to answer: {days}.',
      {name:s.chars[asking[0].commanderId].name,column:model.columnLabels[asking[0].columnId],days:Math.max(0,asking[0].request.dueTurn-s.turn)});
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
  // The sheet says once that proposing costs nothing, so its rows need not.
  function freeProposal(e) {return e.action==='propose' && e.review.review.allowed && !e.review.review.cost;}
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
        freeProposal(e) ? '' :
        FB.T('Immediate cost: {money:cost}. Review before committing.',{cost:q.cost || 0}) : reason(q.reason);
      if (!q.allowed && q.round) note+=' '+FB.T('Travel: {days} days; food surcharge: {food}.',{days:q.round.days,food:q.round.food});
      // A relief answer costs Standing or the captain's loyalty, never coin.
      if (q.allowed && q.standing) note=FB.T('Standing with {name}: {amount}. Review before committing.',
        {name:s.chars[q.standing.characterId].name,amount:q.standing.amount});
      else if (q.allowed && q.loyalty!==undefined) note=FB.T('Captain’s loyalty: {amount}. Review before committing.',{amount:q.loyalty});
      details='<p>'+esc(e.details)+'</p>'+termsHtml(s,q.terms,rid)+routeHtml(s,q)+roundHtml(s,q)+extractionHtml(s,q);
    }
    // A refusal that another value of the action's own field could change still opens its review.
    var fieldNote=!q.allowed && e.openable && firstFixable(e);
    if (fieldNote) note=fieldNote+' '+FB.T('Open the review to choose other terms.');
    return SH.reviewActionCardHtml({id:e.id,label:e.label,disabled:!e.openable,warn:!q.allowed,note:note,details:details,data:{mobileReview:e.index}});
  }
  function firstFixable(e) {
    var f=e.form && e.form.fields.filter(function (v) {return e.errors[v.id] && e.errors[v.id].fixable;})[0];
    return f ? e.errors[f.id].text : '';
  }
  /* The rows of one action's own form: each number with its unit, limits and
     minus/plus buttons, the destination with its nearest counties and a
     search, choices and people. Every row keeps an error line beside its
     field for the live review to fill. */
  function personCard(s,f,id,chosen) {
    var c=s.chars[id];
    return UI.personAssignmentCard({person:c,name:c ? c.name : String(id),selected:id===chosen,id:f.id+'-'+String(id).replace(/[^A-Za-z0-9_-]/g,'-'),
      eligibility:id===chosen ? FB.T('Chosen') : FB.T('Eligible member'),faceState:id===chosen ? FB.T('Chosen') : FB.T('Eligible member'),
      data:{mobileCandidate:id},rows:c ? [{label:'Age',value:s.date.year-c.born}] : []});
  }
  function errorLine(id,errors) {
    return '<span class="form-row-error" id="'+esc(id)+'-error" role="alert">'+esc(errors[id] ? errors[id].text : '')+'</span>';
  }
  function fieldsHtml(s,entry,values,errors,query) {
    return entry.form.fields.map(function (f) {
      var v=values[f.id], err=errors[f.id] ? errors[f.id].text : '', described=f.id+'-hint '+f.id+'-error';
      if (f.number) {
        var b=boundOf(entry,f,values);
        return SH.formRow({id:f.id,label:f.label,hint:hintText(entry,f,values),hintSlot:true,error:err,errorSlot:true,
          control:SH.stepperControl({id:f.id,value:v===undefined || v===null || (typeof v==='number' && !Number.isFinite(v)) ? '' : v,
            min:b ? b.min : null,max:b ? b.max : null,label:f.label,describedBy:described})});
      }
      if (f.county) {
        return SH.formRow({id:f.id,label:f.label,error:err,errorSlot:true,hint:f.army ? FB.T('Nearest first, with travel time.') : FB.T('Nearest first.'),
          control:'<select id="'+f.id+'" aria-describedby="'+described+'">'+countyOptionsHtml(s,f,countyChoices(s,f,v,query),v)+'</select>'})+
          SH.formRow({id:'mobile-county-search',label:FB.T('Find another county by name'),errorSlot:true,
            control:'<input id="mobile-county-search" type="search" autocomplete="off" spellcheck="false" aria-controls="'+f.id+
              '" aria-describedby="mobile-county-search-error" value="'+esc(query || '')+'">'});
      }
      if (f.choice) {
        var options=optionsOf(f), listed=options.some(function (o) {return o.value===v;});
        return SH.formRow({id:f.id,label:f.label,error:err,errorSlot:true,control:'<select id="'+f.id+'" aria-describedby="'+f.id+'-error">'+
          (v && !listed ? '<option value="'+esc(v)+'" selected>'+esc(f.name ? f.name(v) : v)+'</option>' : '')+
          (!v && !options.length ? '<option value="" selected>'+esc(FB.T('None can be chosen now.'))+'</option>' : '')+
          options.map(function (o) {return '<option value="'+esc(o.value)+'"'+(o.value===v ? ' selected' : '')+'>'+esc(o.label)+'</option>';}).join('')+'</select>'});
      }
      if (f.multi) {
        var chosen=v || [];
        return '<fieldset class="form-row" data-form-row="'+f.id+'" id="'+f.id+'" aria-describedby="'+f.id+'-error"><legend class="form-row-label">'+esc(f.label)+'</legend>'+
          optionsOf(f).map(function (o) {
            return '<label class="form-row-check"><input type="checkbox" name="'+f.id+'" value="'+esc(o.value)+'"'+
              (chosen.indexOf(o.value)>=0 ? ' checked' : '')+'><span>'+esc(o.label)+'</span></label>';
          }).join('')+errorLine(f.id,errors)+'</fieldset>';
      }
      if (f.person) {
        var people=optionsOf(f);
        return '<fieldset class="form-row" data-form-row="'+f.id+'" id="'+f.id+'" aria-describedby="'+f.id+'-error"><legend class="form-row-label">'+esc(f.label)+'</legend>'+
          (people.length ? '<div class="gm-list">'+people.map(function (id) {return personCard(s,f,id,v);}).join('')+'</div>' :
            '<p class="mobile-none-available">'+esc(FB.T('No other eligible member can be chosen now.'))+'</p>')+errorLine(f.id,errors)+'</fieldset>';
      }
      return '';
    }).join('');
  }
  /* The part of a review that follows its values: the exact terms with any
     route, travel time and food, the immediate cost, and the confirmation
     named for the action. Confirmation stays disabled until the review
     allows these terms and no field is in error. */
  function liveHtml(s,rid,entry,result,values) {
    var q=result.review.review, errors=result.errors || {}, wrong=hasErrors(errors);
    var made=entry.form ? entry.form.make(values) : entry.terms, counted=entry.form && fieldOf(entry,'mobile-count');
    var facts=entry.holy ? '<p>'+esc(FB.T('This binds the current commander and existing field host to the current religious campaign, requesting honor for four seasons of service. The civilian camp remains separate. No troops, supplies, land or personal vow are created. Withdrawal preserves casualties and earlier service.'))+'</p>' :
      '<p>'+esc(entry.details || '')+'</p>'+termsHtml(s,q.terms,rid,counted && counted.bound==='count' ? counted.label : undefined)+routeHtml(s,q)+roundHtml(s,q)+extractionHtml(s,q);
    if (entry.travel && q.allowed && q.stop===undefined && entry.army && made.countyId) {
      var plan=FB.armyOrderPlan(s,entry.army,made.countyId);
      if (plan && plan.ok) facts+=kv(FB.T('Travel time'),FB.T('{days} days',{days:Math.ceil(plan.totalDays || 0)}));
    }
    if (typeof q.food==='number' && q.allowed) facts+=kv(FB.T('Carried food that moves with them'),Math.floor(q.food));
    facts+=kv(FB.T('Following'),s.realms[rid].name)+kv(FB.T('Immediate cost'),FB.money(q.cost || 0,s));
    var label=entry.label;
    if (!wrong && entry.confirm) label=entry.confirm(values,made);
    var note=wrong ? FB.T('Correct the marked field to continue.') : q.allowed ?
      FB.T('Current people, principals, position, ownership, stock and funds are checked again.') : reason(q.reason);
    var details='<p>'+esc(FB.T('A stale review spends nothing and transfers no people.'))+'</p>';
    if (entry.missing) {
      var missing=M.trainableUnits(s,rid).missing;
      if (missing.length) details+='<p>'+esc(FB.T('Classes that cannot be trained yet:'))+'</p>'+missing.map(function (m) {
        return kv(unitName(s,m.unitId),SH.techRequirementText(s,m.requiresTech) || FB.T('A technology is still missing.'));
      }).join('');
    }
    return SH.reviewFactsCard(FB.T('Exact terms'),facts)+SH.reviewActionsHtml(SH.reviewActionCardHtml({
      id:'mobile-confirm',label:label,disabled:!q.allowed || wrong,warn:!q.allowed || wrong,note:note,details:details}));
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
    function card(key,label,note,details) {
      forces+=SH.reviewActionCardHtml({id:'mobile-sheet-'+key.replace(/[^A-Za-z0-9_-]/g,'-'),label:label,note:note,details:details,data:{mobileSheet:key}});
    }
    if (columns) columns.entries.forEach(function (c) {
      var note=c.host ? strength(c.host.men,stockFor(function (x) {return x.columnId===c.id;}),!c.effective) : FB.T('Retired');
      var read=model.loyalty[c.id];
      if (read) note+=' '+FB.T('Loyalty: {value}, {band}.',{value:loyaltyNumber(read.value),band:bandName(read.band)})+
        (read.request ? ' '+FB.T('Relief requested.') : '');
      card('column-'+c.id,model.columnLabels[c.id],note,read ? loyaltyDetails(s,read) : undefined);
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
      var read=model.loyalty[c.id];
      var loyalty=read ? kv(FB.T('Captain’s loyalty'),FB.T('{value}, {band}',{value:loyaltyNumber(read.value),band:bandName(read.band)}))+
        (read.readiness ? kv(FB.T('Readiness penalty'),FB.T('{percent}% less battle strength',{percent:Math.round(read.readiness*100)})) : '')+
        (read.request ? kv(FB.T('Relief request'),loyaltyRequestText(s,read)) : '')+
        (read.blocked ? kv(FB.T('Departure blocked'),reason(read.blocked.reason)) : '') : '';
      return {facts:(commander ? SH.reviewPeopleHtml(SH.reviewPersonHtml(commander,FB.T('Column commander'),'mobile-column-commander')) : '')+
        (c.host ? kv(FB.T('Field position'),county(c.host.at))+kv(FB.T('Fighters'),c.host.men)+
          kv(FB.T('Carried food'),Math.floor(c.host.mobileFood))+daysRow(FB.T('Days of food'),stockFor(function (x) {return x.columnId===c.id;}))+
          kv(FB.T('Column command'),c.effective ? FB.T('Active') : FB.T('Suspended')) : kv(FB.T('Column command'),FB.T('Retired')))+loyalty+
        (entry ? kv(FB.T('Column food target'),Math.ceil(entry.target))+kv(FB.T('Column daily rations'),entry.daily.toFixed(2)) : ''),commander:commander,
        details:read ? loyaltyDetails(s,read) : ''};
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
    SEEDS.forEach(function (id) {if (view[id] !== undefined) flow.seed[id]=view[id];});
    var reviewedAt=migration.at, probe={columns:M.columnSnapshot && M.columnSnapshot(s,rid),camps:M.campSnapshot(s,rid),
      columnLabels:columnLabels(s,rid),campLabels:campLabels(s,rid)};
    var key=validSheet(probe,view.sheet || '');
    var model=build(s,rid,flow,key), leader=model.leader, body, title, details='', commander=null;
    var listed=key ? entries(model,key) : [];
    /* Available actions first. An action refused only on terms the player
       entered in its review stays in place, marked, so Back never moves it. */
    function shown(e) {return e.review.review.allowed || e.openable && !!e.form && !!flow.inputs[e.form.key];}
    var open=listed.filter(shown), blocked=listed.filter(function (e) {return !shown(e);});
    var blockedOpen=!!view.blocked || blocked.some(function (e) {return e.id===view.focus;});
    if (!key) {
      title=r.command ? FB.T('Mobile command') : FB.T('Mobile coalition');
      body=overviewHtml(s,rid,model);
    } else {
      var part=sheetFacts(s,rid,model,key);
      title=sheetTitle(model,key);details=part.details || '';commander=part.commander || null;
      body=(part.facts ? SH.reviewFactsCard('',part.facts) : '')+(part.cards || '')+
        (open.some(freeProposal) ? '<p class="mobile-proposal-note">'+esc(FB.T('The members vote on each proposal. Proposing is free.'))+'</p>' : '')+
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
        var entry=model.actions[Number(button.getAttribute('data-mobile-review'))], pos=position();
        function back() {var v=copyView(pos);rerender(v);}
        if (!currentFollowing(s,rid,r,migration,reviewedAt)) { unavailable(); return; }
        button.focus({preventScroll:true}); pos.focus=button.id;
        openReview(entry,back);
      };
    });
    /* One action's review: its own fields, then its live terms and the
       confirmation. Each change is kept for Back and reviewed again in place,
       so focus stays where the player is typing or choosing. */
    function openReview(entry,back) {
      var values=entry.form ? JSON.parse(JSON.stringify(entry.values)) : {}, query='';
      var result={review:entry.review,errors:entry.errors || {}};
      var where=entry.form && fieldOf(entry,'mobile-county');
      UI.openModal(entry.label,'<div id="mobile-review" data-mobile-review-view="'+esc(key)+'"'+
        (entry.form ? ' data-mobile-form="'+esc(entry.form.name)+'"' : '')+'>'+
        (entry.form ? SH.reviewFactsCard(FB.T('Choose the terms'),SH.formRowsHtml(fieldsHtml(s,entry,values,result.errors,query)),' data-mobile-fields') : '')+
        '<div id="mobile-review-live">'+liveHtml(s,rid,entry,result,values)+'</div></div>',
        {modalClass:'fullsheet-modal',historyView:true,historyBack:true,historyBackRender:back});
      var root=SH.$('mobile-review');
      FB.paintFaces(SH.$('gm-body'),s);
      function bindConfirm() {
        // Each button commits only the review it showed; the commit re-quotes it.
        var confirm=SH.$('mobile-confirm'), reviewed=result;
        confirm.onclick=function () {
          if (confirm.disabled || hasErrors(reviewed.errors)) return;
          var success=currentFollowing(s,rid,r,migration,reviewedAt) && !!entry.commit(reviewed.review);
          UI.openModal(success ? FB.T('Decision recorded') : FB.T('Terms changed'),
            SH.reviewFactsCard('', '<p>'+esc(success ? FB.T('The decision is recorded.') : FB.T('Review the current terms again.'))+'</p>')+
            '<button type="button" class="actionbtn" id="mobile-continue">'+esc(FB.T('Continue'))+'</button>',{replaceView:true});
          SH.$('mobile-continue').onclick=function () {SH.modalHistoryBack(back);};
          if(SH.markActionsDirty) SH.markActionsDirty();
        };
      }
      bindConfirm();
      if (!entry.form) return;
      function refresh() {
        flow.inputs[entry.form.key]=JSON.parse(JSON.stringify(values));
        result=entry.evaluate(values);
        entry.form.fields.forEach(function (f) {
          var control=SH.$(f.id), hint=SH.$(f.id+'-hint'), error=SH.$(f.id+'-error'), b=f.number && boundOf(entry,f,values);
          if (b && control) {
            control.min=String(b.min);
            if (b.max===null) control.removeAttribute('max'); else control.max=String(b.max);
          }
          if (hint && f.number) hint.textContent=hintText(entry,f,values);
          if (error) error.textContent=result.errors[f.id] ? result.errors[f.id].text : '';
          if (control) control.setAttribute('aria-invalid',result.errors[f.id] ? 'true' : 'false');
        });
        var live=SH.$('mobile-review-live'), opened=[];
        live.querySelectorAll('.settcard-info[aria-expanded="true"]').forEach(function (d) {opened.push(d.getAttribute('aria-controls'));});
        live.innerHTML=liveHtml(s,rid,entry,result,values);
        if (FB.localizeTree) FB.localizeTree(live);
        SH.bindCardInfoToggles(live);
        opened.forEach(function (id) {var node=live.querySelector('[aria-controls="'+id+'"]');if (node) node.click();});
        FB.paintFaces(live,s);
        bindConfirm();
      }
      entry.form.fields.forEach(function (f) {
        var control=SH.$(f.id);
        if (!control) return;
        if (f.number) control.oninput=function () {values[f.id]=control.value;refresh();};
        else if (f.county || f.choice) control.onchange=function () {values[f.id]=control.value;refresh();};
        else if (f.multi) control.onchange=function () {
          values[f.id]=Array.prototype.filter.call(control.querySelectorAll('input[type="checkbox"]'),function (box) {return box.checked;})
            .map(function (box) {return box.value;});
          refresh();
        };
        else if (f.person) control.querySelectorAll('[data-mobile-candidate]').forEach(function (card) {
          card.onclick=function () {
            values[f.id]=card.getAttribute('data-mobile-candidate');
            control.querySelectorAll('[data-mobile-candidate]').forEach(function (other) {
              var chosen=other===card, state=other.querySelector('.person-assignment-state');
              other.classList.toggle('selected',chosen);
              other.setAttribute('aria-pressed',chosen ? 'true' : 'false');
              other.querySelector('.person-assignment-choice').textContent=chosen ? '◉' : '○';
              if (state) state.textContent=chosen ? FB.T('Chosen') : FB.T('Eligible member');
            });
            refresh();
          };
        });
      });
      SH.bindFormSteppers(root);
      var search=SH.$('mobile-county-search');
      // A search lists matching held counties and moves the choice to the first when it no longer matches.
      if (where && search) search.oninput=function () {
        query=search.value.trim();
        var list=countyChoices(s,where,values['mobile-county'],query), select=SH.$('mobile-county');
        var matched=list.some(function (c) {return where.usable(c.countyId) && fold(county(c.countyId)).indexOf(fold(query))>=0;});
        if (query && matched && !list.some(function (c) {return c.countyId===values['mobile-county'];})) values['mobile-county']=list[0].countyId;
        select.innerHTML=countyOptionsHtml(s,where,list,values['mobile-county']);
        select.value=values['mobile-county'];
        SH.$('mobile-county-search-error').textContent=query && !matched ? FB.T('No county matches this name.') : '';
        refresh();
      };
    }
  };
  /* Pure read for tests and audits: every candidate action of this following
     with its sheet, label, engine verdict, whether it was left out as
     inapplicable to this kind of following, whether its card opens, and the
     fields its own review asks for with their current values, limits and
     errors. seed gives field values as when the command is opened with them.
     Builds every sheet; spends nothing. */
  UI.mobileCommandModel = function (rid,seed) {
    var s=FB.state, given={};
    if (!M.row(s,rid) || !M.migration(s,rid) || !M.profile(s,rid)) return null;
    SEEDS.forEach(function (id) {if (seed && seed[id]!==undefined) given[id]=seed[id];});
    var model=build(s,rid,{inputs:{},seed:given},null);
    var sheets=SUBJECTS.filter(function (key) {return subjectShown(model,key);});
    if (model.columns) model.columns.entries.forEach(function (c) {sheets.push('column-'+c.id);});
    else sheets.push(HOST);
    if (model.camps) model.camps.forEach(function (c) {sheets.push('camp-'+c.id);});
    return {sheets:sheets,urgent:model.urgent,actions:model.actions.map(function (e) {
      return {sheet:e.sheet,label:e.label,action:e.action,id:e.id || null,allowed:!!e.review.review.allowed,
        reason:e.review.review.reason || null,omitted:e.omitted,fn:e.fn,terms:JSON.parse(JSON.stringify(e.terms)),
        openable:!!e.openable,form:e.form ? e.form.name : null,fields:e.form ? e.form.fields.map(function (f) {
          var b=boundOf(e,f,e.values);
          return {id:f.id,value:JSON.parse(JSON.stringify(e.values[f.id]===undefined ? null : e.values[f.id])),
            min:b ? b.min : null,max:b ? b.max : null,error:e.errors[f.id] ? e.errors[f.id].text : null};
        }) : []};
    })};
  };
  function copyView(v) {return JSON.parse(JSON.stringify(v));}
})();
