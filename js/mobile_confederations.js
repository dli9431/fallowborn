/* One coalition owner, composed through government dispatch and the shared
   selection review boundary. Court position belongs to authority.migrations;
   deployed people belong to ordinary hosts, never a second army ledger. */
(function () {
  'use strict';
  var M = FB.mobile = {}, G = FB.governments, S = FB.governmentSelection, Q = FB.political;
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  /* Planning shares the catalogue and untouched technology records. Only the
     effective sovereign's record can be normalized by unit/supply queries.
     Legacy ration queries may migrate the whole table, so retain their fully
     detached projection until that migration has completed. No cache survives
     this call or crosses a candidate/catalogue boundary. */
  function planningTechnologies(s,rid,migrated) {
    var table=s.realmTech || {};
    if (!migrated && s.realmTechMigration!==2) return copy(table);
    var projected=Object.assign({},table), effective=FB.techRealmId(s,rid);
    if (table[effective]!==undefined) projected[effective]=copy(table[effective]);
    return projected;
  }
  function whole(n) { return Number.isSafeInteger(n) && n >= 0; }
  function availablePerson(s,c) {
    return !!c && !c.dead && !c.prisonerOf && !c.captive && !c.imprisoned && !c.exiled &&
      !(FB.justiceCustodyOf && FB.justiceCustodyOf(s,c.id)) && !(FB.characterGuarded && FB.characterGuarded(s,c.id));
  }
  function sum(pool) { return (pool || []).reduce(function (n, c) { return n + c.count; }, 0); }
  function add(pool, cohorts) {
    cohorts.forEach(function (c) {
      var found = pool.filter(function (p) { return p.culture === c.culture && p.religion === c.religion; })[0];
      if (found) found.count += c.count;
      else pool.push({ culture:c.culture, religion:c.religion, count:c.count });
    });
  }
  /* Integer withdrawal with stable ordering and exact totals. */
  function take(pool, amount) {
    var left = Math.min(sum(pool), amount), out = [];
    for (var c of pool) {
      var n = Math.min(c.count, left);
      if (n) out.push({ culture:c.culture, religion:c.religion, count:n });
      c.count -= n; left -= n;
    }
    for (var i = pool.length - 1; i >= 0; i--) if (!pool[i].count) pool.splice(i, 1);
    return out;
  }
  function takeCohorts(pools,cohorts) {
    cohorts.forEach(function (wanted) {
      var left=wanted.count;
      pools.forEach(function (pool) {
        pool.forEach(function (c) {
          if (c.culture===wanted.culture && c.religion===wanted.religion) {var n=Math.min(left,c.count);c.count-=n;left-=n;}
        });
        for (var i=pool.length-1;i>=0;i--) if (!pool[i].count) pool.splice(i,1);
      });
    });
  }
  M.row = function (s, rid) { return s && s.authority && s.authority.governments[rid] && s.authority.governments[rid].mobile || null; };
  M.active = function (s, rid) {
    var f = G.forRealm(s, rid);
    return !!(f && f.use.territory.mobileFollowing);
  };
  M.profile = function (s, rid) { var r = M.row(s, rid); return r && FBDATA.mobileProfiles[r.profileId] || null; };
  M.migration = function (s, rid) {
    var r = M.row(s, rid);
    return r && (s.authority.migrations || []).filter(function (m) { return m.id === r.migrationId; })[0] || null;
  };
  /* Independence belongs to this declared following, never a missing patron
     on an ordinary service migration. The saved marker has no resource owner. */
  M.independent = function (t) {
    return !!t && keys(t.sponsorship,['schema','kind']) && t.sponsorship.schema===1 &&
      t.sponsorship.kind==='independent' && t.patronRealmId===null;
  };
  function openingDefinition(s,rid) {
    return (FB.campaignBookmark(s).realms || []).filter(function (d) {return d.id===rid;})[0];
  }
  function electedOpening(d,formId) {
    var t=d && d.mobile, rule=formId && G.resolve(formId).use.succession;
    return !!t && !!t.opening && !t.command && !t.columns && !t.civilianCamps &&
      !t.preparationId && !!rule && !!rule.mobileLeadership && !rule.commandLeadership;
  }
  M.independentMigrationAllowed = function (s,spec) {
    var d=spec && openingDefinition(s,spec.realmId), t=d && d.mobile;
    var p=t && FBDATA.mobileProfiles[t.profileId], r=d && M.row(s,d.id);
    return !!p && !!r && r.migrationId===null && M.independent(t) && !!t.opening &&
      (t.command ? M.commandValid(s,d.id) || M.guardBirthAllowed && M.guardBirthAllowed(s,d) :
        electedOpening(d,G.forRealm(s,d.id).id) && !!M.leader(s,d.id) && !s.realms[d.id].liege && !FB.realmTerritory(s,d.id).length) &&
      M.independent(spec) && spec.origin===t.origin && spec.target===t.target &&
      spec.hostId==='following_'+d.id && spec.settlementForm===p.settlementForm;
  };
  M.migrationSponsorshipValid = function (s,moving) {
    var d=openingDefinition(s,moving.realmId), independent=M.independent(d && d.mobile);
    if (!independent) return moving.sponsorship===undefined;
    var p=FBDATA.mobileProfiles[d.mobile.profileId];
    return !!p && M.independent(moving) && moving.origin===d.mobile.origin && moving.hostId==='following_'+moving.realmId &&
      moving.settlementForm===p.settlementForm && moving.contractId===null && moving.choice===null && moving.warId===null &&
      (!moving.session || JSON.stringify(moving.session.seats)===JSON.stringify([moving.realmId]));
  };
  M.host = function (s, rid) {
    var m = M.migration(s, rid);
    return m && (s.armies || []).filter(function (a) { return a.id === m.hostId; })[0] || null;
  };
  M.leader = function (s, rid) {
    var r = M.row(s, rid), c = r && s.chars[r.leaderId];
    return availablePerson(s,c) && (!r.command || M.commandValid && M.commandValid(s,rid)) ? c : null;
  };
  /* Territorial binding keeps the settled principal's actual family. An empty
     line is not a new generated house: neither binding nor matching restore
     may invent a collateral while that same living person still reigns.
     Death or a later successor returns empty-line recovery to its usual owner. */
  M.settledPrincipal = function (s, rid) {
    var r=M.row(s,rid), realm=s.realms[rid], family=realm && realm.succession;
    var root=family && family.members && family.members[family.rulerMemberId];
    var c=r && s.chars[r.leaderId];
    return r && r.status==='settled' && root && root.alive!==false &&
      root.charId===r.leaderId && c && !c.dead ? c : null;
  };
  var nativeLeader = M.leader;
  M.members = function (s, rid) {
    var r = M.row(s, rid);
    return r ? r.members.filter(function (m) {
      var c = s.chars[m.principal.id];
      return availablePerson(s,c);
    }).map(copy) : [];
  };
  function member(s, rid, id) { var r = M.row(s, rid); return r && r.members.filter(function (m) { return m.id === id; })[0]; }
  function actorRealm(s, actor) {
    if (!actor) return null;
    if (Q.isRealmReference(actor)) return s.realms[actor.id] && s.realms[actor.id].alive ? actor.id : null;
    var c = actor.kind === 'character' && s.chars[actor.id];
    if (!availablePerson(s,c)) return null;
    if (c.id===s.player.charId && FB.station.rulesRealm(s.player,s) && s.realms.player && s.realms.player.alive) return 'player';
    return FB.realmIdForRulerCharacter(s,c.id);
  }
  function actorMember(s, rid, actor) {
    return actor && actor.kind === 'character' && M.members(s, rid).filter(function (m) { return m.principal.id === actor.id; })[0] || null;
  }
  function location(s, actor) {
    var c = actor && actor.kind === 'character' && s.chars[actor.id];
    return c && (s.player && s.player.charId === c.id ?
      s.player.travel && s.player.travel.participationId && FB.expeditionParticipants && FB.expeditionParticipants.location(s) ||
      (s.player.travel ? s.player.travel.currentId : s.player.provinceId) : c.homeProvinceId);
  }
  M.total = function (s, rid) {
    var r = M.row(s, rid);
    return r ? (r.camps ? M.campPopulation(s,rid) : r.members.reduce(function (n, m) { return n + sum(m.civilians) + sum(m.reserve); }, 0)) +
      (s.armies || []).filter(function (a) { return a.realm === rid && a.mobileFollowing; }).reduce(function (n, a) { return n + a.men; }, 0) : 0;
  };
  function civilians(r) { return r.members.reduce(function (n, m) { return n + sum(m.civilians); }, 0); }
  function reserve(r) { return r.members.reduce(function (n, m) { return n + sum(m.reserve); }, 0); }
  function campRation(people,p) {return people*p.foodPerPerson;}
  function fieldRation(people,p,use,base) {return campRation(people,p)*Math.max(0.1,use/base);}
  // Today's ration, or with expected that of an average day of the season.
  function hostRation(s,army,p,expected) {
    return army ? fieldRation(army.men,p,expected ? FB.armyProvisionUseExpected(s,army) : FB.armyProvisionUse(s,army),
      Math.max(0.1,FBDATA.balance.supplyDrainBase || 1.2)) : 0;
  }
  function hostCapacity(army,p) {
    return army.men*p.foodPerPerson*(p.supplyPolicy ? p.supplyPolicy.carryDays : 30);
  }
  function hostLoadTarget(s,army,p) {
    var capacity=hostCapacity(army,p);
    return p.supplyPolicy ? Math.min(capacity,hostRation(s,army,p,true)*p.supplyPolicy.targetDays) : capacity;
  }
  M.hostSupplySnapshot = function (s,army) {
    var p=army && M.profile(s,army.realm);
    return p ? {daily:hostRation(s,army,p),capacity:hostCapacity(army,p),target:hostLoadTarget(s,army,p)} : null;
  };
  /* A read-only ration descriptor, not a speculative registered host. The
     logistics owner reads only realm, location and campaign from this input.
     The use is that of an average day of the season, so a reviewed price does
     not change with the weather of the day. */
  M.preformationRations = function (s,d) {
    var t=d && d.mobile, p=t && FBDATA.mobileProfiles[t.profileId];
    if (!p || !t.opening || !Array.isArray(t.opening.muster)) return null;
    var units={}, people=p.members.reduce(function (n,m) {return n+m.population;},0);
    t.opening.muster.forEach(function (row) {units[row.unitId]=(units[row.unitId] || 0)+row.count;});
    var field=Object.keys(units).reduce(function (n,id) {return n+units[id];},0);
    if (field!==t.fighters || people<field) return null;
    var projected=Object.assign({},s,{realmTech:planningTechnologies(s,d.id,false),player:Object.assign({},s.player)});
    return {campPeople:people-field,units:units,
      provisionUse:FB.armyProvisionUseExpected(projected,{realm:d.id,at:t.origin,warId:null}),
      drainBase:Math.max(0.1,FBDATA.balance.supplyDrainBase || 1.2),
      carryDays:p.supplyPolicy ? p.supplyPolicy.carryDays : 30};
  };
  /* Also validates historical arithmetic, without reading today's campaign. */
  M.rationTarget = function (profileId,ration,days) {
    var p=FBDATA.mobileProfiles[profileId];
    if (!p || !keys(ration,['campPeople','units','provisionUse','drainBase','carryDays']) ||
        Object.keys(ration).length!==5 || !whole(ration.campPeople) || ration.campPeople>1000000000 ||
        !ration.units || typeof ration.units!=='object' || Array.isArray(ration.units) ||
        !Object.keys(ration.units).length || Object.keys(ration.units).length>64 ||
        !Object.keys(ration.units).every(function (id) {return FBDATA.unitClasses[id] && !FBDATA.unitClasses[id].hired &&
          whole(ration.units[id]) && ration.units[id]>0 && ration.units[id]<=1000000000;}) ||
        !boundedNumber(ration.provisionUse,1000000) || !boundedNumber(ration.drainBase,1000000) || ration.drainBase<0.1 ||
        ration.carryDays!==(p.supplyPolicy ? p.supplyPolicy.carryDays : 30) || !whole(days) || days<1 || days>14) return null;
    var fieldPeople=Object.keys(ration.units).reduce(function (n,id) {return n+ration.units[id];},0),
      campDaily=campRation(ration.campPeople,p),
      fieldDaily=fieldRation(fieldPeople,p,ration.provisionUse,ration.drainBase),
      capacity=hostCapacity({men:fieldPeople},p),
      campFood=Math.ceil(campDaily*days), fieldFood=Math.ceil(fieldDaily*days), food=campFood+fieldFood;
    if (!whole(food) || !food || food>1000000000 || fieldFood>capacity) return null;
    return {campDaily:campDaily,fieldDaily:fieldDaily,fieldCapacity:capacity,campFood:campFood,fieldFood:fieldFood,food:food};
  };
  function recruitmentPools(s,rid) {
    var r=M.row(s,rid), living=M.members(s,rid);
    return r.members.map(function (a) {
      var active=living.some(function (b) {return b.id===a.id && b.allegiance;}), field=deployed(s,rid,a.id);
      return {memberId:a.id,count:active ? Math.min(sum(a.reserve)+sum(a.civilians),
        Math.max(0,Math.floor((sum(a.civilians)+sum(a.reserve)+field)*a.pledge)-field)) : 0};
    });
  }
  /* A policy projects existing inventories and transactions. It has no purse,
     food ledger, pasture grant or restore-time initializer of its own. */
  M.supplySnapshot = function (s,rid) {
    var r=M.row(s,rid), p=M.profile(s,rid), moving=M.migration(s,rid), policy=p && p.supplyPolicy;
    if (!r || !moving || !policy) return null;
    if (r.columns) return M.columnSupplyPlan(s,rid);
    var army=M.host(s,rid), local=!!army && army.at===moving.at;
    var campDaily=campRation(civilians(r)+reserve(r),p), fieldDaily=hostRation(s,army,p);
    var fieldCapacity=army ? hostCapacity(army,p) : 0;
    var fieldTarget=army ? hostLoadTarget(s,army,p) : 0;
    var target=campDaily*policy.targetDays+(local ? Math.max(0,fieldTarget-(army.mobileFood || 0)) : 0);
    var stock=FB.marketProvisionSnapshot(s,moving.at), unitPrice=stock && s.owner[moving.at]!==rid ? stock.price*0.1125 : 0;
    var spendable=Math.max(0,FB.treasuryAvailable(s,rid)-policy.cashReserve);
    var buy=Math.max(0,Math.min(Math.ceil(Math.max(0,target-r.food)),Math.floor(stock && stock.stock || 0),
      unitPrice>0 ? Math.floor(spendable/unitPrice) : Number.MAX_SAFE_INTEGER));
    if (!safe(s,rid,moving.at) || !stock) buy=0;
    var result={campDaily:campDaily,fieldDaily:fieldDaily,fieldLocal:local,campTarget:target,fieldTarget:fieldTarget,
      fieldCapacity:fieldCapacity,targetDays:policy.targetDays,carryDays:policy.carryDays,cashReserve:policy.cashReserve,
      purchase:{countyId:moving.at,count:buy,direction:'buy',provisioning:true},replacement:null};
    var replacement=policy.replacement;
    if (replacement && (!army || local) && !committed(s,rid) && r.food+(local ? army.mobileFood || 0 : 0)>=campDaily+fieldDaily) {
      var count=Math.min(Math.max(0,replacement.targetMen-(army ? army.men : 0)),replacement.maxPerReview,
        recruitmentPools(s,rid).reduce(function (n,a) {return n+a.count;},0),
        p.recruitCost>0 ? Math.floor(spendable/p.recruitCost) : Number.MAX_SAFE_INTEGER);
      if (count>0) replacement.unitIds.some(function (unitId) {
        var terms={count:count,unitId:unitId};
        if (!M.quote(s,{realmId:rid,action:'recruit',terms:terms,actor:Q.realmReference(rid)}).allowed) return false;
        terms.provisioning=true;result.replacement=terms;return true;
      });
    }
    return result;
  };
  M.supplyReview = function (s,rid,action,actor) {
    if (action!=='trade' && action!=='recruit') return null;
    var snapshot=M.supplySnapshot(s,rid), terms=snapshot && (action==='trade' ? snapshot.purchase : snapshot.replacement);
    var row=M.row(s,rid);
    if (row && row.columns && action==='recruit') return M.columnSupplyReview(s,rid,
      terms ? terms.columnId : row.columns.entries[0].id,action,actor);
    return M.review(s,{realmId:rid,action:action,terms:terms || {provisioning:true},actor:actor || Q.realmReference(rid)});
  };
  /* Pure reads for the command sheet's reviewed inputs, keyed count, capacity,
     pledged (fighters promised), price and duration. A limit states only a
     bound that the matching review enforces itself: every whole number outside
     it is refused, and one inside can still be refused for another reason. A
     null maximum is unbounded. Nothing here spends, saves or draws a number. */
  function bound(min,max) {return {min:min,max:max===null ? null : Math.max(0,Math.floor(max))};}
  function marketBound(s,payer,have,unit) {return bound(1,unit>0 ? Math.min(have,FB.treasuryAvailable(s,payer)/unit) : have);}
  // A proposal checks only the shape of its terms; the approved action checks the rest.
  var proposalBounds = {
    agreement:function () {return {capacity:bound(0,null),price:bound(0,null),duration:bound(0,null),pledged:bound(0,null)};},
    settle:function () {return {count:bound(0,null)};},
    extraction:function () {
      var f=extractionTerms.demand.fields;
      return {price:bound(f.price.min,f.price.max),duration:bound(f.duration.min,f.duration.max),pledged:bound(f.levy.min,f.levy.max)};
    }
  };
  var termBounds = {
    recruit:function (s,rid) {
      var p=M.profile(s,rid), pools=recruitmentPools(s,rid).reduce(function (n,a) {return n+a.count;},0);
      return {count:bound(1,p.recruitCost>0 ? Math.min(pools,FB.treasuryAvailable(s,rid)/p.recruitCost) : pools)};
    },
    trade:function (s,rid,t) {
      var at=M.migration(s,rid).at, stock=FB.marketProvisionSnapshot(s,at), buying=t.direction==='buy';
      if (!stock) return {count:bound(1,0)};
      return {count:marketBound(s,buying ? rid : s.owner[at],buying ? stock.stock : M.row(s,rid).food,
        s.owner[at]===rid ? 0 : stock.price*0.1125)};
    },
    join:function (s,rid) {
      var at=M.migration(s,rid).at, low=0, high=1000;
      while (low<high) {
        var mid=Math.ceil((low+high)/2);
        if (FB.populationPoolQuote(s,at,[],mid,-1)) low=mid; else high=mid-1;
      }
      return {count:bound(1,low)};
    },
    settle:function (s,rid,t) {return t.final ? {} : {count:bound(1,civilians(M.row(s,rid))-1)};},
    offer:function (s,rid,t) {
      var army=M.host(s,rid), men=army && army.men || 0, out={price:bound(0,null),duration:bound(1,1440)};
      if (t.kind==='access') out.capacity=bound(1,(t.countyIds || []).reduce(function (n,pid) {
        return Math.min(n,capacity(s,pid)-allocated(s,pid));
      },Number.MAX_SAFE_INTEGER));
      if (t.kind==='protection') out.pledged=bound(1,men-M.agreements(s,rid).filter(function (a) {
        return a.kind==='protection' && a.status==='active' && a.endTurn>s.turn;
      }).reduce(function (n,a) {return n+a.levy;},0));
      return out;
    },
    extract:function (s,rid,t) {
      var policy=M.profile(s,rid).extractionPolicy, demand=policy && policy.demand, army=M.host(s,rid);
      if (t.kind!=='demand' || !demand) return {};
      var out={price:bound(1,demand.maxPayment),duration:bound(1,demand.maxDays)};
      if (t.agreementKind==='protection') out.pledged=bound(1,army && army.men || 0);
      return out;
    },
    propose:function (s,rid,t) {
      return Object.prototype.hasOwnProperty.call(proposalBounds,t.operation) ? proposalBounds[t.operation]() : {};
    }
  };
  M.termLimits = function (s,rid,action,terms) {
    var r=M.row(s,rid);
    if (!r || !M.migration(s,rid) || !M.profile(s,rid) || !Object.prototype.hasOwnProperty.call(termBounds,action)) return {};
    return termBounds[action](s,rid,terms || {});
  };
  /* The classes this following could train now, in catalogue order, and the
     era-allowed classes it cannot train because it still lacks their
     technology, each with that requirement. */
  M.trainableUnits = function (s,rid) {
    var out={trainable:[],missing:[]};
    Object.keys(FBDATA.unitClasses).forEach(function (id) {
      var def=FBDATA.unitClasses[id];
      if (def.hired || !FB.unitClassEraAllowed(s,id)) return;
      if (FB.unitClassUnlocked(s,id,rid)) out.trainable.push(id);
      else if (def.requiresTech && FB.techRequirementMet && !FB.techRequirementMet(s,def.requiresTech,rid))
        out.missing.push({unitId:id,requiresTech:copy(def.requiresTech)});
    });
    return out;
  };
  /* The nearest held counties from an origin, by the given host's ordinary
     leg days (or by steps without a host), stopping after limit counties that
     pass the optional accept test. The search visits a bounded number of
     counties, so a strict test never walks the whole map. It is an estimate
     for choosing; only the reviewed route decides passage. */
  M.nearbyCounties = function (s,origin,options) {
    var o=options || {}, limit=o.limit || 12, army=o.army || null, adj=FB.world.adj || {};
    var best={}, done={}, queue=[], out=[], visits=Math.max(48,limit*6);
    if (!FB.world.byId[origin]) return out;
    best[origin]=0;queue.push(origin);
    while (queue.length && out.length<limit && visits-->0) {
      queue.sort(function (a,b) {return best[a]-best[b] || (a<b ? -1 : a>b ? 1 : 0);});
      var pid=queue.shift();
      done[pid]=true;
      if ((pid!==origin || o.includeOrigin) && s.owner[pid] && (!o.accept || o.accept(pid)))
        out.push({countyId:pid,days:army ? best[pid] : null});
      Object.keys(adj[pid] || {}).forEach(function (next) {
        var place=FB.world.byId[next];
        if (done[next] || !place || place.wasteland) return;
        var days=best[pid]+(army ? FB.armyLegQuote(s,army,pid,next).totalDays : 1);
        if (best[next]===undefined) queue.push(next);
        if (best[next]===undefined || days<best[next]) best[next]=days;
      });
    }
    return out;
  };
  function deployed(s, rid, mid) {
    return (s.armies || []).filter(function (a) { return a.realm === rid && a.mobileFollowing; })
      .reduce(function (n, a) { return n + (a.mobileRoster || []).filter(function (c) { return c.memberId === mid; }).reduce(function (v, c) { return v + c.count; }, 0); }, 0);
  }
  function eligible(s, rid, cid) {
    var p = M.profile(s, rid), c = s.chars[cid];
    return !!(p && availablePerson(s,c) && s.date.year - c.born >= p.minAge &&
      M.members(s, rid).some(function (m) { return m.principal.id === cid && m.allegiance; }));
  }
  // A lawful subordinate holder can grant local access. Foreign occupation
  // cannot: its owner is outside the holder's current superior chain.
  function accessControl(s, partner, pid) {
    var owner = s.owner[pid], realm = s.realms[partner];
    return !!(owner && s.realms[owner] && s.realms[owner].alive && realm && realm.alive &&
      s.holder[pid] === partner && FB.topRealm(s, partner) === owner);
  }
  /* All permission consumers see county receipts, never their storage envelopes. */
  M.agreements = function (s,rid) {
    var r=M.row(s,rid), rows=[];
    (r && r.agreements || []).forEach(function (a) {
      if (a.kind==='corridor') {
        if (Array.isArray(a.receipts)) a.receipts.forEach(function (child) {if (child) rows.push(child);});
      } else rows.push(a);
    });
    return rows;
  };
  M.agreement = function (s,rid,id) {return M.agreements(s,rid).filter(function (a) {return a.id===id;})[0];};
  M.accessCapacity = function (s,pid) {return {capacity:capacity(s,pid),allocated:allocated(s,pid)};};
  M.remapAgreementPartners = function (s,from,to) {
    Object.keys(s.authority && s.authority.governments || {}).forEach(function (rid) {
      M.agreements(s,rid).forEach(function (a) {if (a.partnerId===from) a.partnerId=to;});
      var r=M.row(s,rid),binding=r && r.expeditionProgram && r.expeditionProgram.corridor;
      if (binding) binding.entries.forEach(function (entry) {
        entry.liveChain=entry.liveChain.map(function (id) {return id===from ? to : id;});
      });
    });
  };
  function activeAccess(s, rid, pid) {
    var r = M.row(s, rid);
    return r && M.agreements(s,rid).filter(function (a) {
      return a.kind === 'access' && a.status === 'active' && a.endTurn > s.turn &&
        a.countyIds.indexOf(pid) >= 0 && s.realms[a.partnerId] && s.realms[a.partnerId].alive &&
        accessControl(s, a.partnerId, pid) &&
        (!a.accessOrigin || FB.expeditionPrograms && FB.expeditionPrograms.accessCurrent(s,rid,a)) &&
        (!a.accessOrigin || a.capacity+allocated(s,pid,a.id)<=capacity(s,pid)) &&
        (!r.openingAccess || r.openingAccess.id !== a.id || hostedAccessCurrent(s, rid, a)) &&
        !FB.armiesHostile(s, { realm:rid }, { realm:a.partnerId });
    })[0];
  }
  M.householdSnapshot = function (s, rid) {
    var r = M.row(s, rid), m = M.migration(s, rid), p = M.profile(s, rid);
    if (!r || !m || !p) return null;
    var market = FB.marketProvisionSnapshot(s, m.at), access = activeAccess(s, rid, m.at);
    var host = r.columns && M.columnCampHost ? M.columnCampHost(s,rid) : M.host(s,rid);
    var supply=p.supplyPolicy && M.supplySnapshot(s,rid);
    return { realmId:rid, active:!!(s.realms[rid] && s.realms[rid].alive && M.active(s, rid) && r.status === 'active'),
      provinceId:m.at, moving:!!(host && host.mobileCourt && (host.moveLeft > 0 || (host.path || []).length)), food:r.food,
      scarce:r.food < (supply ? supply.campTarget : M.total(s, rid) * p.foodPerPerson * 30),
      treasury:FB.treasuryAvailable(s, rid), marketFood:market ? market.stock : 0,
      access:access ? copy(access) : null };
  };
  function eventFollowing(s,rid) {
    var r=M.row(s,rid), realm=s.realms && s.realms[rid];
    return !!(r && r.status==='active' && realm && realm.alive && M.active(s,rid));
  }
  function eventMember(s,rid) {
    return eventFollowing(s,rid) && M.members(s,rid).some(function (m) {
      return m.principal.id===s.player.charId && !!m.allegiance;
    });
  }
  function eventHousehold(s,rid) {
    var r=M.row(s,rid), c=s.chars[s.player.charId], m=M.migration(s,rid);
    if (!eventFollowing(s,rid) || r.camps || !availablePerson(s,c) || !m ||
        m.realmId!==rid || ['settled','failed'].indexOf(m.status)>=0) return false;
    // A dispersed set needs an exact camp selector, not the migration anchor.
    // A nonallegiant principal remains outside the household audience.
    if (r.members.some(function (v) {return v.principal.id===c.id;})) return false;
    var host=r.columns && M.columnCampHost ? M.columnCampHost(s,rid) : M.host(s,rid);
    if (host && host.mobileCourt && (host.moveLeft>0 || (host.path || []).length)) return false;
    // Local residence and actual presence allow conversation, never membership.
    return FB.characterResidence(s,c)===m.at && FB.characterLocation(s,c)===m.at;
  }
  function eventRealm(s,a,ctx) {
    if (a.realmId!==undefined) return a.realmId;
    if (a.following==='moment') return ctx && typeof ctx.realmId==='string' &&
      eventFollowing(s,ctx.realmId) ? ctx.realmId : null;
    var ids=Object.keys(s.authority && s.authority.governments || {}).filter(function (rid) {
      return eventMember(s,rid) || eventHousehold(s,rid);
    });
    return ids.length===1 ? ids[0] : null;
  }
  function eventArgs(role) {
    var fields={realmId:{type:'string',minLength:1,maxLength:80,optional:'absent'},
      following:{enum:['current','moment'],optional:'absent'}};
    if (role) fields.role={enum:['leader','member']};
    return {type:'object',fields:fields,test:function (a) {
      return (a.realmId!==undefined)!==(a.following!==undefined);
    }};
  }
  FB.eventStateReaders.register({id:'mobile_coalition_member',system:'mobile_confederations',
    args:eventArgs(false),read:function (s,a,ctx) {
      return !!eventMember(s,eventRealm(s,a,ctx));
    }});
  FB.eventStateReaders.register({id:'mobile_role',system:'mobile_confederations',
    args:eventArgs(true),read:function (s,a,ctx) {
      var rid=eventRealm(s,a,ctx);
      return !!eventMember(s,rid) && (a.role==='leader'
        ? !!M.leader(s,rid) && M.leader(s,rid).id===s.player.charId
        : M.row(s,rid).leaderId!==s.player.charId);
    }});
  FB.eventStateReaders.register({id:'mobile_camp_household',system:'mobile_confederations',
    args:eventArgs(false),read:function (s,a,ctx) {
      return !!eventHousehold(s,eventRealm(s,a,ctx));
    }});
  FB.eventStateReaders.register({id:'mobile_scarcity',system:'mobile_confederations',
    args:eventArgs(false),read:function (s,a,ctx) {
      var rid=eventRealm(s,a,ctx), r=M.row(s,rid), p=M.profile(s,rid);
      return !!(p && eventFollowing(s,rid) &&
        r.food < M.total(s,rid) * p.foodPerPerson * 30);
    }});
  M.passage = function (s, rid, pid, court) {
    return s.owner[pid] === rid || !!activeAccess(s, rid, pid) ||
      !!(s.owner[pid] && FB.armiesHostile(s, { realm:rid }, { realm:s.owner[pid] })) ||
      !court && M.agreements(s,rid).some(function (a) {return a.kind==='protection' && a.status==='active' && a.endTurn>s.turn && a.partnerId===s.owner[pid];});
  };
  function validTerms(action,t) {
    var fields = {pledge:['memberId','allegiance','pledge'],support:['candidateId'],select:['candidateId'],propose:['operation','proposal'],
      assent:['assent'],recruit:['count','unitId','provisioning'],demuster:[],move:['countyId'],offer:['kind','partnerId','countyIds','capacity','allowRecruit','price','duration','levy'],
      accept:['agreementId'],decline:['agreementId'],join:['countyId','count'],replace_member:['memberId','candidateId'],leave:['memberId','countyId'],settle:['countyId','count','final'],
      work:[],trade:['countyId','count','direction','provisioning'],war:['causes'],peace:['warId'],service:['agreementId','warId'],march:['countyId'],
      extract:extractionFields,hire_answer:['contractId','signature','accept'],
      land:['countyId'],contract:['contractId','signature'],distribute:['receiptId','mode','memberIds'],round:['groundId']};
    if (action==='offer') fields.offer.push('programStepId');
    if (!fields[action] || !keys(t,fields[action]) || JSON.stringify(t).length>4096) return false;
    if (t.provisioning!==undefined && t.provisioning!==true) return false;
    if (action==='contract' && (typeof t.contractId!=='string' || typeof t.signature!=='string')) return false;
    if (['count','capacity','price','duration','levy'].some(function (k) {return t[k]!==undefined && !whole(t[k]);})) return false;
    return true;
  }
  function proposalAction(operation) {
    return {settle:'settle',agreement:'offer',war:'war',treaty:'peace',land:'land',contract:'contract',extraction:'extract'}[operation];
  }
  /* Support belongs to the member, alongside its existing pledge and vote.
     Receipts describe already credited resources; they are never inventories. */
  function shiftSupport(m,amount) { m.support=FB.clamp(m.support+amount,0,100); }
  function cohesionMember(p,m,turn) {
    if (p.cohesionPolicy) {m.support=p.cohesionPolicy.initialSupport;m.lastGainTurn=turn;}
    return m;
  }
  function memberAssents(s,rid,m) {
    var policy=M.profile(s,rid).cohesionPolicy;
    return m.allegiance && (!policy || m.support>policy.thresholds.withhold);
  }
  M.cohesionSnapshot = function (s,rid) {
    var r=M.row(s,rid), p=M.profile(s,rid), c=r && r.cohesion;
    if (!c || !p.cohesionPolicy) return null;
    return {scarcityDays:c.scarcityDays,standing:FB.realmRulerStandingSnapshot(s,rid),
      policy:copy(p.cohesionPolicy),receipts:copy(c.receipts),members:r.members.map(function (m) {
        return {id:m.id,characterId:m.principal.id,support:m.support,
          seasonsWithoutGain:Math.floor((s.turn-m.lastGainTurn)/90)};
      })};
  };
  function distributionPlan(s,rid,t) {
    var r=M.row(s,rid), receipt=r.cohesion && r.cohesion.receipts.filter(function (a) {return a.id===t.receiptId;})[0];
    if (!receipt || ['keep','weight','favor'].indexOf(t.mode)<0 || !Array.isArray(t.memberIds) ||
        t.memberIds.length>r.members.length || new Set(t.memberIds).size!==t.memberIds.length ||
        t.mode!=='favor' && t.memberIds.length || t.mode==='favor' && !t.memberIds.length) return null;
    var live=M.members(s,rid).filter(function (m) {return m.allegiance;});
    if (!live.length || t.memberIds.some(function (id) {return !live.some(function (m) {return m.id===id;});})) return null;
    var weight=live.reduce(function (n,m) {return n+m.weight;},0), selected=live.filter(function (m) {
      return t.mode==='weight' || t.mode==='favor' && t.memberIds.indexOf(m.id)>=0;
    }), total=selected.reduce(function (n,m) {return n+m.weight;},0), gold=0, food=0;
    var rows=live.map(function (m) {
      var part=selected.indexOf(m)>=0, last=part && selected[selected.length-1]===m;
      var coin=part ? last ? receipt.gold-gold : Math.min(receipt.gold-gold,receipt.gold*m.weight/total) : 0;
      var ration=part ? last ? receipt.food-food : Math.floor(receipt.food*m.weight/total) : 0;
      gold+=coin;food+=ration;
      // A tiny indivisible food receipt still gives a proportional actual share.
      var actual=receipt.gold+receipt.food, share=actual ? (coin+ration)/actual : 0;
      return {memberId:m.id,characterId:m.principal.id,gold:coin,food:ration,
        support:FB.clamp(m.support+M.profile(s,rid).cohesionPolicy.receiptShare*(Math.min(2,share/(m.weight/weight))-0.5),0,100)};
    });
    return {receipt:copy(receipt),rows:rows,gold:gold,food:food};
  }
  M.receiptCapacity = function (s,rid) {
    var r=M.row(s,rid);
    return !r || !r.cohesion || r.status!=='active' || r.cohesion.receipts.length<32;
  };
  M.recordReceipt = function (s,rid,source,sourceId,gold,food) {
    var r=M.row(s,rid), p=M.profile(s,rid);
    if (!r || !p || !p.cohesionPolicy || !r.cohesion || r.status!=='active' || !(gold || food)) return;
    if (!M.receiptCapacity(s,rid)) return false;
    r.cohesion.receipts.push({id:next(r,'spoils_'),source:source,sourceId:sourceId,turn:s.turn,gold:gold,food:food});
    r.revision++;
    M.distributionAI(s,rid);
  };
  M.distributionAI = function (s,rid) {
    var r=M.row(s,rid), p=M.profile(s,rid), leader=M.leader(s,rid);
    if (!r || !r.cohesion || !leader || leader.id===s.player.charId) return false;
    var mode=p.cohesionPolicy.distribution.mode, ids=[];
    if (mode==='favor') ids=M.members(s,rid).filter(function (m) {return m.allegiance;}).sort(function (a,b) {
      return b.support-a.support || (a.id<b.id ? -1 : a.id>b.id ? 1 : 0);
    }).slice(0,p.cohesionPolicy.distribution.favorites).map(function (m) {return m.id;});
    var acted=false;
    r.cohesion.receipts.slice().forEach(function (a) {
      var done=enact(s,rid,'distribute',{receiptId:a.id,mode:mode,memberIds:ids});
      if (!done && mode!=='keep') done=enact(s,rid,'distribute',{receiptId:a.id,mode:'keep',memberIds:[]});
      acted=done || acted;
    });
    return acted;
  };
  M.cohesionBattle = function (s,hosts,won) {
    var seen={};
    hosts.forEach(function (a) {
      var r=a.mobileFollowing && M.row(s,a.realm), p=r && M.profile(s,a.realm);
      if (!r || !r.cohesion || !p.cohesionPolicy || r.status!=='active' || seen[a.realm]) return;
      seen[a.realm]=true;
      r.members.forEach(function (m) {shiftSupport(m,won ? p.cohesionPolicy.victory : p.cohesionPolicy.defeat);});
      r.revision++;
    });
  };
  /* Council support. Another owner, such as a leader's command focus, may
     move the support of the members a leader can sit with: available
     principals other than the player. Captains are left out, because their
     support is their loyalty and changes only through changeCaptainLoyalty
     (js/mobile_columns.js). Null where the following tracks no support. */
  function councilMembers(s,rid) {
    var r=M.row(s,rid), p=M.profile(s,rid);
    if (!r || !p || !p.cohesionPolicy || !r.cohesion || r.status!=='active') return null;
    var captains=r.columns && M.captainLoyalty ? r.columns.entries.map(function (c) {
      var read=M.captainLoyalty(s,rid,c.id);
      return read ? read.memberId : null;
    }) : [];
    return r.members.filter(function (m) {
      return m.principal.id!==s.player.charId && captains.indexOf(m.id)<0 && availablePerson(s,s.chars[m.principal.id]);
    });
  }
  M.councilSupportMembers = function (s,rid) {
    var list=councilMembers(s,rid);
    return list ? list.map(function (m) {return m.id;}) : null;
  };
  M.changeMemberSupport = function (s,rid,amount) {
    var list=councilMembers(s,rid);
    if (!list || !Number.isFinite(amount)) return null;
    amount=FB.clamp(amount,-100,100);
    list.forEach(function (m) {shiftSupport(m,amount);});
    if (list.length && amount) M.row(s,rid).revision++;
    return list.length;
  };
  M.memberResponses = function (s,rid) {
    var r=M.row(s,rid), p=M.profile(s,rid), policy=p && p.cohesionPolicy, moving=M.migration(s,rid);
    if (!r || !policy || !moving || r.status!=='active') return;
    M.members(s,rid).forEach(function (m) {
      if (m.principal.id===s.player.charId || m.principal.id===r.leaderId) return;
      if (m.support<=policy.thresholds.depart && enact(s,rid,'leave',{memberId:m.id,countyId:moving.at},m.principal)) return;
      if (m.support<=policy.thresholds.withhold && m.pledge>0)
        enact(s,rid,'pledge',{memberId:m.id,allegiance:m.allegiance,pledge:0},m.principal);
      var declared=p.members.filter(function (a) {return a.id===m.id;})[0];
      if (m.allegiance && m.support>policy.thresholds.withhold && m.pledge===0 && declared && declared.pledge>0)
        enact(s,rid,'pledge',{memberId:m.id,allegiance:true,pledge:declared.pledge},m.principal);
      if (r.decision) enact(s,rid,'assent',{assent:memberAssents(s,rid,m)},m.principal);
    });
  };
  function cohesionDay(s,rid,scarce) {
    var r=M.row(s,rid), p=M.profile(s,rid), policy=p.cohesionPolicy, c=r.cohesion;
    if (!c) return;
    c.scarcityDays=scarce ? Math.min(1000000000,c.scarcityDays+1) : 0;
    var period=Math.floor(s.turn/90), seasonal=period>c.lastPeriod;
    var standing=M.leader(s,rid) ? FB.realmRulerStandingSnapshot(s,rid) : policy.standing.target;
    r.members.forEach(function (m) {
      if (scarce && c.scarcityDays>=policy.scarcity.days) shiftSupport(m,policy.scarcity.support);
      if (seasonal) {
        if (s.turn-m.lastGainTurn>=policy.idle.seasons*90) shiftSupport(m,policy.idle.support);
        shiftSupport(m,(standing-policy.standing.target)*policy.standing.factor);
      }
    });
    c.lastPeriod=period;r.revision++;
    M.distributionAI(s,rid);M.memberResponses(s,rid);
  }
  /* Optional policy selects operations, never a second resource or war owner. */
  var extractionTerms = {
    demand:{type:'object',fields:{kind:{value:'demand'},countyId:{type:'string',minLength:1,maxLength:80},
      agreementKind:{enum:['tribute','protection']},threat:{value:'raid'},price:{type:'integer',min:1,max:10000},
      duration:{type:'integer',min:1,max:1440},levy:{type:'integer',min:0,max:100000}}},
    raid:{type:'object',fields:{kind:{value:'raid'},countyId:{type:'string',minLength:1,maxLength:80}}},
    hire:{type:'object',fields:{kind:{value:'hire'},partnerId:{type:'string',minLength:1,maxLength:80},
      templateId:{type:'string',minLength:1,maxLength:80}}}
  };
  // The operation schemas own the request keys, including the outer shape gate.
  var extractionFields = [];
  Object.keys(extractionTerms).forEach(function (operation) {
    Object.keys(extractionTerms[operation].fields).forEach(function (field) {
      if (extractionFields.indexOf(field) < 0) extractionFields.push(field);
    });
  });
  var raidReceiptSpec = {type:'object',fields:{
    schema:{value:1},turn:{type:'number'},countyId:{type:'string'},holderId:{type:'string'},
    hostId:{type:'string'},men:{type:'number'},defenders:{type:'number'},success:{type:'boolean'},
    casualties:{type:'number'},gold:{type:'number'},food:{type:'number'},
    principal:{optional:'absent',type:'object',fields:{characterId:{type:'string',minLength:1},generation:{type:'integer',min:1}}}
  }};
  function protectionService(action) {return action === 'service';}
  function releaseContract(s,id,rid) {return FB.authorityContractTransition(s,id,'release',rid);}
  M.extractionOperations = function (s,rid) {
    var p=M.profile(s,rid), policy=p && p.extractionPolicy;
    return policy ? Object.keys(extractionTerms).filter(function (kind) {return !!policy[kind];}) : [];
  };
  function extractionLocal(s,rid,pid) {
    var army=M.host(s,rid), owner=s.owner[pid], holder=s.holder[pid];
    if (!M.leader(s,rid) || !army || army.men<(FBDATA.balance.armyMinMen || 40) || army.moveLeft || (army.path || []).length || army.warId ||
        !owner || !holder || !s.realms[holder] || !s.realms[holder].alive || owner===rid || holder===rid ||
        !accessControl(s,holder,pid) || !s.treasuryAccounting || s.treasuryAccounting.mode!=='active' ||
        !FB.treasuryCounterparty(s,rid) || !FB.treasuryCounterparty(s,holder) || FB.topRealm(s,rid)===FB.topRealm(s,holder) ||
        FB.areAlliedSnapshot(s,rid,owner) || FB.areAlliedSnapshot(s,rid,holder) ||
        FB.truceExpiry(s,rid,owner) || FB.truceExpiry(s,rid,holder) ||
        FB.isRealmAtWar(s,rid) || FB.armiesHostile(s,{realm:rid},{realm:owner})) return false;
    var plan=army.at===pid ? {ok:true,path:[]} : FB.armyOrderPlan(s,army,pid);
    return !!(plan && plan.ok && (!plan.stop || plan.stop===pid) && !plan.waterLegs && plan.path && plan.path.length<=1 &&
      (army.at===pid || FB.world.adj[army.at] && FB.world.adj[army.at][pid]));
  }
  function extractionOffer(s,rid,t) {
    return {kind:t.agreementKind,partnerId:s.holder[t.countyId],levy:t.levy,price:t.price,duration:t.duration,
      extraction:{schema:1,countyId:t.countyId,threat:t.threat}};
  }
  M.contractTerms = function (s,id) {
    var c=Q.contract(s,id);
    if (!c) return null;
    ['approvals','status','startTurn','initialPaidTurn','changedTurn','transitionReason','effective','ineffectiveReason',
      'paidThroughPeriod','serviceThroughPeriod'].forEach(function (k) {delete c[k];});
    return {contractId:id,signature:JSON.stringify(c)};
  };
  function safe(s, rid, pid) { return s.owner[pid] === rid && s.holder[pid] === rid || !!activeAccess(s, rid, pid); }
  M.provisioningAccess = function (s,rid,pid) {return safe(s,rid,pid);};
  M.accessAt = function (s,rid,pid) {var a=activeAccess(s,rid,pid);return a ? copy(a) : null;};
  function committed(s, rid, exception) {
    return (s.authority.contracts || []).some(function (c) { return c.id !== exception && c.federateRealmId === rid && Q.contract(s, c.id).effective; }) ||
      M.agreements(s,rid).some(function (a) { return a.kind !== 'access' && a.status === 'active' && a.endTurn > s.turn; });
  }
  function decision(s, rid, operation, terms) {
    if (M.row(s,rid).command) return M.commandDecision(s,rid,operation);
    var r = M.row(s, rid), d = r.decision, live = M.members(s, rid), weight = 0, yes = 0;
    if (!d || d.operation !== operation || JSON.stringify(d.terms) !== JSON.stringify(terms)) return false;
    live.forEach(function (m) {
      weight += m.weight;
      if (m.allegiance && d.approvals[m.id] === m.principal.id) yes += m.weight;
    });
    return weight > 0 && yes / weight >= M.profile(s, rid).threshold;
  }
  function capacity(s, pid) { var c = s.population && s.population.counties[pid]; return c ? Math.floor(c.count * 0.15) : 0; }
  function groundAt(s,rid,pid) {
    var p=M.profile(s,rid), round=p && p.seasonalRound;
    return round && round.grounds.filter(function (g) {return g.countyId===pid;})[0] || null;
  }
  function roundSeasonAt(s,turn) {
    var date=FB.campaignBookmark(s).date;
    return date.year*4+Math.floor((date.season*90+Math.max(0,date.day-1)+turn)/90);
  }
  function groundById(s,rid,id) {
    var p=M.profile(s,rid), round=p && p.seasonalRound;
    return round && round.grounds.filter(function (g) {return g.id===id;})[0] || null;
  }
  M.roundAccessTerms = function (s,rid,id) {
    var g=groundById(s,rid,id);
    return g ? Object.assign({kind:'access',partnerId:s.holder[g.countyId],countyIds:[g.countyId]},copy(g.access)) : null;
  };
  /* The shared county ledger measures grazing capacity, not animals. Daily
     use is bounded by the same concession and other reserved capacity. */
  M.roundPasture = function (s,rid,pid) {
    var g=groundAt(s,rid,pid), p=M.profile(s,rid), a=g && activeAccess(s,rid,pid);
    if (!g) return null;
    var zone=FB.climateZoneOf(pid,FB.campaignBookmark(s)), kind=FB.seasonKindAt(pid,s.date.season,FB.campaignBookmark(s));
    var suited=zone===g.climateZone && g.seasonKinds.indexOf(kind)>=0;
    var used=s.mobilePastures && s.mobilePastures.period===Math.floor(s.turn/90) ? s.mobilePastures.used[pid] || 0 : 0;
    var allowed=s.owner[pid]===rid && s.holder[pid]===rid || !!a && a.capacity>=g.access.capacity &&
      (!g.access.allowRecruit || a.allowRecruit);
    var limit=allowed ? Math.max(0,Math.min(g.capacity,a ? a.capacity : g.capacity,
      capacity(s,pid)-allocated(s,pid,a && a.id))) : 0;
    var remaining=Math.max(0,limit-used), daily=Math.ceil(M.total(s,rid)/90);
    var takeCapacity=Math.min(daily,remaining), factor=suited ? 1 : g.offSeasonYield;
    return {groundId:g.id,countyId:pid,zone:zone,seasonKind:kind,suited:suited,access:allowed,
      capacity:limit,used:used,remaining:remaining,dailyCapacity:daily,usedCapacity:takeCapacity,
      food:takeCapacity*p.pasturePerPerson*factor,
      potentialFood:Math.min(daily,Math.max(0,Math.min(g.capacity,capacity(s,pid))-used))*p.pasturePerPerson*factor,factor:factor};
  };
  function roundPlan(s,rid,id) {
    var r=M.row(s,rid), p=M.profile(s,rid), moving=M.migration(s,rid), army=M.host(s,rid), g=groundById(s,rid,id);
    var q={allowed:false,reason:'ground',groundId:id,countyId:g && g.countyId,path:[],days:0,delayDays:0,food:0,pasture:null};
    if (!g || !moving) return q;
    q.pasture=M.roundPasture(s,rid,g.countyId);
    if (!q.pasture.access) {q.reason='access';return q;}
    if (army && (army.moveLeft>0 || (army.path || []).length || army.broken!==undefined) ||
        committed(s,rid) || FB.isRealmAtWar(s,rid)) {q.reason='commitment';return q;}
    if (g.countyId!==moving.at) {
      var from=groundAt(s,rid,moving.at), edge=from && from.neighbors.filter(function (e) {return e.groundId===id;})[0];
      if (!edge || !army || army.at!==moving.at || army.warId) {q.reason='commitment';return q;}
      var plan=FB.armyOrderPlan(s,army,g.countyId);
      if (!plan || !plan.ok || plan.stop!==g.countyId || !plan.path || !plan.path.length ||
          plan.path.some(function (pid) {return !safe(s,rid,pid);})) {q.reason='access';return q;}
      q.path=plan.path.slice();q.days=Math.max(plan.totalDays,edge.distanceDays);
      q.delayDays=q.days-plan.totalDays;
      q.food=Math.ceil(M.total(s,rid)*p.foodPerPerson*q.days*p.seasonalRound.travelFoodRate);
      if (r.food<q.food) {q.reason='food';return q;}
    }
    q.allowed=true;q.reason=null;return q;
  }
  M.roundSnapshot = function (s,rid) {
    var r=M.row(s,rid),p=M.profile(s,rid),m=M.migration(s,rid);
    if (!r || !p || !p.seasonalRound || !m) return null;
    return {due:r.round.reviewedSeason!==s.date.year*4+s.date.season,at:m.at,
      grounds:p.seasonalRound.grounds.map(function (g) {return roundPlan(s,rid,g.id);})};
  };
  /* Story declarations quote these same operations. They carry no authority,
     resource balance or independent transaction ledger. */
  var groundIdSpec={type:'string',pattern:'^[a-z][a-z0-9_]{0,47}$'};
  var storyActionSpecs = {
    demand:extractionTerms.demand, raid:extractionTerms.raid,
    distribute:{type:'object',fields:{mode:{enum:['keep','weight','favor']},
      memberIds:{type:'array',maxItems:64,unique:true,items:{type:'string',minLength:1,maxLength:160}}}},
    round:{type:'object',fields:{groundId:groundIdSpec}},
    access:{type:'object',fields:{groundId:groundIdSpec}},
    settle:{type:'object',fields:{countyId:{type:'string',minLength:1,maxLength:80},
      count:{type:'integer',min:1,max:100000000},final:{type:'boolean'}}}
  };
  M.storyActionValid = function (action,terms) {
    return Object.prototype.hasOwnProperty.call(storyActionSpecs,action) && FB.schema.valid(terms,storyActionSpecs[action]) &&
      (action!=='distribute' || (terms.mode==='favor' ? terms.memberIds.length>0 : terms.memberIds.length===0));
  };
  M.storyActionFaults = function (action,terms,rid,bm) {
    if (!M.storyActionValid(action,terms)) return true;
    if (!bm) return false;
    var d=(bm.realms || []).filter(function (d) {return d.id===rid;})[0],p=d && d.mobile && FBDATA.mobileProfiles[d.mobile.profileId];
    if (!p || d.mobile.command || d.mobile.columns || d.mobile.civilianCamps) return true;
    if (terms.countyId && !(bm.provinces || []).some(function (p) {return p.id===terms.countyId && !p.wasteland;})) return true;
    if (action==='demand' || action==='raid') {
      var policy=p.extractionPolicy && p.extractionPolicy[action];
      return !policy || action==='demand' && (policy.kinds.indexOf(terms.agreementKind)<0 ||
        terms.price>policy.maxPayment || terms.duration>policy.maxDays);
    }
    if (action==='distribute') return !p.cohesionPolicy || terms.memberIds.some(function (id) {return !p.members.some(function (m) {return m.id===id;});});
    if (action==='round' || action==='access') return !p.seasonalRound || !p.seasonalRound.grounds.some(function (g) {return g.id===terms.groundId;});
    return false;
  };
  M.storyCompletionValid = function (kind,rid,bm) {
    if (!bm) return true;
    var d=(bm.realms || []).filter(function (d) {return d.id===rid;})[0],p=d && d.mobile && FBDATA.mobileProfiles[d.mobile.profileId];
    if (!p || d.mobile.command || d.mobile.columns || d.mobile.civilianCamps ||
        !G.resolve(d.government).use.succession.mobileLeadership) return false;
    return kind==='demand' || kind==='raid' ? !!p.extractionPolicy && !!p.extractionPolicy[kind] :
      kind==='distribution' ? !!p.cohesionPolicy : kind==='arrival' ? !!p.seasonalRound : kind==='settlement';
  };
  M.storyReview = function (s,rid,actorId,action,terms,prepare) {
    if (!M.storyActionValid(action,terms)) return null;
    var t=copy(terms),r=M.row(s,rid),operation,actual=action;
    if (!r) return null;
    if (action==='demand' || action==='raid') {actual='extract';operation='extraction';}
    if (action==='access') {actual='offer';operation='agreement';t=M.roundAccessTerms(s,rid,t.groundId);if (!t) return null;}
    if (action==='settle') {operation='settle';if (t.final) t.count=M.total(s,rid);}
    if (action==='distribute') {
      var receipt=r.cohesion && r.cohesion.receipts[0];
      if (!receipt) return null;
      t.receiptId=receipt.id;
    }
    if (prepare) {
      if (!operation) return null;
      actual='propose';t={operation:operation,proposal:t};
    }
    return M.review(s,{realmId:rid,action:actual,actor:{kind:'character',id:actorId},terms:t});
  };
  function roundJourney(s,rid) {
    var r=M.row(s,rid),j=r && r.round && r.round.journey,a=M.host(s,rid),m=M.migration(s,rid),leader=M.leader(s,rid);
    if (!j || j.status!=='moving') return;
    var valid=!!leader && leader.id===j.actorId && FB.realmRulerGeneration(s,rid)===j.generation &&
      !!a && a.id===j.hostId && a.mobileCourt && !a.warId && a.broken===undefined &&
      !FB.isRealmAtWar(s,rid) && a.goal===j.countyId &&
      (a.path || []).every(function (pid) {return safe(s,rid,pid);});
    var arrived=valid && !a.moveLeft && !(a.path || []).length && a.at===j.countyId && m.at===j.countyId;
    if (arrived) {j.status='arrived';j.arrivalTurn=s.turn;r.revision++;}
    else if (!valid || !a.moveLeft && !(a.path || []).length) {j.status='interrupted';r.revision++;}
  }
  function interruptRound(s,rid) {
    var r=M.row(s,rid),j=r && r.round && r.round.journey;
    if (j && j.status==='moving') {j.status='interrupted';r.revision++;}
  }
  M.storyEvidence = function (s,rid,kind,actorId,generation,since) {
    var r=M.row(s,rid),found=null;
    if (!r) return null;
    if (kind==='demand') found=M.agreements(s,rid).filter(function (a) {
      return a.extraction && a.extraction.principal && a.extraction.paidTurn>=since && a.generations[0]===generation;
    }).map(function (a) {return {kind:kind,id:a.id,turn:a.extraction.paidTurn,
      actorId:a.extraction.principal.characterId,generation:a.extraction.principal.generation};})[0];
    if (kind==='raid' && r.lastRaid && r.lastRaid.principal) {
      var raid=r.lastRaid;found={kind:kind,id:raid.hostId,turn:raid.turn,actorId:raid.principal.characterId,generation:raid.principal.generation};
    }
    if (kind==='distribution' && r.cohesion && r.cohesion.lastDistribution && r.cohesion.lastDistribution.principal) {
      var d=r.cohesion.lastDistribution;found={kind:kind,id:d.receipt.id,turn:d.turn,actorId:d.principal.characterId,generation:d.principal.generation};
    }
    if (kind==='arrival' && r.round && r.round.journey && r.round.journey.status==='arrived') {
      var j=r.round.journey;found={kind:kind,id:j.groundId,turn:j.arrivalTurn,actorId:j.actorId,generation:j.generation};
    }
    if (kind==='settlement' && r.lastSettlement) {
      var st=r.lastSettlement;found={kind:kind,id:st.countyId,turn:st.turn,actorId:st.principal.characterId,generation:st.principal.generation};
    }
    return found && found.turn>=since && found.actorId===actorId && found.generation===generation ? copy(found) : null;
  };
  M.storyEvidenceValid = function (e,kind,actorId,generation,since,turn) {
    return keys(e,['kind','id','turn','actorId','generation']) && Object.keys(e).length===5 && e.kind===kind &&
      typeof e.id==='string' && !!e.id && e.id.length<=200 && e.actorId===actorId && e.generation===generation &&
      whole(e.turn) && e.turn>=since && e.turn<=turn;
  };
  M.storyEvidenceMatches = function (s,rid,e) {
    var r=M.row(s,rid),source,serial;
    if (!r) return false;
    if (e.kind==='demand') {
      serial=/^agreement_([1-9][0-9]*)$/.exec(e.id);
      if (!serial || Number(serial[1])>r.serial) return false;
      source=M.agreement(s,rid,e.id);
      if (source && (!source.extraction || source.extraction.paidTurn!==e.turn || !source.extraction.principal ||
          source.extraction.principal.characterId!==e.actorId || source.extraction.principal.generation!==e.generation)) return false;
      return true;
    } else if (e.kind==='raid') {
      if (!r.lastRaid || e.id!==M.migration(s,rid).hostId || e.turn>r.lastRaid.turn) return false;
      if (e.turn===r.lastRaid.turn) source=M.storyEvidence(s,rid,e.kind,e.actorId,e.generation,e.turn);
    } else if (e.kind==='distribution') {
      serial=/^spoils_([1-9][0-9]*)$/.exec(e.id);
      if (!serial || Number(serial[1])>r.serial || !r.cohesion || !r.cohesion.lastDistribution || e.turn>r.cohesion.lastDistribution.turn) return false;
      if (e.id===r.cohesion.lastDistribution.receipt.id) source=M.storyEvidence(s,rid,e.kind,e.actorId,e.generation,e.turn);
    } else if (e.kind==='arrival') {
      var j=r.round && r.round.journey;
      if (!groundById(s,rid,e.id) || !j || e.turn>j.departureTurn && j.status!=='arrived') return false;
      if (j.status==='arrived' && e.turn===j.arrivalTurn) source=M.storyEvidence(s,rid,e.kind,e.actorId,e.generation,e.turn);
    } else if (e.kind==='settlement') {
      if (!s.owner[e.id] || !r.lastSettlement || e.turn>r.lastSettlement.turn) return false;
      if (e.turn===r.lastSettlement.turn) source=M.storyEvidence(s,rid,e.kind,e.actorId,e.generation,e.turn);
    }
    return source===undefined || !!source && Object.keys(source).every(function (k) {return source[k]===e[k];});
  };
  function roundAI(s,rid) {
    var snapshot=M.roundSnapshot(s,rid), current=M.roundPasture(s,rid,M.migration(s,rid).at);
    if (!snapshot) return false;
    if (!snapshot.due && current && current.access && current.remaining>0) return false;
    // Current resources and ordinary consent decide between reachable grounds.
    var candidates=snapshot.grounds.slice().sort(function (a,b) {
      return b.pasture.potentialFood-a.pasture.potentialFood || a.food-b.food || (a.groundId<b.groundId ? -1 : a.groundId>b.groundId ? 1 : 0);
    });
    // A refused or still pending concession is not repeatedly purchased.
    return candidates.some(function (q) {
      if (q.allowed) return (snapshot.due || q.countyId!==snapshot.at && q.pasture.food>0) &&
        enact(s,rid,'round',{groundId:q.groundId});
      if (!q.pasture.potentialFood || q.reason!=='access' || M.agreements(s,rid).some(function (a) {
        return a.kind==='access' && a.countyIds.indexOf(q.countyId)>=0 && a.endTurn>s.turn;
      })) return false;
      var t=M.roundAccessTerms(s,rid,q.groundId);
      return approvalAI(s,rid,'agreement',t) && enact(s,rid,'offer',t);
    });
  }
  function roundResponses(s,rid) {
    if (!M.profile(s,rid).seasonalRound) return;
    M.agreements(s,rid).filter(function (a) {return a.kind==='access' && a.status==='offered' &&
      a.countyIds.length===1 && !!groundAt(s,rid,a.countyIds[0]);}).forEach(function (a) {
      var c=FB.realmRulerCharacterSnapshot(s,a.partnerId), form=G.forRealm(s,a.partnerId);
      if (!availablePerson(s,c) || c.id===s.player.charId) return;
      if (form && form.use.ai.canNegotiate(s,a.partnerId,{}) &&
          FB.aiDecisions.willing(s,a.partnerId,'government','agreementWillingness') &&
          enact(s,rid,'accept',{agreementId:a.id},Q.realmReference(a.partnerId))) return;
      enact(s,rid,'decline',{agreementId:a.id},Q.realmReference(a.partnerId));
    });
  }
  function allocated(s, pid, exclude) {
    var n = 0;
    Object.keys(s.authority.governments).forEach(function (rid) {
      var r = M.row(s, rid);
      if (r) M.agreements(s,rid).forEach(function (a) {
        if (a.id !== exclude && a.kind === 'access' && a.status === 'active' && a.endTurn > s.turn && a.countyIds.indexOf(pid) >= 0) n += a.capacity;
      });
    });
    return n;
  }
  function hostedAccessId(d) { return 'opening_access_' + d.id + '_' + d.mobile.hostedAccess.id; }
  function openingAuthority(s,d) {
    var bm=FB.campaignBookmark(s), next=d.mobile.hostedAccess.partnerRealmId, chain=[],seen={};
    while (next) {
      var source=(bm.realms || []).filter(function (r) {return r.id===next;})[0],rid=FB.startRealmId(s,next);
      var person=rid==='player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s,rid);
      if (!source || seen[next] || chain.length>=16 || !s.realms[rid] || !s.realms[rid].alive || !availablePerson(s,person) ||
          (s.realms[rid].liege || null)!==(source.liege ? FB.startRealmId(s,source.liege) : null)) return null;
      seen[next]=true;chain.push({realmId:next,characterId:person.id,generation:FB.realmRulerGeneration(s,rid)});
      next=source.liege;
    }
    return chain;
  }
  function hostedAccessCurrent(s, rid, a) {
    var partner = a.partnerId === 'player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s, a.partnerId);
    var marker=M.row(s,rid).openingAccess, d=openingDefinition(s,rid);
    if (marker && marker.authority && JSON.stringify(marker.authority)!==JSON.stringify(openingAuthority(s,d))) return false;
    return !!(M.leader(s, rid) || M.guardHostedLeader && M.guardHostedLeader(s,rid)) && availablePerson(s, partner) &&
      FB.realmRulerGeneration(s, rid) === a.generations[0] &&
      FB.realmRulerGeneration(s, a.partnerId) === a.generations[1] &&
      !FB.armiesHostile(s, { realm:rid }, { realm:a.partnerId }) && a.countyIds.every(function (pid) {
        return accessControl(s, a.partnerId, pid) && a.capacity + allocated(s, pid, a.id) <= capacity(s, pid);
      });
  }
  /* Opening consent is a declaration of an existing relationship, not a new
     offer or a replay of its former purchase. Preflight the whole batch. */
  M.hostedAccessPlan = function (s, defs) {
    var result = { allowed:true, grants:Object.create(null), authorities:Object.create(null) }, reserved = Object.create(null);
    defs.forEach(function (d) {
      var t = d.mobile, a = t && t.hostedAccess;
      if (a === undefined || M.row(s, d.id)) return;
      var bm = FB.campaignBookmark(s), realms = Object.create(null);
      (bm.realms || []).forEach(function (r) { realms[r.id] = r; });
      if (s.turn !== 0 || M.definitionFaults(d, G.forRealm(s,d.id).id, bm.provinces, realms, null, bm).length) {
        result.allowed = false; return;
      }
      var partnerId = FB.startRealmId(s,a.partnerRealmId), person = FB.bookmarkActor(s,a.partnerActorId);
      var current = partnerId === 'player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s,partnerId);
      if (M.independent(t) && electedOpening(d,G.forRealm(s,d.id).id)) {
        var chain=openingAuthority(s,d);
        if (!chain) {result.allowed=false;return;}
        result.authorities[d.id]=chain;
      }
      if (!s.realms[partnerId] || !s.realms[partnerId].alive || !availablePerson(s,person) || !current || person.id !== current.id ||
          FB.armiesHostile(s, {realm:d.id}, {realm:partnerId}) ||
          a.countyIds.some(function (pid) {
            return !accessControl(s,partnerId,pid) ||
              a.capacity + allocated(s,pid) + (reserved[pid] || 0) > capacity(s,pid);
          })) { result.allowed = false; return; }
      a.countyIds.forEach(function (pid) { reserved[pid] = (reserved[pid] || 0) + a.capacity; });
      result.grants[d.id] = { id:hostedAccessId(d), kind:'access', partnerId:partnerId,
        countyIds:a.countyIds.slice(), capacity:a.capacity, allowRecruit:a.allowRecruit, price:0, duration:a.duration,
        status:'active', startTurn:0, endTurn:a.duration, harvestPeriod:-1,
        generations:[0, FB.realmRulerGeneration(s,partnerId)] };
    });
    return result;
  };
  function stamp(s, rid, t, actor) {
    var r = M.row(s, rid), ids = r.members.map(function (m) { return m.principal.id; }).concat(t.candidateId || [], actor && actor.id || []);
    var chars = ids.map(function (id) { return s.chars[id] || null; });
    return JSON.stringify([s.turn, s.date.year, r, M.migration(s, rid),
      (s.armies || []).filter(function (a) { return a.realm === rid; }), chars,
      s.owner, s.holder, s.population && s.population.counties[t.countyId],
      s.realms[rid].ruler, t.partnerId && s.realms[t.partnerId],
      FB.treasuryAvailable(s, rid), t.partnerId && FB.treasuryAvailable(s, t.partnerId),
      s.authority.contracts, s.authority.governments, s.player && [s.player.charId, s.player.provinceId, s.player.gold, s.player.travel || null],
      s.market && s.market.counties && s.market.counties[t.countyId],
      r.command ? M.commandSnapshot(s,rid) : null, t.provisioning ? M.profile(s,rid).supplyPolicy : null,
      M.profile(s,rid).extractionPolicy || null,M.profile(s,rid).cohesionPolicy || null,M.profile(s,rid).seasonalRound || null,
      s.mobilePastures || null,t.countyId && [s.realms[s.holder[t.countyId]],
        FB.treasuryAvailable(s,s.holder[t.countyId])]]);
  }
  /* The signature tells a later commit that the campaign has changed since its
     review. enact commits at once or drops the review, so there a refusal goes
     without one ('allowed'), and so does a decision that M.apply takes as it was
     reviewed ('none'). Every other review is signed ('all'). */
  var signing = 'all';
  function takenAsReviewed(action) { return action === 'pledge' || action === 'assent' || action === 'propose'; }
  /* All requests, including AI requests, carry an actual acting principal.
     Refused and stale reviews have no side effects, UID use or RNG draws. */
  M.quote = function (s, request) {
    var rid = request.realmId, r = M.row(s, rid), p = M.profile(s, rid), t = copy(request.terms || {}), action = request.action;
    var q = { allowed:false, reason:'inactive', realmId:rid, action:action, terms:t, cost:0, signature:null };
    if (!r || !p || !M.active(s, rid) || r.status !== 'active') return q;
    if (!validTerms(action,t)) {q.reason='operation';return q;}
    if (r.camps && ['recruit','demuster','move','join','leave','settle','work','trade','land','contract','replace_member'].indexOf(action)>=0) {
      q.reason='camp_operation';return q;
    }
    /* A column captain whose relief request was refused or left unanswered
       leaves with his column through this same departure review. It is not a
       command operation, so a command without leave still reviews it. */
    var captainLeave=action==='leave' && r.columns && M.captainDeparture ? M.captainDeparture(s,rid,t) : null;
    if (r.columns && !captainLeave && ['recruit','demuster','move','march','leave','replace_member','war','service','land','contract'].indexOf(action)>=0) {
      q.reason='column_operation';return q;
    }
    if (r.columns && action==='settle' && ((t.final && r.columns.entries.some(function (c) {return c.status==='active';})) ||
        (s.armies || []).some(function (a) {return a.realm===rid && a.mobileCourt && (a.moveLeft>0 || (a.path || []).length); }))) {
      q.reason='commitment';return q;
    }
    if (r.command && !captainLeave && !M.commandPermits(s,rid,action==='decline' ? 'accept' : action==='distribute' ? 'trade' : action==='round' ? 'move' : action)) {q.reason='command';return q;}
    if (t.provisioning) {
      var supply=M.supplySnapshot(s,rid), expected=supply && (action==='trade' ? supply.purchase : supply.replacement);
      if (!expected || !expected.count || Object.keys(expected).some(function (k) {return t[k]!==expected[k];})) {
        q.reason='provisioning';return q;
      }
    }
    var ar = actorRealm(s, request.actor), am = actorMember(s, rid, request.actor), commander=M.leader(s,rid);
    // An explicit command query identifies its own institution. General
    // character-to-realm lookup deliberately retains a landed home office.
    var leader=!!commander && !!request.actor && (request.actor.kind==='character' ? request.actor.id===commander.id : ar===rid);
    if (signing === 'all') q.signature = stamp(s, rid, t, request.actor);
    function no(reason) { q.reason = reason; return q; }
    function allow() {
      q.allowed = true; q.reason = null;
      if (signing === 'allowed') q.signature = stamp(s, rid, t, request.actor);
      return q;
    }
    var m = member(s, rid, t.memberId), moving = M.migration(s, rid), army = M.host(s, rid);
    if (action === 'round') {
      if (!leader || !p.seasonalRound || r.camps || r.columns) return no('principal');
      q.round=roundPlan(s,rid,t.groundId);
      if (!q.round.allowed) return no(q.round.reason);
      q.path=q.round.path.slice();q.stop=q.round.countyId;q.days=q.round.days;
    } else if (action === 'distribute') {
      if (!leader || !p.cohesionPolicy || !r.cohesion) return no('principal');
      q.distribution=distributionPlan(s,rid,t);
      if (!q.distribution) return no('policy');
      q.cost=q.distribution.gold;
      if (q.cost>FB.treasuryAvailable(s,rid)) return no('funds');
      if (q.distribution.food>r.food) return no('food');
    } else if (action === 'pledge') {
      if (!m || !am || am.id !== m.id || typeof t.allegiance !== 'boolean' ||
          !Number.isFinite(t.pledge) || t.pledge < 0 || t.pledge > p.recruitShare) return no('principal');
    } else if (action === 'support') {
      if (!am || !am.allegiance || !r.selection || !eligible(s, rid, t.candidateId)) return no('candidate');
    } else if (action === 'select') {
      if (!r.selection || !eligible(s, rid, t.candidateId) || !(am || ar === rid)) return no('candidate');
      var all = M.members(s, rid), weight = all.reduce(function (n, a) { return n + a.weight; }, 0);
      var yes = all.reduce(function (n, a) { return n + (a.allegiance && r.selection.votes[a.id] === t.candidateId ? a.weight : 0); }, 0);
      if (!weight || yes / weight < p.threshold) return no('withheld');
    } else if (action === 'propose') {
      if (!leader || !proposalAction(t.operation) || !validTerms(proposalAction(t.operation),t.proposal)) return no('principal');
      if (t.operation==='extraction' && (!extractionTerms[t.proposal.kind] ||
          !FB.schema.valid(t.proposal,extractionTerms[t.proposal.kind]) || M.extractionOperations(s,rid).indexOf(t.proposal.kind)<0 ||
          r.command || r.columns || r.camps)) return no('policy');
    } else if (action === 'assent') {
      if (!am || !r.decision || typeof t.assent !== 'boolean') return no('principal');
    } else if (action === 'recruit') {
      if (!leader || !moving || army && (army.at!==moving.at || army.moveLeft>0) || !whole(t.count) || !t.count || !FBDATA.unitClasses[t.unitId]) return no('commitment');
      if (FBDATA.unitClasses[t.unitId].hired || !FB.unitClassUnlocked(s, t.unitId, rid)) return no('technology');
      q.plan = []; var need = t.count;
      recruitmentPools(s,rid).forEach(function (a) {
        var n=Math.min(need,a.count);
        if (n) q.plan.push({memberId:a.memberId,count:n});need-=n;
      });
      if (need) return no('following');
      var roster = copy(army && army.mobileRoster || []);
      q.plan.forEach(function (part) {
        var a = member(s,rid,part.memberId), pools = copy(a.reserve), returning = take(pools,part.count);
        pools = copy(a.civilians);
        returning.concat(take(pools,part.count-sum(returning))).forEach(function (c) {
          if (!roster.some(function (v) {return v.memberId===a.id && v.culture===c.culture && v.religion===c.religion;}))
            roster.push(Object.assign({memberId:a.id},c));
        });
      });
      if (roster.length>64) return no('capacity');
      q.cost = t.count * p.recruitCost;
      if (FB.treasuryAvailable(s, rid) < q.cost) return no('funds');
    } else if (action === 'demuster') {
      if (!leader || !army || army.at!==moving.at || army.moveLeft > 0 || committed(s, rid) || FB.isRealmAtWar(s, rid)) return no('commitment');
    } else if (action === 'move' || action === 'march') {
      if (!leader || !army || !FB.world.byId[t.countyId]) return no('principal');
      if (action==='move' && army.at!==moving.at) return no('commitment');
      var plan = FB.armyOrderPlan(s, army, t.countyId);
      if (!plan || !plan.ok || !plan.path || plan.path.some(function (pid) { return !M.passage(s, rid, pid, action==='move'); })) return no('access');
      q.path = plan.path.slice();
    } else if (action === 'extract') {
      var policy=p.extractionPolicy, kind=t.kind, spec=extractionTerms[kind];
      if (!leader || r.command || r.columns || r.camps || !spec || !FB.schema.valid(t,spec) || !policy || !policy[kind]) return no('policy');
      if (kind==='raid' && !M.receiptCapacity(s,rid)) return no('capacity');
      if (!decision(s,rid,'extraction',t)) return no('withheld');
      if (!army || !army.men || committed(s,rid) || FB.isRealmAtWar(s,rid) || army.warId || army.moveLeft || (army.path || []).length) return no('commitment');
      if (kind==='hire') {
        if (policy.hire.templateIds.indexOf(t.templateId)<0 || t.partnerId===rid || !s.realms[t.partnerId] || !s.realms[t.partnerId].alive ||
            FB.armiesHostile(s,{realm:rid},{realm:t.partnerId}) || (s.authority.contracts || []).some(function (c) {
              return c.hostId===army.id && c.status==='offered' && Q.contractQuote(s,c).allowed;
            })) return no('partner');
        q.serviceTerms=Q.contractTerms(s,t.templateId,{patronRealmId:t.partnerId,federateRealmId:rid,hostId:army.id,settlementCountyIds:[]});
        if (!q.serviceTerms || !(q.serviceTerms.initialPay || q.serviceTerms.payPerSeason)) return no('policy');
      } else {
        if (!extractionLocal(s,rid,t.countyId)) return no('access');
        if (kind==='demand') {
          if (r.agreements.length>=p.maxAgreements || policy.demand.kinds.indexOf(t.agreementKind)<0 ||
              t.price>policy.demand.maxPayment || t.duration>policy.demand.maxDays ||
              t.agreementKind==='tribute' && t.levy!==0 || t.agreementKind==='protection' && (!t.levy || t.levy>army.men)) return no('policy');
          q.offer=extractionOffer(s,rid,t);
          q.response=FB.aiDecisions.mobileDemandResponse(s,q.offer.partnerId,rid,q.offer);
        } else {
          if (r.lastRaidTurn!==undefined && s.turn<r.lastRaidTurn+policy.raid.cooldownDays) return no('cooldown');
          if (army.at!==moving.at) return no('commitment');
          q.raid=FB.boundedPillageQuote(s,army,t.countyId,policy.raid,commander);
          if (!q.raid || r.food+q.raid.food>1000000000000) return no('food');
        }
      }
    } else if (action === 'hire_answer') {
      q.contract=Q.contract(s,t.contractId);
      var hire=p.extractionPolicy && p.extractionPolicy.hire;
      if (!q.contract || !hire || hire.templateIds.indexOf(q.contract.templateId)<0 || typeof t.accept!=='boolean' ||
          q.contract.status!=='offered' || q.contract.federateRealmId!==rid || ar!==q.contract.patronRealmId ||
          q.contract.settlementCountyIds.length || q.contract.settlementAwards.length ||
          q.contract.approvals[rid]===undefined || q.contract.succession.patron!==FB.realmRulerGeneration(s,ar) ||
          q.contract.succession.federate!==FB.realmRulerGeneration(s,rid) ||
          t.signature!==M.contractTerms(s,t.contractId).signature || !Q.contractQuote(s,q.contract).allowed) return no('partner');
      if (t.accept) {
        if (q.contract.initialPay && !M.receiptCapacity(s,rid)) return no('capacity');
        q.partnerConsent=Q.consent(s,request.actor,'treaty',{externalRealmId:rid,kind:'service',price:q.contract.initialPay || 0});
        if (!q.partnerConsent.allowed) return no('partner');
        q.cost=q.contract.initialPay || 0;
        if (FB.treasuryAvailable(s,ar)<q.cost+q.contract.payPerSeason) return no('funds');
      }
    } else if (action === 'offer') {
      if (!leader || (t.programStepId!==undefined && FB.expeditionPrograms.corridorStep(s,rid,t.programStepId) ?
          !FB.expeditionPrograms.corridorOffer(s,rid,t) : r.agreements.length >= p.maxAgreements) || !s.realms[t.partnerId] || !s.realms[t.partnerId].alive ||
          t.partnerId === rid || ['access','tribute','protection'].indexOf(t.kind) < 0 ||
          !whole(t.price) || !whole(t.duration) || !t.duration || t.duration > 1440 ||
          !decision(s, rid, 'agreement', t) || FB.isRealmAtWar(s, rid)) return no('withheld');
      if (t.programStepId!==undefined) {
        q.accessOrigin=FB.expeditionPrograms && FB.expeditionPrograms.accessOrigin(s,rid,t);
        if (!q.accessOrigin) return no('partner');
      }
      if (t.kind === 'access' && (!Array.isArray(t.countyIds) || !t.countyIds.length || t.countyIds.length > 16 ||
          !whole(t.capacity) || !t.capacity || typeof t.allowRecruit !== 'boolean' || t.countyIds.some(function (pid, i) {
            return t.countyIds.indexOf(pid) !== i || !accessControl(s, t.partnerId, pid) ||
              t.capacity + allocated(s, pid) > capacity(s, pid);
          }))) return no('capacity');
      if (t.kind !== 'access' && (!whole(t.levy) || t.levy > (army && army.men || 0))) return no('following');
      if (t.kind==='protection' && (!t.levy || t.levy + M.agreements(s,rid).filter(function (a) {return a.kind==='protection' && a.status==='active' && a.endTurn>s.turn;})
          .reduce(function (n,a) {return n+a.levy;},0) > (army && army.men || 0))) return no('following');
    } else if (action === 'accept' || action === 'decline') {
      var a = M.agreements(s,rid).filter(function (a) { return a.id === t.agreementId; })[0];
      if (!a || a.status !== 'offered' || a.endTurn <= s.turn || ar !== a.partnerId ||
          FB.realmRulerGeneration(s, rid) !== a.generations[0] || FB.realmRulerGeneration(s, a.partnerId) !== a.generations[1] ||
          FB.armiesHostile(s, { realm:rid }, { realm:a.partnerId })) return no('partner');
      if (a.accessOrigin && (!FB.expeditionPrograms.accessCurrent(s,rid,a) ||
          !FB.expeditionPrograms.corridorResponseAllowed(s,rid,a))) return no('partner');
      if (action==='decline') {
        if (!a.accessOrigin && !a.extraction && a.kind!=='access') return no('operation');
        return allow();
      }
      var partnerTerms = Object.assign({},a,{externalRealmId:rid,
        agreementPrice:a.price,price:a.kind === 'protection' || a.extraction ? a.price : 0});
      // This is the reviewed treaty transaction. Civic partners must approve
      // its actual burden through their executive and constituency.
      q.partnerConsent = FB.civicGovernment && FB.civicGovernment.active(s,a.partnerId)
        ? FB.civicGovernment.decision(s,a.partnerId,'treaty',partnerTerms)
        : Q.consent(s,request.actor,'treaty',{externalRealmId:rid,kind:a.kind,allowRecruit:a.allowRecruit});
      if (!q.partnerConsent.allowed) return no('partner');
      if (a.extraction) {
        if (!extractionLocal(s,rid,a.extraction.countyId) || s.holder[a.extraction.countyId]!==a.partnerId) return no('partner');
        q.response=FB.aiDecisions.mobileDemandResponse(s,a.partnerId,rid,a);
      }
      if (a.kind === 'access' && a.countyIds.some(function (pid) {
        return !accessControl(s, a.partnerId, pid) || a.capacity + allocated(s, pid, a.id) > capacity(s, pid);
      })) return no('capacity');
      if(a.kind==='protection' && a.levy+M.agreements(s,rid).filter(function (b) {return b.kind==='protection' && b.status==='active' && b.endTurn>s.turn;})
          .reduce(function (n,b) {return n+b.levy;},0)>(army && army.men || 0)) return no('following');
      var payer = a.kind === 'protection' || a.extraction ? a.partnerId : rid;
      if (FB.treasuryAvailable(s, payer) < a.price) return no('funds');
      if (payer!==rid && a.price && !M.receiptCapacity(s,rid)) return no('capacity');
      q.cost = a.price; q.payer = payer;
    } else if (action === 'join') {
      var c = request.actor && s.chars[request.actor.id], access = activeAccess(s, rid, t.countyId);
      if (!availablePerson(s,c) || request.actor.kind!=='character' || FB.isReigningRealmRuler(s,c) ||
          s.date.year - c.born < p.minAge || location(s, request.actor) !== moving.at ||
          t.countyId !== moving.at || r.members.length >= p.maxMembers || r.members.some(function (a) { return a.principal.id === c.id; }) ||
          !(s.owner[t.countyId] === rid && s.holder[t.countyId] === rid || access && access.allowRecruit)) return no('principal');
      q.transfer = FB.populationPoolQuote(s, t.countyId, [], t.count, -1);
      if (!q.transfer || t.count > 1000) return no('population');
    } else if (action === 'replace_member') {
      var replacement = s.chars[t.candidateId], former = m && s.chars[m.principal.id];
      var recovery = !M.members(s,rid).length && request.actor && request.actor.kind==='character' && request.actor.id===t.candidateId;
      if (!(leader || recovery) || !m || former && !former.dead || !availablePerson(s,replacement) ||
          s.date.year - replacement.born < p.minAge || replacement.homeProvinceId !== moving.at ||
          FB.isReigningRealmRuler(s,replacement) || FB.skillSnapshot(s,replacement,'dip')<3 ||
          r.members.some(function (a) { return a.principal.id === replacement.id; })) return no('principal');
    } else if (action === 'leave') {
      if (!am || !m || am.id !== m.id || (captainLeave ? captainLeave.deployed : deployed(s, rid, m.id)) || committed(s, rid) ||
          !safe(s, rid, t.countyId) || t.countyId !== moving.at) return no('commitment');
      var pool = copy(m.civilians); add(pool, m.reserve);
      var campPeople = sum(pool);
      // The captain's column leaves with him: its fighters join the same conserved transfer.
      if (captainLeave) add(pool, captainLeave.roster);
      q.transfer = sum(pool) ? FB.populationPoolQuote(s, t.countyId, pool, sum(pool), 1) : null;
      if (sum(pool) && !q.transfer) return no('population');
      if (!FB.marketProvisionSnapshot(s,t.countyId)) return no('food');
      q.foodTransfer = M.total(s,rid) ? r.food*campPeople/M.total(s,rid) : r.members.length===1 ? r.food : 0;
      if (captainLeave) q.column = {columnId:captainLeave.columnId,hostId:captainLeave.hostId,men:captainLeave.men,food:captainLeave.food};
    } else if (action === 'land') {
      if (!leader || !army || !army.men || moving.sponsorship || moving.choice || army.at!==moving.at || army.moveLeft>0 || t.countyId!==moving.at ||
          s.owner[t.countyId]!==moving.patronRealmId || s.holder[t.countyId]!==moving.patronRealmId ||
          committed(s,rid) || FB.isRealmAtWar(s,rid) || !decision(s,rid,'land',t)) return no('award');
    } else if (action === 'contract') {
      q.contract=Q.contract(s,t.contractId);
      if (!leader || !q.contract || q.contract.status!=='offered' ||
          [q.contract.patronRealmId,q.contract.federateRealmId].indexOf(rid)<0 ||
          JSON.stringify(M.contractTerms(s,t.contractId))!==JSON.stringify(t) || !decision(s,rid,'contract',t) ||
          q.contract.approvals[rid]!==undefined || !Q.contractQuote(s,s.authority.contracts.filter(function (c) {return c.id===t.contractId;})[0]).allowed ||
          q.contract.succession.patron!==FB.realmRulerGeneration(s,q.contract.patronRealmId) ||
          q.contract.succession.federate!==FB.realmRulerGeneration(s,q.contract.federateRealmId)) return no('partner');
      q.cost=q.contract.patronRealmId===rid && q.contract.initialPaidTurn===undefined ? q.contract.initialPay || 0 : 0;
      var other=q.contract.patronRealmId===rid ? q.contract.federateRealmId : q.contract.patronRealmId;
      if (q.contract.initialPay && q.contract.initialPaidTurn===undefined && q.contract.approvals[other]!==undefined &&
          !M.receiptCapacity(s,q.contract.federateRealmId)) return no('capacity');
      if (FB.treasuryAvailable(s,rid)<q.cost) return no('funds');
    } else if (action === 'settle') {
      if (!leader || !moving || !whole(t.count) || !t.count || typeof t.final !== 'boolean' ||
          !decision(s, rid, 'settle', t) || committed(s, rid, moving.contractId && moving.choice === 'land' ? moving.contractId : null) || FB.isRealmAtWar(s, rid) ||
          t.countyId !== moving.at || army && army.moveLeft > 0) return no('withheld');
      q.award = G.strategy('territory', 'non_territorial').settlement(s, rid, { migrationId:moving.id });
      if (!(s.owner[t.countyId] === rid && s.holder[t.countyId] === rid) &&
          !(q.award && q.award.provinceId === t.countyId)) return no('award');
      if (!t.final && t.count >= civilians(r) || t.final && t.count !== M.total(s, rid)) return no('population');
      var settling = []; r.members.forEach(function (a) { add(settling, a.civilians); if (t.final) add(settling, a.reserve); });
      if (t.final && army) add(settling, army.mobileRoster);
      q.transfer = FB.populationPoolQuote(s, t.countyId, settling, t.count, 1);
      if (!q.transfer) return no('population');
      if (!FB.marketProvisionSnapshot(s,t.countyId)) return no('food');
      q.foodTransfer = t.final ? r.food + (army && army.mobileFood || 0) : r.food * t.count / M.total(s,rid);
    } else if (action === 'work') {
      var worker = request.actor && s.chars[request.actor.id];
      if (!availablePerson(s,worker) || request.actor.kind!=='character' || location(s, request.actor) !== moving.at ||
          p.regions.length && p.regions.indexOf(moving.at) < 0 ||
          s.date.year - worker.born < 16 || r.worked[worker.id] === s.turn) return no('principal');
      if (Object.keys(r.worked).length >= 64 && r.worked[worker.id] === undefined) return no('capacity');
      q.cost = 0.2;
      if (FB.treasuryAvailable(s, rid) < q.cost) return no('funds');
      if(r.food<1) return no('food');
    } else if (action === 'trade') {
      if (!leader || !safe(s, rid, t.countyId) || t.countyId !== moving.at || !whole(t.count) || !t.count ||
          ['buy','sell'].indexOf(t.direction) < 0) return no('access');
      var stock = FB.marketProvisionSnapshot(s, t.countyId);
      if (!stock || t.direction === 'buy' && t.count > stock.stock || t.direction === 'sell' && t.count > r.food) return no('food');
      q.cost = t.count * stock.price * 0.1125;
      q.payer = t.direction === 'buy' ? rid : s.owner[t.countyId];
      if (s.owner[t.countyId]===rid) q.cost=0;
      if (FB.treasuryAvailable(s, q.payer) < q.cost) return no('funds');
    } else if (action === 'war') {
      if (!leader || !army || !army.men || committed(s,rid) || !decision(s,rid,'war',t) ||
          !Array.isArray(t.causes) || t.causes.length!==1 || !keys(t.causes[0],['type','target','enemy']) || t.causes[0].type!=='aggression') return no('withheld');
      q.declaration = FB.warDeclarationPreview(s,rid,t.causes,{frontier:[moving.at]});
      if (!q.declaration.valid || q.declaration.unlawful) return no('award');
    } else if (action === 'peace') {
      q.war = copy(FB.ordinaryWarById(s,t.warId) || null);
      if (!leader || !q.war || [q.war.attacker,q.war.defender].indexOf(rid)<0 || !decision(s,rid,'treaty',t)) return no('withheld');
    } else if (protectionService(action)) {
      var service = M.agreements(s,rid).filter(function (a) {return a.id===t.agreementId && a.kind==='protection' && a.status==='active' && a.endTurn>s.turn;})[0];
      q.war = copy(FB.ordinaryWarById(s,t.warId) || null);
      if (!leader || !service || !q.war || !army || army.men<service.levy || FB.isRealmAtWar(s,rid) ||
          [q.war.attacker,q.war.defender].indexOf(service.partnerId)<0) return no('commitment');
    } else return no('operation');
    return allow();
  };
  function next(r, prefix) {
    var id;
    do {r.serial++;id=prefix+r.serial;} while(r.members.concat(r.agreements).some(function (row) {return row.id===id;}) || r.agreements.some(function (row) {
      return row.kind==='corridor' && row.receipts.some(function (a) {return a && a.id===id;});
    }));
    return id;
  }
  function install(s, rid, cid) {
    var r = M.row(s, rid), c = s.chars[cid], realm = s.realms[rid];
    var formerId = r.leaderId;
    r.leaderId = cid; r.selection = null; r.decision = null;
    realm.ruler = { name:c.name, sex:c.sex, born:c.born, age:s.date.year - c.born, culture:c.culture, religion:c.religion,
      mar:FB.skillSnapshot(s,c,'mar'),trait:c.traits && c.traits[0] || null,
      personality:'cautious', generation:FB.realmRulerGeneration(s, rid) + 1 };
    var migration = M.migration(s, rid);
    if (migration && !(M.separatePartyMember && M.separatePartyMember(s,rid,cid)) && migration.courtIds.indexOf(cid) < 0) migration.courtIds.push(cid);
    /* The player's heir who takes over the following of a rank held without
       land keeps that rank for life (FB.station.personalRank). */
    var held = s.player && s.player.landlessRank;
    if (held && held.realmId === rid && cid === s.player.charId) held.charId = cid;
    G.invalidate(); FB.invalidateRealmCache();
    if (formerId !== cid) FB.publishEventMoment(s,'coalition_leader_selected',{
      realmId:rid,characterId:cid,formerCharacterId:formerId || null});
  }
  M.installLeader = install;
  function newHost(s, rid) {
    var m = M.migration(s, rid), a = { id:m.hostId, realm:rid, at:m.at, from:m.at,
      men:0, size:0, units:{}, supply:0, path:[], goal:null, moveLeft:0,
      warId:null, migrationId:m.id, mobileFollowing:true, mobileCourt:false, mobileFood:0, mobileRoster:[] };
    FB.hostUnits(a);
    s.armies.push(a); return a;
  }
  function returnHost(s, army) {
    if (M.row(s,army.realm).camps) {M.campReturnHost(s,army);return;}
    M.row(s,army.realm).food += army.mobileFood || 0; army.mobileFood=0;
    (army.mobileRoster || []).forEach(function (c) {
      var m = member(s, army.realm, c.memberId);
      if (m) add(m.reserve, [c]);
    });
    army.mobileRoster = []; army.men = 0; army.units = {};
  }
  function depart(s, rid, m, pool, quote) {
    var r = M.row(s, rid), n = sum(pool);
    if (quote && !FB.populationPoolApply(s, pool, quote)) return false;
    r.accounting.settled += n;
    r.members.splice(r.members.indexOf(m), 1);
    if (r.leaderId === m.principal.id) {
      r.leaderId = null; r.selection = r.command ? null : { votes:{} };
      if (r.command) r.command.status='vacant';
    }
    if (r.selection) delete r.selection.votes[m.id];
    if (r.selection) r.selection.votes = {};
    var moving = M.migration(s,rid);
    if (r.members.length) moving.courtIds = moving.courtIds.filter(function (cid) {return cid !== m.principal.id;});
    if (!r.members.length) {r.status='dispersed';moving.status='failed';moving.failureReason='following_left';FB.markRealmDead(s,rid);}
    r.decision = null;
    FB.publishEventMoment(s,'coalition_member_departed',{realmId:rid,memberId:m.id,characterId:m.principal.id});
    return true;
  }
  /* A pledge, an assent or a proposal reads only its reviewed terms, and they
     are given daily, so a quote that S.commitSource has just made is not made
     again. */
  M.apply = function (s, request, reviewed, current) {
    var made = current === true && takenAsReviewed(reviewed.action);
    var q = made ? reviewed : M.quote(s, request);
    if (!q.allowed || !made && JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    var rid = q.realmId, r = M.row(s, rid), t = q.terms, m = member(s, rid, t.memberId), moving = M.migration(s, rid), army = M.host(s, rid);
    var principal={characterId:M.leader(s,rid) && M.leader(s,rid).id,generation:FB.realmRulerGeneration(s,rid)};
    var previousJourney=r.round && r.round.journey;
    if (q.action === 'round') {
      if (q.round.path.length) {
        if (!order(s,army,q.round.countyId)) return false;
        army.mobileCourt=true;
        FB.delayArmyLeg(s,army,q.round.delayDays);
        r.food-=q.round.food;
        r.round.journey={groundId:t.groundId,countyId:q.round.countyId,origin:moving.at,
          hostId:army.id,actorId:principal.characterId,generation:principal.generation,
          departureTurn:s.turn,status:'moving',arrivalTurn:null};
      }
      r.round.lastChoice={groundId:t.groundId,turn:s.turn};
      r.round.reviewedSeason=s.date.year*4+s.date.season;
    } else if (q.action === 'distribute') {
      var distribution=q.distribution;
      if (distribution.gold && !FB.treasurySpend(s,rid,distribution.gold)) return false;
      r.food-=distribution.food;
      distribution.rows.forEach(function (part) {
        var recipient=member(s,rid,part.memberId);
        if (part.gold) {
          if (part.characterId===s.player.charId) s.player.gold+=part.gold;
          else s.chars[part.characterId].gold=(s.chars[part.characterId].gold || 0)+part.gold;
        }
        recipient.support=part.support;
        if (part.gold || part.food) recipient.lastGainTurn=s.turn;
      });
      r.cohesion.receipts=r.cohesion.receipts.filter(function (a) {return a.id!==t.receiptId;});
      r.cohesion.lastDistribution={receipt:copy(distribution.receipt),mode:t.mode,rows:copy(distribution.rows),turn:s.turn,principal:principal};
    } else if (q.action === 'pledge') { m.pledge = t.pledge; m.allegiance = t.allegiance; r.decision = null; if (r.selection) delete r.selection.votes[m.id]; }
    else if (q.action === 'support') r.selection.votes[actorMember(s, rid, request.actor).id] = t.candidateId;
    else if (q.action === 'select') install(s, rid, t.candidateId);
    else if (q.action === 'propose') r.decision = { operation:t.operation, terms:copy(t.proposal), approvals:{} };
    else if (q.action === 'assent') {
      var id = actorMember(s, rid, request.actor).id;
      if (t.assent) r.decision.approvals[id] = request.actor.id; else delete r.decision.approvals[id];
    } else if (q.action === 'recruit') {
      if (!FB.treasurySpend(s, rid, q.cost)) return false;
      if (!army) army = newHost(s, rid);
      q.plan.forEach(function (part) {
        var a = member(s, rid, part.memberId), returning = take(a.reserve, part.count);
        var cohorts = returning.concat(take(a.civilians, part.count - sum(returning)));
        cohorts.forEach(function (c) {
          var existing = army.mobileRoster.filter(function (v) { return v.memberId === a.id && v.culture === c.culture && v.religion === c.religion; })[0];
          if (existing) existing.count += c.count; else army.mobileRoster.push(Object.assign({ memberId:a.id }, c));
        });
      });
      army.men += t.count; army.size = Math.max(army.size, army.men); army.units[t.unitId] = (army.units[t.unitId] || 0) + t.count;
      army.supply=FB.clamp((army.mobileFood || 0)/Math.max(0.01,hostCapacity(army,M.profile(s,rid)))*100,0,100);
      delete r.defeatKey;
    } else if (q.action === 'demuster') { returnHost(s, army); army.mobileFollowing = false; FB.disbandArmy(s, army); }
    else if (q.action === 'move' || q.action === 'march') {
      /* The reviewed path checks the requested court mode, rather than the
         previous march's mode. The ordinary planner still owns the order. */
      if (!order(s, army, t.countyId)) return false;
      army.mobileCourt = q.action==='move';
    }
    else if (q.action === 'extract') {
      if (t.kind==='raid') {
        if (!FB.commitBoundedPillage(s,army,t.countyId,M.profile(s,rid).extractionPolicy.raid,M.leader(s,rid),q.raid)) return false;
        r.lastRaidTurn=s.turn;
        r.lastRaid.principal=principal;
        M.cohesionBattle(s,[army],q.raid.success);
        M.recordReceipt(s,rid,'raid',String(r.lastRaidTurn),q.raid.gold,q.raid.food);
      } else if (t.kind==='hire') {
        var hired=FB.authorityOfferContractTemplate(s,t.templateId,q.serviceTerms);
        if (!hired) return false;
        // This exact coalition review supplies its consent. The patron still
        // answers through the ordinary contract owner, including payment.
        if (!consentContract(s,hired.id,rid)) return false;
      } else {
        r.agreements.push(Object.assign(copy(q.offer),{id:next(r,'agreement_'),status:'offered',
          startTurn:s.turn,endTurn:s.turn+t.duration,harvestPeriod:-1,
          generations:[FB.realmRulerGeneration(s,rid),FB.realmRulerGeneration(s,q.offer.partnerId)]}));
      }
      r.decision=null;
    }
    else if (q.action === 'hire_answer') {
      if (!(t.accept ? FB.authorityConsentContract(s,t.contractId,q.contract.patronRealmId) :
          releaseContract(s,t.contractId,q.contract.patronRealmId))) return false;
    }
    else if (q.action === 'offer') {
      if (t.programStepId!==undefined && !FB.expeditionPrograms.recordingAccess(s)) return false;
      var receipt=Object.assign(copy(t), { id:next(r, 'agreement_'), status:'offered',
        startTurn:s.turn, endTurn:s.turn + t.duration, harvestPeriod:-1,
        generations:[FB.realmRulerGeneration(s, rid), FB.realmRulerGeneration(s, t.partnerId)] },
        q.accessOrigin ? {accessOrigin:copy(q.accessOrigin)} : {});
      if (t.programStepId!==undefined && FB.expeditionPrograms.corridorStep(s,rid,t.programStepId)) {
        if (!FB.expeditionPrograms.storeCorridorReceipt(s,rid,receipt)) return false;
      } else r.agreements.push(receipt);
      r.decision = null;
    } else if (q.action === 'decline') {
      var declined=M.agreement(s,rid,t.agreementId);declined.status='ended';
      if (FB.expeditionPrograms) FB.expeditionPrograms.recordCorridorResponse(s,rid,declined);
    } else if (q.action === 'accept') {
      var a = M.agreements(s,rid).filter(function (a) { return a.id === t.agreementId; })[0], to = q.payer === rid ? a.partnerId : rid;
      if (!FB.treasuryTransfer(s, q.payer, to, a.price)) return false;
      a.status = 'active'; a.startTurn = s.turn; a.endTurn = s.turn + a.duration;
      if (a.extraction) {a.extraction.paidTurn=s.turn;a.extraction.principal=principal;}
      if (to===rid) M.recordReceipt(s,rid,'agreement',a.id,a.price,0);
      if (FB.expeditionPrograms) FB.expeditionPrograms.recordCorridorResponse(s,rid,a);
    } else if (q.action === 'join') {
      var joined = [];
      if (!FB.populationPoolApply(s, joined, q.transfer)) return false;
      r.accounting.arrivals += t.count;
      r.members.push(cohesionMember(M.profile(s,rid),{ id:next(r, 'member_'), principal:copy(request.actor), scope:Q.realmReference(rid),
        basis:'following', continuity:'member', weight:1, pledge:0, allegiance:true, civilians:joined, reserve:[] },s.turn));
      if (moving.courtIds.indexOf(request.actor.id) < 0) moving.courtIds.push(request.actor.id); r.decision = null;
    } else if (q.action === 'replace_member') {
      var formerId=m.principal.id;
      m.principal = {kind:'character', id:t.candidateId};
      moving.courtIds=moving.courtIds.filter(function (cid) {return cid!==formerId;});
      if (moving.courtIds.indexOf(t.candidateId) < 0) moving.courtIds.push(t.candidateId);
      r.decision = null; if (r.selection) r.selection.votes = {};
    } else if (q.action === 'leave') {
      var leaving = copy(m.civilians); add(leaving, m.reserve);
      var departing = q.column && (s.armies || []).filter(function (a) { return a.id === q.column.hostId; })[0];
      if (q.column && !departing) return false;
      if (departing) add(leaving, departing.mobileRoster);
      if (!depart(s, rid, m, leaving, q.transfer)) return false;
      // The column's carried food goes to the same market as the camp share; its host retires empty.
      var delivered = q.foodTransfer + (departing ? departing.mobileFood || 0 : 0);
      if (departing) M.captainDeparted(s, rid, q.column.columnId, departing);
      FB.marketDeliverStock(s,t.countyId,'provisions',delivered); r.food-=q.foodTransfer;
    } else if (q.action === 'land') {
      var target=moving.target;moving.target=t.countyId;
      if (!FB.federateRequest(s,moving.id,'land')) {moving.target=target;return false;}
      r.decision=null;
    } else if (q.action === 'contract') {
      if (!FB.authorityConsentContract(s,t.contractId,rid)) return false;
      r.decision=null;
    } else if (q.action === 'settle') {
      var settlingLeader=t.final ? M.leader(s,rid) : null;
      /* Claim review is resolved before a people transfer. The shared county
         owner transaction remains the only sovereignty mutation. */
      if (!moving.session || moving.session.assets[0].id !== t.countyId) {
        var session = FB.settlement.create({kind:'federate_migration', seats:moving.sponsorship ? [rid] : [moving.patronRealmId, rid],
          assets:[{id:t.countyId, kind:'county', land:true}], claims:[{asset:t.countyId, claimant:rid,
            beneficiary:Q.realmReference(rid), basis:{contribution:1,vow:1,occupation:1,right:1,support:1,office:1}}]});
        while (session.status === 'open') if (!FB.settlement.act(s, session, 'acquiesce')) return false;
        if (!session.awards.some(function (a) { return a.asset === t.countyId && a.claimant === rid; })) return false;
        moving.session = session;
      }
      if (s.owner[t.countyId] !== rid) FB.transferProvince(s, t.countyId, rid);
      s.holder[t.countyId] = rid;
      moving.target = t.countyId;
      var settling = [];
      r.members.forEach(function (a) { add(settling, a.civilians); if (t.final) add(settling, a.reserve); });
      if (t.final && army) add(settling, army.mobileRoster);
      /* Ownership changes do not alter population signatures. */
      if (!FB.populationPoolApply(s, settling, q.transfer)) return false;
      if (t.final) r.members.forEach(function (a) {a.civilians=[];a.reserve=[];});
      else takeCohorts(r.members.map(function (a) {return a.civilians;}),q.transfer.cohorts);
      r.accounting.settled += t.count; r.decision = null;
      FB.marketDeliverStock(s,t.countyId,'provisions',q.foodTransfer);
      r.food=Math.max(0,r.food-q.foodTransfer);
      if (moving.contractId && moving.choice === 'land') {
        var deal = s.authority.contracts.filter(function (c) { return c.id === moving.contractId; })[0];
        if (deal && (deal.fulfilledCountyIds || []).indexOf(t.countyId) < 0) deal.fulfilledCountyIds = (deal.fulfilledCountyIds || []).concat(t.countyId);
      }
      if (t.final) {
        if (army) { army.mobileRoster = []; army.mobileFood=0; army.men = 0; army.units = {}; army.mobileFollowing = false; FB.disbandArmy(s, army); }
        r.status = 'settled'; moving.status = 'settled'; moving.settledTurn = s.turn;
        moving.target = t.countyId;
        var leader = settlingLeader;
        FB.authoritySetGovernment(s, rid, moving.settlementForm, { mobileCommit:true });
        s.realms[rid].nonTerritorial = false; s.realms[rid].capital = t.countyId;
        if (leader) FB.assignRealmRulerCharacter(s, rid, leader.id, {replaceAuthored:true});
        M.agreements(s,rid).forEach(function (a) { a.status = 'ended'; });
        if (moving.contractId) releaseContract(s,moving.contractId,rid);
        if (leader && leader.id===s.player.charId && FB.absorbRealm(s,rid,leader)) FB.authoritySetGovernment(s,'player',moving.settlementForm);
      }
      r.lastSettlement={schema:1,turn:s.turn,countyId:t.countyId,count:t.count,final:t.final,principal:principal};
    } else if (q.action === 'work') {
      if (!FB.treasurySpend(s, rid, q.cost)) return false;
      if(request.actor.id===s.player.charId) s.player.gold += q.cost;
      else s.chars[request.actor.id].gold=(s.chars[request.actor.id].gold || 0)+q.cost;
      r.food -= 1; r.worked[request.actor.id] = s.turn;
    } else if (q.action === 'trade') {
      var countyOwner = s.owner[t.countyId], payee = q.payer === rid ? countyOwner : rid;
      if (q.payer!==payee && !FB.treasuryTransfer(s, q.payer, payee, q.cost)) return false;
      if (t.direction === 'buy') { FB.marketWithdrawProvisions(s, t.countyId, t.count); r.food += t.count; }
      else { FB.marketDeliverStock(s, t.countyId, 'provisions', t.count); r.food -= t.count; }
    } else if (q.action === 'war') {
      var cause = t.causes[0], war = FB.registerOrdinaryWar(s,rid,{enemy:cause.enemy,target:cause.target,casus:cause,objectives:t.causes,legacy:false});
      if (!war) return false;
      army.warId=war.id; army.mobileCourt=false; FB.orderArmy(s,army,cause.target); r.decision=null;
    } else if (q.action === 'peace') {
      if (!FB.settleOrdinaryWar(s,t.warId,'white_peace')) return false;
      r.decision=null;
    } else if (protectionService(q.action)) {
      var service = M.agreements(s,rid).filter(function (a) {return a.id===t.agreementId;})[0];
      var enemy = q.war.attacker===service.partnerId ? q.war.defender : q.war.attacker;
      var war = FB.registerOrdinaryWar(s,rid,{enemy:enemy,defending:true,target:q.war.target,legacy:false,
        casus:{type:'protection',target:q.war.target},objectives:[{type:'aggression',target:q.war.target}]});
      if (!war) return false;
      army.warId=war.id;army.mobileCourt=false;
      FB.orderArmy(s,army,s.realms[service.partnerId].capital);
    }
    if (previousJourney && previousJourney.status==='moving' &&
        ['round','move','march','demuster','settle','war','service'].indexOf(q.action)>=0) previousJourney.status='interrupted';
    r.revision++; G.invalidate();
    if (q.action === 'join') {
      var added = r.members[r.members.length - 1];
      FB.publishEventMoment(s,'coalition_member_joined',{realmId:rid,memberId:added.id,characterId:added.principal.id});
    }
    if (q.action === 'leave') M.restorePlayerCourt(s);
    if (['select','settle','offer','accept','decline','extract','join','leave'].indexOf(q.action)>=0) FB.news(s,FB.msg('news.mobile.decision',
      '{realm} records a coalition decision at {province}. Its mobile following now numbers {count}.',
      {realm:FB.realmNameParam(s,rid),province:FB.world.byId[moving.at].name,count:M.total(s,rid)}));
    if (FB.stories) FB.stories.observe(s,'coalition_leadership');
    return true;
  };
  S.registerSource('coalition_leadership', { quote:M.quote, apply:M.apply });
  M.review = function (s, request) { return S.reviewSource(s, 'coalition_leadership', request); };
  M.commit = function (s, reviewed) { return S.commitSource(s, reviewed); };

  /* Authored openings resolve after bookmark actors exist. Planning never
     materializes a person, spends a UID or repairs a live technology record. */
  M.openingPlan = function (s, d) {
    var t=d.mobile, p=t && FBDATA.mobileProfiles[t.profileId], o=t && t.opening;
    var plan={allowed:false,bindings:[],units:{},muster:[]}, used=Object.create(null);
    if (!p || !o || !s.realms[d.id] || !s.realms[d.id].alive || !M.active(s,d.id)) return plan;
    var bm=FB.campaignBookmark(s), realms={};
    (bm.realms || []).forEach(function (r) {realms[r.id]=r;});
    if (M.definitionFaults(d,G.forRealm(s,d.id).id,bm.provinces,realms,null,bm).length ||
        !M.independent(t) && (!s.realms[t.patronRealmId] || !s.realms[t.patronRealmId].alive) ||
        !s.owner[t.origin] || !s.owner[t.target] || FB.realmTerritory(s,d.id).length ||
        M.independent(t) && !t.command && !!s.realms[d.id].liege ||
        (s.armies || []).some(function (a) {return a.id==='following_'+d.id;}) ||
        (s.authority.migrations || []).some(function (m) {return m.realmId===d.id && m.status!=='settled' && m.status!=='failed';})) return plan;
    var declared=realms[d.id], original=declared && declared.mobile && declared.mobile.opening;
    var reserved=o.reserves!==undefined || original && original.reserves!==undefined;
    if (M.independent(t) || reserved) {
      if (!declared || JSON.stringify(d.mobile)!==JSON.stringify(declared.mobile)) return plan;
      // Immediate openings bind at creation. Deferred preparations authorize and pay on a later turn.
      if (s.turn!==0 && (reserved || t.preparationId===undefined)) return plan;
    }
    var occupied={};
    Object.keys(s.authority.governments).forEach(function (rid) {
      var row=M.row(s,rid);
      if (row && row.status==='active') row.members.forEach(function (m) {occupied[m.principal.id]=true;});
    });
    for (var binding of o.principals) {
      var ref=binding.person, c=FB.bookmarkActor(s,ref.actorId);
      var memberDef=p.members.filter(function (m) {return m.id===binding.memberId;})[0];
      var landed=M.landedOpeningMatches && M.landedOpeningMatches(s,d,binding,c);
      if (!availablePerson(s,c) || s.date.year-c.born<p.minAge ||
          location(s,{kind:'character',id:c.id})!==t.origin && !landed &&
            !(M.guardedOpeningBinding && M.guardedOpeningBinding(d,binding)) ||
          used[c.id] || occupied[c.id] ||
          ref.kind==='realm_ruler' && !landed && (FB.realmRulerGeneration(s,d.id)!==ref.generation ||
            c.name!==s.realms[d.id].ruler.name || c.born!==s.realms[d.id].ruler.born ||
            c.sex!==s.realms[d.id].ruler.sex || c.culture!==s.realms[d.id].ruler.culture || c.religion!==d.religion) ||
          FB.isReigningRealmRuler(s,c) && FB.realmIdForRulerCharacter(s,c)!==d.id && !landed) return plan;
      used[c.id]=true;
      plan.bindings.push({memberId:memberDef.id,characterId:c.id,person:copy(ref)});
    }
    var leader=plan.bindings.filter(function (b) {return b.memberId===o.leaderMemberId;})[0];
    var gates=Object.assign({},s,{realmTech:planningTechnologies(s,d.id,true),realmTechMigration:2,realms:Object.assign({},s.realms)});
    gates.realms[d.id]=Object.assign({},s.realms[d.id],{ruler:Object.assign({},s.realms[d.id].ruler,
      {culture:s.chars[leader.characterId].culture})});
    for (var row of o.muster) {
      if (!FB.unitClassUnlocked(gates,row.unitId,d.id)) return plan;
      plan.units[row.unitId]=(plan.units[row.unitId] || 0)+row.count;
      plan.muster.push(copy(row));
    }
    if (o.reserves!==undefined) {
      plan.reserves=copy(o.reserves);
    }
    plan.allowed=true;
    return plan;
  };
  /* Shared physical constructor. Callers preflight and own every source and payment. */
  M.formFollowing = function (s,d,plan,pools,food,fieldFood) {
    var p = FBDATA.mobileProfiles[d.mobile.profileId], g = s.authority.governments[d.id] ||
      (s.authority.governments[d.id]={formId:G.forRealm(s,d.id).id,sinceTurn:s.turn});
    if (!p || !M.active(s, d.id)) throw new Error('Invalid mobile opening');
    M.resetDayRows();
    var r = g.mobile = {schema:plan ? 2 : 1,profileId:d.mobile.profileId,migrationId:null,status:'active',serial:0,revision:0,
      leaderId:null,selection:null,decision:null,food:food,lastDay:s.turn,worked:{},agreements:[],
      accounting:{initial:0,arrivals:0,dead:0,settled:0,dispersed:0},members:[]};
    if (p.cohesionPolicy) r.cohesion={schema:1,scarcityDays:0,lastPeriod:Math.floor(s.turn/90),receipts:[]};
    if (p.seasonalRound) r.round={schema:1,reviewedSeason:-1,lastChoice:null};
    if (plan) r.openingBindings=copy(plan.bindings);
    if (M.initializeGuard) M.initializeGuard(s,d,plan);
    p.members.forEach(function (a) {
      var bound=plan && plan.bindings.filter(function (b) {return b.memberId===a.id;})[0];
      var c = bound ? s.chars[bound.characterId] : FB.makeCharacter(s, {sex:'m',culture:d.culture,religion:d.religion,born:s.date.year - 30,
        quality:1,station:1,traitsN:1});
      if (!bound) c.homeProvinceId = d.mobile.origin;
      r.members.push({id:a.id,principal:{kind:'character',id:c.id},scope:Q.realmReference(d.id),basis:'following',
        continuity:'member',weight:a.weight,pledge:a.pledge,allegiance:true,
        civilians:pools ? copy(pools[a.id]) : [{culture:d.culture,religion:d.religion,count:a.population}],reserve:[]});
      cohesionMember(p,r.members[r.members.length-1],s.turn);
      if (pools) r.accounting.arrivals += a.population;
      else r.accounting.initial += a.population;
    });
    var leader=plan ? r.members.filter(function (m) {return m.id===d.mobile.opening.leaderMemberId;})[0] : r.members[0];
    var incumbent=plan && plan.bindings.filter(function (b) {return b.memberId===leader.id && b.person.kind==='realm_ruler';})[0];
    if (incumbent && incumbent.person.realmId===d.id) {r.leaderId=incumbent.characterId;G.invalidate();FB.invalidateRealmCache();}
    else install(s, d.id, leader.principal.id);
    if (d.mobile.command) M.initializeCommand(s,d);
    var units=plan ? copy(plan.units) : {};if (!plan) units[FB.unitRoleClass('levy_infantry')]=d.mobile.fighters;
    var migrationSpec = {realmId:d.id,patronRealmId:d.mobile.patronRealmId,
      origin:d.mobile.origin,target:d.mobile.target,hostId:'following_' + d.id,
      settlementForm:p.settlementForm,endTurn:s.turn + 10000000,men:d.mobile.fighters,units:units};
    if (d.mobile.sponsorship!==undefined) migrationSpec.sponsorship=copy(d.mobile.sponsorship);
    var migration = FB.federateBeginMigration(s, migrationSpec);
    if (!migration) throw new Error('Invalid mobile migration');
    r.migrationId = migration.id;
    var army = M.host(s, d.id); army.mobileFollowing = true; army.mobileCourt = false; army.mobileRoster = [];
    var capacity=hostCapacity(army,p);
    if (fieldFood!==undefined && (!whole(fieldFood) || fieldFood>food || fieldFood>capacity))
      throw new Error('Invalid field provision allocation');
    army.mobileFood=fieldFood===undefined ? Math.min(r.food,hostLoadTarget(s,army,p)) : fieldFood;r.food-=army.mobileFood;
    army.supply=capacity ? army.mobileFood/capacity*100 : 0;
    var muster=plan ? plan.muster : [{memberId:r.members[0].id,count:d.mobile.fighters}];
    muster.forEach(function (part) {
      var m=member(s,d.id,part.memberId), cohorts=take(m.civilians,part.count);
      cohorts.forEach(function (c) {
        var prior=army.mobileRoster.filter(function (v) {return v.memberId===m.id && v.culture===c.culture && v.religion===c.religion;})[0];
        if (prior) prior.count+=c.count;
        else army.mobileRoster.push(Object.assign({memberId:m.id},c));
      });
    });
    if (plan && plan.reserves!==undefined) {
      /* Resting people retain their exact source cohorts. No equipment,
         recruitment payment, second camp or additional host is supplied. */
      plan.reserves.forEach(function (part) {
        var m=member(s,d.id,part.memberId);
        add(m.reserve,take(m.civilians,part.count));
      });
      r.openingReserves={schema:1,allocations:copy(plan.reserves)};
    }
    M.migration(s, d.id).courtIds = r.members.map(function (a) { return a.principal.id; }).filter(function (cid) {
      return !(M.separatePartyMember && M.separatePartyMember(s,d.id,cid));
    });
    return M.row(s,d.id);
  };
  M.initialize = function (s, defs) {
    defs.forEach(function (d) {
      var t=d.mobile;
      if (t && !M.row(s,d.id) && !M.independent(t) &&
          (!s.realms[t.patronRealmId] || !s.realms[t.patronRealmId].alive))
        throw new Error(FB.T('A mobile opening requires its living patron.'));
      if (t && t.opening && t.opening.reserves!==undefined &&
          (t.preparationId!==undefined || t.civilianCamps!==undefined))
        throw new Error(FB.T('Invalid opening reserve partition.'));
    });
    defs=defs.filter(function (d) {return !d.mobile || d.mobile.preparationId===undefined;});
    var plans={}, people={}, hosted = M.hostedAccessPlan(s,defs);
    if (!hosted.allowed) throw new Error(FB.T('Invalid hosted opening access.'));
    defs.forEach(function (d) {
      if (!d.mobile || M.row(s,d.id)) return;
      if (d.mobile.opening===undefined) {
        if (d.mobile.command) throw new Error(FB.T('Invalid authored mobile command.'));
        return;
      }
      var plan=M.openingPlan(s,d);
      if (!plan.allowed || plan.bindings.some(function (b) {return people[b.characterId];}))
        throw new Error('Invalid authored mobile opening');
      plan.bindings.forEach(function (b) {people[b.characterId]=true;});
      plans[d.id]=plan;
    });
    defs.forEach(function (d) {
      if (!d.mobile || M.row(s, d.id)) return;
      var r=M.formFollowing(s,d,plans[d.id],null,d.mobile.food);
      FB.treasuryCredit(s, d.id, d.mobile.treasury);
      var grant = hosted.grants[d.id];
      if (grant) {
        grant.generations[0] = FB.realmRulerGeneration(s,d.id);
        r.agreements.push(grant);
        r.openingAccess = {schema:1, id:grant.id, startTurn:0, generations:grant.generations.slice()};
        if (hosted.authorities[d.id]) r.openingAccess.authority=copy(hosted.authorities[d.id]);
      }
    });
  };
  FB.mobileInitialize = function (s,defs) {
    M.initialize(s,defs.filter(function (d) {return !d.mobile || d.mobile.opening===undefined;}));
  };
  FB.mobileInitializeAuthored = function (s,defs) {
    M.initialize(s,defs.filter(function (d) {return d.mobile && d.mobile.opening!==undefined;}));
  };
  function enact(s, rid, action, terms, actor) {
    return enactReview(s, takenAsReviewed(action) ? 'none' : 'allowed', function () {
      return M.review(s, {realmId:rid,action:action,terms:terms || {},actor:actor || Q.realmReference(rid)});
    });
  }
  function enactReview(s, signed, make) {
    var review, before = signing;
    signing = signed;
    try { review = make(); } finally { signing = before; }
    if (!review || !review.review || !review.review.allowed) return false;
    S.markCurrent(review);
    try { return M.commit(s, review); } finally { S.markCurrent(null); }
  }
  function approvalAI(s, rid, operation, terms) {
    if (!FB.aiDecisions.willing(s,rid,'government',operation === 'settle' ? 'settlementWillingness' : 'agreementWillingness')) return false;
    if (M.row(s,rid).command) return decision(s,rid,operation,terms);
    if (!enact(s, rid, 'propose', {operation:operation,proposal:terms})) return false;
    M.members(s, rid).forEach(function (m) {
      if (m.principal.id !== s.player.charId && (m.allegiance || M.profile(s,rid).cohesionPolicy))
        enact(s, rid, 'assent', {assent:memberAssents(s,rid,m)}, m.principal);
    });
    return decision(s, rid, operation, terms);
  }
  M.answerDemandAI = function (s,rid,id) {
    var a=M.agreement(s,rid,id), partner=a && (a.partnerId==='player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s,a.partnerId));
    if (!a || !a.extraction || a.status!=='offered' || !availablePerson(s,partner) || partner.id===s.player.charId) return false;
    var response=FB.aiDecisions.mobileDemandResponse(s,a.partnerId,rid,a);
    var actor=Q.realmReference(a.partnerId), terms={agreementId:id};
    if (response.accept) {
      var accepted=M.review(s,{realmId:rid,action:'accept',terms:terms,actor:actor});
      if (accepted.review.allowed) return M.commit(s,accepted);
    }
    return enact(s,rid,'decline',terms,actor);
  };
  M.extractionResponses = function (s,rid) {
    var r=M.row(s,rid), p=M.profile(s,rid);
    if (!r || r.status!=='active') return;
    if (r.decision && r.decision.operation==='extraction' && FB.aiDecisions.willing(s,rid,'government','agreementWillingness')) {
      M.members(s,rid).forEach(function (m) {
        var assent=memberAssents(s,rid,m);
        if (m.principal.id!==s.player.charId && (assent && !r.decision.approvals[m.id] ||
            p.cohesionPolicy && !assent && r.decision.approvals[m.id]))
          enact(s,rid,'assent',{assent:assent},m.principal);
      });
    }
    M.agreements(s,rid).forEach(function (a) {
      if (!a.extraction || a.status!=='offered') return;
      if (a.endTurn<=s.turn || a.generations[0]!==FB.realmRulerGeneration(s,rid) ||
          a.generations[1]!==FB.realmRulerGeneration(s,a.partnerId) || !extractionLocal(s,rid,a.extraction.countyId) ||
          s.holder[a.extraction.countyId]!==a.partnerId) {a.status='ended';r.revision++;return;}
      M.answerDemandAI(s,rid,a.id);
    });
    (s.authority.contracts || []).forEach(function (c) {
      if (!p.extractionPolicy || !p.extractionPolicy.hire || c.federateRealmId!==rid || c.status!=='offered' || c.approvals[rid]===undefined ||
          p.extractionPolicy.hire.templateIds.indexOf(c.templateId)<0) return;
      var person=c.patronRealmId==='player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s,c.patronRealmId);
      if (!availablePerson(s,person) || person.id===s.player.charId) return;
      var terms=M.contractTerms(s,c.id);
      terms.accept=FB.aiDecisions.willing(s,c.patronRealmId,'government','serviceWillingness');
      var actor=Q.realmReference(c.patronRealmId), reviewed=M.review(s,{realmId:rid,action:'hire_answer',terms:terms,actor:actor});
      if (terms.accept && !reviewed.review.allowed) {
        terms.accept=false;reviewed=M.review(s,{realmId:rid,action:'hire_answer',terms:terms,actor:actor});
      }
      M.commit(s,reviewed);
    });
  };
  M.extractionAI = function (s,rid) {
    var r=M.row(s,rid), p=M.profile(s,rid), army=M.host(s,rid);
    if (!r || !p || !p.extractionPolicy || r.command || r.columns || r.camps || !army ||
        !M.leader(s,rid) || M.leader(s,rid).id===s.player.charId || committed(s,rid) ||
        M.agreements(s,rid).some(function (a) {return a.status==='offered' && a.extraction;}) ||
        (s.authority.contracts || []).some(function (c) {return c.federateRealmId===rid && c.status==='offered';})) return false;
    var counties=[army.at].concat(Object.keys(FB.world.adj[army.at] || {}).sort()), policy=p.extractionPolicy;
    var acted=false;
    M.extractionOperations(s,rid).some(function (kind) {
      return counties.some(function (pid) {
        if (kind!=='hire' && !extractionLocal(s,rid,pid) || !s.holder[pid]) return false;
        var t=kind==='demand' ? {kind:kind,countyId:pid,agreementKind:policy.demand.kinds[0],threat:'raid',
          price:policy.demand.maxPayment,duration:policy.demand.maxDays,levy:policy.demand.kinds[0]==='protection' ? army.men : 0} :
          kind==='raid' ? {kind:kind,countyId:pid} : {kind:kind,partnerId:s.holder[pid],templateId:policy.hire.templateIds[0]};
        if (kind==='raid') {
          var raid=FB.boundedPillageQuote(s,army,pid,policy.raid,M.leader(s,rid));
          if (!raid || !raid.success || !(raid.gold || raid.food)) return false;
        }
        if (!approvalAI(s,rid,'extraction',t)) return false;
        acted=!!enact(s,rid,'extract',t);
        if (acted && kind==='demand') M.answerDemandAI(s,rid,r.agreements[r.agreements.length-1].id);
        return acted;
      });
    });
    return acted;
  };
  M.ai = function (s, rid) {
    var r = M.row(s, rid), p = M.profile(s, rid), moving = M.migration(s, rid);
    if (!r || !moving || !M.active(s, rid) || M.leader(s, rid) && M.leader(s, rid).id === s.player.charId) return false;
    if (r.command && !M.leader(s,rid)) return false;
    var preference = FB.aiDecisions.parameters(s,rid,'government');
    var period=Math.floor(s.turn/90);
    if(r.lastAI===period && !r.selection && M.leader(s,rid)) return false;
    r.lastAI=period;
    if (!M.leader(s, rid)) {
      if (!r.selection) { r.selection = {votes:{}}; r.revision++; }
      if(!M.members(s,rid).length) {
        var resident=Object.keys(s.chars).sort().map(function (cid) {return s.chars[cid];}).filter(function (c) {
          return availablePerson(s,c) && c.id!==s.player.charId && c.homeProvinceId===moving.at &&
            s.date.year-c.born>=p.minAge && FB.skillSnapshot(s,c,'dip')>=3 && !FB.isReigningRealmRuler(s,c);
        })[0];
        if(resident && r.members.length) enact(s,rid,'replace_member',{memberId:r.members[0].id,candidateId:resident.id},{kind:'character',id:resident.id});
      }
      var candidates = M.members(s, rid).filter(function (m) { return eligible(s, rid, m.principal.id); }).sort(function (a,b) {
        var scoreA = FB.skillSnapshot(s,s.chars[a.principal.id],'dip')*preference.candidateDiplomacyWeight+
          FB.skillSnapshot(s,s.chars[a.principal.id],'mar')*preference.candidateMartialWeight;
        var scoreB = FB.skillSnapshot(s,s.chars[b.principal.id],'dip')*preference.candidateDiplomacyWeight+
          FB.skillSnapshot(s,s.chars[b.principal.id],'mar')*preference.candidateMartialWeight;
        return scoreB-scoreA || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      });
      candidates = FB.aiDecisions.governmentCandidates(s,rid,candidates,function (member) {
        var c = s.chars[member.principal.id], diplomacy = FB.skillSnapshot(s,c,'dip'), martial = FB.skillSnapshot(s,c,'mar');
        return {score:diplomacy*preference.candidateDiplomacyWeight+martial*preference.candidateMartialWeight,
          diplomacy:diplomacy,martial:martial,age:s.date.year-c.born};
      });
      if (candidates.length) {
        var cid = candidates[0].principal.id;
        M.members(s, rid).forEach(function (m) {
          if (m.principal.id===s.player.charId) return;
          var preferred=cid;
          if (p.cohesionPolicy && m.support<=p.cohesionPolicy.thresholds.rival && eligible(s,rid,m.principal.id)) preferred=m.principal.id;
          enact(s,rid,'support',{candidateId:preferred},m.principal);
        });
        if (p.cohesionPolicy) candidates.some(function (m) {return enact(s,rid,'select',{candidateId:m.principal.id});});
        else enact(s,rid,'select',{candidateId:cid});
      }
      return true;
    }
    M.agreements(s,rid).filter(function (a) { return a.status === 'offered'; }).forEach(function (a) {
      if (a.extraction) {M.answerDemandAI(s,rid,a.id);return;}
      var partner = FB.realmRulerCharacterSnapshot(s, a.partnerId), form = G.forRealm(s, a.partnerId);
      if (partner && partner.id !== s.player.charId && form && form.use.ai.canNegotiate(s, a.partnerId, {}) &&
          FB.aiDecisions.willing(s,a.partnerId,'government','agreementWillingness'))
        enact(s, rid, 'accept', {agreementId:a.id}, Q.realmReference(a.partnerId));
    });
    M.agreements(s,rid).filter(function (a) {return a.kind==='protection' && a.status==='active' && a.endTurn>s.turn;}).forEach(function (a) {
      var war = FB.realmWars(s,a.partnerId)[0];
      if(war && FB.aiDecisions.willing(s,rid,'government','serviceWillingness')) enact(s,rid,'service',{agreementId:a.id,warId:war.id});
    });
    var at = moving.at;
    expireAccess(s,rid);
    r.agreements = r.agreements.filter(function (a) { return a.kind==='corridor' || a.accessOrigin || a.endTurn > s.turn; });
    if (p.seasonalRound && roundAI(s,rid)) return true;
    if (M.extractionAI(s,rid)) return true;
    if (!p.seasonalRound && !safe(s, rid, at) && accessControl(s, s.holder[at], at) &&
        !M.agreements(s,rid).some(function (a) { return a.kind === 'access' && a.countyIds.indexOf(at) >= 0; })) {
      var terms = {kind:'access',partnerId:s.holder[at],countyIds:[at],capacity:Math.min(M.total(s,rid),capacity(s,at)),
        allowRecruit:true,price:p.accessPrice,duration:p.accessDays};
      if (approvalAI(s, rid, 'agreement', terms)) enact(s, rid, 'offer', terms);
      var offered=M.agreements(s,rid).filter(function (a) {return a.status==='offered' && a.partnerId===terms.partnerId;})[0];
      var ruler=offered && FB.realmRulerCharacterSnapshot(s,offered.partnerId), government=offered && G.forRealm(s,offered.partnerId);
      if(ruler && ruler.id!==s.player.charId && government && government.use.ai.canNegotiate(s,offered.partnerId,{}) &&
          FB.aiDecisions.willing(s,offered.partnerId,'government','agreementWillingness'))
        enact(s,rid,'accept',{agreementId:offered.id},Q.realmReference(offered.partnerId));
    }
    if (!p.supplyPolicy && r.food < M.total(s,rid)*p.foodPerPerson*preference.mobileBuyDays)
      enact(s,rid,'trade',{countyId:at,count:preference.mobileTradeCount,direction:'buy'});
    else if(!p.supplyPolicy && r.food>M.total(s,rid)*p.foodPerPerson*preference.mobileSellDays)
      enact(s,rid,'trade',{countyId:at,count:preference.mobileTradeCount,direction:'sell'});
    if (!p.supplyPolicy && !M.host(s,rid) && !committed(s,rid) && FB.aiDecisions.willing(s,rid,'government','recruitWillingness'))
      enact(s,rid,'recruit',{count:preference.mobileRecruitCount,unitId:FB.unitRoleClass('levy_infantry')});
    var own = FB.realmHeldCounties(s, rid), supply=p.supplyPolicy && M.supplySnapshot(s,rid);
    var shortage=r.food<(supply ? Math.max(0,supply.campTarget-supply.campDaily) : M.total(s,rid)*p.foodPerPerson*preference.mobileShortageDays);
    if (own.indexOf(at) >= 0 && !committed(s, rid)) {
      var settlement = {countyId:at,count:M.total(s,rid),final:true};
      if (approvalAI(s,rid,'settle',settlement)) enact(s,rid,'settle',settlement);
    } else if (!p.seasonalRound && M.host(s, rid) && shortage) {
      var destination = M.agreements(s,rid).filter(function (a) { return a.kind === 'access' && a.status === 'active' && a.endTurn > s.turn; })
        .reduce(function (all,a) { return all.concat(a.countyIds); }, []).filter(function (pid) { return pid !== at; }).sort()[0];
      if (destination) enact(s,rid,'move',{countyId:destination});
    }
    return true;
  };
  M.losses = function (s, army, count) {
    if (!s || !army.mobileFollowing || !M.row(s, army.realm) || !count) return;
    var left = count;
    for (var c of army.mobileRoster || []) { var n = Math.min(left,c.count); c.count -= n; left -= n; }
    army.mobileRoster = (army.mobileRoster || []).filter(function (c) { return c.count > 0; });
    army.mobileFood=(army.mobileFood || 0)*army.men/Math.max(1,army.men+count);
    M.row(s, army.realm).accounting.dead += count; M.row(s, army.realm).revision++;
    var minimum = FBDATA.balance.armyMinMen || 40;
    if (army.men < minimum && army.men + count >= minimum)
      FB.publishEventMoment(s,'field_host_lost',{realmId:army.realm,hostId:army.id});
  };
  FB.mobileHostLosses = M.losses;
  FB.mobileHostDisband = function (s, army) {
    if (army.mobileFollowing && M.row(s, army.realm)) {
      if (!M.row(s,army.realm).columns && army.men < (FBDATA.balance.armyMinMen || 40)) FB.mobileMigrationInterrupted(s,M.migration(s,army.realm),'host_lost');
      returnHost(s,army); M.row(s,army.realm).revision++;
    }
  };
  FB.mobileMigrationInterrupted = function (s, row, reason) {
    var r = M.row(s,row.realmId);
    if (!r || !M.active(s,row.realmId) || r.status !== 'active') return false;
    if (row.contractId) FB.authorityContractTransition(s,row.contractId,'breach',row.realmId);
    var key = row.id;
    if (!r.camps && r.defeatKey !== key) {
      var loss = Math.floor(civilians(r) * M.profile(s,row.realmId).defeatShare), left = loss;
      r.members.forEach(function (m) { var n = Math.min(left,sum(m.civilians)); take(m.civilians,n); left -= n; });
      r.accounting.dead += loss; r.defeatKey = key; r.revision++;
    }
    row.choice = null; row.status = 'encamped'; row.warId = null; row.contractId = null;
    return true;
  };
  M.endAccess = function (s,rid,a) {
    if (a.status === 'ended') return false;
    var active = a.status === 'active';
    a.status = 'ended'; M.row(s,rid).revision++;
    if (active && a.kind === 'access') FB.publishEventMoment(s,'access_expired',{
      realmId:rid,agreementId:a.id,partnerRealmId:a.partnerId});
    return true;
  };
  function expireAccess(s,rid) {
    M.agreements(s,rid).forEach(function (a) {
      if (a.kind === 'access' && a.status !== 'ended' && (a.endTurn <= s.turn ||
          a.accessOrigin && !FB.expeditionPrograms.accessCurrent(s,rid,a) ||
          M.row(s,rid).openingAccess && M.row(s,rid).openingAccess.id === a.id && !hostedAccessCurrent(s,rid,a)))
        M.endAccess(s,rid,a);
    });
  }
  M.day = function (s) {
    Object.keys(s.authority && s.authority.governments || {}).forEach(function (rid) {
      var r = M.row(s,rid), p = M.profile(s,rid);
      if (!r || !p || r.status !== 'active' || !M.active(s,rid) || r.lastDay === s.turn) return;
      roundJourney(s,rid);
      r.lastDay = s.turn; r.worked = {};
      M.extractionResponses(s,rid);
      roundResponses(s,rid);
      M.distributionAI(s,rid);
      expireAccess(s,rid);
      r.agreements=r.agreements.filter(function (a) {return a.kind==='corridor' || a.accessOrigin || a.endTurn>s.turn;});
      if (!r.command && !M.leader(s,rid) && !r.selection) { r.leaderId = null; r.selection = {votes:{}}; r.decision = null; r.revision++; }
      if (r.camps) {
        var scarce=M.campSnapshot(s,rid).some(function (c) {return c.food<c.daily;});
        M.campDay(s,rid);cohesionDay(s,rid,scarce);return;
      }
      var m = M.migration(s,rid), period = Math.floor(s.turn / 90), a = m && activeAccess(s,rid,m.at);
      var roundLeader=M.leader(s,rid);
      if (p.seasonalRound && roundLeader && roundLeader.id!==s.player.charId && !r.expeditionProgram)
        roundAI(s,rid);
      if (p.seasonalRound) {
        var pasture=M.roundPasture(s,rid,m.at);
        if (pasture && pasture.usedCapacity>0) {
          if (!s.mobilePastures || s.mobilePastures.period!==period) s.mobilePastures={schema:1,period:period,used:{}};
          s.mobilePastures.used[m.at]=(s.mobilePastures.used[m.at] || 0)+pasture.usedCapacity;
          r.food+=pasture.food;
        }
      } else if (a && a.harvestPeriod !== period) {
        if (!s.mobilePastures || s.mobilePastures.period!==period) s.mobilePastures={schema:1,period:period,used:{}};
        a.harvestPeriod = period;
        var used=s.mobilePastures.used[m.at] || 0;
        var production=Math.max(0,Math.min(a.capacity,capacity(s,m.at)-allocated(s,m.at,a.id),capacity(s,m.at)-used));
        s.mobilePastures.used[m.at]=used+production;
        r.food += production * p.pasturePerPerson;
      }
      var leader=M.leader(s,rid);
      if (p.supplyPolicy && leader && leader.id!==s.player.charId && !r.expeditionProgram) {
        enactReview(s,'allowed',function () {return M.supplyReview(s,rid,'trade');});
        if (r.columns) M.columnSupplyDay(s,rid);
        else enactReview(s,'allowed',function () {return M.supplyReview(s,rid,'recruit');});
      }
      var need = campRation(civilians(r) + reserve(r),p);
      cohesionDay(s,rid,r.food<need);
      if (r.status!=='active') return;
      need=campRation(civilians(r)+reserve(r),p);
      if (r.food < need) {
        var left = Math.min(civilians(r)+reserve(r), Math.ceil((need - r.food) / p.foodPerPerson * p.starvationShare)), lost = left;
        r.members.forEach(function (member) {
          var n = Math.min(left,sum(member.civilians)); take(member.civilians,n); left -= n;
          n=Math.min(left,sum(member.reserve));take(member.reserve,n);left-=n;
        });
        r.accounting.dead += lost;
      }
      r.food = Math.max(0,r.food - need);
      var army = M.host(s,rid);
      if (army && (r.command && !M.commandPermits(s,rid,army.mobileCourt ? 'move' : 'march') ||
          (army.path || []).some(function (pid) { return !M.passage(s,rid,pid,army.mobileCourt); }))) {
        army.path = []; army.goal = null; army.moveLeft = 0;
      }
      if (r.lastAI !== period || r.selection) M.ai(s,rid);
    });
  };
  FB.mobileDay = M.day;
  var federateDay=FB.federateDay;
  FB.federateDay=function (s) {
    var result=federateDay(s);
    Object.keys(s.authority && s.authority.governments || {}).forEach(function (rid) {roundJourney(s,rid);});
    if (FB.stories) FB.stories.observe(s,'coalition_arrival');
    return result;
  };
  M.annual = function (s,rid) {
    M.members(s,rid).forEach(function (m) {
      var c = s.chars[m.principal.id];
      if (c.id !== s.player.charId && s.date.year - c.born > 55 && FB.chance(0.07)) FB.killChar(s,c);
    });
    var leader=M.leader(s,rid);
    if(leader) s.realms[rid].ruler.age=s.date.year-leader.born;
    M.ai(s,rid);
  };
  var provision = FB.provisionArmy;
  FB.provisionArmy = function (s,army) {
    var r = army.mobileFollowing && M.row(s,army.realm), p = r && M.profile(s,army.realm);
    if (!p) return provision(s,army);
    if(army.mobileProvisionTurn===s.turn) return 0;
    army.mobileProvisionTurn=s.turn;
    var capacity=hostLoadTarget(s,army,p), court=M.migration(s,army.realm);
    if(!r.camps && court && court.at===army.at) {
      var refill=Math.min(r.food,Math.max(0,capacity-(army.mobileFood || 0)));
      r.food-=refill;army.mobileFood=(army.mobileFood || 0)+refill;
    }
    var use=hostRation(s,army,p);
    var paid=Math.min(army.mobileFood || 0,use);
    army.mobileFood=Math.max(0,(army.mobileFood || 0)-paid);
    var carrying=hostCapacity(army,p);
    army.supply=carrying ? FB.clamp(army.mobileFood/carrying*100,0,100) : 0;
    return paid;
  };
  var order = FB.orderArmy;
  FB.orderArmy = function (s,army,pid) {
    if (army && army.mobileFollowing) {
      if (M.row(s,army.realm).command && !M.commandPermits(s,army.realm,army.mobileCourt ? 'move' : 'march')) return false;
      var plan = FB.armyOrderPlan(s,army,pid);
      if (!plan || !plan.ok || !plan.path || plan.path.some(function (p) { return !M.passage(s,army.realm,p,army.mobileCourt); })) return false;
    }
    var result=order(s,army,pid);
    if (result && army && army.mobileFollowing) interruptRound(s,army.realm);
    return result;
  };
  var friendly = FB.armyFriendlyProvince;
  FB.armyFriendlyProvince = function (s,army,pid,relations) {
    if (army && army.mobileFollowing && M.agreements(s,army.realm).some(function (a) {
      return a.kind==='protection' && a.status==='active' && a.endTurn>s.turn && a.partnerId===s.owner[pid] &&
        !FB.armiesHostile(s,army,{realm:a.partnerId});
    })) return true;
    return friendly(s,army,pid,relations);
  };
  var registerWar = FB.registerOrdinaryWar;
  FB.registerOrdinaryWar = function (s,rid,war) {
    var attacker = war && war.defending ? war.enemy : rid;
    if (M.active(s,attacker)) {
      if (M.row(s,attacker) && M.row(s,attacker).columns &&
          !(M.columnWarAllowed && M.columnWarAllowed(s,attacker,war))) return null;
      var causes = war.objectives || [war.casus];
      if (!decision(s,attacker,'war',{causes:causes})) return null;
    }
    return registerWar(s,rid,war);
  };
  var consentContract=FB.authorityConsentContract, requestMigration=FB.federateRequest, resolveMigration=FB.federateResolveSettlement;
  FB.authorityConsentContract = function (s,id,rid,publicPayer) {
    if (M.active(s,rid) && (M.row(s,rid).columns || !decision(s,rid,'contract',M.contractTerms(s,id)))) return false;
    return consentContract(s,id,rid,publicPayer);
  };
  FB.federateRequest = function (s,id,choice,templateId,recognitionId) {
    var moving=Q.movingPolity(s,id);
    if (moving && M.active(s,moving.realmId) && (M.row(s,moving.realmId).columns || choice!=='land' || !decision(s,moving.realmId,'land',{countyId:moving.target}))) return false;
    return requestMigration(s,id,choice,templateId,recognitionId);
  };
  FB.federateResolveSettlement = function (s,id,reviewed) {
    var moving=Q.movingPolity(s,id);
    return moving && M.active(s,moving.realmId) ? false : resolveMigration(s,id,reviewed);
  };
  var controls = FB.playerControlsHost, splitStatus = FB.splitHostStatus, split = FB.splitHost, merge = FB.mergeableHost;
  FB.playerControlsHost = function (s,army) {
    return army && army.mobileFollowing ? !!(M.leader(s,army.realm) && M.leader(s,army.realm).id === s.player.charId) : controls(s,army);
  };
  FB.splitHostStatus = function (s,army) {
    return army && army.mobileFollowing ? {ok:false,reason:FB.T('This host carries one conserved coalition roster. Return its fighters before reorganizing the following.')} : splitStatus(s,army);
  };
  FB.splitHost = function (s,army) {return army && army.mobileFollowing ? null : split(s,army);};
  FB.mergeableHost = function (s,army) {return army && army.mobileFollowing ? null : merge(s,army);};
  var markDead = FB.markRealmDead;
  FB.markRealmDead = function (s,rid,opts) {
    var r = M.row(s,rid), moving = r && M.migration(s,rid);
    if (r && r.status === 'active') {
      r.accounting.dispersed += M.total(s,rid);
      if (r.camps) M.campDisperse(s,rid);
      r.members.forEach(function (m) {m.civilians=[];m.reserve=[];});
      (s.armies || []).filter(function (a) {return a.realm === rid && a.mobileFollowing;}).forEach(function (a) {
        a.mobileRoster=[];a.men=0;a.units={};a.mobileFollowing=false;FB.disbandArmy(s,a);
      });
      r.status='dispersed';r.selection=null;r.decision=null;
      if(moving) {moving.status='failed';moving.failureReason='court_dispersed';}
    }
    return markDead(s,rid,opts);
  };
  var snapshot = FB.realmRulerCharacterSnapshot, rulerRealm = FB.realmIdForRulerCharacter, advance = FB.advanceRealmSuccession, died = FB.royalCharDied;
  var rulerFilter = Array.prototype.filter;
  /* Inside one simulated day the realms holding a coalition record are listed
     once. A new or moved record resets the list; a removed one is rechecked on
     every read. Outside a day, or with replaced readers, the full scan runs. */
  var nativeActive = M.active, dayRows = new WeakMap(), invalidateForms = G.invalidate;
  M.resetDayRows = function () { dayRows = new WeakMap(); };
  G.invalidate = function () { dayRows = new WeakMap(); return invalidateForms.apply(G,arguments); };
  function dayMobileRealms(s,root) {
    var day = FB.dayRead;
    if (!day || M.leader !== nativeLeader || M.active !== nativeActive) return null;
    var cached = dayRows.get(s);
    if (!cached || cached.day !== day || cached.root !== root) {
      cached = {day:day,root:root,realms:Object.keys(root).filter(function (key) { return !!(root[key] && root[key].mobile); })};
      dayRows.set(s,cached);
    }
    return cached.realms;
  }
  function dayMobileRealm(s,root,known,cid) {
    for (var n = 0; n < known.length; n++) {
      var realmId = known[n], row = root[realmId] && root[realmId].mobile;
      if (!row) continue;
      // The native reader answers with the recorded leader or nobody. Most
      // people lead nothing, so compare that person before the full check.
      var recorded = s.chars[row.leaderId];
      if (!recorded || recorded.id !== cid || !M.active(s,realmId)) continue;
      var person = M.leader(s,realmId);
      if (person && person.id === cid) return realmId;
    }
    return undefined;
  }
  FB.realmRulerCharacterSnapshot = function (s,rid) { return M.active(s,rid) ? M.leader(s,rid) : snapshot(s,rid); };
  FB.realmIdForRulerCharacter = function (s,value) {
    var cid = typeof value === 'string' ? value : value && value.id;
    // Only a realm with a coalition record can have a leader; skip the form lookup for the rest.
    var root = s.authority && s.authority.governments || {};
    var known = dayMobileRealms(s,root);
    // The home crown and a landed command outrank a coalition; scan only without them.
    if (known) return rulerRealm(s,value) || M.landedHomeRealm && M.landedHomeRealm(s,cid) || dayMobileRealm(s,root,known,cid);
    var ids = Object.keys(root), rid, found = false;
    if (ids.filter !== rulerFilter) {
      rid = ids.filter(function (id) {
        if (!(root[id] && root[id].mobile) || !M.active(s,id)) return false;
        var reader = M.leader, leader = M.leader(s,id);
        return !!leader && (reader === nativeLeader && M.leader === reader ? leader : M.leader(s,id)).id === cid;
      })[0];
    } else {
      // Retain the complete scan and live reads, including errors after a match.
      // Only the first match is consumed; no filtered array or closure is needed.
      for (var i = 0, length = ids.length; i < length; i++) {
        if (!(i in ids)) continue;
        var id = ids[i];
        if (!(root[id] && root[id].mobile) || !M.active(s,id)) continue;
        var reader = M.leader, leader = M.leader(s,id);
        if (!!leader && (reader === nativeLeader && M.leader === reader ? leader : M.leader(s,id)).id === cid && !found) {
          rid = id; found = true;
        }
      }
    }
    // An expedition is an additional office. Territorial lookup retains the
    // person's home crown even when its command was enumerated first.
    return rulerRealm(s,value) || M.landedHomeRealm && M.landedHomeRealm(s,cid) || rid;
  };
  FB.advanceRealmSuccession = function (s,rid,opts) {
    if (!M.active(s,rid)) return advance(s,rid,opts);
    var r = M.row(s,rid);
    if (!r) return null;
    r.leaderId = null; r.selection = r.command ? null : {votes:{}}; r.decision = null; r.revision++;
    if (r.command) r.command.status='vacant';
    return null;
  };
  FB.royalCharDied = function (s,c,rid) {
    var commands=Object.keys(s.authority && s.authority.governments || {}).filter(function (id) {
      return M.active(s,id) && M.row(s,id) && M.row(s,id).leaderId===c.id;
    });
    commands.forEach(function (id) {FB.advanceRealmSuccession(s,id,{cause:'death'});});
    // The territorial owner notifies every compact home office once. It must
    // still run when the same death also vacates a nonterritorial command.
    return died(s,c,rid || commands[0]);
  };
  var setGovernment = FB.authoritySetGovernment;
  FB.authoritySetGovernment = function (s,rid,id,opts) {
    if (M.row(s,rid) && M.row(s,rid).status === 'active' && !(opts && opts.mobileCommit)) return false;
    if (FBDATA.governmentForms[id] && !G.problems(id).length && G.resolve(id).use.territory.mobileFollowing && !M.row(s,rid) && !(opts && opts.mobileOpening)) return false;
    return setGovernment(s,rid,id,opts);
  };
  function compose(slot,id,patch) { return Object.assign({},G.strategy(slot,id),patch); }
  G.register('holders','coalition_holders',compose('holders','direct',{vacancy:function (s,rid) { return rid; }}));
  G.register('succession','coalition_leadership',{mobileLeadership:true,eligible:function () {return false;},order:function () {return [];},
    candidates:function (s,rid) {return M.members(s,rid).filter(function (m) {return eligible(s,rid,m.principal.id);}).map(function (m) {return m.principal.id;});},
    vacancy:function () {return {allowed:false};},accession:function (s,rid) {return M.leader(s,rid);},refresh:function () {return false;}});
  G.register('territory','coalition_court',compose('territory','non_territorial',{
    mobileFollowing:true,profile:function () {return {movingCourt:true,holdsCounties:true,allowsMixed:true};},defeat:function () {return {dissolve:false};},
    settlement:function () {return null;}
  }));
  G.register('consent','coalition_consent',{
    local:function () {return false;},decision:function (s,rid,c) {
      var leader = actorRealm(s,c.actor) === rid && !!M.leader(s,rid), members = M.members(s,rid);
      var allowed = leader && (['war','treaty','grant'].indexOf(c.operation) < 0 || decision(s,rid,c.operation,c.scope || {}));
      return {allowed:allowed,reason:allowed ? null : 'withheld',required:members.map(function (m) {return m.id;}),approvals:{}};
    },constituency:function (s,rid) {return {kind:'coalition_members',realmId:rid,members:M.members(s,rid).map(function (m) {return m.id;})};}
  });
  G.register('levy','following_levy',compose('levy','feudal_levy',{
    countyBase:function () {return 0;},settlementBase:function () {return 0;},fieldHost:function () {return 0;},
    mayCall:function () {return false;},service:function () {return 0;},subjectRate:function () {return 0;},subjectContribution:function () {return 0;},
    rebelSize:function () {return 0;}
  }));
  G.register('revenue','coalition_receipts',compose('revenue','demesne_revenue',{
    subjectContribution:function () {return 0;},remittance:function () {return 0;},loanAssignment:function () {return 0;},fiscalAssignment:function () {return 0;}
  }));
  G.register('council','member_council',{seats:function () {return [];},eligible:function () {return false;},vacancy:function () {return null;}});
  G.register('diplomacy','coalition_diplomacy',compose('diplomacy','territorial_diplomacy',{
    subjectRelation:function () {return {kind:'coalition',liegeId:null};}
  }));
  G.register('ai','coalition_decisions',compose('ai','realm_decisions',{
    goals:function () {return {warChance:0,allianceChance:0};},campaign:function () {return false;},raid:function () {return false;},
    canNegotiate:function () {return true;},consentContract:function (s,rid,c) {
      var leader=M.leader(s,rid), terms=M.contractTerms(s,c.contract.id);
      if (!leader || leader.id===s.player.charId || !terms) return false;
      return approvalAI(s,rid,'contract',terms) && enact(s,rid,'contract',terms);
    },proposeMigration:function (s,rid) {return M.ai(s,rid);},offices:function () {return false;}
  }));
  /* Whether the player leads people on the move, as head of a following or as
     one of its principals, and holds no land. Custody or a lapsed commission
     takes away command, not the position, so neither is read here. */
  function followingOf(s,cid,principals) {
    var rows = s.authority && s.authority.governments || {}, ids = Object.keys(rows);
    for (var i = 0; i < ids.length; i++) {
      var rid = ids[i], r = rows[rid].mobile;
      if (!!r && r.status === 'active' && (r.leaderId === cid || principals && r.members.some(function (m) {
        return m.principal.id === cid;
      })) && !!s.realms[rid] && s.realms[rid].alive && M.active(s,rid)) return rid;
    }
    return null;
  }
  M.landlessLeader = function (s) {
    return !FB.station.isLanded(s.player,s) && !!followingOf(s,s.player.charId,true);
  };
  /* The following the player heads, not merely belongs to. The same checks as
     landlessLeader: custody or a lapsed commission keep the headship, while
     losing it, settling or the end of the following end it. */
  M.headedFollowing = function (s) {
    return s && s.player ? followingOf(s,s.player.charId,false) : null;
  };
  /* A commission from a superior makes the head a commander; any other head
     leads the coalition or following. Read from the authored definition, so
     an ended commission does not change the word. */
  function roleOf(d,rid,name) {
    var command = d && d.mobile && d.mobile.command;
    return {realmId:rid,kind:command && command.superior ? 'commander' : 'leader',
      name:typeof name === 'string' ? name : rid};
  }
  /* The public role shown instead of the household's trade while the player
     heads a following and holds no land, or null. Pure. */
  M.leaderRole = function (s) {
    if (!s || !s.player || !s.chars || !s.chars[s.player.charId] || FB.station.isLanded(s.player,s)) return null;
    var rid = M.headedFollowing(s);
    return rid ? roleOf(openingDefinition(s,rid),rid,s.realms[rid].name) : null;
  };
  /* The same role whether or not the player also holds land, or null. Pure. */
  M.headedRole = function (s) {
    var rid = s && s.player && s.chars && s.chars[s.player.charId] ? M.headedFollowing(s) : null;
    return rid ? roleOf(openingDefinition(s,rid),rid,s.realms[rid].name) : null;
  };
  /* The role of whoever heads one following, the player or not, or null when
     the realm is none. A following still gathering its people has no mobile
     record yet, but its head already leads it. Pure. */
  M.realmRole = function (s,rid) {
    if (!s || !s.realms || !s.realms[rid] || !s.realms[rid].alive) return null;
    var r = M.row(s,rid), d = openingDefinition(s,rid);
    if (r ? r.status !== 'active' || !M.active(s,rid) : !d || !d.mobile || !d.mobile.preparationId) return null;
    return roleOf(d,rid,s.realms[rid].name);
  };
  /* Everyone the following has in the field, over all its hosts. */
  M.fieldMen = function (s,rid) {
    return (s.armies || []).reduce(function (n,a) { return a.realm === rid ? n + (Number(a.men) || 0) : n; },0);
  };
  /* The same role for a start before its campaign exists, from the bookmark's
     authored opening: the start's person takes the opening leadership. */
  M.startRole = function (sc,bookmark) {
    var rid = sc && (sc.mobilePrincipal && sc.mobilePrincipal.realmId ||
      sc.originalPrincipal && sc.originalPrincipal.realmId || sc.rulerRealmId);
    var d = rid && (bookmark && bookmark.realms || []).filter(function (row) {return row && row.id === rid;})[0];
    var t = d && d.mobile, o = t && t.opening;
    if (!o || !d.nonTerritorial) return null;
    var head = sc.mobilePrincipal ? o.leaderMemberId === sc.mobilePrincipal.memberId :
      sc.originalPrincipal ? (o.principals || []).some(function (p) {
        return p.memberId === o.leaderMemberId && p.person && p.person.actorId === sc.originalPrincipal.actorId;
      }) : !!t.command && typeof sc.governmentForm === 'string' && !G.problems(sc.governmentForm).length &&
        !!G.resolve(sc.governmentForm).use.succession.commandLeadership;
    return head ? roleOf(d,rid,d.name) : null;
  };
  M.roleText = function (role) {
    var realm = FB.L(role.name);
    return role.kind === 'commander' ? FB.T('Commander of {realm}', {realm:realm}) :
      FB.T('Leader of {realm}', {realm:realm});
  };
  M.localRealms = function (s) {
    return Object.keys(s.authority && s.authority.governments || {}).filter(function (rid) {
      var m = M.active(s,rid) && M.migration(s,rid);
      return m && (m.at === s.player.provinceId || M.members(s,rid).some(function (a) {return a.principal.id === s.player.charId;}));
    });
  };
  M.localRealm = function (s) {
    return M.localRealms(s)[0] || null;
  };
  /* The public mobile institution is never the inheritable player realm.
     Later territorial settlement still delegates to ordinary absorption. */
  var absorbRealm = FB.absorbRealm;
  FB.absorbRealm = function (s,rid,c) {
    return M.active(s,rid) ? false : absorbRealm.apply(FB,arguments);
  };
  M.restorePlayerCourt = function (s) {
    var b = s.start && s.start.mobilePrincipal, p = s.player;
    if (!b || p.liege !== b.realmId) return;
    var r = M.row(s,b.realmId);
    if (r && r.status === 'settled') return;
    if (!r || r.status !== 'active' || !M.active(s,b.realmId) || !r.members.some(function (m) {
      return m.principal.id === p.charId;
    })) FB.changePlayerLiege(s,(s.holder && s.holder[p.provinceId]) || s.owner[p.provinceId] || null,'mobile:household_continuity');
  };
  M.referencesCharacter = function (s,cid) {
    return Object.keys(s.authority && s.authority.governments || {}).some(function (rid) {
      var r = M.row(s,rid);
      var moving=r && M.migration(s,rid);
      return r && (r.members.some(function (m) {return m.principal.id === cid;}) ||
        M.agreements(s,rid).some(function (a) {return a.extraction && a.extraction.principal && a.extraction.principal.characterId===cid;}) ||
        r.lastRaid && r.lastRaid.principal && r.lastRaid.principal.characterId===cid ||
        r.lastSettlement && r.lastSettlement.principal.characterId===cid ||
        r.round && r.round.journey && r.round.journey.actorId===cid ||
        r.cohesion && r.cohesion.lastDistribution && r.cohesion.lastDistribution.principal && r.cohesion.lastDistribution.principal.characterId===cid ||
        r.cohesion && r.cohesion.lastDistribution && r.cohesion.lastDistribution.rows.some(function (part) {return part.characterId===cid;}) || moving && moving.courtIds.indexOf(cid)>=0);
    });
  };
  function plain(v) {return !!v && typeof v === 'object' && !Array.isArray(v);}
  function keys(v,allowed) {return plain(v) && Object.keys(v).every(function (k) {return allowed.indexOf(k) >= 0;});}
  function boundedNumber(n,max) {return Number.isFinite(n) && n >= 0 && n <= max;}
  function savedPrincipal(s,rid,p) {
    return keys(p,['characterId','generation']) && Object.keys(p).length===2 && typeof p.characterId==='string' &&
      Object.prototype.hasOwnProperty.call(s.chars,p.characterId) && whole(p.generation) && p.generation>=1 &&
      p.generation<=FB.realmRulerGeneration(s,rid) &&
      (p.generation!==FB.realmRulerGeneration(s,rid) || M.row(s,rid).leaderId===null || M.row(s,rid).leaderId===p.characterId);
  }
  var cohesionPolicySpec={type:'object',fields:{schema:{value:1},initialSupport:{type:'number',min:0,max:100},
    victory:{type:'number',min:0,max:100},defeat:{type:'number',min:-100,max:0},receiptShare:{type:'number',min:0,max:100},
    scarcity:{type:'object',fields:{days:{type:'integer',min:1,max:90},support:{type:'number',min:-100,max:0}}},
    idle:{type:'object',fields:{seasons:{type:'integer',min:1,max:40},support:{type:'number',min:-100,max:0}}},
    standing:{type:'object',fields:{target:{type:'number',min:-100,max:100},factor:{type:'number',min:0,max:1}}},
    thresholds:{type:'object',fields:{depart:{type:'number',min:0,max:100},withhold:{type:'number',min:0,max:100},
      rival:{type:'number',min:0,max:100}},test:function (t) {return t.depart<=t.withhold && t.withhold<=t.rival;}},
    distribution:{type:'object',fields:{mode:{enum:['keep','weight','favor']},favorites:{type:'integer',min:1,max:24}}}}};
  /* Captains' loyalty (js/mobile_columns.js). Every field is optional; an
     omitted field keeps the engine default. */
  var captainPolicySpec={type:'object',fields:{schema:{value:1},initial:{optional:'absent',type:'number',min:0,max:100},
    receipt:{optional:'absent',type:'number',min:0,max:100},victory:{optional:'absent',type:'number',min:0,max:100},
    defeat:{optional:'absent',type:'number',min:-100,max:0},refusal:{optional:'absent',type:'number',min:-100,max:0},
    hunger:{optional:'absent',type:'object',fields:{days:{type:'integer',min:1,max:30},loyalty:{type:'number',min:-100,max:0}}},
    idle:{optional:'absent',type:'object',fields:{seasons:{type:'integer',min:1,max:40},loyalty:{type:'number',min:-100,max:0}}},
    bands:{optional:'absent',type:'object',fields:{strained:{type:'number',min:0,max:100},lowest:{type:'number',min:0,max:100}},
      test:function (b) {return b.lowest<=b.strained;}},
    readiness:{optional:'absent',type:'number',min:0,max:0.9},waitDays:{optional:'absent',type:'integer',min:1,max:1440},
    goodwill:{optional:'absent',type:'number',min:-100,max:0},recallStanding:{optional:'absent',type:'number',min:-100,max:0}}};
  function validateCohesion(s,rid,p) {
    var r=M.row(s,rid), c=r.cohesion;
    function fail() {throw new Error(FB.T('Invalid mobile cohesion or distribution in this save.'));}
    if (!p.cohesionPolicy) {if (c!==undefined) fail();return;}
    if (!keys(c,['schema','scarcityDays','lastPeriod','receipts','lastDistribution']) || c.schema!==1 ||
        !whole(c.scarcityDays) || c.scarcityDays>1000000000 || !whole(c.lastPeriod) || c.lastPeriod>Math.floor(s.turn/90) ||
        !Array.isArray(c.receipts) || c.receipts.length>32) fail();
    var ids={};
    function receipt(a) {
      var suffix=a && typeof a.id==='string' && a.id.indexOf('spoils_')===0 ? a.id.slice(7) : '';
      if (!keys(a,['id','source','sourceId','turn','gold','food']) || Object.keys(a).length!==6 ||
          !/^[1-9][0-9]*$/.test(suffix) || !whole(Number(suffix)) || Number(suffix)>r.serial || ids[a.id] ||
          ['raid','agreement','service_initial','service_season'].indexOf(a.source)<0 ||
          typeof a.sourceId!=='string' || !a.sourceId || a.sourceId.length>160 ||
          !whole(a.turn) || a.turn>s.turn || !boundedNumber(a.gold,1000000000000) || !whole(a.food) || a.food>1000000000000 ||
          !(a.gold || a.food)) fail();
      ids[a.id]=true;
    }
    c.receipts.forEach(receipt);
    var d=c.lastDistribution;
    if (d!==undefined) {
      if (!keys(d,['receipt','mode','rows','turn','principal']) || Object.keys(d).length!==(d.principal===undefined ? 4 : 5) ||
          d.principal!==undefined && !savedPrincipal(s,rid,d.principal) || ['keep','weight','favor'].indexOf(d.mode)<0 ||
          !whole(d.turn) || d.turn>s.turn || !Array.isArray(d.rows) || !d.rows.length || d.rows.length>p.maxMembers) fail();
      receipt(d.receipt);
      if (d.turn<d.receipt.turn) fail();
      var members={},gold=0,food=0;
      d.rows.forEach(function (part) {
        if (!keys(part,['memberId','characterId','gold','food','support']) || Object.keys(part).length!==5 ||
            typeof part.memberId!=='string' || !part.memberId || part.memberId.length>160 || members[part.memberId] ||
            typeof part.characterId!=='string' || !s.chars[part.characterId] || !boundedNumber(part.gold,d.receipt.gold) ||
            !whole(part.food) || part.food>d.receipt.food || !boundedNumber(part.support,100)) fail();
        members[part.memberId]=true;gold+=part.gold;food+=part.food;
      });
      if (Math.abs(gold-(d.mode==='keep' ? 0 : d.receipt.gold))>0.000001 || food!==(d.mode==='keep' ? 0 : d.receipt.food)) fail();
    }
  }
  var extractionPolicySpec={type:'object',fields:{schema:{value:1},
    demand:{optional:'absent',type:'object',fields:{kinds:{type:'array',minItems:1,maxItems:2,unique:true,items:{enum:['tribute','protection']}},
      maxPayment:{type:'integer',min:1,max:10000},maxDays:{type:'integer',min:1,max:1440}}},
    raid:{optional:'absent',type:'object',fields:{maxGold:{type:'integer',min:0,max:10000},maxFood:{type:'integer',min:0,max:100000},
      stockShare:{type:'number',exclusiveMin:0,max:1},cooldownDays:{type:'integer',min:1,max:1440}}},
    hire:{optional:'absent',type:'object',fields:{templateIds:{type:'array',minItems:1,maxItems:8,unique:true,
      items:{type:'string',ref:{table:'federateContractTerms'},test:function (id,c) {
        var d=c.data.federateContractTerms[id];return d.service==='host' && d.land!=='conquest' && d.recognition!=='required' && !!(d.payPerSeason || d.initialPay);
      }}}}}},test:function (p) {return !!(p.demand || p.raid || p.hire) && (!p.raid || !!(p.raid.maxGold || p.raid.maxFood));}};
  var roundSpec={type:'object',fields:{schema:{value:1},automate:{type:'boolean'},
    travelFoodRate:{type:'number',exclusiveMin:0,max:3},
    grounds:{type:'array',minItems:2,maxItems:16,uniqueBy:['id','countyId'],items:{type:'object',fields:{
      id:groundIdSpec,name:{type:'string',nonblank:true,maxLength:160},countyId:{type:'string',minLength:1,maxLength:80},
      climateZone:{type:'string',ref:{table:'climateZones'}},
      seasonKinds:{type:'array',minItems:1,maxItems:4,unique:true,items:{type:'string',ref:{table:'seasonKinds'}}},
      capacity:{type:'integer',min:1,max:100000000},offSeasonYield:{type:'number',min:0,max:1},
      access:{type:'object',fields:{capacity:{type:'integer',min:1,max:100000000},allowRecruit:{type:'boolean'},
        price:{type:'integer',min:0,max:1000000},duration:{type:'integer',min:1,max:1440}}},
      neighbors:{type:'array',minItems:1,maxItems:15,uniqueBy:['groundId'],items:{type:'object',fields:{
        groundId:groundIdSpec,distanceDays:{type:'integer',min:1,max:90}}}}
    },test:function (g,c) {var zone=c.data.climateZones[g.climateZone];return Array.isArray(zone.seasons) &&
      g.seasonKinds.every(function (kind) {return zone.seasons.indexOf(kind)>=0;});}}}
  },test:function (p) {
    var ids=p.grounds.map(function (g) {return g.id;}),seen=[ids[0]],bad=false;
    p.grounds.forEach(function (g) {g.neighbors.forEach(function (edge) {
      var to=p.grounds.filter(function (other) {return other.id===edge.groundId;})[0];
      if (!to || to===g || !to.neighbors.some(function (back) {return back.groundId===g.id && back.distanceDays===edge.distanceDays;})) bad=true;
    });});
    for (var i=0;i<seen.length;i++) p.grounds[ids.indexOf(seen[i])].neighbors.forEach(function (edge) {
      if (ids.indexOf(edge.groundId)>=0 && seen.indexOf(edge.groundId)<0) seen.push(edge.groundId);
    });
    return !bad && seen.length===ids.length;
  }};
  M.validateProfiles = function (profiles,units,contracts,climateData) {
    var errors = []; profiles = profiles || FBDATA.mobileProfiles || {};units=units || FBDATA.unitClasses;
    Object.keys(profiles).forEach(function (id) {
      var p = profiles[id], seen = [];
      if (!keys(p,['minAge','threshold','maxMembers','maxAgreements','recruitShare','recruitCost','foodPerPerson','pasturePerPerson',
          'accessDays','accessPrice','starvationShare','defeatShare','settlementForm','regions','members','supplyPolicy','extractionPolicy','cohesionPolicy','seasonalRound','captainPolicy']) ||
          !whole(p.minAge) || p.minAge < 16 || p.minAge > 80 || !Number.isFinite(p.threshold) || p.threshold <= 0.5 || p.threshold > 1 ||
          !whole(p.maxMembers) || !p.maxMembers || p.maxMembers > 24 || !whole(p.maxAgreements) || !p.maxAgreements || p.maxAgreements > 12 ||
          !boundedNumber(p.recruitShare,0.5) || !boundedNumber(p.recruitCost,100) || !boundedNumber(p.foodPerPerson,1) || !p.foodPerPerson ||
          !boundedNumber(p.pasturePerPerson,100) || !whole(p.accessDays) || !p.accessDays || p.accessDays > 1440 || !whole(p.accessPrice) ||
          !boundedNumber(p.starvationShare,1) || !boundedNumber(p.defeatShare,1) || !FBDATA.governmentForms[p.settlementForm] ||
          G.problems(p.settlementForm).length || G.resolve(p.settlementForm).use.territory.profile(null,null,{}).movingCourt ||
          !Array.isArray(p.regions) || p.regions.length > 64 || p.regions.some(function (pid,i) {return typeof pid !== 'string' || p.regions.indexOf(pid) !== i;}) ||
          !Array.isArray(p.members) || !p.members.length || p.members.length > p.maxMembers || p.members.some(function (m) {
            if (!keys(m,['id','weight','pledge','population']) || typeof m.id !== 'string' || !m.id || seen.indexOf(m.id) >= 0 ||
                !whole(m.weight) || !m.weight || m.weight > 100 || !boundedNumber(m.pledge,p.recruitShare) || !whole(m.population) || !m.population || m.population > 10000000) return true;
            seen.push(m.id); return false;
          }) || p.supplyPolicy!==undefined && !supplyPolicyValid(p.supplyPolicy,units)) errors.push(FB.T('Invalid mobile profile {id}.',{id:id}));
      if (p && p.cohesionPolicy!==undefined) errors=errors.concat(FB.schema.faults(p.cohesionPolicy,cohesionPolicySpec,
        'mobileProfiles.'+id+'.cohesionPolicy'));
      if (p && p.captainPolicy!==undefined) errors=errors.concat(FB.schema.faults(p.captainPolicy,captainPolicySpec,
        'mobileProfiles.'+id+'.captainPolicy'));
      if (p && p.seasonalRound!==undefined) errors=errors.concat(FB.schema.faults(p.seasonalRound,roundSpec,
        'mobileProfiles.'+id+'.seasonalRound',{data:climateData || FBDATA}));
      if (p && p.extractionPolicy!==undefined) errors=errors.concat(FB.schema.faults(p.extractionPolicy,extractionPolicySpec,
        'mobileProfiles.'+id+'.extractionPolicy',{data:{federateContractTerms:contracts || FBDATA.federateContractTerms}}));
    });
    return errors;
  };
  function supplyPolicyValid(p,units) {
    if (!keys(p,['schema','targetDays','carryDays','cashReserve','replacement']) || p.schema!==1 ||
        !whole(p.targetDays) || p.targetDays<1 || p.targetDays>30 || !whole(p.carryDays) || p.carryDays<1 || p.carryDays>30 ||
        !boundedNumber(p.cashReserve,1000000000000)) return false;
    var r=p.replacement;
    return r===undefined || keys(r,['targetMen','maxPerReview','unitIds']) && whole(r.targetMen) && r.targetMen<=100000000 &&
      whole(r.maxPerReview) && r.maxPerReview>0 && r.maxPerReview<=10000 && Array.isArray(r.unitIds) &&
      r.unitIds.length>0 && r.unitIds.length<=8 && r.unitIds.every(function (id,i) {
        return typeof id==='string' && !!units[id] && !units[id].hired && r.unitIds.indexOf(id)===i;
      });
  }
  M.definitionFaults = function (d,formId,provinces,realms,profiles,bookmark) {
    profiles = profiles || FBDATA.mobileProfiles;
    var mobile = G.resolve(formId).use.territory.mobileFollowing;
    if (!mobile) return d.mobile === undefined ? [] : [FB.T('A mobile opening requires a mobile territory strategy.')];
    var t = d.mobile, p = t && profiles[t.profileId], byId = {};
    provinces.forEach(function (pr) {byId[pr.id]=pr;});
    if (!keys(t,['profileId','patronRealmId','origin','target','food','fighters','treasury','opening','command','sponsorship','hostedAccess','columns','openingCampaigns','funding','expeditionProgram','preparationId','guardedParty','civilianCamps']) || !p ||
        (t.sponsorship!==undefined ? !M.independent(t) || !t.opening || !t.command && !electedOpening(d,formId) :
          !Object.prototype.hasOwnProperty.call(realms,t.patronRealmId) || t.patronRealmId === d.id) || !d.nonTerritorial ||
        !byId[t.origin] || byId[t.origin].wasteland || !byId[t.target] || byId[t.target].wasteland ||
        !FBDATA.cultures[d.culture] || !FBDATA.religions[d.religion] || !boundedNumber(t.food,1000000000) ||
        !boundedNumber(t.treasury,1000000) || !whole(t.fighters) || !t.fighters ||
        t.opening===undefined && (t.fighters > p.members[0].population ||
        t.fighters > Math.floor(p.members[0].population*p.members[0].pledge))) return [FB.T('Invalid mobile following declaration.')];
    if (p.seasonalRound && (t.columns || t.civilianCamps || !p.seasonalRound.grounds.some(function (g) {return g.countyId===t.origin;}) ||
        p.seasonalRound.grounds.some(function (g) {return !byId[g.countyId] || byId[g.countyId].wasteland;})))
      return [FB.T('Invalid seasonal grounds for this following.')];
    if (M.independent(t) && !t.command && (d.liege || provinces.some(function (pr) {return pr.realm===d.id;})))
      return [FB.T('An independent coalition opening must be countyless and have no political superior.')];
    if (t.opening!==undefined) {
      var o=t.opening, members=Object.create(null), people=Object.create(null), actors=Object.create(null),
        recruited=Object.create(null), total=0, pairs=Object.create(null), invalid=false;
      p.members.forEach(function (m) {members[m.id]=m;});
      if (!keys(o,['principals','leaderMemberId','muster','reserves']) || !members[o.leaderMemberId] ||
          !Array.isArray(o.principals) || !o.principals.length || o.principals.length>p.members.length ||
          !Array.isArray(o.muster) || !o.muster.length || o.muster.length>64 || !bookmark)
        return [FB.T('Invalid authored mobile opening.')];
      o.principals.forEach(function (b) {
        if (!keys(b,['memberId','person']) || !members[b.memberId] || people[b.memberId]) {invalid=true;return;}
        people[b.memberId]=true;
        var ref=b.person, actorDef, identity;
        if (!plain(ref)) {invalid=true;return;}
        if (typeof ref.actorId!=='string' || actors[ref.actorId]) {invalid=true;return;}
        actors[ref.actorId]=true;
        actorDef=bookmark.opening && bookmark.opening.actors && bookmark.opening.actors[ref.actorId];
        if (M.landedBindingDefinition && M.landedBindingDefinition(d,b,realms,bookmark)) {
          identity=realms[ref.realmId].ruler;
          if (!identity || !Number.isInteger(identity.born) || bookmark.date.year-identity.born<p.minAge) invalid=true;
          return;
        }
        if (!actorDef || actorDef.ref) {invalid=true;return;}
        identity=actorDef;
        if (ref.kind==='opening_actor') {
          if (!keys(ref,['kind','actorId'])) {invalid=true;return;}
        } else if (ref.kind==='realm_ruler') {
          var ruler=d.ruler;
          if (!keys(ref,['kind','actorId','realmId','generation']) || ref.realmId!==d.id || !ruler ||
              ref.generation!==(ruler.generation!==undefined ? ruler.generation : 1) ||
              !actorDef.name || actorDef.name!==ruler.name || actorDef.born!==ruler.born || actorDef.sex!==ruler.sex ||
              actorDef.culture!==(ruler.culture || d.culture) || actorDef.religion!==d.religion) {invalid=true;return;}
        } else {invalid=true;return;}
        if (!identity || !Number.isInteger(identity.born) || bookmark.date.year-identity.born<p.minAge ||
            actorDef && !actorDef.ref && actorDef.home!==t.origin && !(M.guardedOpeningBinding && M.guardedOpeningBinding(d,b))) invalid=true;
      });
      (bookmark.realms || []).forEach(function (other) {
        var otherOpening=other.mobile && other.mobile.opening;
        if (other.id!==d.id && otherOpening && Array.isArray(otherOpening.principals) &&
            otherOpening.principals.some(function (b) {return b && b.person && actors[b.person.actorId];})) invalid=true;
      });
      if (!people[o.leaderMemberId]) invalid=true;
      o.muster.forEach(function (row) {
        if (!keys(row,['memberId','unitId','count']) || !members[row.memberId] ||
            !Object.prototype.hasOwnProperty.call(FBDATA.unitClasses,row.unitId) || FBDATA.unitClasses[row.unitId].hired ||
            !whole(row.count) || !row.count) {invalid=true;return;}
        var pair=row.memberId+'|'+row.unitId;
        if (pairs[pair]) invalid=true;pairs[pair]=true;
        recruited[row.memberId]=(recruited[row.memberId] || 0)+row.count;total+=row.count;
      });
      Object.keys(recruited).forEach(function (id) {
        if (recruited[id]>Math.floor(members[id].population*members[id].pledge)) invalid=true;
      });
      if (invalid || total!==t.fighters) return [FB.T('Invalid authored mobile opening.')];
      if (o.reserves!==undefined) {
        var reserved=Object.create(null);
        if (t.preparationId!==undefined || t.civilianCamps!==undefined || !Array.isArray(o.reserves) ||
            !o.reserves.length || o.reserves.length>p.members.length || o.reserves.some(function (row) {
              if (!keys(row,['memberId','count']) || typeof row.memberId!=='string' || !members[row.memberId] ||
                  reserved[row.memberId] || !whole(row.count) ||
                  row.count>members[row.memberId].population-(recruited[row.memberId] || 0)) return true;
              reserved[row.memberId]=true;
              return false;
            })) return [FB.T('Invalid opening reserve partition.')];
      }
    }
    if (t.funding !== undefined && (!t.command || !FB.homeAuthority || !FB.homeAuthority.fundingPolicyValid(t.funding)))
      return [FB.T('Invalid command funding policy.')];
    if (t.hostedAccess !== undefined) {
      var a = t.hostedAccess;
      var actorDef = a && bookmark && bookmark.opening && bookmark.opening.actors &&
        Object.prototype.hasOwnProperty.call(bookmark.opening.actors,a.partnerActorId) && bookmark.opening.actors[a.partnerActorId];
      if (!t.opening || !t.command && !(M.independent(t) && electedOpening(d,formId)) || !keys(a,['id','partnerRealmId','partnerActorId','countyIds','capacity','allowRecruit','duration']) ||
          typeof a.id !== 'string' || !/^[a-z][a-z0-9_]{0,47}$/.test(a.id) || hostedAccessId(d).length > 160 ||
          !Object.prototype.hasOwnProperty.call(realms,a.partnerRealmId) || a.partnerRealmId === d.id || realms[a.partnerRealmId].mobile ||
          !actorDef || !actorDef.ref || actorDef.ref.kind !== 'realm_ruler' || actorDef.ref.realmId !== a.partnerRealmId ||
          !Array.isArray(a.countyIds) || !a.countyIds.length || a.countyIds.length > 16 || a.countyIds.indexOf(t.origin) < 0 ||
          a.countyIds.some(function (pid,i) { return !Object.prototype.hasOwnProperty.call(byId,pid) || byId[pid].wasteland || a.countyIds.indexOf(pid) !== i; }) ||
          !whole(a.capacity) || a.capacity < p.members.reduce(function (n,m) {return n+m.population;},0) || a.capacity > 100000000 ||
          typeof a.allowRecruit !== 'boolean' || !whole(a.duration) || !a.duration || a.duration > 1440)
        return [FB.T('Invalid hosted opening access.')];
    }
    return [];
  };
  var validateGovernments = G.validate;
  G.validate = function () {return validateGovernments().concat(M.validateProfiles());};
  M.validate = function (s) {
    var allIds = {}, root = s.authority && s.authority.governments || {};
    function fault(rid,field) {throw new Error(FB.T('Invalid mobile coalition at {path}.',{path:'authority.governments.'+rid+'.mobile'+(field ? '.'+field : '')}));}
    if (s.mobilePastures!==undefined && (!keys(s.mobilePastures,['schema','period','used']) || s.mobilePastures.schema!==1 ||
        !whole(s.mobilePastures.period) || s.mobilePastures.period>Math.floor(s.turn/90) || !plain(s.mobilePastures.used) ||
        Object.keys(s.mobilePastures.used).length>512 || Object.keys(s.mobilePastures.used).some(function (pid) {return !s.owner[pid] || !whole(s.mobilePastures.used[pid]);}))) fault('pastures','production');
    function pool(rid,list,roster) {
      var seen = {};
      if (!Array.isArray(list) || list.length > 64) fault(rid,'people');
      list.forEach(function (c) {
        if (!keys(c,roster ? ['memberId','culture','religion','count'] : ['culture','religion','count']) || !whole(c.count) || !c.count || c.count > 100000000 ||
            !FBDATA.cultures[c.culture] || !(FBDATA.religions[c.religion] || s.faiths && s.faiths[c.religion])) fault(rid,'people');
        var key = (roster ? c.memberId : '')+'|'+c.culture+'|'+c.religion;
        if (seen[key]) fault(rid,'people'); seen[key]=true;
      });
    }
    Object.keys(root).forEach(function (rid) {
      var r = M.row(s,rid), strategy = FBDATA.governmentForms[root[rid].formId] && G.resolve(root[rid].formId).use.territory;
      if (!r) {if(strategy && strategy.mobileFollowing && !(FB.expeditionPreparation && FB.expeditionPreparation.unformed(s,rid))) fault(rid,'missing');return;}
      var p = M.profile(s,rid), moving = M.migration(s,rid), ids = {}, principals = {};
      if (moving && !M.migrationSponsorshipValid(s,moving)) fault(rid,'sponsorship');
      if (p && p.seasonalRound) {
        var marker=r.round, choice=marker && marker.lastChoice;
        if (!keys(marker,['schema','reviewedSeason','lastChoice','journey']) || Object.keys(marker).length!==(marker.journey===undefined ? 3 : 4) || marker.schema!==1 ||
            !Number.isSafeInteger(marker.reviewedSeason) || marker.reviewedSeason < -1 || marker.reviewedSeason>s.date.year*4+s.date.season ||
            (choice===null ? marker.reviewedSeason!==-1 :
              !keys(choice,['groundId','turn']) || Object.keys(choice).length!==2 || !whole(choice.turn) || choice.turn>s.turn ||
              roundSeasonAt(s,choice.turn)!==marker.reviewedSeason || !groundById(s,rid,choice.groundId))) fault(rid,'round');
        var j=marker.journey,g=j && groundById(s,rid,j.groundId),from=j && groundAt(s,rid,j.origin),
          edge=from && from.neighbors.filter(function (e) {return e.groundId===j.groundId;})[0];
        if (j!==undefined && (!keys(j,['groundId','countyId','origin','hostId','actorId','generation','departureTurn','status','arrivalTurn']) ||
            Object.keys(j).length!==9 || !g || j.countyId!==g.countyId || !s.owner[j.origin] || j.origin===j.countyId ||
            !edge || !moving || j.hostId!==moving.hostId || !s.chars[j.actorId] || !whole(j.generation) || j.generation<1 ||
            j.generation>FB.realmRulerGeneration(s,rid) || !whole(j.departureTurn) || j.departureTurn>s.turn ||
            ['moving','arrived','interrupted'].indexOf(j.status)<0 ||
            // good weather on the road can end a journey before the ground's distanceDays
            (j.status==='arrived' ? !whole(j.arrivalTurn) || j.arrivalTurn<j.departureTurn || j.arrivalTurn>s.turn : j.arrivalTurn!==null))) fault(rid,'round.journey');
      } else if (r.round!==undefined) fault(rid,'round');
      if (!keys(r,['schema','profileId','migrationId','status','serial','revision','leaderId','selection','decision','food','lastDay','lastAI',
          'worked','agreements','accounting','members','defeatKey','openingBindings','openingReserves','command','openingAccess','columns','openingCampaigns','expeditionProgram','guardedParty','camps','lastRaid','lastRaidTurn','cohesion','round','lastSettlement']) || [1,2,3].indexOf(r.schema)<0 || !p || !moving || moving.realmId !== rid ||
          !['active','settled','dispersed'].includes(r.status) || !whole(r.serial) || !whole(r.revision) || !whole(r.lastDay) || r.lastDay > s.turn ||
          r.lastAI !== undefined && (!whole(r.lastAI) || r.lastAI>Math.floor(s.turn/90)) || !boundedNumber(r.food,1000000000000) ||
          !keys(r.accounting,['initial','arrivals','dead','settled','dispersed']) || Object.keys(r.accounting).length !== 5 ||
          Object.keys(r.accounting).some(function (k) {return !whole(r.accounting[k]) || r.accounting[k]>1000000000000;}) ||
          !Array.isArray(r.members) || r.members.length > p.maxMembers || !Array.isArray(r.agreements) || r.agreements.length > p.maxAgreements ||
          !plain(r.worked) || Object.keys(r.worked).length > 64 || Object.keys(r.worked).some(function (cid) {return !s.chars[cid] || r.worked[cid] !== s.turn;}) ||
          r.defeatKey !== undefined && (typeof r.defeatKey !== 'string' || r.defeatKey.length > 512)) fault(rid);
      if (r.lastRaid!==undefined || r.lastRaidTurn!==undefined) {
        var raid=r.lastRaid;
        if (!FB.schema.valid(raid,raidReceiptSpec) || raid.schema!==1 || !whole(raid.turn) || raid.turn>s.turn || r.lastRaidTurn!==raid.turn ||
            !s.owner[raid.countyId] || !s.realms[raid.holderId] || typeof raid.hostId!=='string' || !raid.hostId ||
            !whole(raid.men) || !raid.men || !boundedNumber(raid.defenders,1000000000000) || typeof raid.success!=='boolean' ||
            !whole(raid.casualties) || raid.casualties>raid.men || !whole(raid.gold) || raid.gold>10000 || !whole(raid.food) || raid.food>100000 ||
            !raid.success && (raid.gold || raid.food)) fault(rid,'lastRaid');
        if (raid.principal!==undefined && !savedPrincipal(s,rid,raid.principal)) fault(rid,'lastRaid.principal');
      }
      var st=r.lastSettlement;
      if (st!==undefined && (!keys(st,['schema','turn','countyId','count','final','principal']) || Object.keys(st).length!==6 ||
          st.schema!==1 || !whole(st.turn) || st.turn>s.turn || !s.owner[st.countyId] || !whole(st.count) || !st.count ||
          st.count>r.accounting.settled || typeof st.final!=='boolean' || st.final && r.status!=='settled' ||
          !savedPrincipal(s,rid,st.principal))) fault(rid,'lastSettlement');
      var declaration=(FB.campaignBookmark(s).realms || []).filter(function (d) {return d.id===rid;})[0];
      var opening=declaration && declaration.mobile && declaration.mobile.opening;
      if (r.schema===1 && (r.openingBindings!==undefined || opening) || r.schema>=2 &&
          (!opening || !Array.isArray(r.openingBindings) || r.openingBindings.length!==opening.principals.length)) fault(rid,'openingBindings');
      if (r.schema>=2) {
        var boundIds={};
        r.openingBindings.forEach(function (b,i) {
          var expected=opening.principals[i], ref=b && b.person, c=b && s.chars[b.characterId];
          if (!keys(b,['memberId','characterId','person']) || b.memberId!==expected.memberId || !c ||
              c.id!==undefined && c.id!==b.characterId || boundIds[b.characterId] ||
              !ref || JSON.stringify(ref)!==JSON.stringify(expected.person)) fault(rid,'openingBindings');
          // Character ids are omitted on the wire; the actor index and binding
          // retain the canonical ids before the codec expands characters.
          if (!s.bookmarkSetup || s.bookmarkSetup.actors[ref.actorId]!==b.characterId) fault(rid,'openingBindings');
          boundIds[b.characterId]=true;
        });
      }
      var reserves=opening && opening.reserves, reserveMarker=r.openingReserves;
      if (reserves===undefined) {if (reserveMarker!==undefined) fault(rid,'openingReserves');}
      else if (!keys(reserveMarker,['schema','allocations']) || reserveMarker.schema!==1 ||
          !Array.isArray(reserveMarker.allocations) || reserveMarker.allocations.length!==reserves.length ||
          reserveMarker.allocations.some(function (part,i) {
            return !keys(part,['memberId','count']) || part.memberId!==reserves[i].memberId ||
              !whole(part.count) || part.count!==reserves[i].count;
          })) fault(rid,'openingReserves');
      if (r.status === 'active' && (!strategy || !strategy.mobileFollowing || s.realms[rid].alive === false || moving.status === 'settled' || moving.status === 'failed') ||
          r.status === 'settled' && (strategy.mobileFollowing || moving.status !== 'settled' || M.total(s,rid) !== 0) ||
          r.status === 'dispersed' && (s.realms[rid].alive !== false || M.total(s,rid) !== 0)) fault(rid,'status');
      r.members.forEach(function (m) {
        if (!keys(m,['id','principal','scope','basis','continuity','weight','pledge','allegiance','civilians','reserve','support','lastGainTurn']) ||
            typeof m.id !== 'string' || !m.id || m.id.length>160 || ids[m.id] || !keys(m.principal,['kind','id']) || m.principal.kind !== 'character' ||
            !s.chars[m.principal.id] || principals[m.principal.id] || !keys(m.scope,['kind','id']) || !Q.isRealmReference(m.scope) || m.scope.id !== rid ||
            m.basis !== 'following' || m.continuity !== 'member' || !whole(m.weight) || !m.weight || m.weight > 100 ||
            !boundedNumber(m.pledge,p.recruitShare) || typeof m.allegiance !== 'boolean') fault(rid,'members');
        if (p.cohesionPolicy ? !boundedNumber(m.support,100) || !whole(m.lastGainTurn) || m.lastGainTurn>s.turn :
            m.support!==undefined || m.lastGainTurn!==undefined) fault(rid,'support');
        if(r.status==='active' && moving.courtIds.indexOf(m.principal.id)<0 &&
            !(M.separatePartyMember && M.separatePartyMember(s,rid,m.principal.id))) fault(rid,'court');
        ids[m.id]=true; principals[m.principal.id]=true; pool(rid,m.civilians,false); pool(rid,m.reserve,false);
      });
      validateCohesion(s,rid,p);
      if (r.leaderId !== null && (!principals[r.leaderId] || !s.chars[r.leaderId])) fault(rid,'leader');
      if (r.selection !== null) {
        if (!keys(r.selection,['votes']) || !plain(r.selection.votes) || Object.keys(r.selection.votes).some(function (mid) {
          return !ids[mid] || !principals[r.selection.votes[mid]];
        })) fault(rid,'selection');
      }
      if (r.decision !== null && (!keys(r.decision,['operation','terms','approvals']) || !proposalAction(r.decision.operation) ||
          !validTerms(proposalAction(r.decision.operation),r.decision.terms) || !plain(r.decision.approvals) ||
          Object.keys(r.decision.approvals).some(function (mid) {var m = member(s,rid,mid);return !m || r.decision.approvals[mid] !== m.principal.id;}))) fault(rid,'decision');
      if (r.decision && r.decision.operation==='extraction' && (!extractionTerms[r.decision.terms.kind] ||
          !FB.schema.valid(r.decision.terms,extractionTerms[r.decision.terms.kind]))) fault(rid,'decision');
      if (FB.expeditionPrograms) FB.expeditionPrograms.validateCorridor(s,rid);
      M.agreements(s,rid).forEach(function (a) {
        var key = rid+'|'+a.id;
        if (!keys(a,['id','kind','partnerId','countyIds','capacity','allowRecruit','price','duration','levy','status','startTurn','endTurn','harvestPeriod','generations','programStepId','accessOrigin','extraction']) ||
            typeof a.id !== 'string' || !a.id || a.id.length>160 || allIds[key] || ['access','tribute','protection'].indexOf(a.kind) < 0 || !s.realms[a.partnerId] || a.partnerId === rid ||
            ['offered','active','ended'].indexOf(a.status) < 0 || !whole(a.price) || !whole(a.duration) || !a.duration || a.duration > 1440 ||
            !whole(a.startTurn) || a.startTurn>s.turn || !whole(a.endTurn) || a.endTurn <= a.startTurn || a.endTurn-a.startTurn !== a.duration ||
            !Number.isSafeInteger(a.harvestPeriod) || a.harvestPeriod < -1 || a.harvestPeriod > Math.floor(s.turn/90) || !Array.isArray(a.generations) || a.generations.length !== 2 || a.generations.some(function (n) {return !whole(n);}) ||
            a.kind === 'access' && (!Array.isArray(a.countyIds) || !a.countyIds.length || a.countyIds.length > 16 || !whole(a.capacity) || !a.capacity || typeof a.allowRecruit !== 'boolean' ||
              a.countyIds.some(function (pid,i) {return !s.owner[pid] || a.countyIds.indexOf(pid) !== i;})) ||
            a.kind !== 'access' && !whole(a.levy)) fault(rid,'agreements');
        if (a.extraction!==undefined && (!keys(a.extraction,['schema','countyId','threat','paidTurn','principal']) ||
            Object.keys(a.extraction).length!==(a.extraction.principal===undefined ? 3 : 5) ||
            a.extraction.schema!==1 || a.extraction.threat!=='raid' || !s.owner[a.extraction.countyId] || a.kind==='access' ||
            a.price<1 || a.price>10000 || a.kind==='tribute' && a.levy!==0 || a.kind==='protection' && !a.levy)) fault(rid,'extraction');
        if (a.extraction && a.extraction.principal!==undefined && (a.status==='offered' || !whole(a.extraction.paidTurn) ||
            a.extraction.paidTurn>s.turn || a.extraction.paidTurn!==a.startTurn || !savedPrincipal(s,rid,a.extraction.principal) ||
            a.extraction.principal.generation!==a.generations[0])) fault(rid,'extraction.payment');
        allIds[key]=true;
      });
      var hosted = declaration && declaration.mobile && declaration.mobile.hostedAccess, marker = r.openingAccess;
      if (!hosted) { if (marker !== undefined) fault(rid,'openingAccess'); }
      else {
        var independentHost=M.independent(declaration.mobile) && !declaration.mobile.command;
        if (!keys(marker,['schema','id','startTurn','generations'].concat(independentHost ? ['authority'] : [])) ||
            Object.keys(marker).length !== (independentHost ? 5 : 4) || marker.schema !== 1 ||
            marker.id !== hostedAccessId(declaration) || marker.startTurn !== 0 || !Array.isArray(marker.generations) ||
            marker.generations.length !== 2 || marker.generations.some(function (n,i) {
              return !whole(n) || !n || n > FB.realmRulerGeneration(s,i ? FB.startRealmId(s,hosted.partnerRealmId) : rid);
            })) fault(rid,'openingAccess');
        if (independentHost) {
          var next=hosted.partnerRealmId, sourceRealms=FB.campaignBookmark(s).realms || [], seenCourts={};
          if (!Array.isArray(marker.authority) || !marker.authority.length || marker.authority.length>16) fault(rid,'openingAccess');
          marker.authority.forEach(function (entry,index) {
            var source=sourceRealms.filter(function (d) {return d.id===next;})[0],c=entry && s.chars[entry.characterId];
            var actor=index===0 && FB.bookmarkActor(s,hosted.partnerActorId), ruler=source && source.ruler;
            // The named host can be an elected magistrate with a generated character id.
            var originalId=index===0 ? actor && actor.id : source && FB.openingRulerCharacterId(source);
            if (!keys(entry,['realmId','characterId','generation']) || Object.keys(entry).length!==3 || !source || seenCourts[next] ||
                entry.realmId!==next || !c || entry.characterId!==originalId ||
                entry.generation!==(ruler && ruler.generation!==undefined ? ruler.generation : 1)) fault(rid,'openingAccess');
            seenCourts[next]=true;next=source.liege;
          });
          if (next) fault(rid,'openingAccess');
        }
        var grant = M.agreements(s,rid).filter(function (a) {return a.id === marker.id;})[0];
        if (!grant && s.turn < hosted.duration && r.status === 'active' || grant &&
            (grant.kind !== 'access' || grant.partnerId !== FB.startRealmId(s,hosted.partnerRealmId) || grant.price !== 0 || grant.levy !== undefined ||
              grant.duration !== hosted.duration || grant.capacity !== hosted.capacity || grant.allowRecruit !== hosted.allowRecruit ||
              grant.startTurn !== 0 || grant.status === 'offered' || JSON.stringify(grant.countyIds) !== JSON.stringify(hosted.countyIds) ||
              JSON.stringify(grant.generations) !== JSON.stringify(marker.generations))) fault(rid,'openingAccess');
      }
      (s.armies || []).filter(function (a) {return a.realm===rid && a.mobileFollowing;}).forEach(function (a) {
        pool(rid,a.mobileRoster,true);
        if ((a.id !== moving.hostId && !(M.columnHostOwned && M.columnHostOwned(s,rid,a))) || a.migrationId !== moving.id || sum(a.mobileRoster) !== a.men || a.mobileRoster.some(function (c) {return !ids[c.memberId];}) ||
            typeof a.mobileCourt !== 'boolean' || !boundedNumber(a.mobileFood,1000000000000) ||
            a.mobileProvisionTurn!==undefined && (!Number.isInteger(a.mobileProvisionTurn) || a.mobileProvisionTurn>s.turn) ||
            a.mobileCourt && moving.at !== a.at || (a.path || []).some(function (pid) {return !s.owner[pid];}) ||
            !plain(a.units) || Object.keys(a.units).some(function (id) {return !whole(a.units[id]);}) || Object.keys(a.units).reduce(function (n,id) {return n+a.units[id];},0)!==a.men) fault(rid,'host');
      });
      var host = M.host(s,rid);
      if (r.status==='active' && host && !host.mobileFollowing) fault(rid,'host');
      if (r.accounting.initial+r.accounting.arrivals-r.accounting.dead-r.accounting.settled-r.accounting.dispersed !== M.total(s,rid)) fault(rid,'conservation');
    });
    (s.armies || []).forEach(function (a) {if(a.mobileFollowing && !M.row(s,a.realm)) fault(a.realm,'orphan_host');});
    return true;
  };
})();
