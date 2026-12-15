/* Targeted operating laws: pure reviews, council approval and paid permissions. */
(function () {
  'use strict';
  const L = FB.industryLaws = {};
  FB.eventStateReaders.register({id:'owned_enterprise_law',system:'industry_laws',
    args:{type:'object',fields:{definitionId:{type:'string',ref:{table:'industryLaws'}}}},
    read:function (s,a) {
      return (s.player.enterprises || []).some(function (e) {
        return L.operation(s,e).laws.some(function (law) { return law.definitionId === a.definitionId; });
      });
    }});
  const own = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); };
  const plain = function (o) { return !!o && typeof o === 'object' && !Array.isArray(o); };
  const copy = function (o) { return JSON.parse(JSON.stringify(o)); };
  const same = function (a, b) { return FB.mods.fingerprint(a) === FB.mods.fingerprint(b); };
  function fields(o, keys) {
    return plain(o) && Object.keys(o).every(function (k) { return keys.indexOf(k) >= 0; });
  }
  function integer(n, min, max) { return Number.isSafeInteger(n) && n >= min && n <= max; }
  function money(n) { return typeof n === 'number' && isFinite(n) && n >= 0 && n <= 10000; }
  function ledger(s) { return s.industryLaws || {schema:1, laws:[], permits:[], choices:[]}; }
  function writable(s) {
    if (!s.industryLaws) s.industryLaws = {schema:1, laws:[], permits:[], choices:[]};
    return s.industryLaws;
  }
  function controller(s, pid) { return s.holder && s.holder[pid] || s.owner && s.owner[pid] || null; }
  function realm(s, rid) { return s.realms && s.realms[rid]; }
  function account(s, rid) {
    return FB.treasuryPublicAccountSnapshot(s, rid, true);
  }
  /* Windowed retention through the shared ledger-retention graph. Live laws,
     pending hearings, current permits and every record of a live law are roots;
     a living operator's unresolved or unpaid violation and a filed justice case
     stay live too.
     Each record needs the law its validator reads, deliberative laws and their
     passed hearings need each other, and a court closure choice needs its
     violation. Caps count this live closure. A season boundary folds unreached
     history settled before the window into per-law, per-hearing-body and
     per-enterprise totals. */
  const LAW_TOTALS = ['laws','repealed','permits','paid','petitions','granted','violations','fines','finesPaid','closures'];
  const ENTERPRISE_TOTALS = ['permits','paid','petitions','granted','violations','fines','finesPaid','closures'];
  const HEARING_TOTALS = ['passed','rejected','withdrawn','invalidated'];
  const AMOUNTS = ['paid','fines','finesPaid'];
  const LIMITS = {laws:256, permits:4096, choices:512, votes:64, petitions:512, violations:512};
  function list(v) { return Array.isArray(v) ? v : []; }
  function lawLive(s, r) { return r.repealedTurn === null && s.turn < r.endTurn; }
  function lawEnded(r) { return r.repealedTurn === null ? r.endTurn : Math.min(r.endTurn, r.repealedTurn); }
  function safeKey(k) { return typeof k === 'string' && !!k && !own(Object.prototype, k); }
  // These definitions all use acquireEnterprise and the shared staffing/yield owners.
  // No id whitelist: an imported ordinary enterprise has the same checked paths.
  function supportedEnterprise(data, id) {
    const d = own(data.enterprises, id) && data.enterprises[id];
    return !!(d && own(data.careers, d.profession) && typeof d.cost === 'number' &&
      isFinite(d.cost) && d.cost >= 0 && typeof d.yield === 'number' && isFinite(d.yield) && d.yield > 0);
  }
  function supportedOffice(data, id) {
    return own(data.positions, id) && data.positions[id].kind === 'earned' &&
      own(data.positionRules, id) && data.positionRules[id].localCouncil === true;
  }
  const S = FB.schema;
  const identifierSpec = {type:'string',pattern:/^[a-z][a-z0-9_]{0,79}$/};
  const moneySpec = {type:'number',min:0,max:10000};
  const jurisdictionSpec = {ref:{bookmark:'bookmarkId',inhabited:true,deferUnreviewed:true}};
  const definitionSpec = {type:'object',fields:{
    schema:{value:1}, motionId:{ref:{table:'localCouncilMotions'}}, bookmarkId:{ref:{table:'bookmarks'}},
    provinceId:{}, enterpriseType:{}, minYear:{type:'integer',min:1,max:3000},
    maxYear:{type:'integer',min:function (c) { return c.root.minYear; },max:3000},
    mode:{enum:['license','prohibition']}, fee:moneySpec,
    durationDays:{type:'integer',min:1,max:3600},
    permitDays:{type:'integer',min:1,max:function (c) { return c.root.durationDays; }},
    transitionDays:{type:'integer',min:0,max:function (c) { return c.root.durationDays; }},
    exemptions:{type:'array',maxItems:16}, offense:{optional:'absent'}, voting:{optional:'absent'}, relief:{optional:'absent'}, grant:{optional:'absent'}
  },test:function (d) { return d.mode !== 'prohibition' || d.fee === 0; }};
  const exemptionSpec = {type:'object',fields:{
    kind:{enum:['home_province','guild','office']}, id:{type:'string',minLength:1},
    fee:{type:'number',min:0,max:function (c) { return c.root.fee; }}, permission:{type:'boolean'}
  },test:function (e,c) {
    return e.kind === 'home_province' ? S.valid(e.id,jurisdictionSpec,c) :
      e.kind === 'guild' ? own(c.data.careers,e.id) && c.data.careers[e.id].guild === true : supportedOffice(c.data,e.id);
  }};
  const reliefSpec = {type:'object',fields:{
    days:{type:'integer',min:1,max:function (c) { return c.root.durationDays; }}, chance:{type:'number',min:0,max:1}
  }};
  const grantSpec = {type:'object',fields:{
    profession:{type:'string',ref:{table:'careers'}}, payment:{type:'number',exclusiveMin:0,max:10000}
  },test:function (g,c) {
    const career = c.data.careers[g.profession];
    return !!career && career.guild === true && ['craft','trading'].some(function (role) {
      return career.role === role || Array.isArray(career.roles) && career.roles.indexOf(role) >= 0;
    }) &&
      (c.root.mode !== 'license' || c.root.fee > 0) &&
      !own(c.root,'voting') && !!c.root.relief && !!c.root.offense &&
      c.root.exemptions.some(function (x) {
        return !!x && x.kind === 'guild' && x.id === g.profession && x.fee === 0 && x.permission === true;
      });
  }};
  const offenseSpec = {type:'object',fields:{
    id:identifierSpec, penalty:{enum:['fine','closure','suspension']}, amount:moneySpec,
    closure:{type:'boolean',optional:'absent'}, days:{optional:'absent'}
  },test:function (o,c) {
    return (!own(o,'closure') || o.penalty === 'fine') && (o.penalty === 'fine' || o.amount === 0) &&
      (o.penalty === 'suspension' ? S.valid(o.days,{type:'integer',min:1,max:Math.min(360,c.root.durationDays)}) : !own(o,'days'));
  }};
  const memberSpec = {type:'object',fields:{
    id:{type:'string',pattern:/^[a-z][a-z0-9_]{0,39}$/,test:function (v) { return !own(Object.prototype,v); }},
    kind:{enum:['guild','notable']}, weight:{type:'integer',min:1,max:10}
  }};
  const hearingFields = {quorum:{type:'number',exclusiveMin:0,max:1},
    threshold:{type:'number',min:0.5,exclusiveMax:1},days:{type:'integer',min:1,max:90}};
  const votingSpec = {type:'object',fields:{
    town:{type:'object',fields:Object.assign({},hearingFields,{
      members:{type:'array',minItems:1,maxItems:8,items:memberSpec,uniqueBy:['id','kind']}
    })}, estates:{type:'object',fields:hearingFields}
  }};
  L.definitionFaults = function (table, data) {
    const errors = [];
    data = data || FBDATA;
    // Legacy definition ids retain their accepted spellings. Ordinary JSON mods
    // independently reject reserved keys before any catalogue validation.
    if (!S.valid(table,{type:'object',maxProperties:64,reservedKeys:false})) return ['industryLaws must be a table of at most 64 definitions.'];
    Object.keys(table).forEach(function (id) {
      const d = table[id], context = {data:data,root:d};
      if (!S.valid(id,identifierSpec) || !S.valid(d,definitionSpec,context)) {
        errors.push('Invalid industryLaws.' + id); return;
      }
      if (!supportedEnterprise(data, d.enterpriseType))
        errors.push('Unsupported industry-law enterprise type (ordinary acquisition, staffing and yield required): ' + id + ': ' + d.enterpriseType);
      if (!S.valid(d.provinceId,jurisdictionSpec,context)) errors.push('Unknown industry-law jurisdiction: ' + id);
      if (Object.keys(table).some(function (other) { return other !== id && table[other] && table[other].motionId === d.motionId; }))
        errors.push('Duplicate industry-law motion: ' + id);
      d.exemptions.forEach(function (e) {
        if (!S.valid(e,exemptionSpec,context))
          errors.push('Invalid or unsupported industry-law exemption kind/reference: ' + id + ': ' + (e && e.kind));
      });
      if (own(d,'relief') && !S.valid(d.relief,reliefSpec,context)) errors.push('Invalid industry-law relief: ' + id);
      if (own(d,'offense') && !S.valid(d.offense,offenseSpec,context)) errors.push('Invalid industry-law offense: ' + id);
      const motion = data.localCouncilMotions[d.motionId];
      if (Object.keys(motion.fx || {}).length) errors.push('Industry-law motions cannot also grant ordinance effects: ' + id);
      if (own(d,'voting') && !S.valid(d.voting,votingSpec,context)) errors.push('Invalid industry-law voting rules: ' + id);
      if (own(d,'grant') && (!supportedEnterprise(data,d.enterpriseType) || !S.valid(d.grant,grantSpec,context)))
        errors.push('Invalid industry-law guild grant: ' + id);
    });
    return errors;
  };
  L.forMotion = function (motionId) {
    const table = FBDATA.industryLaws || {};
    for (const id in table) if (table[id].motionId === motionId) return id;
    return null;
  };
  L.lifecycle = function (s, law) {
    if (law.repealedTurn !== null) return 'repealed';
    if (s.turn >= law.endTurn) return 'expired';
    const r = realm(s, law.issuer.realmId);
    if (!r || !r.alive || controller(s, law.terms.provinceId) !== law.issuer.realmId) return 'suspended';
    if (law.grant && !guildPresent(s, law.terms)) return 'suspended';
    return 'active';
  };
  function applicable(s, d) {
    return s.start && s.start.id === d.bookmarkId && s.date.year >= d.minYear &&
      s.date.year <= d.maxYear && !!FB.world.byId[d.provinceId];
  }
  L.relevant = function (s, e) {
    const folded = s.industryLaws && s.industryLaws.retired;
    return Object.keys(FBDATA.industryLaws || {}).some(function (id) {
      const d = FBDATA.industryLaws[id];
      return e.type === d.enterpriseType && e.provinceId === d.provinceId && applicable(s, d);
    }) || ledger(s).laws.some(function (r) {
      return e.type === r.terms.enterpriseType && e.provinceId === r.terms.provinceId;
    }) || !!folded && Object.keys(folded.laws).some(function (id) {
      // A folded law keeps its original scope's management entry, so a paused business can still resume.
      const d = FBDATA.industryLaws[id];
      return !!d && e.type === d.enterpriseType && e.provinceId === d.provinceId;
    });
  };
  function council(s, d) {
    const seat = FB.localCouncilOf(s), p = s.player, c = s.chars[p.charId];
    const rid = controller(s, d.provinceId), r = realm(s, rid);
    return !!(seat && applicable(s, d) && seat.provinceId === d.provinceId &&
      seat.holderCharId === p.charId && !p.dead && c && !c.dead &&
      p.provinceId === seat.provinceId && FB.station.isFreeUnlanded(p, s) &&
      (FB.professionHasRole(p.profession, ['trading','craft']) || p.profession === 'administration') &&
      (seat.nextMotionTurn || 0) <= s.turn && r && r.alive && account(s, rid));
  }
  L.quoteMotion = function (s, definitionId, repealId) {
    const d = FBDATA.industryLaws && FBDATA.industryLaws[definitionId];
    if (!d) return null;
    const laws = ledger(s).laws;
    const target = repealId && laws.filter(function (r) { return r.id === repealId && r.definitionId === definitionId; })[0];
    const live = laws.some(function (r) { return r.definitionId === definitionId && r.repealedTurn === null && s.turn < r.endTurn; });
    const affected = (s.player.enterprises || []).filter(function (e) {
      return e.type === d.enterpriseType && e.provinceId === d.provinceId;
    }).length;
    // Settled laws outside the live closure never count toward the law limit.
    const ready = !d.grant && !d.voting && council(s, d) && (repealId ? !!target && target.repealedTurn === null :
      !live && affected <= 512 && L.liveCounts(s).laws < LIMITS.laws);
    return {schema:1, kind:'industry_motion', definitionId:definitionId, repealId:repealId || null,
      ready:!!ready, actorId:s.player.charId, turn:s.turn, terms:copy(d),
      issuer:{kind:'local_council', provinceId:d.provinceId, realmId:controller(s, d.provinceId),
        holderCharId:s.player.charId},
      signature:FB.mods.fingerprint({turn:s.turn, date:s.date, player:s.player.charId,
        seat:s.player.localCouncil || null, controller:controller(s, d.provinceId),
        laws:laws, definition:d, enterprises:s.player.enterprises || [],
        payee:account(s, controller(s, d.provinceId)), chance:FB.localCouncilMotionChance(s)})};
  };
  L.validMotion = function (s, q) {
    const fresh = q && q.kind === 'industry_motion' && L.quoteMotion(s, q.definitionId, q.repealId);
    return !!(fresh && fresh.ready && same(q, fresh));
  };
  // The council owner calls this only after its successful seeded approval.
  function applyApproved(s, q) {
    const rows = writable(s);
    if (q.repealId) {
      const law = rows.laws.filter(function (r) { return r.id === q.repealId; })[0];
      law.repealedTurn = s.turn;
      law.repealer = copy(q.issuer);
      const slots = s.player.guildMonopolies || {};
      ['incoming','outgoing'].forEach(function (slot) {
        if (slots[slot] && slots[slot].lawId === law.id) slots[slot] = null;
      });
      FB.publishEventMoment(s,'law_repealed',{lawId:law.id,definitionId:law.definitionId,
        realmId:law.issuer.realmId,locationId:law.terms.provinceId});
      return law;
    }
    const row = {id:'industry_law_' + FB.uid(), definitionId:q.definitionId,
      terms:copy(q.terms), issuer:copy(q.issuer), payeeRealmId:q.issuer.realmId,
      startTurn:s.turn, endTurn:s.turn + q.terms.durationDays,
      transitionEndTurn:s.turn + q.terms.transitionDays, repealedTurn:null,
      existingEnterpriseUids:(s.player.enterprises || []).filter(function (e) {
        return e.provinceId === q.terms.provinceId && e.type === q.terms.enterpriseType;
      }).map(function (e) { return e.uid; })};
    rows.laws.push(row);
    FB.publishEventMoment(s,'law_enacted',{lawId:row.id,definitionId:row.definitionId,
      realmId:row.issuer.realmId,locationId:row.terms.provinceId});
    return row;
  }
  L.propose = function (s, motionId, q) {
    const definitionId = L.forMotion(motionId);
    if (q && q.kind === 'industry_assembly') return q.definitionId === definitionId && q.consumer === 'town' ? L.commitAssembly(s, q) : false;
    if (FBDATA.industryLaws[definitionId] && FBDATA.industryLaws[definitionId].voting) return false;
    if (!q || q.definitionId !== definitionId || !L.validMotion(s, q)) return false;
    const result = FB.resolveLocalCouncilVote(s, function () { applyApproved(s, q); });
    if (!result) return false;
    if (!result.passed) FB.news(s, FB.msg('news.industry_law.rejected',
      '⚖ The local council rejects the operating-law proposal for {motion}.', {motion:FB.dataParam('localCouncilMotion', motionId)}));
    else if (q.repealId) FB.news(s, FB.msg('news.industry_law.repealed',
      '⚖ The local council repeals {motion}. Existing property and paid permissions are retained.', {motion:FB.dataParam('localCouncilMotion', motionId)}));
    else FB.news(s, FB.msg('news.industry_law.enacted',
      '⚖ The local council adopts {motion}. Existing businesses retain ownership and a lawful transition.', {motion:FB.dataParam('localCouncilMotion', motionId)}));
    return {passed:result.passed, chance:result.chance, motionId:motionId,
      repealId:q.repealId, definitionId:definitionId};
  };
  // A ruler's paid charter is another issuer of the canonical law, not a
  // parallel permission store. Previews never create guilds, rulers or funds.
  function guildMember(s, id, d) {
    const c = s.chars[id], career = c && c.career;
    return !!(living(s,id) && !FB.justiceCustodyOf(s,id) && career && d.grant &&
      career.profession === d.grant.profession &&
      ['member','master','officer','guildmaster'].indexOf(career.guildRank) >= 0 &&
      FB.characterResidence(s,c) === d.provinceId);
  }
  function guildPresent(s, d) {
    return Object.keys(s.chars).some(function (id) { return guildMember(s,id,d); });
  }
  L.guildRepresentatives = function (s, d) {
    return Object.keys(s.chars).sort().filter(function (id) { return guildMember(s,id,d); });
  };
  L.grantList = function (s) {
    return Object.keys(FBDATA.industryLaws || {}).filter(function (id) {
      const d = FBDATA.industryLaws[id];
      return d.grant && applicable(s,d) && d.provinceId === s.player.provinceId;
    });
  };
  function grantFunds(s, id) {
    return id === s.player.charId ? s.player.gold : s.chars[id] && s.chars[id].wealth;
  }
  function grantRuler(s, rid) {
    return rid === 'player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s,rid);
  }
  function grantAuthority(s, d, rid) {
    const c = grantRuler(s,rid), r = realm(s,rid);
    return !!(r && r.alive && c && living(s,c.id) && !FB.justiceCustodyOf(s,c.id) &&
      controller(s,d.provinceId) === rid && account(s,rid) &&
      FB.political.consent(s,{kind:'realm',id:rid},'industry_law',{provinceId:d.provinceId}).allowed);
  }
  L.quoteGrant = function (s, definitionId, slot, sponsorId, exemptUids) {
    const d = FBDATA.industryLaws[definitionId];
    if (!d || !d.grant || ['incoming','outgoing'].indexOf(slot) < 0) return null;
    const rid = controller(s,d.provinceId), ruler = grantRuler(s,rid), actor = s.chars[s.player.charId];
    const members = L.guildRepresentatives(s,d), sponsor = s.chars[sponsorId];
    const exemptions = Array.isArray(exemptUids) ? exemptUids.slice() : [];
    const businesses = (s.player.enterprises || []).filter(function (e) { return e.type === d.enterpriseType && e.provinceId === d.provinceId; });
    const slots = s.player.guildMonopolies || {}, publicAccount = account(s,rid), funds = grantFunds(s,sponsorId);
    const request = slot === 'incoming', career = actor && actor.career;
    const actorReady = living(s,s.player.charId) && !s.player.dead && !FB.justiceCustodyOf(s,s.player.charId) &&
      FB.hasCapability(s,'chartered_guilds');
    const authority = grantAuthority(s,d,rid) && (request ? sponsorId === s.player.charId && career &&
      career.profession === d.grant.profession && career.guildRank === 'guildmaster' && (career.guildStanding || 0) >= 60 &&
      (FB.station.isLanded(s.player,s) ? s.player.liege === rid : s.player.provinceId === d.provinceId) &&
      FB.standingOf(s,{kind:'realm',id:rid}) >= 40 &&
      (!s.player.cooldowns || s.player.cooldowns.petition_monopoly === undefined ||
        s.turn - s.player.cooldowns.petition_monopoly >= 360) :
      rid === 'player' && FB.station.isLanded(s.player,s));
    const validExemptions = (exemptUids === undefined || Array.isArray(exemptUids)) && exemptions.length <= 512 && exemptions.every(function (uid,i) {
      return typeof uid === 'string' && exemptions.indexOf(uid) === i && businesses.some(function (e) { return e.uid === uid; });
    });
    const ready = !!(applicable(s,d) && actorReady && authority && !slots[slot] &&
      sponsor && sponsor.career && sponsor.career.guildRank === 'guildmaster' && members.indexOf(sponsorId) >= 0 &&
      (sponsorId !== s.player.charId || rid !== 'player' || FB.treasurySeparated(s,'player')) &&
      Number.isFinite(funds) && funds >= d.grant.payment && publicAccount &&
      Number.isFinite(publicAccount.gold + d.grant.payment) && publicAccount.gold + d.grant.payment <= Number.MAX_SAFE_INTEGER &&
      validExemptions && businesses.length <= 512 && availableLaw(s,definitionId));
    let reason = '';
    if (!ready) {
      if (!applicable(s,d)) reason = FB.T('These charter terms are unavailable in this campaign or date.');
      else if (!actorReady) reason = FB.T('A free living adult and completed Guild Charters are required for a new grant.');
      else if (!authority) reason = FB.T('The actual county ruler must have competent authority. A petition also needs the direct grantor relationship, 60 guild standing, 40 Standing with that realm and an unused annual petition.');
      else if (slots[slot]) reason = FB.T('This charter slot is occupied. Review its existing terms before granting another.');
      else if (!sponsor || members.indexOf(sponsorId) < 0) reason = FB.T('Choose an existing free local guildmaster as the guild representative.');
      else if (sponsorId === s.player.charId && rid === 'player' && !FB.treasurySeparated(s,'player'))
        reason = FB.T('The guild representative cannot pay into the same unified purse. Choose a representative with separate personal funds.');
      else if (!Number.isFinite(funds) || funds < d.grant.payment)
        reason = FB.T('The guild representative needs {money:required}; personal funds available: {money:available}.',{required:d.grant.payment,available:Number.isFinite(funds) ? funds : 0});
      else if (!validExemptions) reason = FB.T('Named exemptions must identify distinct existing businesses in this trade and county.');
      else reason = FB.T('The original account, an available law slot and a local guildmaster are required; an earlier unexpired grant cannot be duplicated.');
    }
    return {kind:'industry_grant', definitionId:definitionId, slot:slot, sponsorId:sponsorId,
      exemptEnterpriseUids:exemptions, actorId:s.player.charId, turn:s.turn, ready:ready,
      terms:copy(d), amount:d.grant.payment,
      issuer:{kind:'ruler_grant',provinceId:d.provinceId,realmId:rid,holderCharId:ruler && ruler.id || null},
      reason:reason,
      signature:FB.mods.fingerprint({player:s.player, ledger:ledger(s), date:s.date, definition:d,
        members:members, sponsor:sponsor || null, funds:funds === undefined ? null : funds, ruler:ruler || null,
        generation:rid ? FB.realmRulerGeneration(s,rid) : null, publicAccount:publicAccount,
        authority:!!authority, capability:!!actorReady})};
  };
  L.commitGrant = function (s, q) {
    const fresh = q && q.kind === 'industry_grant' && L.quoteGrant(s,q.definitionId,q.slot,q.sponsorId,q.exemptEnterpriseUids);
    if (!fresh || !fresh.ready || !same(q,fresh)) return false;
    // Every transfer uses existing private funds and the recorded public payee.
    if (q.sponsorId === s.player.charId) {
      if (!FB.treasuryHouseholdPurchase(s,[{realmId:q.issuer.realmId,amount:q.amount}],0,true)) return false;
    } else {
      if (!FB.treasuryCredit(s,q.issuer.realmId,q.amount,true)) return false;
      s.chars[q.sponsorId].wealth -= q.amount;
    }
    const law = applyApproved(s,q), contractId = 'guild_monopoly:law:' + law.id;
    law.grant = {contractId:contractId,slot:q.slot,sponsorId:q.sponsorId,amount:q.amount,
      exemptEnterpriseUids:q.exemptEnterpriseUids.slice()};
    const ruler = s.chars[q.issuer.holderCharId];
    const record = {contractId:contractId,lawId:law.id,profession:q.terms.grant.profession,
      grantorKind:q.slot === 'outgoing' ? 'player' : 'realm',grantorId:q.issuer.realmId,
      grantorName:'',grantorRulerName:ruler.name,recipientKind:q.slot === 'outgoing' ? 'local_guild' : 'household',
      scope:q.slot === 'outgoing' ? 'landed' : 'province',scopeId:q.terms.provinceId,
      tier:FB.realmRank.tier(s.realms[q.issuer.realmId],s,3),years:Math.max(1,Math.ceil(q.terms.durationDays / 360)),
      startTurn:law.startTurn,endTurn:law.endTurn,durationDays:q.terms.durationDays,
      enterpriseBonus:0,taxBonus:0,rulerFee:q.amount,popularOpinion:0};
    if (!s.player.guildMonopolies) s.player.guildMonopolies = {incoming:null,outgoing:null};
    s.player.guildMonopolies[q.slot] = record;
    FB.ensureGuildMonopolies(s);
    if (q.slot === 'incoming') {
      if (!s.player.cooldowns) s.player.cooldowns = {};
      s.player.cooldowns.petition_monopoly = s.turn;
    }
    FB.news(s,FB.msg('news.industry_law.guild_grant',
      'The ruler grants {motion}. The guild representative pays {money:amount} to the original public treasury; operating terms now apply in the named county.',
      {motion:FB.dataParam('localCouncilMotion',q.terms.motionId),amount:q.amount}));
    return law;
  };
  L.quoteRevokeGrant = function (s, lawId) {
    const law = lawById(s,lawId);
    if (!law || !law.grant) return null;
    const d = law.terms, rid = law.issuer.realmId, ruler = grantRuler(s,rid);
    return {kind:'industry_grant_revoke',lawId:lawId,actorId:s.player.charId,
      ready:rid === 'player' && living(s,s.player.charId) && !s.player.dead && grantAuthority(s,d,rid) && lawLive(s,law),
      issuer:{kind:'ruler_grant',provinceId:d.provinceId,realmId:rid,holderCharId:ruler && ruler.id || null},
      signature:FB.mods.fingerprint({player:s.player,ledger:ledger(s),date:s.date,ruler:ruler || null,
        generation:FB.realmRulerGeneration(s,rid),authority:grantAuthority(s,d,rid)})};
  };
  L.commitRevokeGrant = function (s, q) {
    const fresh = q && q.kind === 'industry_grant_revoke' && L.quoteRevokeGrant(s,q.lawId);
    if (!fresh || !fresh.ready || !same(q,fresh)) return false;
    const law = applyApproved(s,{repealId:q.lawId,issuer:q.issuer});
    FB.news(s,FB.msg('news.industry_law.guild_revoked',
      'The ruler revokes {motion}. Future restrictions end; original payments and imposed personal liabilities are retained without refund.',
      {motion:FB.dataParam('localCouncilMotion',law.terms.motionId)}));
    return law;
  };
  // Trusted exposure adapter; the plot owner has already resolved its case.
  L.endExposedGrant = function (s, lawId) {
    const law = lawById(s,lawId);
    return law && law.grant && law.repealedTurn === null ? applyApproved(s,{repealId:law.id,issuer:law.issuer}) : false;
  };
  // Living abdication rekeys the same institution out of the player alias.
  // Preserve original people, terms, receipts and contract identities.
  L.rekeyGrantor = function (s, fromId, toId) {
    if (!s.industryLaws) return;
    const rows = ledger(s), ids = [], sources = [];
    rows.laws.forEach(function (law) {
      if (!law.grant || law.issuer.realmId !== fromId) return;
      ids.push(law.id); law.issuer.realmId = toId; law.payeeRealmId = toId;
      if (law.repealer && law.repealer.realmId === fromId) law.repealer.realmId = toId;
    });
    rows.permits.forEach(function (p) { if (ids.indexOf(p.lawId) >= 0) p.payeeRealmId = toId; });
    (rows.violations || []).forEach(function (v) { if (ids.indexOf(v.lawId) >= 0) sources.push('industry:' + v.id); });
    (s.justice && s.justice.offenses || []).forEach(function (o) {
      if (o.kind === 'industry_violation' && sources.indexOf(o.sourceId) >= 0) o.authority = toId;
    });
    const slots = s.player.guildMonopolies || {};
    ['incoming','outgoing'].forEach(function (slot) {
      if (slots[slot] && ids.indexOf(slots[slot].lawId) >= 0) slots[slot].grantorId = toId;
    });
  };
  // Assembly adapters retain commitments, never a second store of enacted laws.
  function votes(s) { return ledger(s).votes || []; }
  function living(s, id) {
    const c = s.chars[id];
    return !!(c && !c.dead && !c.captive && !c.exiled && FB.ageOf(c, s.date.year) >= 16);
  }
  function home(s, id) { return id === s.player.charId ? s.player.provinceId : s.chars[id].homeProvinceId; }
  function exemptionMatches(s, d, actorId) {
    const c = actorId && s.chars[actorId], career = c && c.career;
    return d.exemptions.map(function (x, i) {
      if (x.kind === 'guild' && career && career.profession === x.id &&
          ['member','master','officer','guildmaster'].indexOf(career.guildRank) >= 0) return i;
      if (x.kind === 'office' && actorId === s.player.charId) {
        const seat = FB.localCouncilOf(s);
        if (seat && seat.holderCharId === actorId && seat.provinceId === d.provinceId &&
            s.player.provinceId === seat.provinceId && c && !c.dead && !s.player.dead &&
            FB.station.isFreeUnlanded(s.player, s) &&
            (FB.professionHasRole(s.player.profession, ['trading','craft']) || s.player.profession === 'administration') &&
            s.player.flags && s.player.flags[x.id]) return i;
      }
      return -1;
    }).filter(function (i) { return i >= 0; });
  }
  function privilege(d, pid, matches) {
    const out = {fee:d.fee, permission:d.mode !== 'prohibition', exempt:false};
    d.exemptions.forEach(function (x, i) {
      if (x.kind === 'home_province' ? x.id === pid : (matches || []).indexOf(i) >= 0) {
        out.fee = Math.min(out.fee, x.fee); out.permission = out.permission || x.permission; out.exempt = true;
      }
    });
    return out;
  }
  function operatingInterest(s, d, pid, actorId) {
    const x = privilege(d, pid, exemptionMatches(s, d, actorId));
    // Prospective access to the declared trade, not invented NPC property.
    return !x.permission ? -3 : x.fee > 0 ? -1 : d.fee > 0 || d.mode === 'prohibition' ? 1 : 0;
  }
  function rowInterest(s, d, row, repealId) {
    let score = 0;
    if (row.kind === 'guild') score = operatingInterest(s, d, row.homeProvinceId, row.actorId);
    if (row.kind === 'notable') score = d.mode === 'license' && d.fee > 0 ? 1 : d.mode === 'prohibition' ? -1 : 0;
    if (row.kind === 'noble') {
      if (row.realmId === controller(s, d.provinceId)) score += d.fee > 0 ? 2 : d.mode === 'prohibition' ? -2 : 0;
      if (row.actorId === s.player.charId && (s.player.enterprises || []).some(function (e) {
        return e.type === d.enterpriseType && e.provinceId === d.provinceId;
      })) score += operatingInterest(s, d, s.player.provinceId, s.player.charId) * 3;
    }
    return repealId ? -score : score;
  }
  L.assemblyMembers = function (s, definitionId, consumer, repealId) {
    const d = FBDATA.industryLaws[definitionId], out = [];
    if (['town','estates'].indexOf(consumer) < 0 || !d || !d.voting || !d.voting[consumer]) return out;
    if (consumer === 'town') {
      const used = {};
      d.voting.town.members.forEach(function (m) {
        const candidates = Object.keys(s.chars).filter(function (id) {
          if (used[id] || !living(s, id) || home(s, id) !== d.provinceId) return false;
          const c = s.chars[id], career = c.career;
          if (m.kind === 'guild') return !!(career && career.profession === FBDATA.enterprises[d.enterpriseType].profession &&
            ['member','master','officer','guildmaster'].indexOf(career.guildRank) >= 0);
          if (id === s.player.charId) return s.player.profession === 'administration' && !!FB.localCouncilOf(s);
          return Object.keys(FB.localInstitutionDefinitions(s)).some(function (iid) {
            const def = FB.localInstitutionDefinitions(s)[iid], r = s.localInstitutions && s.localInstitutions[iid];
            return def.provinceId === d.provinceId && !def.officeId && def.kind !== 'congregation' &&
              FB.localInstitutionEnabled(s, def) && r && r.representativeId === id;
          });
        }).sort(function (a, b) {
          return a === s.player.charId ? -1 : b === s.player.charId ? 1 : a < b ? -1 : 1;
        });
        // A saved town seat can speak for its own commercial bench even when
        // its guild rank is absent; that office supplies membership, not wealth.
        if (m.kind === 'guild' && living(s, s.player.charId) && home(s, s.player.charId) === d.provinceId &&
            FB.localCouncilOf(s) && s.player.profession === FBDATA.enterprises[d.enterpriseType].profession) {
          candidates.unshift(s.player.charId);
        }
        const actorId = candidates[0] || null;
        if (actorId) used[actorId] = true;
        out.push({id:m.id, kind:m.kind, weight:m.weight, actorId:actorId,
          principal:actorId ? 'character:' + actorId : 'county:' + d.provinceId + ':' + m.kind,
          represented:!actorId, homeProvinceId:d.provinceId, realmId:null});
      });
    } else {
      const court = FB.parliamentActive(s) && FB.politicalCourt(s);
      if (!court || court.polityId !== controller(s, d.provinceId) || court.houses.length > 128) return out;
      court.houses.forEach(function (h) {
        const r = s.realms[h.id], actorId = h.rulerCharacterId || null;
        if (actorId ? !living(s, actorId) : !(r && r.alive && r.ruler && !r.ruler.dead &&
            !r.ruler.captive && !r.ruler.exiled && h.rulerAge >= 16)) return;
        out.push({id:h.id, kind:'noble', weight:Math.min(10, h.influence), actorId:actorId,
          principal:(actorId ? 'character:' + actorId : 'realm:' + h.id) + ':' + FB.realmRulerGeneration(s, h.id), represented:false,
          homeProvinceId:h.isPlayer ? s.player.provinceId : r.capital, realmId:h.realmId});
      });
    }
    return out.map(function (m) {
      m.interest = rowInterest(s, d, m, repealId);
      m.posture = m.interest > 0 ? 'support' : m.interest < 0 ? 'oppose' : 'abstain';
      return m;
    });
  };
  function assemblyAuthority(s, d, consumer, proposerId, issuer, petitionUid, repealId) {
    const rid = controller(s, d.provinceId), r = realm(s, rid), seat = FB.localCouncilOf(s);
    if (!applicable(s, d) || !living(s, proposerId) || s.player.dead || proposerId !== s.player.charId ||
        !r || !r.alive || !account(s, rid) || issuer && issuer.realmId !== rid ||
        !FB.political.consent(s, {kind:'realm', id:rid}, 'industry_law', {provinceId:d.provinceId}).allowed) return false;
    if (consumer === 'town' && petitionUid) {
      const e = currentEnterprise(s, petitionUid), law = lawById(s, repealId);
      return !!(e && law && law.definitionId === L.forMotion(d.motionId) && law.issuer.realmId === rid &&
        e.type === d.enterpriseType && e.provinceId === d.provinceId &&
        FB.political.civicConsent(s, d.provinceId).allowed);
    }
    if (consumer === 'town') return !!(seat && seat.holderCharId === proposerId && seat.provinceId === d.provinceId &&
      s.player.provinceId === d.provinceId && FB.station.isFreeUnlanded(s.player, s) &&
      (FB.professionHasRole(s.player.profession, ['trading','craft']) || s.player.profession === 'administration') &&
      FB.political.civicConsent(s, d.provinceId).allowed);
    return !!(FB.parliamentActive(s) && s.player.liege === rid &&
      L.assemblyMembers(s, L.forMotion(d.motionId), consumer).some(function (m) { return m.actorId === proposerId; }));
  }
  function availableLaw(s, definitionId, repealId) {
    const rows = ledger(s).laws;
    const d = FBDATA.industryLaws[definitionId];
    if ((s.player.enterprises || []).filter(function (e) { return e.type === d.enterpriseType && e.provinceId === d.provinceId; }).length > 512) return false;
    return repealId ? rows.some(function (r) { return r.id === repealId && r.definitionId === definitionId && r.repealedTurn === null; }) :
      !rows.some(function (r) { return r.definitionId === definitionId && r.repealedTurn === null && s.turn < r.endTurn; }) &&
      L.liveCounts(s).laws < LIMITS.laws;
  }
  L.assemblyList = function (s, consumer) {
    if (['town','estates'].indexOf(consumer) < 0) return [];
    return Object.keys(FBDATA.industryLaws).filter(function (id) {
      const d = FBDATA.industryLaws[id];
      return d.voting && applicable(s, d) && (consumer === 'town' ? !!FB.localCouncilOf(s) &&
        FB.localCouncilOf(s).provinceId === d.provinceId : FB.parliamentActive(s) && s.player.liege === controller(s, d.provinceId));
    });
  };
  L.quoteAssembly = function (s, definitionId, consumer, action, voteId, memberId, posture, repealId, petitionUid) {
    const d = FBDATA.industryLaws[definitionId];
    if (['town','estates'].indexOf(consumer) < 0 || !d || !d.voting || !d.voting[consumer]) return null;
    const v = votes(s).filter(function (r) { return r.id === voteId; })[0] || null;
    if (voteId && (!v || v.definitionId !== definitionId || v.consumer !== consumer)) return null;
    repealId = v ? v.repealId : repealId || null;
    petitionUid = v ? v.petitionEnterpriseUid || null : petitionUid || null;
    const rules = d.voting[consumer], members = L.assemblyMembers(s, definitionId, consumer, repealId);
    if (v) members.forEach(function (m) {
      const b = v.ballots.filter(function (b) { return b.memberId === m.id && b.principal === m.principal; })[0];
      if (b) m.posture = b.posture;
    });
    const authorized = assemblyAuthority(s, d, consumer, v ? v.proposerId : s.player.charId, v && v.issuer, petitionUid, repealId);
    const member = members.filter(function (m) { return m.id === memberId && m.actorId === s.player.charId; })[0];
    const parliament = consumer === 'estates' && FB.parliamentSummary(s);
    const sessionReady = petitionUid ? !votes(s).some(function (r) { return r.petitionEnterpriseUid && r.proposerId === s.player.charId && r.startedTurn + 360 > s.turn; }) :
      consumer === 'town' ? FB.localCouncilOf(s) && (FB.localCouncilOf(s).nextMotionTurn || 0) <= s.turn :
      !!parliament && FB.parliamentTerms(s).motionYears.industry !== s.date.year && !parliament.pendingMotion;
    const open = !!v && v.status === 'pending', expired = open && s.turn >= v.endTurn;
    const valid = authorized && members.length > 0 && members.length <= 128 && availableLaw(s, definitionId, repealId);
    let ready = false;
    // Only pending hearings and the approvals of retained laws count toward the hearing limit.
    if (action === 'begin') ready = valid && sessionReady && !votes(s).some(function (r) { return r.status === 'pending' &&
      (r.definitionId === definitionId || r.consumer === consumer && r.issuer.realmId === controller(s, d.provinceId)); }) &&
      L.liveCounts(s).votes < LIMITS.votes;
    if (action === 'ballot') ready = open && valid && !expired && !!member && ['support','oppose','abstain'].indexOf(posture) >= 0;
    if (action === 'withdraw') ready = open && v.proposerId === s.player.charId && living(s, s.player.charId);
    if (action === 'resolve') ready = open && living(s, s.player.charId);
    // All postures are explicit: the shared ballot is a pure tally here.
    const ballot = FB.politicalBallot(members);
    const total = ballot.totalWeight;
    const cast = members.reduce(function (n, m) { return n + (m.posture !== 'abstain' ? m.weight : 0); }, 0);
    const support = ballot.supportWeight;
    const crown = members.filter(function (m) { return m.realmId === controller(s, d.provinceId); })[0];
    const tally = {totalWeight:total, castWeight:cast, supportWeight:support, quorum:rules.quorum, threshold:rules.threshold,
      consent:consumer === 'town' || !!crown && crown.posture === 'support'};
    const reason = !authorized ? FB.T('A living eligible proposer, the original county controller and current government consent are required.') :
      !availableLaw(s, definitionId, repealId) ? FB.T('This law is already in force, its repeal target is unavailable, or the law record limit has been reached.') :
      action === 'begin' && !sessionReady ? FB.T('The annual hearing is spent or another Estates campaign is pending.') :
      action === 'ballot' && !member ? FB.T('You may cast only the ballot of your current eligible seat.') :
      expired ? FB.T('This hearing has expired and can only be closed without enactment.') :
      !ready ? FB.T('Another hearing is pending, this action is settled, or the hearing record limit has been reached.') : '';
    return {kind:'industry_assembly', definitionId:definitionId, consumer:consumer, action:action,
      voteId:voteId || null, memberId:memberId || null, posture:posture || null, repealId:repealId,
      petitionEnterpriseUid:petitionUid,
      actorId:s.player.charId, turn:s.turn, terms:copy(d), members:members, tally:tally,
      issuer:{kind:consumer === 'town' ? 'local_council' : 'estates', provinceId:d.provinceId,
        realmId:controller(s, d.provinceId), holderCharId:s.player.charId},
      ready:!!ready, valid:!!valid, expired:!!expired, reason:reason,
      signature:FB.mods.fingerprint({vote:v, votes:votes(s), laws:ledger(s).laws, player:s.player,
        consent:FB.political.consent(s, {kind:'realm', id:controller(s, d.provinceId)}, 'industry_law', {provinceId:d.provinceId}),
        civic:FB.political.civicConsent(s, d.provinceId), date:s.date, account:account(s, controller(s, d.provinceId)),
        generation:FB.realmRulerGeneration(s, controller(s, d.provinceId)), sessionReady:!!sessionReady})};
  };
  L.commitAssembly = function (s, q) {
    if (!q || q.kind !== 'industry_assembly') return false;
    const fresh = L.quoteAssembly(s, q.definitionId, q.consumer, q.action, q.voteId, q.memberId, q.posture, q.repealId, q.petitionEnterpriseUid);
    if (!fresh || !fresh.ready || !same(q, fresh)) return false;
    const rows = writable(s);
    if (!rows.votes) rows.votes = [];
    if (q.action === 'begin') {
      const r = {id:'industry_vote_' + FB.uid(), definitionId:q.definitionId, consumer:q.consumer,
        proposerId:q.actorId, issuer:copy(q.issuer), repealId:q.repealId,
        startedTurn:s.turn, endTurn:s.turn + q.terms.voting[q.consumer].days,
        ballots:[], status:'pending', endedTurn:null, lawId:null, result:null};
      rows.votes.push(r);
      if (q.petitionEnterpriseUid) r.petitionEnterpriseUid = q.petitionEnterpriseUid;
      else if (q.consumer === 'town') s.player.localCouncil.nextMotionTurn = s.turn + 360;
      else FB.parliamentEnsure(s).motionYears.industry = s.date.year;
      return r;
    }
    const v = rows.votes.filter(function (r) { return r.id === q.voteId; })[0];
    if (q.action === 'ballot') {
      const m = q.members.filter(function (r) { return r.id === q.memberId; })[0];
      v.ballots = v.ballots.filter(function (b) { return b.memberId !== m.id; });
      v.ballots.push({memberId:m.id, principal:m.principal, posture:q.posture});
      return v;
    }
    v.endedTurn = s.turn;
    if (q.action === 'withdraw') v.status = 'withdrawn';
    else if (!q.valid || q.expired) v.status = 'invalidated';
    else {
      const t = q.tally;
      // The fresh review binds the shared tally to these exact principals.
      const passed = t.totalWeight > 0 && t.castWeight >= t.totalWeight * t.quorum &&
        t.supportWeight > t.castWeight * t.threshold && t.consent;
      v.status = passed ? 'passed' : 'rejected';
      v.result = {members:copy(q.members), tally:copy(t)};
      if (passed) v.lawId = applyApproved(s, q).id;
    }
    FB.news(s, FB.msg('news.industry_law.assembly_result',
      'The operating-law hearing for {motion} is settled. Review the assembly record for its decision.',
      {motion:FB.dataParam('localCouncilMotion', q.terms.motionId)}));
    return v;
  };
  function exemption(s, d) {
    return privilege(d, s.player.provinceId, exemptionMatches(s, d, s.player.charId));
  }
  L.operation = function (s, e) {
    const rows = ledger(s), charges = [], matches = [];
    let permitted = true, covered = true;
    rows.laws.forEach(function (law) {
      const d = law.terms;
      if (L.lifecycle(s, law) !== 'active' || d.provinceId !== e.provinceId || d.enterpriseType !== e.type) return;
      const x = exemption(s, d);
      if (law.grant && law.grant.exemptEnterpriseUids.indexOf(e.uid) >= 0) {
        x.fee = 0; x.permission = true; x.exempt = true;
      }
      const relief = (rows.petitions || []).some(function (p) {
        return p.kind === 'exemption' && p.lawId === law.id && p.enterpriseUid === e.uid &&
          p.actorId === s.player.charId && p.granted && p.endTurn > s.turn;
      });
      if (relief) { x.fee = 0; x.permission = true; x.exempt = true; }
      const grace = law.existingEnterpriseUids.indexOf(e.uid) >= 0 && s.turn < law.transitionEndTurn;
      const permit = rows.permits.filter(function (p) {
        return p.lawId === law.id && p.enterpriseUid === e.uid && p.endTurn > s.turn;
      })[0];
      const lawful = grace || x.permission && (x.fee === 0 || !!permit);
      if (!x.permission && !grace) permitted = false;
      if (!lawful) covered = false;
      if (x.permission && x.fee > 0 && !permit) charges.push({lawId:law.id,
        amount:x.fee, payeeRealmId:law.payeeRealmId, endTurn:Math.min(law.endTurn, s.turn + d.permitDays)});
      matches.push({lawId:law.id, definitionId:law.definitionId, mode:d.mode,
        fee:x.fee, exempt:x.exempt, grace:grace, covered:lawful,
        endTurn:law.endTurn, transitionEndTurn:law.transitionEndTurn,
        permitEndTurn:permit ? permit.endTurn : null, payeeRealmId:law.payeeRealmId});
    });
    const choice = rows.choices.filter(function (c) { return c.enterpriseUid === e.uid; })[0];
    const courtClosed = activeClosure(s, e.uid);
    let room = null;
    const deliberate = !courtClosed && !!choice && choice.status === 'violate' && choice.actorId === s.player.charId &&
      matches.filter(function (m) { return !m.covered; }).every(function (m) {
        const law = lawById(s, m.lawId);
        if (!law.terms.offense) return false;
        if ((rows.violations || []).some(function (v) {
          return v.lawId === law.id && v.enterpriseUid === e.uid && v.actorId === choice.actorId;
        })) return true;
        // Only live violations count; settled history never stops a fresh record.
        if (room === null) room = L.liveCounts(s).violations < LIMITS.violations;
        return room;
      });
    const paused = courtClosed || !!choice && choice.status !== 'open' && !deliberate;
    return {permitted:permitted, covered:covered, operational:(permitted && covered || deliberate) && !paused,
      deliberate:deliberate,
      courtClosed:courtClosed,
      paused:paused, choice:choice ? choice.status : 'open', charges:charges, laws:matches,
      amount:charges.reduce(function (n, c) { return n + c.amount; }, 0)};
  };
  L.reason = function (status) {
    if (status.courtClosed) return FB.T('A court restriction prevents resumption. Ownership is retained. The disclosed suspension deadline, repeal, expiry or loss of jurisdiction removes that restriction.');
    if (status.deliberate && !status.covered) return FB.T('Deliberate unauthorized operation. Actual productive trading records a complaint; only a court hearing can impose the disclosed fine or closure.');
    if (!status.permitted) return FB.T('Operation is prohibited. Ownership is retained; pause or close this business.');
    if (status.paused) return FB.T('This business is voluntarily paused or closed. Ownership and paid obligations are retained.');
    if (!status.covered) return FB.T('An operating permission is due: {money:amount}. The business earns nothing until it is paid.', {amount:status.amount});
    if (status.laws.some(function (r) { return r.grace; })) return FB.T('Existing business transition: operation remains lawful until the disclosed deadline. Pay for permission, pause or close.');
    return FB.T('Operation is lawful under the current terms.');
  };
  L.quoteOperation = function (s, e, action, baseCost) {
    const status = L.operation(s, e), amount = action === 'pay' || action === 'acquire' ? status.amount : 0;
    const accounts = status.charges.map(function (c) { return account(s, c.payeeRealmId); });
    const enough = Number.isFinite(s.player.gold) && s.player.gold >= amount + (baseCost || 0);
    const canPay = status.permitted && accounts.every(function (a) { return !!a && Number.isFinite(a.gold + amount) && a.gold + amount <= Number.MAX_SAFE_INTEGER; });
    // Expired permits and settled violations outside the live closure do not consume capacity.
    const live = L.liveCounts(s);
    const capacity = live.permits + status.charges.length <= LIMITS.permits;
    const canChoose = ledger(s).choices.length < LIMITS.choices || ledger(s).choices.some(function (c) { return c.enterpriseUid === e.uid; });
    const actor = s.chars[s.player.charId];
    const authorized = actor && !actor.dead && !s.player.dead;
    const forced = activeClosure(s, e.uid);
    const canViolate = !forced && !status.covered && status.laws.every(function (m) {
      return m.covered || !!lawById(s, m.lawId).terms.offense;
    }) && live.violations < LIMITS.violations && !FB.justiceCustodyOf(s, s.player.charId);
    const ready = authorized && (['pay','acquire'].indexOf(action) >= 0
      ? canPay && enough && capacity && (action === 'acquire' || status.charges.length > 0)
      : canChoose && L.relevant(s, e) && (['pause','close'].indexOf(action) >= 0 || action === 'violate' && canViolate ||
        action === 'resume' && !forced && status.covered && status.permitted));
    let reason = '';
    if (!authorized) reason = FB.T('A living household head must authorize this transaction.');
    else if (!status.permitted) reason = L.reason(status);
    else if (!canPay) reason = FB.T('The original law payee has no available public account.');
    else if (!enough) reason = FB.T('You need {money:amount} more for this payment.', {amount:amount + (baseCost || 0) - s.player.gold});
    else if (!capacity || !canChoose) reason = FB.T('The operating-law record limit has been reached.');
    else if (forced && !ready) reason = L.reason(status);
    else if (!ready) reason = L.reason(status);
    return {schema:1, kind:'industry_operation', action:action, actorId:s.player.charId,
      enterprise:copy(e), turn:s.turn, amount:amount, baseCost:baseCost || 0, status:status,
      ready:!!ready, reason:reason, signature:FB.mods.fingerprint({ledger:ledger(s), controller:controller(s, e.provinceId), custody:FB.justiceCustodyOf(s, s.player.charId),
        gold:s.player.gold, actor:s.player.charId, home:s.player.provinceId, accounts:accounts,
        enterprises:s.player.enterprises || [], turn:s.turn})};
  };
  function currentEnterprise(s, uid) {
    return (s.player.enterprises || []).filter(function (e) { return e.uid === uid; })[0];
  }
  L.commitOperation = function (s, q) {
    if (!q || q.kind !== 'industry_operation' || q.action === 'acquire') return false;
    const e = currentEnterprise(s, q.enterprise.uid);
    if (!e) return false;
    const fresh = L.quoteOperation(s, e, q.action, 0);
    if (!fresh.ready || !same(q, fresh)) return false;
    if (q.action === 'pay') {
      if (!FB.treasuryHouseholdPurchase(s, fresh.status.charges.map(function (c) {
        return {realmId:c.payeeRealmId, amount:c.amount};
      }), 0, true)) return false;
      L.chargeAcquisition(s, e, fresh);
    }
    else {
      const rows = writable(s), old = rows.choices.filter(function (r) { return r.enterpriseUid === e.uid; })[0];
      if (old) { old.status = q.action === 'resume' ? 'open' : q.action; old.turn = s.turn; }
      else rows.choices.push({enterpriseUid:e.uid, status:q.action === 'resume' ? 'open' : q.action, turn:s.turn});
      const choice = rows.choices.filter(function (r) { return r.enterpriseUid === e.uid; })[0];
      if (q.action === 'violate') choice.actorId = s.player.charId;
      else delete choice.actorId;
    }
    return true;
  };
  // Acquisition preflights the full price and all payees before allocating a UID.
  L.chargeAcquisition = function (s, e, q) {
    if (!q.status.charges.length) return;
    const rows = writable(s);
    q.status.charges.forEach(function (c) {
      rows.permits.push({id:'industry_permit_' + FB.uid(), lawId:c.lawId,
        enterpriseUid:e.uid, payer:'player', payeeRealmId:c.payeeRealmId,
        amount:c.amount, paidTurn:s.turn, endTurn:c.endTurn});
    });
  };
  function lawById(s, id) { return ledger(s).laws.filter(function (r) { return r.id === id; })[0]; }
  function violationById(s, id) { return (ledger(s).violations || []).filter(function (r) { return r.id === id; })[0]; }
  function activeClosure(s, uid) {
    return (ledger(s).violations || []).some(function (v) {
      return v.enterpriseUid === uid && v.judgment && v.judgment.closure &&
        (!own(v.judgment, 'suspendedUntil') || s.turn < v.judgment.suspendedUntil) &&
        L.lifecycle(s, lawById(s, v.lawId)) === 'active';
    });
  }
  function court(s, law) {
    return (!law.grant || guildPresent(s,law.terms)) && controller(s, law.terms.provinceId) === law.issuer.realmId ?
      FB.justiceIndustryJurisdiction(s, law.issuer.realmId, law.terms.provinceId) : null;
  }
  L.quotePetition = function (s, uid, lawId, kind) {
    const e = currentEnterprise(s, uid), law = lawById(s, lawId);
    if (!e || !law || ['exemption','repeal'].indexOf(kind) < 0) return null;
    if (kind === 'repeal' && law.terms.voting) return L.quoteAssembly(s, law.definitionId, 'town', 'begin', null, null, null, law.id, uid);
    const d = law.terms, petitions = ledger(s).petitions || [], actorId = s.player.charId;
    // Petitions of a live law are always retained, so the one-request rule still sees them.
    const ready = !!(d.relief && living(s, actorId) && !s.player.dead && court(s, law) &&
      L.lifecycle(s, law) === 'active' && e.type === d.enterpriseType && e.provinceId === d.provinceId &&
      !petitions.some(function (p) { return p.lawId === lawId && p.enterpriseUid === uid && p.kind === kind; }) &&
      L.liveCounts(s).petitions < LIMITS.petitions);
    return {kind:'industry_petition', petitionKind:kind, enterpriseUid:uid, lawId:lawId, actorId:actorId,
      turn:s.turn, chance:d.relief ? d.relief.chance : 0, days:d.relief ? d.relief.days : 0, ready:ready,
      reason:ready ? '' : FB.T('A competent original court, supported relief terms and an unused petition for this business and law are required.'),
      signature:FB.mods.fingerprint({ledger:ledger(s), player:s.player, court:court(s, law),
        generation:FB.realmRulerGeneration(s, law.issuer.realmId), date:s.date})};
  };
  L.commitPetition = function (s, q) {
    if (q && q.kind === 'industry_assembly') return q.petitionEnterpriseUid && q.repealId ? L.commitAssembly(s, q) : false;
    const fresh = q && L.quotePetition(s, q.enterpriseUid, q.lawId, q.petitionKind);
    if (!fresh || !fresh.ready || !same(q, fresh)) return false;
    const rows = writable(s), law = lawById(s, q.lawId), granted = FB.chance(q.chance);
    if (!rows.petitions) rows.petitions = [];
    const row = {id:'industry_petition_' + FB.uid(), kind:q.petitionKind, lawId:law.id,
      enterpriseUid:q.enterpriseUid, actorId:q.actorId, turn:s.turn, granted:granted,
      endTurn:Math.min(law.endTurn, s.turn + q.days)};
    rows.petitions.push(row);
    if (granted && q.petitionKind === 'repeal') applyApproved(s, {repealId:law.id,
      issuer:{kind:law.grant ? 'ruler_grant' : 'local_council', provinceId:law.terms.provinceId, realmId:law.issuer.realmId, holderCharId:court(s, law)}});
    FB.news(s, FB.msg('news.industry_law.petition',
      'Your operating-law petition for {motion} is {decision}. No property changes hands.',
      {motion:FB.dataParam('localCouncilMotion', law.terms.motionId), decision:FB.messageParam(granted ? FB.msg('news.industry_law.granted','granted',{}) : FB.msg('news.industry_law.refused','refused',{}))}));
    return row;
  };
  // Only actual seasonal output writers call this. Quotes never detect or accuse.
  L.recordOperation = function (s, e, output) {
    const status = L.operation(s, e);
    if (!(output > 0) || currentEnterprise(s, e.uid) !== e || s.player.dead || !status.deliberate || status.covered) return false;
    const rows = writable(s);
    if (!rows.violations) rows.violations = [];
    status.laws.forEach(function (m) {
      if (m.covered || rows.violations.some(function (v) {
        return v.lawId === m.lawId && v.enterpriseUid === e.uid && v.actorId === s.player.charId;
      })) return;
      if (L.liveCounts(s).violations >= LIMITS.violations) return;
      const law = lawById(s, m.lawId);
      if (!law.terms.offense) return;
      const row = {id:'industry_violation_' + FB.uid(), lawId:law.id, enterpriseUid:e.uid,
        actorId:s.player.charId, provinceId:e.provinceId, homeProvinceId:s.player.provinceId,
        turn:s.turn, output:output, fee:m.fee, evidence:'material', caseId:null, resolved:null, judgment:null};
      // Membership and office can change after the act. Retain the matching
      // non-residence criteria as historical evidence, never recompute on load.
      if (law.terms.exemptions.some(function (x) { return x.kind !== 'home_province'; }))
        row.exemptionMatches = exemptionMatches(s, law.terms, row.actorId);
      rows.violations.push(row);
      L.fileComplaint(s, row.id);
    });
    return true;
  };
  L.recordSeason = function (s) {
    // The seasonal settlement first folds settled history older than the retention window.
    L.compact(s);
    ledger(s).choices.forEach(function (c) {
      if (c.status !== 'violate') return;
      const e = currentEnterprise(s, c.enterpriseUid);
      if (e) L.recordOperation(s, e, FB.enterprisePhysicalYield(s, e));
    });
  };
  L.caseRecord = function (s, offense) {
    if (!offense || offense.kind !== 'industry_violation') return null;
    return (ledger(s).violations || []).filter(function (v) {
      return 'industry:' + v.id === offense.sourceId && v.actorId === offense.accusedId;
    })[0] || null;
  };
  L.offenseSource = function (s, sourceId, actorId, targetId) {
    const v = (ledger(s).violations || []).filter(function (r) { return 'industry:' + r.id === sourceId; })[0];
    const law = v && lawById(s, v.lawId);
    return !!(law && v.actorId === targetId && v.resolved === null && !v.caseId && court(s, law) === actorId);
  };
  L.caseAvailable = function (s, offense, actorId) {
    const v = L.caseRecord(s, offense), law = v && lawById(s, v.lawId);
    return !!(law && v.caseId === offense.id && v.resolved === null && court(s, law) === actorId);
  };
  L.fileComplaint = function (s, violationId) {
    const v = violationById(s, violationId), law = v && lawById(s, v.lawId), actorId = law && court(s, law);
    if (!v || v.caseId || v.resolved || !actorId) return false;
    const o = FB.justiceRecordOffense(s, actorId, v.actorId, 'industry_violation', v.evidence, true, null, 'industry:' + v.id);
    if (!o) return false;
    v.caseId = o.id;
    FB.news(s, FB.msg('news.industry_law.complaint',
      'Actual unauthorized trading under {motion} has been recorded. The original operator may answer the complaint and challenge its evidence; no judgment has been imposed.',
      {motion:FB.dataParam('localCouncilMotion', law.terms.motionId)}));
    return o;
  };
  L.quoteComplaint = function (s, violationId) {
    const v = violationById(s, violationId), law = v && lawById(s, v.lawId), actorId = law && court(s, law);
    if (!v || !actorId || v.actorId !== s.player.charId || v.resolved) return null;
    const arrest = v.caseId && FB.justiceArrestProjection(s, actorId, v.actorId, v.caseId);
    return {kind:'industry_complaint', violationId:violationId, actorId:actorId,
      ready:!v.caseId || !!(arrest && arrest.ready),
      signature:FB.mods.fingerprint({ledger:ledger(s), justice:s.justice || null, actor:actorId,
        generation:FB.realmRulerGeneration(s, law.issuer.realmId), arrest:arrest, turn:s.turn})};
  };
  L.answerComplaint = function (s, q) {
    const fresh = q && L.quoteComplaint(s, q.violationId);
    if (!fresh || !fresh.ready || !same(q, fresh)) return false;
    const v = violationById(s, q.violationId);
    if (!v.caseId && !L.fileComplaint(s, v.id)) return false;
    return FB.justiceAttemptArrest(s, q.actorId, v.actorId, v.caseId).ok;
  };
  L.sentenceTerms = function (s, offense) {
    const v = L.caseRecord(s, offense), law = v && lawById(s, v.lawId);
    if (!law) return null;
    const o = law.terms.offense, terms = {violationId:v.id, lawId:law.id, enterpriseUid:v.enterpriseUid,
      payeeRealmId:law.payeeRealmId, fine:o.amount, closure:!!o.closure || o.penalty !== 'fine',
      courtGeneration:FB.realmRulerGeneration(s, law.issuer.realmId), controller:controller(s, law.terms.provinceId)};
    // A queued hearing binds the duration and original end, not a moving date.
    if (o.penalty === 'suspension') { terms.suspensionDays = o.days; terms.lawEndTurn = law.endTurn; }
    return terms;
  };
  L.payFine = function (s, offense, amount) {
    const v = L.caseRecord(s, offense), terms = L.sentenceTerms(s, offense), payee = terms && account(s, terms.payeeRealmId);
    if (!v || !payee || !money(amount) || payee.gold + amount > Number.MAX_SAFE_INTEGER) return false;
    if (v.actorId === s.player.charId) return FB.treasuryHouseholdPurchase(s, [{realmId:terms.payeeRealmId, amount:amount}], 0, true);
    const c = s.chars[v.actorId];
    if (!c || c.dead || !Number.isFinite(c.wealth) || c.wealth < amount) return amount === 0;
    if (!FB.treasuryCredit(s, terms.payeeRealmId, amount, true)) return false;
    c.wealth -= amount;
    return true;
  };
  L.fineAvailable = function (s, offense) {
    const v = L.caseRecord(s, offense), c = v && s.chars[v.actorId];
    return !c || c.dead ? 0 : Math.max(0, Number(v.actorId === s.player.charId ? s.player.gold : c.wealth) || 0);
  };
  L.judged = function (s, offense, sentence, amount) {
    const v = L.caseRecord(s, offense), terms = L.sentenceTerms(s, offense), def = FBDATA.justiceSentences[sentence];
    if (!v || !terms || !offense.closed || v.resolved) return;
    v.resolved = sentence;
    if (def.kind !== 'fine') return;
    v.judgment = {turn:s.turn, fine:terms.fine, paid:amount, closure:terms.closure};
    if (own(terms, 'suspensionDays')) v.judgment.suspendedUntil = Math.min(terms.lawEndTurn, s.turn + terms.suspensionDays);
    if (terms.closure) {
      const rows = writable(s), c = rows.choices.filter(function (r) { return r.enterpriseUid === v.enterpriseUid; })[0];
      // The deliberate-operation commitment already owns this choice row.
      if (c) { c.status = 'close'; c.turn = s.turn; c.closedBy = v.id; delete c.actorId; }
    }
  };
  L.quoteDebt = function (s, violationId) {
    const v = violationById(s, violationId), law = v && lawById(s, v.lawId), j = v && v.judgment;
    if (!j || !law) return null;
    const amount = j.fine - j.paid, payee = account(s, law.payeeRealmId);
    return {kind:'industry_debt', violationId:violationId, amount:amount,
      ready:amount > 0 && v.actorId === s.player.charId && living(s, v.actorId) && !!payee &&
        payee.gold + amount <= Number.MAX_SAFE_INTEGER && s.player.gold >= amount,
      signature:FB.mods.fingerprint({v:v, payee:payee, player:s.player.charId, gold:s.player.gold})};
  };
  L.payDebt = function (s, q) {
    const fresh = q && L.quoteDebt(s, q.violationId);
    if (!fresh || !fresh.ready || !same(q, fresh)) return false;
    const v = violationById(s, q.violationId), law = lawById(s, v.lawId);
    if (!FB.treasuryHouseholdPurchase(s, [{realmId:law.payeeRealmId, amount:q.amount}], 0, true)) return false;
    v.judgment.paid += q.amount;
    return true;
  };
  // A pure retention graph over the saved ledger; cutoff null measures the live closure.
  L.retentionGraph = function (s, cutoff) {
    const g = FB.ledgerRetention.graph(cutoff), rows = s.industryLaws;
    if (!rows) return g;
    const laws = Object.create(null), approvals = Object.create(null), cases = Object.create(null);
    list(rows.laws).forEach(function (r) { if (r) laws[r.id] = r; });
    list(rows.votes).forEach(function (v) {
      if (v && v.status === 'passed' && v.lawId) (approvals[v.lawId] = approvals[v.lawId] || []).push('vote:' + v.id);
    });
    (s.justice && s.justice.offenses || []).forEach(function (o) { if (o && o.kind === 'industry_violation') cases[o.id] = true; });
    function live(id) { return !!laws[id] && lawLive(s, laws[id]); }
    function ended(id, turn) { return laws[id] ? Math.max(turn, lawEnded(laws[id])) : turn; }
    list(rows.laws).forEach(function (r) {
      if (!r) return;
      const slots = s.player.guildMonopolies || {};
      const linked = ['incoming','outgoing'].some(function (slot) { return slots[slot] && slots[slot].lawId === r.id; });
      if (r) g.add('law:' + r.id, lawLive(s, r) || linked, lawEnded(r), approvals[r.id] || []);
    });
    list(rows.votes).forEach(function (v) {
      if (!v) return;
      g.add('vote:' + v.id, v.status === 'pending', v.endedTurn, [v.lawId, v.repealId].filter(function (id) { return !!id; }).map(function (id) { return 'law:' + id; }));
    });
    // A permit settles when it ends or its law ends, whichever is first.
    list(rows.permits).forEach(function (p) {
      if (p) g.add('permit:' + p.id, p.endTurn > s.turn && live(p.lawId), laws[p.lawId] ? Math.min(p.endTurn, lawEnded(laws[p.lawId])) : p.endTurn, ['law:' + p.lawId]);
    });
    list(rows.petitions).forEach(function (p) { if (p) g.add('petition:' + p.id, live(p.lawId), ended(p.lawId, p.turn), ['law:' + p.lawId]); });
    list(rows.violations).forEach(function (v) {
      if (!v) return;
      const j = v.judgment, c = s.chars && s.chars[v.actorId], alive = !!c && !c.dead;
      // Only the original operator can answer a complaint or pay its balance.
      const open = v.resolved === null && alive || live(v.lawId) || !!v.caseId && !!cases[v.caseId] ||
        !!j && j.paid < j.fine && alive;
      g.add('violation:' + v.id, open, ended(v.lawId, Math.max(v.turn, j ? j.turn : 0)), ['law:' + v.lawId]);
    });
    // Choices are current per-enterprise state and never fold.
    list(rows.choices).forEach(function (c) { if (c) g.add('choice:' + c.enterpriseUid, true, null, c.closedBy ? ['violation:' + c.closedBy] : []); });
    return g;
  };
  L.liveCounts = function (s) {
    const R = FB.ledgerRetention, keep = L.retentionGraph(s, null).keep();
    return {laws:R.count(keep, 'law:'), votes:R.count(keep, 'vote:'), permits:R.count(keep, 'permit:'),
      petitions:R.count(keep, 'petition:'), violations:R.count(keep, 'violation:'), choices:R.count(keep, 'choice:')};
  };
  function fold(t, keep) {
    const R = FB.ledgerRetention, rows = t.industryLaws, byId = Object.create(null), owned = Object.create(null);
    if (!rows.retired) rows.retired = {laws:{}, hearings:{}, enterprises:{}};
    const retired = rows.retired;
    rows.laws.forEach(function (r) { byId[r.id] = r; });
    (t.player && t.player.enterprises || []).forEach(function (e) { if (e && safeKey(e.uid)) owned[e.uid] = true; });
    function bucket(map, key, keys) { if (!own(map, key)) map[key] = R.blank(keys); return map[key]; }
    // Every folded record adds to its law family, and to its enterprise while that property is still held.
    function add(lawId, uid, field, amount) {
      R.add(bucket(retired.laws, byId[lawId].definitionId, LAW_TOTALS), field, amount);
      if (owned[uid]) R.add(bucket(retired.enterprises, uid, ENTERPRISE_TOTALS), field, amount);
    }
    function split(key, prefix) {
      if (!rows[key]) return [];
      const out = R.split(rows[key], function (r) { return prefix + r.id; }, keep);
      rows[key] = out.kept;
      return out.folded;
    }
    const laws = split('laws', 'law:');
    split('permits', 'permit:').forEach(function (p) { add(p.lawId, p.enterpriseUid, 'permits', 1); add(p.lawId, p.enterpriseUid, 'paid', p.amount); });
    split('petitions', 'petition:').forEach(function (p) {
      add(p.lawId, p.enterpriseUid, 'petitions', 1);
      if (p.granted) add(p.lawId, p.enterpriseUid, 'granted', 1);
    });
    split('violations', 'violation:').forEach(function (v) {
      const j = v.judgment;
      add(v.lawId, v.enterpriseUid, 'violations', 1);
      if (!j) return;
      add(v.lawId, v.enterpriseUid, 'fines', j.fine); add(v.lawId, v.enterpriseUid, 'finesPaid', j.paid);
      if (j.closure) add(v.lawId, v.enterpriseUid, 'closures', 1);
    });
    split('votes', 'vote:').forEach(function (v) { bucket(retired.hearings, v.consumer, HEARING_TOTALS)[v.status]++; });
    laws.forEach(function (r) {
      const x = bucket(retired.laws, r.definitionId, LAW_TOTALS);
      x.laws++;
      if (r.repealedTurn !== null) x.repealed++;
    });
    // Per-enterprise history stays bounded by current household property; law totals keep the rest.
    Object.keys(retired.enterprises).forEach(function (uid) { if (!owned[uid]) delete retired.enterprises[uid]; });
    return true;
  }
  // Deterministic, payment-free and RNG-free; a failed staged check leaves the ledger untouched.
  L.compact = function (s) {
    const R = FB.ledgerRetention;
    if (!R || !R.due(s) || !s.industryLaws) return false;
    const graph = L.retentionGraph(s, R.cutoff(s)), keep = graph.keep();
    if (!R.folds(graph, keep)) return false;
    return R.stage(s, ['industryLaws'], function (t) { return fold(t, keep); }, L.validate);
  };
  function folded(s) { return s.industryLaws && s.industryLaws.retired || null; }
  L.lawHistory = function (s) {
    const r = folded(s);
    return r ? Object.keys(r.laws).sort().map(function (id) { return Object.assign({definitionId:id}, copy(r.laws[id])); }) : [];
  };
  L.hearingHistory = function (s, consumer) {
    const r = folded(s);
    return r && own(r.hearings, consumer) ? copy(r.hearings[consumer]) : null;
  };
  L.enterpriseHistory = function (s, uid) {
    const r = folded(s);
    return r && safeKey(uid) && own(r.enterprises, uid) ? copy(r.enterprises[uid]) : null;
  };
  L.hasHistory = function (s) {
    const r = folded(s);
    return !!r && (Object.keys(r.laws).length > 0 || Object.keys(r.hearings).length > 0);
  };
  L.referencesCharacter = function (s, id) {
    if (!s.industryLaws) return false;
    const rows = ledger(s);
    return rows.laws.some(function (r) { return r.issuer.holderCharId === id || r.grant && r.grant.sponsorId === id || r.repealer && r.repealer.holderCharId === id; }) ||
      votes(s).some(function (v) { return v.proposerId === id || v.result && v.result.members.some(function (m) { return m.actorId === id; }); }) ||
      (rows.petitions || []).some(function (p) { return p.actorId === id; }) ||
      (rows.violations || []).some(function (v) { return v.actorId === id; }) ||
      (s.justice && s.justice.offenses || []).some(function (o) { return o.kind === 'industry_violation' && o.actorId === id; });
  };
  L.validate = function (s) {
    if (!own(s, 'industryLaws')) {
      if (['incoming','outgoing'].some(function (slot) { return s.player.guildMonopolies && s.player.guildMonopolies[slot] && own(s.player.guildMonopolies[slot],'lawId'); }))
        throw new Error(FB.T('Invalid industry-law record.'));
      if ((s.justice && s.justice.offenses || []).some(function (o) { return o.kind === 'industry_violation'; }))
        throw new Error(FB.T('Invalid industry-law record.'));
      return;
    }
    const rows = s.industryLaws, ids = {}, permitKeys = {}, permitsBy = Object.create(null);
    function bad() { throw new Error(FB.T('Invalid industry-law record.')); }
    // Arrays may also hold settled history inside the retention window; caps apply to the live closure below.
    if (!fields(rows, ['schema','laws','permits','choices','votes','petitions','violations','retired']) || rows.schema !== 1 ||
        !Array.isArray(rows.laws) || !Array.isArray(rows.permits) ||
        !Array.isArray(rows.choices) || rows.choices.length > LIMITS.choices) bad();
    function issuer(i, d) {
      return fields(i, ['kind','provinceId','realmId','holderCharId']) &&
        (d.grant ? i.kind === 'ruler_grant' : i.kind === 'local_council' || i.kind === 'estates' && !!d.voting) &&
        i.provinceId === d.provinceId && own(s.realms, i.realmId) && own(s.chars, i.holderCharId);
    }
    rows.laws.forEach(function (r) {
      const d = r && FBDATA.industryLaws[r.definitionId];
      if (!d || !fields(r, ['id','definitionId','terms','issuer','payeeRealmId','startTurn','endTurn','transitionEndTurn','repealedTurn','repealer','existingEnterpriseUids','grant']) ||
          typeof r.id !== 'string' || !/^industry_law_/.test(r.id) || ids[r.id] || !same(r.terms, d) ||
          !issuer(r.issuer, d) || r.payeeRealmId !== r.issuer.realmId || !s.start || s.start.id !== d.bookmarkId ||
          !integer(r.startTurn, 0, s.turn) || r.endTurn !== r.startTurn + d.durationDays ||
          r.transitionEndTurn !== r.startTurn + d.transitionDays ||
          !Array.isArray(r.existingEnterpriseUids) || r.existingEnterpriseUids.length > 512 ||
          r.existingEnterpriseUids.some(function (uid, i) { return typeof uid !== 'string' || r.existingEnterpriseUids.indexOf(uid) !== i; }) ||
          r.repealedTurn !== null && (!integer(r.repealedTurn, r.startTurn, s.turn) || !issuer(r.repealer, d)) ||
          r.repealedTurn === null && own(r, 'repealer') ||
          rows.laws.some(function (other) { return other !== r && other.definitionId === r.definitionId &&
            other.startTurn <= r.startTurn && Math.min(other.endTurn, other.repealedTurn === null ? other.endTurn : other.repealedTurn) > r.startTurn; })) bad();
      ids[r.id] = r;
      if (d.grant) {
        const g = r.grant;
        if (!fields(g,['contractId','slot','sponsorId','amount','exemptEnterpriseUids']) ||
            g.contractId !== 'guild_monopoly:law:' + r.id || ['incoming','outgoing'].indexOf(g.slot) < 0 ||
            !own(s.chars,g.sponsorId) || g.amount !== d.grant.payment || !Array.isArray(g.exemptEnterpriseUids) ||
            g.exemptEnterpriseUids.some(function (uid,i) { return g.exemptEnterpriseUids.indexOf(uid) !== i || r.existingEnterpriseUids.indexOf(uid) < 0; })) bad();
        const slot = s.player.guildMonopolies && s.player.guildMonopolies[g.slot];
        if (lawLive(s,r) && (!slot || slot.lawId !== r.id)) bad();
      } else if (own(r,'grant')) bad();
    });
    ['incoming','outgoing'].forEach(function (slot) {
      const r = s.player.guildMonopolies && s.player.guildMonopolies[slot];
      if (!r || !own(r,'lawId')) return;
      const law = ids[r.lawId], g = law && law.grant;
      if (!g || g.slot !== slot || r.contractId !== g.contractId || r.profession !== law.terms.grant.profession ||
          r.grantorId !== law.issuer.realmId || r.startTurn !== law.startTurn || r.endTurn !== law.endTurn ||
          r.rulerFee !== g.amount || r.enterpriseBonus !== 0 || r.taxBonus !== 0 || r.popularOpinion !== 0) bad();
    });
    rows.permits.forEach(function (p) {
      const law = p && ids[p.lawId], d = law && law.terms;
      const key = p && p.lawId + ':' + p.enterpriseUid + ':' + p.paidTurn;
      if (!fields(p, ['id','lawId','enterpriseUid','payer','payeeRealmId','amount','paidTurn','endTurn']) || !law ||
          typeof p.id !== 'string' || !/^industry_permit_/.test(p.id) || ids[p.id] || permitKeys[key] ||
          typeof p.enterpriseUid !== 'string' || !p.enterpriseUid || p.payer !== 'player' ||
          p.payeeRealmId !== law.payeeRealmId || !money(p.amount) || p.amount <= 0 ||
          [d.fee].concat(d.exemptions.map(function (x) { return x.fee; })).indexOf(p.amount) < 0 ||
          !integer(p.paidTurn, law.startTurn, Math.min(s.turn, law.endTurn - 1)) ||
          p.endTurn !== Math.min(law.endTurn, p.paidTurn + d.permitDays) ||
          law.repealedTurn !== null && p.paidTurn > law.repealedTurn) bad();
      ids[p.id] = p; permitKeys[key] = true;
      const pair = p.lawId + ':' + p.enterpriseUid;
      (permitsBy[pair] = permitsBy[pair] || []).push(p);
    });
    // Paid windows for one law and enterprise never overlap: no earlier permit runs past a later payment.
    Object.keys(permitsBy).forEach(function (pair) {
      let reach = -Infinity;
      permitsBy[pair].slice().sort(function (a, b) { return a.paidTurn - b.paidTurn; }).forEach(function (p) {
        if (reach > p.paidTurn) bad();
        reach = Math.max(reach, p.endTurn);
      });
    });
    const choices = {};
    rows.choices.forEach(function (c) {
      if (!fields(c, ['enterpriseUid','status','turn','actorId','closedBy']) || typeof c.enterpriseUid !== 'string' || !c.enterpriseUid ||
          choices[c.enterpriseUid] || ['open','pause','close','violate'].indexOf(c.status) < 0 || !integer(c.turn, 0, s.turn) ||
          (c.status === 'violate' ? !own(s.chars, c.actorId) : own(c, 'actorId')) ||
          own(c, 'closedBy') && !(rows.violations || []).some(function (v) {
            return v.id === c.closedBy && v.enterpriseUid === c.enterpriseUid && v.judgment && v.judgment.closure;
          })) bad();
      choices[c.enterpriseUid] = true;
    });
    if (own(rows, 'votes')) {
      if (!Array.isArray(rows.votes)) bad();
      rows.votes.forEach(function (v) {
        const d = v && FBDATA.industryLaws[v.definitionId], rules = d && d.voting && d.voting[v.consumer];
        const ended = v && v.status !== 'pending', decided = v && ['passed','rejected'].indexOf(v.status) >= 0;
        if (!rules || !fields(v, ['id','definitionId','consumer','proposerId','issuer','repealId','startedTurn','endTurn',
            'ballots','status','endedTurn','lawId','result','petitionEnterpriseUid']) || typeof v.id !== 'string' || !/^industry_vote_/.test(v.id) || ids[v.id] ||
            !issuer(v.issuer, d) || v.issuer.holderCharId !== v.proposerId ||
            v.issuer.kind !== (v.consumer === 'town' ? 'local_council' : 'estates') ||
            ['pending','withdrawn','invalidated','passed','rejected'].indexOf(v.status) < 0 ||
            !integer(v.startedTurn, 0, s.turn) || v.endTurn !== v.startedTurn + rules.days ||
            (ended ? !integer(v.endedTurn, v.startedTurn, s.turn) : v.endedTurn !== null) ||
            v.repealId !== null && !rows.laws.some(function (r) { return r.id === v.repealId && r.definitionId === v.definitionId; }) ||
            !Array.isArray(v.ballots) || v.ballots.length > 128 ||
            (!decided && v.result !== null) || (v.status !== 'passed' && v.lawId !== null)) bad();
        if (own(v, 'petitionEnterpriseUid') && (v.consumer !== 'town' || !v.repealId ||
            typeof v.petitionEnterpriseUid !== 'string' || !v.petitionEnterpriseUid)) bad();
        ids[v.id] = v;
        const seen = {};
        v.ballots.forEach(function (b) {
          if (!fields(b, ['memberId','principal','posture']) || typeof b.memberId !== 'string' || seen[b.memberId] ||
              typeof b.principal !== 'string' || b.principal.length > 200 ||
              (v.consumer === 'town' ? b.principal !== 'character:' + v.proposerId :
                b.principal.indexOf('character:' + v.proposerId + ':') !== 0 || !/:[0-9]+$/.test(b.principal)) ||
              ['support','oppose','abstain'].indexOf(b.posture) < 0 ||
              (v.consumer === 'town' ? !rules.members.some(function (m) { return m.id === b.memberId; }) : b.memberId !== 'player')) bad();
          seen[b.memberId] = true;
        });
        if (decided) {
          const result = v.result, members = result && result.members, t = result && result.tally, memberIds = {};
          if (!fields(result, ['members','tally']) || !Array.isArray(members) || !members.length || members.length > 128 ||
              !fields(t, ['totalWeight','castWeight','supportWeight','quorum','threshold','consent']) ||
              t.quorum !== rules.quorum || t.threshold !== rules.threshold || typeof t.consent !== 'boolean') bad();
          members.forEach(function (m) {
            const policy = v.consumer === 'town' && rules.members.filter(function (p) { return p.id === m.id; })[0];
            if (!fields(m, ['id','kind','weight','actorId','principal','represented','homeProvinceId','realmId','interest','posture']) ||
                typeof m.id !== 'string' || memberIds[m.id] || !integer(m.weight, 1, 10) ||
                !integer(m.interest, -20, 20) || ['support','oppose','abstain'].indexOf(m.posture) < 0 ||
                typeof m.principal !== 'string' || m.principal.length > 200 || typeof m.represented !== 'boolean' ||
                m.actorId !== null && typeof m.actorId !== 'string' ||
                !FB.world.byId[m.homeProvinceId] ||
                (v.consumer === 'town' ? !policy || policy.kind !== m.kind || policy.weight !== m.weight || m.realmId !== null :
                  m.kind !== 'noble' || (m.realmId === null ? m.id !== 'player' || m.actorId !== v.proposerId :
                    m.realmId !== m.id || !own(s.realms, m.realmId)) || m.represented)) bad();
            memberIds[m.id] = true;
          });
          if (t.totalWeight !== members.reduce(function (n, m) { return n + m.weight; }, 0) ||
              t.castWeight !== members.reduce(function (n, m) { return n + (m.posture !== 'abstain' ? m.weight : 0); }, 0) ||
              t.supportWeight !== members.reduce(function (n, m) { return n + (m.posture === 'support' ? m.weight : 0); }, 0) ||
              t.consent !== (v.consumer === 'town' || members.some(function (m) { return m.realmId === v.issuer.realmId && m.posture === 'support'; })) ||
              (v.status === 'passed') !== (t.totalWeight > 0 && t.castWeight >= t.totalWeight * t.quorum &&
                t.supportWeight > t.castWeight * t.threshold && t.consent)) bad();
          if (v.status === 'passed' && !rows.laws.some(function (r) {
            return r.id === v.lawId && r.definitionId === v.definitionId &&
              (v.repealId ? r.id === v.repealId && r.repealedTurn === v.endedTurn && same(r.repealer, v.issuer) :
                r.startTurn === v.endedTurn && same(r.issuer, v.issuer));
          })) bad();
        }
      });
    }
    if (own(rows, 'petitions')) {
      if (!Array.isArray(rows.petitions)) bad();
      const petitionKeys = {};
      rows.petitions.forEach(function (p) {
        const law = p && ids[p.lawId], d = law && law.terms;
        const key = p && p.lawId + ':' + p.enterpriseUid + ':' + p.kind;
        if (!fields(p, ['id','kind','lawId','enterpriseUid','actorId','turn','granted','endTurn']) || !d || !d.relief ||
            typeof p.id !== 'string' || !/^industry_petition_/.test(p.id) || ids[p.id] || petitionKeys[key] ||
            ['exemption','repeal'].indexOf(p.kind) < 0 || p.kind === 'repeal' && d.voting ||
            typeof p.enterpriseUid !== 'string' || !p.enterpriseUid || !own(s.chars, p.actorId) ||
            !integer(p.turn, law.startTurn, Math.min(s.turn, law.endTurn - 1)) ||
            typeof p.granted !== 'boolean' || p.endTurn !== Math.min(law.endTurn, p.turn + d.relief.days) ||
            p.kind === 'repeal' && p.granted && law.repealedTurn !== p.turn) bad();
        ids[p.id] = p; petitionKeys[key] = true;
      });
    }
    if (own(rows, 'violations')) {
      if (!Array.isArray(rows.violations)) bad();
      const violationKeys = {}, cases = {};
      rows.violations.forEach(function (v) {
        const law = v && ids[v.lawId], d = law && law.terms;
        const key = v && v.lawId + ':' + v.enterpriseUid + ':' + v.actorId;
        const dynamic = d && d.exemptions.some(function (e) { return e.kind !== 'home_province'; });
        if (dynamic ? !Array.isArray(v.exemptionMatches) || v.exemptionMatches.some(function (i, at) {
          return !integer(i, 0, d.exemptions.length - 1) || d.exemptions[i].kind === 'home_province' || v.exemptionMatches.indexOf(i) !== at;
        }) : own(v, 'exemptionMatches')) bad();
        const x = d && privilege(d, v.homeProvinceId, v.exemptionMatches);
        if (!fields(v, ['id','lawId','enterpriseUid','actorId','provinceId','homeProvinceId','turn','output','fee','evidence','caseId','resolved','judgment','exemptionMatches']) ||
            !d || !d.offense || typeof v.id !== 'string' || !/^industry_violation_/.test(v.id) || ids[v.id] || violationKeys[key] ||
            typeof v.enterpriseUid !== 'string' || !v.enterpriseUid || !own(s.chars, v.actorId) ||
            v.provinceId !== d.provinceId || !FB.world.byId[v.homeProvinceId] ||
            !integer(v.turn, law.startTurn, Math.min(s.turn, law.endTurn - 1)) ||
            law.repealedTurn !== null && v.turn > law.repealedTurn ||
            law.existingEnterpriseUids.indexOf(v.enterpriseUid) >= 0 && v.turn < law.transitionEndTurn ||
            law.grant && law.grant.exemptEnterpriseUids.indexOf(v.enterpriseUid) >= 0 ||
            typeof v.output !== 'number' || !isFinite(v.output) || v.output <= 0 || v.output > Number.MAX_SAFE_INTEGER ||
            v.fee !== x.fee || x.permission && x.fee === 0 || v.evidence !== 'material' ||
            (permitsBy[v.lawId + ':' + v.enterpriseUid] || []).some(function (p) { return p.paidTurn < v.turn && p.endTurn > v.turn; }) ||
            (rows.petitions || []).some(function (p) { return p.kind === 'exemption' && p.granted && p.actorId === v.actorId &&
              p.lawId === v.lawId && p.enterpriseUid === v.enterpriseUid && p.turn < v.turn && p.endTurn > v.turn; }) ||
            v.caseId !== null && (typeof v.caseId !== 'string' || !/^justice-/.test(v.caseId) || cases[v.caseId]) ||
            v.resolved !== null && (!v.caseId || !own(FBDATA.justiceSentences, v.resolved) ||
              ['fine','pardon'].indexOf(FBDATA.justiceSentences[v.resolved].kind) < 0 ||
              FBDATA.justiceSentences[v.resolved].closesCase === false && !FBDATA.justiceSentences[v.resolved].forgive ||
              FBDATA.justiceSentences[v.resolved].kind === 'fine' && v.judgment === null) ||
            v.judgment !== null && (!v.resolved || !fields(v.judgment, ['turn','fine','paid','closure','suspendedUntil']) ||
              !integer(v.judgment.turn, v.turn, s.turn) || v.judgment.fine !== d.offense.amount ||
              !money(v.judgment.paid) || v.judgment.paid > v.judgment.fine ||
              v.judgment.closure !== (!!d.offense.closure || d.offense.penalty !== 'fine') ||
              (d.offense.penalty === 'suspension' ? v.judgment.suspendedUntil !== Math.min(law.endTurn, v.judgment.turn + d.offense.days) : own(v.judgment, 'suspendedUntil')) ||
              FBDATA.justiceSentences[v.resolved].kind !== 'fine')) bad();
        ids[v.id] = v; violationKeys[key] = true;
        if (v.caseId) cases[v.caseId] = v;
      });
      (s.justice && s.justice.offenses || []).forEach(function (o) {
        if (o.kind !== 'industry_violation') return;
        const v = cases[o.id], law = v && ids[v.lawId];
        if (!v || o.sourceId !== 'industry:' + v.id || o.authority !== law.issuer.realmId ||
            o.accusedId !== v.actorId || o.victimId !== null || !own(s.chars, o.actorId) ||
            o.evidence !== v.evidence || o.severity !== 1 || !o.successful ||
            !integer(o.turn, v.turn, s.turn) || typeof o.closed !== 'boolean' || o.closed !== (v.resolved !== null)) bad();
      });
      rows.violations.forEach(function (v) {
        if (v.caseId && !v.resolved && !s.chars[v.actorId].dead && !(s.justice && s.justice.offenses || []).some(function (o) {
          return o.id === v.caseId && o.kind === 'industry_violation';
        })) bad();
      });
    } else if ((s.justice && s.justice.offenses || []).some(function (o) { return o.kind === 'industry_violation'; })) bad();
    rows.laws.forEach(function (law) {
      if (!law.terms.voting) return;
      if (votes(s).filter(function (v) { return v.status === 'passed' && !v.repealId && v.lawId === law.id; }).length !== 1 ||
          law.repealedTurn !== null && votes(s).filter(function (v) {
            return v.status === 'passed' && v.repealId === law.id && v.lawId === law.id;
          }).length !== 1) bad();
    });
    votes(s).forEach(function (v, i) {
      if (v.status === 'pending' && votes(s).some(function (other, j) { return i !== j && other.status === 'pending' &&
        (other.definitionId === v.definitionId || other.consumer === v.consumer && other.issuer.realmId === v.issuer.realmId); })) bad();
    });
    // Folded history: exact count and money totals, keyed by current law definitions,
    // hearing bodies and household enterprise UIDs. It names no person or record identity.
    function totals(v, keys) {
      return plain(v) && Object.keys(v).length === keys.length && keys.every(function (k) {
        return own(v, k) && (AMOUNTS.indexOf(k) >= 0 ? typeof v[k] === 'number' && isFinite(v[k]) && v[k] >= 0 &&
          v[k] <= Number.MAX_SAFE_INTEGER : Number.isSafeInteger(v[k]) && v[k] >= 0);
      });
    }
    function history(x) {
      return x.granted <= x.petitions && x.closures <= x.violations && x.finesPaid <= x.fines &&
        (x.permits === 0) === (x.paid === 0);
    }
    if (own(rows, 'retired')) {
      const t = rows.retired, sums = {permits:0, petitions:0, granted:0, violations:0, closures:0};
      if (!plain(t) || Object.keys(t).length !== 3 || !plain(t.laws) || !plain(t.hearings) || !plain(t.enterprises)) bad();
      Object.keys(t.laws).forEach(function (id) {
        const x = t.laws[id];
        if (!safeKey(id) || !own(FBDATA.industryLaws, id) || !totals(x, LAW_TOTALS) || !history(x) || x.repealed > x.laws ||
            x.laws + x.permits + x.petitions + x.violations === 0) bad();
      });
      Object.keys(t.hearings).forEach(function (consumer) {
        const x = t.hearings[consumer];
        if (['town','estates'].indexOf(consumer) < 0 || !totals(x, HEARING_TOTALS) ||
            x.passed + x.rejected + x.withdrawn + x.invalidated === 0) bad();
      });
      Object.keys(t.enterprises).forEach(function (uid) {
        const x = t.enterprises[uid];
        if (!safeKey(uid) || !totals(x, ENTERPRISE_TOTALS) || !history(x) || x.permits + x.petitions + x.violations === 0) bad();
        Object.keys(sums).forEach(function (k) { sums[k] += x[k]; });
      });
      // Enterprise summaries are a subset of their law-family totals.
      Object.keys(sums).forEach(function (k) {
        if (sums[k] > Object.keys(t.laws).reduce(function (n, id) { return n + t.laws[id][k]; }, 0)) bad();
      });
    }
    const live = L.liveCounts(s);
    if (live.laws > LIMITS.laws || live.permits > LIMITS.permits || live.votes > LIMITS.votes ||
        live.petitions > LIMITS.petitions || live.violations > LIMITS.violations) bad();
  };
  FB.eventReviews.register('industry_operation',{
    owner:'industry_laws',
    args:{type:'object',fields:{definitionId:{type:'string',ref:{table:'industryLaws'}},
      action:{enum:['pay','pause','resume','close']},bindEnterprise:{value:true,optional:'absent'}}},
    bind:function (s,a) {
      if (!a.bindEnterprise) return {};
      const d = FBDATA.industryLaws[a.definitionId], e = (s.player.enterprises || []).filter(function (e) {
        return e.type === d.enterpriseType && e.provinceId === d.provinceId && L.operation(s,e).laws.some(function (law) {return law.definitionId === a.definitionId;});
      })[0];
      const law = e && L.operation(s,e).laws.filter(function (law) {return law.definitionId === a.definitionId;})[0];
      return law ? {enterpriseUid:e.uid,industryOperationLawId:law.lawId} : null;
    },
    quote:function (s,args,ctx) {
      if (args.bindEnterprise && (!ctx.enterpriseUid || !ctx.industryOperationLawId)) return null;
      const d = FBDATA.industryLaws[args.definitionId];
      const e = (s.player.enterprises || []).filter(function (e) {
        return e.type === d.enterpriseType && e.provinceId === d.provinceId &&
          (ctx.enterpriseUid === undefined || ctx.enterpriseUid === e.uid);
      })[0];
      const q = e && (!args.bindEnterprise || L.operation(s,e).laws.some(function (law) {
        return law.definitionId === args.definitionId && law.lawId === ctx.industryOperationLawId;
      })) && L.quoteOperation(s,e,args.action,0);
      return q ? {allowed:q.ready,operation:q} : null;
    },
    apply:function (s,args,q) {return L.commitOperation(s,q.operation);},
    report:function (s,args,q) {
      const preview = FB.previewEventOption(s,null,{effects:{gold:-q.operation.amount}},{});
      return (preview.sections[0] ? preview.sections[0].impacts : []).concat([{type:'system',system:'story'}]);
    },
    details:function (s,args,q) {
      const op = q.operation, place = FB.world.byId[op.enterprise.provinceId];
      return [FB.T('Business at {province}. Private payment: {money:amount}.',{
        province:place.name,amount:op.amount}),
        FB.T('The existing business review controls permission, operation and the original public payee. Ownership is retained.'),
        op.reason || FB.T('The current operating terms permit this decision.')];
    }
  });
  function eventBusiness(s,id) {
    return (s.player.enterprises || []).map(function (e) {
      return {enterprise:e,law:L.operation(s,e).laws.filter(function (law) {return law.definitionId === id;})[0]};
    }).filter(function (row) {return !!row.law;})[0] || null;
  }
  const definitionField = {type:'string',ref:{table:'industryLaws'}};
  FB.eventStateReaders.register({id:'industry_business',system:'industry_laws',
    args:{type:'object',fields:{definitionId:definitionField,status:{enum:['applicable','deadline','relief','uncovered']}}},
    read:function (s,a) {
      const b = eventBusiness(s,a.definitionId);
      if (!b) return false;
      if (a.status === 'applicable') return true;
      if (a.status === 'deadline') return [b.law.permitEndTurn,b.law.grace ? b.law.transitionEndTurn : null].some(function (end) {
        return end !== null && end > s.turn && end <= s.turn + 30;
      });
      if (a.status === 'uncovered') return !b.law.covered;
      const q = L.quotePetition(s,b.enterprise.uid,b.law.lawId,'exemption');
      return !!(q && q.ready);
    }
  });
  function pendingHearing(s,a) {
    return votes(s).filter(function (v) {return v.definitionId === a.definitionId && v.consumer === a.consumer && v.status === 'pending';})[0] || null;
  }
  function ownBench(s,a,v) {
    return L.assemblyMembers(s,a.definitionId,a.consumer,v && v.repealId).filter(function (m) {return m.actorId === s.player.charId;})[0];
  }
  const eventHearingFields = {definitionId:definitionField,consumer:{enum:['town','estates']}};
  function hearingDefinition(a,c) {
    const d = (c.data || FBDATA).industryLaws[a.definitionId];
    return !!(d && d.voting && d.voting[a.consumer]);
  }
  FB.eventStateReaders.register({id:'industry_hearing',system:'industry_laws',
    args:{type:'object',fields:Object.assign({status:{enum:['available','pending','affected_proposal']}},eventHearingFields),test:hearingDefinition},
    read:function (s,a) {
      const v = pendingHearing(s,a), m = v && ownBench(s,a,v);
      if (a.status === 'available') {const q = L.quoteAssembly(s,a.definitionId,a.consumer,'begin');return !!(q && q.ready);}
      if (!v || !applicable(s,FBDATA.industryLaws[a.definitionId])) return false;
      const q = L.quoteAssembly(s,a.definitionId,a.consumer,'ballot',v.id,m && m.id,'abstain');
      if (!q || !q.valid || q.expired) return false;
      return a.status === 'pending' ? true : (s.player.enterprises || []).some(function (e) {
        const d = FBDATA.industryLaws[a.definitionId];return e.type === d.enterpriseType && e.provinceId === d.provinceId;
      });
    }
  });
  FB.eventReviews.register('industry_hearing',{
    owner:'industry_laws',
    args:{type:'object',fields:Object.assign({action:{enum:['begin','ballot','withdraw']},
      posture:{enum:['support','oppose','abstain'],optional:'absent'}},eventHearingFields),
      test:function (a,c) {return hearingDefinition(a,c) && (a.action === 'ballot' ? a.posture !== undefined : a.posture === undefined);}},
    bind:function (s,a) {
      const v = a.action !== 'begin' && pendingHearing(s,a), m = v && ownBench(s,a,v), d = FBDATA.industryLaws[a.definitionId];
      return {industryVoteId:v ? v.id : null,industryBenchId:m ? m.id : null,
        industryIssuerId:controller(s,d.provinceId),industryIssuerGeneration:FB.realmRulerGeneration(s,controller(s,d.provinceId))};
    },quote:function (s,a,ctx) {
      const d = FBDATA.industryLaws[a.definitionId], rid = controller(s,d.provinceId);
      if (ctx.industryIssuerId !== rid || ctx.industryIssuerGeneration !== FB.realmRulerGeneration(s,rid)) return null;
      if (a.action !== 'begin' && !ctx.industryVoteId) return null;
      return (function (q) {return q && {allowed:q.ready,hearing:q};})(L.quoteAssembly(s,a.definitionId,a.consumer,a.action,
        ctx.industryVoteId,ctx.industryBenchId,a.posture));
    },apply:function (s,a,q) {return !!L.commitAssembly(s,q.hearing);},
    details:function (s,a,q) {
      const h = q.hearing, rules = h.terms.voting[a.consumer];
      return [FB.T('Hearing window: {days} days. Payment: {money:amount}.',{days:rules.days,amount:0}),
        FB.T('Proposed operating terms in {province}: {money:fee} per {days} days; law duration {duration} days; existing-business transition {transition} days.',{
          province:FB.world.byId[h.terms.provinceId].name,fee:h.terms.fee,days:h.terms.permitDays,
          duration:h.terms.durationDays,transition:h.terms.transitionDays}),
        h.terms.mode === 'prohibition' ? FB.T('The proposal prohibits operation except where its declared exemptions supply permission.') :
          FB.T('The proposal requires paid permission except where its declared exemptions supply coverage.'),
        FB.T('Quorum: {quorum}%; support must exceed {threshold}% of cast influence.',{quorum:rules.quorum * 100,threshold:rules.threshold * 100}),
        FB.T('Opening spends the existing annual session. A ballot speaks only for your current seat. Withdrawal retains the spent session. This review enacts and repeals nothing.'),h.reason];
    }
  });
  FB.eventReviews.register('industry_relief',{
    owner:'industry_laws',partySlots:{operator:true},args:{type:'object',fields:{definitionId:definitionField}},
    bind:function (s,a) {
      const b = eventBusiness(s,a.definitionId);
      return b ? {participants:{operator:s.player.charId},enterpriseUid:b.enterprise.uid,industryLawId:b.law.lawId} : null;
    },quote:function (s,a,ctx) {
      const law = lawById(s,ctx.industryLawId);
      if (!law || law.definitionId !== a.definitionId || L.lifecycle(s,law) !== 'active' ||
          !ctx.participants || ctx.participants.operator !== s.player.charId) return null;
      const q = L.quotePetition(s,ctx.enterpriseUid,law.id,'exemption');
      return q && {allowed:q.ready,petition:q};
    },apply:function (s,a,q) {return !!L.commitPetition(s,q.petition);},
    details:function (s,a,q) {
      const law = lawById(s,q.petition.lawId);
      return [FB.T('Temporary exemption: up to {days} days; chance {chance}%. Payment: {money:amount}.',{
        days:Math.max(0,Math.min(q.petition.days,law.endTurn - s.turn)),chance:q.petition.chance * 100,amount:0}),
        FB.T('Refusal spends this business’s one request under the law. Cancel spends nothing. The original court decides; property and the law remain unchanged.'),q.petition.reason];
    }
  });
  function eventViolation(s,a) {
    return list(ledger(s).violations).filter(function (v) {
      const law = lawById(s,v.lawId), c = s.chars[v.actorId];
      return law && law.definitionId === a.definitionId && L.lifecycle(s,law) === 'active' && c && !c.dead &&
        (a.audience === 'self' ? v.actorId === s.player.charId : v.actorId !== s.player.charId) &&
        !v.resolved && v.output > 0 && !!v.caseId && list(s.justice && s.justice.offenses).some(function (o) {
          return o.id === v.caseId && !o.closed && L.caseRecord(s,o) === v;
        });
    })[0] || null;
  }
  const enforcementFields = {definitionId:definitionField,audience:{enum:['self','other']}};
  function enforcementQuote(s,a,ctx) {
    const v = violationById(s,ctx.industryViolationId), law = v && lawById(s,v.lawId);
    if (!v || !law || law.definitionId !== a.definitionId || L.lifecycle(s,law) !== 'active' || v.resolved || !(v.output > 0) || !v.caseId ||
        ctx.participants.operator !== v.actorId || ctx.participants.principal !== s.player.charId ||
        !living(s,v.actorId) || !living(s,s.player.charId) || s.player.dead ||
        (a.audience === 'self' ? v.actorId !== s.player.charId : v.actorId === s.player.charId || court(s,law) !== s.player.charId)) return null;
    const q = a.audience === 'self' ? L.quoteComplaint(s,v.id) : FB.justiceArrestProjection(s,s.player.charId,v.actorId,v.caseId);
    return q && {allowed:q.ready,enforcement:q,violationId:v.id,turn:s.turn,
      signature:FB.mods.fingerprint({law:law,v:v,justice:s.justice,controller:controller(s,law.terms.provinceId),
        generation:FB.realmRulerGeneration(s,law.issuer.realmId),player:s.player})};
  }
  FB.eventStateReaders.register({id:'industry_enforcement',system:'industry_laws',
    args:{type:'object',fields:enforcementFields},
    read:function (s,a) {
      const v = eventViolation(s,a), law = v && lawById(s,v.lawId);
      return !!(v && (a.audience === 'self' || court(s,law) === s.player.charId));
    }
  });
  FB.eventReviews.register('industry_enforcement',{
    owner:'industry_laws',partySlots:{operator:true,principal:true},args:{type:'object',fields:enforcementFields},
    bind:function (s,a) {const v = eventViolation(s,a);return v ? {
      participants:{operator:v.actorId,principal:s.player.charId},industryViolationId:v.id} : null;},
    quote:enforcementQuote,apply:function (s,a,q) {
      return a.audience === 'self' ? L.answerComplaint(s,q.enforcement) :
        FB.justiceAttemptArrest(s,q.enforcement.actorId,q.enforcement.targetId,q.enforcement.offenseId,q.enforcement.courtKind).ok;
    },details:function (s,a,q) {
      const v = violationById(s,q.violationId), law = lawById(s,v.lawId), penalty = law.terms.offense;
      return [FB.T('Answer or pursue an existing material-evidence complaint. This requests the ordinary arrest demand and hearing; it imposes no judgment.'),
        FB.T('Possible fine after a separate judgment: {money:amount}.',{amount:penalty.amount}),
        penalty.closure || penalty.penalty !== 'fine' ? FB.T('A separate judgment may also close or suspend the operation. Ownership is retained.') :
          FB.T('These declared terms do not close the operation on a fine judgment.'),
        FB.T('Payment: {money:amount}. The operator may answer through the existing justice procedure.',{amount:0})];
    }
  });
})();
