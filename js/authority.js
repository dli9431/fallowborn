/* Scoped authority for the 476 political model. Saved records contain grants and
   commitments; all effective powers are resolved from current facts. */
(function () {
  'use strict';
  var Q = FB.political;
  var priorOffices = Q.offices, priorPermission = Q.permission, baseActor = Q.actor;

  // Reference construction and kind checks do not resolve an actor or grant authority.
  Q.realmReference = function (id) { return {kind:'realm',id:id}; };
  Q.isRealmReference = function (value) { return !!value && value.kind === 'realm'; };

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function records(s) {
    var a = s && s.authority;
    return a && typeof a === 'object' && !Array.isArray(a) ? a : null;
  }
  function list(s, key) {
    var a = records(s);
    return a && Array.isArray(a[key]) ? a[key] : [];
  }
  function ensure(s) {
    if (!records(s)) s.authority = {};
    var a = s.authority;
    if (!Array.isArray(a.appointments)) a.appointments = [];
    if (!Array.isArray(a.recognitions)) a.recognitions = [];
    if (!Array.isArray(a.contracts)) a.contracts = [];
    if (!Array.isArray(a.rights)) a.rights = [];
    if (!Array.isArray(a.receipts)) a.receipts = [];
    if (!a.governments || typeof a.governments !== 'object' ||
        Array.isArray(a.governments)) a.governments = {};
    if (!Number.isInteger(a.nextId) || a.nextId < 1) a.nextId = 1;
    return a;
  }
  function next(s, prefix) {
    var a = ensure(s), id;
    do { id = prefix + a.nextId++; }
    while (a.appointments.concat(a.recognitions, a.contracts, a.rights, a.receipts, a.migrations || [])
      .some(function (row) { return row.id === id; }));
    return id;
  }
  FB.authorityNextId = next;
  /* Whether the actor query answers for a reference: the campaign has a
     player and the realm is alive or the character is living. The complete
     actor also derives a ruler, realm and station that an existence check
     never reads. A replaced actor query keeps the complete validation. */
  function actorExists(s, kind, id) {
    if (Q.actor !== baseActor) return !!Q.actor(s, { kind:kind, id:id });
    if (!s || !s.player || typeof id !== 'string' || !id) return false;
    var table = kind === 'realm' ? s.realms : kind === 'character' ? s.chars : null;
    var row = table && own(table, id) && table[id];
    return !!row && (kind === 'realm' ? !!row.alive : !row.dead);
  }
  function ref(s, value) {
    return value && (value.kind === 'character' || Q.isRealmReference(value)) &&
      typeof value.id === 'string' && actorExists(s, value.kind, value.id) ?
      { kind:value.kind, id:value.id } : null;
  }
  function same(a, b) {
    return !!(a && b && a.kind === b.kind && a.id === b.id);
  }
  function host(s, id) {
    if (typeof id !== 'string') return null;
    for (var row of s.armies || []) if (row.id === id) return row;
    return null;
  }
  function scope(s, value) {
    if (!value || typeof value.id !== 'string') return null;
    if (value.kind === 'host') return host(s, value.id)
      ? { kind:'host', id:value.id } : null;
    if (value.kind === 'county') return FB.world && own(FB.world.byId, value.id)
      ? { kind:'county', id:value.id } : null;
    if (Q.isRealmReference(value)) return actorExists(s, 'realm', value.id)
      ? Q.realmReference(value.id) : null;
    return null;
  }
  /* A realm without a row takes the campaign's stamped default form;
     saves without that stamp keep the legacy territorial fallback. */
  function defaultForm(s) {
    return s.start && s.start.defaultGovernment || 'territorial';
  }
  Q.defaultGovernmentForm = defaultForm;
  function governmentRecord(s, realmRef) {
    var a = records(s);
    return a && a.governments && own(a.governments, realmRef.id)
      ? a.governments[realmRef.id] : null;
  }
  function selectedForm(s, stored) {
    return stored && stored.formId || defaultForm(s);
  }
  /* Scalar readers retain actor validation and definition existence without
     allocating the detached rules required by the public government query. */
  /* A realm actor exists exactly when the campaign has a player and the realm
     is alive. The complete actor also resolves its ruler, which office-bound
     and mobile realms derive at a cost; a scalar form read needs none of it.
     A replaced actor query keeps the complete validation. */
  function livingRealmRef(s, realmRef) {
    if (Q.actor !== baseActor) return !!Q.actor(s, realmRef);
    var realms = s && s.player && s.realms, id = realmRef.id;
    return !!(realms && typeof id === 'string' && id && own(realms, id) && realms[id] && realms[id].alive);
  }
  Q.governmentFormId = function (s, realmRef) {
    if (!realmRef || !Q.isRealmReference(realmRef) || !livingRealmRef(s, realmRef)) return null;
    var formId = selectedForm(s, governmentRecord(s, realmRef));
    return FBDATA.governmentForms[formId] ? formId : null;
  };
  Q.government = function (s, realmRef) {
    if (!realmRef || !Q.isRealmReference(realmRef) || !Q.actor(s, realmRef)) return null;
    var stored = governmentRecord(s, realmRef);
    var formId = selectedForm(s, stored);
    var rules = FBDATA.governmentForms[formId];
    return rules ? { realmId:realmRef.id, formId:formId,
      eliteCultureId:stored && stored.eliteCultureId || null,
      eliteFaithId:stored && stored.eliteFaithId || null,
      legalIdentityId:stored && stored.legalIdentityId || null,
      tolerance:stored && stored.tolerance || 'preference',
      taxation:stored && stored.taxation || 'equal',
      justicePolicy:stored && stored.justicePolicy || 'personal',
      rules:copy(rules), sinceTurn:stored && stored.sinceTurn !== undefined
        ? stored.sinceTurn : null } : null;
  };
  FB.authoritySetGovernment = function (s, rid, formId) {
    var current = Q.government(s, Q.realmReference(rid));
    if (!current || !FBDATA.governmentForms[formId] ||
        FB.governments.problems(formId).length || current.formId === formId) return false;
    ensure(s).governments[rid] = Object.assign({},
      s.authority && s.authority.governments && s.authority.governments[rid],
      { formId:formId, sinceTurn:s.turn });
    FB.publishEventMoment(s,'government_transformed',{realmId:rid,beforeFormId:current.formId,formId:formId});
    return true;
  };
  /* World creation seeds the bookmark's form for each realm (realm id ->
     form id) whose form differs from the campaign default. The realms are
     still being made, so no actor query runs here. */
  FB.authoritySeedGovernments = function (s, forms) {
    for (var rid in forms) if (own(forms, rid)) {
      if (forms[rid] === defaultForm(s) && !(FB.governments.strategy('succession',
          FBDATA.governmentForms[forms[rid]] && FBDATA.governmentForms[forms[rid]].succession) || {}).officeBound || !own(s.realms, rid) ||
          !own(FBDATA.governmentForms, forms[rid])) continue;
      ensure(s).governments[rid] = { formId:forms[rid], sinceTurn:s.turn };
    }
  };
  /* Identity reads never change community partitions or materialize rulers. */
  Q.governingIdentity = function (s, rid) {
    var g = Q.government(s, Q.realmReference(rid));
    if (!g) return null;
    var actor = Q.actor(s, Q.realmReference(rid));
    return Object.assign({}, g, {
      eliteCultureId:g.eliteCultureId || actor.cultureId,
      eliteFaithId:g.eliteFaithId || actor.realmReligionId || actor.religionId,
      declared:!!g.legalIdentityId
    });
  };
  FB.authorityIdentityValid = function (s, value) {
    return !!(value && own(FBDATA.cultures, value.eliteCultureId) &&
      FB.faithExists(value.eliteFaithId, s) &&
      own(FBDATA.legalTraditions, value.legalIdentityId) &&
      ['preference','tolerant','persecution'].indexOf(value.tolerance) >= 0 &&
      ['equal','discriminatory'].indexOf(value.taxation) >= 0 &&
      ['personal','elite'].indexOf(value.justicePolicy) >= 0);
  };
  FB.authoritySetIdentity = function (s, rid, value) {
    var g = Q.government(s, Q.realmReference(rid));
    if (!g || !FB.authorityIdentityValid(s, value)) return false;
    var a = ensure(s), prior = a.governments[rid] || { formId:g.formId, sinceTurn:s.turn };
    var changed = false;
    for (var key of ['eliteCultureId','eliteFaithId','legalIdentityId','tolerance','taxation','justicePolicy']) {
      if (prior[key] !== value[key]) changed = true;
    }
    if (!changed) return false;
    a.governments[rid] = Object.assign({}, prior, {
      eliteCultureId:value.eliteCultureId, eliteFaithId:value.eliteFaithId,
      legalIdentityId:value.legalIdentityId, tolerance:value.tolerance,
      taxation:value.taxation, justicePolicy:value.justicePolicy
    });
    return true;
  };
  Q.communityGovernance = function (s, pid, proposed) {
    if (!scope(s, { kind:'county', id:pid })) return null;
    var rid = FB.settlementCountyHolder(s, pid), g = rid && Q.governingIdentity(s, rid);
    if (g && proposed) g = Object.assign({}, g, proposed, { declared:true });
    var rows = FB.countyCommunities(s, pid), total = 0, faith = 0, culture = 0;
    for (var row of rows) {
      total += row.count;
      if (g && row.religion !== g.eliteFaithId) faith += row.count;
      if (g && row.culture !== g.eliteCultureId) culture += row.count;
    }
    faith = total ? faith / total : 0; culture = total ? culture / total : 0;
    var tolerance = g && g.tolerance;
    /* Existing royal proclamations override the local default for that realm. */
    if (rid === 'player' && FB.realmPolicyActive(s)) {
      var declaredTolerance = FB.realmPolicyGovernance(s).tolerance;
      if (declaredTolerance) tolerance = declaredTolerance;
    }
    var delta = g && g.declared ?
      faith * (tolerance === 'persecution' ? -6 : tolerance === 'tolerant' ? 2 : -1) +
      culture * (g.taxation === 'discriminatory' ? -3 : 0) +
      culture * (g.justicePolicy === 'elite' ? -2 : 0) : 0;
    return { provinceId:pid, realmId:rid, identity:g, otherFaithShare:faith,
      otherCultureShare:culture, tolerance:tolerance, annualSupport:delta,
      consentSupport:FB.countyPopularSupport(s, pid) + delta };
  };
  /* A caller that has just read the county's community governance may pass it
     to the next two reads, null when there is none. */
  Q.worshipProtected = function (s, pid, local) {
    if (local === undefined) local = Q.communityGovernance(s, pid);
    return !!local && local.tolerance !== 'persecution' &&
      !FB.countyModifierSnapshot(s, pid).some(function (record) { return record.id === 'persecuted_minorities'; });
  };
  /* A civic grant remains recorded even when communities refuse the bargain. */
  Q.civicConsent = function (s, pid, local) {
    if (local === undefined) local = Q.communityGovernance(s, pid);
    if (!local) return { allowed:false, support:null, reason:'missing_scope' };
    var allowed = !local.identity || !local.identity.declared || local.consentSupport >= -25;
    return { allowed:allowed, support:local.consentSupport,
      reason:allowed ? null : 'community_opposition' };
  };
  Q.identityQuote = function (s, rid, value) {
    var current = Q.governingIdentity(s, rid);
    if (!current || !FB.authorityIdentityValid(s, value)) return null;
    return { realmId:rid, generation:FB.realmRulerGeneration(s, rid),
      current:current, value:copy(value), turn:s.turn,
      counties:FB.realmHeldCounties(s, rid).map(function (pid) {
        return { provinceId:pid, communities:FB.countyCommunities(s, pid),
          support:FB.countyPopularSupport(s, pid),
          before:Q.communityGovernance(s, pid).annualSupport,
          after:Q.communityGovernance(s, pid, value).annualSupport };
      }) };
  };
  FB.authorityApplyIdentity = function (s, reviewed) {
    if (!reviewed) return false;
    var fresh = Q.identityQuote(s, reviewed.realmId, reviewed.value);
    return !!fresh && JSON.stringify(fresh) === JSON.stringify(reviewed) &&
      FB.authoritySetIdentity(s, reviewed.realmId, reviewed.value);
  };
  function validIssuer(s, issuer, source, readOffices) {
    var definition = FBDATA.legitimacySources[source];
    if (!issuer || typeof issuer.id !== 'string' || !definition ||
        !Array.isArray(definition.issuerKinds) || definition.issuerKinds.indexOf(issuer.kind) < 0) return false;
    if (issuer.kind === 'religious-institution') return !!(FB.religiousInstitutionIssuerValid &&
      FB.religiousInstitutionIssuerValid(s, issuer.id, source));
    if (issuer.kind === 'character') {
      var cleric = s.chars && s.chars[issuer.id];
      return !!(cleric && !cleric.dead && (definition.characterRoles || []).indexOf(cleric.role) >= 0);
    }
    if (Q.isRealmReference(issuer))
      return livingRealmRef(s, issuer);
    if (issuer.kind === 'host')
      return !!host(s, issuer.id);
    if (issuer.kind === 'county')
      return !!scope(s, issuer);
    if (issuer.kind === 'religious-office') {
      var offices = readOffices ? readOffices() : FB.religiousOffices(s), office = offices[issuer.id];
      if (!office) return false;
      if (office && office.head.succession === 'political_incumbent')
        return !!FB.religiousOfficeSnapshot(s, issuer.id, readOffices && offices);
      var holder = s.religiousHeads && s.religiousHeads[issuer.id];
      var headId = typeof holder === 'string' ? holder : holder && holder.id;
      return !!(headId && (s.chars && s.chars[headId]
        ? !s.chars[headId].dead : s.realms && s.realms[headId] &&
          s.realms[headId].alive));
    }
    return false;
  }
  function generation(s, issuer, readOffices) {
    if (issuer.kind === 'religious-institution') return FB.religiousInstitutionIssuerGeneration(s, issuer.id);
    if (issuer.kind === 'character') return issuer.id;
    if (Q.isRealmReference(issuer)) return FB.realmRulerGeneration(s, issuer.id);
    if (issuer.kind === 'county') {
      var rid = FB.settlementCountyHolder(s, issuer.id);
      return rid ? rid + ':' + FB.realmRulerGeneration(s, rid) : null;
    }
    if (issuer.kind === 'religious-office') {
      var offices = readOffices ? readOffices() : FB.religiousOffices(s), office = offices[issuer.id];
      if (!office) return null;
      if (office && office.head.succession === 'political_incumbent') {
        var effective = FB.religiousOfficeSnapshot(s, issuer.id, readOffices && offices);
        return effective ? effective.id : null;
      }
      var head = s.religiousHeads && s.religiousHeads[issuer.id];
      var headId = typeof head === 'string' ? head : head && head.id;
      if (headId && s.chars && s.chars[headId]) return headId;
      return headId ? headId + ':' + FB.realmRulerGeneration(s, headId) : null;
    }
    return issuer.kind === 'host' ? issuer.id : null;
  }
  function activeRecognition(s, row, readOffices) {
    // A pure list read may supply its definition getter. Standalone row reads
    // retain their own lifetime; holder and generation checks remain live.
    var offices;
    if (!readOffices) readOffices = function () { return offices || (offices = FB.religiousOffices(s)); };
    if (!row || row.status !== 'active' || row.endTurn !== null &&
        row.endTurn <= s.turn || !validIssuer(s, row.issuer, row.source, readOffices) ||
        !ref(s, row.subject)) return false;
    var def = FBDATA.legitimacySources[row.source];
    if (row.issuer.kind === 'religious-institution' && (!FB.religiousInstitutionRecognitionValid ||
        !FB.religiousInstitutionRecognitionValid(s, row))) return false;
    return !!def && (def.succession !== 'reaffirm' ||
      row.issuerGeneration === generation(s, row.issuer, readOffices));
  }
  function recognition(s, id) {
    for (var row of list(s, 'recognitions')) if (row.id === id) return row;
    return null;
  }
  Q.legitimacy = function (s, subject, place, sourceId) {
    return legitimacyRecords(s, subject, place, sourceId).map(copy);
  };
  var legitimacyTransaction = null, appointmentsPending = false;
  function legitimacyRecords(s, subject, place, sourceId) {
    if (!ref(s, subject)) return [];
    var at = place && scope(s, place), out = [], offices;
    if (place && !at) return out;
    function readOffices() { return offices || (offices = FB.religiousOffices(s)); }
    for (var row of list(s, 'recognitions')) {
      if (!same(row.subject, subject) || !activeRecognition(s, row, readOffices) ||
          sourceId && row.source !== sourceId ||
          at && row.scope && !same(row.scope, at)) continue;
      out.push(row);
    }
    return out;
  }
  /* The saved records behind Q.legitimacy, for readers in this file that neither
     change a record nor hand it out. A replaced query answers here as well. */
  var ownLegitimacy = Q.legitimacy;
  function readLegitimacy(s, subject, place, sourceId) {
    return (Q.legitimacy === ownLegitimacy ? legitimacyRecords : Q.legitimacy)(s, subject, place, sourceId);
  }
  function legitimacySnapshot(s) {
    var subjects = [], out = [];
    list(s,'recognitions').forEach(function (r) {
      if (subjects.some(function (v) {return same(v,r.subject);})) return;
      subjects.push(r.subject);out.push({subject:copy(r.subject),band:legitimacyBand(s,r.subject)});
    });
    return out;
  }
  /* Observe explicit owner writes, including succession and death. This is
     transient nesting protection, not another event or saved-state queue. */
  FB.withLegitimacyMoments = function (s,write) {
    if (legitimacyTransaction === s || !s || !s.player) return write();
    var previous = legitimacyTransaction, previousPending = appointmentsPending, before = legitimacySnapshot(s), result;
    legitimacyTransaction = s; appointmentsPending = false;
    try {
      result = write();
      // Absorption moves offices, people and territory in one outer succession transaction.
      if (appointmentsPending) settleAppointments(s);
    } finally {
      legitimacyTransaction = previous; appointmentsPending = previousPending;
    }
    list(s,'recognitions').forEach(function (r) {
      if (!before.some(function (v) {return same(v.subject,r.subject);}))
        before.push({subject:copy(r.subject),band:'none'});
    });
    before.forEach(function (v) {legitimacyMoment(s,v.subject,v.band);});
    return result;
  };
  function legitimacyBand(s,subject) {
    var sources = [];
    readLegitimacy(s,subject).forEach(function (r) {if (sources.indexOf(r.source) < 0) sources.push(r.source);});
    return sources.length > 1 ? 'multiple_sources' : sources.length ? 'single_source' : 'none';
  }
  function legitimacyMoment(s,subject,before) {
    if (legitimacyTransaction === s) return;
    var after = legitimacyBand(s,subject);
    if (before !== after) FB.publishEventMoment(s,'legitimacy_band_changed',{
      subjectId:subject.id,subjectKind:subject.kind,before:before,after:after});
  }
  function officeMoment(s,row,id) {
    FB.publishEventMoment(s,id,{officeId:row.officeId,institutionId:row.institutionId,
      holderId:row.holder.id,holderKind:row.holder.kind,appointmentId:row.id});
  }
  FB.authorityRecognize = function (s, terms) {
    terms = terms || {};
    var def = FBDATA.legitimacySources[terms.source];
    var subject = ref(s, terms.subject);
    var at = terms.scope ? scope(s, terms.scope) : null;
    if (!def || !subject || !validIssuer(s, terms.issuer, terms.source) ||
        terms.scope && !at || terms.endTurn !== undefined &&
        (!Number.isInteger(terms.endTurn) || terms.endTurn <= s.turn)) return null;
    for (var existing of list(s, 'recognitions')) if (existing.status === 'active' &&
        existing.source === terms.source && same(existing.issuer, terms.issuer) &&
        same(existing.subject, subject) &&
        ((!existing.scope && !at) || same(existing.scope, at))) return null;
    var beforeBand = legitimacyBand(s,subject);
    var row = { id:next(s, 'recognition-'), source:terms.source,
      issuer:copy(terms.issuer), issuerGeneration:generation(s, terms.issuer),
      subject:subject, scope:at, startTurn:s.turn,
      endTurn:terms.endTurn === undefined ? null : terms.endTurn,
      status:'active' };
    s.authority.recognitions.push(row);
    if (at && at.kind === 'county' &&
        def.countyRights === true) {
      var holder = FB.settlementCountyHolder(s, at.id);
      if (holder) for (var power of ['peace','revenue','consent']) {
        if (!Q.power(s, subject, power, { provinceId:at.id }).allowed) continue;
        var priorRight = list(s, 'rights').filter(function (r) {
          return r.status === 'active' && r.basis === 'recognition' && r.power === power &&
            r.scope.id === at.id && r.issuer.id === holder && same(r.beneficiary, subject);
        })[0];
        if (priorRight) {
          FB.authorityRecordCustom(s, priorRight.id, 'recognition', row.id);
          priorRight.basisRef = row.id;
        } else FB.authorityEstablishRight(s, { issuer:Q.realmReference(holder),
          beneficiary:subject, scope:at, power:power, basis:'recognition', basisRef:row.id });
      }
    }
    legitimacyMoment(s,subject,beforeBand);
    return copy(row);
  };
  FB.authorityRecognitionTransition = function (s, id, action) {
    var row = recognition(s, id);
    if (!row) return false;
    var beforeBand = legitimacyBand(s,row.subject);
    if (action === 'revoke' && row.status === 'active') row.status = 'revoked';
    else if (action === 'reaffirm' && row.status === 'active' &&
        validIssuer(s, row.issuer, row.source) && ref(s, row.subject) &&
        row.issuerGeneration !== generation(s, row.issuer))
      row.issuerGeneration = generation(s, row.issuer);
    else return false;
    row.changedTurn = s.turn;
    legitimacyMoment(s,row.subject,beforeBand);
    return true;
  };

  ['assignRealmRulerCharacter','advanceRealmSuccession','killChar','markRealmDead',
    'assignReligiousHead','vacateReligiousHeads','bindPoliticalReligiousHeads'].forEach(function (name) {
    var write = FB[name];
    if (!write) return;
    FB[name] = function (s) {
      var args = arguments;
      return FB.withLegitimacyMoments(s,function () {
        var living = name === 'killChar' && args[1] && !args[1].dead;
        var heads = name === 'bindPoliticalReligiousHeads' ? JSON.stringify(s.religiousHeads || {}) : null;
        var result = write.apply(FB,args);
        var changed = Array.isArray(result) ? result.length > 0 : !!result;
        if (changed || living && args[1].dead || heads !== null && heads !== JSON.stringify(s.religiousHeads || {})) {
          if (legitimacyTransaction === s) appointmentsPending = true;
          else settleAppointments(s);
        }
        return result;
      });
    };
  });
  function activeAppointment(s, row) {
    if (!row || row.status !== 'active' || row.endTurn !== null &&
        row.endTurn <= s.turn || !ref(s, row.holder) ||
        !actorExists(s, 'realm', row.institutionId)) return false;
    if (!within(s, row.institutionId, row.scope)) return false;
    var def = FBDATA.authorityOffices[row.officeId];
    if (row.publicTerms && (!FB.publicAppointmentEffective || !FB.publicAppointmentEffective(s, row))) return false;
    if (!def || def.succession === 'reaffirm' &&
        row.appointerGeneration !== FB.realmRulerGeneration(s, row.institutionId)) return false;
    if (row.recognitionId) {
      var recognized = recognition(s, row.recognitionId);
      if (!activeRecognition(s, recognized) ||
          !same(recognized.subject, row.holder) ||
          !Array.isArray(def.recognitionSources) ||
          def.recognitionSources.indexOf(recognized.source) < 0) return false;
    }
    if (FB.officeMandates && FB.officeMandates.suspension(s,row)) return false;
    return true;
  }
  function appointment(s, id) {
    for (var row of list(s, 'appointments')) if (row.id === id) return row;
    return null;
  }
  function within(s, rid, at) {
    if (at.kind === 'host') {
      var army = host(s, at.id);
      return !!army && (army.realm === rid || !FB.armiesHostile(s, army, {realm:rid}) && list(s, 'contracts').some(function (row) {
        return row.hostId === army.id && row.patronRealmId === rid &&
          row.federateRealmId === army.realm && activeContract(s, row);
      }));
    }
    if (at.kind === 'county') return FB.realmTerritory(s, rid).indexOf(at.id) >= 0;
    return Q.isRealmReference(at) && at.id === rid;
  }
  FB.authorityAppoint = function (s, terms) {
    terms = terms || {};
    var def = FBDATA.authorityOffices[terms.officeId];
    var grantor = ref(s, terms.appointer), holder = ref(s, terms.holder);
    var at = scope(s, terms.scope), rid = terms.institutionId;
    if (!def || !grantor || !Q.isRealmReference(grantor) || grantor.id !== rid ||
        def.mandate && (!holder || holder.kind !== 'character') ||
        !holder || !at || def.scopes.indexOf(at.kind) < 0 ||
        !within(s, rid, at) || terms.endTurn !== undefined &&
        (!Number.isInteger(terms.endTurn) || terms.endTurn <= s.turn) ||
        terms.recognitionId && (!activeRecognition(s, recognition(s, terms.recognitionId)) ||
          !same(recognition(s, terms.recognitionId).subject, holder) ||
          !Array.isArray(def.recognitionSources) ||
          def.recognitionSources.indexOf(recognition(s, terms.recognitionId).source) < 0)) return null;
    for (var prior of list(s, 'appointments')) {
      if (prior.institutionId === rid && prior.officeId === terms.officeId &&
          same(prior.scope, at) && ((activeAppointment(s, prior) || prior.mandate &&
            ['active','contested'].indexOf(prior.status) >= 0 && (prior.endTurn === null || prior.endTurn > s.turn)) && !terms.contested ||
            terms.contested && same(prior.holder, holder) &&
              ['active','contested'].indexOf(prior.status) >= 0)) return null;
    }
    var row = { id:next(s, 'appointment-'), officeId:terms.officeId,
      institutionId:rid, appointer:grantor,
      appointerGeneration:FB.realmRulerGeneration(s, rid),
      holder:holder, scope:at,
      recognitionId:terms.recognitionId || null, startTurn:s.turn,
      endTurn:terms.endTurn === undefined ? null : terms.endTurn,
      status:terms.contested ? 'contested' : 'active' };
    if (FB.officeMandates) FB.officeMandates.initialize(s,row);
    s.authority.appointments.push(row);
    if (row.status === 'active') officeMoment(s,row,'office_appointed');
    return copy(row);
  };
  FB.authorityAppointmentTransition = function (s, id, action) {
    var row = appointment(s, id);
    if (!row) return false;
    var beforeStatus = row.status;
    if (action === 'confirm' && row.status === 'contested' &&
        ref(s, row.holder) &&
        ref(s, row.appointer) && within(s, row.institutionId, row.scope) &&
        (row.endTurn === null || row.endTurn > s.turn) &&
        (!row.recognitionId ||
          activeRecognition(s, recognition(s, row.recognitionId))) &&
        !list(s, 'appointments').some(function (other) {
          return other.id !== row.id && other.officeId === row.officeId &&
            other.institutionId === row.institutionId && same(other.scope, row.scope) &&
            activeAppointment(s, other);
        })) {
      row.appointerGeneration = FB.realmRulerGeneration(s, row.institutionId);
      row.status = 'active';
    }
    else if (action === 'contest' && row.status === 'active') row.status = 'contested';
    else if (action === 'remove' && (row.status === 'active' || row.status === 'contested'))
      row.status = 'removed';
    else if (action === 'expire' && (row.status === 'active' || row.status === 'contested'))
      row.status = 'expired';
    else return false;
    row.changedTurn = s.turn;
    if (beforeStatus !== 'active' && row.status === 'active') officeMoment(s,row,'office_appointed');
    else if (beforeStatus === 'active' && row.status !== 'active') officeMoment(s,row,'office_lost');
    return true;
  };
  Q.offices = function (s, actor) {
    var out = priorOffices(s, actor);
    if (!ref(s, actor)) return out;
    for (var row of list(s, 'appointments')) if (same(row.holder, actor)) {
      out.push({ ref:{ kind:'office', institutionId:'authority:' + row.institutionId,
        officeId:row.officeId, source:'authority.appointments', holder:copy(row.holder),
        appointmentId:row.id }, holder:copy(row.holder), scope:copy(row.scope),
        status:activeAppointment(s, row) ? 'active' :
          row.status === 'active' && FBDATA.authorityOffices[row.officeId] &&
          (row.publicTerms ? row.publicTerms.confirmation : FBDATA.authorityOffices[row.officeId].succession) === 'reaffirm' &&
          row.appointerGeneration !== FB.realmRulerGeneration(s, row.institutionId)
            ? 'contested' : row.status === 'active' && FB.officeMandates && FB.officeMandates.suspension(s,row)
              ? 'suspended' : row.status === 'active' ? 'expired' : row.status,
        terms:copy(row) });
    }
    return out;
  };
  /* One appointment's status exactly as its holder's office list reports it,
     without building and copying every other office of that holder. */
  var authorityOffices = Q.offices;
  Q.appointmentStatus = function (s, row) {
    if (Q.offices !== authorityOffices || row.id === undefined) {
      var view = Q.offices(s, row.holder).filter(function (item) { return item.ref.appointmentId === row.id; })[0];
      return view ? view.status : 'expired';
    }
    if (!ref(s, row.holder)) return 'expired';
    for (var item of list(s, 'appointments')) if (item.id === row.id && same(item.holder, row.holder)) {
      return activeAppointment(s, item) ? 'active' :
        item.status === 'active' && FBDATA.authorityOffices[item.officeId] &&
        (item.publicTerms ? item.publicTerms.confirmation : FBDATA.authorityOffices[item.officeId].succession) === 'reaffirm' &&
        item.appointerGeneration !== FB.realmRulerGeneration(s, item.institutionId)
          ? 'contested' : item.status === 'active' && FB.officeMandates && FB.officeMandates.suspension(s,item)
            ? 'suspended' : item.status === 'active' ? 'expired' : item.status;
    }
    return 'expired';
  };
  var priorOffice = Q.office;
  Q.office = function (s, officeRef) {
    if (officeRef && officeRef.source === 'authority.appointments') {
      var row = appointment(s, officeRef.appointmentId);
      if (!row || !same(row.holder, officeRef.holder)) return null;
      for (var view of Q.offices(s, row.holder))
        if (view.ref.appointmentId === row.id) return view;
      return null;
    }
    return priorOffice(s, officeRef);
  };

  function activeContract(s, row) {
    return !!(row && row.status === 'active' && row.succession &&
      row.endTurn > s.turn &&
      (!row.recognitionId || activeRecognition(s, recognition(s, row.recognitionId))) &&
      actorExists(s, 'realm', row.patronRealmId) &&
      actorExists(s, 'realm', row.federateRealmId) &&
      row.succession.patron === FB.realmRulerGeneration(s, row.patronRealmId) &&
      row.succession.federate === FB.realmRulerGeneration(s, row.federateRealmId) &&
      (!row.hostId || (host(s, row.hostId) &&
        host(s, row.hostId).realm === row.federateRealmId)));
  }
  function contractReason(s, row) {
    if (row.status !== 'active') return row.status;
    if (row.endTurn <= s.turn) return 'term_ended';
    if (!Q.actor(s, Q.realmReference(row.patronRealmId)) ||
        !Q.actor(s, Q.realmReference(row.federateRealmId))) return 'party_lost';
    if (row.succession.patron !== FB.realmRulerGeneration(s, row.patronRealmId) ||
        row.succession.federate !== FB.realmRulerGeneration(s, row.federateRealmId))
      return 'ruler_succession';
    if (row.recognitionId && !activeRecognition(s, recognition(s, row.recognitionId)))
      return 'recognition_lost';
    if (row.hostId && (!host(s, row.hostId) ||
        host(s, row.hostId).realm !== row.federateRealmId)) return 'host_lost';
    return null;
  }
  function contractMoment(s,row,id) {
    FB.publishEventMoment(s,id,{contractId:row.id,patronRealmId:row.patronRealmId,
      federateRealmId:row.federateRealmId,hostId:row.hostId || null});
  }
  function contractNotice(s, row, reason, priorStatus) {
    row.changedTurn = s.turn; row.transitionReason = reason;
    if (row.status === 'breached') contractMoment(s,row,'federate_contract_breached');
    else if (row.status === 'expired' && priorStatus !== 'expired') contractMoment(s,row,'federate_contract_expired');
    var params = { patron:FB.realmNameParam(s, row.patronRealmId),
      federate:FB.realmNameParam(s, row.federateRealmId), amount:row.payPerSeason };
    if (reason === 'ruler_succession') FB.news(s, FB.msg('news.federate.succession',
      '📜 Service between {patron} and {federate} is suspended after a ruler’s succession. Both courts must consent again.', params));
    else if (reason === 'renewed') FB.news(s, FB.msg('news.federate.renewal',
      '📜 {patron} and {federate} review renewed service terms. Command resumes only after both courts consent.', params));
    else if (reason === 'breached' || reason === 'unpaid') FB.news(s, FB.msg('news.federate.breach',
      '⚠ Service between {patron} and {federate} is breached. The patron loses command of the federate host.', params));
    else FB.news(s, FB.msg('news.federate.expired',
      '📜 Service between {patron} and {federate} has ended. The patron no longer commands the federate host.', params));
  }
  function contract(s, id) {
    for (var row of list(s, 'contracts')) if (row.id === id) return row;
    return null;
  }
  Q.contract = function (s, id) {
    var row = contract(s, id);
    return row ? copy(Object.assign({}, row, { effective:activeContract(s, row),
      ineffectiveReason:contractReason(s, row) })) : null;
  };
  Q.contracts = function (s, rid) {
    return list(s, 'contracts').filter(function (row) {
      return row.patronRealmId === rid || row.federateRealmId === rid;
    }).map(function (row) { return Q.contract(s, row.id); });
  };
  FB.authorityRekeyContracts = function (s,from,to) {
    list(s,'contracts').forEach(function (row) {
      if (row.patronRealmId !== from && row.federateRealmId !== from) return;
      var other = row.patronRealmId === from ? row.federateRealmId : row.patronRealmId;
      if (other === to) {
        if (['active','offered'].indexOf(row.status) >= 0) FB.authorityContractTransition(s,row.id,'release',from);
        return;
      }
      if (row.patronRealmId === from) row.patronRealmId = to;
      else row.federateRealmId = to;
      if (own(row.approvals,from)) { row.approvals[to] = row.approvals[from]; delete row.approvals[from]; }
    });
  };
  FB.authorityRekeyInstitution = function (s,from,to) {
    function rekey(ref) { if (ref && Q.isRealmReference(ref) && ref.id === from) ref.id = to; }
    var a = records(s);
    if (!a) return;
    if (own(a.governments,from)) { a.governments[to] = a.governments[from]; delete a.governments[from]; }
    list(s,'appointments').forEach(function (r) {
      if (r.institutionId === from) r.institutionId = to;
      rekey(r.appointer); rekey(r.holder); rekey(r.scope);
      var m = r.mandate;
      if (m && m.claim && m.claim.status === 'succeeded' && m.claim.currentCourtId === from) m.claim.currentCourtId = to;
      if (m && m.proposal) rekey(m.proposal.target.scope);
    });
    list(s,'recognitions').forEach(function (r) { rekey(r.issuer); rekey(r.subject); rekey(r.scope); });
    list(s,'rights').forEach(function (r) { rekey(r.issuer); rekey(r.beneficiary); rekey(r.scope); });
    FB.authorityRekeyContracts(s,from,to);
    if (FB.treasuryRekeyPublicOwner) FB.treasuryRekeyPublicOwner(s,from,to);
    if (FB.governments) FB.governments.invalidate();
  };
  FB.eventStateReaders.register({id:'protagonist_office',system:'authority',
    args:{type:'object',fields:{kind:{type:'string',minLength:1,maxLength:80}}},
    read:function (s,a) {
      return Q.offices(s,{kind:'character',id:s.player.charId}).some(function (row) {
        return row.ref.officeId === a.kind && (row.status === 'active' || row.status === 'recorded');
      });
    }});
  FB.eventStateReaders.register({id:'legitimacy_band',system:'authority',
    args:{type:'object',fields:{band:{enum:['none','single_source','multiple_sources']},
      subject:{enum:['protagonist','moment'],optional:'absent'}}},
    read:function (s,a,ctx) {
      var sources = [];
      if (a.subject === 'moment' && (!ctx || ctx.subjectKind !== 'character' || ctx.subjectId !== s.player.charId)) return false;
      Q.legitimacy(s,{kind:'character',id:s.player.charId}).forEach(function (row) {
        if (sources.indexOf(row.source) < 0) sources.push(row.source);
      });
      return a.band === (sources.length > 1 ? 'multiple_sources' : sources.length ? 'single_source' : 'none');
    }});
  // Event selectors resolve existing canonical records only. A supplied context
  // identity is exact: disappearance never substitutes a different commission.
  var E = FB.officeEventReviews = {};
  E.court = function (s) { return FB.settlementCountyHolder(s,s.player.provinceId); };
  E.actor = function (s) { return {kind:'character',id:s.player.charId}; };
  E.officeField = {type:'string',ref:{table:'authorityOffices'},optional:'absent'};
  E.participantField = {value:'official',optional:'absent'};
  E.validParticipant = function (a,c) {
    return a.participant === undefined || c.runtime || !!(c.event && (c.event.participants || []).some(function (p) {
      return p.slot === a.participant && p.source === 'context' && p.required === true && !p.allowDead;
    }));
  };
  E.current = function (s,ctx) {
    return ctx.officeCourtId === E.court(s) && ctx.officeProvinceId === s.player.provinceId;
  };
  E.facts = function (s,cid,id) {
    var c = s.chars[cid];
    if (!c || c.dead) return null;
    var facts = {participants:{official:cid},officeCourtId:E.court(s),officeProvinceId:s.player.provinceId};
    if (id) facts.appointmentId = id;
    return facts;
  };
  E.holder = function (s,a,ctx) {
    var c = a.participant ? FB.eventParticipant(s,ctx,a.participant) : s.chars[s.player.charId];
    return c && !c.dead ? c.id : null;
  };
  E.rows = function (s,a,ctx,other) {
    var rid = E.court(s), cid = E.holder(s,a,ctx || {});
    return list(s,'appointments').filter(function (row) {
      var d = FBDATA.authorityOffices[row.officeId];
      return row.holder.kind === 'character' && (other ? row.holder.id !== s.player.charId : cid && row.holder.id === cid) && row.institutionId === rid &&
        (!a.officeId || row.officeId === a.officeId) && (!ctx || ctx.appointmentId === undefined || row.id === ctx.appointmentId) &&
        d && (d.powers.indexOf('peace') >= 0 || d.powers.indexOf('revenue') >= 0) && d.powers.indexOf('ban') < 0 &&
        (row.scope.kind === 'realm' || row.scope.kind === 'county' && row.scope.id === s.player.provinceId);
    });
  };
  E.status = function (s,row) {
    if (row.publicTerms) {
      var projected = FB.publicOfficeRows(s,row.institutionId).filter(function (r) {return r.id === row.id;})[0];
      return projected && projected.status;
    }
    return Q.appointmentStatus(s,row);
  };
  E.transitionQuote = function (s,a,ctx) {
    if (!E.current(s,ctx)) return null;
    var row = E.rows(s,a,ctx).filter(function (r) {
      return ['active','contested','suspended'].indexOf(E.status(s,r)) >= 0;
    })[0];
    if (row && ctx.participants.official !== row.holder.id) return null;
    if (row && row.publicTerms && !FB.systemEnabled(s,'public_offices',{realm:row.institutionId,standing:true})) return null;
    return !row ? null : row.publicTerms ? FB.publicOfficeQuote(s,E.actor(s),row.id,a.action) :
      FB.officeTransitionQuote(s,E.actor(s),row.id,a.action);
  };
  E.details = function (s,a,q) {
    var input = q.input || q.terms, row = q.id && appointment(s,q.id);
    var officeId = input && input.officeId || row && row.officeId;
    var rid = input && input.institutionId || row && row.institutionId;
    var at = input && input.scope || row && row.scope;
    var holderId = input && (input.holderId || input.holder && input.holder.id) || row && row.holder.id;
    var person = holderId && s.chars[holderId];
    return [FB.T('Office: {office}. Court: {court}. Scope: {scope}.',{
      office:FB.officeText(s,officeId,'name'),court:s.realms[rid] && s.realms[rid].name || '',
      scope:at && at.kind === 'county' ? FB.world.byId[at.id].name : s.realms[rid] && s.realms[rid].name || ''}),
      input ? FB.T('Applicant: {person}.',{person:person ? FB.fullName(person) : FB.T('Unavailable person')}) :
        FB.T('Officeholder: {person}.',{person:person ? FB.fullName(person) : FB.T('Unavailable person')}),
      FB.officeText(s,officeId,'desc'),
      FB.T('Payment on confirmation: {money:cost}.',{cost:q.cost || 0}),
      q.action === 'remove' ? FB.T('Removal ends this commission’s public powers and future pay. Private property and recoverable arrears remain.') :
        q.action === 'confirm' ? FB.T('Reaffirm the same holder and scope under the current court. This does not erase arrears or extend the original term.') :
          FB.T('Existing sources, service obligations and private property keep their own terms.'),
      q.reason || FB.T('This decision changes only the reviewed commission. Private property and hereditary titles remain separate.')];
  };
  E.report = function (s,a,q) {
    var cost = q.terms && q.actor.kind === 'character' && q.actor.id === s.player.charId ? q.cost : 0;
    return (cost ? [{type:'gold',amount:-cost}] : []).concat([{type:'system',system:'story'}]);
  };
  FB.eventStateReaders.register({id:'civil_office',system:'authority',
    args:{type:'object',fields:{status:{enum:['active','contested','ended','none']},officeId:E.officeField}},
    read:function (s,a) {
      var offices = E.rows(s,a,{});
      if (a.status === 'none') return !offices.some(function (r) {
        return ['active','contested','suspended'].indexOf(E.status(s,r)) >= 0;
      });
      return offices.some(function (r) {
        var status = E.status(s,r);
        return a.status === 'ended' ? ['removed','expired'].indexOf(status) >= 0 : status === a.status;
      });
    }});
  FB.eventReviews.register('office_appointment',{
    owner:'authority',args:{type:'object',fields:{action:{enum:['confirm','remove']},
      officeId:E.officeField,participant:E.participantField},test:E.validParticipant},
    partySlots:{official:true},
    bind:function (s,a,ctx) {
      var row = E.rows(s,a,ctx,!!a.participant).filter(function (r) {
        return ['active','contested','suspended'].indexOf(E.status(s,r)) >= 0;
      })[0];
      return row ? E.facts(s,row.holder.id,row.id) : null;
    },
    quote:E.transitionQuote,
    apply:function (s,a,q) {
      var row = appointment(s,q.id);
      return row && row.publicTerms ? FB.publicOfficeApply(s,q) : FB.officeTransition(s,q);
    },details:E.details,report:E.report
  });
  FB.eventReviews.register('office_petition',{
    owner:'authority',args:{type:'object',fields:{officeId:E.officeField},test:function (a,c) {
      if (a.officeId === undefined) return true;
      var d = (c.data || FBDATA).authorityOffices[a.officeId];
      return !!(d && d.appointment && d.scopes.indexOf('county') >= 0 && d.powers.indexOf('peace') >= 0 && d.powers.indexOf('ban') < 0);
    }},
    partySlots:{official:true},
    bind:function (s) {return E.facts(s,s.player.charId);},
    quote:function (s,a,ctx) {
      if (!E.current(s,ctx) || ctx.participants.official !== s.player.charId) return null;
      var rid = E.court(s), profile = FB.administrationProfile(s,rid), pid = s.player.provinceId;
      var officeId = a.officeId || (profile ? profile.governor : officeCatalogue(s,rid).filter(function (id) {
        var d = FBDATA.authorityOffices[id];
        return d.appointment && d.scopes.indexOf('county') >= 0 && d.powers.indexOf('peace') >= 0 && d.powers.indexOf('ban') < 0;
      })[0]);
      if (!officeId || profile && !FB.systemEnabled(s,'public_offices',{realm:rid})) return null;
      var def = FBDATA.authorityOffices[officeId];
      if (!def || !def.appointment || def.scopes.indexOf('county') < 0 ||
          def.powers.indexOf('peace') < 0 || def.powers.indexOf('ban') >= 0) return null;
      return profile ? FB.publicAppointmentQuote(s,E.actor(s),{institutionId:rid,officeId:officeId,
        holderId:s.player.charId,provinceId:pid,scope:{kind:'county',id:pid}}) :
        FB.officeAppointmentQuote(s,E.actor(s),{institutionId:rid,officeId:officeId,
          holder:E.actor(s),scope:{kind:'county',id:pid}});
    },
    apply:function (s,a,q) {return q.input ? FB.publicAppoint(s,q) : FB.officeSeekAppointment(s,q);},
    details:function (s,a,q) {
      var lines = E.details(s,a,q), input = q.input || q.terms, d = FBDATA.authorityOffices[input.officeId];
      if (d.appointment) lines.push(FB.T('Qualification: {skill} {minimum}; retained prestige {prestige}.',{
        skill:FB.T(FB.SKILL_NAMES[d.appointment.skill]),minimum:d.appointment.minimum,prestige:d.appointment.prestige}));
      lines.push(q.input ? FB.T('The public treasury pays the appointment fee; salary and service use the existing source receipts.') :
        FB.T('The applicant pays the registration fee once. This is a scoped appointment, not a grant of land.'));
      if (q.endTurn !== null) lines.push(FB.T('Appointment ends in {days} days.',{days:Math.max(0,q.endTurn-s.turn)}));
      return lines;
    },report:E.report
  });
  Q.contractQuote = function (s, terms) {
    terms = terms || {};
    var patron = Q.actor(s, Q.realmReference(terms.patronRealmId));
    var federate = Q.actor(s, Q.realmReference(terms.federateRealmId));
    var army = terms.hostId ? host(s, terms.hostId) : null;
    var acknowledged = terms.recognitionId ? recognition(s, terms.recognitionId) : null;
    var definition = terms.templateId && FBDATA.federateContractTerms[terms.templateId];
    var valid = !!(patron && federate && patron.realmId !== federate.realmId &&
      (!terms.templateId || definition &&
        (definition.service !== 'host' || army) &&
        (definition.service !== 'none' || !terms.hostId) &&
        (definition.land !== 'none' ||
          !(terms.settlementCountyIds && terms.settlementCountyIds.length ||
            terms.settlementAwards && terms.settlementAwards.length)) &&
        (definition.recognition !== 'none' || !terms.recognitionId) &&
        (definition.recognition !== 'required' || acknowledged)) &&
      (!terms.recognitionId || acknowledged && activeRecognition(s, acknowledged) &&
        FBDATA.legitimacySources[acknowledged.source].mandate === 'court' &&
        same(acknowledged.issuer, Q.realmReference(patron.realmId)) &&
        same(acknowledged.subject, Q.realmReference(federate.realmId)) &&
        (!acknowledged.scope ||
          same(acknowledged.scope, Q.realmReference(federate.realmId)))) &&
      Number.isFinite(terms.payPerSeason) && terms.payPerSeason >= 0 &&
      (terms.initialPay === undefined || Number.isFinite(terms.initialPay) && terms.initialPay >= 0) &&
      (!(terms.payPerSeason || terms.initialPay) ||
        FB.treasuryCounterparty(s, patron.realmId) &&
        FB.treasuryCounterparty(s, federate.realmId)) &&
      Number.isInteger(terms.endTurn) && terms.endTurn > s.turn &&
      (!terms.hostId || army && army.realm === federate.realmId) &&
      (!terms.settlementCountyIds || Array.isArray(terms.settlementCountyIds) &&
        terms.settlementCountyIds.every(function (pid) {
          return scope(s, { kind:'county', id:pid }) &&
            (s.owner[pid] === FB.topRealm(s, patron.realmId) ||
              terms.id && contract(s, terms.id) === terms &&
              (terms.fulfilledCountyIds || []).indexOf(pid) >= 0);
        })) &&
      (!terms.settlementAwards || Array.isArray(terms.settlementAwards) &&
        terms.settlementAwards.every(function (award, index) {
          if (!award || terms.settlementAwards.some(function (other, otherIndex) {
            return otherIndex < index && other &&
              other.provinceId === award.provinceId &&
              other.settlement === award.settlement;
          })) return false;
          return award && terms.id && contract(s, terms.id) === terms &&
            award.fulfilled ||
            award && FB.settlementGrantQuote(s, award.provinceId,
            award.settlement, award.recipientId, patron.realmId);
        })));
    return { allowed:valid, reason:valid ? null : 'invalid_contract',
      requiredConsents:valid ? [patron.realmId, federate.realmId] : [] };
  };
  FB.authorityOfferContract = function (s, terms) {
    if (!terms || terms.id || !Q.contractQuote(s, terms).allowed || terms.hostId &&
        list(s, 'contracts').some(function (row) {
          return row.hostId === terms.hostId &&
            (row.status === 'offered' && Q.contractQuote(s, row).allowed ||
              activeContract(s, row));
        })) return null;
    var row = { id:next(s, 'federate-'), patronRealmId:terms.patronRealmId,
      federateRealmId:terms.federateRealmId, hostId:terms.hostId || null,
      recognitionId:terms.recognitionId || null,
      payPerSeason:terms.payPerSeason, endTurn:terms.endTurn,
      settlementCountyIds:(terms.settlementCountyIds || []).slice(),
      settlementAwards:(terms.settlementAwards || []).map(function (award) {
        return { provinceId:award.provinceId, settlement:award.settlement,
          recipientId:award.recipientId, fulfilled:false };
      }),
      approvals:{}, status:'offered', startTurn:null,
      paidThroughPeriod:Math.floor(s.turn / 90), serviceThroughPeriod:Math.floor(s.turn / 90),
      succession:{
        patron:FB.realmRulerGeneration(s, terms.patronRealmId),
        federate:FB.realmRulerGeneration(s, terms.federateRealmId)
      } };
    if (terms.templateId) row.templateId = terms.templateId;
    if (terms.initialPay) row.initialPay = terms.initialPay;
    s.authority.contracts.push(row);
    return copy(row);
  };
  Q.contractAwardQuote = function (s, id, index) {
    var row = contract(s, id);
    var award = row && row.settlementAwards && row.settlementAwards[index];
    return activeContract(s, row) && award && !award.fulfilled
      ? FB.settlementGrantQuote(s, award.provinceId, award.settlement,
          award.recipientId, row.patronRealmId, {contractId:id,awardIndex:index}) : null;
  };
  FB.authorityFulfillContractAward = function (s, id, index, reviewed) {
    var row = contract(s, id), award = row && row.settlementAwards && row.settlementAwards[index];
    var current = Q.contractAwardQuote(s, id, index);
    if (!award || !current || !reviewed ||
        JSON.stringify(current) !== JSON.stringify(reviewed) ||
        !FB.confirmSettlementGrant(s, reviewed)) return false;
    award.fulfilled = true; award.fulfilledTurn = s.turn;
    return true;
  };
  FB.authorityConsentContract = function (s, id, rid, publicPayer) {
    var row = contract(s, id);
    if (!row || row.status !== 'offered' ||
        rid !== row.patronRealmId && rid !== row.federateRealmId ||
        row.succession.patron !== FB.realmRulerGeneration(s, row.patronRealmId) ||
        row.succession.federate !== FB.realmRulerGeneration(s, row.federateRealmId) ||
        !Q.contractQuote(s, row).allowed || own(row.approvals, rid)) return false;
    var other = rid === row.patronRealmId ? row.federateRealmId : row.patronRealmId,
      usePublic = row.publicPayer || publicPayer === true && rid === row.patronRealmId;
    if (row.approvals[other] === FB.realmRulerGeneration(s, other) &&
        row.initialPay && row.initialPaidTurn === undefined) {
      if (FB.mobile && !FB.mobile.receiptCapacity(s,row.federateRealmId)) return false;
      if (!(usePublic ? FB.treasuryFundingTransfer(s,{kind:'public',realmId:row.patronRealmId},row.federateRealmId,row.initialPay) :
          FB.treasuryTransfer(s, row.patronRealmId, row.federateRealmId, row.initialPay))) return false;
      row.initialPaidTurn = s.turn;
      if (FB.mobile) FB.mobile.recordReceipt(s,row.federateRealmId,'service_initial',row.id,row.initialPay,0);
      FB.news(s, FB.msg('news.federate.initial_payment',
        '💰 {patron} pays {money:amount} to equip {federate} for the agreed service.',
        { patron:FB.realmNameParam(s, row.patronRealmId),
          federate:FB.realmNameParam(s, row.federateRealmId), amount:row.initialPay }));
    }
    if (usePublic) row.publicPayer = true;
    row.approvals[rid] = FB.realmRulerGeneration(s, rid);
    if (row.approvals[row.patronRealmId] === row.succession.patron &&
        row.approvals[row.federateRealmId] === row.succession.federate) {
      row.status = 'active'; row.startTurn = s.turn;
      contractMoment(s,row,'federate_contract_signed');
    }
    return true;
  };
  FB.authorityContractTransition = function (s, id, action, rid, endTurn) {
    var row = contract(s, id);
    var priorStatus = row && row.status;
    if (!row || rid !== row.patronRealmId && rid !== row.federateRealmId ||
        !Q.actor(s, Q.realmReference(rid))) return false;
    if (action === 'breach' && (row.status === 'active' || row.status === 'offered'))
      row.status = 'breached';
    else if (action === 'release' && ['active','offered','expired'].indexOf(row.status) >= 0 &&
        row.transitionReason !== 'service_released') row.status = 'expired';
    else if (action === 'renew' &&
        ['active','expired','breached'].indexOf(row.status) >= 0 &&
        Number.isInteger(endTurn) && endTurn > Math.max(s.turn, row.endTurn) &&
        Q.contractQuote(s, Object.assign({}, row, { endTurn:endTurn,
          settlementAwards:row.settlementAwards.filter(function (award) {
            return !award.fulfilled;
          }), settlementCountyIds:row.settlementCountyIds.filter(function (pid) {
            return (row.fulfilledCountyIds || []).indexOf(pid) < 0;
          }) })).allowed) {
      row.status = 'offered'; row.endTurn = endTurn; row.approvals = {};
      row.succession.patron = FB.realmRulerGeneration(s, row.patronRealmId);
      row.succession.federate = FB.realmRulerGeneration(s, row.federateRealmId);
    } else return false;
    contractNotice(s, row, action === 'renew' ? 'renewed' : action === 'release' ? 'service_released' : 'breached',priorStatus);
    return true;
  };

  function right(s, id) {
    for (var row of list(s, 'rights')) if (row.id === id) return row;
    return null;
  }
  function activeRight(s, row) {
    return !!(row && row.status === 'active' && row.strength >= 50 &&
      ref(s, row.beneficiary) && scope(s, row.scope));
  }
  Q.rights = function (s, actor) {
    return list(s, 'rights').filter(function (row) {
      return same(row.beneficiary, actor);
    }).map(function (row) { return rightView(s, row); });
  };
  function rightView(s, row) {
    return copy(Object.assign({}, row, { effective:activeRight(s, row) }));
  }
  /* Recovery of county jurisdiction, independent of revenue or appointments.
     Return detached evidence so a war quote can revalidate the exact right. */
  Q.territorialClaims = function (s, actor, provinceId) {
    if (!ref(s, actor)) return [];
    return list(s, 'rights').filter(function (row) {
      return same(row.beneficiary, actor) && row.power === 'peace' && activeRight(s, row) &&
        row.scope.kind === 'county' && (!provinceId || row.scope.id === provinceId);
    }).map(function (row) { return rightView(s, row); });
  };
  FB.authorityEstablishRight = function (s, terms) {
    terms = terms || {};
    var issuer = ref(s, terms.issuer), beneficiary = ref(s, terms.beneficiary);
    var at = scope(s, terms.scope);
    if (!issuer || !Q.isRealmReference(issuer) || !beneficiary || !at ||
        at.kind !== 'county' || !FBDATA.customaryBases[terms.basis] ||
        ['peace','revenue','consent'].indexOf(terms.power) < 0 ||
        !within(s, issuer.id, at)) return null;
    var held = Q.isRealmReference(beneficiary)
      ? FB.settlementCountyHolder(s, at.id) === beneficiary.id
      : FB.holdsSettlementInCounty(s, beneficiary, at.id);
    var proof = recognition(s, terms.basisRef);
    if ((terms.basis === 'possession' && !held) ||
        (terms.basis === 'tenure' && !held &&
          (typeof terms.basisRef !== 'string' || !terms.basisRef)) ||
        (terms.basis === 'judgment' &&
          (typeof terms.basisRef !== 'string' || !terms.basisRef)) ||
        (terms.basis === 'recognition' &&
          (!activeRecognition(s, proof) || !same(proof.subject, beneficiary) ||
            proof.scope && !same(proof.scope, at)))) return null;
    for (var prior of list(s, 'rights')) if (prior.status === 'active' &&
        same(prior.issuer, issuer) && same(prior.beneficiary, beneficiary) &&
        same(prior.scope, at) && prior.power === terms.power &&
        prior.basis === terms.basis) return null;
    var row = { id:next(s, 'custom-'), issuer:issuer, beneficiary:beneficiary,
      scope:at, power:terms.power, basis:terms.basis,
      basisRef:terms.basisRef || null, status:'active',
      strength:50, startTurn:s.turn, history:[{ turn:s.turn, event:'established' }] };
    s.authority.rights.push(row);
    return copy(row);
  };
  FB.authorityRecordCustom = function (s, id, event, evidence) {
    var row = right(s, id);
    var changes = { tenure:10, judgment:15, recognition:15, possession:10,
      disputed:-15, abandoned:-25 };
    if (!row || row.status !== 'active' || !own(changes, event)) return false;
    if ((event === 'tenure' || event === 'judgment') &&
        (typeof evidence !== 'string' || !evidence)) return false;
    if (event === 'possession' &&
        !(Q.isRealmReference(row.beneficiary)
          ? FB.settlementCountyHolder(s, row.scope.id) === row.beneficiary.id
          : FB.holdsSettlementInCounty(s, row.beneficiary, row.scope.id))) return false;
    if (event === 'recognition') {
      var proof = recognition(s, evidence);
      if (!activeRecognition(s, proof) || !same(proof.subject, row.beneficiary) ||
          proof.scope && !same(proof.scope, row.scope)) return false;
    }
    if (row.history.some(function (past) {
      return past.event === event && (evidence
        ? past.evidence === evidence &&
          (event !== 'recognition' || past.year === s.date.year)
        : past.turn === s.turn);
    })) return false;
    row.strength = Math.max(0, Math.min(100, row.strength + changes[event]));
    row.history.push({ turn:s.turn, year:s.date.year,
      event:event, evidence:evidence || null });
    if (!row.strength) row.status = 'lapsed';
    return true;
  };
  FB.authorityRevokeRight = function (s, id, issuer) {
    var row = right(s, id);
    if (!row || row.status !== 'active' || !ref(s, issuer) ||
        !same(row.issuer, issuer)) return false;
    row.status = 'revoked'; row.history.push({ turn:s.turn, event:'revoked' });
    return true;
  };
  FB.authorityJudgment = function (s, beneficiary, pid, evidence) {
    var issuer = Q.realmReference(FB.settlementCountyHolder(s, pid));
    if (!ref(s, issuer) || !ref(s, beneficiary) || !scope(s, { kind:'county', id:pid }) ||
        !Q.power(s, beneficiary, 'peace', { provinceId:pid }).allowed) return false;
    var existing = list(s, 'rights').filter(function (row) {
      return row.status === 'active' && row.basis === 'judgment' && row.power === 'peace' &&
        row.scope.id === pid && same(row.beneficiary, beneficiary) && same(row.issuer, issuer);
    })[0];
    if (existing) return existing.basisRef !== evidence &&
      FB.authorityRecordCustom(s, existing.id, 'judgment', evidence);
    return !!FB.authorityEstablishRight(s, { issuer:issuer, beneficiary:beneficiary,
      scope:{ kind:'county', id:pid }, power:'peace', basis:'judgment', basisRef:evidence });
  };

  function basis(kind, id) {
    return { allowed:true, reason:null, basis:[{ kind:kind, id:id }], consents:[] };
  }
  function denied(reason) {
    return { allowed:false, reason:reason, basis:[], consents:[] };
  }
  Q.grantedCounties = function (s, actor, power) {
    if (!ref(s, actor) || ['peace','revenue','consent'].indexOf(power) < 0) return [];
    var out = [];
    for (var office of list(s, 'appointments')) {
      var def = FBDATA.authorityOffices[office.officeId];
      if (same(office.holder, actor) && def && def.powers.indexOf(power) >= 0 && activeAppointment(s, office)) {
        var counties = Q.isRealmReference(office.scope) ? FB.realmTerritory(s, office.scope.id) :
          office.scope.kind === 'county' ? [office.scope.id] : [];
        for (var pid of counties) if (out.indexOf(pid) < 0) out.push(pid);
      }
    }
    for (var custom of list(s, 'rights')) if (same(custom.beneficiary, actor) &&
        custom.power === power && activeRight(s, custom) &&
        out.indexOf(custom.scope.id) < 0) out.push(custom.scope.id);
    return out.sort();
  };
  Q.power = function (s, actor, power, context) {
    var a = ref(s, actor);
    if (!a || ['ban','peace','revenue','consent'].indexOf(power) < 0)
      return denied('invalid_actor');
    context = context || {};
    if (power === 'revenue' && context.contractId) {
      var obligation = contract(s, context.contractId);
      return obligation && activeContract(s, obligation) &&
        Q.isRealmReference(a) && a.id === obligation.federateRealmId
        ? basis('federate_pay', obligation.id) : denied('no_contract_receipt');
    }
    var at = power === 'ban'
      ? scope(s, { kind:'host', id:context.hostId })
      : scope(s, { kind:'county', id:context.provinceId });
    if (!at) return denied('missing_scope');
    if (power === 'ban' && FB.officeMandates) {
      if (FB.officeMandates.contestedCommand(s,a,at.id)) return basis('office_dispute',at.id);
      for (var mandate of list(s,'appointments')) if (same(mandate.holder,a) &&
          FB.officeMandates.command(s,mandate,at.id)) return basis('appointment',mandate.id);
    }
    if (power === 'consent' && !Q.civicConsent(s, at.id).allowed)
      return denied('community_opposition');
    for (var office of list(s, 'appointments')) {
      var def = FBDATA.authorityOffices[office.officeId];
      if (same(office.holder, a) && (same(office.scope, at) ||
          at.kind === 'county' && Q.isRealmReference(office.scope) &&
            FB.realmTerritory(s, office.scope.id).indexOf(at.id) >= 0) &&
          def && def.powers.indexOf(power) >= 0 && activeAppointment(s, office))
        return basis('appointment', office.id);
    }
    for (var custom of list(s, 'rights')) if (same(custom.beneficiary, a) &&
        same(custom.scope, at) && custom.power === power && activeRight(s, custom))
      return basis('custom', custom.id);
    if (power === 'ban') {
      var army = host(s, at.id);
      if (Q.isRealmReference(a) && army.realm === a.id ||
          a.kind === 'character' && a.id === s.player.charId &&
          army.realm === 'player') return basis('territory', army.realm);
      if (a.kind === 'character' && a.id === s.player.charId) {
        var commission = FB.activeMilitaryCommand(s);
        if (commission && army.realm === commission.sovereignRealmId &&
            (commission.hostId === army.id ||
              !commission.hostId && FB.hostOf(s, army.realm) === army))
          return basis('legacy_command', army.id);
      }
      for (var agreement of list(s, 'contracts')) if (activeContract(s, agreement) &&
          agreement.hostId === army.id && Q.isRealmReference(a) &&
          a.id === agreement.patronRealmId)
        return basis('federate_service', agreement.id);
      return denied('no_command');
    }
    var pid = at.id, rid = Q.isRealmReference(a) ? a.id :
      a.id === s.player.charId ? (FB.station.rulesRealm(s.player, s) ? 'player' : null) :
      FB.realmIdForRulerCharacter(s, s.chars[a.id]);
    if (power === 'peace') {
      if (a.kind === 'character' && a.id === s.player.charId &&
          FB.station.mayAdministerJustice(s.player, s) && FB.governanceEligible(s) &&
          (rid && FB.realmTerritory(s, rid).indexOf(pid) >= 0 ||
            !rid && s.player.provinceId === pid))
        return basis('territory', rid || 'barony:' + pid);
      if (rid && s.realms[rid] && FB.realmRank.isTerritorial(s.realms[rid], s) &&
          FB.realmTerritory(s, rid).indexOf(pid) >= 0)
        return basis('territory', rid);
      if (a.kind === 'character' && s.chars[a.id].role === 'lord' &&
          FB.characterResidence(s, s.chars[a.id]) === pid)
        return basis('local_lord', pid);
    } else if (power === 'revenue') {
      if (rid && FB.settlementCountyHolder(s, pid) === rid)
        return basis('direct_receipt', rid);
    } else if (power === 'consent') {
      var government = rid && FB.governments.forRealm(s, rid);
      var consent = government && government.use.consent;
      if (consent && consent.local(s, rid, { provinceId:pid }) &&
          FB.realmTerritory(s, rid).indexOf(pid) >= 0)
        return basis('territorial_consent', rid);
    }
    return denied('no_' + power);
  };
  Q.renderQuote = function (s, actor, terms) {
    terms = terms || {};
    var collector = ref(s, actor), payer =
      terms.payerRealmId === 'player' && s.player
        ? Q.realmReference('player')
        : ref(s, Q.realmReference(terms.payerRealmId));
    var permission = collector && Q.power(s, collector, 'revenue',
      { provinceId:terms.provinceId });
    var basisRow = permission && permission.allowed && permission.basis[0];
    var payee = null;
    if (basisRow && basisRow.kind === 'appointment') {
      var office = appointment(s, basisRow.id);
      payee = office && office.institutionId;
    } else if (basisRow && basisRow.kind === 'custom' &&
        Q.isRealmReference(collector)) payee = collector.id;
    else if (basisRow && basisRow.kind === 'direct_receipt' &&
        Q.isRealmReference(collector)) payee = collector.id;
    var existing = list(s, 'receipts').some(function (row) {
      return row.obligationId === terms.obligationId;
    });
    if (!payer || !payee || payer.id === payee ||
        !FB.treasuryCounterparty(s, payer.id) ||
        !FB.treasuryCounterparty(s, payee) ||
        !Number.isFinite(terms.amount) || terms.amount <= 0 ||
        typeof terms.obligationId !== 'string' || !terms.obligationId ||
        existing || (payer.id === 'player'
          ? Math.max(0, Number(s.player.gold) || 0)
          : FB.treasuryAvailable(s, payer.id)) < terms.amount)
      return null;
    return { collector:collector, payerRealmId:payer.id,
      beneficiaryRealmId:payee, provinceId:terms.provinceId,
      amount:terms.amount, obligationId:terms.obligationId,
      basis:copy(basisRow), payerGeneration:FB.realmRulerGeneration(s, payer.id),
      beneficiaryGeneration:FB.realmRulerGeneration(s, payee) };
  };
  FB.authorityCollectRender = function (s, reviewed) {
    if (!reviewed) return false;
    var current = Q.renderQuote(s, reviewed.collector, reviewed);
    if (!current || JSON.stringify(current) !== JSON.stringify(reviewed) ||
        !FB.treasuryTransfer(s, reviewed.payerRealmId,
          reviewed.beneficiaryRealmId, reviewed.amount)) return false;
    ensure(s).receipts.push({ id:next(s, 'render-'),
      obligationId:reviewed.obligationId, payerRealmId:reviewed.payerRealmId,
      beneficiaryRealmId:reviewed.beneficiaryRealmId,
      provinceId:reviewed.provinceId, amount:reviewed.amount, turn:s.turn });
    return true;
  };
  Q.consent = function (s, actor, operation, context) {
    var a = ref(s, actor);
    if (!a) return denied('invalid_actor');
    if (operation === 'federate_contract') {
      var row = contract(s, context && context.contractId);
      if (!row || !Q.isRealmReference(a) ||
          a.id !== row.patronRealmId && a.id !== row.federateRealmId)
        return denied('missing_contract');
      return row ? { allowed:activeContract(s, row), reason:row.status,
        required:[row.patronRealmId, row.federateRealmId],
        approvals:copy(row.approvals) } : denied('missing_contract');
    }
    if (operation === 'extraordinary_tax' && Q.isRealmReference(a) &&
        a.id === 'player') {
      var needed = !!(FB.councilActive(s) && s.council &&
        FB.effectiveCrownAuthority(s) < (FBDATA.balance.councilConsentBelow || 35));
      return { allowed:!needed, reason:needed ? 'council_consent' : null,
        required:needed ? ['council:player'] : [], approvals:{} };
    }
    return denied('unsupported_operation');
  };
  Q.permission = function (s, actor, operation, context) {
    if (operation === 'grant_settlement') {
      var agreement = Q.consent(s, actor, 'grant', context);
      return agreement.allowed ? priorPermission(s, actor, operation, context) : agreement;
    }
    if (operation === 'collect_service_pay' &&
        (!context || !context.contractId) || operation === 'collect_render' &&
        (!context || !context.provinceId || context.contractId))
      return denied('missing_scope');
    var powers = { command_host:'ban', arrest:'peace', judge:'peace',
      collect_render:'revenue', collect_service_pay:'revenue',
      civic_agreement:'consent' };
    return own(powers, operation)
      ? Q.power(s, actor, powers[operation], context)
      : denied('unsupported_operation');
  };

  /* Public court decisions. Quotes are detached and never create people,
     recognition, authority arrays or RNG state. All clients commit through
     the existing appointment and recognition transactions. */
  FB.officeText = function (s, id, field) {
    var def = FBDATA.authorityOffices[id];
    return def && def[field] ? FB.dataText(s, s.player.charId,
      'authorityOffice', id, def, field, {}) : FB.T('Imperial office');
  };
  FB.legitimacySourceName = function (s, id) {
    return FB.dataText(s, s.player.charId, 'legitimacySource', id,
      FBDATA.legitimacySources[id], 'name', {});
  };
  FB.courtOfficeSystemEnabled = function (s, rid) {
    if (!s || !s.realms || !s.realms[rid]) return false;
    return FB.administrationProfile && FB.administrationProfile(s,rid) ? FB.publicOfficeSystemEnabled(s,rid) :
      FB.systemEnabled(s, 'roman_offices', { realm:rid });
  };
  function officeCatalogue(s, rid) {
    if (s.realms[rid] && s.realms[rid].rebelFaction) return [];
    // the living realm's form itself, read in place: no caller changes the list
    var formId = Q.governmentFormId(s, Q.realmReference(rid));
    var offices = formId && FBDATA.governmentForms[formId].officeCatalogue;
    if (!offices || !offices.length) return [];
    // Profile-owned commissions use publicAppointmentQuote/publicAppoint,
    // including their dated catalogue, source, remuneration and continuity.
    // The legacy petition path cannot grant a commission without those terms.
    if (FB.administrationProfile && FB.administrationProfile(s, rid)) return [];
    return FB.courtOfficeSystemEnabled(s,rid) ? offices : [];
  }
  FB.officeCourts = function (s) {
    return Object.keys(s.realms).sort().map(function (rid) {
      return { id:rid, offices:officeCatalogue(s, rid).slice() };
    }).filter(function (court) { return court.offices.length; });
  };
  FB.officeScopes = function (s, rid, officeId) {
    var def = FBDATA.authorityOffices[officeId];
    if (!def || officeCatalogue(s, rid).indexOf(officeId) < 0) return [];
    var out = [];
    if (def.scopes.indexOf('realm') >= 0) out.push(Q.realmReference(rid));
    if (def.scopes.indexOf('host') >= 0) for (var army of s.armies || []) {
      if (army.men > 0 && within(s, rid, {kind:'host',id:army.id})) out.push({ kind:'host', id:army.id });
    }
    if (def.scopes.indexOf('county') >= 0) for (var pid of FB.realmTerritory(s, rid))
      out.push({ kind:'county', id:pid });
    return out;
  };
  function courtRuler(s, rid) {
    return rid === 'player' ? s.chars[s.player.charId] : FB.realmRulerCharacterSnapshot(s, rid);
  }
  function courtActor(s, actor, rid) {
    var ruler = courtRuler(s, rid);
    return actor && (Q.isRealmReference(actor) && actor.id === rid ||
      actor.kind === 'character' && ruler && ruler.id === actor.id);
  }
  function officeFunds(s, actor) {
    return Q.isRealmReference(actor) && actor.id !== 'player' ? FB.treasuryAvailable(s, actor.id) :
      Q.isRealmReference(actor) && actor.id === 'player' || actor.kind === 'character' && actor.id === s.player.charId
        ? s.player.gold : 0;
  }
  function officeFee(s, actor, cost) {
    if (!cost) return;
    if (Q.isRealmReference(actor) && actor.id !== 'player') FB.treasurySpend(s, actor.id, cost);
    else s.player.gold -= cost;
  }
  function sameQuote(a, b) { return !!a && !!b && JSON.stringify(a) === JSON.stringify(b); }
  function officeStatus(s, row) { return Q.appointmentStatus(s, row); }
  /* The parts of an appointment review that one side settles alone: who already
     fills the post, whether the court may grant it, and who may hold any. */
  function officeOccupants(s, rid, officeId, at) {
    var def = FBDATA.authorityOffices[officeId];
    return list(s, 'appointments').filter(function (row) {
      return row.institutionId === rid && same(row.scope, at) &&
        (row.officeId === officeId || def && def.powers.indexOf('ban') >= 0 &&
          FBDATA.authorityOffices[row.officeId].powers.indexOf('ban') >= 0) &&
        ['active','contested','suspended'].indexOf(officeStatus(s, row)) >= 0;
    });
  }
  function officeImperialMandate(s, ruler, requirement) {
    return !requirement || !requirement.imperialOnly || ruler && claimantRecords(s).some(function (claim) {
      return same(claim.holder, { kind:'character', id:ruler.id }) && claim.legitimacy.length > 0;
    });
  }
  function officeUnfit(s, c) {
    return c.dead || FB.ageOf(c, s.date.year) < 16 || c.unfree || FB.justiceCustodyOf(s, c.id);
  }
  /* What the applicant still lacks for an office, whatever its scope: skill,
     retained prestige, then the fee. A court nominating its own officer needs
     no prestige and pays no fee. Returns the first shortfall, or null. */
  function officeShortfall(s, issuer, c, requirement, patron) {
    var fee = patron ? 0 : requirement.gold || 0;
    if (FB.skillSnapshot(s, c, requirement.skill) < requirement.minimum)
      return FB.T('This office needs {skill} {minimum}.',
        { skill:FB.T(FB.SKILL_NAMES[requirement.skill]), minimum:requirement.minimum });
    if (!patron && s.player.prestige < requirement.prestige)
      return FB.T('This office needs {prestige} prestige, which is retained.', { prestige:requirement.prestige });
    if (officeFunds(s, issuer) < fee) return FB.T('The appointment fee is {money:cost}.', { cost:fee });
    return null;
  }
  FB.officeAppointmentQuote = function (s, actor, terms) {
    terms = terms || {};
    var rid = terms.institutionId, def = FBDATA.authorityOffices[terms.officeId],
      applicant = ref(s, terms.holder), issuer = ref(s, actor), at = scope(s, terms.scope),
      ruler = courtRuler(s, rid), requirement = def && def.appointment;
    var q = { actor:issuer, terms:copy(terms), allowed:false, reason:null,
      cost:requirement && requirement.gold || 0, prestige:0, endTurn:null,
      generation:rid && s.realms[rid] ? FB.realmRulerGeneration(s, rid) : null };
    var c = applicant && applicant.kind === 'character' && s.chars[applicant.id];
    var patron = issuer && courtActor(s, issuer, rid);
    var requesting = issuer && same(issuer, applicant) && c && c.id === s.player.charId;
    var imperialMandate = officeImperialMandate(s, ruler, requirement);
    /* Registration is an applicant's expense. A court nominating its own
       officer pays no petition fee, for player and AI courts alike. */
    if (patron) q.cost = 0;
    var occupied = officeOccupants(s, rid, terms.officeId, at);
    q.signature = JSON.stringify([ruler && ruler.id, c && [c.id,c.dead,c.born,c.unfree,FB.justiceCustodyOf(s, c.id)],
      at, at && within(s, rid, at), occupied, requirement, issuer && officeFunds(s, issuer),
      c && FB.skillSnapshot(s, c, requirement && requirement.skill || 'dip'), s.player.prestige,
      s.player.flags && s.player.flags.in_prison, s.player.travel,
      imperialMandate,
      rid && Q.actor(s, Q.realmReference(rid)) ? FB.realmTerritory(s, rid) : []]);
    if (!issuer || !applicant || !requirement || !Q.actor(s, Q.realmReference(rid)) ||
        !FB.systemEnabled(s, 'roman_offices', { realm:rid }) ||
        officeCatalogue(s, rid).indexOf(terms.officeId) < 0 || !at ||
        def.scopes.indexOf(at.kind) < 0 || !within(s, rid, at) || !c)
      q.reason = FB.T('A living court, applicant and valid office scope are required.');
    else if (!patron && !requesting) q.reason = FB.T('Only the applicant or the appointing court can make this decision.');
    else if (officeUnfit(s, c) ||
        c.id === s.player.charId && !FB.station.isFree(s.player, s) ||
        c.id === s.player.charId && s.player.flags && s.player.flags.in_prison)
      q.reason = FB.T('An officeholder must be a free, living adult.');
    else if (requesting && s.player.travel) q.reason = FB.T('Finish your journey before petitioning the court.');
    else if (occupied.length) q.reason = FB.T('This office or host command already has a holder.');
    else if (!imperialMandate) q.reason = FB.T('This honor or senior command needs an appointing ruler with a live imperial claim.');
    else if (requesting && !patron && !FB.realmTerritory(s, rid).includes(s.player.provinceId) &&
        !(at.kind === 'host' && (s.armies || []).some(function (army) {
          return army.id === at.id && army.at === s.player.provinceId;
        }))) q.reason = FB.T('Seek appointment while resident in this court’s territory or beside its host.');
    else {
      q.reason = officeShortfall(s, issuer, c, requirement, patron);
      q.allowed = !q.reason;
    }
    if (requirement && requirement.annual)
      q.endTurn = s.turn + (4 - s.date.season) * 90 - s.date.day + 1;
    if (def && def.mandate) {
      var favor = FB.officeMandates.favor(s,{holder:applicant,institutionId:rid});
      q.endTurn = Math.min(q.endTurn === null ? Infinity : q.endTurn,s.turn + def.mandate.tenureDays);
      q.signature = JSON.stringify([q.signature,def.mandate,favor]);
      if (q.allowed && favor < def.mandate.favor.minimum) {
        q.allowed = false; q.reason = FB.T('This mandate requires court favor of at least {minimum}.',{minimum:def.mandate.favor.minimum});
      }
    }
    return q;
  };
  /* The player's own openings. A court is in reach while the player rules it,
     lives in its territory or stands beside one of its hosts. The quote stays
     the only judge of a post; the checks before it skip offices it would
     refuse in every scope, so a large realm is not quoted county by county. */
  function officeCourtInReach(s, actor, rid) {
    return courtActor(s, actor, rid) || FB.realmTerritory(s, rid).includes(s.player.provinceId) ||
      (s.armies || []).some(function (army) {
        return army.at === s.player.provinceId && within(s, rid, { kind:'host', id:army.id });
      });
  }
  function officePlayerQuote(s, actor, rid, officeId, at) {
    return FB.officeAppointmentQuote(s, actor, { institutionId:rid, officeId:officeId, holder:actor, scope:at });
  }
  FB.officeOpenScopes = function (s, rid, officeId) {
    var actor = { kind:'character', id:s.player.charId };
    return FB.officeScopes(s, rid, officeId).filter(function (at) {
      return officePlayerQuote(s, actor, rid, officeId, at).allowed;
    });
  };
  FB.officeOpenings = function (s) {
    var actor = { kind:'character', id:s.player.charId }, c = s.chars[actor.id];
    if (!c || officeUnfit(s, c)) return [];
    return FB.officeCourts(s).filter(function (court) {
      return officeCourtInReach(s, actor, court.id);
    }).map(function (court) {
      var ruler = courtRuler(s, court.id), patron = courtActor(s, actor, court.id);
      return { id:court.id, offices:court.offices.filter(function (officeId) {
        var requirement = FBDATA.authorityOffices[officeId].appointment;
        return requirement && officeImperialMandate(s, ruler, requirement) &&
          !officeShortfall(s, actor, c, requirement, patron) &&
          FB.officeScopes(s, court.id, officeId).some(function (at) {
            return officePlayerQuote(s, actor, court.id, officeId, at).allowed;
          });
      }) };
    }).filter(function (court) { return court.offices.length; });
  };
  /* The refused quote nearest to being granted, for a player with no opening:
     the vacant office in reach with the fewest unmet requirements, then the
     least prestige. Null when no court in reach has a vacancy. */
  FB.officeNearestOpening = function (s) {
    var actor = { kind:'character', id:s.player.charId }, c = s.chars[actor.id], best = null;
    if (!c) return null;
    for (var court of FB.officeCourts(s)) {
      if (!officeCourtInReach(s, actor, court.id)) continue;
      var ruler = courtRuler(s, court.id), patron = courtActor(s, actor, court.id);
      for (var officeId of court.offices) {
        var need = FBDATA.authorityOffices[officeId].appointment;
        if (!need || !officeImperialMandate(s, ruler, need)) continue;
        var unmet = (FB.skillSnapshot(s, c, need.skill) < need.minimum ? 1 : 0) +
          (!patron && s.player.prestige < need.prestige ? 1 : 0) +
          (officeFunds(s, actor) < (patron ? 0 : need.gold || 0) ? 1 : 0);
        if (best && (best.unmet < unmet || best.unmet === unmet && best.prestige <= need.prestige)) continue;
        var vacant = FB.officeScopes(s, court.id, officeId).find(function (at) {
          return !officeOccupants(s, court.id, officeId, at).length;
        });
        if (vacant) best = { unmet:unmet, prestige:need.prestige, rid:court.id, officeId:officeId, at:vacant };
      }
    }
    return best && officePlayerQuote(s, actor, best.rid, best.officeId, best.at);
  };
  FB.officeSeekAppointment = function (s, reviewed) {
    if (!reviewed || !reviewed.actor) return false;
    var q = FB.officeAppointmentQuote(s, reviewed.actor, reviewed.terms);
    if (!q.allowed || !sameQuote(q, reviewed)) return false;
    var t = q.terms, patron = Q.realmReference(t.institutionId);
    var source = officeCommissionSource(FBDATA.authorityOffices[t.officeId]);
    if (!source) return false;
    var proof = readLegitimacy(s, t.holder, t.scope, source).filter(function (row) {
      return same(row.issuer, patron) && same(row.scope, t.scope);
    })[0];
    if (!proof) {
      proof = list(s, 'recognitions').filter(function (row) {
        return row.status === 'active' && row.source === source &&
          same(row.issuer, patron) && same(row.subject, t.holder) && same(row.scope, t.scope) &&
          (row.endTurn === null || row.endTurn > s.turn);
      })[0];
      if (proof) FB.authorityRecognitionTransition(s, proof.id, 'reaffirm');
      else proof = FB.authorityRecognize(s, { issuer:patron, subject:t.holder,
        source:source, scope:t.scope });
    }
    if (!proof) return false;
    var row = FB.authorityAppoint(s, { officeId:t.officeId, institutionId:t.institutionId,
      appointer:patron, holder:t.holder, scope:t.scope,
      recognitionId:FBDATA.authorityOffices[t.officeId].succession === 'continues' ? null : proof.id,
      endTurn:q.endTurn === null ? undefined : q.endTurn });
    if (!row) return false;
    officeFee(s, q.actor, q.cost);
    FB.news(s, FB.msg('news.office.appointment',
      '🏛 {court} grants a scoped appointment to {person}. Land remains with its current holder.',
      { court:FB.realmNameParam(s, t.institutionId), person:s.chars[t.holder.id].name }));
    return row;
  };
  FB.officeTransitionQuote = function (s, actor, id, action) {
    var row = appointment(s, id), issuer = ref(s, actor);
    var petition = row && issuer && action === 'confirm' && same(issuer, row.holder) &&
      issuer.kind === 'character' && issuer.id === s.player.charId &&
      FB.realmTerritory(s, row.institutionId).indexOf(s.player.provinceId) >= 0 &&
      !(s.player.flags && s.player.flags.in_prison);
    if (!row || row.publicTerms || !issuer || !courtActor(s, issuer, row.institutionId) && !petition ||
        !FB.systemEnabled(s, 'roman_offices', { realm:row.institutionId, standing:true })) return null;
    var status = officeStatus(s, row), proof = row.recognitionId && recognition(s, row.recognitionId);
    var holderCharacter = row.holder.kind === 'character' && s.chars[row.holder.id];
    var free = row.holder.kind !== 'character' || !!holderCharacter &&
      !FB.justiceCustodyOf(s, row.holder.id) && !holderCharacter.unfree;
    var alive = ref(s, row.holder) && free && within(s, row.institutionId, row.scope) &&
      (row.endTurn === null || row.endTurn > s.turn);
    var competing = list(s, 'appointments').some(function (other) {
      return other.id !== id && other.officeId === row.officeId &&
        other.institutionId === row.institutionId && same(other.scope, row.scope) && activeAppointment(s, other);
    });
    var q = { actor:issuer, id:id, action:action, cost:0,
      officeId:row.officeId, holder:copy(row.holder), scope:copy(row.scope),
      institutionId:row.institutionId, endTurn:row.endTurn,
      allowed:action === 'confirm' ? !!alive && status === 'contested' && !competing &&
        (!proof || activeRecognition(s, proof) || same(proof.issuer, row.appointer) &&
          proof.status === 'active' && (proof.endTurn === null || proof.endTurn > s.turn)) :
        action === 'contest' ? row.status === 'active' : action === 'remove' && ['active','contested'].indexOf(row.status) >= 0,
      signature:JSON.stringify([row,proof,status,alive,competing,FB.realmRulerGeneration(s, row.institutionId)]) };
    q.reason = q.allowed ? null : !alive ? FB.T('The holder, term or scope is no longer available.') :
      competing ? FB.T('Another holder already exercises this office.') :
        proof && proof.status === 'revoked' ? FB.T('The supporting recognition has been withdrawn.') :
          FB.T('This appointment cannot be reaffirmed in its current state.');
    return q;
  };
  FB.officeTransition = function (s, reviewed) {
    if (!reviewed) return false;
    var q = FB.officeTransitionQuote(s, reviewed.actor, reviewed.id, reviewed.action);
    if (!q || !q.allowed || !sameQuote(q, reviewed)) return false;
    var row = appointment(s, q.id);
    if (q.action === 'confirm') {
      if (row.status === 'active') FB.authorityAppointmentTransition(s, row.id, 'contest');
      if (row.recognitionId) FB.authorityRecognitionTransition(s, row.recognitionId, 'reaffirm');
    }
    return FB.authorityAppointmentTransition(s, q.id, q.action);
  };
  FB.officeClaimants = function (s) { return claimantRecords(s).map(copy); };
  /* The same list with the saved holders, scopes and recognitions themselves,
     for readers in this file that change none of them. */
  function claimantRecords(s) {
    if (!FB.systemAvailable(s, 'roman_offices')) return [];
    var out = [], claimOffices = FB.officeMandates ? FB.officeMandates.claimOffices() : {};
    for (var row of list(s, 'appointments')) if ((row.officeId === 'imperial_office' || claimOffices[row.officeId]) &&
        Q.isRealmReference(row.scope) && ref(s, row.holder)) {
      if (out.some(function (prior) { return prior.officeId === row.officeId && prior.institutionId === row.institutionId && same(prior.holder, row.holder); })) continue;
      var claims = list(s, 'appointments').filter(function (other) {
        return (other.officeId === 'imperial_office' || claimOffices[other.officeId]) &&
          other.officeId === row.officeId && other.institutionId === row.institutionId && same(other.holder, row.holder);
      });
      var effective = claims.some(function (claim) { return activeAppointment(s, claim); });
      out.push({ officeId:row.officeId, institutionId:row.institutionId, holder:row.holder, scope:row.scope,
        status:effective ? 'active' : 'contested',
        legitimacy:readLegitimacy(s, row.holder, row.scope),
        history:list(s, 'recognitions').filter(function (proof) {
          return same(proof.subject, row.holder) && (!proof.scope || same(proof.scope, row.scope));
        }) });
    }
    return out;
  }
  FB.legitimacySourceHasMandate = function (sourceId, mandate) {
    var def = FBDATA.legitimacySources[sourceId];
    return !!def && def.mandate === mandate;
  };
  FB.legitimacySourceFor = function (s, mandate, issuer, allowed) {
    var ids = allowed || Object.keys(FBDATA.legitimacySources);
    for (var id of ids) if (FB.legitimacySourceHasMandate(id,mandate) && validIssuer(s,issuer,id)) return id;
    return null;
  };
  FB.legitimacyByMandate = function (s, subject, scope, mandate) {
    return readLegitimacy(s,subject,scope).filter(function (row) { return FB.legitimacySourceHasMandate(row.source,mandate); }).map(copy);
  };
  FB.officeRecognitionMandates = function (s, actor) {
    var a = ref(s, actor), out = [];
    if (!a || !FB.systemEnabled(s, 'roman_offices', Q.isRealmReference(a) ? { realm:a.id } : { character:a.id })) return out;
    if (a.kind === 'character' && (FB.justiceCustodyOf(s, a.id) || s.chars[a.id].unfree ||
        FB.ageOf(s.chars[a.id], s.date.year) < 16)) return out;
    function addMandates(policy, issuer) {
      Object.keys(FBDATA.legitimacySources).forEach(function (id) {
        if (FBDATA.legitimacySources[id].mandate === policy && validIssuer(s, issuer, id))
          out.push({ source:id, issuer:copy(issuer) });
      });
    }
    var rid = Q.isRealmReference(a) ? a.id : Object.keys(s.realms).filter(function (id) { return courtActor(s, a, id); })[0];
    if (rid && officeCatalogue(s, rid).length) addMandates('court', Q.realmReference(rid));
    for (var army of s.armies || []) if (Q.power(s, a, 'ban', { hostId:army.id }).allowed && army.men > 0)
      addMandates('command', { kind:'host', id:army.id });
    var counties = Q.grantedCounties(s, a, 'consent');
    if (rid) counties = counties.concat(FB.realmTerritory(s, rid));
    for (var pid of counties.filter(function (id, i, all) { return all.indexOf(id) === i; }))
      if (Q.power(s, a, 'consent', { provinceId:pid }).allowed)
        addMandates('community', { kind:'county', id:pid });
    var religiousOffices = FB.religiousOffices(s);
    for (var id in s.religiousHeads || {}) {
      var head = s.religiousHeads[id], headId = typeof head === 'string' ? head : head && head.id;
      var office = religiousOffices[id];
      if (office && office.head.succession === 'political_incumbent') {
        var effective = FB.religiousOfficeSnapshot(s, id);
        headId = effective && effective.id;
      }
      if (headId === a.id) addMandates('religious_head', { kind:'religious-office', id:id });
    }
    return out;
  };
  FB.officeClaimQuote = function (s, actor, claimant, mandate, action) {
    var claims = claimantRecords(s), claim = claimant && claims.filter(function (row) {
      return (!claimant.officeId || row.officeId === claimant.officeId) && row.institutionId === claimant.institutionId && same(row.holder, claimant.holder);
    })[0], a = ref(s, actor), available = FB.officeRecognitionMandates(s, actor);
    var valid = mandate && available.some(function (row) { return sameQuote(row, mandate); });
    var mine = claim && mandate ? list(s, 'recognitions').filter(function (row) {
      return same(row.subject, claim.holder) && same(row.issuer, mandate.issuer) &&
        row.source === mandate.source && same(row.scope, claim.scope) && row.status === 'active';
    }) : [];
    var q = { actor:a, claimant:claimant ? { institutionId:claimant.institutionId, holder:copy(claimant.holder) } : null,
      mandate:mandate ? copy(mandate) : null, action:action, cost:0,
      prestige:a && a.kind === 'character' && a.id === s.player.charId ? 5 : 0,
      allowed:false, reason:null, signature:JSON.stringify([claim, available, mine,
        mandate && generation(s, mandate.issuer), s.player.prestige]) };
    if (claimant && claimant.officeId) q.claimant.officeId = claimant.officeId;
    if (!claim || !a || !valid) q.reason = FB.T('Recognition needs a living claimant and your own court, army, civic or church mandate.');
    else if (q.prestige > s.player.prestige) q.reason = FB.T('This declaration costs 5 prestige.');
    else if (action === 'recognize' && mine.some(function (row) { return activeRecognition(s, row); }))
      q.reason = FB.T('Your recognition is already current.');
    else if (action === 'contest' && !mine.length) q.reason = FB.T('You have no recognition to withdraw from this claimant.');
    else if (['recognize','contest'].indexOf(action) < 0) q.reason = FB.T('Choose recognition or contestation.');
    else q.allowed = true;
    return q;
  };
  FB.officeDeclareClaim = function (s, reviewed) {
    if (!reviewed) return false;
    var q = FB.officeClaimQuote(s, reviewed.actor, reviewed.claimant, reviewed.mandate, reviewed.action);
    if (!q.allowed || !sameQuote(q, reviewed)) return false;
    var at = Q.realmReference(q.claimant.institutionId);
    var mine = list(s, 'recognitions').filter(function (row) {
      return row.source === q.mandate.source && same(row.issuer, q.mandate.issuer) &&
        same(row.scope, at) && row.status === 'active';
    });
    var proof = mine.filter(function (row) { return same(row.subject, q.claimant.holder); })[0];
    if (q.action === 'contest') {
      mine.filter(function (row) { return same(row.subject, q.claimant.holder); }).forEach(function (row) {
        FB.authorityRecognitionTransition(s, row.id, 'revoke');
      });
    } else {
      /* A mandate supports one claimant to this office. Other institutions'
         sources and unscoped historical claims remain independent. */
      if (proof) FB.authorityRecognitionTransition(s, proof.id, 'reaffirm');
      else proof = FB.authorityRecognize(s, { source:q.mandate.source, issuer:q.mandate.issuer,
        subject:q.claimant.holder, scope:at });
      if (!proof) return false;
      mine.filter(function (row) { return !same(row.subject, q.claimant.holder); }).forEach(function (row) {
        FB.authorityRecognitionTransition(s, row.id, 'revoke');
      });
    }
    if (q.prestige) s.player.prestige -= q.prestige;
    FB.news(s, q.action === 'recognize' ? FB.msg('news.office.recognize',
      '🏛 Recognition is declared for {person}; competing claims survive.',
      { person:s.chars[q.claimant.holder.id] ? s.chars[q.claimant.holder.id].name : FB.realmNameParam(s, q.claimant.holder.id) }) :
      FB.msg('news.office.contest', '🏛 Support for {person} is withdrawn; other sources of recognition survive.',
        { person:s.chars[q.claimant.holder.id] ? s.chars[q.claimant.holder.id].name : FB.realmNameParam(s, q.claimant.holder.id) }));
    return true;
  };
  FB.officeCourtAI = function (s, rid) {
    if (rid === 'player' || courtActor(s, { kind:'character', id:s.player.charId }, rid) ||
        !officeCatalogue(s, rid).length) return;
    /* Materialization is a mutation at the AI boundary, never in a quote. */
    var ruler = courtRuler(s, rid) || FB.materializeRealmRuler(s, rid);
    if (!ruler) return;
    var actor = Q.realmReference(rid), holder = { kind:'character', id:ruler.id };
    for (var row of list(s, 'appointments').slice()) if (row.institutionId === rid &&
        officeStatus(s, row) === 'contested') {
      /* A displaced emperor remains a claimant; an ordinary officer is
         reaffirmed only while resident in the court's current territory. */
      var keep = row.officeId === 'imperial_office' ? same(row.holder, holder) :
        row.holder.kind === 'character' && ref(s, row.holder) &&
          (same(row.holder, holder) || FB.realmTerritory(s, rid).indexOf(
            FB.characterResidence(s, s.chars[row.holder.id])) >= 0);
      var review = FB.officeTransitionQuote(s, actor, row.id, keep ? 'confirm' : 'contest');
      if (review && review.allowed) FB.officeTransition(s, review);
    }
    /* Succession follows the durable office ledger. Dead claimants are absent
       from the display, but their ended tenure can still establish succession. */
    var successionClaim = list(s, 'appointments').some(function (row) {
      return row.institutionId === rid && row.officeId === 'imperial_office' && row.status !== 'removed' &&
        row.appointerGeneration !== FB.realmRulerGeneration(s, rid);
    });
    var claims = claimantRecords(s).filter(function (row) { return row.institutionId === rid; });
    if (claims.length || successionClaim) {
      var at = Q.realmReference(rid), source = FB.legitimacySourceFor(s,'succession',actor,FBDATA.authorityOffices.imperial_office.recognitionSources);
      var proof = source && readLegitimacy(s,holder,at,source)[0];
      /* An explicit deposition or vacancy is not undone just because a
         seasonal AI pass found no active emperor. */
      if (successionClaim && source && !list(s, 'appointments').some(function (row) {
        return row.institutionId === rid && row.officeId === 'imperial_office' && activeAppointment(s, row);
      })) {
        if (!proof) proof = FB.authorityRecognize(s, { source:source, issuer:actor, subject:holder, scope:at });
        FB.authorityAppoint(s, { officeId:'imperial_office', institutionId:rid, appointer:actor,
          holder:holder, scope:at, recognitionId:proof && proof.id });
      }
      var current = claimantRecords(s).filter(function (row) {
        return row.institutionId === rid && same(row.holder, holder);
      })[0];
      if (current) {
        var mandate = FB.officeRecognitionMandates(s,actor).filter(function (row) {
          return FB.legitimacySourceHasMandate(row.source,'court') && same(row.issuer,actor);
        })[0];
        var declaration = FB.officeClaimQuote(s, actor, current, mandate, 'recognize');
        if (declaration.allowed) FB.officeDeclareClaim(s, declaration);
      }
    }
    /* At most one new ordinary appointment per court and season. Existing
       courts supply candidates; no court or person is generated by a read. */
    var period = Math.floor(s.turn / 90);
    if (list(s, 'appointments').some(function (row) {
      return row.institutionId === rid && FBDATA.authorityOffices[row.officeId].appointment &&
        Math.floor(row.startTurn / 90) === period;
    })) return;
    /* A review refuses a filled post, an honor beyond this court, an unfit
       person or too little skill whatever its other terms, so those are settled
       before anyone's residence is looked up or a full review is made. */
    var people = null, territory = null, member = Object.create(null), fit = Object.create(null);
    function belongs(id) {
      if (member[id] !== undefined) return member[id];
      var c = s.chars[id];
      if (id === ruler.id || c.royalLine && c.royalLine.realmId === rid) return member[id] = true;
      if (!territory) {
        territory = Object.create(null);
        FB.realmTerritory(s, rid).forEach(function (pid) { territory[pid] = true; });
      }
      return member[id] = !!territory[FB.characterResidence(s, c)];
    }
    /* Most of the campaign's people have no tie to a court, so that is asked
       first. Offices with the same requirement share one answer, and only the
       people who meet it are put in order, the ruler last. */
    function able(requirement) {
      var key = requirement.skill + ':' + requirement.minimum;
      if (fit[key]) return fit[key];
      if (!people) people = Object.keys(s.chars).filter(function (id) {
        var c = s.chars[id];
        return (c.role === 'notable' || id === ruler.id || c.royalLine && c.royalLine.realmId === rid) &&
          id !== s.player.charId && !officeUnfit(s, c);
      });
      return fit[key] = people.filter(function (id) {
        return FB.skillSnapshot(s, s.chars[id], requirement.skill) >= requirement.minimum && belongs(id);
      }).sort(function (a, b) {
        return (a === ruler.id ? 1 : 0) - (b === ruler.id ? 1 : 0) || (a < b ? -1 : a > b ? 1 : 0);
      });
    }
    for (var officeId of officeCatalogue(s, rid)) for (var at of FB.officeScopes(s, rid, officeId)) {
      var requirement = FBDATA.authorityOffices[officeId].appointment;
      if (!requirement || officeOccupants(s, rid, officeId, at).length ||
          !officeImperialMandate(s, courtRuler(s, rid), requirement)) continue;
      for (var id of able(requirement)) {
        var review = FB.officeAppointmentQuote(s, actor, { institutionId:rid,
          officeId:officeId, holder:{ kind:'character', id:id }, scope:at });
        if (review.allowed && FB.officeSeekAppointment(s, review)) return;
      }
    }
  };
  FB.officeCourtSeason = function (s) {
    var courts = officeCourtSeason(s);
    while (!courts.next().done) { /* next court */ }
  };
  /* Each yield is a place where the season may wait for the next frame. The
     list of courts is made once, before the first of them acts. */
  function* officeCourtSeason(s) {
    if (!FB.systemAvailable(s, 'roman_offices') && !FB.systemAvailable(s, 'public_offices')) return;
    var period = Math.floor(s.turn / 90);
    if (period < 1 || s.officeCourtPeriod === period) return;
    s.officeCourtPeriod = period;
    var courts = FB.officeCourts(s).concat(Object.keys(s.realms).filter(function (rid) {
      return FB.administrationProfile && FB.administrationProfile(s, rid);
    }).map(function (rid) { return { id:rid }; }));
    for (var court of courts) {
      var government = FB.governments.forRealm(s, court.id);
      if (government && typeof government.use.ai.offices === 'function') {
        government.use.ai.offices(s, court.id);
        yield;
      }
    }
  }

  function officeCommissionSource(def) {
    return (def.recognitionSources || []).filter(function (id) {
      var source = FBDATA.legitimacySources[id];
      return source && source.mandate === 'court' && source.issuerKinds.indexOf('realm') >= 0;
    })[0] || null;
  }

  FB.validateAuthorityData = function () {
    var errors = [], offices = FBDATA.authorityOffices,
      sources = FBDATA.legitimacySources, bases = FBDATA.customaryBases,
      governments = FBDATA.governmentForms;
    if (!offices || typeof offices !== 'object') errors.push(FB.T('Authority offices are missing.'));
    else for (var id in offices) if (own(offices, id)) {
      var def = offices[id];
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !def ||
          !Array.isArray(def.powers) ||
          !def.powers.length && (!Array.isArray(def.scopes) ||
            def.scopes.indexOf('realm') < 0) ||
          !Array.isArray(def.scopes) || !def.scopes.length ||
          def.powers.some(function (power) {
            return ['ban','peace','revenue','consent'].indexOf(power) < 0;
          }) || def.scopes.some(function (kind) {
            return ['host','county','realm'].indexOf(kind) < 0;
          }) || def.powers.indexOf('ban') >= 0 &&
          def.scopes.indexOf('host') < 0 ||
          def.powers.some(function (power) {
            return power !== 'ban' && def.scopes.indexOf('county') < 0 && def.scopes.indexOf('realm') < 0;
          }) ||
          ['reaffirm','continues'].indexOf(def.succession) < 0 ||
          def.publicRole !== undefined && ['governor','fiscal','commander'].indexOf(def.publicRole) < 0 ||
          def.homePowers !== undefined && (!FB.homeAuthority || !FB.homeAuthority.powersValid(def)) ||
          def.mandate !== undefined && (!FB.officeMandates || FB.officeMandates.definitionFaults(def).length) ||
          !def.publicRole && !Array.isArray(def.recognitionSources) ||
          Array.isArray(def.recognitionSources) && def.recognitionSources.some(function (sourceId) {
            return !own(sources, sourceId);
          }) || def.appointment && (!Number.isFinite(def.appointment.gold) || def.appointment.gold < 0 ||
            !Number.isFinite(def.appointment.prestige) || def.appointment.prestige < 0 ||
            FB.SKILLS.indexOf(def.appointment.skill) < 0 ||
            !Number.isFinite(def.appointment.minimum) || def.appointment.minimum < 0 ||
            !def.publicRole && !officeCommissionSource(def) ||
            def.appointment.imperialOnly !== undefined && typeof def.appointment.imperialOnly !== 'boolean' ||
            def.appointment.annual !== undefined && typeof def.appointment.annual !== 'boolean'))
        errors.push(FB.T('Invalid authority office {id}.', { id:id }));
    }
    if (!sources || typeof sources !== 'object') errors.push(FB.T('Legitimacy sources are missing.'));
    else for (var source in sources) if (own(sources, source)) {
      if (!/^[a-z][a-z0-9_]*$/.test(source) || !sources[source] ||
          ['reaffirm','continues'].indexOf(sources[source].succession) < 0 ||
          typeof sources[source].name !== 'string' || !sources[source].name ||
          !Array.isArray(sources[source].issuerKinds) || !sources[source].issuerKinds.length ||
          sources[source].issuerKinds.some(function (kind, i, all) {
            return ['realm','host','county','character','religious-office','religious-institution'].indexOf(kind) < 0 || all.indexOf(kind) !== i;
          }) || sources[source].mandate !== undefined &&
            ['court','command','community','religious_head','succession'].indexOf(sources[source].mandate) < 0 ||
          sources[source].countyRights !== undefined && typeof sources[source].countyRights !== 'boolean' ||
          sources[source].issuerKinds.indexOf('character') >= 0 &&
            (!Array.isArray(sources[source].characterRoles) || !sources[source].characterRoles.length ||
              sources[source].characterRoles.some(function (role) { return typeof role !== 'string' || !/^[a-z][a-z0-9_]*$/.test(role); })))
        errors.push(FB.T('Invalid legitimacy source {id}.', { id:source }));
    }
    if (!bases || typeof bases !== 'object') errors.push(FB.T('Customary bases are missing.'));
    else for (var basisId in bases) if (own(bases, basisId)) {
      if (!/^[a-z][a-z0-9_]*$/.test(basisId) || !bases[basisId] ||
          typeof bases[basisId] !== 'object')
        errors.push(FB.T('Invalid customary basis {id}.', { id:basisId }));
    }
    if (!governments || typeof governments !== 'object')
      errors.push(FB.T('Government forms are missing.'));
    else {
      if (!own(governments, 'territorial'))
        errors.push(FB.T('Territorial government form is missing.'));
      /* Each form's strategies are checked by FB.governments.validate. */
      for (var formId in governments) if (own(governments, formId)) {
        if (!/^[a-z][a-z0-9_]*$/.test(formId) || !governments[formId] ||
            typeof governments[formId] !== 'object')
          errors.push(FB.T('Invalid government form {id}.', { id:formId }));
        var catalogue = governments[formId] && governments[formId].officeCatalogue;
        if (catalogue !== undefined && (!Array.isArray(catalogue) || catalogue.some(function (officeId, index) {
          return !offices[officeId] || !offices[officeId].appointment || catalogue.indexOf(officeId) !== index;
        }))) errors.push(FB.T('Invalid office catalogue for government {id}.', { id:formId }));
      }
    }
    if (FB.validateFederateData) errors.push.apply(errors, FB.validateFederateData());
    return errors;
  };

  /* One season is settled once. A failed payment breaches service and never
     creates an unpaid credit; renewal requires both current rulers' consent. */
  var CUSTOM_TOTALS = ['possession','disputed','abandoned'];
  FB.authorityCustomTotalsValid = function (row) {
    return row.retiredHistory === undefined || FB.ledgerRetention.totals(row.retiredHistory, CUSTOM_TOTALS);
  };
  /* Evidence-bearing history is a permanent duplicate guard. Only unreferenced
     turn-local observations can retire; strength is already the exact outcome
     of their ordered, clamped changes and must never be recomputed. */
  FB.authorityCompact = function (s) {
    var R = FB.ledgerRetention;
    if (!R || !R.due(s) || !records(s)) return false;
    // These observations have no dependency edges. Capture ordered membership
    // on the original entries, without allocating an independent graph node each.
    var cutoff = R.cutoff(s), keeps = [], folds = false;
    list(s, 'rights').forEach(function (row, ri) {
      var keep = keeps[ri] = Object.create(null);
      row.history.forEach(function (entry, hi) {
        var permanent = CUSTOM_TOTALS.indexOf(entry.event) < 0 || !!entry.evidence || entry.turn >= s.turn;
        keep[hi] = permanent || cutoff !== null && !(Number.isSafeInteger(entry.turn) && entry.turn <= cutoff);
        if (!keep[hi]) folds = true;
      });
    });
    if (!folds) return false;
    return R.stage(s, ['authority'], function (t) {
      t.authority.rights.forEach(function (row, ri) {
        var parts = R.split(row.history, function (entry, hi) { return hi; }, keeps[ri]);
        if (!parts.folded.length) return;
        if (!row.retiredHistory) row.retiredHistory = R.blank(CUSTOM_TOTALS);
        parts.folded.forEach(function (entry) { R.add(row.retiredHistory, entry.event, 1); });
        row.history = parts.kept;
      });
      return true;
    }, function (t) { FB.save.v4.validateAuthority(t.authority, t); });
  };
  function settleAppointments(s) {
    for (var office of list(s, 'appointments')) {
      var beforeStatus = office.status;
      if (office.publicTerms && office.status === 'active' &&
          office.publicTerms.confirmation === 'reaffirm' &&
          office.appointerGeneration !== FB.realmRulerGeneration(s, office.institutionId)) {
        office.status = 'contested'; office.changedTurn = s.turn;
      }
      if (office.status === 'active' && FBDATA.authorityOffices[office.officeId] &&
          FBDATA.authorityOffices[office.officeId].succession === 'reaffirm' &&
          office.appointerGeneration !== FB.realmRulerGeneration(s, office.institutionId)) {
        office.status = 'contested'; office.changedTurn = s.turn;
      } else if (office.status === 'active' && !activeAppointment(s, office) &&
          !(FB.officeMandates && FB.officeMandates.suspension(s,office) &&
            ref(s,office.holder) && within(s,office.institutionId,office.scope) && office.endTurn > s.turn) ||
          office.status === 'contested' && (!ref(s, office.holder) ||
            !ref(s, office.appointer) || !within(s, office.institutionId, office.scope) ||
            office.endTurn !== null && office.endTurn <= s.turn)) {
        office.status = 'expired'; office.changedTurn = s.turn;
      }
      if (beforeStatus === 'active' && office.status !== 'active') officeMoment(s,office,'office_lost');
    }
  }
  /* Systems loaded later add what they do once the season is settled: functions
     of the state, run in the order they were added. */
  FB.authoritySeasonParts = [];
  /* FB.authoritySeason(s) does the whole season at once. With a second argument,
     an empty object the caller keeps, it does one piece a call: season.open stays
     true until the last piece. Nothing outside may act on the campaign in between. */
  FB.authoritySeason = function (s, season) {
    var whole = !season;
    if (whole) season = {};
    if (!season.work) {
      season.open = true;
      season.work = authoritySeason(s, season);
    }
    do {
      if (season.work.next().done) return;
    } while (whole);
  };
  function* authoritySeason(s, season) {
    try {
      settleSeason(s);
      yield;
      yield* officeCourtSeason(s);
      if (FB.officeMandates) Object.keys(s.realms).sort().forEach(function (rid) {
        if (s.realms[rid].alive) FB.officeMandates.ai(s,rid);
      });
      for (var part of FB.authoritySeasonParts) {
        yield;
        part(s);
      }
    } finally { season.open = false; }
  }
  // Recognitions, contracts, appointments and moving peoples, before any court acts.
  function settleSeason(s) {
    FB.authorityCompact(s);
    var endedRecognitions = list(s,'recognitions').filter(function (r) {
      return r.status === 'active' && r.endTurn !== null && r.endTurn <= s.turn;
    }), subjects = [];
    endedRecognitions.forEach(function (r) {
      if (subjects.some(function (v) {return same(v.subject,r.subject);})) return;
      var earliest = Math.min.apply(Math,endedRecognitions.filter(function (v) {return same(v.subject,r.subject);}).map(function (v) {return v.endTurn;}));
      subjects.push({subject:r.subject,band:legitimacyBand(Object.assign({},s,{turn:earliest - 1}),r.subject)});
    });
    endedRecognitions.forEach(function (r) {r.status = 'revoked';r.changedTurn = s.turn;});
    subjects.forEach(function (v) {legitimacyMoment(s,v.subject,v.band);});
    var period = Math.floor(s.turn / 90);
    for (var row of list(s, 'contracts')) {
      if (row.status === 'offered') {
        if (!Q.contractQuote(s, row).allowed ||
            row.succession.patron !== FB.realmRulerGeneration(s, row.patronRealmId) ||
            row.succession.federate !== FB.realmRulerGeneration(s, row.federateRealmId)) {
          var reason = row.succession.patron !== FB.realmRulerGeneration(s, row.patronRealmId) ||
            row.succession.federate !== FB.realmRulerGeneration(s, row.federateRealmId)
            ? 'ruler_succession' : 'term_ended';
          row.status = 'expired'; contractNotice(s, row, reason);
        }
        continue;
      }
      if (row.status !== 'active') continue;
      if (!activeContract(s, row) ||
          row.succession.patron !== FB.realmRulerGeneration(s, row.patronRealmId) ||
          row.succession.federate !== FB.realmRulerGeneration(s, row.federateRealmId)) {
        var ended = contractReason(s, row);
        row.status = 'expired'; contractNotice(s, row, ended); continue;
      }
      if (period <= row.paidThroughPeriod) continue;
      if (row.payPerSeason && FB.mobile && !FB.mobile.receiptCapacity(s,row.federateRealmId)) continue;
      var payer = FB.treasuryCounterparty(s, row.patronRealmId);
      var payee = FB.treasuryCounterparty(s, row.federateRealmId);
      if (row.payPerSeason > 0 && (!payer || !payee ||
          !Q.permission(s, Q.realmReference(row.federateRealmId),
            'collect_service_pay', { contractId:row.id }).allowed ||
          !(row.publicPayer ? FB.treasuryFundingTransfer(s,{kind:'public',realmId:payer},payee,row.payPerSeason) :
            FB.treasuryTransfer(s, payer, payee, row.payPerSeason)))) {
        row.status = 'breached'; contractNotice(s, row, 'unpaid'); continue;
      }
      row.paidThroughPeriod = period;
      row.serviceThroughPeriod = period;
      if (FB.mobile && row.payPerSeason) FB.mobile.recordReceipt(s,row.federateRealmId,'service_season',row.id+':'+period,row.payPerSeason,0);
      if (row.templateId && row.payPerSeason) FB.news(s, FB.msg('news.federate.payment',
        '💰 {patron} pays {money:amount} to {federate} for the season’s service.',
        { patron:FB.realmNameParam(s, row.patronRealmId),
          federate:FB.realmNameParam(s, row.federateRealmId), amount:row.payPerSeason }));
    }
    settleAppointments(s);
    if (FB.federateContractSeason) FB.federateContractSeason(s);
  }
  FB.authoritySeedCommunities = function (s, realms, provinces) {
    for (var realm of realms) if (realm.governingIdentity)
      FB.authoritySetIdentity(s, realm.id, realm.governingIdentity);
    for (var pr of provinces) for (var seed of pr.customaryRights || []) {
      FB.authorityEstablishRight(s, { issuer:Q.realmReference(pr.realm),
        beneficiary:Q.realmReference(seed.realmId || pr.realm),
        scope:{ kind:'county', id:pr.id }, power:seed.power, basis:seed.basis,
        basisRef:seed.basisRef });
    }
  };
  FB.authorityYear = function (s) {
    var a = records(s);
    if (a && a.lastCustomYear === s.date.year) return;
    /* Index the yearly possession pass once, rather than scan all saved rights
       for every county. Repeated annual calls cannot manufacture more rights. */
    var possessed = {};
    for (var existing of list(s, 'rights')) if (existing.status === 'active' &&
        existing.basis === 'possession' && Q.isRealmReference(existing.beneficiary))
      possessed[existing.beneficiary.id + '|' + existing.scope.id + '|' + existing.power] = true;
    for (var pr of FB.world.provs) {
      if (pr.wasteland) continue;
      var rid = FB.settlementCountyHolder(s, pr.id), actor = Q.realmReference(rid);
      if (!rid || !Q.actor(s, actor)) continue;
      for (var power of ['peace','revenue']) {
        if (possessed[rid + '|' + pr.id + '|' + power]) continue;
        FB.authorityEstablishRight(s, { issuer:actor, beneficiary:actor,
          scope:{ kind:'county', id:pr.id }, power:power, basis:'possession' });
      }
      var saved = records(s), stored = saved && saved.governments[rid];
      if (stored && stored.legalIdentityId) {
        var local = Q.communityGovernance(s, pr.id);
        if (local.annualSupport) FB.adjustCountySupport(s, pr.id, local.annualSupport);
      }
    }
    a = ensure(s);
    a.lastCustomYear = s.date.year;
    for (var row of list(s, 'rights')) {
      if (row.status !== 'active') continue;
      var held = Q.isRealmReference(row.beneficiary)
        ? FB.settlementCountyHolder(s, row.scope.id) === row.beneficiary.id
        : FB.holdsSettlementInCounty(s, row.beneficiary, row.scope.id);
      if (row.basis === 'possession' || row.basis === 'tenure') {
        FB.authorityRecordCustom(s, row.id, held ? 'possession' : 'disputed');
      } else if (row.basis === 'recognition') {
        var proof = recognition(s, row.basisRef);
        var recognized = activeRecognition(s, proof) &&
          same(proof.subject, row.beneficiary) && (!proof.scope || same(proof.scope, row.scope)) ? proof : null;
        FB.authorityRecordCustom(s, row.id, recognized ? 'recognition' : 'disputed',
          recognized && recognized.id);
      } else if (row.basis === 'judgment' &&
          (!ref(s, row.issuer) || !within(s, row.issuer.id, row.scope))) {
        FB.authorityRecordCustom(s, row.id, 'disputed');
      }
    }
  };
})();
