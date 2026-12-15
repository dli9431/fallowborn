/* Existing-person and ruler starts adopt player state once, before track init.
   Authored historical references resolve through the saved start identity. */
(function () {
  'use strict';
  /* The reserved declared id of a court's ruler, which no member may take. */
  var RULER_LOCAL_ID = 'ruler';
  function own(o, key) { return !!o && Object.prototype.hasOwnProperty.call(o, key); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function standardFamily(scenario) {
    return scenario.familyPresets && Object.keys(scenario.familyPresets).join(',') === 'standard';
  }
  // A fixed beginning keeps its id while a retained world selects its authored
  // faith and constitution. This is ordinary data, not authority to accept an
  // older fingerprint.
  FB.startIdentity = function (scenario, bookmark) {
    if (!scenario || scenario.revisionIdentities === undefined) return scenario;
    var result = Object.assign({},scenario), rows = scenario.revisionIdentities;
    delete result.revisionIdentities;
    var row = bookmark && plain(rows) && rows[bookmark.id];
    row = plain(row) && row[bookmark.revision || 'baseline'];
    if (plain(row) && own(row,'startReligion')) result.startReligion = row.startReligion;
    if (plain(row) && own(row,'governmentForm')) result.governmentForm = row.governmentForm;
    return result;
  };
  FB.campaignStart = function (state) {
    var start = state && state.start;
    var scenario = start && FBDATA.startScenarios.find(function (row) { return row.id === start.scenarioId; });
    return FB.startIdentity(scenario, start && FB.campaignBookmark(state));
  };
  /* Select the existing member owner, including legacy generated principals.
     A declaration never substitutes a new person for an opening binding. */
  var mobilePrincipalSpec = {type:'object',fields:{
    realmId:{type:'string',pattern:'^[a-z][a-z0-9_]*$',maxLength:160},
    memberId:{type:'string',pattern:'^[a-z][a-z0-9_]*$',maxLength:160}
  }};
  FB.mobilePrincipalStartProfile = function (scenario, bookmark, stories) {
    scenario = FB.startIdentity(scenario, bookmark);
    var b = scenario && scenario.mobilePrincipal;
    if (!FB.schema.valid(b, mobilePrincipalSpec) || !bookmark ||
        scenario.rulerRealmId !== undefined || scenario.existingPerson !== undefined || scenario.originalPrincipal !== undefined ||
        scenario.governmentForm !== undefined || scenario.onboarding !== undefined ||
        !Array.isArray(scenario.bookmarkIds) || scenario.bookmarkIds.indexOf(bookmark.id) < 0 ||
        !standardFamily(scenario) ||
        !Number.isInteger(scenario.tier) || !FB.station.isFreeUnlanded(scenario.tier, null) ||
        !FB.startStoryTracks(scenario, scenario.fixedProvinceId, stories, bookmark).length) return null;
    var realm = (bookmark.realms || []).find(function (r) { return r.id === b.realmId; });
    var mobile = realm && realm.mobile, profile = mobile && FBDATA.mobileProfiles[mobile.profileId];
    if (!profile || !Array.isArray(profile.members) || !bookmark.date || FB.governments.problems(realm.government).length ||
        !FB.governments.resolve(realm.government).use.succession.mobileLeadership ||
        mobile.command !== undefined || mobile.preparationId !== undefined || mobile.guardedParty !== undefined ||
        scenario.fixedProvinceId !== mobile.origin) return null;
    var member = profile.members.find(function (m) { return m && m.id === b.memberId; });
    if (mobile.opening !== undefined && (!plain(mobile.opening) || !Array.isArray(mobile.opening.principals))) return null;
    var binding = mobile.opening && mobile.opening.principals.find(function (row) { return row && row.memberId === b.memberId; });
    var person = binding && binding.person && bookmark.opening && bookmark.opening.actors && bookmark.opening.actors[binding.person.actorId];
    if (!member || binding && (!person || person.ref)) return null;
    if (!binding) person = {sex:'m',born:bookmark.date.year - 30,culture:realm.culture,religion:realm.religion,home:mobile.origin};
    if (scenario.characterName !== person.name || person.name && person.name.length > 40 || scenario.sex !== person.sex ||
        scenario.startCulture !== person.culture || scenario.startReligion !== person.religion ||
        scenario.startAge !== bookmark.date.year - person.born || scenario.startAge < Math.max(16,profile.minAge) ||
        scenario.startAge > 80 || person.home !== mobile.origin) return null;
    return {realm:realm, member:member, binding:binding || null, person:person};
  };
  /* A following formed at world creation draws its leader and members on a
     stream of its own, so the leader a start begins as does not move with
     courts or with another camp. Followings formed in play are unchanged. */
  var formFollowing = FB.mobile.formFollowing;
  FB.mobile.formFollowing = function (s, d) {
    var owner = this, args = arguments;
    if (s.turn !== 0) return formFollowing.apply(owner, args);
    return FB.withSeed(FB.creationScope(s, 'following|' + d.id), function () {
      return formFollowing.apply(owner, args);
    });
  };
  FB.startingMobilePrincipal = function (s, scenario) {
    var profile = FB.mobilePrincipalStartProfile(scenario, FB.campaignBookmark(s));
    var row = profile && FB.mobile.row(s, profile.realm.id);
    var member = row && row.members.find(function (m) { return m.id === profile.member.id; });
    var c = member && s.chars[member.principal.id];
    return c && !c.dead && member.allegiance && FB.characterLocation(s,c) === profile.realm.mobile.origin &&
      (!profile.binding || FB.bookmarkActor(s,profile.binding.person.actorId) === c) ? c : null;
  };
  FB.adoptStartingMobilePrincipal = function (s, scenario) {
    if (!s || !s.start || s.turn !== 0 || s.start.mobilePrincipal !== undefined ||
        s.start.rulerRealmId !== undefined || s.start.existingPerson !== undefined || s.start.originalPrincipal !== undefined ||
        !s.player || s.realms.player) return false;
    var c = FB.startingMobilePrincipal(s,scenario), b = scenario.mobilePrincipal;
    if (!c || s.player.charId !== c.id) return false;
    s.start.mobilePrincipal = {version:1,realmId:b.realmId,memberId:b.memberId,charId:c.id};
    s.player.liege = b.realmId;
    c.role = null;
    if (c.spouseId) s.roles.spouse = c.spouseId;
    return true;
  };
  FB.validateStartingMobilePrincipal = function (s) {
    if (!s.start) return;
    var sc = FB.campaignStart(s), b = s.start.mobilePrincipal;
    if (!own(s.start,'mobilePrincipal') && !(sc && sc.mobilePrincipal !== undefined)) return;
    function bad() { throw new Error(FB.T('Invalid v4 save field at {path}.',{path:'state.start.mobilePrincipal'})); }
    var profile = FB.mobilePrincipalStartProfile(sc,FB.campaignBookmark(s));
    if (!plain(b) || Object.keys(b).sort().join(',') !== 'charId,memberId,realmId,version' || b.version !== 1 || !profile ||
        b.realmId !== sc.mobilePrincipal.realmId || b.memberId !== sc.mobilePrincipal.memberId ||
        s.start.rulerRealmId !== undefined || s.start.existingPerson !== undefined || s.start.originalPrincipal !== undefined ||
        typeof s.player.houseFounderId !== 'string') bad();
    var c = s.chars[b.charId], founder = s.chars[s.player.houseFounderId];
    // The principal founds the house unless a declared ancestor does.
    if (!c || !founder || founder !== c && !ancestorOrSelf(s, founder, c)) bad();
    if (!c || own(c,'id') && c.id !== b.charId || c.born !== profile.person.born || c.sex !== profile.person.sex) bad();
    if (profile.binding && (!s.bookmarkSetup || s.bookmarkSetup.actors[profile.binding.person.actorId] !== b.charId)) bad();
    // This is original selection provenance. Death, replacement, departure,
    // settlement and personal inheritance do not reselect the opening member.
  };
  /* Selector validity and matching are separate: an otherwise matching
     multi-date start may still contain an unknown bookmark reference.
     This report is not complete start validation or runtime eligibility. */
  FB.startSelectorReport = function (scenario, bookmark, eraId, catalogs) {
    var faults = [], report = {matches:false, valid:false, faults:faults};
    var nativeReferences = !catalogs && FB.bookmarkSources && FB.bookmarkSources.nativeSelectorKnowsBookmark;
    catalogs = catalogs || FBDATA;
    if (!plain(scenario) || typeof scenario.id !== 'string' || !scenario.id) {
      faults.push('Start definition is missing or has no id.'); return report;
    }
    var owner = 'start ' + scenario.id;
    function list(value, label, check) {
      if (!Array.isArray(value)) { faults.push(label + ': must be a list.'); return; }
      var seen = Object.create(null);
      value.forEach(function (id) {
        if (typeof id !== 'string' || !id || own(seen, id))
          faults.push(label + ': invalid or duplicate id ' + id + '.');
        else { seen[id] = true; check(id); }
      });
    }
    if (scenario.bookmarkIds !== undefined) list(scenario.bookmarkIds, owner + '.bookmarkIds', function (id) {
      if (!own(catalogs.bookmarks, id) && !(nativeReferences && nativeReferences(id))) faults.push(owner + ': unknown bookmark ' + id + '.');
    });
    if (scenario.eras !== undefined) list(scenario.eras, owner + '.eras', function (id) {
      if (!own(catalogs.eras, id)) faults.push(owner + ': unknown era ' + id + '.');
    });
    if (eraId === undefined) eraId = FB.bookmarkEra(bookmark);
    report.matches = !!bookmark &&
      !(scenario.bookmarkIds !== undefined && (!Array.isArray(scenario.bookmarkIds) || scenario.bookmarkIds.indexOf(bookmark.id) < 0) ||
        scenario.eras !== undefined && (!Array.isArray(scenario.eras) || scenario.eras.indexOf(eraId) < 0) ||
        Array.isArray(bookmark.starts) && bookmark.starts.indexOf(scenario.id) < 0);
    report.valid = faults.length === 0;
    return report;
  };
  /* Personal identity is not an effective command. This opt-in selects only
     the original direct actor of an explicitly guarded following. */
  FB.originalPrincipalStartProfile = function (scenario, bookmark, stories) {
    scenario = FB.startIdentity(scenario, bookmark);
    var b = scenario && scenario.originalPrincipal;
    if (!plain(b) || Object.keys(b).sort().join(',') !== 'actorId,realmId' ||
        typeof b.realmId !== 'string' || typeof b.actorId !== 'string' ||
        scenario.rulerRealmId !== undefined || scenario.existingPerson !== undefined ||
        scenario.governmentForm !== undefined || scenario.onboarding !== undefined ||
        !bookmark || !Array.isArray(scenario.bookmarkIds) || scenario.bookmarkIds.indexOf(bookmark.id) < 0 ||
        !standardFamily(scenario) ||
        !Number.isInteger(scenario.tier) || !FB.station.isFreeUnlanded(scenario.tier, null) ||
        !FB.startStoryTracks(scenario, scenario.fixedProvinceId, stories, bookmark).length) return null;
    var realm = (bookmark.realms || []).find(function (r) { return r && r.id === b.realmId; });
    var mobile = realm && realm.mobile, guard = mobile && mobile.guardedParty;
    var opening = mobile && mobile.opening, actors = bookmark.opening && bookmark.opening.actors;
    var person = actors && own(actors, b.actorId) && actors[b.actorId];
    var principal = opening && Array.isArray(opening.principals) && opening.principals.find(function (row) {
      return row && row.memberId === opening.leaderMemberId;
    });
    if (!guard || !plain(guard.location) || !mobile.command ||
        !Array.isArray(guard.actorIds) || guard.actorIds[0] !== b.actorId ||
        !principal || !principal.person || ['opening_actor','realm_ruler'].indexOf(principal.person.kind) < 0 ||
        principal.person.kind === 'realm_ruler' && principal.person.realmId !== b.realmId || principal.person.actorId !== b.actorId ||
        FB.governments.problems(realm.government).length ||
        !FB.governments.resolve(realm.government).use.succession.commandLeadership ||
        !person || person.ref || !person.name || person.name !== scenario.characterName ||
        person.sex !== scenario.sex || person.culture !== scenario.startCulture || person.religion !== scenario.startReligion ||
        !Number.isInteger(person.born) || !bookmark.date || bookmark.date.year - person.born !== scenario.startAge ||
        scenario.startAge < 16 || scenario.startAge > 80 || person.home !== scenario.fixedProvinceId ||
        guard.location.countyId !== person.home || !(bookmark.provinces || []).some(function (p) {
          return p && p.id === person.home && !p.wasteland;
        }) || own(guard.location, 'siteId') && !FB.householdStories.localityValid({
          provinceId:person.home, siteId:guard.location.siteId }, bookmark)) return null;
    return { realm:realm, person:person, guard:guard };
  };
  /* Curated entries precede generated fill, as in world materialization.
     County-only guards use the ordinary first home; exact sites pin the slot. */
  /* The settlement entries a bookmark definition gives a county before the
     world is activated: its own presentations, else its settlement layout's
     entry. Activation applies the same layout, so an index here is the index
     in the activated county. Dates that load on demand keep their sites only
     in the layout, so reading province.settlements alone finds nothing. */
  FB.bookmarkProvinceSettlements = function (bookmark, province) {
    if (!bookmark || !province) return [];
    if (province.settlements) return province.settlements;
    var geography = FB.geography(FB.bookmarkGeography(bookmark)), layouts = FBDATA.settlementLayouts || {};
    var layoutId = bookmark.settlementLayout !== undefined ? bookmark.settlementLayout :
      own(layouts, bookmark.id) ? bookmark.id : geography && geography.defaultLayout;
    return layouts[layoutId] && layouts[layoutId][province.id] || [];
  };
  FB.startSettlementIndex = function (scenario, bookmark) {
    if (!scenario || scenario.originalPrincipal === undefined) return 0;
    var profile = FB.originalPrincipalStartProfile(scenario, bookmark);
    if (!profile) return -1;
    var location = profile.guard.location;
    if (!own(location, 'siteId')) return 0;
    var p = bookmark.provinces.find(function (p) { return p.id === location.countyId; });
    var entries = FB.bookmarkProvinceSettlements(bookmark, p);
    return entries.findIndex(function (entry) { return entry.site === location.siteId; });
  };
  FB.adoptStartingPrincipal = function (s, scenario) {
    if (!s || !s.start || s.turn !== 0 || s.start.originalPrincipal !== undefined ||
        s.start.existingPerson !== undefined || s.start.rulerRealmId !== undefined || !s.player) return false;
    var profile = FB.originalPrincipalStartProfile(scenario, FB.campaignBookmark(s));
    var b = scenario && scenario.originalPrincipal, me = b && FB.bookmarkActor(s, b.actorId);
    var mobile = b && FB.mobile.row(s, b.realmId), guard = mobile && mobile.guardedParty;
    if (!profile || !me || me.dead || s.player.charId !== me.id || !guard || guard.status !== 'guarded' ||
        guard.characterIds[0] !== me.id || mobile.leaderId !== me.id ||
        s.player.provinceId !== profile.guard.location.countyId ||
        s.player.homeSettlement !== FB.startSettlementIndex(scenario, FB.campaignBookmark(s)) ||
        FB.mobile.commandValid(s, b.realmId) || s.realms.player) return false;
    s.start.scenarioId = scenario.id;
    s.start.originalPrincipal = { version:1, realmId:b.realmId, actorId:b.actorId, charId:me.id,
      guardId:profile.guard.id, location:JSON.parse(JSON.stringify(profile.guard.location)), partyIds:guard.characterIds.slice() };
    me.role = null;
    return true;
  };
  FB.validateStartingPrincipal = function (s) {
    if (!s.start) return;
    var sc = FB.campaignStart(s);
    if (!own(s.start, 'originalPrincipal') && !(sc && sc.originalPrincipal !== undefined)) return;
    function bad() { throw new Error(FB.T('Invalid v4 save field at {path}.', { path:'state.start.originalPrincipal' })); }
    var b = s.start.originalPrincipal, profile = FB.originalPrincipalStartProfile(sc, FB.campaignBookmark(s));
    if (!plain(b) || Object.keys(b).sort().join(',') !== 'actorId,charId,guardId,location,partyIds,realmId,version' ||
        b.version !== 1 || !profile || s.start.rulerRealmId !== undefined || s.start.existingPerson !== undefined ||
        b.realmId !== profile.realm.id || b.actorId !== sc.originalPrincipal.actorId || b.guardId !== profile.guard.id ||
        !plain(b.location) || JSON.stringify(b.location) !== JSON.stringify(profile.guard.location) ||
        !Array.isArray(b.partyIds) || b.partyIds.length !== profile.guard.actorIds.length) bad();
    var original = FB.bookmarkActor(s, b.actorId), mobile = FB.mobile.row(s, b.realmId), guard = mobile && mobile.guardedParty;
    // Saved actor indexes retain identities when the wire codec omits char.id.
    var actors = s.bookmarkSetup && s.bookmarkSetup.actors || {};
    if (!original || actors[b.actorId] !== b.charId || own(original, 'id') && original.id !== b.charId ||
        original.born !== profile.person.born || original.sex !== profile.person.sex ||
        !guard || guard.characterIds[0] !== b.charId || JSON.stringify(guard.characterIds) !== JSON.stringify(b.partyIds)) bad();
    profile.guard.actorIds.forEach(function (id, i) {
      var person = FB.bookmarkActor(s, id);
      if (!person || actors[id] !== b.partyIds[i] || own(person, 'id') && person.id !== b.partyIds[i]) bad();
    });
    // The original remains provenance after death or a later player succession.
    // Current office, residence, private wealth and guard status have other owners.
  };
  /* Pure, revision-scoped selection. Never materialize while offering a life
     or checking a detached import. Court identity is independent of office. */
  FB.existingPersonStartProfile = function (scenario, bookmark, stories) {
    scenario = FB.startIdentity(scenario, bookmark);
    var binding = scenario && scenario.existingPerson;
    if (!plain(binding) || Object.keys(binding).sort().join(',') !== 'householdMemberIds,memberId,realmId' ||
        typeof binding.realmId !== 'string' || typeof binding.memberId !== 'string' ||
        scenario.rulerRealmId !== undefined || scenario.governmentForm !== undefined || scenario.onboarding !== undefined ||
        !Array.isArray(scenario.bookmarkIds) || !bookmark || scenario.bookmarkIds.indexOf(bookmark.id) < 0 ||
        !scenario.familyPresets || Object.keys(scenario.familyPresets).join(',') !== 'standard' ||
        !Number.isInteger(scenario.tier) || !FB.station.isFreeUnlanded(scenario.tier, null) ||
        !FB.startStoryTracks(scenario, scenario.fixedProvinceId, stories, bookmark).length) return null;
    var realm = (bookmark.realms || []).find(function (r) { return r && r.id === binding.realmId; });
    var court = realm && realm.royalCourt, members = court && court.members;
    if (!Array.isArray(members) || members.length > 24 || members.some(function (m) { return !plain(m); }) || !realm.ruler) return null;
    var person = members.find(function (m) { return m.id === binding.memberId; });
    var year = bookmark.date && bookmark.date.year;
    if (!person || typeof person.name !== 'string' || !person.name || person.id === RULER_LOCAL_ID || person.generated || person.alive === false || person.died !== undefined ||
        person.name !== scenario.characterName || person.sex !== scenario.sex ||
        person.culture !== scenario.startCulture || person.religion !== scenario.startReligion ||
        !Number.isInteger(person.born) || year - person.born !== scenario.startAge ||
        scenario.startAge < 16 || scenario.startAge > 80 ||
        !person.homeProvinceId || person.homeProvinceId !== scenario.fixedProvinceId ||
        !(bookmark.provinces || []).some(function (p) { return p && p.id === person.homeProvinceId && !p.wasteland; })) return null;
    var ids = binding.householdMemberIds;
    if (!Array.isArray(ids) || !ids.length || ids.length > 24 || ids.indexOf(person.id) < 0) return null;
    function close(m) {
      return m.id === person.id || person.fatherId === m.id || person.motherId === m.id ||
        person.spouseId === m.id || m.spouseId === person.id ||
        m.fatherId === person.id || m.motherId === person.id ||
        (person.siblingIds || []).indexOf(m.id) >= 0 ||
        person.fatherId && m.fatherId === person.fatherId || person.motherId && m.motherId === person.motherId;
    }
    if (ids.some(function (id, i) {
      var m = members.find(function (row) { return row.id === id; });
      return typeof id !== 'string' || ids.indexOf(id) !== i || !m || m.generated || m.alive === false ||
        m.died !== undefined || m.homeProvinceId !== person.homeProvinceId || !close(m);
    })) return null;
    // Ordinary spouses and dependent children already belong to a household.
    // Require the declaration to acknowledge every co-resident such person.
    if (members.some(function (m) {
      return m.link === undefined && m.alive !== false && (m.homeProvinceId || realm.capital) === person.homeProvinceId &&
        (person.spouseId === m.id || m.spouseId === person.id ||
         (m.fatherId === person.id || m.motherId === person.id) && !m.spouseId) && ids.indexOf(m.id) < 0;
    })) return null;
    var root = { id:RULER_LOCAL_ID, name:realm.ruler.name, sex:realm.ruler.sex || 'm', born:realm.ruler.born,
      fatherId:court.rulerFatherId, motherId:court.rulerMotherId, spouseId:court.spouseId, siblingIds:court.rulerSiblingIds || [] };
    var relatives = ids.slice(), byId = Object.create(null);
    byId.ruler = root;
    members.forEach(function (m) { byId[m.id] = m; });
    // A linked person of another realm joins through FB.materializeCourtLinks.
    function add(id) { if (id && byId[id] && byId[id].link === undefined && relatives.indexOf(id) < 0) relatives.push(id); }
    [person.fatherId, person.motherId, person.spouseId].concat(person.siblingIds || []).forEach(add);
    [root].concat(members).forEach(function (m) {
      if (m.spouseId === person.id || m.fatherId === person.id || m.motherId === person.id ||
          person.fatherId && m.fatherId === person.fatherId || person.motherId && m.motherId === person.motherId) add(m.id);
    });
    // Preserve known ancestors of this bounded family, including tombstones.
    for (var i = 0; i < relatives.length; i++) {
      var relative = byId[relatives[i]];
      add(relative.fatherId); add(relative.motherId);
    }
    if (relatives.some(function (id) { return byId[id].generated; })) return null;
    return { realm:realm, person:person, household:ids.map(function (id) { return byId[id]; }),
      family:relatives.sort().map(function (id) { return byId[id]; }) };
  };
  function selectedCharId(realmId, localId) {
    return FB.courtCharacterId('royal_' + realmId + '_authored_' + localId);
  }
  FB.startingHouseholdMember = function (s, cid) {
    var b = s && s.start && s.start.existingPerson;
    if (!b || !Array.isArray(b.household)) return false;
    var row = b.household.find(function (row) { return row.charId === cid; });
    if (!row) return false;
    var sc = FB.campaignStart(s);
    var bookmark = FB.campaignBookmark(s);
    var realm = bookmark && (bookmark.realms || []).find(function (r) { return r.id === b.realmId; });
    var original = sc && realm && realm.royalCourt && realm.royalCourt.members.find(function (m) { return m.id === row.memberId; });
    var c = s.chars[cid];
    // A later marriage leaves the original extended household under ordinary rules.
    var spouseId = original && original.spouseId ? selectedCharId(b.realmId, original.spouseId) : null;
    return !!(original && c && (!c.spouseId || c.spouseId === spouseId));
  };
  /* The player is a known person of a court, or of that person's original
     household, whatever private station the start gave them. */
  FB.startingCourtFigure = function (s) {
    var b = s.start && s.start.existingPerson;
    return !!b && b.household.some(function (row) { return row.charId === s.player.charId; });
  };
  FB.startSelectionReferencesCharacter = function (s, cid) {
    var b = s && s.start && s.start.existingPerson;
    var principal = s && s.start && s.start.originalPrincipal;
    var mobile = s && s.start && s.start.mobilePrincipal;
    return !!(b && b.familyIds.indexOf(cid) >= 0 || principal && principal.partyIds.indexOf(cid) >= 0 || mobile && mobile.charId === cid);
  };
  FB.adoptStartingPerson = function (s, scenario) {
    if (!s || !s.start || s.turn !== 0 || s.stories !== undefined || !s.player || s.player.charId ||
        s.start.existingPerson !== undefined) return null;
    var profile = FB.existingPersonStartProfile(scenario, FB.campaignBookmark(s));
    if (!profile) return null;
    var rid = profile.realm.id, person = profile.person;
    var member = FB.authoredRoyalMemberSnapshot(s, rid, person.id);
    if (!member || member.alive === false) return null;
    var existing = member.charId && s.chars[member.charId];
    if (existing && (existing.dead || FB.realmIdForRulerCharacter(s, existing) ||
        existing.name !== person.name || existing.born !== person.born ||
        existing.sex !== person.sex || existing.culture !== person.culture || existing.religion !== person.religion ||
        FB.characterResidence(s, existing) !== person.homeProvinceId)) return null;
    // Preflight the complete binding before the first materialization.
    if (profile.family.some(function (row) {
      var m = FB.authoredRoyalMemberSnapshot(s, rid, row.id);
      var cid = selectedCharId(rid, row.id), c = s.chars[cid];
      return !m || m.charId && m.charId !== cid || c && (!c.royalLine ||
        c.royalLine.realmId !== rid || c.royalLine.memberId !== m.id);
    })) return null;
    profile.family.forEach(function (row) {
      var m = FB.authoredRoyalMemberSnapshot(s, rid, row.id);
      FB.materializeRoyalMember(s, rid, m.id, { genealogy:true });
    });
    // Relink after all required ancestors and children exist.
    profile.family.forEach(function (row) {
      var m = FB.authoredRoyalMemberSnapshot(s, rid, row.id);
      FB.materializeRoyalMember(s, rid, m.id, { genealogy:true });
    });
    if (FB.materializeCourtLinks) FB.materializeCourtLinks(s, rid, FB.campaignBookmark(s).realms);
    var me = s.chars[selectedCharId(rid, person.id)];
    if (!me || me.dead || FB.realmIdForRulerCharacter(s, me) || me.name !== person.name ||
        me.born !== person.born || FB.characterResidence(s, me) !== person.homeProvinceId) return null;
    var household = profile.household.map(function (row) {
      return { memberId:row.id, charId:selectedCharId(rid, row.id) };
    });
    var family = profile.family.map(function (row) { return selectedCharId(rid, row.id); }).sort();
    s.start.scenarioId = scenario.id;
    s.start.existingPerson = { version:1, realmId:rid, memberId:person.id,
      charId:me.id, household:household, familyIds:family.sort() };
    s.player.inheritedHouseholdIds = household.filter(function (row) { return row.charId !== me.id; })
      .map(function (row) { return row.charId; });
    if (me.spouseId) s.roles.spouse = me.spouseId;
    if (me.spouseId || me.childrenIds.length) s.player.flags.tut_family_established = 1;
    me.role = null;
    return me;
  };
  FB.validateStartingPerson = function (s) {
    if (!s.start || !own(s.start, 'existingPerson')) return;
    function bad() { throw new Error(FB.T('Invalid v4 save field at {path}.', { path:'state.start.existingPerson' })); }
    var b = s.start.existingPerson;
    if (!plain(b) || Object.keys(b).sort().join(',') !== 'charId,familyIds,household,memberId,realmId,version' || b.version !== 1) bad();
    var sc = FB.campaignStart(s);
    var profile = FB.existingPersonStartProfile(sc, FB.campaignBookmark(s));
    if (!profile || s.start.rulerRealmId !== undefined || b.realmId !== profile.realm.id ||
        b.memberId !== profile.person.id || b.charId !== selectedCharId(b.realmId, b.memberId) ||
        !s.chars[b.charId] || s.chars[b.charId].born !== profile.person.born ||
        !Array.isArray(b.household) || b.household.length !== profile.household.length ||
        !Array.isArray(b.familyIds) || b.familyIds.length !== profile.family.length || b.familyIds.indexOf(b.charId) < 0) bad();
    b.household.forEach(function (row, i) {
      var expected = profile.household[i];
      if (!plain(row) || Object.keys(row).sort().join(',') !== 'charId,memberId' || row.memberId !== expected.id ||
          row.charId !== selectedCharId(b.realmId, row.memberId) || !s.chars[row.charId] ||
          b.familyIds.indexOf(row.charId) < 0) bad();
    });
    var expectedIds = profile.family.map(function (m) { return selectedCharId(b.realmId, m.id); }).sort();
    if (JSON.stringify(b.familyIds) !== JSON.stringify(expectedIds)) bad();
    profile.family.forEach(function (m) {
      var c = s.chars[selectedCharId(b.realmId, m.id)];
      if (!c || c.id !== selectedCharId(b.realmId, m.id) || c.born !== m.born || c.sex !== m.sex ||
          m.fatherId && c.fatherId !== selectedCharId(b.realmId, m.fatherId) ||
          m.motherId && c.motherId !== selectedCharId(b.realmId, m.motherId)) bad();
    });
  };
  /* Historical families. A ruler or court person begins inside the
     royalCourt of the realm declaration. A command, original-principal,
     mobile-principal or church office start declares its family on the start
     in the same member shape (scenario.family):
       playerMemberId  the member who is the start's own person
       founderId       optional: the player or an ancestor, the house founder
       dynasty         optional house name for members without one
       members         1 to 64 royalCourt members; actorId binds a member to
                       an existing opening actor, so actor and relative are
                       one character
     Siblings follow from shared parents. Pure: reads data only. */
  var FAMILY_LIMIT = 64;
  var FAMILY_FIELDS = ['id','name','generated','sex','born','culture','religion','alive','died','mar','trait',
    'homeProvinceId','fatherId','motherId','spouseId','actorId'];
  function startFamilyKind(scenario) {
    if (!scenario || scenario.existingPerson !== undefined) return null;
    if (scenario.originalPrincipal !== undefined) return 'originalPrincipal';
    if (scenario.mobilePrincipal !== undefined) return 'mobilePrincipal';
    if (typeof scenario.rulerRealmId !== 'string' || typeof scenario.governmentForm !== 'string' ||
        !own(FBDATA.governmentForms, scenario.governmentForm) || FB.governments.problems(scenario.governmentForm).length) return null;
    var use = FB.governments.resolve(scenario.governmentForm).use.succession;
    return use.commandLeadership ? 'command' : use.officeBound ? 'office' : null;
  }
  // The opening actor who is the start's own person, or null without one.
  function startFamilyPlayerActor(scenario, bookmark, kind) {
    var b = kind === 'originalPrincipal' ? scenario.originalPrincipal : kind === 'mobilePrincipal' ? scenario.mobilePrincipal : null;
    if (kind === 'originalPrincipal') return plain(b) && typeof b.actorId === 'string' ? b.actorId : null;
    var rid = b ? plain(b) && b.realmId : scenario.rulerRealmId;
    var realm = (bookmark.realms || []).find(function (r) { return r && r.id === rid; });
    if (kind === 'command') return realm ? FB.startCommandActorId(bookmark, realm, scenario.governmentForm) : null;
    if (kind !== 'mobilePrincipal') return null;
    var opening = realm && realm.mobile && realm.mobile.opening;
    var binding = opening && Array.isArray(opening.principals) && opening.principals.find(function (row) {
      return row && row.memberId === b.memberId;
    });
    return binding && binding.person && typeof binding.person.actorId === 'string' ? binding.person.actorId : null;
  }
  FB.startFamilyFaults = function (scenario, bookmark) {
    var f = scenario && scenario.family, errors = [];
    function fault(detail) { errors.push('family: ' + detail); }
    if (f === undefined) return errors;
    var kind = startFamilyKind(scenario);
    if (!kind) return ['family: only a command, original-principal, mobile-principal or church office start declares its family; a ruler or court person uses the realm’s royalCourt.'];
    if (!plain(f) || Object.keys(f).some(function (k) { return ['dynasty','founderId','playerMemberId','members'].indexOf(k) < 0; }) ||
        !Array.isArray(f.members) || !f.members.length || f.members.length > FAMILY_LIMIT)
      return ['family: needs playerMemberId and 1 to ' + FAMILY_LIMIT + ' members, with optional dynasty and founderId.'];
    if (!bookmark || !bookmark.date || !Number.isInteger(bookmark.date.year)) return ['family: needs a dated bookmark.'];
    var year = bookmark.date.year, provinces = Object.create(null), members = Object.create(null), bound = Object.create(null);
    var actors = bookmark.opening && plain(bookmark.opening.actors) ? bookmark.opening.actors : {};
    (bookmark.provinces || []).forEach(function (p) { if (p && !p.wasteland) provinces[p.id] = p; });
    if (f.dynasty !== undefined && (typeof f.dynasty !== 'string' || !f.dynasty.trim() || f.dynasty.length > 40))
      fault('invalid dynasty name.');
    f.members.forEach(function (m) {
      if (!plain(m) || typeof m.id !== 'string' || !/^[a-z][a-z0-9_]{0,79}$/.test(m.id) || m.id === RULER_LOCAL_ID || members[m.id]) {
        fault('invalid or duplicate member id.'); return;
      }
      members[m.id] = m;
      if (Object.keys(m).some(function (k) { return FAMILY_FIELDS.indexOf(k) < 0; })) fault('unsupported field for ' + m.id + '.');
      if (!(typeof m.name === 'string' && m.name.trim() && m.name.length <= 40) && m.generated !== true ||
          m.name !== undefined && m.generated === true ||
          m.generated !== undefined && typeof m.generated !== 'boolean' ||
          ['m','f'].indexOf(m.sex) < 0 || !Number.isInteger(m.born) || m.born > year ||
          !own(FBDATA.cultures, m.culture) || !FB.faithAssignable(m.religion, null) ||
          m.alive !== undefined && typeof m.alive !== 'boolean' ||
          m.died !== undefined && (!Number.isInteger(m.died) || m.died < m.born || m.died > year || m.alive !== false) ||
          m.mar !== undefined && (typeof m.mar !== 'number' || !isFinite(m.mar) || m.mar < 0) ||
          m.trait !== undefined && !own(FBDATA.traits, m.trait) ||
          m.homeProvinceId !== undefined && !provinces[m.homeProvinceId]) fault('invalid person ' + m.id + '.');
      if (m.actorId !== undefined) {
        var a = typeof m.actorId === 'string' && own(actors, m.actorId) && plain(actors[m.actorId]) ? actors[m.actorId] : null;
        // A church office start prepares no opening actors before its family.
        if (!a || kind === 'office' || a.ref || own(bound, m.actorId) || m.generated === true || m.alive === false ||
            a.name !== m.name || a.sex !== m.sex || a.born !== m.born || a.culture !== m.culture || a.religion !== m.religion ||
            m.homeProvinceId !== undefined && m.homeProvinceId !== a.home) fault('member ' + m.id + ' must match its opening actor.');
        if (typeof m.actorId === 'string') bound[m.actorId] = m.id;
      } else if (m.id === f.playerMemberId) {
        if (m.homeProvinceId !== undefined && m.homeProvinceId !== scenario.fixedProvinceId) fault('the player member lives at the start county.');
      } else if (m.alive !== false && m.homeProvinceId === undefined) fault('living member ' + m.id + ' needs a homeProvinceId.');
    });
    var player = typeof f.playerMemberId === 'string' && members[f.playerMemberId];
    var expected = startFamilyPlayerActor(scenario, bookmark, kind);
    if (!player) fault('playerMemberId must name a member.');
    else if (player.alive === false || player.generated === true || player.name !== scenario.characterName ||
        player.sex !== scenario.sex || player.culture !== scenario.startCulture || player.religion !== scenario.startReligion ||
        scenario.startAge !== undefined && year - player.born !== scenario.startAge ||
        (player.actorId || null) !== (expected || null)) fault('the player member must be the start’s own person.');
    else if (kind === 'office') {
      // The sitting holder is the realm's authored ruler.
      var seat = (bookmark.realms || []).find(function (r) { return r && r.id === scenario.rulerRealmId; });
      if (!seat || !plain(seat.ruler) || seat.ruler.name !== player.name || seat.ruler.born !== player.born)
        fault('the player member must be the office’s authored holder.');
    }
    Object.keys(members).forEach(function (id) {
      var m = members[id], a = typeof m.actorId === 'string' && plain(actors[m.actorId]) ? actors[m.actorId] : null;
      ['fatherId','motherId'].forEach(function (key) {
        var linked = a ? a[key === 'fatherId' ? 'father' : 'mother'] : undefined;
        if (m[key] === undefined) return;
        var parent = members[m[key]];
        if (!parent || parent.id === id || parent.sex !== (key === 'fatherId' ? 'm' : 'f') ||
            !Number.isInteger(parent.born) || m.born - parent.born < 12 ||
            parent.died !== undefined && m.born > parent.died + 1) fault('invalid ' + key + ' for ' + id + '.');
        else if (linked !== undefined && parent.actorId !== linked) fault('conflicting ' + key + ' for ' + id + '.');
      });
      if (m.spouseId !== undefined && m.spouseId !== null) {
        var spouse = members[m.spouseId];
        if (!spouse || spouse.id === id || spouse.alive === false || m.alive === false ||
            spouse.spouseId !== id || year - m.born < 16 || year - spouse.born < 16) fault('inconsistent spouse for ' + id + '.');
      }
    });
    var visiting = {}, done = {};
    function visit(id) {
      if (visiting[id]) { fault('genealogy cycle.'); return; }
      if (done[id] || !members[id]) return;
      visiting[id] = true;
      visit(members[id].fatherId); visit(members[id].motherId);
      delete visiting[id]; done[id] = true;
    }
    Object.keys(members).forEach(visit);
    if (f.founderId !== undefined) {
      var line = player ? [player.id] : [];
      for (var i = 0; i < line.length && i < FAMILY_LIMIT; i++) {
        var row = members[line[i]];
        [row && row.fatherId, row && row.motherId].forEach(function (pid) {
          if (typeof pid === 'string' && members[pid] && line.indexOf(pid) < 0) line.push(pid);
        });
      }
      if (typeof f.founderId !== 'string' || line.indexOf(f.founderId) < 0)
        fault('founderId must name the player member or one of their ancestors.');
    }
    return errors;
  };
  function startFamilyCharId(scenario, localId) { return 'kin_' + scenario.id + '_' + localId; }
  // The character a family member is, in a begun or restored campaign.
  function startFamilyCharacter(s, scenario, localId, playerId) {
    var f = scenario.family, m = f.members.find(function (row) { return row && row.id === localId; });
    var actors = s.bookmarkSetup && s.bookmarkSetup.actors || {};
    var id = !m ? null : m.id === f.playerMemberId ? playerId : m.actorId !== undefined ? actors[m.actorId] : startFamilyCharId(scenario, m.id);
    return id && s.chars[id] || null;
  }
  /* Materialize the declared family around the start's own person before
     adoption: dead ancestors as dead records, living relatives at their
     declared homes, actors bound in place. Ids derive from the start and the
     member, and every draw runs on a private stream keyed by the world seed,
     so neither the shared stream nor the uid counter moves. */
  FB.adoptStartFamily = function (s, scenario, me) {
    var f = scenario && scenario.family;
    if (f === undefined) return true;
    if (!s || !s.start || s.turn !== 0 || !me || me.dead || FB.startFamilyFaults(scenario, FB.campaignBookmark(s)).length) return false;
    var player = f.members.find(function (m) { return m.id === f.playerMemberId; });
    if (me.name !== player.name || me.sex !== player.sex || me.born !== player.born) return false;
    var chars = Object.create(null), used = {};
    used[me.id] = true;
    // Bind every existing person before the first record is made.
    for (var i = 0; i < f.members.length; i++) {
      var m = f.members[i];
      if (m.id === f.playerMemberId) { chars[m.id] = me; continue; }
      if (m.actorId === undefined) { if (s.chars[startFamilyCharId(scenario, m.id)]) return false; continue; }
      var actor = FB.bookmarkActor(s, m.actorId);
      if (!actor || actor.dead || used[actor.id]) return false;
      used[actor.id] = true; chars[m.id] = actor;
    }
    var key = 'start_family|' + String(s.seed || '').split('-')[0] + '|' + s.start.id + '|' + scenario.id + '|';
    f.members.forEach(function (m) {
      if (chars[m.id]) return;
      var c = FB.withSeed(key + m.id, function () {
        return FB.makeCharacter(s, { id:startFamilyCharId(scenario, m.id), name:m.generated ? undefined : m.name,
          sex:m.sex, culture:m.culture, religion:m.religion, born:m.born, dyn:f.dynasty || me.dyn || null,
          station:me.station, quality:2, traits:m.trait ? [m.trait] : undefined });
      });
      c.health = 8;
      if (m.generated) c.generated = true;
      if (m.mar !== undefined) c.skills.mar = m.mar;
      if (m.alive === false) {
        c.dead = true;
        if (m.died !== undefined) c.died = m.died;
      } else c.homeProvinceId = c.householdResidenceId = m.homeProvinceId;
      chars[m.id] = c;
    });
    f.members.forEach(function (m) {
      var c = chars[m.id];
      ['fatherId','motherId'].forEach(function (k) {
        var parent = m[k] && chars[m[k]], old = c[k] && c[k] !== (parent && parent.id) && s.chars[c[k]];
        if (!parent) return;
        // A declared parent replaces a generated one without a dangling child link.
        if (old) old.childrenIds = old.childrenIds.filter(function (id) { return id !== c.id; });
        c[k] = parent.id;
        if (parent.childrenIds.indexOf(c.id) < 0) parent.childrenIds.push(c.id);
      });
      if (m.spouseId) c.spouseId = chars[m.spouseId].id;
      if (f.dynasty && !c.dyn) c.dyn = f.dynasty;
    });
    if (me.spouseId) s.roles.spouse = me.spouseId;
    if (me.spouseId || me.childrenIds.length) s.player.flags.tut_family_established = 1;
    if (FB.ensureCharacterBynames) FB.ensureCharacterBynames(s);
    if (FB.touchFamily) FB.touchFamily();
    return true;
  };
  /* A ruler whose realm declares its court opens on that court's whole
     genealogy, the dead included, as a court person already does. The
     consort keeps its own path. A realm without a declaration keeps its
     bounded generated court, its draws and its ids. */
  FB.materializeStartingCourtGenealogy = function (s, rid) {
    var bookmark = FB.campaignBookmark(s);
    var realm = bookmark && (bookmark.realms || []).find(function (r) { return r && r.id === rid; });
    var court = realm && realm.royalCourt, r = s.realms[rid], succession = r && r.succession;
    if (!court || !Array.isArray(court.members) || !succession || !succession.authoredCourt) return false;
    var rows = court.members.map(function (m) { return FB.authoredRoyalMemberSnapshot(s, rid, m.id); })
      .filter(function (m) { return m && m.role !== 'consort'; });
    // Relink after every ancestor and child exists.
    rows.forEach(function (m) { FB.materializeRoyalMember(s, rid, m.id, { genealogy:true }); });
    rows.forEach(function (m) { FB.materializeRoyalMember(s, rid, m.id, { genealogy:true }); });
    // Linked people of other realms and their declared ancestors join the tree.
    if (FB.materializeCourtLinks) FB.materializeCourtLinks(s, rid, bookmark.realms);
    return true;
  };
  // Records are compared by identity: a restored record may omit its id.
  function ancestorOrSelf(s, founder, me) {
    var line = [me], seen = {};
    for (var i = 0; i < line.length && i < 256; i++) {
      if (line[i] === founder) return true;
      [line[i].fatherId, line[i].motherId].forEach(function (id) {
        var parent = typeof id === 'string' && own(s.chars, id) && s.chars[id];
        if (parent && !seen[id]) { seen[id] = true; line.push(parent); }
      });
    }
    return false;
  }
  /* The house founder a historical start declares: a start family's
     founderId, or the founderId of the royalCourt a ruler or court person
     belongs to. It must be the start's person or an ancestor already in the
     tree; every other start founds its own house. Pure. */
  FB.startHouseFounderId = function (s, scenario, me) {
    var founder = null;
    if (scenario && scenario.family !== undefined) {
      if (plain(scenario.family) && typeof scenario.family.founderId === 'string')
        founder = startFamilyCharacter(s, scenario, scenario.family.founderId, me.id);
    } else if (scenario) {
      var kind = startFamilyKind(scenario);
      var rid = scenario.existingPerson ? plain(scenario.existingPerson) && scenario.existingPerson.realmId :
        typeof scenario.rulerRealmId === 'string' && !kind ? scenario.rulerRealmId : null;
      var bookmark = rid && FB.campaignBookmark(s);
      var realm = bookmark && (bookmark.realms || []).find(function (r) { return r && r.id === rid; });
      var court = realm && realm.royalCourt;
      var member = court && typeof court.founderId === 'string' && FB.authoredRoyalMemberSnapshot(s, rid, court.founderId);
      founder = member && member.charId && s.chars[member.charId] || null;
      // A founder declared by another realm's court is followed across the link.
      if (!founder && court && typeof court.founderId === 'string' && FB.courtLinkCharacter)
        founder = FB.courtLinkCharacter(s, bookmark.realms, rid, court.founderId);
    }
    return founder && ancestorOrSelf(s, founder, me) ? founder.id : me.id;
  };
  // Existing delegates are resolved from their constituency declaration.
  // This is a pure identity read; generated names remain campaign facts.
  FB.startCommandActorId = function (bookmark, realm, formId) {
    if (!bookmark || !realm || FB.governments.problems(formId).length ||
        realm.mobile && realm.mobile.guardedParty!==undefined ||
        !FB.governments.resolve(formId).use.succession.commandLeadership) return null;
    var opening = realm.mobile && realm.mobile.command && realm.mobile.opening;
    var binding = opening && Array.isArray(opening.principals) && opening.principals.filter(function (row) {
      return row && row.memberId === opening.leaderMemberId;
    })[0];
    var id = binding && binding.person && binding.person.actorId;
    var actors = bookmark.opening && bookmark.opening.actors;
    var actor = typeof id === 'string' && actors && Object.prototype.hasOwnProperty.call(actors, id) && actors[id];
    return actor && !actor.ref && typeof actor.name === 'string' && actor.name ? id : null;
  };
  FB.startRulerProfile = function (bookmark, realm, formId) {
    if (!bookmark || !realm || FB.governments.problems(formId).length) return null;
    var form = FB.governments.resolve(formId);
    if (form.use.succession.commandLeadership) {
      var actorId = FB.startCommandActorId(bookmark, realm, formId);
      return actorId ? bookmark.opening.actors[actorId] : null;
    }
    // A church office is held by a named person: the realm's authored ruler.
    if (!form.use.succession.delegatedLeadership || form.use.succession.officeBound) return realm.ruler || null;
    var province = (bookmark.provinces || []).find(function (p) { return p.id === realm.capital; });
    var seed = realm.representative;
    return realm.constituency && seed && province ? {
      name:seed.name,sex:seed.sex || 'm',culture:province.culture
    } : null;
  };
  FB.startRulerFaith = function (bookmark, realm) {
    if (!bookmark || !realm) return null;
    var actorId = FB.startCommandActorId(bookmark, realm, realm.government);
    if (actorId) return bookmark.opening.actors[actorId].religion;
    var capital = (bookmark.provinces || []).find(function (p) { return p.id === realm.capital; });
    return realm.religion || (capital ? capital.religion : null);
  };
  /* Birthplace eligibility is pure and declaration-scoped, before a world or
     household exists. All new-campaign entry points share this gate. */
  /* A start's birthplaces rule names where it may begin as a union of typed
     selectors, resolved against the world revision being played:
       institutions   local institution kinds; their declared counties
       capitalsOf     government form ids; capitals of realms with that form
       realms         realm ids; counties those realms hold at the opening
       counties       county ids
       storyCounties  true: the start's own trackLocations counties
     The same rule therefore follows each revision's own declarations. */
  FB.startBirthplaces = function (scenario, bookmark) {
    var rule = scenario && scenario.birthplaces;
    if (!rule || !bookmark) return null;
    var places = Object.create(null);
    var kinds = rule.institutions || [], forms = rule.capitalsOf || [], realms = rule.realms || [];
    var institutions = bookmark.localInstitutions || {};
    Object.keys(institutions).forEach(function (id) {
      var d = institutions[id];
      if (d && d.provinceId && kinds.indexOf(d.kind) >= 0) places[d.provinceId] = true;
    });
    (bookmark.realms || []).forEach(function (r) {
      if (r && r.capital && forms.indexOf(r.government) >= 0) places[r.capital] = true;
    });
    if (realms.length) (bookmark.provinces || []).forEach(function (p) {
      if (realms.indexOf(p.realm) >= 0) places[p.id] = true;
    });
    (rule.counties || []).forEach(function (id) { places[id] = true; });
    var trackPlaces = FB.startTrackSet(scenario, bookmark).trackLocations || {};
    if (rule.storyCounties === true) Object.keys(trackPlaces).forEach(function (track) {
      (trackPlaces[track] || []).forEach(function (id) { places[id] = true; });
    });
    return places;
  };
  /* broughtFrom marks a start for somebody brought alone from elsewhere. Each
     row gives a culture and religion, for the counties it lists or for every
     county of the start. They replace the communities of the county in the
     choices, and no relatives are generated. Null for an ordinary start. */
  FB.startOrigins = function (scenario, provinceId) {
    var rows = scenario && scenario.broughtFrom;
    return rows ? rows.filter(function (row) { return !row.counties || row.counties.indexOf(provinceId) >= 0; }) : null;
  };
  function idRows(list) {
    return Array.isArray(list) && list.length > 0 && list.every(function (id, i) {
      return typeof id === 'string' && !!id && list.indexOf(id) === i;
    });
  }
  FB.startOriginFault = function (scenario, cultures, religions) {
    var rows = scenario.broughtFrom;
    if (!Array.isArray(rows) || !rows.length || rows.length > 16) return 'must list one to sixteen origins.';
    if (['fixedProvinceId','startCulture','startReligion','rulerRealmId','existingPerson','originalPrincipal','mobilePrincipal']
      .some(function (field) { return own(scenario, field); })) return 'cannot join a fixed place, people or person.';
    if (!standardFamily(scenario)) return 'needs the standard family preset alone.';
    return rows.every(function (row) {
      return plain(row) && Object.keys(row).every(function (key) { return ['culture','religion','counties'].indexOf(key) >= 0; }) &&
        typeof row.culture === 'string' && own(cultures, row.culture) &&
        typeof row.religion === 'string' && own(religions, row.religion) &&
        (row.counties === undefined || idRows(row.counties));
    }) ? '' : 'needs a known culture and religion, and unique counties where listed.';
  };
  /* pathIntros gives a bound start its own opening text for the rise paths it
     names. A path it leaves out keeps the start's ordinary text. */
  FB.startPathIntroFault = function (scenario, paths) {
    var rows = scenario.pathIntros, ids = plain(rows) ? Object.keys(rows) : [];
    if (!ids.length || ids.length > 256) return 'must give text for one to 256 rise paths.';
    if (!FB.station.isSerf(scenario, null)) return 'belongs to a bound start.';
    return ids.every(function (id) {
      return own(paths, id) && typeof rows[id] === 'string' && !!rows[id].trim() && rows[id].length <= 2000;
    }) ? '' : 'needs a known rise path and text for each entry.';
  };
  /* The rise path a new household of this start and community would be on, or
     null. Pure: it reads declarations before any campaign exists. */
  FB.startPathId = function (scenario, bookmark, community) {
    if (!scenario || !bookmark || !bookmark.date || !community) return null;
    var effects = scenario.startEffects || {};
    return FB.risePaths.idFor({ date:{ year:bookmark.date.year }, start:{ id:bookmark.id }, faiths:{}, cultures:{},
      player:{ charId:'start', profession:scenario.profession, flags:effects.flags || {} } },
      { id:'start', culture:community.culture, religion:community.religion });
  };
  FB.startProvinceAllowed = function (scenario, bookmark, provinceId, stories) {
    scenario = FB.startIdentity(scenario, bookmark);
    if (!scenario || !bookmark || scenario.fixedProvinceId && scenario.fixedProvinceId !== provinceId) return false;
    var province = (bookmark.provinces || []).find(function (p) { return p.id === provinceId; });
    if (!province || province.wasteland) return false;
    if (scenario.originalPrincipal !== undefined && !FB.originalPrincipalStartProfile(scenario, bookmark, stories)) return false;
    if (scenario.mobilePrincipal !== undefined && !FB.mobilePrincipalStartProfile(scenario, bookmark, stories)) return false;
    if (scenario.rulerRealmId && !FB.governments.problems(scenario.governmentForm).length &&
        FB.governments.resolve(scenario.governmentForm).use.succession.commandLeadership) {
      var commandRealm = (bookmark.realms || []).find(function (r) { return r.id === scenario.rulerRealmId; });
      if (!FB.startCommandActorId(bookmark, commandRealm, scenario.governmentForm) ||
          commandRealm.mobile.origin !== provinceId) return false;
    }
    var locations = bookmark.startLocations && bookmark.startLocations[scenario.id];
    if (locations !== undefined && (!Array.isArray(locations) || locations.indexOf(provinceId) < 0)) return false;
    var birthplaces = FB.startBirthplaces(scenario, bookmark);
    if (birthplaces && !birthplaces[provinceId]) return false;
    var origins = FB.startOrigins(scenario, provinceId);
    if (origins && !origins.length) return false;
    var realm = (bookmark.realms || []).find(function (r) { return r.id === province.realm; });
    var required = (scenario.systems || []).concat(scenario.system ? [scenario.system] : []);
    return required.every(function (id) {
      var court = realm && FB.systems.subject(id).court ? realm : null;
      return FB.systems.enabledForBookmark(bookmark, id, court && FB.startRulerFaith(bookmark, court) || province.religion,
        realm && realm.government, court && court.ruler && court.ruler.culture || province.culture || null);
    });
  };
  /* A track may name the counties where its story takes place. The same
     beginning elsewhere is an ordinary household without that track. */
  FB.startTrackSet = function (scenario, bookmark) {
    var policy = bookmark && bookmark.startTrackOverrides;
    var row = policy && plain(policy.entries) && scenario && own(policy.entries, scenario.id) && policy.entries[scenario.id];
    return row || scenario || {};
  };
  /* Pure structural validation; world validation below owns effective places,
     story dependencies and all ordinary start eligibility. */
  FB.startTrackOverrideFaults = function (bookmark, scenarios, stories, scenarioId, shapeOnly) {
    var policy = bookmark && bookmark.startTrackOverrides, errors = [];
    if (policy === undefined) return errors;
    function fault(text) { errors.push('startTrackOverrides: ' + text); }
    function keys(value, allowed) {
      return plain(value) && Object.keys(value).every(function (key) { return allowed.indexOf(key) >= 0; });
    }
    function ids(value, min) {
      return Array.isArray(value) && value.length >= min && value.length <= 512 && value.every(function (id, i) {
        return typeof id === 'string' && id.length > 0 && id.length <= 200 && value.indexOf(id) === i;
      });
    }
    if (!keys(policy, ['schema','entries']) || policy.schema !== 1 || !plain(policy.entries) ||
        !Object.keys(policy.entries).length || Object.keys(policy.entries).length > 128) {
      fault('needs schema 1 and 1-128 scenario entries.'); return errors;
    }
    if (shapeOnly) return errors;
    Object.keys(policy.entries).forEach(function (id) {
      if (scenarioId !== undefined && id !== scenarioId) return;
      var row = policy.entries[id], scenario = scenarios.find(function (sc) { return sc.id === id; });
      if (!scenario || !FB.startSelectorReport(scenario, bookmark).matches ||
          scenario.fixedProvinceId && !(bookmark.provinces || []).some(function (p) {
            return p && p.id === scenario.fixedProvinceId && !p.wasteland;
          }) || scenario.rulerRealmId && !(bookmark.realms || []).some(function (r) {
            return r && r.id === scenario.rulerRealmId;
          })) fault('unknown or excluded scenario ' + id + '.');
      if (!keys(row, ['tracks','trackLocations']) || !ids(row.tracks, 0)) {
        fault(id + ' needs a complete unique player-track list.'); return;
      }
      row.tracks.forEach(function (track) {
        var story = (stories || FB.stories).get(track);
        if (!story || story.kind !== 'track') fault(id + ' has unknown player track ' + track + '.');
      });
      if (row.trackLocations !== undefined && (!plain(row.trackLocations) ||
          Object.keys(row.trackLocations).length > 512)) { fault(id + ' has an invalid birthplace map.'); return; }
      Object.keys(row.trackLocations || {}).forEach(function (track) {
        if (row.tracks.indexOf(track) < 0 || !ids(row.trackLocations[track], 1))
          fault(id + ' has invalid places for selected track ' + track + '.');
      });
    });
    return errors;
  };
  FB.startTracks = function (scenario, provinceId, bookmark) {
    var selected = FB.startTrackSet(scenario, bookmark), places = selected.trackLocations || {};
    return (Array.isArray(selected.tracks) ? selected.tracks : []).filter(function (id) {
      return !Object.prototype.hasOwnProperty.call(places, id) ||
        Array.isArray(places[id]) && places[id].indexOf(provinceId) >= 0;
    });
  };
  /* Optional companion tracks still attach, but cannot supply a storyline.
     Import validation uses its detached candidate registry. */
  FB.startStoryTracks = function (scenario, provinceId, stories, bookmark) {
    return FB.startTracks(scenario, provinceId, bookmark).filter(function (id) {
      return (stories || FB.stories).isStoryline(id);
    });
  };
  /* A start whose ruler holds a church office that is not inherited. The
     office keeps its own succession, and the household is the holder's own
     family. Pure: reads the start declaration and its government only. */
  FB.startOfficeBound = function (scenario) {
    return !!(scenario && typeof scenario.rulerRealmId === 'string' && scenario.rulerRealmId &&
      typeof scenario.governmentForm === 'string' && own(FBDATA.governmentForms, scenario.governmentForm) &&
      !FB.governments.problems(scenario.governmentForm).length &&
      FB.governments.resolve(scenario.governmentForm).use.succession.officeBound);
  };
  /* officeFamily: the family of an office holder, who play on when the office
     passes by its own rules.
       tier       0 to 3, below the start's rank: the rank the family keeps
       house      the family name, 1 to 40 characters
       relatives  1 to 6 brothers and sisters of the holder:
         sex       m or f
         age       16 to 90 at the opening
         married   true or false; a married relative has a spouse
         role      a church career (one whose role is clergy or cloister)
                   open to the person's sex: in church service, unmarried
         children  up to 6 of { sex, age, role }, for a married relative
                   only, each at least 16 years younger than the parent
     Returns '' or the first fault. Pure. */
  FB.startOfficeFamilyFault = function (scenario) {
    var f = scenario && scenario.officeFamily;
    function only(o, keys) {
      return plain(o) && Object.keys(o).every(function (key) { return keys.indexOf(key) >= 0; });
    }
    function churchRole(o) {
      var career = typeof o.role === 'string' && own(FBDATA.careers, o.role) ? FBDATA.careers[o.role] : null;
      return !!career && FB.professionHasRole(o.role, ['clergy','cloister']) && !(career.maleOnly && o.sex === 'f') && o.age >= 16;
    }
    function person(o, min) {
      return (o.sex === 'm' || o.sex === 'f') && Number.isInteger(o.age) && o.age >= min && o.age <= 90 &&
        (o.role === undefined || churchRole(o));
    }
    if (!only(f, ['tier','house','relatives'])) return 'must be an object with only tier, house and relatives.';
    if (!FB.startOfficeBound(scenario)) return 'needs a ruler whose office is not inherited.';
    if (!Number.isInteger(f.tier) || f.tier < 0 || f.tier > 3 || !(f.tier < scenario.tier))
      return 'tier must be 0 to 3 and below the start’s own rank.';
    if (typeof f.house !== 'string' || !f.house.trim() || f.house.length > 40) return 'house must be a name of 1 to 40 characters.';
    if (!Array.isArray(f.relatives) || !f.relatives.length || f.relatives.length > 6) return 'relatives must list 1 to 6 people.';
    for (var i = 0; i < f.relatives.length; i++) {
      var r = f.relatives[i], at = 'relatives.' + i + ' ';
      if (!only(r, ['sex','age','married','role','children']) || !person(r, 16))
        return at + 'needs sex m or f, an age of 16 to 90 and, as any role, a church career open to that sex.';
      if (r.married !== undefined && typeof r.married !== 'boolean') return at + 'married must be true or false.';
      if (r.married && r.role !== undefined) return at + 'cannot be married and in church service.';
      if (r.children === undefined) continue;
      if (!Array.isArray(r.children) || r.children.length > 6) return at + 'children must list up to 6 people.';
      if (r.children.length && !r.married) return at + 'has children only when married.';
      for (var j = 0; j < r.children.length; j++) {
        var c = r.children[j];
        if (!only(c, ['sex','age','role']) || !person(c, 0) || c.age > r.age - 16)
          return at + 'children.' + j + ' needs sex m or f and an age at least 16 below the parent’s.';
      }
    }
    return '';
  };
  /* landlessRank: a rank a known person holds without land, such as a khan
     of a following or a court office, kept for life (FB.station.personalRank).
       tier   3 to 7, above the start's own rank
       title  optional display title of 1 to 40 characters; without it the
              rank word of the person's culture and faith is used
     Only for a fixed person (existingPerson, originalPrincipal,
     mobilePrincipal, or the leader of a command that holds no land) whose
     start rank holds no land. Returns '' or the first fault. Pure. */
  FB.startLandlessRankFault = function (scenario) {
    var f = scenario && scenario.landlessRank;
    if (!plain(f) || Object.keys(f).some(function (key) { return key !== 'tier' && key !== 'title'; }))
      return 'must be an object with only tier and title.';
    var command = typeof scenario.rulerRealmId === 'string' && typeof scenario.governmentForm === 'string' &&
      own(FBDATA.governmentForms, scenario.governmentForm) && !FB.governments.problems(scenario.governmentForm).length &&
      !!FB.governments.resolve(scenario.governmentForm).use.succession.commandLeadership;
    if (!command && !own(scenario, 'existingPerson') && !own(scenario, 'originalPrincipal') && !own(scenario, 'mobilePrincipal'))
      return 'needs a fixed person: existingPerson, originalPrincipal, mobilePrincipal or a command leader.';
    if (!Number.isInteger(scenario.tier) || !FB.station.isFreeUnlanded(scenario.tier, null))
      return 'needs a start that begins without land.';
    if ([3,4,5,6,7].indexOf(f.tier) < 0 || !(f.tier > scenario.tier))
      return 'tier must be 3 to 7 and above the start’s own rank.';
    if (f.title !== undefined && (typeof f.title !== 'string' || !f.title.trim() || f.title.length > 40))
      return 'title must be 1 to 40 characters.';
    return '';
  };
  /* The rank title a start card shows: the authored title, else the rank
     word of the start's culture and faith. '' without a valid rank. Pure. */
  FB.startLandlessRankTitle = function (scenario) {
    if (!scenario || scenario.landlessRank === undefined || FB.startLandlessRankFault(scenario)) return '';
    var f = scenario.landlessRank;
    if (f.title !== undefined) return FB.dataText(null, null, 'scenario', scenario.id, scenario, 'landlessRank.title', {});
    return FB.lexicon.renderRank(FB.lexicon.rank(null, f.tier, { faith:scenario.startReligion,
      culture:scenario.startCulture, sex:scenario.sex === 'f' ? 'f' : 'm', viewer:null }));
  };
  /* The saved rank: { version:1, tier, charId, realmId }. Absent in saves
     from before the field and in starts without it. The saved record is the
     person's rank; a later change to the start's data does not alter it. */
  FB.validateLandlessRank = function (s) {
    if (!s || !s.player || !own(s.player, 'landlessRank')) return;
    var r = s.player.landlessRank;
    if (!plain(r) || Object.keys(r).sort().join(',') !== 'charId,realmId,tier,version' || r.version !== 1 ||
        [3,4,5,6,7].indexOf(r.tier) < 0 || typeof r.charId !== 'string' || !r.charId ||
        r.realmId !== null && (typeof r.realmId !== 'string' || !r.realmId || r.realmId.length > 160))
      throw new Error(FB.T('Invalid v4 save field at {path}.', { path:'state.player.landlessRank' }));
  };
  /* The sitting holder of the start's office. Resources are initialized
     first, so the office ledger already names this person. */
  FB.prepareStartingOfficeHolder = function (s, scenario) {
    var E = FB.ecclesiasticalGovernment, rid = scenario && scenario.rulerRealmId;
    if (!s || s.turn !== 0 || !s.player || s.player.charId !== null || !FB.startOfficeBound(scenario) ||
        scenario.officeFamily !== undefined && FB.startOfficeFamilyFault(scenario) || !E || !E.row(s, rid)) return null;
    var c = E.incumbent(s, rid);
    return c && !c.dead && c.name === scenario.characterName && c.sex === scenario.sex ? c : null;
  };
  /* The holder's brothers and sisters, their spouses and children, all at the
     start county. Parents are recorded and already dead, so the holder's own
     kin come first among the heirs. Seeded draws only. */
  FB.prepareStartingOfficeFamily = function (s, scenario, me) {
    var f = scenario && scenario.officeFamily;
    if (f === undefined) return true;
    if (!me || FB.startOfficeFamilyFault(scenario)) return false;
    var year = s.date.year, home = scenario.fixedProvinceId, place = FB.world.byId[home];
    var station = FB.station.socialClass({ tier:f.tier }, s);
    function make(opts) {
      var c = FB.makeCharacter(s, Object.assign({ culture:me.culture, religion:me.religion, station:station, traitsN:1 }, opts));
      c.health = 8; c.homeProvinceId = home;
      return c;
    }
    me.dyn = f.house; me.byname = '';
    var births = f.relatives.map(function (r) { return year - r.age; }).concat([me.born]);
    var last = Math.max.apply(null, births), first = Math.min.apply(null, births);
    var dad = me.fatherId && s.chars[me.fatherId], mom = me.motherId && s.chars[me.motherId];
    if (!dad || !mom) {
      dad = make({ sex:'m', born:first - FB.ri(22, 36), role:'parent', dyn:f.house, quality:1 });
      mom = make({ sex:'f', born:first - FB.ri(18, 30), role:'parent' });
      dad.dead = mom.dead = true;
      dad.died = Math.max(last, year - FB.ri(1, 15)); mom.died = Math.max(last, year - FB.ri(1, 15));
      dad.spouseId = mom.id; mom.spouseId = dad.id;
      FB.sealMarriageLineage(s, dad, mom, 'paternal');
      me.fatherId = dad.id; me.motherId = mom.id;
      dad.childrenIds.push(me.id); mom.childrenIds.push(me.id);
    }
    f.relatives.forEach(function (r) {
      var sib = make({ sex:r.sex, born:year - r.age, dyn:f.house, role:r.role || 'sibling',
        fatherId:dad.id, motherId:mom.id, quality:1 });
      dad.childrenIds.push(sib.id); mom.childrenIds.push(sib.id);
      if (!r.married) return;
      var eldest = Math.max.apply(null, (r.children || []).map(function (c) { return c.age; }).concat([0]));
      var spouse = make({ sex:r.sex === 'm' ? 'f' : 'm', born:Math.min(sib.born + FB.ri(-4, 4), year - eldest - 16) });
      spouse.dyn = FB.dynastyName(me.culture, spouse.name, place ? place.name : '', spouse.sex, s);
      sib.spouseId = spouse.id; spouse.spouseId = sib.id;
      FB.sealMarriageLineage(s, sib, spouse, FB.preferredMarriageLineage(s, sib, spouse));
      (r.children || []).forEach(function (c) {
        var child = make({ sex:c.sex, born:year - c.age, role:c.role || null,
          dyn:FB.childDynastySource(s, sib, spouse, true).dyn,
          fatherId:sib.sex === 'm' ? sib.id : spouse.id, motherId:sib.sex === 'm' ? spouse.id : sib.id });
        sib.childrenIds.push(child.id); spouse.childrenIds.push(child.id);
      });
    });
    return true;
  };
  /* The rank an heir of an office holder's family takes: the family's own
     rank, while the house holds no realm or land of its own above it. null
     for every other campaign. Pure. */
  FB.startOfficeFamilyTier = function (s) {
    var scenario = s && s.player && FB.campaignStart(s), f = scenario && scenario.officeFamily, p = s && s.player;
    if (!f || !FB.startOfficeBound(scenario) || FB.startOfficeFamilyFault(scenario) ||
        s.realms.player && s.realms.player.alive || (p.provs || []).length ||
        FB.directSettlements && FB.directSettlements(s).length || !(p.tier > f.tier)) return null;
    return f.tier;
  };
  /* Whether this person holds, or held until now, the start's church office.
     Read after a death or resignation too, before the office is filled. */
  FB.startOfficeHolder = function (s, cid) {
    var scenario = s && s.start && FB.campaignStart(s), E = FB.ecclesiasticalGovernment;
    var rid = scenario && scenario.rulerRealmId, c = s && s.chars[cid];
    if (!c || !E || !FB.startOfficeBound(scenario) || !E.row(s, rid)) return null;
    var row = E.row(s, rid), incumbent = E.incumbent(s, rid), heads = s.religiousHeads || {};
    var vacancy = s.religiousHeadVacancies && s.religiousHeadVacancies[row.officeId];
    var papal = E.profile(s, rid).source === 'papal_election';
    // A pope's record outlives the claim; a local holder leaves a vacancy.
    var held = !!incumbent && incumbent.id === cid || (papal ?
      c.papalRealmId === rid && c.papalOffice === 'pope' && !!c.dead :
      heads[row.officeId] === cid || heads[row.officeId] === null && !!vacancy && vacancy.formerHolder === cid);
    return held ? rid : null;
  };
  /* The answer follows the campaign's start stamp and catalogue definitions.
     Neither changes inside one simulated day, where stories ask it repeatedly. */
  var delegatedRead = null;
  function delegatedStart(s) {
    var day = FB.dayRead, start = s && s.start, old = delegatedRead;
    if (day && start && old && old.day === day && old.state === s && old.start === start &&
        old.scenarioId === start.scenarioId && old.id === start.id && old.revision === start.revision &&
        old.data === FBDATA) return old.value;
    var scenario = FB.campaignStart(s);
    // A church office is held, not inherited, so its realm is never adopted.
    var value = !!(scenario && scenario.rulerRealmId && !FB.governments.problems(scenario.governmentForm).length &&
      (FB.governments.resolve(scenario.governmentForm).use.succession.delegatedLeadership ||
       FB.governments.resolve(scenario.governmentForm).use.succession.commandLeadership ||
       FB.startOfficeBound(scenario)));
    delegatedRead = day && start ? {day:day, state:s, start:start, scenarioId:start.scenarioId, id:start.id,
      revision:start.revision, data:FBDATA, value:value} : null;
    return value;
  }
  FB.startRealmId = function (s, id) {
    return s && s.start && s.start.rulerRealmId === id && !delegatedStart(s) ? 'player' : id;
  };
  var realmFields = ['realmId','patronRealmId','federateRealmId','institutionId',
    'ownerId','holderId','controllerId','applicantRealmId','targetOwnerId','owner',
    'issuerRealmId','payerRealmId','beneficiaryRealmId','nomineeRealmId','scopeRealmId',
    'grantorRealmId','lenderRealmId',
    'liege','realm','fromRid','toRid','a','b'];
  function references(value, from, preparation) {
    if (!value || typeof value !== 'object') return;
    if ((value.kind === 'realm' || value.type === 'realm') && value.id === from) value.id = 'player';
    realmFields.forEach(function (key) {
      if (value[key] === from) value[key] = 'player';
    });
    // Opening provenance retains declaration ids. Live institutions, carrier
    // references and accounts below still use the ordinary player alias.
    Object.keys(value).forEach(function (key) {
      if (key !== 'openingBindings' && key !== 'openingJurisdiction' &&
          !(preparation && key === 'bindings')) references(value[key], from);
    });
    ['ownerIds','remnantRealmIds','revoltRealmIds','branchRealmIds'].forEach(function (key) {
      if (Array.isArray(value[key])) value[key] = value[key].map(function (id) { return id === from ? 'player' : id; });
    });
    if (value.courtAnchors) rekey(value.courtAnchors, from);
    if (value.displacedCourts) rekey(value.displacedCourts, from);
    if (value.approvals) rekey(value.approvals, from);
  }
  function rekey(table, from) {
    if (!table || !Object.prototype.hasOwnProperty.call(table, from)) return;
    table.player = table[from]; delete table[from];
  }
  FB.startRealmDefinition = function (s, definition) {
    if (!s.start || !s.start.rulerRealmId || delegatedStart(s)) return definition;
    var out = JSON.parse(JSON.stringify(definition)), from = s.start.rulerRealmId;
    references(out, from);
    if (out.target && out.target.ownerIds) out.target.ownerIds = out.target.ownerIds.map(function (id) {
      return FB.startRealmId(s, id);
    });
    return out;
  };
  FB.adoptStartingRealm = function (s, scenario, options) {
    options = options || {};
    scenario = FB.startIdentity(scenario, FB.campaignBookmark(s));
    var id = scenario.rulerRealmId, realm = s.realms[id], p = s.player;
    if (!realm || !realm.alive || s.realms.player ||
        !FB.realmRulerCharacterSnapshot(s, id) ||
        FB.realmRulerCharacterSnapshot(s, id).id !== p.charId) return false;
    var me = s.chars[p.charId];
    var government = FB.political.government(s, { kind:'realm', id:id });
    if (!government || government.formId !== scenario.governmentForm ||
        !FB.governments.forRealm(s,id).use.succession.commandLeadership &&
        FB.realmRank.tier({ rank:realm.rank, formId:government.formId }, s) !== scenario.tier) return false;
    s.start.rulerRealmId = id;
    s.start.scenarioId = scenario.id;
    s.start.onboarding = scenario.onboarding;
    var officeBound = FB.startOfficeBound(scenario);
    if (FB.governments.forRealm(s,id).use.succession.commandLeadership || officeBound ||
        FB.governments.support && FB.governments.support.isDelegated(s, id)) {
      // Public jurisdiction, serial ids and treasury stay with the institution.
      // The already selected delegate begins an ordinary private household.
      // A church office holder keeps the church role the office requires.
      p.provs = []; p.liege = id; p.gold = scenario.gold;
      if (!officeBound) me.role = null;
      s.politics = null;
      if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
      FB.rebuildRulerIndex(s); FB.invalidateRealmCache();
      if (!options.deferSetup && FB.ensureAgency) FB.ensureAgency(s);
      if (!options.deferSetup && FB.ensurePolitics) FB.ensurePolitics(s);
      return true;
    }
    var heldHeadOffices = FB.religionsHeadedBy(s,id).filter(function (faithId) {
      return FB.religionOf(faithId,s).head.holderKind !== 'character';
    }).map(function (faithId) {return FB.faithOfficeId(faithId,s);});
    p.provs = FB.realmHeldCounties(s, id).slice();
    p.liege = realm.liege || null;
    var publicCrown = FB.electiveCrown && FB.electiveCrown(s, id);
    var preserved = FB.treasuryPreservesStart(s,id);
    if (preserved) {
      s.start.publicTreasury = {schema:1,originalRealmId:id,realmId:'player',retirement:null};
      if (realm.treasury) realm.treasury.publicOwnerId = id;
    }
    p.gold = publicCrown || preserved ? scenario.gold : realm.treasury ? realm.treasury.gold : scenario.gold;
    if (s.treasuryAccounting && realm.treasury) {
      s.treasuryAccounting.playerMilitary = preserved ? 0 : realm.treasury.militaryAccrued || 0;
      s.treasuryAccounting.playerMilitaryLast = realm.treasury.militaryLast || 0;
    }
    if (!publicCrown && !preserved) delete realm.treasury;
    realm.id = 'player'; s.realms.player = realm; delete s.realms[id];
    // Adoption preserves the same office holder; it is not a new appointment.
    if (heldHeadOffices.length) {
      s.religiousHeads = s.religiousHeads || {};
      heldHeadOffices.forEach(function (officeId) {s.religiousHeads[officeId] = 'player';});
    }
    /* Keep the opening genealogy as a settlement identity record. The player
       household owns every living person and its ordinary succession; the
       compact court is no longer advanced or aged by the world tick. */
    var retainedSelection = (government.rules.selectionProfile || government.rules.aristocraticProfileId) && realm.succession;
    var settlementCourt = Object.keys(s.stories || {}).some(function (storyId) {
      var story = FB.stories.get(storyId), d = story && story.declaration;
      return d && ['succession_partition','designated_succession','treaty_settlement'].indexOf(d.type) >= 0 &&
        (d.actor.realmId === id || d.shares && d.shares.some(function (share) { return share.realmId === id; }));
    });
    var keptSettlementCourt = !retainedSelection && settlementCourt && realm.succession && realm.succession.members;
    if (keptSettlementCourt) {
      realm.succession.playerDynasty = true;
      realm.succession.settlementGenealogy = true;
      if (FB.adoptRoyalSettlementCourt) FB.adoptRoyalSettlementCourt(s, id);
    } else if (!retainedSelection) delete realm.succession;
    Object.keys(s.chars).forEach(function (cid) {
      var c = s.chars[cid];
      if (c.realmStanding) rekey(c.realmStanding, id);
      if (!retainedSelection && !keptSettlementCourt && c.royalLine && c.royalLine.realmId === id) delete c.royalLine;
    });
    Object.keys(s.owner).forEach(function (pid) {
      if (s.owner[pid] === id) s.owner[pid] = 'player';
      if (s.holder[pid] === id) s.holder[pid] = 'player';
    });
    Object.keys(s.realms).forEach(function (rid) {
      if (s.realms[rid].liege === id) s.realms[rid].liege = 'player';
    });
    references(s.chars, id); references(s.agency, id);
    references(s.authority, id); references(s.armies, id);
    // Agreement counterparties are realm ids; preserve them when the host
    // court is adopted without rewriting unrelated partner fields.
    if (FB.mobile) FB.mobile.remapAgreementPartners(s,id,'player');
    references(s.alliances, id); references(s.localInstitutions, id);
    references(s.settlementLordships, id);
    Object.keys(s.stories || {}).forEach(function (storyId) {
      var story = FB.stories.get(storyId);
      references(s.stories[storyId], id, story && story.declaration &&
        story.declaration.type === 'expedition_preparation');
    });
    references(s.bookmarkSetup, id);
    references(s.governmentSupport, id);
    rekey(s.authority && s.authority.governments, id);
    // An ordinary adopted crown now belongs to the existing household, as
    // on restore. Do not leave its first succession record for loading to add.
    if (!retainedSelection && !keptSettlementCourt &&
        !(FB.administrationProfile && FB.administrationProfile(s, 'player'))) {
      realm.succession = { playerDynasty:true,
        rulerGeneration:realm.ruler && realm.ruler.generation !== undefined ? realm.ruler.generation : 1,
        heirCharId:null };
    }
    if (retainedSelection && government.rules.aristocraticProfileId) FB.aristocracy.adopt(s,id);
    rekey(s.armyLogistics && s.armyLogistics.purses, id);
    ['realmTech','armyDown','armyDownSurvival','armyDetachmentDown','armyCohorts'].forEach(function (key) {
      rekey(s[key], id);
    });
    // This court already owns its seeded knowledge. Restore must not treat
    // adoption as the creation of a new player nation and seed it again.
    if (s.realmTech && s.realmTech.player) s.realmTech.player.historicalSeeded = 1;
    Object.keys(s.localInstitutions || {}).forEach(function (key) {
      var institution = s.localInstitutions[key];
      ['standing','petitions'].forEach(function (field) {
        var table = institution[field], old = 'realm:' + id;
        if (table && Object.prototype.hasOwnProperty.call(table, old)) {
          table['realm:player'] = table[old]; delete table[old];
        }
      });
    });
    if (FB.remapWarRealm) FB.remapWarRealm(s, id, 'player');
    me.role = null;
    if (me.spouseId) s.roles.spouse = me.spouseId;
    if (me.spouseId || me.childrenIds.length) p.flags.tut_family_established = 1;
    s.politics = null;
    if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
    FB.rebuildRulerIndex(s); FB.invalidateRealmCache();
    if (FB.bindPoliticalReligiousHeads) FB.bindPoliticalReligiousHeads(s, 'player');
    if (FB.invalidateSettlementLordships) FB.invalidateSettlementLordships(s);
    if (!options.deferSetup && FB.ensureAgency) FB.ensureAgency(s);
    if (!options.deferSetup && FB.ensurePolitics) FB.ensurePolitics(s);
    return true;
  };
  FB.validateStartingRealm = function (s) {
    if (!s.start || s.start.rulerRealmId === undefined) return;
    var scenario = FB.campaignStart(s);
    var original = s.start.storyAttachments;
    var requiredTracks = original ? original.tracks : scenario && scenario.tracks || [];
    if (!scenario || scenario.rulerRealmId !== s.start.rulerRealmId ||
        !scenario.bookmarkIds || scenario.bookmarkIds.indexOf(s.start.id) < 0 ||
        s.start.onboarding !== scenario.onboarding || requiredTracks.some(function (id) {
          return !s.stories || !s.stories[id];
        }))
      throw new Error(FB.T('Invalid v4 save field at {path}.', { path:'state.start.rulerRealmId' }));
  };
})();
