/* Fallowborn — holy wars.
   One global, two-camp campaign may prepare or fight alongside the ordinary
   bilateral-war model. Religious heads call; sovereign volunteers field one
   ordinary host each; objective counties are occupied temporarily and change
   ownership only at settlement. All saved fields are additive to save v3. */
window.FB = window.FB || {};

(function () {
  'use strict';

  FB.msg('news.holywar.cause_submission',
    '{realm} submits to religious oversight, paying {money:amount} to {head} and losing {loss} popular support in the protected counties. The accusation no longer permits a campaign against this court.');
  FB.msg('news.holywar.cause_resistance',
    '{realm} refuses the religious demands. A campaign remains possible; no land changes hands.');

  function B(key, fallback) {
    var value = FBDATA.balance[key];
    return value === undefined ? fallback : value;
  }

  var CAMPAIGN_SYSTEM = 'great_holy_wars';
  function config(state, religionId) {
    if (!FB.systemEnabled(state, CAMPAIGN_SYSTEM, { faith:religionId })) return null;
    var religion = FB.religionOf(religionId, state);
    return religion && religion.head && religion.head.holderKind !== 'character' &&
      religion.head.greatHolyWar || null;
  }

  FB.greatHolyWarsEnabled = function (state) {
    return FB.systemAvailable(state, 'great_holy_wars');
  };

  function enabledCampaign(state) {
    var campaign = state && state.greatHolyWar;
    return campaign && FB.systemEnabled(state, 'great_holy_wars', {
      faith:campaign.callingReligion, realm:campaign.callerRealm
    }) ? campaign : null;
  }

  function papalFaith(state, religionId) {
    return FB.faithHasSystem && FB.faithHasSystem(religionId, 'papacy', state);
  }

  function callingGroup(state, religionId) {
    return FB.faithGroup(religionId, state);
  }

  FB.holyWarCampaignType = function (state, religionId) {
    return FB.faithValue(state, religionId, 'holyWarTradition').value || 'other';
  };
  FB.holyWarName = function (state, religionId) {
    var type = FB.holyWarCampaignType(state, religionId);
    return type === 'crusade' ? FB.T('Crusade') : type === 'jihad' ? FB.T('Jihad') :
      type === 'sacred' ? FB.T('Sacred War') : FB.T('Holy War');
  };
  FB.holyWarNameParam = function (state, religionId) {
    return { $message:FB.msg('news.holywar.campaign_name', {
      forms:{ select:'value', param:'type', cases:{ crusade:'Crusade',
        jihad:'Jihad', sacred:'Sacred War', other:'Holy War' } }
    }, { type:FB.holyWarCampaignType(state, religionId) }) };
  };

  function opposedToCall(state, religionId, callingReligion) {
    var relation = FB.faithRelation(state, religionId, callingReligion);
    return relation === 'hostile' || relation === 'foreign';
  }

  function dateNumber(date) {
    return date.year * 360 + date.season * 90 + (date.day - 1);
  }

  function dateReached(state, date) {
    return !!date && dateNumber(state.date) >= dateNumber(date);
  }

  /* Cause declarations share the ordinary head, coalition and settlement owners.
     A protector is a territorial court, including its actual subordinate holders. */
  var causeIdSpec = {type:'string',pattern:'^[a-z][a-z0-9_]{0,79}$'};
  var causeDateSpec = {type:'object',fields:{year:{type:'integer',min:1,max:9999},
    season:{type:'integer',min:0,max:3},day:{type:'integer',min:1,max:90}}};
  var causeSpec = {type:'object',fields:{
    schema:{value:1}, kind:{value:'protector_heresy'}, bookmarkId:{type:'string',pattern:'^[a-z0-9_]{1,80}$'},
    religion:{type:'string',ref:{table:'religions'}}, authorityOfficeId:causeIdSpec,
    kingdomId:causeIdSpec, name:{type:'string',nonblank:true,maxLength:160},
    desc:{type:'string',nonblank:true,maxLength:2000},
    firstDate:causeDateSpec, lastDate:causeDateSpec,
    protectorRealmIds:{type:'array',minItems:1,maxItems:16,unique:true,items:causeIdSpec},
    provinceIds:{type:'array',minItems:1,maxItems:32,unique:true,items:causeIdSpec},
    submission:{type:'object',fields:{gold:{type:'integer',min:1,max:100000},
      supportLoss:{type:'integer',min:1,max:50}}},
    ai:{type:'object',fields:{submitChance:{type:'number',min:0,max:1},
      callChance:{type:'number',min:0,max:1}}}
  },test:function (d,c) {
    if (dateNumber(d.firstDate) > dateNumber(d.lastDate)) return false;
    var raw = c.data.bookmarks[d.bookmarkId];
    if (!raw) return c.data === FBDATA && FB.bookmarkSources &&
      FB.bookmarkSources.nativeSelectorKnowsBookmark(d.bookmarkId);
    if (FB.bookmarkSources && FB.bookmarkSources.unreviewedReference(raw)) return true;
    return FB.bookmarkRevisions(d.bookmarkId,raw).some(function (b) {
      return !!b.kingdoms[d.kingdomId] && d.protectorRealmIds.every(function (rid) {
        return b.realms.some(function (r) {return r.id === rid;});
      }) && d.provinceIds.every(function (pid) {
        return b.provinces.some(function (p) {return p.id === pid && !p.wasteland &&
          b.duchies[p.duchy] && b.duchies[p.duchy].kingdom === d.kingdomId;});
      });
    });
  }};
  FB.holyWarCauseCatalogFaults = function (data) {
    return FB.schema.faults(data.holyWarCauses || {},{type:'object',maxProperties:64,
      keys:causeIdSpec,values:causeSpec},'holyWarCauses',{data:data});
  };
  function causeDefinition(id) {
    var table = FBDATA.holyWarCauses || {};
    return Object.prototype.hasOwnProperty.call(table,id) ? table[id] : null;
  }
  function causeRealm(state, id) { return FB.startRealmId ? FB.startRealmId(state,id) : id; }
  function causeRuler(state,rid) {
    return rid === 'player' ? state.chars[state.player.charId] : FB.realmRulerCharacterSnapshot(state,rid);
  }
  function causeAccount(state,rid) {
    var publicAccount = FB.treasuryPublicAccountSnapshot(state,rid);
    if (publicAccount) return Object.assign({kind:'public'},publicAccount);
    if (rid === 'player' && state.realms.player && state.realms.player.alive &&
        !FB.treasurySeparated(state,rid) && state.treasuryAccounting && state.treasuryAccounting.mode === 'active') {
      return {kind:'dynastic',realmId:rid,gold:state.player.gold,available:FB.treasuryAvailable(state,rid)};
    }
    return null;
  }
  function causeResponse(state,id,rid) {
    return (state.holyWarCauseResponses || []).filter(function (r) {
      return r.causeId === id && r.declaredRealmId === rid;
    })[0] || null;
  }
  function causeOpen(state,d) {
    return !!(d && state.start && state.start.id === d.bookmarkId && config(state,d.religion) &&
      dateNumber(state.date) >= dateNumber(d.firstDate) && dateNumber(state.date) <= dateNumber(d.lastDate));
  }
  function protectorControls(state,rid,pid) {
    var holder = state.holder[pid] || state.owner[pid], seen = {};
    if (!state.owner[pid] || sovereignRealm(state,holder) !== sovereignRealm(state,state.owner[pid])) return false;
    while (holder && !seen[holder]) {
      if (holder === rid) return true;
      seen[holder] = true;
      holder = state.realms[holder] && state.realms[holder].liege;
    }
    return false;
  }
  function causeAuthority(state,d) {
    var religion = FB.religionOf(d.religion,state), head = FB.religiousHeadSnapshot(state,d.religion);
    if (!religion || !religion.head || religion.head.officeId !== d.authorityOfficeId || !head ||
        FB.intrigueRealmRulerCaptive && FB.intrigueRealmRulerCaptive(state,head.id)) return null;
    if (papalFaith(state,d.religion)) {
      var p = FB.papacyState(state,d.religion), o = p && p.obediences[p.romanObedience];
      var gate = FBDATA.papacy.authority.gates.greatHolyWar;
      if (!o || !o.claimantId || !state.chars[o.claimantId] || state.chars[o.claimantId].dead ||
          o.authority < gate || Object.keys(p.obediences).filter(function (id) {
            return p.obediences[id].status === 'active';
          }).length > 1) return null;
    }
    return head;
  }
  function protectorTarget(state,id,declared,committed) {
    var d = causeDefinition(id), rid = causeRealm(state,declared), realm = state.realms[rid];
    var response = causeResponse(state,id,declared);
    if (!d || d.protectorRealmIds.indexOf(declared) < 0 || !realm || !realm.alive ||
        !FB.faithInFold(state,d.religion,FB.realmReligionId(state,rid)) ||
        response && response.disposition === 'submitted' || !committed && !causeOpen(state,d)) return null;
    var authority = causeAuthority(state,d);
    if (!committed && authority && sovereignRealm(state,authority.id) === sovereignRealm(state,rid)) return null;
    var ruler = causeRuler(state,rid);
    if (!ruler || ruler.dead) return null;
    var counties = d.provinceIds.filter(function (pid) {return !!FB.world.byId[pid] && protectorControls(state,rid,pid);});
    if (!counties.length) return null;
    var development = developmentTotal(state,counties);
    return {targetId:'cause:' + id + ':' + declared,causeId:id,declaredRealmId:declared,
      protectorRealmId:rid,rulerId:ruler.id,generation:FB.realmRulerGeneration(state,rid),
      kingdomId:d.kingdomId,objectiveCounties:counties,holyCounties:[],holyPriority:0,
      heartlandLoss:development,objectiveDevelopment:development,totalDevelopment:development};
  }
  function causeTargets(state,religionId) {
    var out = [];
    Object.keys(FBDATA.holyWarCauses || {}).sort().forEach(function (id) {
      var d = causeDefinition(id);
      if (d.religion !== religionId || !causeOpen(state,d) || !causeAuthority(state,d)) return;
      d.protectorRealmIds.forEach(function (rid) {
        var target = protectorTarget(state,id,rid,false);
        if (target) out.push(target);
      });
    });
    return out;
  }
  FB.holyWarCauseText = function (state,id,field) {
    var d = causeDefinition(id);
    if (!d) return '';
    if (field === 'name' && d.name === 'Campaign against protectors of heresy')
      return FB.T('Campaign against protectors of heresy');
    if (field === 'desc' && d.desc === 'The religious head demands funded religious oversight and public submission. Resistance permits a campaign; only occupied objectives can enter its settlement.')
      return FB.T('The religious head demands funded religious oversight and public submission. Resistance permits a campaign; only occupied objectives can enter its settlement.');
    return FB.dataText(state,null,'holyWarCause',id,d,field,{});
  };
  FB.holyWarCauseReview = function (state,id,declared) {
    var d = causeDefinition(id), campaign = enabledCampaign(state);
    var matching = campaign && campaign.cause && campaign.cause.id === id &&
      campaign.cause.declaredRealmId === declared && campaign.phase !== 'settlement';
    var target = d && protectorTarget(state,id,declared,matching), head = d && causeAuthority(state,d);
    if (!target || !head || campaign && !matching) return null;
    var rid = target.protectorRealmId, response = causeResponse(state,id,declared);
    var funds = causeAccount(state,rid), payee = causeAccount(state,head.id);
    var publicReady = FB.governments.publicAuthorityReadiness(state,rid).allowed &&
      FB.ageOf(causeRuler(state,rid),state.date.year) >= 16 &&
      !(FB.intrigueRealmRulerCaptive && FB.intrigueRealmRulerCaptive(state,rid));
    var allowed = !!(funds && payee && funds.available >= d.submission.gold && publicReady &&
      !(FB.intrigueRealmRulerCaptive && FB.intrigueRealmRulerCaptive(state,rid)) && rid !== head.id);
    var stamp = JSON.stringify([id,declared,rid,target.rulerId,target.generation,head.id,
      FB.realmRulerGeneration(state,head.id),FB.mods.fingerprint(d),state.turn,
      campaign && [campaign.id,campaign.phase,campaign.objectiveCounties],target.objectiveCounties,
      funds,payee,response,allowed]);
    return {causeId:id,declaredRealmId:declared,realmId:rid,headRealmId:head.id,
      rulerId:target.rulerId,gold:d.submission.gold,supportLoss:d.submission.supportLoss,
      accountKind:funds && funds.kind || null,
      provinceIds:target.objectiveCounties.slice(),canSubmit:allowed,
      canResist:publicReady && !response,stamp:stamp};
  };
  FB.holyWarCausePlayerOptions = function (state) {
    var out = [];
    Object.keys(FBDATA.holyWarCauses || {}).sort().forEach(function (id) {
      causeDefinition(id).protectorRealmIds.forEach(function (rid) {
        if (causeRealm(state,rid) !== 'player') return;
        var review = FB.holyWarCauseReview(state,id,rid);
        if (review) out.push(review);
      });
    });
    return out;
  };
  FB.respondHolyWarCause = function (state,review,submit) {
    if (!review || typeof submit !== 'boolean') return false;
    var fresh = FB.holyWarCauseReview(state,review.causeId,review.declaredRealmId);
    if (!fresh || fresh.stamp !== review.stamp || !(submit ? fresh.canSubmit : fresh.canResist)) return false;
    if (submit && !FB.treasuryTransfer(state,fresh.realmId,fresh.headRealmId,fresh.gold,false)) return false;
    if (submit) fresh.provinceIds.forEach(function (pid) {FB.adjustCountySupport(state,pid,-fresh.supportLoss);});
    var records = state.holyWarCauseResponses || (state.holyWarCauseResponses = []);
    var old = causeResponse(state,fresh.causeId,fresh.declaredRealmId);
    if (old) records.splice(records.indexOf(old),1);
    records.push({causeId:fresh.causeId,declaredRealmId:fresh.declaredRealmId,realmId:fresh.realmId,
      rulerId:fresh.rulerId,generation:FB.realmRulerGeneration(state,fresh.realmId),turn:state.turn,
      disposition:submit ? 'submitted' : 'resisted',payeeRealmId:fresh.headRealmId,
      gold:submit ? fresh.gold : 0,supportLoss:submit ? fresh.supportLoss : 0,provinceIds:fresh.provinceIds.slice()});
    FB.news(state,submit ? FB.message('news.holywar.cause_submission',
      {realm:realmName(state,fresh.realmId),head:realmName(state,fresh.headRealmId),amount:fresh.gold,loss:fresh.supportLoss}) :
      FB.message('news.holywar.cause_resistance',{realm:realmName(state,fresh.realmId)}));
    if (submit && state.greatHolyWar && state.greatHolyWar.cause &&
        state.greatHolyWar.cause.id === fresh.causeId && state.greatHolyWar.cause.declaredRealmId === fresh.declaredRealmId) {
      var campaign = state.greatHolyWar;
      campaign.result = {outcome:'submitted',reason:'submission',turn:state.turn};
      markVowOutcomes(state,campaign);
      finalize(state,campaign);
    }
    return true;
  };

  FB.holyWarCauseReferencesCharacter = function (state,characterId) {
    if (!state || !characterId) return false;
    var campaign = state.greatHolyWar;
    if (campaign && campaign.cause && campaign.cause.rulerId === characterId) return true;
    return (state.holyWarCauseResponses || []).some(function (r) {return r.rulerId === characterId;});
  };

  FB.validateHolyWarCauseState = function (state) {
    function need(ok) {if (!ok) throw new Error(FB.T('Invalid holy-war cause state.'));}
    function knownRealm(id) {return typeof id === 'string' && (id === 'player' || Object.prototype.hasOwnProperty.call(state.realms,id));}
    var expanded = null;
    function principal(rid,cid,generation) {
      if (!knownRealm(rid) || typeof cid !== 'string' || !Object.prototype.hasOwnProperty.call(state.chars,cid) ||
          !Number.isSafeInteger(generation) || generation < 1 || generation > 1000000) return false;
      if (!state.realms[rid]) return rid === 'player';
      if (!expanded) expanded = FB.save.expandedSnapshot(state);
      var currentGeneration = FB.realmRulerGeneration(expanded,rid);
      if (currentGeneration < generation) return false;
      var ruler = causeRuler(expanded,rid);
      return currentGeneration !== generation || !ruler || ruler.id === cid;
    }
    var seen = {};
    if (state.holyWarCauseResponses !== undefined) {
      need(Array.isArray(state.holyWarCauseResponses) && state.holyWarCauseResponses.length <= 1024);
      state.holyWarCauseResponses.forEach(function (r) {
        need(r && Object.keys(r).sort().join(',') === 'causeId,declaredRealmId,disposition,generation,gold,payeeRealmId,provinceIds,realmId,rulerId,supportLoss,turn');
        var d = causeDefinition(r.causeId), key = r.causeId + ':' + r.declaredRealmId;
        need(d && state.start.id === d.bookmarkId && d.protectorRealmIds.indexOf(r.declaredRealmId) >= 0 && !seen[key]);
        seen[key] = true;
        need((r.realmId === r.declaredRealmId || r.realmId === 'player' && state.start.rulerRealmId === r.declaredRealmId) &&
          principal(r.realmId,r.rulerId,r.generation) && knownRealm(r.payeeRealmId) &&
          Number.isSafeInteger(r.turn) && r.turn >= 0 && r.turn <= state.turn &&
          ['submitted','resisted'].indexOf(r.disposition) >= 0 &&
          r.gold === (r.disposition === 'submitted' ? d.submission.gold : 0) &&
          r.supportLoss === (r.disposition === 'submitted' ? d.submission.supportLoss : 0) &&
          Array.isArray(r.provinceIds) && r.provinceIds.length > 0 && new Set(r.provinceIds).size === r.provinceIds.length &&
          r.provinceIds.every(function (pid) {return d.provinceIds.indexOf(pid) >= 0;}));
      });
    }
    var c = state.greatHolyWar, marker = c ? c.cause : undefined;
    if (marker !== undefined) {
      need(!!marker && typeof marker === 'object' && !Array.isArray(marker));
      need(Object.keys(marker).sort().join(',') === 'declaredRealmId,generation,id,protectorRealmId,rulerId,schema' && marker.schema === 1);
      var d = causeDefinition(marker.id);
      need(d && state.start.id === d.bookmarkId && c.callingReligion === d.religion && c.targetKingdom === d.kingdomId &&
        d.protectorRealmIds.indexOf(marker.declaredRealmId) >= 0 &&
        (marker.protectorRealmId === marker.declaredRealmId || marker.protectorRealmId === 'player' && state.start.rulerRealmId === marker.declaredRealmId) &&
        principal(marker.protectorRealmId,marker.rulerId,marker.generation) &&
        Array.isArray(c.objectiveCounties) && c.objectiveCounties.length > 0 && new Set(c.objectiveCounties).size === c.objectiveCounties.length &&
        c.objectiveCounties.every(function (pid) {return d.provinceIds.indexOf(pid) >= 0;}) &&
        Array.isArray(c.holyCounties) && c.holyCounties.length === 0);
      var callDate = dateNumber(state.date) - (state.turn - c.calledTurn);
      need(Number.isSafeInteger(c.calledTurn) && c.calledTurn >= 0 && c.calledTurn <= state.turn &&
        callDate >= dateNumber(d.firstDate) && callDate <= dateNumber(d.lastDate));
    }
    return true;
  };

  function realmName(state, rid) {
    if (rid === 'player') {
      if (state.realms.player && state.realms.player.name) return FB.realmNameParam(state, state.realms.player);
      var pc = state.chars && state.chars[state.player.charId];
      return pc ? FB.fullName(pc) : 'player';
    }
    return FB.realmNameParam(state, rid);
  }

  function ownerFaith(state, pid) {
    var rid = state.owner && state.owner[pid];
    return rid && FB.realmReligionId(state, rid) || null;
  }

  function countyLost(state, religionId, pid) {
    var ownerReligion = ownerFaith(state, pid);
    return !!ownerReligion &&
      !FB.faithInFold(state, religionId, ownerReligion);
  }

  function sovereignRealm(state, rid) {
    if (!rid) return null;
    if (rid === 'player') return FB.isPlayerSovereign(state) ? 'player' : FB.playerRealmId(state);
    return FB.topRealm(state, rid);
  }

  function livingSovereign(state, rid) {
    if (rid === 'player') return FB.isPlayerSovereign(state);
    var realm = state.realms[rid];
    return !!(realm && realm.alive && !realm.liege);
  }

  function participantRealmValid(state, participant) {
    if (!participant || !participant.realm) return false;
    if (participant.mobileVow) return mobileVowCurrent(state, participant);
    if (!participant.sovereign) return participant.realm === 'player';
    return livingSovereign(state, participant.realm);
  }

  function participantOf(campaign, camp, rid) {
    var list = campaign && campaign.participants && campaign.participants[camp] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].realm === rid) return list[i];
    }
    return null;
  }

  function addParticipant(campaign, camp, record) {
    var list = campaign.participants[camp];
    var old = participantOf(campaign, camp, record.realm);
    if (old) {
      if (record.mandatory) old.mandatory = true;
      return old;
    }
    list.push(record);
    return record;
  }

  function voluntaryCount(campaign, camp) {
    var list = campaign.participants[camp], count = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].voluntary && !list[i].mandatory && list[i].realm !== 'player') count++;
    }
    return count;
  }

  function contribution(campaign, rid) {
    var value = campaign.contribution[rid];
    return typeof value === 'number' && isFinite(value) ? value : 0;
  }

  function addContribution(state, campaign, rid, points) {
    if (!rid || !isFinite(points) || points <= 0) return;
    if (rid === 'player' && FB.campaignModBonus) {
      points *= Math.max(0, 1 + FB.campaignModBonus(state, 'contribution'));
    }
    campaign.contribution[rid] = contribution(campaign, rid) + points;
  }

  FB.addGreatHolyWarContribution = function (state, rid, points) {
    var campaign = enabledCampaign(state);
    if (!campaign) return false;
    addContribution(state, campaign, rid, points);
    return true;
  };

  function ensureHistory(state) {
    var history = state.greatHolyWarHistory;
    if (!history || typeof history !== 'object' || Array.isArray(history)) {
      history = {};
      state.greatHolyWarHistory = history;
    }
    if (!isFinite(history.sequence) || history.sequence < 0) history.sequence = 0;
    if (!history.firstCall || typeof history.firstCall !== 'object') history.firstCall = {};
    if (!history.firstLaunched || typeof history.firstLaunched !== 'object') history.firstLaunched = {};
    if (!history.unlockChecked || typeof history.unlockChecked !== 'object') {
      history.unlockChecked = {};
    }
    if (!history.sacredLossSince || typeof history.sacredLossSince !== 'object') {
      history.sacredLossSince = {};
    }
    if (!history.cooldownUntil || typeof history.cooldownUntil !== 'object') {
      history.cooldownUntil = {};
    }
    if (!history.headState || typeof history.headState !== 'object') history.headState = {};
    if (!Array.isArray(history.campaigns)) history.campaigns = [];
    return history;
  }

  function ensurePlayerState(state) {
    if (state.player.greatHolyWar === undefined) {
      state.player.greatHolyWar = null;
    }
    if (state.player.greatHolyWar &&
        (typeof state.player.greatHolyWar !== 'object' ||
         Array.isArray(state.player.greatHolyWar))) {
      state.player.greatHolyWar = null;
    }
    return state.player.greatHolyWar;
  }

  FB.ensureGreatHolyWar = function (state) {
    if (!FB.systemAvailable(state, 'great_holy_wars') ||
        state && state.greatHolyWar && !enabledCampaign(state)) return null;
    if (!state) return null;
    ensureHistory(state);
    ensurePlayerState(state);
    if (state.greatHolyWar === undefined) state.greatHolyWar = null;
    return state.greatHolyWar;
  };

  function sacredTargets(conf) {
    return conf && Array.isArray(conf.sacredTargets) ? conf.sacredTargets : [];
  }

  function sacredForKingdom(state, religionId, kingdomId, lostOnly) {
    var conf = config(state, religionId), rows = sacredTargets(conf), out = [];
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i] || rows[i].kingdom !== kingdomId || !Array.isArray(rows[i].counties)) continue;
      for (var j = 0; j < rows[i].counties.length; j++) {
        var pid = rows[i].counties[j];
        if (!FB.world.byId[pid] || out.indexOf(pid) >= 0) continue;
        if (!lostOnly || countyLost(state, religionId, pid)) out.push(pid);
      }
    }
    return out;
  }

  function objectiveRecord(state, religionId, kingdomId, specialFirst) {
    var counties = FB.kingdomCounties(kingdomId).slice();
    if (!counties.length) return null;
    var objectives = [];
    var originalFaith = 0, total = 0, lostDev = 0, totalDev = 0;
    for (var i = 0; i < counties.length; i++) {
      var pid = counties[i], province = FB.world.byId[pid];
      if (!province || province.wasteland) continue;
      total++;
      /* This is the authored historical heartland used to decide whether a
         head may call for restoration, not a claim that today's population or
         controller still follows it. */
      if (FB.faithInFold(state, religionId, province.religion)) originalFaith++;
      var dev = state.dev[pid] || 1;
      totalDev += dev;
      var currentFaith = ownerFaith(state, pid);
      if (currentFaith && !FB.faithInFold(state, religionId, currentFaith)) {
        objectives.push(pid);
        lostDev += dev;
      }
    }
    if (!objectives.length) return null;
    var holy = sacredForKingdom(state, religionId, kingdomId, true);
    var heartland = total > 0 && originalFaith > total / 2 && lostDev > totalDev / 2;
    if (!specialFirst && !holy.length && !heartland) return null;
    return {
      kingdomId:kingdomId,
      objectiveCounties:objectives,
      holyCounties:holy,
      holyPriority:holy.length,
      heartlandLoss:lostDev,
      objectiveDevelopment:lostDev,
      totalDevelopment:totalDev
    };
  }

  /* Eligible targets are frozen only when a call is made. Lost sacred places
     rank before later heartland reconquests; ties prefer more lost development
     and then the stable kingdom id. */
  FB.greatHolyWarTargets = function (state, religionId, preview) {
    if (!FB.greatHolyWarsEnabled(state)) return [];
    if (!state || !config(state, religionId) ||
        !callingGroup(state, religionId)) return [];
    var history = preview ? state.greatHolyWarHistory || {} : ensureHistory(state);
    var conf = config(state, religionId), out = causeTargets(state,religionId);
    if (FB.titleLevels.has('kingdom', conf.firstTarget) && !(history.firstLaunched || {})[religionId]) {
      var first = objectiveRecord(state, religionId, conf.firstTarget, true);
      if (first && first.holyCounties.length) out.push(first);
      return out;
    }
    var seen = {}, rows = sacredTargets(conf);
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i] || !rows[i].kingdom || seen[rows[i].kingdom]) continue;
      seen[rows[i].kingdom] = 1;
      var sacred = objectiveRecord(state, religionId, rows[i].kingdom, false);
      if (sacred) out.push(sacred);
    }
    for (var kingdomId in FBDATA.kingdoms) {
      if (!Object.prototype.hasOwnProperty.call(FBDATA.kingdoms, kingdomId) ||
          seen[kingdomId]) continue;
      var later = objectiveRecord(state, religionId, kingdomId, false);
      if (later) out.push(later);
    }
    out.sort(function (a, b) {
      return (b.holyPriority - a.holyPriority) ||
        (b.heartlandLoss - a.heartlandLoss) ||
        (a.kingdomId < b.kingdomId ? -1 : a.kingdomId > b.kingdomId ? 1 : 0);
    });
    return out;
  };

  function targetById(state, religionId, kingdomId, preview) {
    var targets = FB.greatHolyWarTargets(state, religionId, preview);
    for (var i = 0; i < targets.length; i++) {
      if ((targets[i].targetId || targets[i].kingdomId) === kingdomId) return targets[i];
    }
    return null;
  }

  function campaignEventContext(state, campaign) {
    var kingdom = FBDATA.kingdoms[campaign.targetKingdom];
    return {
      campaignType:FB.holyWarCampaignType(state, campaign.callingReligion),
      caller:realmName(state, campaign.callerRealm),
      leader:realmName(state, campaign.leaderRealm),
      kingdom:kingdom ? kingdom.name : campaign.targetKingdom
    };
  }

  /* Story reviews use preview to inspect saved institutions without repairing,
     materializing or enrolling a newly created court while a modal is open. */
  FB.canCallGreatHolyWar = function (state, religionId, kingdomId, callerRealm, preview) {
    if (!FB.systemEnabled(state, 'great_holy_wars', { faith:religionId, realm:callerRealm })) return false;
    if (callerRealm === 'player' && FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
    if (!state || state.greatHolyWar || !config(state, religionId)) return false;
    if (callerRealm === 'player' && FB.intrigueCaptivityOf &&
        FB.intrigueCaptivityOf(state, state.player.charId)) return false;
    var conf = config(state, religionId);
    var history = preview ? state.greatHolyWarHistory || {} : ensureHistory(state);
    if (!dateReached(state, conf.minDate)) return false;
    if (((history.cooldownUntil || {})[religionId] || 0) > state.turn) return false;
    var head = preview ? FB.religiousHeadSnapshot(state, religionId) : FB.religiousHeadOf(state, religionId);
    if (!head) return false;
    if (FB.intrigueRealmRulerCaptive &&
        FB.intrigueRealmRulerCaptive(state, head.id)) return false;
    if (papalFaith(state, religionId) && FB.ensurePapacy) {
      var papacy = preview ? FB.papacyState(state, religionId) : FB.ensurePapacy(state, religionId);
      var obedience = papacy && papacy.obediences && papacy.obediences[papacy.romanObedience];
      var authorityGate = FBDATA.papacy &&
        FBDATA.papacy.authority && FBDATA.papacy.authority.gates
        ? FBDATA.papacy.authority.gates.greatHolyWar : 50;
      var schism = preview ? Object.keys(papacy && papacy.obediences || {}).filter(function (oid) {
        return papacy.obediences[oid].status === 'active';
      }).length > 1 : FB.papacyInSchism(state, religionId);
      if (!obedience || !obedience.claimantId ||
          schism ||
          obedience.authority < authorityGate) return false;
      if (preview && (!state.chars[obedience.claimantId] || state.chars[obedience.claimantId].dead)) return false;
      var playerCaller = callerRealm === 'player' &&
        obedience.claimantId === state.player.charId;
      if (callerRealm && callerRealm !== head.id && !playerCaller) return false;
    } else if (callerRealm && callerRealm !== head.id) {
      return false;
    }
    var targets = FB.greatHolyWarTargets(state, religionId, preview);
    if (!targets.length) return false;
    if (!kingdomId) return true;
    return !!targetById(state, religionId, kingdomId, preview);
  };

  function ordinaryWarInvolves(state, rid) {
    var top = sovereignRealm(state, rid);
    var playerRealm = FB.playerRealmId(state);
    var pw = state.player.war;
    if (pw) {
      var enemyTop = sovereignRealm(state, pw.enemy);
      if (rid === 'player' || top === playerRealm || top === enemyTop) return true;
    }
    if (top && state.realms[top] && state.realms[top].war) return true;
    for (var id in state.realms) {
      var realm = state.realms[id];
      if (realm && realm.alive && realm.war &&
          sovereignRealm(state, realm.war.enemy) === top) return true;
    }
    return false;
  }
  FB.realmInOrdinaryWar = ordinaryWarInvolves;

  function paperStrength(state, rid) {
    if (FB.mobile && FB.mobile.active(state, rid)) {
      var host = FB.mobile.host(state, rid);
      return host && host.men > 0 ? host.men : 0;
    }
    if (rid === 'player') return Math.max(1, FB.playerLevy(state));
    return Math.max(1, FB.aiBaseHost(state, rid));
  }

  function participantScore(state, rid) {
    var realm = state.realms[rid], zeal = 0;
    var policy = FB.aiDecisions.parameters(state,rid,'religion');
    zeal = FB.traitMechanic(realm && realm.ruler, 'holyWarParticipation');
    return paperStrength(state,rid)+((realm && realm.rank) || 1)*policy.participantRankWeight+zeal*policy.participationTraitWeight;
  }

  /* Call-time AI policy only: never used by eligibility, UI previews or the
     active daily campaign tick. All projections live for this selection only. */
  function chooseAiTarget(state, religionId, targets, callerRealm) {
    var history = ensureHistory(state);
    if (!targets.length) return null;
    if (!history.firstLaunched[religionId]) return targets[0];
    var policy = FB.aiDecisions.parameters(state,callerRealm,'religion'), rated = [];
    var strengths = {}, attackers = [], defenders = [], owners = {};
    function baseStrength(rid) {
      if (FB.mobile && FB.mobile.active(state, rid)) return paperStrength(state, rid);
      return Math.max(0, rid === 'player' ? FB.playerLevy(state) : FB.aiBaseHost(state, rid));
    }
    function strength(rid) {
      if (strengths[rid] === undefined) {
        strengths[rid] = baseStrength(rid) *
          (FB.rearmScale ? FB.rearmScale(state, rid) : 1);
      }
      return strengths[rid];
    }
    for (var rid in state.realms) {
      if (rid === 'player' || !livingSovereign(state, rid)) continue;
      if (FB.mobile && FB.mobile.active(state, rid) && (!mobileBinding(state, rid, true) ||
          FB.mobile.row(state, rid).leaderId === state.player.charId)) continue;
      var faith = FB.realmReligionId(state, rid);
      var inFold = FB.faithInFold(state, religionId, faith);
      if (inFold && rid === callerRealm) continue;
      if (!inFold && !opposedToCall(state, faith, religionId)) continue;
      if (inFold) {
        var ruler = FB.realmRulerCharacter && FB.realmRulerCharacter(state, rid);
        if (papalFaith(state, faith) && ruler && FB.excommunicationOf &&
            FB.excommunicationOf(state, ruler.id,
              FB.papalObedienceForRealm(state, rid))) continue;
      }
      var realm = state.realms[rid], base = baseStrength(rid);
      strengths[rid] = base * (FB.rearmScale ? FB.rearmScale(state, rid) : 1);
      var row = { id:rid, strength:strengths[rid],
        score:Math.max(1,base)+(realm.rank || 1)*FB.aiDecisions.parameters(state,rid,'religion').participantRankWeight+
          FB.traitMechanic(realm.ruler,'holyWarParticipation')*FB.aiDecisions.parameters(state,rid,'religion').participationTraitWeight };
      (inFold ? attackers : defenders).push(row);
    }
    function byScore(a, b) {
      return (b.score - a.score) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    }
    attackers.sort(byScore);
    defenders.sort(byScore);
    var cap = B('greatHolyWarVolunteersPerCamp', 8), attack = 0, slots = 0;
    for (var a = 0; a < attackers.length && slots < cap; a++) {
      var willingness = FB.aiDecisions.parameters(state,attackers[a].id,'religion');
      var probability = Math.min(cap-slots,a < willingness.guaranteedAttackers ? 1 : willingness.attackerJoinChance);
      attack += attackers[a].strength * probability;
      slots += probability;
    }
    /* History is already bounded to 24 campaigns. Aggregate once, with an
       eighty-year linear decay, so a defeat is neither forgotten at the
       eighteen-year cooldown nor a permanent prohibition. */
    var failures = {}, horizon = policy.failureMemoryYears*360;
    for (var h = 0; h < history.campaigns.length; h++) {
      var past = history.campaigns[h];
      if (!past || past.religion !== religionId || !isFinite(past.turn)) continue;
      var age = state.turn - past.turn;
      if (age < 0 || age >= horizon) continue;
      var weight = past.outcome === 'defenders' ? policy.failureDefeatWeight :
        past.outcome === 'collapsed' && past.reason === 'strength' ? policy.failureCollapseWeight : 0;
      failures[past.target] = (failures[past.target] || 0) + weight * (1 - age / horizon);
    }
    var best = null, bestScore = -1;
    for (var t = 0; t < targets.length; t++) {
      var target = targets[t], mandatory = {}, defense = 0;
      for (var c = 0; c < target.objectiveCounties.length; c++) {
        var owner = state.owner[target.objectiveCounties[c]];
        if (!owner) continue;
        if (owners[owner] === undefined) owners[owner] = sovereignRealm(state, owner);
        var sovereign = owners[owner];
        if (!sovereign || mandatory[sovereign]) continue;
        mandatory[sovereign] = true;
        defense += strength(sovereign);
      }
      slots = 0;
      for (var d = 0; d < defenders.length && slots < cap; d++) {
        if (mandatory[defenders[d].id]) continue;
        var chance = Math.min(cap-slots,FB.aiDecisions.parameters(state,defenders[d].id,'religion').defenderJoinChance);
        defense += defenders[d].strength * chance;
        slots += chance;
      }
      var ratio = attack / Math.max(1, defense);
      if (ratio < policy.minimumTargetRatio) continue;
      var importance = 1 + policy.targetHolyWeight * target.holyPriority +
        target.objectiveDevelopment / Math.max(1, target.totalDevelopment);
      var score = importance*Math.min(policy.targetRatioCap,ratio)/(1+policy.targetFailureWeight*(failures[target.kingdomId] || 0));
      var origin = FB.world.byId[state.realms[callerRealm] && state.realms[callerRealm].capital];
      var destination = FB.world.byId[target.objectiveCounties[0]];
      var dx = origin && destination ? origin.cx-destination.cx : 0, dy = origin && destination ? origin.cy-destination.cy : 0;
      rated.push({id:target.kingdomId,eligible:true,facts:{score:score,strengthRatio:ratio,importance:importance,
        distance:dx*dx+dy*dy,zeal:FB.traitMechanic(state.realms[callerRealm] && state.realms[callerRealm].ruler,'holyWarParticipation')},target:target});
      if (score > bestScore || (score === bestScore &&
          target.kingdomId < best.kingdomId)) {
        best = target;
        bestScore = score;
      }
    }
    if (FB.aiDecisions.resolve(state,callerRealm,'religion').definition.mode !== 'first' && rated.length) {
      var chosen = FB.aiDecisions.choose(state,callerRealm,'religion',rated.map(function (r) { return {id:r.id,eligible:r.eligible,facts:r.facts}; }));
      return chosen ? rated.filter(function (r) { return r.id === chosen; })[0].target : null;
    }
    return best;
  }

  function stableNumber(value) {
    value = String(value || '');
    var out = 0;
    for (var i = 0; i < value.length; i++) {
      out = (out * 33 + value.charCodeAt(i)) >>> 0;
    }
    return out;
  }

  function objectiveDuchies(campaign) {
    var seen = {}, out = [];
    for (var i = 0; i < campaign.objectiveCounties.length; i++) {
      var dejure = FB.dejureOf(campaign.objectiveCounties[i]);
      if (dejure.duchy && !seen[dejure.duchy]) {
        seen[dejure.duchy] = 1;
        out.push(dejure.duchy);
      }
    }
    out.sort();
    return out;
  }

  function normalizeDesire(campaign, desire, neutralFallback) {
    if (!desire || typeof desire !== 'object') {
      return { kind:neutralFallback ? 'neutral' : 'honor', id:null };
    }
    var kind = desire.kind;
    if (['crown','sacred','duchy','county','honor','neutral'].indexOf(kind) < 0) {
      kind = neutralFallback ? 'neutral' : 'honor';
    }
    var id = desire.id || null;
    if (campaign.cause && kind === 'sacred' && !campaign.holyCounties.length) kind = 'honor';
    if (kind === 'duchy' && objectiveDuchies(campaign).indexOf(id) < 0) {
      kind = neutralFallback ? 'neutral' : 'honor';
      id = null;
    }
    if (kind === 'county' && campaign.objectiveCounties.indexOf(id) < 0) {
      kind = neutralFallback ? 'neutral' : 'honor';
      id = null;
    }
    if (kind !== 'duchy' && kind !== 'county') id = null;
    return { kind:kind, id:id };
  }

  function copyDesire(desire) {
    return desire && typeof desire === 'object'
      ? { kind:desire.kind || 'neutral', id:desire.id || null } : null;
  }

  function eligibleBeneficiary(state, charId) {
    var c = charId && state.chars[charId];
    return !!(c && !c.dead && FB.ageOf(c, state.date.year) >= 16 &&
      FB.kinOf(state).byId[c.id] && !FB.isReigningRealmRuler(state, c));
  }

  FB.greatHolyWarVowBeneficiaries = function (state) {
    var out = [], kin = FB.kinOf(state).byId;
    for (var charId in kin) {
      if (!eligibleBeneficiary(state, charId)) continue;
      out.push({ c:state.chars[charId], rel:kin[charId] });
    }
    out.sort(function (a, b) {
      return (a.c.born - b.c.born) ||
        (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0);
    });
    return out;
  };

  FB.greatHolyWarDesireTargets = function (state, kind) {
    var campaign = enabledCampaign(state), out = [];
    if (!campaign) return out;
    if (kind === 'duchy') {
      var duchies = objectiveDuchies(campaign);
      for (var i = 0; i < duchies.length; i++) {
        out.push({
          id:duchies[i],
          name:FBDATA.duchies[duchies[i]]
            ? FBDATA.duchies[duchies[i]].name : duchies[i]
        });
      }
    } else if (kind === 'county') {
      for (var j = 0; j < campaign.objectiveCounties.length; j++) {
        var pid = campaign.objectiveCounties[j];
        out.push({ id:pid, name:FB.world.byId[pid] ? FB.world.byId[pid].name : pid });
      }
      out.sort(function (a, b) {
        return (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      });
    }
    return out;
  };

  function defaultPlayerVowTerms(campaign, supplied) {
    supplied = supplied && typeof supplied === 'object' ? supplied : {};
    var seasons = [4,8,12].indexOf(supplied.seasons) >= 0
      ? supplied.seasons : 4;
    var desire = normalizeDesire(campaign, supplied.desire, !supplied.desire);
    var beneficiary = supplied.beneficiary || null;
    if (desire.kind !== 'duchy' && desire.kind !== 'county') beneficiary = null;
    return {
      seasons:seasons,
      desire:desire,
      beneficiary:beneficiary,
      served:Math.max(0, Math.floor(supplied.served || 0)),
      mustered:!!supplied.mustered
    };
  }

  function seedAiVow(state, campaign, participant, deterministic) {
    if (!participant || participant.realm === 'player') return participant;
    if ([4,8,12].indexOf(participant.vowSeasons) >= 0 &&
        participant.desire && typeof participant.desire === 'object') {
      participant.desire = normalizeDesire(campaign, participant.desire, true);
      participant.served = Math.max(0, Math.floor(participant.served || 0));
      participant.mustered = !!participant.mustered;
      return participant;
    }
    var realm = state.realms[participant.realm], ruler = realm && realm.ruler;
    var hash = stableNumber(campaign.id + ':' + participant.realm);
    var longVow = FB.traitMechanic(ruler, 'holyWarLongVow');
    var policy = FB.aiDecisions.parameters(state,participant.realm,'religion');
    participant.vowSeasons = longVow
      ? (deterministic ? (hash % 3 ? 12 : 8) : (FB.chance(policy.longVowChance) ? 12 : 8))
      : (deterministic ? (hash % 2 ? 8 : 4) : (FB.chance(policy.shortVowChance) ? 8 : 4));
    if (FB.traitMechanic(ruler, 'holyWarSacredDesire') && (!campaign.cause || campaign.holyCounties.length)) {
      participant.desire = { kind:'sacred', id:null };
    } else if (FB.traitMechanic(ruler, 'holyWarCrownDesire')) {
      participant.desire = { kind:'crown', id:null };
    } else {
      var land = deterministic ? hash % 2 === 0 : FB.chance(policy.landDesireChance);
      if (!land) {
        participant.desire = { kind:'honor', id:null };
      } else {
        var duchies = objectiveDuchies(campaign);
        var chooseDuchy = duchies.length &&
          (deterministic ? hash % 3 !== 0 : FB.chance(policy.duchyDesireChance));
        if (chooseDuchy) {
          participant.desire = {
            kind:'duchy',
            id:duchies[deterministic ? hash % duchies.length : FB.ri(0, duchies.length - 1)]
          };
        } else {
          var counties = campaign.objectiveCounties;
          participant.desire = {
            kind:'county',
            id:counties[deterministic ? hash % counties.length : FB.ri(0, counties.length - 1)]
          };
        }
      }
    }
    participant.served = Math.max(0, Math.floor(participant.served || 0));
    participant.mustered = !!participant.mustered;
    return participant;
  }

  function participantRecord(state, campaign, record, deterministic) {
    if (record && record.realm !== 'player' && record.sovereign) {
      seedAiVow(state, campaign, record, deterministic);
    }
    return record;
  }

  function aiAttackers(state, campaign) {
    var candidates = [], faith = campaign.callingReligion;
    for (var rid in state.realms) {
      if (rid === 'player' || rid === campaign.callerRealm || participantOf(campaign,'defenders',rid) ||
          !livingSovereign(state, rid)) continue;
      if (FB.mobile && FB.mobile.active(state, rid) && (!mobileBinding(state, rid, true) ||
          FB.mobile.row(state, rid).leaderId === state.player.charId)) continue;
      if (!FB.faithInFold(state, faith, FB.realmReligionId(state, rid))) continue;
      var ruler = FB.realmRulerCharacter &&
        FB.realmRulerCharacter(state, rid);
      if (papalFaith(state, FB.realmReligionId(state, rid)) && ruler &&
          FB.excommunicationOf &&
          FB.excommunicationOf(state, ruler.id,
            FB.papalObedienceForRealm(state, rid))) continue;
      candidates.push(rid);
    }
    candidates.sort(function (a, b) {
      return (participantScore(state, b) - participantScore(state, a)) ||
        (a < b ? -1 : a > b ? 1 : 0);
    });
    var cap = B('greatHolyWarVolunteersPerCamp', 8);
    for (var i = 0; i < candidates.length && voluntaryCount(campaign, 'attackers') < cap; i++) {
      var policy = FB.aiDecisions.parameters(state,candidates[i],'religion');
      if (i >= policy.guaranteedAttackers && !FB.chance(policy.attackerJoinChance)) continue;
      if (FB.mobile && FB.mobile.active(state, candidates[i])) {
        var mobileLeader = FB.mobile.leader(state, candidates[i]);
        if (mobileLeader && mobileLeader.id !== state.player.charId) {
          var review = FB.mobileGreatHolyWarReview(state, candidates[i], mobileLeader.id, 'join');
          if (review.allowed) FB.commitMobileGreatHolyWar(state, review);
        }
        continue;
      }
      FB.joinGreatHolyWar(state,'attackers',candidates[i]);
    }
  }

  function mandatoryDefenders(state, campaign) {
    var seen = {};
    for (var i = 0; i < campaign.objectiveCounties.length; i++) {
      var rid = sovereignRealm(state, state.owner[campaign.objectiveCounties[i]]);
      if (!rid || seen[rid] ||
          !campaign.cause && !countyLost(state, campaign.callingReligion,
            campaign.objectiveCounties[i])) continue;
      seen[rid] = 1;
      addParticipant(campaign, 'defenders', {
        realm:rid, sovereign:true, mandatory:true, voluntary:false,
        joinedTurn:state.turn
      });
      if (rid === 'player') {
        state.player.greatHolyWar = {
          campaignId:campaign.id, camp:'defenders', mode:'host', vow:true,
          mandatory:true, withdrawn:false, landEligible:false,
          renewalRequired:false,
          vowTerms:defaultPlayerVowTerms(campaign, null),
          vowOutcome:null
        };
      }
    }
    if (FB.syncGreatHolyWarModifiers) FB.syncGreatHolyWarModifiers(state);
  }

  function aiDefenders(state, campaign) {
    var candidates = [];
    for (var rid in state.realms) {
      if (rid === 'player' || !livingSovereign(state, rid) ||
          participantOf(campaign, 'defenders', rid)) continue;
      if (FB.mobile && FB.mobile.active(state, rid) && (!mobileBinding(state, rid, true) ||
          FB.mobile.row(state, rid).leaderId === state.player.charId)) continue;
      var faith = FB.realmReligionId(state, rid);
      if (!faith ||
          !opposedToCall(state, faith, campaign.callingReligion)) continue;
      candidates.push(rid);
    }
    candidates.sort(function (a, b) {
      return (participantScore(state, b) - participantScore(state, a)) ||
        (a < b ? -1 : a > b ? 1 : 0);
    });
    var cap = B('greatHolyWarVolunteersPerCamp', 8);
    for (var j = 0; j < candidates.length && voluntaryCount(campaign, 'defenders') < cap; j++) {
      if (!FB.chance(FB.aiDecisions.parameters(state,candidates[j],'religion').defenderJoinChance)) continue;
      if (FB.mobile && FB.mobile.active(state, candidates[j])) {
        var mobileLeader = FB.mobile.leader(state, candidates[j]);
        if (mobileLeader && mobileLeader.id !== state.player.charId) {
          var review = FB.mobileGreatHolyWarReview(state, candidates[j], mobileLeader.id, 'join');
          if (review.allowed) FB.commitMobileGreatHolyWar(state, review);
        }
        continue;
      }
      FB.joinGreatHolyWar(state,'defenders',candidates[j]);
    }
  }

  FB.callGreatHolyWar = function (state, religionId, kingdomId, callerRealm) {
    if (!FB.canCallGreatHolyWar(state, religionId, kingdomId, callerRealm)) return false;
    var target = targetById(state, religionId, kingdomId);
    var head = FB.religiousHeadOf(state, religionId);
    if (!target || !head) return false;
    var history = ensureHistory(state);
    history.sequence++;
    var campaign = {
      id:'ghw_' + history.sequence,
      phase:'preparation',
      callingReligion:religionId,
      callerRealm:head.id,
      callerClaimantId:papalFaith(state, religionId) && FB.romanPope
        ? (FB.romanPope(state, religionId) || {}).id || null : null,
      callerObedienceId:papalFaith(state, religionId) &&
        FB.papalObedienceForRealm
        ? FB.papalObedienceForRealm(state, head.id) : null,
      leaderRealm:null,
      targetKingdom:target.kingdomId,
      holyCounties:target.holyCounties.slice(),
      objectiveCounties:target.objectiveCounties.slice(),
      calledTurn:state.turn,
      launchTurn:state.turn + B('greatHolyWarPreparationDays', 180),
      deadlineTurn:null,
      participants:{ attackers:[], defenders:[] },
      occupations:{},
      resolve:0,
      contribution:{},
      result:null,
      settlement:null
    };
    if (target.causeId) campaign.cause = {schema:1,id:target.causeId,
      declaredRealmId:target.declaredRealmId,protectorRealmId:target.protectorRealmId,
      rulerId:target.rulerId,generation:target.generation};
    for (var i = 0; i < campaign.objectiveCounties.length; i++) {
      campaign.occupations[campaign.objectiveCounties[i]] = {
        occupied:false, progress:0, progressCamp:null, occupiedBy:null
      };
    }
    state.greatHolyWar = campaign;
    if (!campaign.cause) history.firstCall[religionId] = true;
    mandatoryDefenders(state, campaign);
    aiAttackers(state, campaign);
    aiDefenders(state, campaign);
    var kingdom = FBDATA.kingdoms[target.kingdomId];
    FB.news(state, FB.msg('news.holywar.called',
      '📯 {caller} calls the faithful to a {campaign} for {kingdom}. The banners have 180 days to gather.', {
        caller:realmName(state, head.id),
        campaign:FB.holyWarNameParam(state, religionId),
        kingdom:kingdom ? kingdom.name : kingdomId
      }));
    FB.queueEvent(state, 'ghw_called', campaignEventContext(state, campaign));
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return campaign;
  };

  function playerCompatibleCamp(state, campaign) {
    var character = state.chars[state.player.charId];
    if (!character || FB.ageOf(character, state.date.year) < 16 || !FB.station.isFree(state.player, state)) {
      return null;
    }
    if (campaign.cause && participantOf(campaign,'defenders',FB.playerRealmId(state))) return 'defenders';
    if (papalFaith(state, character.religion) &&
        FB.playerExcommunicated && FB.playerExcommunicated(state)) return null;
    if (FB.faithInFold(state, campaign.callingReligion,
        character.religion)) return 'attackers';
    if (opposedToCall(state, character.religion,
        campaign.callingReligion)) return 'defenders';
    return null;
  }

  /* Being foreign to the calling faith does not make a household a defender:
     its faith must be one the attacked courts keep, or stand near it. A
     campaign against protectors also takes those who live under attack. */
  function defendedFaith(state, campaign, religionId) {
    if (campaign.cause && campaign.objectiveCounties.indexOf(state.player.provinceId) >= 0) return true;
    return campaign.participants.defenders.some(function (part) {
      var faith = part.mandatory && FB.realmReligionId(state, part.realm);
      return !!faith && !opposedToCall(state, religionId, faith);
    });
  }

  /* The side the household may now join. playerCompatibleCamp alone still
     decides whether a vow already taken stays valid. */
  function playerCalledCamp(state, campaign) {
    var camp = playerCompatibleCamp(state, campaign);
    if (camp !== 'defenders' || campaign.cause &&
        participantOf(campaign, 'defenders', FB.playerRealmId(state))) return camp;
    return defendedFaith(state, campaign, state.chars[state.player.charId].religion) ? camp : null;
  }

  /* References belong to the canonical participant, never a second force or
     contribution ledger. This one-host path requires an explicit war mandate;
     a collective constitution needs its own consent adapter. */
  function mobileBinding(state, rid, requireHost) {
    var M = FB.mobile, row = M && M.row(state, rid), moving = row && M.migration(state, rid);
    var leader = row && M.leader(state, rid), host = moving && M.host(state, rid);
    if (!row || !M.active(state, rid) || row.status !== 'active' || row.columns || !row.command ||
        !M.commandPermits(state, rid, 'war') || !leader || !moving ||
        ['failed','settled'].indexOf(moving.status) >= 0 ||
        requireHost && (!host || host.men <= 0 || !host.mobileFollowing || host.realm !== rid ||
          host.warId && host.warId !== 'holy' || host.moveLeft > 0 || (host.path || []).length) ||
        M.agreements(state,rid).some(function (a) {return a.kind === 'protection' && a.status === 'active' && a.endTurn > state.turn;}) ||
        (state.authority.contracts || []).some(function (c) {return c.federateRealmId === rid &&
          FB.political.contract(state, c.id).effective;}) ||
        FB.realmInOrdinaryWar(state, rid)) return null;
    return {schema:1, leaderId:leader.id, generation:FB.realmRulerGeneration(state, rid),
      hostId:moving.hostId, joinedTurn:state.turn, endedTurn:null, status:'active'};
  }

  function mobileVowCurrent(state, part) {
    var vow = part.mobileVow, binding = vow && mobileBinding(state, part.realm, false);
    var campaign = enabledCampaign(state), faith = campaign && FB.realmReligionId(state, part.realm);
    var camp = campaign && participantOf(campaign, 'attackers', part.realm) === part ? 'attackers' : 'defenders';
    return !!(vow && vow.status === 'active' && binding && campaign &&
      binding.leaderId === vow.leaderId && binding.generation === vow.generation && binding.hostId === vow.hostId &&
      [faith, state.chars[vow.leaderId].religion].every(function (religion) {
        return camp === 'attackers' ? FB.faithInFold(state, campaign.callingReligion, religion) :
          opposedToCall(state, religion, campaign.callingReligion);
      }));
  }

  function releaseMobileHost(state, part) {
    var host = FB.mobile && FB.mobile.host(state, part.realm);
    if (host && host.id === part.mobileVow.hostId && host.warId === 'holy') {
      host.warId = null; host.path = []; host.goal = null; host.moveLeft = 0;
    }
  }

  function reconcileMobileVows(state, campaign) {
    ['attackers','defenders'].forEach(function (camp) {
      campaign.participants[camp].forEach(function (part) {
        if (!part.mobileVow) return;
        var vow = part.mobileVow;
        if (vow.status === 'active' && !mobileVowCurrent(state, part)) {
          vow.status = 'interrupted'; vow.endedTurn = state.turn;
          part.vowOutcome = 'unfulfilled'; releaseMobileHost(state, part);
        }
        var host = FB.mobile.host(state, part.realm);
        if (vow.status === 'active' && campaign.phase === 'active' && host && host.men > 0 &&
            host.id === vow.hostId && (!host.warId || host.warId === 'holy')) {
          host.warId = 'holy'; host.mobileCourt = false; FB.greatHolyWarMarkMuster(state, part.realm);
        }
      });
    });
  }

  FB.mobileGreatHolyWarReview = function (state, rid, actorId, action) {
    var campaign = enabledCampaign(state), part = campaign &&
      (participantOf(campaign, 'attackers', rid) || participantOf(campaign, 'defenders', rid));
    var binding = mobileBinding(state, rid, action === 'join'), camp = null;
    if (action === 'withdraw' && part) camp = participantOf(campaign, 'attackers', rid) === part ? 'attackers' : 'defenders';
    else if (campaign && binding) {
      var faith = FB.realmReligionId(state, rid);
      camp = FB.faithInFold(state, campaign.callingReligion, faith) ? 'attackers' :
        opposedToCall(state, faith, campaign.callingReligion) ? 'defenders' : null;
    }
    var allowed = !!(campaign && binding && binding.leaderId === actorId &&
      (action === 'join' ? campaign.phase === 'preparation' && !part && camp &&
        voluntaryCount(campaign, camp) < B('greatHolyWarVolunteersPerCamp', 8) :
        action === 'withdraw' && part && part.mobileVow && part.mobileVow.status === 'active' &&
        (campaign.phase === 'preparation' || campaign.phase === 'active')));
    var leader = binding && state.chars[binding.leaderId];
    if (allowed && action === 'join' && (camp === 'attackers' ?
        !FB.faithInFold(state, campaign.callingReligion, leader.religion) :
        !opposedToCall(state, leader.religion, campaign.callingReligion))) allowed = false;
    if (allowed && action === 'join' && camp === 'attackers' && papalFaith(state, leader.religion) &&
        FB.excommunicationOf && FB.excommunicationOf(state, leader.id, FB.papalObedienceForRealm(state, rid))) allowed = false;
    return {realmId:rid, actorId:actorId, action:action, camp:camp, allowed:allowed,
      campaignId:campaign && campaign.id || null, cost:0,
      terms:{seasons:4, desire:{kind:'honor', id:null}, hostId:binding && binding.hostId || null,
        leaderId:binding && binding.leaderId || null, generation:binding && binding.generation || null},
      signature:JSON.stringify([state.turn, campaign, binding, leader,
        FB.mobile && FB.mobile.host(state, rid), FB.mobile && FB.mobile.row(state, rid)])};
  };

  FB.commitMobileGreatHolyWar = function (state, review) {
    if (!review || !review.allowed || JSON.stringify(review) !== JSON.stringify(
        FB.mobileGreatHolyWarReview(state, review.realmId, review.actorId, review.action))) return false;
    if (review.action === 'join') return FB.joinGreatHolyWar(state, review.camp, review.realmId,
      {seasons:review.terms.seasons, desire:review.terms.desire});
    var campaign = enabledCampaign(state), part = participantOf(campaign, review.camp, review.realmId);
    if (!part || !part.mobileVow) return false;
    part.mobileVow.status = 'withdrawn'; part.mobileVow.endedTurn = state.turn;
    part.vowOutcome = part.mustered && part.served >= part.vowSeasons ? 'fulfilled' : 'broken';
    releaseMobileHost(state, part);
    return true;
  };

  FB.mobileGreatHolyWarEffective = function (state, rid) {
    var campaign = enabledCampaign(state), part = campaign &&
      (participantOf(campaign, 'attackers', rid) || participantOf(campaign, 'defenders', rid));
    return !!(part && part.mobileVow && mobileVowCurrent(state, part));
  };

  function personalMobileBinding(state) {
    var matches = [];
    Object.keys(state.authority && state.authority.governments || {}).forEach(function (rid) {
      var M = FB.mobile, row = M.row(state, rid), leader = row && M.active(state, rid) && M.leader(state, rid);
      if (row && row.command && row.status === 'active' && leader && leader.id === state.player.charId)
        matches.push({realmId:rid, participationId:null});
    });
    Object.keys(state.stories || {}).forEach(function (id) {
      var module = FB.stories && FB.stories.get(id), record = state.stories[id];
      if (module && module.declaration && module.declaration.type === 'expedition_participation' &&
          record.actorId === state.player.charId && record.status === 'active' && record.locationHeld &&
          state.turn < record.endTurn) matches.push({realmId:FB.startRealmId(state, module.declaration.host.realmId), participationId:id});
    });
    return matches.length === 1 ? {schema:1, actorId:state.player.charId, realmId:matches[0].realmId,
      participationId:matches[0].participationId} : null;
  }

  function personalMobileCurrent(state, pledge) {
    var ref = pledge && pledge.mobileParticipation, current = ref && personalMobileBinding(state);
    if (!current || JSON.stringify(ref) !== JSON.stringify(current)) return false;
    var campaign = enabledCampaign(state), camp = campaign && FB.greatHolyWarCamp(state, ref.realmId);
    if (!campaign || camp !== pledge.camp || playerCompatibleCamp(state, campaign) !== pledge.camp) return false;
    if (ref.participationId) {
      var record = state.stories[ref.participationId];
      var moving = FB.mobile.migration(state, ref.realmId);
      var module = FB.stories.get(ref.participationId), leader = FB.mobile.leader(state, ref.realmId);
      var character = state.chars[ref.actorId], selected = module.declaration.roles.filter(function (r) {return r.id === record.roleId;})[0];
      if (!character || character.dead || character.captive || character.imprisoned || character.prisonerOf || character.exiled ||
          FB.justiceCustodyOf && FB.justiceCustodyOf(state, character.id) || !selected || !leader || record.leaderId !== leader.id) return false;
      if (selected.kind === 'combatant') {
        var host = FB.mobile.host(state, ref.realmId);
        if (!host || host.id !== record.hostId || host.men <= 0 || (host.mobileRoster || []).reduce(function (n, c) {
          return n + (c.memberId === selected.memberId && c.culture === character.culture && c.religion === character.religion ? c.count : 0);
        }, 0) < record.slot) return false;
      }
      return !!(moving && record.generation === FB.realmRulerGeneration(state, ref.realmId) &&
        record.migrationId === moving.id && FB.expeditionParticipants.location(state));
    }
    var field = FB.mobile.host(state, ref.realmId);
    return !!(field && field.men > 0 && field.warId === 'holy');
  }

  FB.validateMobileHolyWarState = function (state) {
    function need(ok) { if (!ok) throw new Error(FB.T('Invalid mobile holy-war reference.')); }
    function exact(value, fields) {
      return !!value && typeof value === 'object' && !Array.isArray(value) &&
        Object.keys(value).length === fields.length && fields.every(function (key) {
          return Object.prototype.hasOwnProperty.call(value, key);
        });
    }
    function turn(n) { return Number.isSafeInteger(n) && n >= 0 && n <= state.turn; }
    var campaign = state.greatHolyWar, seen = {};
    if (campaign && campaign.participants) ['attackers','defenders'].forEach(function (camp) {
      (campaign.participants[camp] || []).forEach(function (part) {
        if (part.mobileVow === undefined) return;
        var vow = part.mobileVow, row = FB.mobile.row(state, part.realm), moving = row && FB.mobile.migration(state, part.realm);
        need(exact(vow, ['schema','leaderId','generation','hostId','joinedTurn','endedTurn','status']) &&
          vow.schema === 1 && !!row && !!moving && !row.columns && !!row.command &&
          !!state.chars[vow.leaderId] &&
          Number.isSafeInteger(vow.generation) && vow.generation > 0 &&
          vow.generation <= FB.realmRulerGeneration(state, part.realm) &&
          vow.hostId === moving.hostId && turn(vow.joinedTurn) && vow.joinedTurn === part.joinedTurn &&
          ['active','withdrawn','interrupted'].indexOf(vow.status) >= 0 &&
          (vow.status === 'active' ? vow.endedTurn === null : turn(vow.endedTurn) && vow.endedTurn >= vow.joinedTurn) &&
          part.sovereign === true && part.voluntary === true && part.mandatory === false && !seen[part.realm]);
        if (camp === 'attackers') need(typeof part.mustered === 'boolean' &&
          Number.isSafeInteger(part.served) && part.served >= 0 && [4,8,12].indexOf(part.vowSeasons) >= 0);
        seen[part.realm] = true;
      });
    });
    var pledge = state.player && state.player.greatHolyWar, ref = pledge && pledge.mobileParticipation;
    if (!pledge) return true;
    need(pledge.mode === 'mobile' ? ref !== undefined : ref === undefined);
    if (ref !== undefined) {
      need(exact(ref, ['schema','actorId','realmId','participationId']) && ref.schema === 1 &&
        !!state.chars[ref.actorId] && !!FB.mobile.row(state, ref.realmId) && pledge.landEligible === false &&
        !!campaign && pledge.campaignId === campaign.id);
      if (ref.participationId !== null) {
        var module = FB.stories.get(ref.participationId), record = state.stories && state.stories[ref.participationId];
        need(!!module && module.declaration.type === 'expedition_participation' && !!record &&
          record.actorId === ref.actorId && FB.startRealmId(state, module.declaration.host.realmId) === ref.realmId);
      } else need(FB.mobile.row(state, ref.realmId).members.some(function (m) {return m.principal.id === ref.actorId;}) ||
        state.chars[ref.actorId].dead || pledge.renewalRequired || pledge.withdrawn);
      need(!!pledge.vowTerms && typeof pledge.vowTerms.mustered === 'boolean' &&
        Number.isSafeInteger(pledge.vowTerms.served) && pledge.vowTerms.served >= 0);
      need(!!participantOf(campaign, pledge.camp, 'player') || pledge.withdrawn);
    }
    return true;
  };

  FB.playerGreatHolyWarJoinCamp = function (state) {
    var campaign = enabledCampaign(state);
    if (!campaign || campaign.phase !== 'preparation') return null;
    var camp = playerCalledCamp(state, campaign);
    return camp === 'attackers' && FB.fiscalRestriction && FB.fiscalRestriction(state) ? null : camp;
  };

  FB.playerGreatHolyWarCamp = function (state) {
    var pledge = state && state.player && state.player.greatHolyWar;
    var campaign = enabledCampaign(state);
    return pledge && campaign && pledge.campaignId === campaign.id && !pledge.withdrawn
      ? pledge.camp : null;
  };

  FB.joinGreatHolyWar = function (state, camp, realmId, vowTerms) {
    var campaign = enabledCampaign(state);
    if (!campaign || campaign.phase !== 'preparation') return false;
    realmId = realmId || 'player';
    if (realmId === 'player') {
      if (state.player.greatHolyWar &&
          state.player.greatHolyWar.campaignId === campaign.id) return false;
      var compatible = playerCalledCamp(state, campaign);
      if (!compatible || (camp && camp !== compatible)) return false;
      camp = compatible;
      if (camp === 'attackers' && FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
      var mobilePersonal = personalMobileBinding(state);
      var sovereign = !mobilePersonal && FB.isPlayerSovereign(state);
      var top = FB.playerRealmId(state);
      var mode = mobilePersonal ? 'mobile' : sovereign ? 'host'
        : (top && participantOf(campaign, camp, top) ? 'liege' : 'expedition');
      state.player.greatHolyWar = {
        campaignId:campaign.id, camp:camp, mode:mode, vow:true,
        mandatory:!!participantOf(campaign, camp, 'player'),
        withdrawn:false, landEligible:camp === 'attackers' && !mobilePersonal,
        renewalRequired:false,
        vowTerms:defaultPlayerVowTerms(campaign, vowTerms),
        vowOutcome:null
      };
      if (mobilePersonal) {
        state.player.greatHolyWar.mobileParticipation = mobilePersonal;
        state.player.greatHolyWar.vowTerms.served = 0;
        state.player.greatHolyWar.vowTerms.mustered = false;
      }
      if (!eligibleBeneficiary(state,
          state.player.greatHolyWar.vowTerms.beneficiary)) {
        state.player.greatHolyWar.vowTerms.beneficiary = null;
      }
      if (sovereign) {
        addParticipant(campaign, camp, {
          realm:'player', sovereign:true, mandatory:false, voluntary:true,
          joinedTurn:state.turn
        });
      } else {
        addParticipant(campaign, camp, {
          realm:'player', sovereign:false, personal:true, mandatory:false,
          voluntary:true, joinedTurn:state.turn
        });
      }
      addContribution(state, campaign, 'player', 0);
      if (FB.syncGreatHolyWarModifiers) FB.syncGreatHolyWarModifiers(state);
      FB.news(state, FB.msg('news.holywar.player_pledges',
        '📯 You take the vow and pledge yourself to the {campaign}.', {
          campaign:FB.holyWarNameParam(state, campaign.callingReligion)
        }));
      return true;
    }
    var mobileVow = null;
    if (FB.mobile && FB.mobile.active(state, realmId)) {
      var currentLeader = FB.mobile.leader(state, realmId);
      var mobileReview = FB.mobileGreatHolyWarReview(state, realmId, currentLeader && currentLeader.id, 'join');
      if (!mobileReview.allowed || mobileReview.camp !== camp) return false;
      mobileVow = mobileBinding(state, realmId, true);
    }
    var topRealm = sovereignRealm(state, realmId);
    if (topRealm !== realmId || !livingSovereign(state, realmId)) return false;
    if (participantOf(campaign,camp === 'attackers' ? 'defenders' : 'attackers',realmId)) return false;
    var realmReligion = FB.realmReligionId(state, realmId);
    var joiningRuler = FB.realmRulerCharacter &&
      FB.realmRulerCharacter(state, realmId);
    if (camp === 'attackers' && papalFaith(state, realmReligion) &&
        joiningRuler && FB.excommunicationOf &&
        FB.excommunicationOf(state, joiningRuler.id,
          FB.papalObedienceForRealm(state, realmId))) return false;
    if (camp === 'attackers' &&
        !FB.faithInFold(state, campaign.callingReligion, realmReligion)) return false;
    if (camp === 'defenders' &&
        (!realmReligion || !opposedToCall(state, realmReligion,
          campaign.callingReligion))) return false;
    if (camp !== 'attackers' && camp !== 'defenders') return false;
    if (voluntaryCount(campaign, camp) >= B('greatHolyWarVolunteersPerCamp', 8)) return false;
    var joiningRecord = {
      realm:realmId, sovereign:true, mandatory:false, voluntary:true,
      joinedTurn:state.turn
    };
    if (mobileVow) {
      joiningRecord.mobileVow = mobileVow;
      joiningRecord.vowSeasons = 4;
      joiningRecord.desire = {kind:'honor', id:null};
    }
    if (camp === 'attackers') {
      if (vowTerms && typeof vowTerms === 'object') {
        joiningRecord.vowSeasons = [4,8,12].indexOf(vowTerms.seasons) >= 0
          ? vowTerms.seasons : 4;
        joiningRecord.desire = normalizeDesire(
          campaign, vowTerms.desire, !vowTerms.desire);
        joiningRecord.served = Math.max(0,
          Math.floor(vowTerms.served || 0));
        joiningRecord.mustered = !!vowTerms.mustered;
      }
      if (mobileVow) { joiningRecord.served = 0; joiningRecord.mustered = false; }
      participantRecord(state, campaign, joiningRecord, false);
    }
    addParticipant(campaign, camp, joiningRecord);
    return true;
  };

  function removeParticipant(campaign, camp, rid, keepMandatory) {
    var list = campaign.participants[camp], out = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].realm !== rid || (keepMandatory && list[i].mandatory)) out.push(list[i]);
    }
    campaign.participants[camp] = out;
  }

  FB.greatHolyWarWithdrawalCost = function (state) {
    var pledge = state && state.player && state.player.greatHolyWar;
    var inherited = !!(pledge && pledge.renewalRequired);
    if (inherited) {
      return { piety:0, prestige:0, inherited:true, fulfilled:false, broken:false };
    }
    var terms = pledge && pledge.vowTerms;
    var fulfilled = !!(terms && terms.mustered && terms.served >= terms.seasons);
    var broken = !fulfilled;
    var multiplier = broken ? 2 : 1;
    if (FB.traitBonus) {
      var current = state && state.player && state.chars &&
        state.chars[state.player.charId];
      multiplier *= 1 + (FB.traitBonus(current, 'vow', 'withdrawalPenalty') || 0);
    }
    if (FB.campaignModBonus) {
      multiplier *= Math.max(0, 1 + FB.campaignModBonus(state, 'withdrawalPenalty'));
    }
    return {
      piety:Math.round(B('greatHolyWarWithdrawPiety', 100) * multiplier),
      prestige:Math.round(B('greatHolyWarWithdrawPrestige', 50) * multiplier),
      inherited:false,
      fulfilled:fulfilled,
      broken:broken
    };
  };

  FB.withdrawGreatHolyWar = function (state) {
    var campaign = enabledCampaign(state);
    var pledge = state && state.player.greatHolyWar;
    if (!campaign || !pledge || pledge.campaignId !== campaign.id || pledge.withdrawn) return false;
    var cost = FB.greatHolyWarWithdrawalCost(state);
    var inherited = cost.inherited;
    var broken = cost.broken;
    if (!inherited) {
      state.player.piety = Math.max(0, state.player.piety - cost.piety);
      state.player.prestige = Math.max(0, state.player.prestige - cost.prestige);
    }
    pledge.withdrawn = true;
    pledge.vow = false;
    pledge.landEligible = false;
    pledge.renewalRequired = false;
    pledge.vowOutcome = inherited ? 'declined' : (broken ? 'broken' : 'fulfilled');
    removeParticipant(campaign, pledge.camp, 'player', !!pledge.mandatory);
    pruneParticipants(state, campaign);
    if (FB.syncGreatHolyWarModifiers) FB.syncGreatHolyWarModifiers(state);
    if (FB.validateFocus) FB.validateFocus(state);
    FB.news(state, FB.msg('news.holywar.player_withdraws',
      inherited
        ? '🏳 You decline the inherited vow. Your house’s earlier service remains recorded, but you claim no reward.'
        : '🏳 You abandon the vow. Piety and prestige are forfeit, and your house can claim no land.', {}));
    return true;
  };

  FB.renewGreatHolyWarVow = function (state) {
    var campaign = enabledCampaign(state);
    var pledge = state && state.player.greatHolyWar;
    if (!campaign || !pledge || pledge.campaignId !== campaign.id ||
        !pledge.renewalRequired || pledge.mode === 'mobile' && !personalMobileCurrent(state, pledge)) return false;
    pledge.renewalRequired = false;
    pledge.vow = true;
    pledge.withdrawn = false;
    pledge.landEligible = pledge.inheritedLandEligible !== false;
    pledge.vowOutcome = null;
    delete pledge.inheritedLandEligible;
    if (FB.syncGreatHolyWarModifiers) FB.syncGreatHolyWarModifiers(state);
    FB.news(state, FB.msg('news.holywar.vow_renewed',
      '📯 You renew your predecessor’s vow. The dynasty’s service and claim remain whole.', {}));
    return true;
  };

  FB.greatHolyWarSuccession = function (state) {
    var campaign = enabledCampaign(state);
    var pledge = state && state.player.greatHolyWar;
    if (!campaign || !pledge || pledge.campaignId !== campaign.id ||
        pledge.withdrawn || (campaign.phase !== 'preparation' && campaign.phase !== 'active')) {
      return;
    }
    pledge.inheritedLandEligible = pledge.landEligible !== false;
    pledge.landEligible = false;
    pledge.vow = false;
    pledge.renewalRequired = true;
    if (FB.syncGreatHolyWarModifiers) FB.syncGreatHolyWarModifiers(state);
  };

  FB.greatHolyWarCamp = function (state, rid) {
    var campaign = enabledCampaign(state);
    if (!campaign || (campaign.phase !== 'preparation' && campaign.phase !== 'active')) {
      return null;
    }
    if (rid === 'player') {
      var personal = FB.playerGreatHolyWarCamp(state);
      if (personal) return personal;
    }
    var top = rid === 'player' ? 'player' : sovereignRealm(state, rid);
    var attacker = participantOf(campaign, 'attackers', top), defender = participantOf(campaign, 'defenders', top);
    if (attacker && participantRealmValid(state, attacker)) return 'attackers';
    if (defender && participantRealmValid(state, defender)) return 'defenders';
    return null;
  };

  FB.greatHolyWarEnemies = function (state, rid) {
    var campaign = enabledCampaign(state);
    var camp = FB.greatHolyWarCamp(state, rid);
    if (!campaign || !camp) return [];
    var enemyCamp = camp === 'attackers' ? 'defenders' : 'attackers';
    var list = campaign.participants[enemyCamp], out = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].sovereign && participantRealmValid(state, list[i]) &&
          out.indexOf(list[i].realm) < 0) out.push(list[i].realm);
    }
    return out;
  };

  /* The first valid enemy realm of a camp — the daily warringMap only ever
     reads greatHolyWarEnemies(...)[0], so it asks once per camp instead of
     building the full validated list per participant per day. */
  FB.greatHolyWarFirstEnemy = function (state, camp) {
    var campaign = enabledCampaign(state);
    if (!campaign || !camp) return null;
    var enemyCamp = camp === 'attackers' ? 'defenders' : 'attackers';
    var list = campaign.participants[enemyCamp] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].sovereign && participantRealmValid(state, list[i])) {
        return list[i].realm;
      }
    }
    return null;
  };

  FB.playerGreatHolyWarHostActive = function (state) {
    var campaign = enabledCampaign(state);
    var pledge = state && state.player.greatHolyWar;
    if (!campaign || campaign.phase !== 'active' || !FB.isPlayerSovereign(state)) {
      return false;
    }
    var mandatory = participantOf(campaign, 'defenders', 'player');
    if (mandatory && mandatory.mandatory) return true;
    return !!(pledge && pledge.campaignId === campaign.id &&
      pledge.mode === 'host' && !pledge.withdrawn &&
      !pledge.renewalRequired);
  };

  FB.playerGreatHolyWarActive = function (state) {
    var campaign = enabledCampaign(state);
    var pledge = state && state.player.greatHolyWar;
    if (campaign && campaign.phase === 'active') {
      var mandatory = participantOf(campaign, 'defenders', 'player');
      if (mandatory && mandatory.mandatory) return true;
    }
    return !!(campaign && campaign.phase === 'active' && pledge &&
      pledge.campaignId === campaign.id && !pledge.withdrawn &&
      !pledge.renewalRequired);
  };

  function pruneParticipants(state, campaign) {
    var camps = ['attackers','defenders'];
    for (var c = 0; c < camps.length; c++) {
      var camp = camps[c], list = campaign.participants[camp], out = [], seen = {};
      for (var i = 0; i < list.length; i++) {
        var part = list[i];
        if ((!part.mobileVow && !participantRealmValid(state, part)) || seen[part.realm]) continue;
        seen[part.realm] = 1;
        out.push(part);
      }
      campaign.participants[camp] = out;
    }
    if (campaign.phase === 'active') {
      var leader = participantOf(campaign, 'attackers', campaign.leaderRealm);
      if (!leader || !leader.sovereign || !participantRealmValid(state, leader)) {
        var candidates = campaign.participants.attackers.filter(function (part) {
          return part.sovereign && participantRealmValid(state, part);
        });
        candidates.sort(function (a, b) {
          return (paperStrength(state, b.realm) - paperStrength(state, a.realm)) ||
            (a.realm < b.realm ? -1 : a.realm > b.realm ? 1 : 0);
        });
        campaign.leaderRealm = candidates.length ? candidates[0].realm : null;
      }
    }
    var pledge = state.player.greatHolyWar;
    if (pledge && pledge.campaignId === campaign.id && !pledge.withdrawn &&
        !participantOf(campaign, pledge.camp, 'player') && pledge.mode === 'host') {
      pledge.withdrawn = true;
      pledge.landEligible = false;
    }
    if (FB.syncGreatHolyWarModifiers) FB.syncGreatHolyWarModifiers(state);
  }

  function campaignTargetValid(state, campaign) {
    if (campaign.cause) {
      var target = protectorTarget(state,campaign.cause.id,campaign.cause.declaredRealmId,true);
      return !!target && campaign.objectiveCounties.every(function (pid) {
        return target.objectiveCounties.indexOf(pid) >= 0;
      });
    }
    var opposing = 0;
    for (var i = 0; i < campaign.holyCounties.length; i++) {
      if (!countyLost(state, campaign.callingReligion, campaign.holyCounties[i])) return false;
    }
    for (var j = 0; j < campaign.objectiveCounties.length; j++) {
      if (countyLost(state, campaign.callingReligion,
          campaign.objectiveCounties[j])) opposing++;
    }
    return opposing > 0;
  }


  function breakCrossCampTies(state, campaign) {
    var campByRealm = {};
    var camps = ['attackers','defenders'];
    for (var c = 0; c < camps.length; c++) {
      var list = campaign.participants[camps[c]];
      for (var i = 0; i < list.length; i++) {
        if (list[i].sovereign) campByRealm[list[i].realm] = camps[c];
      }
    }
    state.alliances = (state.alliances || []).filter(function (alliance) {
      return !(campByRealm[alliance.a] && campByRealm[alliance.b] &&
        campByRealm[alliance.a] !== campByRealm[alliance.b]);
    });
    var playerCamp = campByRealm.player || FB.playerGreatHolyWarCamp(state);
    if (playerCamp && state.pacts) {
      for (var rid in state.pacts) {
        if (campByRealm[rid] && campByRealm[rid] !== playerCamp) delete state.pacts[rid];
      }
    }
  }

  function campaignStrength(state, campaign, camp, current) {
    var list = campaign.participants[camp], total = 0;
    for (var i = 0; i < list.length; i++) {
      var part = list[i];
      if (!part.sovereign || !participantRealmValid(state, part)) continue;
      if (part.mobileVow || FB.mobile && FB.mobile.active(state, part.realm)) {
        var mobileHost = FB.mobile.host(state, part.realm);
        if (mobileHost && mobileHost.men > 0 && (!mobileHost.warId || mobileHost.warId === 'holy')) total += mobileHost.men;
        continue;
      }
      /* fielded strength counts every host the realm has out — the main
         body and any detachment */
      var hosts = current && FB.hostsOf ? FB.hostsOf(state, part.realm).filter(function (host) { return !host.warId || host.warId === 'holy'; }) : [];
      if (hosts.length) {
        for (var h = 0; h < hosts.length; h++) total += hosts[h].men;
      } else if (!current) {
        total += paperStrength(state, part.realm) *
          (FB.rearmScale ? FB.rearmScale(state, part.realm) : 1);
      }
    }
    return Math.round(total);
  }

  FB.greatHolyWarStrength = function (state, camp) {
    var campaign = enabledCampaign(state);
    return campaign ? campaignStrength(state, campaign, camp,
      campaign.phase === 'active') : 0;
  };

  function collapse(state, reason) {
    var campaign = enabledCampaign(state);
    if (!campaign) return;
    var history = ensureHistory(state);
    ['attackers','defenders'].forEach(function (camp) {
      campaign.participants[camp].forEach(function (part) { if (part.mobileVow) releaseMobileHost(state, part); });
    });
    history.cooldownUntil[campaign.callingReligion] = state.turn +
      B('greatHolyWarCollapseCooldownDays', 2880);
    var collapsedPledge = playerPledgeFor(state, campaign);
    if (collapsedPledge && !collapsedPledge.vowOutcome) {
      collapsedPledge.vowOutcome = collapsedPledge.renewalRequired
        ? 'unfulfilled' : collapsedPledge.withdrawn
          ? (collapsedPledge.vowOutcome || 'broken') : 'unfulfilled';
    }
    history.campaigns.push({
      id:campaign.id, religion:campaign.callingReligion,
      target:campaign.targetKingdom, outcome:'collapsed', reason:reason, turn:state.turn,
      vowOutcome:collapsedPledge ? collapsedPledge.vowOutcome : null,
      desire:collapsedPledge && collapsedPledge.vowTerms
        ? copyDesire(collapsedPledge.vowTerms.desire) : null,
      settlementContested:false,
      objections:0,
      awards:[]
    });
    if (history.campaigns.length > 24) history.campaigns.shift();
    if (state.player.greatHolyWar &&
        state.player.greatHolyWar.campaignId === campaign.id) {
      state.player.greatHolyWar = null;
    }
    FB.news(state, FB.msg('news.holywar.collapses',
      '🏳 The gathering {campaign} collapses before the banners can march.', {
        campaign:FB.holyWarNameParam(state, campaign.callingReligion)
      }));
    state.greatHolyWar = null;
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
  }

  FB.cancelGreatHolyWar = function (state, reason) {
    var campaign = enabledCampaign(state);
    if (!campaign || campaign.phase !== 'preparation') return false;
    collapse(state, reason || 'cancelled');
    return true;
  };

  function launch(state, campaign) {
    pruneParticipants(state, campaign);
    // Ordinary commitments coexist; neither camp cancels another campaign.
    pruneParticipants(state, campaign);
    var sovereignAttackers = [];
    for (var k = 0; k < campaign.participants.attackers.length; k++) {
      if (campaign.participants.attackers[k].sovereign && participantRealmValid(state, campaign.participants.attackers[k])) {
        sovereignAttackers.push(campaign.participants.attackers[k].realm);
      }
    }
    var attackStrength = campaignStrength(state, campaign, 'attackers', false);
    var defenseStrength = campaignStrength(state, campaign, 'defenders', false);
    if (!sovereignAttackers.length ||
        (sovereignAttackers.length < 2 && attackStrength < defenseStrength * 0.75)) {
      collapse(state, 'strength');
      return false;
    }
    sovereignAttackers.sort(function (a, b) {
      return (paperStrength(state, b) - paperStrength(state, a)) ||
        (a < b ? -1 : a > b ? 1 : 0);
    });
    campaign.leaderRealm = sovereignAttackers[0];
    campaign.phase = 'active';
    if (FB.tournaments && FB.systemAvailable(state, 'tournaments')) FB.tournaments.reconcile(state);
    campaign.launchedTurn = state.turn;
    campaign.deadlineTurn = state.turn + B('greatHolyWarDeadlineDays', 2880);
    reconcileMobileVows(state, campaign);
    /* armyTick has already run on the launch day. Queue the second announcement
       on the following tick, after the newly active sovereign hosts have raised. */
    campaign.musterEventPending = true;
    if (!campaign.cause) ensureHistory(state).firstLaunched[campaign.callingReligion] = true;
    breakCrossCampTies(state, campaign);
    var launchPledge = state.player.greatHolyWar;
    if (launchPledge && launchPledge.campaignId === campaign.id &&
        !launchPledge.withdrawn && !launchPledge.renewalRequired &&
        launchPledge.vowTerms &&
        (launchPledge.mode === 'liege' || launchPledge.mode === 'expedition')) {
      launchPledge.vowTerms.mustered = true;
    }
    if (launchPledge && launchPledge.mode === 'mobile') FB.greatHolyWarMarkMuster(state, 'player');
    if (FB.playerGreatHolyWarHostActive(state)) {
      if (FB.warFooting) FB.warFooting(state);
      else if (FB.raisePlayerHost) FB.raisePlayerHost(state);
      if (FB.playerHost && FB.playerHost(state)) {
        FB.greatHolyWarMarkMuster(state, 'player');
      }
    }
    FB.news(state, FB.msg('news.holywar.launches',
      '⚔ The {campaign} begins. {leader} takes command of the gathered host.', {
        campaign:FB.holyWarNameParam(state, campaign.callingReligion),
        leader:realmName(state, campaign.leaderRealm)
      }));
    return true;
  }

  function nearestObjective(state, fromPid, ids) {
    var from = FB.world.byId[fromPid], best = null, bestDistance = Infinity;
    for (var i = 0; i < ids.length; i++) {
      var province = FB.world.byId[ids[i]];
      if (!from || !province) continue;
      var dx = from.cx - province.cx, dy = from.cy - province.cy;
      var distance = dx * dx + dy * dy;
      if (distance < bestDistance ||
          (distance === bestDistance && ids[i] < best)) {
        bestDistance = distance;
        best = ids[i];
      }
    }
    return best;
  }

  FB.greatHolyWarArmyGoal = function (state, rid, fromPid) {
    var campaign = enabledCampaign(state);
    var camp = FB.greatHolyWarCamp(state, rid);
    if (!campaign || campaign.phase !== 'active' || !camp) return null;
    var ids = [];
    for (var i = 0; i < campaign.objectiveCounties.length; i++) {
      var pid = campaign.objectiveCounties[i];
      var occupation = campaign.occupations[pid];
      if (camp === 'attackers') {
        if (!occupation || !occupation.occupied) ids.push(pid);
      } else if (occupation && occupation.occupied) {
        ids.push(pid);
      }
    }
    if (ids.length) return nearestObjective(state, fromPid, ids);
    var realm = rid === 'player' ? state.realms.player : state.realms[rid];
    return realm && realm.capital || fromPid;
  };

  function occupationRequirement(state, pid, occupation) {
    occupation = occupation || (state.greatHolyWar &&
      state.greatHolyWar.occupations && state.greatHolyWar.occupations[pid]) || {};
    var fort = FB.fortAt ? FB.fortAt(state, pid) : null;
    var level = occupation.fortLevel !== undefined
      ? Math.max(0, Math.min(4, Number(occupation.fortLevel) || 0))
      : (fort && !fort.ruined ? Number(fort.level) || 0 : 0);
    return B('greatHolyWarSiegeBase', 120) +
      (state.dev[pid] || 1) * B('greatHolyWarSiegePerDev', 10) +
      level * ((FBDATA.forts && FBDATA.forts.holyWarDaysPerLevel) || 90);
  }

  FB.greatHolyWarSiegeRequirement = occupationRequirement;

  function hostsAtByCamp(state, pid) {
    var out = { attackers:[], defenders:[], attackersMen:0, defendersMen:0 };
    var hosts = FB.armiesAt ? FB.armiesAt(state, pid) : [];
    for (var i = 0; i < hosts.length; i++) {
      if (hosts[i].warId && hosts[i].warId !== 'holy') continue;
      var occupation = state.greatHolyWar && state.greatHolyWar.occupations[pid];
      if (occupation && occupation.transit &&
          (hosts[i].moveLeft > 0 || (hosts[i].path || []).length)) continue;
      var camp = FB.greatHolyWarCamp(state, hosts[i].realm);
      if (!camp) continue;
      out[camp].push(hosts[i]);
      out[camp + 'Men'] += hosts[i].men;
    }
    return out;
  }

  function shareOccupationContribution(state, campaign, hosts, men, points) {
    if (!hosts.length || men <= 0) return;
    for (var i = 0; i < hosts.length; i++) {
      addContribution(state, campaign, hosts[i].realm, points * hosts[i].men / men);
    }
  }

  function occupationTick(state, campaign) {
    var changed = false;
    // Hostile route forts are temporary occupations, never extra peace awards.
    (state.armies || []).forEach(function (host) {
      if (host.warId !== 'holy' || !(host.men > 0) || campaign.occupations[host.at]) return;
      var camp = FB.greatHolyWarCamp(state, host.realm);
      var homeCamp = FB.greatHolyWarCamp(state, sovereignRealm(state,
        (state.holder || {})[host.at] || (state.owner || {})[host.at]));
      var fort = FB.fortAt && FB.fortAt(state, host.at);
      if (!camp || !homeCamp || camp === homeCamp || !fort || !fort.level || fort.ruined) return;
      campaign.occupations[host.at] = { occupied:homeCamp === 'attackers',
        progress:0, progressCamp:null, occupiedBy:null, transit:true };
    });
    var siegeCounties = campaign.objectiveCounties.concat(Object.keys(campaign.occupations).filter(function (pid) {
      return campaign.objectiveCounties.indexOf(pid) < 0;
    }).sort());
    for (var i = 0; i < siegeCounties.length; i++) {
      var pid = siegeCounties[i];
      var occupation = campaign.occupations[pid];
      if (!occupation) {
        occupation = { occupied:false, progress:0, progressCamp:null, occupiedBy:null };
        campaign.occupations[pid] = occupation;
      }
      var present = hostsAtByCamp(state, pid);
      if (present.attackersMen && present.defendersMen) continue;
      var camp = present.attackersMen ? 'attackers'
        : (present.defendersMen ? 'defenders' : null);
      var canWork = (camp === 'attackers' && !occupation.occupied) ||
        (camp === 'defenders' && occupation.occupied);
      if (!canWork) {
        continue;
      }
      if (occupation.progressCamp && occupation.progressCamp !== camp) {
        occupation.progress = 0;
        delete occupation.fortLevel;
      }
      occupation.progressCamp = camp;
      var men = present[camp + 'Men'];
      if (occupation.fortLevel === undefined) {
        var activeFort = FB.fortAt ? FB.fortAt(state, pid) : null;
        occupation.fortLevel = activeFort && !activeFort.ruined
          ? Number(activeFort.level) || 0 : 0;
      }
      if (FB.fortSiegeStatus) {
        var strongpoint = FB.fortSiegeStatus(state, pid, occupation,
          present[camp]);
        if (!strongpoint.canProgress) continue;
      }
      var rate = FB.clamp(men /
        ((state.dev[pid] || 1) * B('greatHolyWarSiegeMenPerDev', 27)),
        B('greatHolyWarSiegeMinRate', 0.5),
        B('greatHolyWarSiegeMaxRate', 2));
      var siegeBonus = 0;
      var campHosts = present[camp] || [];
      for (var siegeHostIndex = 0; siegeHostIndex < campHosts.length; siegeHostIndex++) {
        siegeBonus = Math.max(siegeBonus,
          FB.techBonus ? FB.techBonus(state, 'siege', campHosts[siegeHostIndex].realm) : 0);
      }
      rate *= 1 + siegeBonus;
      occupation.progress += rate;
      changed = true;
      if (occupation.progress < occupationRequirement(state, pid, occupation)) continue;
      var points = 10 + (state.dev[pid] || 1) * 2;
      occupation.progress = 0;
      occupation.progressCamp = null;
      delete occupation.fortLevel;
      if (camp === 'attackers') {
        occupation.occupied = true;
        occupation.occupiedBy = present.attackers.slice().sort(function (a, b) {
          return b.men - a.men || (a.realm < b.realm ? -1 : 1);
        })[0].realm;
        if (FB.damageCountyDevelopment) FB.damageCountyDevelopment(state, pid);
        if (FB.damageCountyPopulation) FB.damageCountyPopulation(state, pid, 'great_holy_war');
        if (!occupation.transit) campaign.resolve = FB.clamp(campaign.resolve +
          B('greatHolyWarOccupationResolve', 5), -100, 100);
        shareOccupationContribution(state, campaign, present.attackers,
          present.attackersMen, points);
        FB.news(state, FB.msg('news.holywar.occupied',
          '🏰 {province} falls to the attacking camp.', {
            province:FB.world.byId[pid].name
          }));
      } else {
        occupation.occupied = false;
        occupation.occupiedBy = null;
        if (FB.damageCountyDevelopment) FB.damageCountyDevelopment(state, pid);
        if (FB.damageCountyPopulation) FB.damageCountyPopulation(state, pid, 'great_holy_war');
        if (!occupation.transit) campaign.resolve = FB.clamp(campaign.resolve -
          B('greatHolyWarOccupationResolve', 5), -100, 100);
        shareOccupationContribution(state, campaign, present.defenders,
          present.defendersMen, points);
        FB.news(state, FB.msg('news.holywar.recaptured',
          '🏳 {province} is relieved and returns to the defending camp.', {
            province:FB.world.byId[pid].name
          }));
      }
    }
    if (changed && FB.map) FB.map.request();
  }

  function attackerVictoryReady(state, campaign) {
    var occupiedCount = 0, occupiedDev = 0, objectiveDev = 0;
    for (var i = 0; i < campaign.holyCounties.length; i++) {
      var holyOccupation = campaign.occupations[campaign.holyCounties[i]];
      if (!holyOccupation || !holyOccupation.occupied) return false;
    }
    for (var j = 0; j < campaign.objectiveCounties.length; j++) {
      var pid = campaign.objectiveCounties[j], dev = state.dev[pid] || 1;
      objectiveDev += dev;
      if (campaign.occupations[pid] && campaign.occupations[pid].occupied) {
        occupiedCount++;
        occupiedDev += dev;
      }
    }
    return occupiedCount >= Math.ceil(campaign.objectiveCounties.length / 2) &&
      occupiedDev >= objectiveDev * 0.6;
  }

  FB.greatHolyWarBattle = function (state, pid, winner, loser, winnerLoss, loserLoss,
      playerBattle) {
    var campaign = enabledCampaign(state);
    if (!campaign || campaign.phase !== 'active') return false;
    var winnerCamp = FB.greatHolyWarCamp(state, winner.realm);
    var loserCamp = FB.greatHolyWarCamp(state, loser.realm);
    if (!winnerCamp || !loserCamp || winnerCamp === loserCamp) return false;
    campaign.resolve = FB.clamp(campaign.resolve +
      (winnerCamp === 'attackers' ? 1 : -1) *
      B('greatHolyWarBattleResolve', 10), -100, 100);
    addContribution(state, campaign, winner.realm, 5 + Math.floor((loserLoss || 0) / 100));
    if (loser.men > 0) addContribution(state, campaign, loser.realm, 1);
    var playerInvolved = playerBattle
      ? !!playerBattle.playerInvolved
      : winner.realm === 'player' || loser.realm === 'player';
    var playerWon = playerBattle ? !!playerBattle.won : winner.realm === 'player';
    var primaryInvolved = playerBattle
      ? !!playerBattle.primaryHostInvolved : playerInvolved;
    var playerEnemy = playerBattle && playerBattle.enemyId ||
      (playerWon ? loser.realm : winner.realm);
    if (playerInvolved && primaryInvolved) {
      FB.queueEvent(state,
        playerWon ? 'ghw_field_battle_won' : 'ghw_field_battle_lost',
        { pid:pid, enemyId:playerEnemy });
    } else if (playerInvolved) {
      FB.news(state, playerWon
        ? FB.msg('news.holywar.detachment_victory',
          '⚔ Your detached banner helps win the field at {province} in the holy war.', {
            province:FB.world.byId[pid] ? FB.world.byId[pid].name : ''
          })
        : FB.msg('news.holywar.detachment_defeat',
          '⚔ Your detached banner is driven from the field at {province} in the holy war.', {
            province:FB.world.byId[pid] ? FB.world.byId[pid].name : ''
          }));
    } else if (FB.game.observe) {
      FB.news(state, FB.msg('news.holywar.battle',
        '⚔ Battle at {province}: {winner} breaks {loser} in the holy war.', {
          province:FB.world.byId[pid] ? FB.world.byId[pid].name : '',
          winner:realmName(state, winner.realm),
          loser:realmName(state, loser.realm)
        }));
    }
    return true;
  };

  function participantKeys(campaign, camp) {
    var list = campaign.participants[camp], out = [];
    for (var i = 0; i < list.length; i++) {
      if (out.indexOf(list[i].realm) < 0) out.push(list[i].realm);
    }
    return out;
  }

  function totalContribution(campaign, camp) {
    var ids = participantKeys(campaign, camp), total = 0;
    for (var i = 0; i < ids.length; i++) total += contribution(campaign, ids[i]);
    return total;
  }

  FB.greatHolyWarPlayerShare = function (state) {
    var campaign = enabledCampaign(state);
    var pledge = state && state.player.greatHolyWar;
    if (!campaign || !pledge || pledge.campaignId !== campaign.id) return 0;
    var total = totalContribution(campaign, pledge.camp);
    return total > 0 ? contribution(campaign, 'player') / total : 0;
  };

  function completeCapturedDuchies(captured) {
    var capturedMap = {}, out = [];
    for (var i = 0; i < captured.length; i++) capturedMap[captured[i]] = 1;
    for (var did in FBDATA.duchies) {
      var counties = FB.duchyCounties(did);
      if (!counties.length) continue;
      var complete = true;
      for (var j = 0; j < counties.length; j++) {
        if (!capturedMap[counties[j]]) { complete = false; break; }
      }
      if (complete) out.push({ duchy:did, counties:counties.slice() });
    }
    return out;
  }

  FB.greatHolyWarPlayerRewardBand = function (state) {
    var campaign = enabledCampaign(state);
    var pledge = state && state.player.greatHolyWar;
    if (!campaign || !pledge || pledge.campaignId !== campaign.id) return 'none';
    var settlement = campaign.settlement;
    if (settlement && settlement.pendingPlayer && settlement.pendingPlayer.kind) {
      return settlement.pendingPlayer.kind;
    }
    var settlementCase = settlement && settlement.case;
    if (settlementCase) {
      for (var i = 0; i < settlementCase.awards.length; i++) {
        var award = settlementCase.awards[i];
        if (award.claimant !== 'player') continue;
        for (var a = 0; a < settlementCase.assets.length; a++) {
          var asset = settlementCase.assets[a];
          if (asset.id !== award.asset || asset.kind === 'sacred') continue;
          return asset.kind === 'crown'
            ? (FB.realmRank.isRoyal(asset, state) ? 'kingdom' : FB.realmRank.isDuchy(asset, state) ? 'duchy' : 'county')
            : asset.kind;
        }
      }
    }
    var projection = FB.greatHolyWarPlayerClaimProjection
      ? FB.greatHolyWarPlayerClaimProjection(state) : null;
    if (!projection || projection.likely === false) return 'honor';
    return projection.kind === 'crown'
      ? (FB.realmRank.isRoyal(projection, state) ? 'kingdom' : FB.realmRank.isDuchy(projection, state) ? 'duchy' : 'county')
      : projection.kind;
  };

  FB.greatHolyWarMarkMuster = function (state, rid) {
    var campaign = enabledCampaign(state);
    if (!campaign || campaign.phase !== 'active' || !rid) return false;
    if (rid === 'player') {
      var pledge = playerPledgeFor(state, campaign);
      if (!pledge || pledge.withdrawn || pledge.renewalRequired ||
          !pledge.vowTerms || pledge.mode === 'mobile' && !personalMobileCurrent(state, pledge)) return false;
      pledge.vowTerms.mustered = true;
      return true;
    }
    var participant = participantOf(campaign, 'attackers', rid);
    if (!participant) return false;
    if (participant.mobileVow) {
      var field = FB.mobile.host(state, rid);
      if (!mobileVowCurrent(state, participant) || !field || field.men <= 0 ||
          field.id !== participant.mobileVow.hostId || field.warId !== 'holy') return false;
    }
    participant.mustered = true;
    return true;
  };

  function highestDevelopment(state, ids, excluded) {
    var best = null, bestDev = -1;
    for (var i = 0; i < ids.length; i++) {
      if (excluded && excluded[ids[i]]) continue;
      var dev = state.dev[ids[i]] || 1;
      if (dev > bestDev || (dev === bestDev && ids[i] < best)) {
        best = ids[i];
        bestDev = dev;
      }
    }
    return best;
  }

  function sponsorIdentity(state, sponsor) {
    if (sponsor === 'player') {
      var character = state.chars[state.player.charId];
      return {
        culture:character ? character.culture : FB.eraDefaultCulture(state),
        dynasty:character ? (character.dyn || character.name) : 'player'
      };
    }
    var realm = state.realms[sponsor];
    return {
      culture:realm && realm.ruler ? realm.ruler.culture : FB.eraDefaultCulture(state),
      dynasty:realm && (realm.dynasty || (realm.ruler && realm.ruler.name)) || sponsor
    };
  }

  function uniqueRealmId(state, base) {
    var id = base, n = 2;
    while (state.realms[id]) { id = base + '_' + n; n++; }
    return id;
  }

  function makeCampaignRealm(state, campaign, sponsor, rank, capital, liege, suffix) {
    var identity = sponsorIdentity(state, sponsor);
    var dejure = FB.dejureOf(capital);
    var kind = FB.realmRank.isRoyal(rank, state) ? 'kingdom'
      : FB.realmRank.isDuchy(rank, state) ? 'duchy' : 'county';
    var titleId = kind === 'kingdom' ? campaign.targetKingdom
      : kind === 'duchy' ? dejure.duchy : capital;
    var id = uniqueRealmId(state, campaign.id + '_' + (suffix || 'realm'));
    var realm = FB.makeVassalRealm(state, {
      id:id, titleKind:kind, titleId:titleId,
      titlePlace:FB.titleLevels.has(kind, titleId) ? null : FB.world.byId[capital].name,
      capital:capital, rank:rank, liege:liege || null,
      culture:identity.culture, religion:campaign.callingReligion
    });
    realm.rank = rank;
    realm.liege = liege || null;
    realm.religion = campaign.callingReligion;
    realm.dynasty = identity.dynasty;
    realm.sponsorRealm = sponsor;
    realm.color = FB.realmRank.isRoyal(rank, state) ? '#b99035' : realm.color;
    return realm;
  }

  function grantCaptured(state, pid, sovereignId, holderId) {
    FB.transferProvince(state, pid, sovereignId);
    state.owner[pid] = sovereignId;
    state.holder[pid] = holderId || sovereignId;
    FB.invalidateRealmCache();
  }

  function settleAiRealm(state, campaign, settlement, sponsorOverride) {
    if (settlement.mainRealmId && state.realms[settlement.mainRealmId]) {
      return state.realms[settlement.mainRealmId];
    }
    var sponsor = sponsorOverride || settlement.sovereign.sponsor;
    var main = makeCampaignRealm(state, campaign, sponsor,
      settlement.sovereign.rank, settlement.capital, null, 'crown');
    settlement.mainRealmId = main.id;
    for (var i = 0; i < settlement.captured.length; i++) {
      grantCaptured(state, settlement.captured[i], main.id, main.id);
    }
    for (var j = 0; j < settlement.allocations.length; j++) {
      var allocation = settlement.allocations[j];
      if (allocation.sponsor === 'player') continue;
      var vassal = makeCampaignRealm(state, campaign, allocation.sponsor,
        allocation.rank, allocation.counties[0], main.id, 'award_' + j);
      allocation.realmId = vassal.id;
      for (var k = 0; k < allocation.counties.length; k++) {
        state.owner[allocation.counties[k]] = main.id;
        state.holder[allocation.counties[k]] = vassal.id;
      }
    }
    FB.invalidateRealmCache();
    return main;
  }

  function playerLandEligible(state, campaign) {
    var pledge = state.player.greatHolyWar;
    return !!(pledge && pledge.campaignId === campaign.id &&
      pledge.camp === 'attackers' && pledge.landEligible !== false &&
      !pledge.withdrawn);
  }

  function capturedCounties(campaign) {
    var captured = [];
    for (var i = 0; i < campaign.objectiveCounties.length; i++) {
      var pid = campaign.objectiveCounties[i];
      if (campaign.occupations[pid] && campaign.occupations[pid].occupied) {
        captured.push(pid);
      }
    }
    return captured;
  }

  /* A community or city republic stays holder of its own counties when a camp
     captures them. The council settles who controls such a county and never
     awards it as a seat or a land grant. */
  function keepsCounty(state, pid) {
    var support = FB.governments.support;
    return !!support && support.keepsCounty(state, pid);
  }

  function developmentTotal(state, ids) {
    var total = 0;
    for (var i = 0; i < ids.length; i++) total += state.dev[ids[i]] || 1;
    return total;
  }

  function localHolderInfo(state, campaign, ids) {
    var seen = {}, out = [];
    for (var i = 0; i < ids.length; i++) {
      var rid = (state.holder && state.holder[ids[i]]) || state.owner[ids[i]];
      if (!rid || seen[rid] || !state.realms[rid] ||
          !state.realms[rid].alive ||
          !FB.faithInFold(state, campaign.callingReligion,
            FB.realmReligionId(state, rid))) continue;
      seen[rid] = 1;
      var territory = FB.realmTerritory(state, rid).slice();
      var intact = territory.length > 0;
      for (var t = 0; t < territory.length; t++) {
        if (ids.indexOf(territory[t]) < 0) { intact = false; break; }
      }
      out.push({
        realm:rid,
        intact:intact,
        territory:territory,
        counties:ids.filter(function (pid) {
          return ((state.holder && state.holder[pid]) || state.owner[pid]) === rid;
        })
      });
    }
    return out;
  }

  function confirmableCounty(state, campaign, pid) {
    var locals = localHolderInfo(state, campaign, [pid]);
    for (var i = 0; i < locals.length; i++) if (locals[i].intact) return true;
    return false;
  }

  function settlementSeat(state, campaign, captured) {
    var holy = [], ordinary = [], holyAny = [];
    for (var i = 0; i < captured.length; i++) {
      var pid = captured[i], sacred = campaign.holyCounties.indexOf(pid) >= 0;
      if (!confirmableCounty(state, campaign, pid)) {
        (sacred ? holy : ordinary).push(pid);
      }
      if (sacred) holyAny.push(pid);
    }
    return highestDevelopment(state, holy.length ? holy :
      ordinary.length ? ordinary : holyAny.length ? holyAny : captured);
  }

  function buildCouncilAssets(state, campaign) {
    var captured = capturedCounties(campaign);
    if (!captured.length) return [];
    var land = captured.filter(function (pid) { return !keepsCounty(state, pid); });
    var complete = completeCapturedDuchies(captured);
    complete.sort(function (a, b) {
      return (developmentTotal(state, b.counties) -
        developmentTotal(state, a.counties)) ||
        (a.duchy < b.duchy ? -1 : a.duchy > b.duchy ? 1 : 0);
    });
    var kingdomMajority = captured.length >=
      Math.ceil(FB.kingdomCounties(campaign.targetKingdom).length / 2);
    var rank = kingdomMajority ? 3 : complete.length ? 2 : 1;
    var seat = land.length ? settlementSeat(state, campaign, land) : null;
    var assets = [];
    if (seat) {
      assets.push({
        id:'crown',
        kind:'crown',
        ids:captured.slice(),
        awardIds:[seat],
        rank:rank,
        land:true,
        seat:seat,
        kingdomMajority:kingdomMajority
      });
    }
    var sites = [];
    for (var h = 0; h < campaign.holyCounties.length; h++) {
      if (captured.indexOf(campaign.holyCounties[h]) >= 0) {
        sites.push(campaign.holyCounties[h]);
      }
    }
    if (sites.length) {
      assets.push({
        id:'sacred',
        kind:'sacred',
        ids:sites.slice(),
        siteIds:sites.slice(),
        awardIds:[],
        rank:0,
        land:false
      });
    }
    var assigned = {};
    if (seat) assigned[seat] = 1;
    for (var d = 0; d < complete.length; d++) {
      var duchy = complete[d], available = duchy.counties.indexOf(seat) < 0;
      for (var dc = 0; dc < duchy.counties.length && available; dc++) {
        if (assigned[duchy.counties[dc]] ||
            keepsCounty(state, duchy.counties[dc]) ||
            confirmableCounty(state, campaign, duchy.counties[dc])) {
          available = false;
        }
      }
      if (!available) continue;
      assets.push({
        id:'duchy:' + duchy.duchy,
        kind:'duchy',
        titleId:duchy.duchy,
        ids:duchy.counties.slice(),
        awardIds:duchy.counties.slice(),
        rank:2,
        land:true
      });
      for (var dm = 0; dm < duchy.counties.length; dm++) {
        assigned[duchy.counties[dm]] = 1;
      }
    }
    var counties = land.filter(function (pid) { return !assigned[pid]; });
    counties.sort(function (a, b) {
      return ((state.dev[b] || 1) - (state.dev[a] || 1)) ||
        (a < b ? -1 : a > b ? 1 : 0);
    });
    for (var c = 0; c < counties.length; c++) {
      assets.push({
        id:'county:' + counties[c],
        kind:'county',
        titleId:counties[c],
        ids:[counties[c]],
        awardIds:[counties[c]],
        rank:1,
        land:true
      });
    }
    return assets;
  }

  function playerPledgeFor(state, campaign) {
    var pledge = state.player.greatHolyWar;
    return pledge && pledge.campaignId === campaign.id ? pledge : null;
  }

  function markVowOutcomes(state, campaign) {
    var pledge = playerPledgeFor(state, campaign);
    if (pledge && !pledge.vowOutcome) {
      if (pledge.withdrawn) pledge.vowOutcome = 'broken';
      else if (pledge.renewalRequired) pledge.vowOutcome = 'unfulfilled';
      else if (pledge.vowTerms && pledge.vowTerms.mustered) {
        pledge.vowOutcome = 'fulfilled';
      } else {
        pledge.vowOutcome = 'unfulfilled';
      }
    }
    var attackers = campaign.participants.attackers || [];
    for (var i = 0; i < attackers.length; i++) {
      var part = attackers[i];
      if (part.realm === 'player' || part.vowOutcome) continue;
      part.vowOutcome = part.mustered ? 'fulfilled' : 'unfulfilled';
    }
  }

  function priorBrokenVows(state) {
    var campaigns = ensureHistory(state).campaigns, count = 0;
    for (var i = 0; i < campaigns.length; i++) {
      if (campaigns[i] && campaigns[i].vowOutcome === 'broken') count++;
    }
    return count;
  }

  function desireFor(state, campaign, claimant) {
    if (claimant === 'player') {
      var pledge = playerPledgeFor(state, campaign);
      return pledge && pledge.vowTerms
        ? pledge.vowTerms.desire : { kind:'neutral', id:null };
    }
    var participant = participantOf(campaign, 'attackers', claimant);
    return participant && participant.desire
      ? participant.desire : { kind:'neutral', id:null };
  }

  function vowFulfilled(state, campaign, claimant, projected) {
    if (claimant === 'player') {
      var pledge = playerPledgeFor(state, campaign);
      if (!pledge || pledge.withdrawn || pledge.renewalRequired) return false;
      if (projected) return !!(pledge.vowTerms && pledge.vowTerms.mustered);
      return pledge.vowOutcome === 'fulfilled';
    }
    var participant = participantOf(campaign, 'attackers', claimant);
    if (!participant) return false;
    return projected ? !!participant.mustered :
      participant.vowOutcome === 'fulfilled';
  }

  function desireScore(state, campaign, claimant, asset, projected) {
    if (!vowFulfilled(state, campaign, claimant, projected)) return 0;
    var desire = desireFor(state, campaign, claimant);
    if (!desire || desire.kind === 'neutral') return 0.5;
    if (desire.kind === 'county' && asset.land &&
        asset.kind !== 'crown' && asset.ids.indexOf(desire.id) >= 0) return 1;
    var exact = desire.kind === asset.kind;
    if (exact && (desire.kind !== 'duchy' ||
        desire.id === asset.titleId) &&
        (desire.kind !== 'county' || asset.ids.indexOf(desire.id) >= 0)) {
      return 1;
    }
    if (asset.kind === 'county' && desire.kind === 'duchy' &&
        FB.dejureOf(asset.ids[0]).duchy === desire.id) return 0.75;
    return 0.25;
  }

  function claimantIdentity(state, claimant, sourceRealm) {
    if (claimant === 'player') {
      var pc = state.chars[state.player.charId];
      return {
        culture:pc && pc.culture,
        religion:pc && pc.religion,
        trait:pc && pc.traits && pc.traits[0]
      };
    }
    var rid = sourceRealm || claimant;
    var realm = state.realms[rid];
    return {
      culture:realm && realm.ruler && realm.ruler.culture,
      religion:realm && FB.realmReligionId(state, rid),
      trait:realm && realm.ruler && realm.ruler.trait
    };
  }

  function supportScore(state, asset, identity) {
    var total = 0, matched = 0;
    for (var i = 0; i < asset.ids.length; i++) {
      var pid = asset.ids[i], province = FB.world.byId[pid];
      var dev = state.dev[pid] || 1;
      total += dev;
      if (!province) continue;
      var communities = FB.countyCommunities
        ? FB.countyCommunities(state, pid) : [];
      if (!communities.length) {
        communities = [{
          culture:province.culture, religion:province.religion, count:1
        }];
      }
      var people = 0, faithPeople = 0, culturePeople = 0;
      for (var communityIndex = 0;
           communityIndex < communities.length; communityIndex++) {
        var community = communities[communityIndex];
        people += community.count;
        if (identity.religion && FB.faithInFold(
          state, community.religion, identity.religion)) {
          faithPeople += community.count;
        }
        if (community.culture === identity.culture) {
          culturePeople += community.count;
        }
      }
      if (people > 0) {
        matched += dev * 0.5 * faithPeople / people;
        matched += dev * 0.5 * culturePeople / people;
      }
    }
    return total ? matched / total : 0;
  }

  function occupationScore(campaign, asset, claimant) {
    var occupied = 0;
    for (var i = 0; i < asset.ids.length; i++) {
      var row = campaign.occupations[asset.ids[i]];
      if (row && row.occupiedBy === claimant) occupied++;
    }
    return asset.ids.length ? occupied / asset.ids.length : 0;
  }

  function rightScore(state, campaign, asset, claimant, local) {
    if (local && local.intact) return 1;
    if (local) return 0.5;
    if (claimant !== 'player') return 0;
    var claim = state.player.fabricatedClaim;
    var claimPid = typeof claim === 'string' ? claim : claim && claim.pid;
    if (claimPid && asset.ids.indexOf(claimPid) >= 0) {
      return asset.kind === 'county' ? 1 : 0.75;
    }
    var c = state.chars[state.player.charId];
    var restoration = c && c.restorationRight;
    if (restoration && restoration.realmId) {
      var restored = 0;
      for (var i = 0; i < asset.ids.length; i++) {
        if (state.owner[asset.ids[i]] === restoration.realmId) restored++;
      }
      if (restored) return restored / asset.ids.length;
    }
    return 0;
  }

  function officeScore(state, campaign, claimant, identity) {
    var standing = claimant === 'player'
      ? FB.clamp((state.player.piety || 0) / 500, 0, 1)
      : FB.clamp(0.5 + FB.traitMechanic(identity, 'holyWarStanding', true), 0, 1);
    var service = 0, mode = null;
    if (claimant === 'player') {
      var pledge = playerPledgeFor(state, campaign);
      mode = pledge && pledge.mode;
    } else if (participantOf(campaign, 'attackers', claimant)) {
      mode = 'host';
    }
    if (mode === 'host') service = 1;
    else if (mode === 'liege') service = 0.5;
    else if (mode === 'expedition') service = 0.25;
    return standing * 0.6 + service * 0.4;
  }

  function councilClaimants(state, campaign, asset, headId) {
    var out = [], byId = {};
    function add(record) {
      if (!record || !record.claimant ||
          (asset.land && record.claimant === headId)) return;
      var old = byId[record.claimant];
      if (old) {
        if (record.confirmation) old.confirmation = true;
        if (record.local) old.local = record.local;
        return;
      }
      byId[record.claimant] = record;
      out.push(record);
    }
    var attackers = campaign.participants.attackers || [];
    for (var i = 0; i < attackers.length; i++) {
      var part = attackers[i];
      if (!participantRealmValid(state, part)) continue;
      var personal = playerPledgeFor(state, campaign);
      if (part.realm === 'player' && personal && personal.mobileParticipation) {
        var commandPart = participantOf(campaign, 'attackers', personal.mobileParticipation.realmId);
        if (commandPart && commandPart.mobileVow && commandPart.mobileVow.leaderId === personal.mobileParticipation.actorId &&
            participantRealmValid(state, commandPart)) continue;
      }
      if (asset.land && part.realm === 'player' &&
          !playerLandEligible(state, campaign)) continue;
      add({
        claimant:part.realm,
        realmId:part.realm,
        realmRank:part.realm === 'player'
          ? (state.realms.player ? state.realms.player.rank : 0)
          : (state.realms[part.realm] ? state.realms[part.realm].rank : 0)
      });
    }
    if (asset.land && asset.kind !== 'crown') {
      var locals = localHolderInfo(state, campaign, asset.awardIds);
      for (var l = 0; l < locals.length; l++) {
        var local = locals[l];
        if (local.intact) {
          add({
            claimant:local.realm,
            realmId:local.realm,
            realmRank:state.realms[local.realm].rank || asset.rank,
            confirmation:true,
            local:local,
            opinionRealm:local.realm
          });
        } else {
          add({
            claimant:'local:' + local.realm + ':' + asset.id,
            realmId:null,
            realmRank:asset.rank,
            localCadet:true,
            sourceRealm:local.realm,
            local:local,
            opinionRealm:local.realm
          });
        }
      }
    }
    return out;
  }

  function buildCouncilSpec(state, campaign, projected) {
    var assets = buildCouncilAssets(state, campaign);
    var head = FB.religiousHeadOf(state, campaign.callingReligion);
    var headId = head && head.id;
    var seats = [], attackers = campaign.participants.attackers || [];
    for (var i = 0; i < attackers.length; i++) {
      if (attackers[i].sovereign && participantRealmValid(state, attackers[i]) &&
          seats.indexOf(attackers[i].realm) < 0) seats.push(attackers[i].realm);
    }
    if (headId && seats.indexOf(headId) < 0) seats.push(headId);
    var claims = [], total = totalContribution(campaign, 'attackers');
    var pledge = playerPledgeFor(state, campaign);
    if (pledge && pledge.vowTerms && pledge.vowTerms.beneficiary &&
        !eligibleBeneficiary(state, pledge.vowTerms.beneficiary)) {
      pledge.vowTerms.beneficiary = null;
    }
    for (var a = 0; a < assets.length; a++) {
      var asset = assets[a];
      var claimants = councilClaimants(state, campaign, asset, headId);
      /* A victorious religious head cannot take land personally. If attrition
         leaves no other crown claimant, seat a campaign cadet so the required
         sovereign title can still be awarded and the settlement can finish. */
      if (asset.kind === 'crown' && !claimants.length) {
        var cadetSponsor = campaign.leaderRealm || campaign.callerRealm;
        claimants.push({
          claimant:'local:' + cadetSponsor + ':' + asset.id,
          realmId:null,
          realmRank:asset.rank,
          localCadet:true,
          sourceRealm:cadetSponsor,
          opinionRealm:cadetSponsor
        });
      }
      for (var c = 0; c < claimants.length; c++) {
        var row = claimants[c], identity = claimantIdentity(
          state, row.claimant, row.sourceRealm);
        var basis = {
          contribution:total > 0 && row.claimant.indexOf('local:') !== 0
            ? contribution(campaign, row.claimant) / total : 0,
          vow:row.claimant.indexOf('local:') === 0 ? 0 :
            desireScore(state, campaign, row.claimant, asset, projected),
          occupation:occupationScore(campaign, asset, row.claimant),
          right:rightScore(state, campaign, asset, row.claimant, row.local),
          support:supportScore(state, asset, identity),
          office:row.claimant.indexOf('local:') === 0 ? 0 :
            officeScore(state, campaign, row.claimant, identity)
        };
        if (row.claimant === 'player' && basis.vow > 0) {
          basis.vow *= Math.max(0.5, 1 - priorBrokenVows(state) * 0.15);
        }
        if (row.claimant === 'player' && basis.vow > 0 && FB.traitBonus) {
          var playerChar = state.chars[state.player.charId];
          basis.vow = FB.clamp(basis.vow *
            (1 + (FB.traitBonus(playerChar, 'vow', 'claim') || 0)), 0, 1);
        }
        claims.push({
          claimant:row.claimant,
          asset:asset.id,
          basis:basis,
          realmId:row.realmId,
          realmRank:row.realmRank,
          confirmation:!!row.confirmation,
          localCadet:!!row.localCadet,
          sourceRealm:row.sourceRealm || null,
          opinionRealm:row.opinionRealm || row.realmId,
          beneficiary:row.claimant === 'player' && asset.land &&
            asset.kind !== 'crown' && pledge && pledge.vowTerms
              ? pledge.vowTerms.beneficiary || null : null
        });
      }
    }
    return {
      kind:'holy_war',
      seats:seats,
      assets:assets,
      claims:claims,
      playerHead:headId === 'player',
      playerDiplomacy:FB.skillOf(state.chars[state.player.charId], 'dip')
    };
  }

  function preBlessAiHead(state, campaign, settlementCase) {
    var head = FB.religiousHeadOf(state, campaign.callingReligion);
    if (!head || head.id === 'player' || settlementCase.blessingUsed) return;
    var assetId = null;
    for (var i = 0; i < settlementCase.assets.length; i++) {
      if (settlementCase.assets[i].kind === 'sacred') {
        assetId = settlementCase.assets[i].id;
        break;
      }
    }
    if (!assetId && settlementCase.assets.length) assetId = settlementCase.assets[0].id;
    var best = null;
    for (var c = 0; c < settlementCase.claims.length; c++) {
      var claim = settlementCase.claims[c];
      if (claim.asset !== assetId || claim.claimant === head.id) continue;
      if (!best || claim.weight > best.weight ||
          (claim.weight === best.weight && claim.claimant < best.claimant)) best = claim;
    }
    if (!best) return;
    best.blessing = 0.10;
    settlementCase.blessingUsed = true;
    settlementCase.blessed = {
      asset:assetId, claimant:best.claimant, amount:0.10, automatic:true
    };
  }

  function buildCouncilSettlement(state, campaign) {
    var spec = buildCouncilSpec(state, campaign, false);
    var settlementCase = FB.settlement.create(spec);
    settlementCase.playerDiplomacy = spec.playerDiplomacy;
    preBlessAiHead(state, campaign, settlementCase);
    return {
      schema:2,
      case:settlementCase,
      captured:capturedCounties(campaign),
      applied:false,
      pendingPlayer:null,
      awardRealms:{}
    };
  }

  FB.greatHolyWarPlayerClaimProjection = function (state) {
    var campaign = enabledCampaign(state);
    if (!campaign) return null;
    var settlement = campaign.settlement;
    var settlementCase = settlement && settlement.case;
    if (!settlementCase) {
      var spec = buildCouncilSpec(state, campaign, true);
      settlementCase = FB.settlement.create(spec);
      preBlessAiHead(state, campaign, settlementCase);
    } else {
      settlementCase = JSON.parse(JSON.stringify(settlementCase));
    }
    while (settlementCase.status === 'open') {
      FB.settlement.act(state, settlementCase, 'acquiesce');
    }
    for (var awardedIndex = 0;
         awardedIndex < settlementCase.awards.length; awardedIndex++) {
      var projectedAward = settlementCase.awards[awardedIndex];
      if (projectedAward.claimant !== 'player') continue;
      var projectedAsset = caseAsset(settlementCase, projectedAward.asset);
      if (!projectedAsset) continue;
      var winningClaim = awardClaim(settlementCase, projectedAward);
      return {
        asset:projectedAsset.id,
        kind:projectedAsset.kind,
        rank:projectedAsset.rank,
        weight:winningClaim
          ? winningClaim.weight + (winningClaim.blessing || 0) : 0,
        basis:winningClaim ? winningClaim.basis : {},
        likely:true
      };
    }
    var best = null;
    for (var i = 0; i < settlementCase.claims.length; i++) {
      var claim = settlementCase.claims[i];
      if (claim.claimant !== 'player') continue;
      var asset = null;
      for (var a = 0; a < settlementCase.assets.length; a++) {
        if (settlementCase.assets[a].id === claim.asset) {
          asset = settlementCase.assets[a];
          break;
        }
      }
      if (!asset) continue;
      if (!best || claim.weight > best.weight) {
        best = {
          asset:asset.id,
          kind:asset.kind,
          rank:asset.rank,
          weight:claim.weight,
          basis:claim.basis,
          likely:false
        };
      }
    }
    return best;
  };

  function nonLandReward(state, campaign) {
    var score = contribution(campaign, 'player');
    if (!score) return;
    state.player.piety += Math.round(40 + score * 2);
    state.player.prestige += Math.round(20 + score);
  }

  function finalize(state, campaign) {
    ['attackers','defenders'].forEach(function (camp) {
      campaign.participants[camp].forEach(function (part) { if (part.mobileVow) releaseMobileHost(state, part); });
    });
    var history = ensureHistory(state);
    var pledge = playerPledgeFor(state, campaign);
    var settlementCase = campaign.settlement && campaign.settlement.case;
    var vows = [], attackers = campaign.participants.attackers || [];
    for (var i = 0; i < attackers.length; i++) {
      var part = attackers[i];
      vows.push({
        claimant:part.realm,
        outcome:part.realm === 'player' && pledge
          ? pledge.vowOutcome || null : part.vowOutcome || null,
        seasons:part.realm === 'player' && pledge && pledge.vowTerms
          ? pledge.vowTerms.seasons : part.vowSeasons || null,
        served:part.realm === 'player' && pledge && pledge.vowTerms
          ? pledge.vowTerms.served : part.served || 0,
        desire:part.realm === 'player' && pledge && pledge.vowTerms
          ? copyDesire(pledge.vowTerms.desire) : copyDesire(part.desire)
      });
    }
    var alreadyRecorded = false;
    for (var recordedIndex = 0;
         recordedIndex < history.campaigns.length; recordedIndex++) {
      if (history.campaigns[recordedIndex] &&
          history.campaigns[recordedIndex].id === campaign.id) {
        alreadyRecorded = true;
        break;
      }
    }
    if (!alreadyRecorded) {
      history.campaigns.push({
        id:campaign.id, religion:campaign.callingReligion,
        target:campaign.targetKingdom,
        outcome:campaign.result ? campaign.result.outcome : 'unknown',
        reason:campaign.result ? campaign.result.reason : null,
        turn:state.turn,
        vowOutcome:pledge ? pledge.vowOutcome || null : null,
        desire:pledge && pledge.vowTerms
          ? copyDesire(pledge.vowTerms.desire) : null,
        vows:vows,
        settlementContested:!!(settlementCase && settlementCase.contested),
        objections:settlementCase ? settlementCase.objections || 0 : 0,
        awards:councilAwardSummary(settlementCase)
      });
      if (history.campaigns.length > 24) history.campaigns.shift();
    }
    if (state.player.greatHolyWar &&
        state.player.greatHolyWar.campaignId === campaign.id) {
      state.player.greatHolyWar = null;
    }
    state.greatHolyWar = null;
    if (FB.validateFocus) FB.validateFocus(state);
    FB.invalidateRealmCache();
    if (FB.checkTierPromotions) FB.checkTierPromotions(state);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
  }

  FB.resolveGreatHolyWar = function (state, outcome, reason) {
    var campaign = enabledCampaign(state);
    if (!campaign || campaign.phase === 'settlement') return false;
    outcome = outcome === 'attackers' ? 'attackers' : 'defenders';
    campaign.phase = 'settlement';
    if (FB.syncGreatHolyWarModifiers) FB.syncGreatHolyWarModifiers(state);
    campaign.result = { outcome:outcome, reason:reason || 'resolve', turn:state.turn };
    markVowOutcomes(state, campaign);
    if (FB.validateFocus) FB.validateFocus(state);
    ensureHistory(state).cooldownUntil[campaign.callingReligion] = state.turn +
      B('greatHolyWarCooldownDays', 6480);
    if (outcome === 'attackers') {
      campaign.settlement = buildCouncilSettlement(state, campaign);
      FB.news(state, FB.msg('news.holywar.victory',
        '👑 The attacking camp wins the {campaign}. A settlement council convenes over the occupied lands.', {
          campaign:FB.holyWarNameParam(state, campaign.callingReligion)
        }));
      advanceCouncil(state, campaign);
      return true;
    }
    if (state.player.greatHolyWar &&
        state.player.greatHolyWar.campaignId === campaign.id &&
        state.player.greatHolyWar.camp === 'defenders') nonLandReward(state, campaign);
    FB.news(state, FB.msg('news.holywar.failure',
      '🏳 The defenders break the {campaign}. No conquered land changes hands.', {
        campaign:FB.holyWarNameParam(state, campaign.callingReligion)
      }));
    finalize(state, campaign);
    return true;
  };

  function exchangeOldPlayerLands(state) {
    var player = state.player, oldLiege = player.liege;
    if (!oldLiege || !state.realms[oldLiege]) return;
    var top = FB.topRealm(state, oldLiege);
    var old = (player.provs || []).slice();
    for (var i = 0; i < old.length; i++) {
      state.owner[old[i]] = top;
      state.holder[old[i]] = oldLiege;
    }
    for (var rid in state.realms) {
      if (rid !== 'player' && state.realms[rid].liege === 'player') {
        state.realms[rid].liege = oldLiege;
      }
    }
    player.provs = [];
    FB.invalidateRealmCache();
  }

  function applyPlayerSovereignAward(state, campaign, settlement, award) {
    var player = state.player;
    var hadLand = !!(player.provs && player.provs.length);
    var wasSovereign = FB.isPlayerSovereign(state);
    if (!FB.realmRank.isRoyal(award, state) && player.liege) exchangeOldPlayerLands(state);
    FB.changePlayerLiege(state, null, 'holy_war:sovereign_award');
    FB.setPlayerTier(state, FB.station.higherTier(player, FB.realmRank.tier(award, state), state), {
      attachLiege:false
    });
    player.provs = player.provs || [];
    for (var i = 0; i < award.counties.length; i++) {
      var pid = award.counties[i];
      FB.transferProvince(state, pid, 'player');
      state.owner[pid] = 'player';
      state.holder[pid] = 'player';
      if (player.provs.indexOf(pid) < 0) player.provs.push(pid);
    }
    if (award.counties.length && (!FB.realmRank.isRoyal(award, state) || !hadLand)) {
      player.provinceId = settlement.capital;
    }
    FB.foundPlayerRealm(state);
    state.realms.player.religion = campaign.callingReligion;
    if (!wasSovereign || FB.realmRank.isRoyal(award, state)) {
      state.realms.player.capital = settlement.capital;
    }
    if (FB.localFolkArrive) FB.localFolkArrive(state, player.provinceId);
    for (var a = 0; a < settlement.allocations.length; a++) {
      var allocation = settlement.allocations[a];
      if (allocation.sponsor === 'player') continue;
      var vassal = makeCampaignRealm(state, campaign, allocation.sponsor,
        allocation.rank, allocation.counties[0], 'player', 'award_' + a);
      for (var j = 0; j < allocation.counties.length; j++) {
        FB.transferProvince(state, allocation.counties[j], 'player');
        state.owner[allocation.counties[j]] = 'player';
        state.holder[allocation.counties[j]] = vassal.id;
      }
    }
    FB.invalidateRealmCache();
  }

  function settleDeclinedPlayerAllocation(state, campaign, settlement) {
    var main = state.realms[settlement.mainRealmId];
    if (!main) return;
    for (var i = 0; i < settlement.allocations.length; i++) {
      var allocation = settlement.allocations[i];
      if (allocation.sponsor !== 'player' || allocation.realmId) continue;
      var cadet = makeCampaignRealm(state, campaign, 'player',
        allocation.rank, allocation.counties[0], main.id, 'award_player');
      allocation.realmId = cadet.id;
      for (var j = 0; j < allocation.counties.length; j++) {
        state.owner[allocation.counties[j]] = main.id;
        state.holder[allocation.counties[j]] = cadet.id;
      }
      FB.invalidateRealmCache();
      return;
    }
  }

  function applyPlayerSecondaryAward(state, campaign, settlement, award) {
    var player = state.player, main = state.realms[settlement.mainRealmId];
    var sovereign = FB.isPlayerSovereign(state);
    if (!sovereign && player.provs && player.provs.length) exchangeOldPlayerLands(state);
    if (!sovereign) {
      FB.changePlayerLiege(state,
        main && FB.realmRank.above(main, award, state) ? main.id : null,
        'holy_war:secondary_award');
      FB.setPlayerTier(state, FB.station.higherTier(player, FB.realmRank.tier(award, state), state), {
        attachLiege:false
      });
      player.provs = [];
    }
    for (var i = 0; i < award.counties.length; i++) {
      var pid = award.counties[i];
      if (sovereign) {
        FB.transferProvince(state, pid, 'player');
        state.owner[pid] = 'player';
      } else {
        state.owner[pid] = main ? main.id : 'player';
      }
      state.holder[pid] = 'player';
      if (player.provs.indexOf(pid) < 0) player.provs.push(pid);
    }
    if (!sovereign && award.counties.length) player.provinceId = award.counties[0];
    FB.foundPlayerRealm(state);
    state.realms.player.religion = campaign.callingReligion;
    if (FB.localFolkArrive) FB.localFolkArrive(state, player.provinceId);
    FB.invalidateRealmCache();
  }

  function caseAsset(settlementCase, assetId) {
    if (!settlementCase) return null;
    for (var i = 0; i < settlementCase.assets.length; i++) {
      if (settlementCase.assets[i].id === assetId) return settlementCase.assets[i];
    }
    return null;
  }

  function awardClaim(settlementCase, award) {
    for (var i = 0; i < settlementCase.claims.length; i++) {
      var claim = settlementCase.claims[i];
      if (claim.asset === award.asset && claim.claimant === award.claimant) {
        return claim;
      }
    }
    return null;
  }

  function councilAwardSummary(settlementCase) {
    var out = [];
    if (!settlementCase) return out;
    for (var i = 0; i < settlementCase.awards.length; i++) {
      var award = settlementCase.awards[i];
      var asset = caseAsset(settlementCase, award.asset);
      out.push({
        asset:award.asset,
        kind:asset ? asset.kind : award.form,
        claimant:award.claimant,
        form:award.form,
        terms:award.terms || null,
        beneficiary:award.beneficiary || null,
        runnerUp:award.runnerUp || null
      });
    }
    return out;
  }

  function pendingCouncilPlayerAward(state, campaign) {
    var settlement = campaign.settlement, settlementCase = settlement.case;
    for (var i = 0; i < settlementCase.awards.length; i++) {
      var award = settlementCase.awards[i];
      var asset = caseAsset(settlementCase, award.asset);
      if (award.claimant !== 'player' || award.beneficiary ||
          !asset || !asset.land) continue;
      return {
        schema:2,
        awardAsset:asset.id,
        sovereign:asset.kind === 'crown',
        rank:asset.rank,
        kind:asset.kind === 'crown'
          ? (FB.realmRank.isRoyal(asset, state) ? 'kingdom' : FB.realmRank.isDuchy(asset, state) ? 'duchy' : 'county')
          : asset.kind,
        counties:asset.awardIds.slice(),
        share:FB.greatHolyWarPlayerShare(state)
      };
    }
    return null;
  }

  function validateCouncilBeneficiaries(state, campaign) {
    var settlementCase = campaign.settlement && campaign.settlement.case;
    if (!settlementCase) return;
    for (var i = 0; i < settlementCase.awards.length; i++) {
      var award = settlementCase.awards[i];
      if (!award.beneficiary ||
          eligibleBeneficiary(state, award.beneficiary)) continue;
      award.beneficiary = null;
      var claim = awardClaim(settlementCase, award);
      if (claim) claim.beneficiary = null;
      var pledge = playerPledgeFor(state, campaign);
      if (pledge && pledge.vowTerms) pledge.vowTerms.beneficiary = null;
    }
  }

  function preparePlayerCrown(state, campaign, asset, terms) {
    var player = state.player;
    var hadLand = !!(player.provs && player.provs.length);
    var wasSovereign = FB.isPlayerSovereign(state);
    var liege = terms && terms.kind === 'vassal' ? terms.liege : null;
    if (!FB.realmRank.isRoyal(asset, state) && player.liege) exchangeOldPlayerLands(state);
    FB.changePlayerLiege(state, liege, 'holy_war:crown_award');
    FB.setPlayerTier(state, FB.station.higherTier(player, FB.realmRank.tier(asset, state), state), {
      attachLiege:false
    });
    player.provs = player.provs || [];
    for (var i = 0; i < asset.awardIds.length; i++) {
      if (player.provs.indexOf(asset.awardIds[i]) < 0) {
        player.provs.push(asset.awardIds[i]);
      }
    }
    if (asset.awardIds.length && (!FB.realmRank.isRoyal(asset, state) || !hadLand)) {
      player.provinceId = asset.seat || asset.awardIds[0];
    }
    FB.foundPlayerRealm(state);
    state.realms.player.rank = FB.realmRank.higherRank(state.realms.player, asset, state);
    state.realms.player.liege = liege;
    state.realms.player.religion = campaign.callingReligion;
    if (!wasSovereign || FB.realmRank.isRoyal(asset, state)) {
      state.realms.player.capital = asset.seat || asset.awardIds[0];
    }
    if (FB.localFolkArrive) FB.localFolkArrive(state, player.provinceId);
    return 'player';
  }

  function preparePlayerPackage(state, campaign, asset, mainId, terms) {
    var player = state.player;
    var sovereign = FB.isPlayerSovereign(state);
    if (sovereign && terms && terms.kind === 'vassal' &&
        state.realms[terms.liege] &&
        FB.realmRank.above(state.realms[terms.liege], state.realms.player, state)) {
      FB.changePlayerLiege(state, terms.liege,
        'holy_war:package_vassalage');
    }
    if (!sovereign && player.provs && player.provs.length) exchangeOldPlayerLands(state);
    if (!sovereign) {
      var proposed = terms && terms.kind === 'vassal' ? terms.liege : mainId;
      FB.changePlayerLiege(state,
        proposed && state.realms[proposed] &&
          FB.realmRank.above(state.realms[proposed], asset, state) ? proposed : mainId,
        'holy_war:package_award');
      FB.setPlayerTier(state, FB.station.higherTier(player, FB.realmRank.tier(asset, state), state), {
        attachLiege:false
      });
      player.provs = [];
    }
    player.provs = player.provs || [];
    for (var i = 0; i < asset.awardIds.length; i++) {
      if (player.provs.indexOf(asset.awardIds[i]) < 0) {
        player.provs.push(asset.awardIds[i]);
      }
    }
    if (!sovereign && asset.awardIds.length) player.provinceId = asset.awardIds[0];
    FB.foundPlayerRealm(state);
    state.realms.player.rank = FB.realmRank.higherRank(state.realms.player, asset, state);
    state.realms.player.religion = campaign.callingReligion;
    if (FB.localFolkArrive) FB.localFolkArrive(state, player.provinceId);
    return 'player';
  }

  function awardSponsor(award, claim) {
    if (award.claimant === 'player') return 'player';
    return award.sourceRealm || (claim && claim.sourceRealm) || award.claimant;
  }

  function createAwardRealm(state, campaign, award, asset, mainId, claim, suffix) {
    var sponsor = awardSponsor(award, claim);
    var liege = award.terms && award.terms.kind === 'vassal'
      ? award.terms.liege : mainId;
    var realm = makeCampaignRealm(state, campaign, sponsor, asset.rank,
      asset.awardIds[0], liege, suffix);
    if (award.beneficiary && FB.assignRealmRulerCharacter) {
      FB.assignRealmRulerCharacter(state, realm.id, award.beneficiary);
    }
    return realm;
  }

  function realmUnderPlayer(state, rid) {
    var cur = rid, guard = 0;
    while (cur && guard++ < 20) {
      if (cur === 'player') return true;
      cur = state.realms[cur] ? state.realms[cur].liege : null;
    }
    return false;
  }

  function attachSacredCustody(state, campaign, settlement, award,
      asset, campaignRealms) {
    var claim = awardClaim(settlement.case, award);
    var rid = campaignRealms[award.claimant] || null;
    if (!rid) {
      if (award.claimant === 'player') rid = FB.playerRealmId(state);
      else if (claim && claim.sourceRealm) rid = sovereignRealm(state, claim.sourceRealm);
      else rid = sovereignRealm(state, award.claimant);
    }
    var realm = rid && state.realms[rid];
    if (!realm || !realm.alive) return;
    realm.sacredCustody = {
      religion:campaign.callingReligion,
      siteIds:(asset.siteIds || asset.ids || []).slice(),
      campaignId:campaign.id,
      grantTurn:state.turn
    };
    settlement.awardRealms[asset.id] = rid;
  }

  /* With only local governments captured there is no seat for a new realm, so
     the military leader takes control. A religious head yields to any other
     sovereign attacker, as it may not take land for itself. */
  function leadingAttacker(state, campaign) {
    var head = FB.religiousHeadOf(state, campaign.callingReligion);
    var sovereigns = campaign.participants.attackers.filter(function (part) {
      return part.sovereign && participantRealmValid(state, part);
    }).map(function (part) { return part.realm; });
    var secular = sovereigns.filter(function (rid) { return !head || rid !== head.id; });
    var able = secular.length ? secular : sovereigns;
    if (able.indexOf(campaign.leaderRealm) >= 0) return campaign.leaderRealm;
    able.sort(function (a, b) {
      return (contribution(campaign, b) - contribution(campaign, a)) ||
        (a < b ? -1 : a > b ? 1 : 0);
    });
    return able[0] || null;
  }

  /* The transfer itself leaves a local government as holder. */
  function takeLocalControl(state, campaign, counties, controller, toast) {
    if (!counties.length || !controller) return;
    counties.forEach(function (pid) { FB.transferProvince(state, pid, controller); });
    var kingdom = FBDATA.kingdoms[campaign.targetKingdom];
    FB.news(state, FB.msg('news.holywar.local_control',
      'Settlement of {kingdom}: {realm} gains control of {counties}. Local government stays in place.', {
        kingdom:kingdom ? kingdom.name : campaign.targetKingdom,
        realm:realmName(state, controller),
        counties:counties.map(function (pid) { return FB.world.byId[pid].name; }).join(', ')
      }), { toast:toast });
  }

  function attachCouncilCustody(state, campaign, campaignRealms) {
    var settlement = campaign.settlement, settlementCase = settlement.case;
    for (var i = 0; i < settlementCase.awards.length; i++) {
      var award = settlementCase.awards[i];
      var asset = caseAsset(settlementCase, award.asset);
      if (asset && asset.kind === 'sacred') {
        attachSacredCustody(state, campaign, settlement, award, asset, campaignRealms);
      }
    }
  }

  function applyLocalSettlement(state, campaign, kept, acceptPlayer) {
    var settlement = campaign.settlement, affected = {};
    var controller = leadingAttacker(state, campaign);
    kept.forEach(function (pid) { affected[state.owner[pid]] = 1; });
    takeLocalControl(state, campaign, kept, controller, true);
    cleanupDisplacedRealms(state, affected, {}, kept);
    attachCouncilCustody(state, campaign, {});
    var pledge = playerPledgeFor(state, campaign);
    if (pledge && pledge.camp === 'attackers' && controller !== 'player') {
      nonLandReward(state, campaign);
    }
    settlement.applied = true;
    settlement.pendingPlayer = null;
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    recordCouncilTerms(state, campaign, acceptPlayer);
    finalize(state, campaign);
    return true;
  }

  /* A local government outlives the loss of its last controlled county. */
  function cleanupDisplacedRealms(state, affected, protectedRealms, kept) {
    var local = {};
    kept.forEach(function (pid) { local[state.holder[pid]] = 1; });
    FB.invalidateRealmCache();
    var ids = Object.keys(affected).sort();
    for (var i = 0; i < ids.length; i++) {
      var rid = ids[i], realm = state.realms[rid];
      if (!realm || !realm.alive || protectedRealms[rid]) continue;
      var territory = FB.realmTerritory(state, rid);
      if (!territory.length) {
        if (!local[rid]) FB.realmBuryIfEmpty(state, rid);
      } else if (territory.indexOf(realm.capital) < 0) {
        realm.capital = territory[0];
      }
    }
  }

  function recordCouncilTerms(state, campaign, acceptPlayer) {
    var settlement = campaign.settlement, settlementCase = settlement.case;
    var kingdom = FBDATA.kingdoms[campaign.targetKingdom];
    var playerCharacter = state.chars[state.player.charId];
    var playerName = playerCharacter ? playerCharacter.name : realmName(state, 'player');
    function countyNames(ids) {
      return ids.map(function (pid) {
        return FB.world.byId[pid] ? FB.world.byId[pid].name : pid;
      }).join(', ');
    }
    for (var i = 0; i < settlementCase.awards.length; i++) {
      var award = settlementCase.awards[i], asset = caseAsset(settlementCase, award.asset);
      if (!asset) continue;
      var rid = settlement.awardRealms[asset.id], realm = state.realms[rid];
      var params = {
        kingdom:kingdom ? kingdom.name : campaign.targetKingdom,
        realm:realm ? FB.realmNameParam(state, realm) : rid,
        ruler:rid === 'player' ? playerName : realm && realm.ruler && realm.ruler.name
      };
      if (realm && asset.land) {
        params.counties = countyNames(settlement.captured.filter(function (pid) {
          return ((state.holder && state.holder[pid]) || state.owner[pid]) === rid;
        }));
        params.ruler = params.ruler || FB.realmNameParam(state, realm);
        if (realm.liege && state.realms[realm.liege]) {
          params.liege = FB.realmNameParam(state, state.realms[realm.liege]);
          FB.news(state, FB.msg('news.holywar.award_vassal',
            'Settlement of {kingdom}: {ruler} rules {realm}, holding {counties} as a {term:vassal} of {liege}.', params), { toast:false });
        } else {
          FB.news(state, FB.msg('news.holywar.award_independent',
            'Settlement of {kingdom}: {ruler} rules independent {realm}, holding {counties}.', params), { toast:false });
        }
      } else if (realm && asset.kind === 'sacred') {
        params.sites = countyNames(asset.siteIds || asset.ids || []);
        FB.news(state, FB.msg('news.holywar.award_custody',
          'Settlement of {kingdom}: {realm} receives sacred custody of {sites}.', params), { toast:false });
      }
      if (award.terms && award.terms.kind === 'payment') {
        FB.news(state, FB.msg('news.holywar.award_payment',
          'Settlement of {kingdom}: {ruler} paid {money:amount} to secure an award in the council.', {
            kingdom:params.kingdom, ruler:playerName, amount:award.terms.gold
          }), { toast:false });
      }
      if (asset.land && award.claimant === 'player' && !award.beneficiary && !acceptPlayer) {
        FB.news(state, FB.msg('news.holywar.award_declined',
          'Settlement of {kingdom}: {ruler} declined personal rule; the land was granted to {realm}.', {
            kingdom:params.kingdom, ruler:playerName, realm:params.realm
          }), { toast:false });
      }
    }
  }

  function applyCouncilAwards(state, campaign, acceptPlayer) {
    var settlement = campaign.settlement, settlementCase = settlement.case;
    if (!settlement || settlement.applied || !settlementCase ||
        settlementCase.status !== 'resolved') return false;
    var crownAward = null, crownAsset = null;
    for (var i = 0; i < settlementCase.awards.length; i++) {
      var possibleAsset = caseAsset(settlementCase, settlementCase.awards[i].asset);
      if (possibleAsset && possibleAsset.kind === 'crown') {
        crownAward = settlementCase.awards[i];
        crownAsset = possibleAsset;
        break;
      }
    }
    var kept = settlement.captured.filter(function (pid) { return keepsCounty(state, pid); });
    if (!crownAward || !crownAsset) {
      if (!kept.length || kept.length !== settlement.captured.length) return false;
      return applyLocalSettlement(state, campaign, kept, acceptPlayer);
    }

    var holders = {}, owners = {}, affected = {}, protectedRealms = {};
    var campaignRealms = {};
    for (var capturedIndex = 0;
         capturedIndex < settlement.captured.length; capturedIndex++) {
      var capturedPid = settlement.captured[capturedIndex];
      affected[state.owner[capturedPid]] = 1;
      affected[(state.holder && state.holder[capturedPid]) ||
        state.owner[capturedPid]] = 1;
    }
    var mainId, mainRealm, crownClaim = awardClaim(settlementCase, crownAward);
    var personalCrown = crownAward.claimant === 'player' && !crownAward.beneficiary;
    var personalCrownWasSovereign = personalCrown && acceptPlayer
      ? FB.isPlayerSovereign(state) : false;
    if (personalCrown && acceptPlayer) {
      mainId = preparePlayerCrown(state, campaign, crownAsset, crownAward.terms);
      mainRealm = state.realms.player;
    } else {
      var crownSponsor = awardSponsor(crownAward, crownClaim);
      var crownLiege = crownAward.terms && crownAward.terms.kind === 'vassal'
        ? crownAward.terms.liege : null;
      mainRealm = makeCampaignRealm(state, campaign, crownSponsor,
        crownAsset.rank, crownAsset.seat, crownLiege, 'crown');
      mainId = mainRealm.id;
      if (crownAward.beneficiary && FB.assignRealmRulerCharacter) {
        FB.assignRealmRulerCharacter(state, mainId, crownAward.beneficiary);
      }
    }
    settlement.mainRealmId = mainId;
    settlement.awardRealms[crownAsset.id] = mainId;

    campaignRealms[crownAward.claimant] = mainId;
    protectedRealms[mainId] = 1;

    function assignAsset(asset, holder) {
      var top = holder === 'player'
        ? (state.realms.player && state.realms.player.liege
          ? FB.topRealm(state, state.realms.player.liege) : 'player')
        : FB.topRealm(state, holder);
      for (var p = 0; p < asset.awardIds.length; p++) {
        var pid = asset.awardIds[p];
        affected[state.owner[pid]] = 1;
        affected[(state.holder && state.holder[pid]) || state.owner[pid]] = 1;
        owners[pid] = top;
        holders[pid] = holder;
      }
    }
    assignAsset(crownAsset, mainId);

    for (var a = 0; a < settlementCase.awards.length; a++) {
      var award = settlementCase.awards[a];
      var asset = caseAsset(settlementCase, award.asset);
      if (!asset || !asset.land || asset.kind === 'crown') continue;
      var claim = awardClaim(settlementCase, award), holder = null;
      var personal = award.claimant === 'player' && !award.beneficiary;
      if (personal && acceptPlayer) {
        holder = preparePlayerPackage(state, campaign, asset, mainId, award.terms);
      } else if (award.confirmation && state.realms[award.claimant] &&
          state.realms[award.claimant].alive) {
        holder = award.claimant;
        state.realms[holder].liege = mainId;
      } else {
        var suffix = award.localCadet ? 'local_' + a :
          (personal ? 'award_player' : 'award_' + a);
        holder = createAwardRealm(state, campaign, award, asset, mainId, claim, suffix).id;
      }
      protectedRealms[holder] = 1;
      campaignRealms[award.claimant] = holder;
      settlement.awardRealms[asset.id] = holder;
      assignAsset(asset, holder);
    }

    var mainTop = mainId === 'player'
      ? (state.realms.player && state.realms.player.liege
        ? FB.topRealm(state, state.realms.player.liege) : 'player')
      : FB.topRealm(state, mainId);
    for (var residualIndex = 0;
         residualIndex < settlement.captured.length; residualIndex++) {
      var residualPid = settlement.captured[residualIndex];
      if (owners[residualPid] !== undefined || kept.indexOf(residualPid) >= 0) continue;
      affected[state.owner[residualPid]] = 1;
      affected[(state.holder && state.holder[residualPid]) ||
        state.owner[residualPid]] = 1;
      owners[residualPid] = mainTop;
      holders[residualPid] = mainId;
    }

    for (var pid in owners) {
      state.owner[pid] = owners[pid];
      state.holder[pid] = holders[pid];
      if (holders[pid] === 'player' &&
          state.player.provs.indexOf(pid) < 0) state.player.provs.push(pid);
    }
    FB.invalidateRealmCache();
    if (mainId === 'player') {
      FB.foundPlayerRealm(state);
      state.realms.player.rank = FB.realmRank.higherRank(state.realms.player,
        crownAsset, state);
      if (!personalCrownWasSovereign || FB.realmRank.isRoyal(crownAsset, state)) {
        state.realms.player.capital = crownAsset.seat;
      }
    }
    takeLocalControl(state, campaign, kept, mainTop, false);
    cleanupDisplacedRealms(state, affected, protectedRealms, kept);
    // Commit each awarded court now, after installing any named beneficiary.
    // Restoration must resume its ordinary people rather than first create them.
    for (var awardedRealmId in protectedRealms) {
      if (awardedRealmId !== 'player') FB.ensureRealmCourt(state, awardedRealmId);
    }

    attachCouncilCustody(state, campaign, campaignRealms);

    var playerLand = false;
    for (var w = 0; w < settlementCase.awards.length; w++) {
      var wonAsset = caseAsset(settlementCase, settlementCase.awards[w].asset);
      if (settlementCase.awards[w].claimant === 'player' &&
          wonAsset && wonAsset.land) playerLand = true;
    }
    if ((!playerLand || (settlement.pendingPlayer && !acceptPlayer)) &&
        playerPledgeFor(state, campaign) &&
        playerPledgeFor(state, campaign).camp === 'attackers') {
      nonLandReward(state, campaign);
    }
    settlement.applied = true;
    settlement.pendingPlayer = null;
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    FB.news(state, FB.msg('news.holywar.victory_partitioned',
      '👑 The attacking camp wins the {campaign}. The settlement council’s awards take effect.', {
        campaign:FB.holyWarNameParam(state, campaign.callingReligion)
      }));
    recordCouncilTerms(state, campaign, acceptPlayer);
    finalize(state, campaign);
    return true;
  }

  function advanceCouncil(state, campaign) {
    var settlement = campaign && campaign.settlement;
    var settlementCase = settlement && settlement.case;
    if (!settlementCase) return false;
    while (settlementCase.status === 'open') {
      var view = FB.settlement.current(settlementCase);
      if (!view) break;
      if (!(FB.game && FB.game.observe) && view.playerRelevant) {
        if (FB.game) FB.game.setPaused(true);
        return true;
      }
      FB.settlement.act(state, settlementCase, 'acquiesce');
    }
    if (settlementCase.status !== 'resolved') return false;
    validateCouncilBeneficiaries(state, campaign);
    settlement.pendingPlayer = pendingCouncilPlayerAward(state, campaign);
    if (settlement.pendingPlayer && !(FB.game && FB.game.observe)) {
      if (FB.game) FB.game.setPaused(true);
      return true;
    }
    return applyCouncilAwards(state, campaign, false);
  }

  FB.greatHolyWarSettlementNeedsPlayer = function (state) {
    var campaign = enabledCampaign(state);
    var settlement = campaign && campaign.phase === 'settlement' &&
      campaign.settlement;
    if (!settlement) return false;
    if (settlement.pendingPlayer) return true;
    var settlementCase = settlement.case;
    var view = settlementCase && FB.settlement.current(settlementCase);
    return !!(view && view.playerRelevant);
  };

  FB.greatHolyWarSettlementMove = function (state, move) {
    var campaign = enabledCampaign(state);
    var settlement = campaign && campaign.settlement;
    var settlementCase = settlement && settlement.case;
    if (!campaign || campaign.phase !== 'settlement' || !settlementCase ||
        settlementCase.status !== 'open') return false;
    var result = FB.settlement.act(state, settlementCase, move);
    if (!result) return false;
    advanceCouncil(state, campaign);
    return result;
  };

  FB.greatHolyWarSettlementChoice = function (state, accept) {
    var campaign = enabledCampaign(state);
    var settlement = campaign && campaign.settlement;
    var award = settlement && settlement.pendingPlayer;
    if (!campaign || campaign.phase !== 'settlement' || !award) return false;
    if (settlement.schema === 2 && settlement.case) {
      return applyCouncilAwards(state, campaign, !!accept);
    }
    if (accept) {
      if (award.sovereign) applyPlayerSovereignAward(state, campaign, settlement, award);
      else applyPlayerSecondaryAward(state, campaign, settlement, award);
      FB.news(state, FB.msg('news.holywar.player_accepts_land',
        '👑 You accept the campaign’s grant and take possession of the awarded lands.', {}));
    } else {
      if (award.sovereign) settleAiRealm(state, campaign, settlement, 'player');
      else settleDeclinedPlayerAllocation(state, campaign, settlement);
      nonLandReward(state, campaign);
      FB.news(state, FB.msg('news.holywar.player_declines_land',
        '🕊 You decline the land. A cadet ruler receives it, and your service is honored in piety and prestige.', {}));
    }
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    settlement.pendingPlayer = null;
    finalize(state, campaign);
    return true;
  };

  var sacredLossState = null;
  var sacredLossRealmRevision = -1;
  var sacredLossHeadStamp = null;
  var idleCheckState = null;
  var idleCheckNextTurn = -Infinity;

  function religiousHeadStamp(state) {
    var heads = state && state.religiousHeads;
    if (!heads || typeof heads !== 'object' || Array.isArray(heads)) return '';
    var ids = Object.keys(heads).sort();
    var parts = [];
    for (var i = 0; i < ids.length; i++) {
      parts.push(ids[i] + ':' + String(heads[ids[i]]));
    }
    return parts.join('|');
  }

  function trackSacredLosses(state) {
    var timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return trackSacredLossesUntimed(state);
    var entry = timing.enter('Religious operation: sacred control tracking');
    try { return trackSacredLossesUntimed(state); }
    finally { timing.leave(entry); }
  }
  function trackSacredLossesUntimed(state) {
    var realmRevision = FB.realmStateRevision
      ? FB.realmStateRevision() : state.turn;
    var headStamp = religiousHeadStamp(state);
    /* Sacred control changes only with realm invalidation or a religious-head
       assignment. Rechecking an unchanged map ninety times during one skip
       cannot alter loss clocks, so retain the repaired snapshot in memory. */
    if (sacredLossState === state &&
        sacredLossRealmRevision === realmRevision &&
        sacredLossHeadStamp === headStamp) return false;
    sacredLossState = state;
    sacredLossRealmRevision = realmRevision;
    sacredLossHeadStamp = headStamp;
    var history = ensureHistory(state);
    /* one office-table repair for the whole pass: religiousHeadOf would
       re-run it per religion, and nothing below mutates the heads map */
    FB.ensureReligiousHeads(state);
    var religionIds = FB.religionIds(state, false);
    for (var religionIndex = 0; religionIndex < religionIds.length; religionIndex++) {
      var religionId = religionIds[religionIndex];
      var source = FB.faithValue(state, religionId, 'head.greatHolyWar').sourceId;
      if (source && source !== religionId) continue;
      var conf = config(state, religionId);
      if (!conf) continue;
      var map = history.sacredLossSince[religionId];
      if (!map || typeof map !== 'object') {
        map = {};
        history.sacredLossSince[religionId] = map;
      }
      var rows = sacredTargets(conf);
      for (var i = 0; i < rows.length; i++) {
        var counties = rows[i] && rows[i].counties || [];
        for (var j = 0; j < counties.length; j++) {
          var pid = counties[j];
          if (countyLost(state, religionId, pid)) {
            if (!isFinite(map[pid])) map[pid] = state.turn;
          } else {
            delete map[pid];
          }
        }
      }
      /* the head read inlined: same value religiousHeadOf would return after
         the ensure above — the live realm holding the office, or null */
      var headOfficeId = FB.faithOfficeId(religionId, state);
      var headRid = headOfficeId &&
        Object.prototype.hasOwnProperty.call(state.religiousHeads, headOfficeId)
        ? state.religiousHeads[headOfficeId] : null;
      var headRealm = headRid !== null && state.realms
        ? state.realms[headRid] : null;
      var head = headRealm && headRealm.alive ? headRealm : null;
      var headState = history.headState[religionId];
      if (!headState || typeof headState !== 'object') {
        history.headState[religionId] = { initialized:true, vacant:!head, restoredTurn:null };
      } else if (!head) {
        headState.vacant = true;
      } else if (headState.vacant) {
        headState.vacant = false;
        headState.restoredTurn = state.turn;
      }
    }
    return true;
  }

  function crisisChance(state, religionId, conf) {
    if (!Array.isArray(conf.crisisKingdoms) || !conf.crisisKingdoms.length) {
      return conf.yearlyChance || 0;
    }
    var total = 0, crisis = 0;
    for (var i = 0; i < conf.crisisKingdoms.length; i++) {
      var counties = FB.kingdomCounties(conf.crisisKingdoms[i]);
      for (var j = 0; j < counties.length; j++) {
        total++;
        var countyFaith = ownerFaith(state, counties[j]);
        if (countyFaith && FB.faithIsA(countyFaith, conf.crisisGroup, state)) crisis++;
      }
    }
    return total && crisis / total >= (conf.crisisShare || 0.25)
      ? (conf.crisisChance || conf.yearlyChance || 0)
      : (conf.yearlyChance || 0);
  }

  function guaranteedByLoss(state, religionId, conf) {
    if (!conf.lossGuaranteeYears) return false;
    var map = ensureHistory(state).sacredLossSince[religionId] || {};
    for (var pid in map) {
      if (state.turn - map[pid] >= conf.lossGuaranteeYears * 360) return true;
    }
    return false;
  }

  /* Called once at the new-year world tick. The scheduler makes at most one
     global call, uses the saved RNG, and leaves player-controlled heads to
     their explicit deed. */
  function causeYearly(state) {
    var ids = Object.keys(FBDATA.holyWarCauses || {}).sort();
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], d = causeDefinition(id);
      if (!causeOpen(state,d) || !causeAuthority(state,d)) continue;
      for (var j = 0; j < d.protectorRealmIds.length; j++) {
        var declared = d.protectorRealmIds[j], rid = causeRealm(state,declared);
        var review = FB.holyWarCauseReview(state,id,declared);
        if (review && rid !== 'player' && !causeResponse(state,id,declared)) {
          var submit = review.canSubmit && FB.chance(d.ai.submitChance);
          FB.respondHolyWarCause(state,review,!!submit);
        }
        var target = protectorTarget(state,id,declared,false), head = causeAuthority(state,d);
        if (state.greatHolyWar || !target || !head || head.id === 'player' ||
            papalFaith(state,d.religion) && FB.playerPope && FB.playerPope(state)) continue;
        if (FB.canCallGreatHolyWar(state,d.religion,target.targetId,head.id,true) && FB.chance(d.ai.callChance)) {
          if (FB.callGreatHolyWar(state,d.religion,target.targetId,head.id)) return;
        }
      }
    }
  }
  FB.greatHolyWarYearly = function (state) {
    if (!FB.systemAvailable(state, 'great_holy_wars') ||
        state && state.greatHolyWar && !enabledCampaign(state)) return null;
    FB.ensureGreatHolyWar(state);
    if (FB.prepareOpeningHolyWarCalls) FB.prepareOpeningHolyWarCalls(state);
    causeYearly(state);
    trackSacredLosses(state);
    if (state.greatHolyWar) return;
    var ids = FB.religionIds(state, false).filter(function (religionId) {
      var source = FB.faithValue(state, religionId, 'head.greatHolyWar').sourceId;
      return !source || source === religionId;
    }).sort();
    for (var i = 0; i < ids.length; i++) {
      var religionId = ids[i], conf = config(state, religionId);
      if (FB.openingHolyWarCallPending && FB.openingHolyWarCallPending(state, religionId)) continue;
      if (!conf || !dateReached(state, conf.minDate)) continue;
      var history = ensureHistory(state);
      history.unlockChecked[religionId] = true;
      var head = FB.religiousHeadOf(state, religionId);
      if (papalFaith(state, religionId) && FB.playerPope &&
          FB.playerPope(state)) continue;
      if (!head || head.id === 'player') continue;
      if ((history.cooldownUntil[religionId] || 0) > state.turn) continue;
      var targets = FB.greatHolyWarTargets(state, religionId).filter(function (target) {return !target.causeId;});
      if (!targets.length) continue;
      var forced = (!history.firstLaunched[religionId] && conf.firstByYear &&
        state.date.year >= conf.firstByYear) || guaranteedByLoss(state, religionId, conf);
      if (!forced && !FB.chance(crisisChance(state, religionId, conf))) continue;
      var target = chooseAiTarget(state, religionId, targets, head.id);
      if (!target) continue;
      FB.callGreatHolyWar(state, religionId, target.kingdomId, head.id);
      return;
    }
  };

  FB.sacredCustodySeason = function (state) {
    if (!FB.systemAvailable(state, 'great_holy_wars') ||
        state && state.greatHolyWar && !enabledCampaign(state)) return null;
    if (!state || !state.player || !state.realms) return 0;
    for (var rid in state.realms) {
      var realm = state.realms[rid], custody = realm && realm.sacredCustody;
      if (!realm || !realm.alive || !custody ||
          !Array.isArray(custody.siteIds) || !realmUnderPlayer(state, rid)) continue;
      var sovereign = FB.topRealm(state, rid), controlled = false;
      for (var i = 0; i < custody.siteIds.length; i++) {
        if (state.owner[custody.siteIds[i]] === sovereign) {
          controlled = true;
          break;
        }
      }
      if (controlled) {
        state.player.piety += 2;
        return 2;
      }
    }
    return 0;
  };

  FB.greatHolyWarSeason = function (state) {
    if (!FB.systemAvailable(state, 'great_holy_wars') ||
        state && state.greatHolyWar && !enabledCampaign(state)) return null;
    var campaign = enabledCampaign(state);
    if (!campaign || campaign.phase !== 'active') return;
    reconcileMobileVows(state, campaign);
    /* Holy war progress is earned daily, but abandoned works decay and
       a fort's sortie attrition both pulse only at the seasonal boundary. */
    var siegeCounties = campaign.objectiveCounties.concat(Object.keys(campaign.occupations).filter(function (pid) {
      return campaign.objectiveCounties.indexOf(pid) < 0;
    }).sort());
    for (var objectiveIndex = 0;
         objectiveIndex < siegeCounties.length; objectiveIndex++) {
      var objectivePid = siegeCounties[objectiveIndex];
      var objectiveOccupation = campaign.occupations[objectivePid];
      if (!objectiveOccupation || !(objectiveOccupation.progress > 0)) continue;
      var objectivePresent = hostsAtByCamp(state, objectivePid);
      var objectiveCamp = objectivePresent.attackersMen && !objectivePresent.defendersMen
        ? 'attackers'
        : (objectivePresent.defendersMen && !objectivePresent.attackersMen
          ? 'defenders' : null);
      var objectiveCanWork = objectiveCamp &&
        objectiveOccupation.progressCamp === objectiveCamp &&
        ((objectiveCamp === 'attackers' && !objectiveOccupation.occupied) ||
         (objectiveCamp === 'defenders' && objectiveOccupation.occupied));
      if (!objectiveCanWork) {
        objectiveOccupation.progress = Math.max(0,
          objectiveOccupation.progress - B('greatHolyWarSiegeDecay', 1));
        if (!objectiveOccupation.progress) {
          objectiveOccupation.progressCamp = null;
          delete objectiveOccupation.fortLevel;
        }
        continue;
      }
      if (FB.advanceFortSiegePulse) {
        FB.advanceFortSiegePulse(state, objectivePid, objectiveOccupation, {
          hosts:objectivePresent[objectiveCamp], progressAmount:0
        });
      }
    }
    var camps = ['attackers','defenders'], served = {};
    for (var c = 0; c < camps.length; c++) {
      var list = campaign.participants[camps[c]];
      for (var i = 0; i < list.length; i++) {
        if (!participantRealmValid(state, list[i]) || served[list[i].realm]) continue;
        if (list[i].realm === 'player') {
          var pledge = state.player.greatHolyWar;
          if (!pledge || pledge.renewalRequired || pledge.withdrawn) continue;
          if (pledge.mode === 'mobile') {
            if (personalMobileCurrent(state, pledge)) FB.greatHolyWarMarkMuster(state, 'player');
            continue;
          }
        }
        served[list[i].realm] = 1;
        if (camps[c] === 'attackers' && list[i].realm !== 'player') {
          list[i].served = Math.max(0, Math.floor(list[i].served || 0)) + 1;
        }
        addContribution(state, campaign, list[i].realm, 1);
      }
    }
    var playerPledge = state.player.greatHolyWar;
    if (playerPledge && playerPledge.campaignId === campaign.id &&
        !playerPledge.withdrawn && !playerPledge.renewalRequired &&
        playerPledge.vowTerms && (playerPledge.mode !== 'mobile' || personalMobileCurrent(state, playerPledge))) {
      playerPledge.vowTerms.served =
        Math.max(0, Math.floor(playerPledge.vowTerms.served || 0)) + 1;
    }
    if (playerPledge && playerPledge.campaignId === campaign.id &&
        !playerPledge.withdrawn && !playerPledge.renewalRequired &&
        playerPledge.mode !== 'host' && playerPledge.mode !== 'mobile') {
      state.eventQueue.push({
        id:FB.chance(0.35) ? 'ghw_expedition_danger' : 'ghw_expedition_service',
        ctx:{}
      });
    }
  };

  FB.fns = FB.fns || {};
  function playerGreatHolyWarFieldHost(state) {
    var campaign = enabledCampaign(state);
    if (!campaign || campaign.phase !== 'active' ||
        !FB.playerGreatHolyWarHostActive ||
        !FB.playerGreatHolyWarHostActive(state) ||
        !FB.playerHost) return null;
    var host = FB.playerHost(state);
    return host && host.realm === 'player' && host.men > 0 ? host : null;
  }

  /* Random campaign recruits belong to this exact raised host. Increasing
     size lets ordinary home-territory reinforcement restore the enlarged
     muster, while a shattered/disbanded host loses them with the host. */
  function reinforcePlayerGreatHolyWarHost(state, unit, men) {
    var host = playerGreatHolyWarFieldHost(state);
    var add = Math.max(0, Math.round(Number(men) || 0));
    if (!host || !add || !unit || !FB.hostUnits) return false;
    var units = FB.hostUnits(host);
    units[unit] = (units[unit] || 0) + add;
    host.men += add;
    host.size = host.size === undefined ? host.men : host.size + add;
    if (FB.map) FB.map.request();
    return true;
  }

  FB.fns.ghw_has_field_host = function (state) {
    return !!playerGreatHolyWarFieldHost(state);
  };
  /* Recruits join the default class of their role (data/units.js). */
  FB.fns.ghw_recruit_volunteers = function (state) {
    return reinforcePlayerGreatHolyWarHost(state, FB.unitRoleClass('levy_infantry'),
      B('greatHolyWarVolunteerMen', 120));
  };
  FB.fns.ghw_recruit_mercenaries = function (state) {
    if (FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
    return reinforcePlayerGreatHolyWarHost(state, FB.unitRoleClass('mercenary'),
      B('mercCompanySize', 150));
  };
  FB.fns.ghw_recruit_knights = function (state) {
    if (FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
    return reinforcePlayerGreatHolyWarHost(state, FB.unitRoleClass('cavalry'),
      B('greatHolyWarKnightMen', 75));
  };
  FB.fns.ghw_recruit_adventurers = function (state) {
    if (FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
    return reinforcePlayerGreatHolyWarHost(state, FB.unitRoleClass('household'),
      B('greatHolyWarAdventurerMen', 100));
  };

  FB.fns.ghw_service_safe = function (state) {
    if (state.player.greatHolyWar && state.player.greatHolyWar.mode === 'mobile') return false;
    var campaign = enabledCampaign(state);
    if (campaign) addContribution(state, campaign, 'player', 1);
  };
  FB.fns.ghw_service_danger = function (state) {
    if (state.player.greatHolyWar && state.player.greatHolyWar.mode === 'mobile') return false;
    var campaign = enabledCampaign(state);
    if (campaign) addContribution(state, campaign, 'player', 3);
  };

  FB.greatHolyWarTick = function (state) {
    if (!FB.systemAvailable(state, 'great_holy_wars') ||
        state && state.greatHolyWar && !enabledCampaign(state)) return null;
    FB.ensureGreatHolyWar(state);
    if (FB.prepareOpeningHolyWarCalls) FB.prepareOpeningHolyWarCalls(state);
    var sacredControlChanged = trackSacredLosses(state);
    var campaign = enabledCampaign(state);
    if (!campaign) {
      var history = ensureHistory(state);
      if (!sacredControlChanged && idleCheckState === state &&
          state.turn < idleCheckNextTurn) return;
      idleCheckState = state;
      idleCheckNextTurn = Infinity;
      /* a checked religion is retired forever (unlockChecked is only ever
         set, never cleared), so the own-head source test — and its per-day
         faithValue allocations — only runs for religions still waiting; the
         candidates keep the same sorted evaluation order as before */
      var allReligionIds = FB.religionIds(state, false);
      var unlockIds = [];
      for (var candidateIndex = 0; candidateIndex < allReligionIds.length; candidateIndex++) {
        var candidateId = allReligionIds[candidateIndex];
        if (FB.openingHolyWarCallPending && FB.openingHolyWarCallPending(state, candidateId)) {
          idleCheckNextTurn = Math.min(idleCheckNextTurn, state.turn + 1);
          continue;
        }
        if (history.unlockChecked[candidateId]) continue;
        var candidateConf = config(state, candidateId);
        if (!candidateConf) continue;
        if (!dateReached(state, candidateConf.minDate)) {
          var futureDays = dateNumber(candidateConf.minDate) -
            dateNumber(state.date);
          if (futureDays > 0) {
            idleCheckNextTurn = Math.min(idleCheckNextTurn,
              state.turn + futureDays);
          }
          continue;
        }
        var candidateSource = FB.faithValue(state, candidateId, 'head.greatHolyWar').sourceId;
        if (candidateSource && candidateSource !== candidateId) continue;
        unlockIds.push(candidateId);
      }
      unlockIds.sort();
      for (var unlockIndex = 0; unlockIndex < unlockIds.length; unlockIndex++) {
        var unlockReligionId = unlockIds[unlockIndex];
        history.unlockChecked[unlockReligionId] = true;
        var unlockConf = config(state, unlockReligionId);
        var unlockHead = FB.religiousHeadOf(state, unlockReligionId);
        var unlockEligible = !(papalFaith(state, unlockReligionId) && FB.playerPope && FB.playerPope(state)) &&
          unlockHead && unlockHead.id !== 'player' &&
          (history.cooldownUntil[unlockReligionId] || 0) <= state.turn;
        var unlockTargets = unlockEligible ? FB.greatHolyWarTargets(state, unlockReligionId).filter(function (target) {return !target.causeId;}) : [];
        var unlockForced = (!history.firstLaunched[unlockReligionId] &&
          unlockConf.firstByYear && state.date.year >= unlockConf.firstByYear) ||
          guaranteedByLoss(state, unlockReligionId, unlockConf);
        if (!(papalFaith(state, unlockReligionId) && FB.playerPope &&
              FB.playerPope(state)) &&
            unlockHead && unlockHead.id !== 'player' && unlockTargets.length &&
            (history.cooldownUntil[unlockReligionId] || 0) <= state.turn &&
            (unlockForced || FB.chance(crisisChance(
              state, unlockReligionId, unlockConf)))) {
          var unlockTarget = chooseAiTarget(state, unlockReligionId,
            unlockTargets, unlockHead.id);
          if (unlockTarget) {
            FB.callGreatHolyWar(state, unlockReligionId,
              unlockTarget.kingdomId, unlockHead.id);
            return;
          }
        }
      }
      for (var religionId in history.headState) {
        if (FB.openingHolyWarCallPending && FB.openingHolyWarCallPending(state, religionId)) continue;
        var conf = config(state, religionId), hs = history.headState[religionId];
        if (!conf || history.firstLaunched[religionId] || !hs ||
            !isFinite(hs.restoredTurn)) continue;
        var restoredDueTurn = Number(hs.restoredTurn) + 360;
        if (state.turn < restoredDueTurn) {
          idleCheckNextTurn = Math.min(idleCheckNextTurn, restoredDueTurn);
          continue;
        }
        var head = FB.religiousHeadOf(state, religionId);
        var launchEligible = dateReached(state, conf.minDate) &&
          (history.cooldownUntil[religionId] || 0) <= state.turn &&
          !(papalFaith(state, religionId) && FB.playerPope && FB.playerPope(state)) &&
          head && head.id !== 'player';
        var targets = launchEligible ? FB.greatHolyWarTargets(state, religionId).filter(function (target) {return !target.causeId;}) : [];
        if (!(papalFaith(state, religionId) && FB.playerPope &&
              FB.playerPope(state)) &&
            head && head.id !== 'player' && targets.length &&
            dateReached(state, conf.minDate) &&
            (history.cooldownUntil[religionId] || 0) <= state.turn) {
          /* This restored-head path only runs before the first launch, so
             it retains the inaugural target without feasibility work. */
          FB.callGreatHolyWar(state, religionId, targets[0].kingdomId, head.id);
          return;
        }
        /* Once a restored head is due, non-calendar requirements can change
           independently. Preserve the former daily retry in that rare state. */
        idleCheckNextTurn = Math.min(idleCheckNextTurn, state.turn + 1);
      }
      return;
    }
    reconcileMobileVows(state, campaign);
    if (campaign.phase === 'preparation') {
      pruneParticipants(state, campaign);
      var head = FB.religiousHeadOf(state, campaign.callingReligion);
      if (!head || head.id !== campaign.callerRealm) {
        collapse(state, 'vacancy');
        return;
      }
      if (papalFaith(state, campaign.callingReligion) &&
          campaign.callerClaimantId && FB.ensurePapacy) {
        var papacy = FB.ensurePapacy(state, campaign.callingReligion);
        var callingObedience = papacy.obediences[
          campaign.callerObedienceId || papacy.romanObedience
        ];
        if (!callingObedience ||
            callingObedience.claimantId !== campaign.callerClaimantId) {
          collapse(state, 'vacancy');
          return;
        }
      }
      if (!campaignTargetValid(state, campaign)) {
        collapse(state, 'target');
        return;
      }
      if (state.turn >= campaign.launchTurn) launch(state, campaign);
      return;
    }
    if (campaign.phase !== 'active') return;
    if (campaign.musterEventPending) {
      campaign.musterEventPending = false;
      FB.queueEvent(state, 'ghw_muster_complete',
        campaignEventContext(state, campaign));
    }
    pruneParticipants(state, campaign);
    var attackerCount = 0;
    for (var i = 0; i < campaign.participants.attackers.length; i++) {
      if (campaign.participants.attackers[i].sovereign && participantRealmValid(state, campaign.participants.attackers[i])) attackerCount++;
    }
    if (!attackerCount) {
      FB.resolveGreatHolyWar(state, 'defenders', 'no_attackers');
      return;
    }
    occupationTick(state, campaign);
    if (campaign.resolve <= -100) {
      FB.resolveGreatHolyWar(state, 'defenders', 'resolve');
    } else if (state.turn >= campaign.deadlineTurn) {
      FB.resolveGreatHolyWar(state, 'defenders', 'deadline');
    } else if (attackerVictoryReady(state, campaign)) {
      FB.resolveGreatHolyWar(state, 'attackers', 'objectives');
    }
  };

  FB.repairGreatHolyWar = function (state) {
    if (!FB.systemAvailable(state, 'great_holy_wars') ||
        state && state.greatHolyWar && !enabledCampaign(state)) return;
    if (!state || !state.player || !state.realms) return;
    FB.ensureGreatHolyWar(state);
    var campaign = enabledCampaign(state);
    if (!campaign) return;
    var validPhase = campaign.phase === 'preparation' || campaign.phase === 'active' ||
      campaign.phase === 'settlement';
    if (!campaign.id || !validPhase || !config(state, campaign.callingReligion) ||
        !FBDATA.kingdoms[campaign.targetKingdom] ||
        !Array.isArray(campaign.objectiveCounties) ||
        !campaign.participants || typeof campaign.participants !== 'object' ||
        !campaign.occupations || typeof campaign.occupations !== 'object' ||
        !campaign.contribution || typeof campaign.contribution !== 'object') {
      state.greatHolyWar = null;
      state.player.greatHolyWar = null;
      return;
    }
    campaign.objectiveCounties = campaign.objectiveCounties.filter(function (pid, index, all) {
      return !!FB.world.byId[pid] && all.indexOf(pid) === index;
    });
    campaign.holyCounties = (Array.isArray(campaign.holyCounties)
      ? campaign.holyCounties : []).filter(function (pid, index, all) {
        return campaign.objectiveCounties.indexOf(pid) >= 0 && all.indexOf(pid) === index;
      });
    if (!campaign.objectiveCounties.length) {
      state.greatHolyWar = null;
      state.player.greatHolyWar = null;
      return;
    }
    if (!Array.isArray(campaign.participants.attackers)) campaign.participants.attackers = [];
    if (!Array.isArray(campaign.participants.defenders)) campaign.participants.defenders = [];
    for (var attackerIndex = 0;
         attackerIndex < campaign.participants.attackers.length; attackerIndex++) {
      var repairAttacker = campaign.participants.attackers[attackerIndex];
      var hadServed = isFinite(repairAttacker.served);
      var hadMuster = repairAttacker.mustered !== undefined;
      participantRecord(state, campaign, repairAttacker, true);
      if (repairAttacker.realm !== 'player' && !hadServed && campaign.phase !== 'preparation' &&
          isFinite(campaign.launchedTurn)) {
        repairAttacker.served = Math.max(0,
          Math.floor((state.turn - campaign.launchedTurn) / 90));
      }
      if (repairAttacker.realm !== 'player' && !hadMuster && campaign.phase !== 'preparation') {
        repairAttacker.mustered = true;
      }
    }
    if (campaign.phase === 'preparation') {
      if (!isFinite(campaign.calledTurn)) campaign.calledTurn = state.turn;
      if (!isFinite(campaign.launchTurn)) {
        campaign.launchTurn = campaign.calledTurn +
          B('greatHolyWarPreparationDays', 180);
      }
    } else if (campaign.phase === 'active') {
      if (!isFinite(campaign.launchedTurn)) campaign.launchedTurn = state.turn;
      if (!isFinite(campaign.deadlineTurn)) {
        campaign.deadlineTurn = campaign.launchedTurn +
          B('greatHolyWarDeadlineDays', 2880);
      }
    }
    for (var i = 0; i < campaign.objectiveCounties.length; i++) {
      var pid = campaign.objectiveCounties[i], occupation = campaign.occupations[pid];
      if (!occupation || typeof occupation !== 'object') {
        campaign.occupations[pid] = {
          occupied:false, progress:0, progressCamp:null, occupiedBy:null
        };
      } else {
        occupation.occupied = !!occupation.occupied;
        if (occupation.fortLevel !== undefined) {
          occupation.fortLevel = Math.max(0, Math.min(4,
            Math.floor(Number(occupation.fortLevel) || 0)));
        }
        occupation.progress = isFinite(occupation.progress)
          ? FB.clamp(occupation.progress, 0, occupationRequirement(state, pid)) : 0;
        if (occupation.progressCamp !== 'attackers' &&
            occupation.progressCamp !== 'defenders') occupation.progressCamp = null;
      }
    }
    if (!isFinite(campaign.resolve)) campaign.resolve = 0;
    campaign.resolve = FB.clamp(campaign.resolve, -100, 100);
    pruneParticipants(state, campaign);
    var pledge = state.player.greatHolyWar;
    if (pledge && (pledge.campaignId !== campaign.id ||
        (pledge.camp !== 'attackers' && pledge.camp !== 'defenders') ||
        ['host','liege','expedition','mobile'].indexOf(pledge.mode) < 0)) {
      state.player.greatHolyWar = null;
      pledge = null;
    }
    if (pledge) {
      if (!pledge.vowTerms || typeof pledge.vowTerms !== 'object') {
        var legacyServed = campaign.phase === 'active' && isFinite(campaign.launchedTurn)
          ? Math.max(0, Math.floor((state.turn - campaign.launchedTurn) / 90)) : 0;
        pledge.vowTerms = defaultPlayerVowTerms(campaign, {
          seasons:4,
          desire:{ kind:'neutral', id:null },
          served:legacyServed,
          mustered:campaign.phase === 'active' || campaign.phase === 'settlement'
        });
      } else {
        pledge.vowTerms = defaultPlayerVowTerms(campaign, pledge.vowTerms);
      }
      if (!eligibleBeneficiary(state, pledge.vowTerms.beneficiary)) {
        pledge.vowTerms.beneficiary = null;
      }
      if (['fulfilled','broken','declined','unfulfilled'].indexOf(
          pledge.vowOutcome) < 0) pledge.vowOutcome = null;
    }
    if (campaign.phase === 'settlement') {
      var settlement = campaign.settlement;
      if (settlement && !settlement.case && settlement.pendingPlayer) {
        settlement.legacy = true;
        return;
      }
      if (settlement && settlement.case) {
        if (settlement.applied) {
          finalize(state, campaign);
          return;
        }
        settlement.schema = 2;
        var spec = buildCouncilSpec(state, campaign, false);
        // An older open council may still offer a local government's county.
        var offersLocal = Array.isArray(settlement.case.assets) &&
          settlement.case.assets.some(function (asset) {
            return asset && Array.isArray(asset.awardIds) &&
              asset.awardIds.some(function (pid) { return keepsCounty(state, pid); });
          });
        var repaired = FB.settlement.repair(offersLocal ? null : settlement.case, spec);
        if (repaired !== settlement.case) preBlessAiHead(state, campaign, repaired);
        settlement.case = repaired;
        settlement.awardRealms = settlement.awardRealms &&
          typeof settlement.awardRealms === 'object'
            ? settlement.awardRealms : {};
        settlement.pendingPlayer = settlement.case.status === 'resolved'
          ? pendingCouncilPlayerAward(state, campaign) : null;
        advanceCouncil(state, campaign);
        return;
      }
      if (settlement && !settlement.case) {
        finalize(state, campaign);
        return;
      }
      if (campaign.result && campaign.result.outcome === 'defenders') {
        finalize(state, campaign);
        return;
      }
      markVowOutcomes(state, campaign);
      campaign.settlement = buildCouncilSettlement(state, campaign);
      advanceCouncil(state, campaign);
    }
  };

  /* Screen-space campaign markers: a gold ring for frozen objectives, camp
     color for temporary occupation, and a siege arc for active works. */
  FB.renderGreatHolyWar = function (ctx, toScreen, zoom, dpr) {
    var state = FB.state, campaign = enabledCampaign(state);
    if (!campaign || (campaign.phase !== 'preparation' && campaign.phase !== 'active')) return;
    var objectiveMap = {};
    for (var objectiveIndex = 0;
         objectiveIndex < campaign.objectiveCounties.length; objectiveIndex++) {
      objectiveMap[campaign.objectiveCounties[objectiveIndex]] = 1;
    }
    var targetCounties = campaign.cause ? campaign.objectiveCounties : FB.kingdomCounties(campaign.targetKingdom);
    for (var targetIndex = 0; targetIndex < targetCounties.length; targetIndex++) {
      var targetPid = targetCounties[targetIndex];
      if (objectiveMap[targetPid]) continue;
      var targetProvince = FB.world.byId[targetPid];
      if (!targetProvince) continue;
      var targetScreen = toScreen(targetProvince.cx, targetProvince.cy);
      if (targetScreen[0] < -20 || targetScreen[1] < -20 ||
          targetScreen[0] > ctx.canvas.width + 20 ||
          targetScreen[1] > ctx.canvas.height + 20) continue;
      ctx.beginPath();
      ctx.arc(targetScreen[0], targetScreen[1],
        Math.max(4, 4 + zoom * 0.5) * dpr, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1, dpr);
      ctx.strokeStyle = 'rgba(232,193,83,0.28)';
      ctx.stroke();
    }
    for (var i = 0; i < campaign.objectiveCounties.length; i++) {
      var pid = campaign.objectiveCounties[i], province = FB.world.byId[pid];
      if (!province) continue;
      var screen = toScreen(province.cx, province.cy);
      if (screen[0] < -30 || screen[1] < -30 ||
          screen[0] > ctx.canvas.width + 30 || screen[1] > ctx.canvas.height + 30) continue;
      var occupation = campaign.occupations[pid] || {};
      var radius = Math.max(7, 7 + zoom) * dpr;
      ctx.beginPath();
      ctx.arc(screen[0], screen[1], radius, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.5, 1.5 * dpr);
      ctx.strokeStyle = occupation.occupied
        ? 'rgba(55,154,79,0.95)' : 'rgba(232,193,83,0.72)';
      ctx.stroke();
      if (occupation.occupied) {
        ctx.fillStyle = 'rgba(55,154,79,0.2)';
        ctx.fill();
      }
      if (occupation.progress > 0) {
        var requirement = occupationRequirement(state, pid);
        ctx.beginPath();
        ctx.arc(screen[0], screen[1], radius + 3 * dpr, -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * FB.clamp(occupation.progress / requirement, 0, 1));
        ctx.lineWidth = 3 * dpr;
        ctx.strokeStyle = occupation.progressCamp === 'defenders'
          ? '#d24a43' : '#62c978';
        ctx.stroke();
      }
    }
  };

  var vowReviewArgs = {type:'object',fields:{seasons:{enum:[4,8,12]},desire:{enum:['honor','neutral']},
    causeId:{type:'string',ref:{table:'holyWarCauses'},optional:'absent'}}};
  FB.greatHolyWarVowQuote = function (s,args) {
    if (!FB.schema.valid(args,vowReviewArgs)) return null;
    // Legacy campaign eligibility may normalize political projections. Isolate it.
    var detached = JSON.parse(JSON.stringify(s)), c = s.chars[s.player.charId];
    var campaign = enabledCampaign(detached), camp = FB.playerGreatHolyWarJoinCamp(detached);
    var reason = !campaign || !camp ? 'call' : !c || c.dead || c.captive || c.exiled ||
      FB.justiceCustodyOf(detached,c.id) ? 'actor' : s.player.greatHolyWar &&
      s.player.greatHolyWar.campaignId === campaign.id ? 'commitment' :
      args.causeId && (!campaign.cause || campaign.cause.id !== args.causeId) ? 'cause' : null;
    return {allowed:!reason,reason:reason,camp:camp,args:JSON.parse(JSON.stringify(args)),
      stamp:JSON.stringify([s.turn,s.date,s.start,c,s.player,s.greatHolyWar,s.authority,s.papacy,s.religiousOfficeStates,s.religiousHeads,s.owner,s.holder,
        campaign && s.realms[campaign.callerRealm],campaign && personalMobileBinding(detached)])};
  };
  FB.greatHolyWarVowApply = function (s,q) {
    var fresh = q && FB.greatHolyWarVowQuote(s,q.args);
    return !!(fresh && fresh.allowed && JSON.stringify(fresh) === JSON.stringify(q) &&
      FB.joinGreatHolyWar(s,fresh.camp,'player',{seasons:q.args.seasons,desire:{kind:q.args.desire,id:null}}));
  };
  FB.eventStateReaders.register({id:'answerable_holy_war_call',system:'holywar',systemId:CAMPAIGN_SYSTEM,args:vowReviewArgs,
    read:function (s,a) {var q = FB.greatHolyWarVowQuote(s,a); return !!(q && q.allowed);}});
  FB.eventReviews.register('holy_war_vow',{
    owner:'holywar',systemId:CAMPAIGN_SYSTEM,args:vowReviewArgs,quote:FB.greatHolyWarVowQuote,
    apply:function (s,a,q) {return FB.greatHolyWarVowApply(s,q);},
    details:function (s,a,q) {return [FB.T('Personal vow: {seasons} seasons. No immediate payment. Military service and later withdrawal keep their ordinary costs.',{seasons:a.seasons}),
      a.desire === 'honor' ? FB.T('The declared interest is honor, without a claim to land or sacred custody.') : FB.T('No preferred settlement interest is declared.'),
      FB.T('The existing call, doctrine, current household and military gates apply. This vow grants no troops, supplies, office or territorial result.'),
      q.allowed ? FB.T('The household may currently answer this call.') : FB.T('The current call or household no longer permits a vow.')];}
  });

})();
