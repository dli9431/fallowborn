/* Living dynastic branches and negotiated regional government. These helpers
   contain no bookmark, historical-person or calendar selectors. */
(function () {
  'use strict';
  var linkedCourts = new WeakMap();
  /* The reserved declared id of a court's ruler, which no member may take. */
  var RULER_LOCAL_ID = 'ruler';
  function clone(row) { return JSON.parse(JSON.stringify(row)); }
  function origin(s, source) {
    return source === 'player' && s.start && s.start.rulerRealmId || source;
  }
  function branchId(rid, source, id, s) { return 'royal_' + origin(s, rid) + '_branch_' + origin(s, source) + '_' + id; }
  /* The player court is a saved genealogy, not a second succession engine.
     Current people and the ordinary heir review supply its living projection. */
  FB.royalSettlementFamily = function (s, rid) {
    var family = s.realms[rid] && s.realms[rid].succession;
    if (!family || !family.members) return null;
    if (rid !== 'player' || !family.settlementGenealogy) return family;
    var view = { members:{}, rulerMemberId:family.rulerMemberId, order:[] };
    Object.keys(family.members).forEach(function (id) {
      var row = family.members[id], c = row.charId && s.chars[row.charId];
      var current = clone(row);
      current.alive = row.alive !== false && (!row.charId || !!(c && !c.dead));
      current.name = c ? c.name : row.name;
      current.born = c ? c.born : row.born;
      view.members[id] = current;
    });
    var king = s.chars[s.player.charId];
    if (!king) return view;
    function memberFor(c) {
      var matches = Object.keys(view.members).filter(function (key) { return view.members[key].charId === c.id; });
      var id = matches.filter(function (key) { return !view.members[key].branchRef; })[0] || matches[0];
      if (id) return view.members[id];
      id = 'royal_player_person_' + c.id;
      return view.members[id] = { id:id, charId:c.id, name:c.name, sex:c.sex,
        born:c.born, alive:!c.dead, fatherId:null, parentId:null, childIds:[] };
    }
    view.rulerMemberId = memberFor(king).id;
    var children = FB.childrenOf ? FB.childrenOf(s, king) : (king.childrenIds || []).map(function (id) { return s.chars[id]; });
    children.forEach(function (c) {
      if (!c || c.dead || c.retired) return;
      var row = memberFor(c);
      if (!row.parentId && !row.fatherId) row.parentId = view.rulerMemberId;
      view.order.push(row.id);
    });
    view.order.sort(function (a, b) { return view.members[a].born - view.members[b].born || (a < b ? -1 : 1); });
    if (s.player.namedHeirId) view.order.sort(function (a, b) {
      return (view.members[b].charId === s.player.namedHeirId ? 1 : 0) -
        (view.members[a].charId === s.player.namedHeirId ? 1 : 0);
    });
    return view;
  };
  FB.royalSettlementPerson = function (s, rid, memberId) {
    if (rid !== 'player') return FB.materializeRoyalMember(s, rid, memberId);
    var family = FB.royalSettlementFamily(s, rid), member = family && family.members[memberId];
    return member && member.charId && s.chars[member.charId] || null;
  };
  FB.adoptRoyalSettlementCourt = function (s, formerId) {
    var family = s.realms.player && s.realms.player.succession;
    if (!family || !family.settlementGenealogy) return;
    Object.keys(s.realms).forEach(function (rid) {
      var other = s.realms[rid] && s.realms[rid].succession;
      if (!other || !other.members) return;
      Object.keys(other.members).forEach(function (id) {
        var ref = other.members[id].branchRef;
        if (ref && ref.realmId === formerId) ref.realmId = 'player';
      });
    });
    var links = linkedCourts.get(s) || {};
    if (links[formerId]) { links.player = links[formerId]; delete links[formerId]; }
    Object.keys(links).forEach(function (source) {
      if (links[source][formerId]) { links[source].player = true; delete links[source][formerId]; }
    });
    linkedCourts.set(s, links);
  };
  function copyBranch(s, rid, source, parentId) {
    var links = linkedCourts.get(s);
    if (!links) { links = {}; linkedCourts.set(s, links); }
    if (!links[source]) links[source] = {};
    links[source][rid] = true;
    var family = s.realms[rid].succession, other = s.realms[source].succession;
    var opening = Object.keys(other.members).filter(function (id) {
      return other.members[id].reignGeneration === 1 ||
        other.members[id].localId === RULER_LOCAL_ID;
    })[0] || other.rulerMemberId;
    function mapped(id) { return id ? branchId(rid, source, id, s) : null; }
    for (var id in other.members) {
      var original = other.members[id], row = clone(original), bid = mapped(id);
      delete row.localId;
      row.id = bid; row.branchRef = { realmId:source, memberId:id, parentId:parentId };
      // A son's consort is not the borrowing sovereign's consort.
      row.role = null;
      row.parentId = id === opening ? parentId : mapped(original.parentId);
      row.fatherId = id === opening ? parentId : mapped(original.fatherId);
      // A declared cross-realm mother in this court keeps the branch root's mother.
      row.motherId = id === opening ? linkedBranchMother(s, rid, source) : mapped(original.motherId);
      row.spouseMemberId = mapped(original.spouseMemberId);
      row.childIds = (original.childIds || []).map(mapped);
      row.siblingIds = (original.siblingIds || []).map(mapped);
      family.members[bid] = row;
    }
    var root = family.members[mapped(opening)], parent = family.members[parentId];
    if (parent && parent.childIds.indexOf(root.id) < 0) parent.childIds.push(root.id);
    var mother = root.motherId && family.members[root.motherId];
    if (mother && (mother.childIds = mother.childIds || []).indexOf(root.id) < 0) mother.childIds.push(root.id);
    var child = root.charId && s.chars[root.charId];
    if (child && parent && parent.charId) {
      child.fatherId = parent.charId;
      var father = s.chars[parent.charId];
      if (father && father.childrenIds.indexOf(child.id) < 0) father.childrenIds.push(child.id);
    }
    return root;
  }
  FB.linkRoyalBranch = function (s, rid, source, parentId) {
    var realm = s.realms[rid], other = s.realms[source];
    if (!realm || !other || !realm.alive || !other.alive || rid === source ||
        !realm.succession || !other.succession ||
        !realm.succession.members[parentId] || realm.succession.members[parentId].sex !== 'm' ||
        Object.keys(other.succession.members).some(function (id) { return !!other.succession.members[id].branchRef; }) ||
        FB.topRealm(s, source) !== rid) return null;
    var root = copyBranch(s, rid, source, parentId), family = realm.succession;
    family.dynasticOrder = family.dynasticOrder || family.order.slice();
    if (family.dynasticOrder.indexOf(root.id) < 0) family.dynasticOrder.push(root.id);
    FB.refreshRealmSuccession(s, rid);
    if (FB.touchFamily) FB.touchFamily();
    return root;
  };
  FB.syncRoyalBranches = function (s, rid) {
    var family = s.realms[rid] && s.realms[rid].succession, sources = {};
    if (!family) return;
    for (var id in family.members) {
      var row = family.members[id], ref = row.branchRef;
      if (ref && !sources[ref.realmId]) sources[ref.realmId] = ref.parentId;
    }
    for (var source in sources) {
      var other = s.realms[source];
      if (other && other.succession) copyBranch(s, rid, source, sources[source]);
    }
  };
  FB.syncLinkedRoyalCourts = function (s, source) {
    var links = linkedCourts.get(s), parents = links && links[source];
    if (!parents) return;
    for (var rid in parents) if (s.realms[rid] && s.realms[rid].alive)
      FB.refreshRealmSuccession(s, rid);
  };
  FB.materializeRoyalBranch = function (s, rid, memberId, opts) {
    var family = s.realms[rid] && s.realms[rid].succession;
    var row = family && family.members[memberId], ref = row && row.branchRef;
    var source = ref && s.realms[ref.realmId];
    var original = source && source.succession && source.succession.members[ref.memberId];
    if (!source || !source.alive || !original || original.branchRef) return null;
    if (ref.realmId === 'player') return original.charId && s.chars[original.charId] || null;
    // A compact borrowed member is filled by its own court's seeded stream.
    var person = original.role === 'consort'
      ? FB.materializeRealmConsort(s, ref.realmId, opts)
      : FB.materializeRoyalChild(s, ref.realmId, ref.memberId, opts);
    FB.syncRoyalBranches(s, rid);
    return person;
  };
  FB.linkedRoyalKinSnapshot = function (s, a, b) {
    if (!a || !b || !a.royalLine || !b.royalLine) return null;
    var al = a.royalLine, bl = b.royalLine, candidates = {}, links = linkedCourts.get(s) || {};
    if (al.realmId === bl.realmId || !links[al.realmId] && !links[bl.realmId]) return null;
    candidates[al.realmId] = true; candidates[bl.realmId] = true;
    for (var rid in links[al.realmId] || {}) candidates[rid] = true;
    for (var rid in links[bl.realmId] || {}) candidates[rid] = true;
    for (var rid in candidates) {
      var family = s.realms[rid] && s.realms[rid].succession;
      if (!family || !family.members) continue;
      var aid = al.realmId === rid ? al.memberId : branchId(rid, al.realmId, al.memberId, s);
      var bid = bl.realmId === rid ? bl.memberId : branchId(rid, bl.realmId, bl.memberId, s);
      if (family.members[aid] && family.members[bid]) return { family:family,
        a:{ royalLine:{ realmId:rid, memberId:aid } }, b:{ royalLine:{ realmId:rid, memberId:bid } } };
    }
    return null;
  };
  /* Accession consolidates the heir's own court, whether subordinate or
     independent. Characters keep identity; the retired court keeps genealogy. */
  FB.absorbRoyalBranch = function (s, rid, source) {
    var realm = s.realms[rid], other = s.realms[source];
    if (!realm || !other || !other.alive ||
        other.liege && FB.topRealm(s, source) !== rid) return false;
    var family = realm.succession;
    for (var id in family.members) {
      var row = family.members[id], ref = row.branchRef;
      if (!ref || ref.realmId !== source) continue;
      var original = other.succession.members[ref.memberId], c = row.charId && s.chars[row.charId];
      if (c) c.royalLine = { realmId:rid, memberId:id };
      row.role = original && original.role || null;
      if (row.role === 'consort' && row.consortGen === other.succession.rulerGeneration)
        row.consortGen = (family.rulerGeneration || 1) + 1;
      if (original) original.charId = null;
      delete row.branchRef;
    }
    for (var pid in s.holder) if (s.holder[pid] === source) s.holder[pid] = rid;
    for (var pid in s.owner) if (s.owner[pid] === source) s.owner[pid] = rid;
    for (var vid in s.realms) if (s.realms[vid].liege === source) s.realms[vid].liege = rid;
    if (s.player.liege === source && FB.changePlayerLiege) FB.changePlayerLiege(s, rid, 'realm:inheritance');
    if (FB.mergeRealmTech) FB.mergeRealmTech(s, rid, source);
    if (FB.remapWarRealm) FB.remapWarRealm(s, source, rid);
    FB.markRealmDead(s, source, { recipientId:rid });
    FB.invalidateRealmCache(); FB.rebuildRulerIndex(s);
    if (FB.touchFamily) FB.touchFamily();
    return true;
  };
  /* A declared child is filed under the father, so a reigning mother's own line
     would be missing from her court's order. Her children join it here in the
     court's usual order, ahead of collaterals. The base refresh then replaces
     a dead child with that child's living descendants. */
  function includeMotherLine(realm) {
    var family = realm && realm.alive && realm.succession;
    var ruler = family && family.authoredCourt && !family.settlementGenealogy &&
      family.members && family.members[family.rulerMemberId];
    if (!ruler || ruler.sex !== 'f') return;
    var missed = false;
    var children = Object.keys(family.members).filter(function (id) {
      var m = family.members[id];
      if (!m || m.role === 'consort' || m.motherId !== ruler.id && m.parentId !== ruler.id) return false;
      if (m.parentId !== ruler.id) missed = true;
      return true;
    });
    if (!missed) return;
    children.sort(function (a, b) {
      var left = family.members[a], right = family.members[b];
      if (left.sex !== right.sex) return left.sex === 'm' ? -1 : 1;
      return left.born - right.born || a.localeCompare(b);
    });
    family.dynasticOrder = children.concat((family.dynasticOrder || family.order || []).filter(function (id) {
      return children.indexOf(id) < 0;
    }));
  }
  var refreshRealmSuccession = FB.refreshRealmSuccession;
  FB.refreshRealmSuccession = function (s, rid) {
    includeMotherLine(s.realms[rid]);
    return refreshRealmSuccession.apply(this, arguments);
  };
  FB.designateRoyalHeir = function (s, rid, memberId) {
    var family = rid === 'player' ? FB.royalSettlementFamily(s, rid) : FB.refreshRealmSuccession(s, rid);
    if (!family || family.order.indexOf(memberId) < 0) return false;
    if (rid === 'player' && s.realms.player.succession.settlementGenealogy) {
      var person = family.members[memberId] && s.chars[family.members[memberId].charId];
      if (!person || person.dead || !FB.heirsOf(s).some(function (c) { return c.id === person.id; })) return false;
      s.player.namedHeirId = person.id;
      return true;
    }
    family.designatedHeirId = memberId;
    FB.refreshRealmSuccession(s, rid);
    return true;
  };
  FB.royalBranchEligible = function (s, rid, member) {
    var ref = member && member.branchRef, other = ref && s.realms[ref.realmId];
    var root = other && other.succession && other.succession.members[other.succession.rulerMemberId];
    return !ref || !other || !other.alive || !root || root.charId !== member.charId ||
      !other.liege || FB.topRealm(s, other.id) === rid;
  };
  /* A grant moves complete direct-subject territories together. A partial
     duchy or another sovereign's county cannot be silently confiscated. Land
     changes hands only in peace, between the parties of a war that the same
     settlement ends, or with true where every war goes on (a realm divided at
     its ruler's death, js/government_division.js). */
  FB.royalRegionQuote = function (s, rid, counties, peaceParties) {
    var realm = s.realms[rid], selected = {}, branches = {};
    if (!realm || !realm.alive || realm.liege ||
        !Array.isArray(counties) || !counties.length) return null;
    if (peaceParties !== true && FB.isRealmAtWar(s, rid) && (!Array.isArray(peaceParties) ||
        FB.greatHolyWarCamp && FB.greatHolyWarCamp(s, rid) ||
        !FB.realmWars(s, rid).length || FB.realmWars(s, rid).some(function (war) {
          return peaceParties.indexOf(war.attacker) < 0 || peaceParties.indexOf(war.defender) < 0;
        }))) return null;
    for (var pid of counties) {
      if (selected[pid] || s.owner[pid] !== rid) return null;
      selected[pid] = true;
    }
    for (var county of counties) {
      var holder = s.holder[county] || rid;
      if (holder === rid) continue;
      var seen = {};
      while (s.realms[holder] && s.realms[holder].liege !== rid && !seen[holder]) {
        seen[holder] = true; holder = s.realms[holder].liege;
      }
      if (!holder || !s.realms[holder] || s.realms[holder].liege !== rid) return null;
      branches[holder] = true;
    }
    for (var branch in branches)
      if (FB.realmTerritory(s, branch).some(function (pid) { return !selected[pid]; })) return null;
    return { counties:counties.slice(), branches:Object.keys(branches) };
  };
  FB.grantRoyalRegion = function (s, rid, recipient, counties, warsGoOn) {
    var quote = FB.royalRegionQuote(s, rid, counties, warsGoOn), target = s.realms[recipient];
    if (!quote || !target || !target.alive || recipient === rid ||
        recipient === 'player' && s.player.liege !== rid ||
        target.liege && target.liege !== rid || warsGoOn !== true && FB.isRealmAtWar(s, recipient)) return false;
    for (var branch of quote.branches) if (branch !== recipient) s.realms[branch].liege = recipient;
    for (var pid of counties) if (s.holder[pid] === rid) {
      s.holder[pid] = recipient;
      if (rid === 'player') s.player.provs = (s.player.provs || []).filter(function (id) { return id !== pid; });
      if (recipient === 'player' && s.player.provs.indexOf(pid) < 0) s.player.provs.push(pid);
    }
    if (!target.liege) for (var pid of counties) s.owner[pid] = recipient;
    FB.invalidateRealmCache();
    return true;
  };
  FB.royalReleaseQuote = function (s, rid, recipient, projected, peaceParties) {
    var target = s.realms[recipient];
    if (!target || !target.alive || target.liege !== rid ||
        recipient === 'player' && s.player.liege !== rid ||
        peaceParties !== true && [rid,recipient].some(function (party) {
          return FB.isRealmAtWar(s, party) && (!Array.isArray(peaceParties) ||
            FB.realmWars(s, party).some(function (war) {
              return peaceParties.indexOf(war.attacker) < 0 || peaceParties.indexOf(war.defender) < 0;
            }));
        })) return null;
    var counties = projected || FB.realmTerritory(s, recipient);
    if (!counties.length || counties.some(function (pid) { return s.owner[pid] !== rid; })) return null;
    return { counties:counties.slice() };
  };
  FB.releaseRoyalRegion = function (s, rid, recipient, warsGoOn) {
    var quote = FB.royalReleaseQuote(s, rid, recipient, undefined, warsGoOn);
    if (!quote) return false;
    s.realms[recipient].liege = null;
    var counties = quote.counties;
    for (var pid of counties) s.owner[pid] = recipient;
    FB.invalidateRealmCache();
    if (recipient === 'player' && FB.changePlayerLiege) FB.changePlayerLiege(s, null, 'realm:royal_release');
    if (FB.mergeRealmTech) FB.mergeRealmTech(s, recipient, rid);
    return true;
  };

  /* Cross-realm kin and further wives in royalCourt declarations.
     A court member may stand for a person another realm of the same world
     already declares, instead of a copy:
       { id:'elder', link:{ realmId:'thessalonica_1204', memberId:'elder' } }
     memberId names a member of that realm's royalCourt, or 'ruler' for its
     opening ruler. Parent, spouse and founder references of this court may
     name the link; it is one character wherever it is materialized, so
     independent realms share one tree of dead ancestors declared once. A
     link never joins this realm's succession: the court opens as if the
     link were absent and the characters are joined by their derived ids.
     A man may declare further living wives (the polygyny model: each wife's
     spouseId names him, his spouseId the first): additionalSpouseIds on a
     member, rulerAdditionalSpouseIds for the ruler. Marriages beyond his
     faith's marriage law stand at the start only with marriageLawException
     (rulerMarriageLawException) true; every later marriage follows the law. */
  var LINK_KEYS = ['realmId', 'memberId'];
  var NO_EDGES = { count:0, byChar:Object.create(null), all:[] };
  var edgeCache = new WeakMap();
  var validationScope = [];
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function isPlain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function courtMembers(court) { return isPlain(court) && Array.isArray(court.members) ? court.members : []; }
  function isLink(m) { return isPlain(m) && m.link !== undefined; }
  function extendedCourt(court) {
    if (!isPlain(court)) return false;
    if (court.rulerAdditionalSpouseIds !== undefined || court.rulerMarriageLawException !== undefined) return true;
    return courtMembers(court).some(function (m) {
      return isPlain(m) && (m.link !== undefined || m.additionalSpouseIds !== undefined ||
        m.marriageLawException !== undefined);
    });
  }
  FB.royalCourtExtended = extendedCourt;
  function realmIn(realms, id) {
    if (!Array.isArray(realms)) return null;
    for (var i = 0; i < realms.length; i++) if (realms[i] && realms[i].id === id) return realms[i];
    return null;
  }
  function memberIn(court, id) {
    var members = courtMembers(court);
    for (var i = 0; i < members.length; i++) if (isPlain(members[i]) && members[i].id === id) return members[i];
    return null;
  }
  function linkIn(realm, localId) {
    var m = typeof localId === 'string' && localId !== RULER_LOCAL_ID && realm && memberIn(realm.royalCourt, localId);
    return isLink(m) ? m : null;
  }
  // The declared facts of a person: a realm's opening ruler or a court member.
  function declaredPerson(realm, localId) {
    if (!realm || typeof localId !== 'string') return null;
    if (localId === RULER_LOCAL_ID) return isPlain(realm.ruler) ? { name:realm.ruler.name, sex:realm.ruler.sex || 'm',
      born:realm.ruler.born, culture:realm.ruler.culture } : null;
    var m = memberIn(realm.royalCourt, localId);
    return m && !isLink(m) ? m : null;
  }
  // The declared person a local id stands for, following one link.
  function resolvePerson(realms, realm, localId) {
    var link = linkIn(realm, localId);
    if (!link) return declaredPerson(realm, localId) ? { realm:realm, localId:localId } : null;
    var ref = link.link, target = isPlain(ref) && typeof ref.realmId === 'string' ? realmIn(realms, ref.realmId) : null;
    return target && target !== realm && declaredPerson(target, ref.memberId) ? { realm:target, localId:ref.memberId } : null;
  }
  function parentRefs(realm, localId) {
    var court = isPlain(realm.royalCourt) ? realm.royalCourt : {};
    if (localId === RULER_LOCAL_ID) return [court.rulerFatherId, court.rulerMotherId];
    var m = memberIn(court, localId);
    return m ? [m.fatherId, m.motherId] : [];
  }
  function spouseRef(realm, localId) {
    var court = isPlain(realm.royalCourt) ? realm.royalCourt : {};
    if (localId === RULER_LOCAL_ID) return court.spouseId;
    var m = memberIn(court, localId);
    return m ? m.spouseId : undefined;
  }
  function furtherWives(realm, localId) {
    var court = isPlain(realm.royalCourt) ? realm.royalCourt : {};
    var list = localId === RULER_LOCAL_ID ? court.rulerAdditionalSpouseIds : (memberIn(court, localId) || {}).additionalSpouseIds;
    return Array.isArray(list) ? list : [];
  }
  function personCharId(realm, localId) {
    return localId === RULER_LOCAL_ID ? FB.openingRulerCharacterId(realm) :
      FB.courtCharacterId('royal_' + realm.id + '_authored_' + localId);
  }
  function key(person) { return person.realm.id + '|' + person.localId; }

  /* The character joins a world's links and further wives imply. Pure;
     cached per realm list. */
  function courtLinkEdges(realms) {
    if (!Array.isArray(realms)) return NO_EDGES;
    var hit = edgeCache.get(realms);
    if (hit) return hit;
    var out = { count:0, byChar:Object.create(null), all:[] };
    function add(edge, ids) {
      out.all.push(edge); out.count++;
      ids.forEach(function (id) { (out.byChar[id] = out.byChar[id] || []).push(edge); });
    }
    realms.forEach(function (realm) {
      if (!realm || !extendedCourt(realm.royalCourt)) return;
      var people = [RULER_LOCAL_ID].concat(courtMembers(realm.royalCourt).filter(function (m) {
        return isPlain(m) && !isLink(m) && typeof m.id === 'string';
      }).map(function (m) { return m.id; }));
      people.forEach(function (localId) {
        var self = personCharId(realm, localId);
        parentRefs(realm, localId).forEach(function (ref, i) {
          var target = linkIn(realm, ref) && resolvePerson(realms, realm, ref);
          if (target) {
            var parent = personCharId(target.realm, target.localId);
            add({ kind:'parent', child:self, parent:parent, key:i ? 'motherId' : 'fatherId' }, [self, parent]);
          }
        });
        var spouse = spouseRef(realm, localId), partner = linkIn(realm, spouse) && resolvePerson(realms, realm, spouse);
        if (partner) {
          var other = personCharId(partner.realm, partner.localId);
          add({ kind:'spouse', a:self, b:other }, [self, other]);
        }
        if (typeof spouse === 'string' && !linkIn(realm, spouse)) furtherWives(realm, localId).forEach(function (wifeId) {
          if (typeof wifeId !== 'string' || linkIn(realm, wifeId)) return;
          var wife = personCharId(realm, wifeId), first = personCharId(realm, spouse);
          add({ kind:'wife', wife:wife, husband:self, first:first }, [wife, self, first]);
        });
      });
    });
    edgeCache.set(realms, out);
    return out;
  }
  function living(state, id) { var c = id && state.chars[id]; return c && !c.dead ? c : null; }
  function applyEdges(state, edges) {
    var changed = false;
    edges.forEach(function (e) {
      if (e.kind === 'parent') {
        var child = state.chars[e.child], parent = state.chars[e.parent];
        if (!child || !parent) return;
        if (!child[e.key]) { child[e.key] = parent.id; changed = true; }
        if (child[e.key] !== parent.id) return;
        parent.childrenIds = parent.childrenIds || [];
        if (parent.childrenIds.indexOf(child.id) < 0) { parent.childrenIds.push(child.id); changed = true; }
      } else if (e.kind === 'spouse') {
        var a = living(state, e.a), b = living(state, e.b);
        if (!a || !b || a.spouseId === b.id && b.spouseId === a.id) return;
        // Never beside another living marriage of either person.
        if (living(state, a.spouseId) || living(state, b.spouseId) ||
            FB.spousesSnapshot && (FB.spousesSnapshot(state, a).length || FB.spousesSnapshot(state, b).length)) return;
        a.spouseId = b.id; b.spouseId = a.id; changed = true;
      } else {
        var wife = living(state, e.wife), husband = living(state, e.husband);
        // A further wife joins once the husband's first marriage stands.
        if (!wife || !husband || wife.spouseId === husband.id || husband.spouseId !== e.first ||
            living(state, wife.spouseId) || wife.sex !== 'f' || husband.sex !== 'm') return;
        wife.spouseId = husband.id; changed = true;
      }
    });
    if (changed && FB.touchFamily) FB.touchFamily();
    return changed;
  }
  function linkCharacter(state, cid) {
    var edges = courtLinkEdges(FBDATA.realms);
    if (!edges.count || !state || !state.chars || !edges.byChar[cid]) return;
    applyEdges(state, edges.byChar[cid]);
  }

  // The court the realm opens with; links and further wives join by the edges above.
  function openingCourt(court) {
    var links = Object.create(null), wives = Object.create(null), out = {};
    courtMembers(court).forEach(function (m) { if (isLink(m) && typeof m.id === 'string') links[m.id] = true; });
    (Array.isArray(court.rulerAdditionalSpouseIds) ? court.rulerAdditionalSpouseIds : []).forEach(function (id) { wives[id] = true; });
    courtMembers(court).forEach(function (m) {
      if (isPlain(m) && Array.isArray(m.additionalSpouseIds)) m.additionalSpouseIds.forEach(function (id) { wives[id] = true; });
    });
    Object.keys(court).forEach(function (k) {
      if (['members', 'rulerAdditionalSpouseIds', 'rulerMarriageLawException'].indexOf(k) < 0) out[k] = court[k];
    });
    if (links[out.rulerFatherId]) delete out.rulerFatherId;
    if (links[out.rulerMotherId]) delete out.rulerMotherId;
    if (links[out.founderId]) delete out.founderId;
    // Declared, but outside this court: no consort is generated beside it.
    if (links[out.spouseId]) out.spouseId = null;
    out.members = courtMembers(court).filter(function (m) { return !isLink(m); }).map(function (m) {
      if (!isPlain(m) || !(links[m.fatherId] || links[m.motherId] || links[m.spouseId] || wives[m.id] ||
          m.additionalSpouseIds !== undefined || m.marriageLawException !== undefined)) return m;
      var row = Object.assign({}, m);
      delete row.additionalSpouseIds; delete row.marriageLawException;
      if (links[row.fatherId]) delete row.fatherId;
      if (links[row.motherId]) delete row.motherId;
      if (links[row.spouseId] || wives[row.id]) row.spouseId = null;
      return row;
    });
    // Read while the links still stand: a shared father makes brothers of one house.
    out.house = FB.royalCourtHouse(court);
    return out;
  }

  /* Faults of the new references. The proxy court stands each link in for
     its person's facts, so the ordinary court validator still checks ages,
     sexes, spouses and the founder's line. */
  function rulerReligion(realm, provinces) {
    var capital = provinces && realm && provinces[realm.capital];
    return realm && realm.religion || capital && capital.religion || null;
  }
  function extendedFaults(realms, realm, year, provinces, defaultPolicyId) {
    var court = realm.royalCourt, members = courtMembers(court), errors = [];
    var links = Object.create(null), targets = Object.create(null), byId = Object.create(null);
    function fault(detail) { if (errors.indexOf('royalCourt: ' + detail) < 0) errors.push('royalCourt: ' + detail); }
    members.forEach(function (m) { if (isPlain(m) && typeof m.id === 'string') byId[m.id] = m; });
    members.forEach(function (m) {
      if (!isLink(m)) return;
      var ref = m.link;
      if (Object.keys(m).some(function (k) { return k !== 'id' && k !== 'link'; }) || !isPlain(ref) ||
          Object.keys(ref).some(function (k) { return LINK_KEYS.indexOf(k) < 0; }) ||
          typeof ref.realmId !== 'string' || typeof ref.memberId !== 'string') { fault('invalid link ' + m.id + '.'); return; }
      var target = realmIn(realms, ref.realmId);
      if (!target) { fault('link ' + m.id + ' names a missing realm.'); return; }
      if (target === realm) { fault('link ' + m.id + ' names its own realm.'); return; }
      if (!declaredPerson(target, ref.memberId)) { fault('link ' + m.id + ' names a missing person.'); return; }
      var person = { realm:target, localId:ref.memberId };
      if (targets[key(person)]) { fault('duplicate person ' + m.id + '.'); return; }
      targets[key(person)] = m.id;
      links[m.id] = person;
    });
    var people = [RULER_LOCAL_ID].concat(members.filter(function (m) { return isPlain(m) && !isLink(m) && typeof m.id === 'string'; })
      .map(function (m) { return m.id; }));
    // Siblings follow from the shared parents a link supplies.
    var siblings = Array.isArray(court.rulerSiblingIds) ? court.rulerSiblingIds.slice() : [];
    members.forEach(function (m) { if (isPlain(m) && Array.isArray(m.siblingIds)) siblings = siblings.concat(m.siblingIds); });
    siblings.forEach(function (id) { if (links[id] || isLink(byId[id])) fault('link ' + id + ' cannot be a declared sibling.'); });
    if (isPlain(court.succession) && isLink(byId[court.succession.preferredMemberId]))
      fault('a link cannot be the preferred successor.');
    // A spouse link marries a person their own court declares unmarried, once.
    var spousesOfLinks = Object.create(null);
    people.forEach(function (localId) {
      var spouse = spouseRef(realm, localId), person = links[spouse];
      if (!person) return;
      spousesOfLinks[spouse] = (spousesOfLinks[spouse] || []).concat([localId]);
      var declared = person.localId === RULER_LOCAL_ID ? person.realm.royalCourt : memberIn(person.realm.royalCourt, person.localId);
      if (!isPlain(declared) || !own(declared, 'spouseId') || declared.spouseId !== null)
        fault('spouse link ' + spouse + ' needs its person declared unmarried (spouseId:null) in their own court.');
      realms.forEach(function (other) {
        if (!other || other === realm || !isPlain(other.royalCourt)) return;
        [RULER_LOCAL_ID].concat(courtMembers(other.royalCourt).map(function (m) { return isPlain(m) && m.id; })).forEach(function (id) {
          var theirs = typeof id === 'string' ? spouseRef(other, id) : null;
          var partner = linkIn(other, theirs) && resolvePerson(realms, other, theirs);
          if (partner && key(partner) === key(person)) fault('duplicate person ' + spouse + ' married in two courts.');
        });
      });
    });
    // No person is their own ancestor across every linked court.
    var marks = Object.create(null), steps = 0;
    function visit(person) {
      if (!person || steps++ > 4096) return;
      var k = key(person);
      if (marks[k] === 1) { fault('genealogy cycle.'); return; }
      if (marks[k] === 2) return;
      marks[k] = 1;
      parentRefs(person.realm, person.localId).forEach(function (ref) {
        if (typeof ref === 'string') visit(resolvePerson(realms, person.realm, ref));
      });
      marks[k] = 2;
    }
    people.forEach(function (id) { visit(resolvePerson(realms, realm, id)); });
    // Further wives: one husband, a first wife, the law or an explicit exception.
    var taken = Object.create(null);
    people.forEach(function (localId) {
      var m = localId === RULER_LOCAL_ID ? null : byId[localId];
      var wives = m ? m.additionalSpouseIds : court.rulerAdditionalSpouseIds;
      var exception = m ? m.marriageLawException : court.rulerMarriageLawException;
      if (wives === undefined && exception === undefined) return;
      var sex = m ? m.sex : realm.ruler && realm.ruler.sex || 'm';
      var first = spouseRef(realm, localId);
      if (sex !== 'm') { fault('only a husband declares further spouses: ' + localId + '.'); return; }
      if (!Array.isArray(wives) || !wives.length || wives.length > 7) { fault('invalid further wives of ' + localId + '.'); return; }
      if (exception !== undefined && exception !== true) fault('invalid marriage law exception for ' + localId + '.');
      if (m && m.alive === false || typeof first !== 'string' || links[first])
        fault('further wives of ' + localId + ' need a living first wife in this court.');
      wives.forEach(function (id, i) {
        var wife = byId[id];
        if (typeof id !== 'string' || !wife || isLink(wife) || wife.sex !== 'f' || wife.alive === false ||
            wife.spouseId !== localId || id === first || wives.indexOf(id) !== i || taken[id] ||
            !Number.isInteger(wife.born) || year - wife.born < 16) fault('inconsistent further wife ' + id + ' of ' + localId + '.');
        taken[id] = true;
      });
      var religion = m ? m.religion : rulerReligion(realm, provinces);
      var doctrine = religion && FB.marriageDoctrine ? FB.marriageDoctrine(religion, null) : null;
      var limit = doctrine ? doctrine.spouseLimit.m : 1;
      if (1 + wives.length > limit && exception !== true)
        fault('the marriages of ' + localId + ' exceed the marriage law without marriageLawException.');
      if (1 + wives.length <= limit && exception === true)
        fault('marriageLawException for ' + localId + ' without marriages beyond the law.');
    });
    // The proxy court for the ordinary validator.
    var proxy = {};
    Object.keys(court).forEach(function (k) {
      if (['members', 'rulerAdditionalSpouseIds', 'rulerMarriageLawException'].indexOf(k) < 0) proxy[k] = court[k];
    });
    if (links[court.founderId]) {
      // The founder's male line leaves this court through its first link.
      var current = RULER_LOCAL_ID, seen = Object.create(null);
      while (typeof current === 'string' && !seen[current] && !links[current] && (current === RULER_LOCAL_ID || byId[current])) {
        seen[current] = true;
        current = parentRefs(realm, current)[0];
      }
      var through = typeof current === 'string' && links[current] ? current : null;
      if (through) proxy.founderId = through;
      else delete proxy.founderId;
      var policy = FB.governments.strategy('succession', isPlain(court.succession) ? court.succession.policyId : defaultPolicyId || 'dynastic');
      if (policy && policy.requiresFounder) {
        var walk = through ? links[through] : null, founder = links[court.founderId], guard = 0;
        while (walk && key(walk) !== key(founder) && guard++ < 256) {
          var facts = declaredPerson(walk.realm, walk.localId);
          walk = facts && facts.sex === 'm' ? resolvePerson(realms, walk.realm, parentRefs(walk.realm, walk.localId)[0]) : null;
        }
        if (!walk || key(walk) !== key(founder)) fault('ruler is outside the founder’s male line.');
      }
    }
    proxy.members = members.map(function (m) {
      if (!isPlain(m)) return m;
      if (isLink(m)) {
        var person = links[m.id];
        // Already refused above; a neutral stand-in avoids repeated faults.
        if (!person) return { id:m.id, generated:true, sex:'m', born:year - 20,
          culture:realm.ruler && realm.ruler.culture, religion:rulerReligion(realm, provinces) };
        var facts = declaredPerson(person.realm, person.localId);
        var row = { id:m.id, sex:facts.sex, born:facts.born,
          culture:facts.culture, religion:facts.religion || rulerReligion(person.realm, provinces) };
        if (facts.generated === true) row.generated = true;
        else row.name = facts.name;
        if (facts.alive === false) { row.alive = false; if (facts.died !== undefined) row.died = facts.died; }
        if (spousesOfLinks[m.id] && spousesOfLinks[m.id].length === 1) row.spouseId = spousesOfLinks[m.id][0];
        return row;
      }
      if (!taken[m.id] && m.additionalSpouseIds === undefined && m.marriageLawException === undefined) return m;
      var copy = Object.assign({}, m);
      delete copy.additionalSpouseIds; delete copy.marriageLawException;
      if (taken[m.id]) delete copy.spouseId;
      return copy;
    });
    return { proxy:proxy, errors:errors };
  }

  var royalCourtFaults = FB.royalCourtFaults;
  /* realms is the world's realm list; bookmark validation supplies it. */
  FB.royalCourtFaults = function (court, ruler, year, provinces, defaultPolicyId, realms) {
    if (!extendedCourt(court)) return royalCourtFaults.call(this, court, ruler, year, provinces, defaultPolicyId);
    var scope = realms || validationScope.length && validationScope[validationScope.length - 1] || null;
    // Validation may read a prepared copy of the world, so match by content too.
    var text = JSON.stringify(court);
    var same = Array.isArray(scope) ? scope.filter(function (r) {
      return r && (r.royalCourt === court || isPlain(r.royalCourt) && JSON.stringify(r.royalCourt) === text);
    }) : [];
    var realm = same.filter(function (r) { return r.royalCourt === court; })[0] ||
      same.filter(function (r) { return JSON.stringify(r.ruler) === JSON.stringify(ruler); })[0] || same[0];
    if (!realm) return ['royalCourt: links and further wives are validated within their world.'];
    var checked = extendedFaults(scope, realm, year, provinces || {}, defaultPolicyId);
    return royalCourtFaults.call(this, checked.proxy, ruler, year, provinces, defaultPolicyId).concat(checked.errors);
  };
  var validateBookmark = FB.validateBookmark;
  FB.validateBookmark = function (definition) {
    validationScope.push(definition && Array.isArray(definition.realms) ? definition.realms : null);
    try { return validateBookmark.apply(this, arguments); }
    finally { validationScope.pop(); }
  };

  var initializeRoyalCourts = FB.initializeRoyalCourts;
  FB.initializeRoyalCourts = function (state, definitions) {
    var list = Array.isArray(definitions) ? definitions : null;
    if (!list || !list.some(function (d) { return d && extendedCourt(d.royalCourt); }))
      return initializeRoyalCourts.apply(this, arguments);
    var opening = list.map(function (d) {
      return d && extendedCourt(d.royalCourt) ? Object.assign({}, d, { royalCourt:openingCourt(d.royalCourt) }) : d;
    });
    var result = initializeRoyalCourts.call(this, state, opening);
    edgeCache.delete(list);
    applyEdges(state, courtLinkEdges(list).all);
    return result;
  };
  /* The consort repair counts every living wife as a rival marriage. A
     declared further wife of a ruler whose first wife is the consort is not
     one, so she is set aside for the check and restored after it. */
  var materializeRealmConsort = FB.materializeRealmConsort;
  FB.materializeRealmConsort = function (state, rid) {
    var edges = courtLinkEdges(FBDATA.realms), wives = [], ruler = null;
    if (edges.count && state && state.chars && FB.realmRulerCharacterSnapshot) {
      ruler = FB.realmRulerCharacterSnapshot(state, rid);
      (ruler && edges.byChar[ruler.id] || []).forEach(function (e) {
        var wife = e.kind === 'wife' && e.husband === ruler.id && state.chars[e.wife];
        if (wife && wife.spouseId === ruler.id && ruler.spouseId === e.first && wives.indexOf(wife) < 0) {
          wife.spouseId = null; wives.push(wife);
        }
      });
      if (wives.length && FB.touchFamily) FB.touchFamily();
    }
    try { return materializeRealmConsort.apply(this, arguments); }
    finally {
      if (wives.length) {
        wives.forEach(function (wife) { if (!wife.spouseId && !wife.dead && !ruler.dead) wife.spouseId = ruler.id; });
        if (FB.touchFamily) FB.touchFamily();
      }
    }
  };
  // Every later materialization joins the person to linked kin already present.
  ['materializeRoyalChild', 'materializeRoyalMember', 'materializeRealmRuler'].forEach(function (name) {
    var original = FB[name];
    FB[name] = function (state) {
      var c = original.apply(this, arguments);
      if (c && c.id) linkCharacter(state, c.id);
      return c;
    };
  });

  /* The player's start opens on the linked people its court needs and their
     declared ancestors in their own courts, the dead as genealogy records.
     The dead stay compact everywhere else. */
  function materializeDeclared(s, realm, localId) {
    var r = s.realms[realm.id];
    if (!r) return null;
    if (localId === RULER_LOCAL_ID) {
      var opening = s.chars[FB.openingRulerCharacterId(realm)];
      if (opening && opening.dead) return opening;
      return r.alive ? FB.materializeRealmRuler(s, realm.id) : null;
    }
    var memberId = 'royal_' + realm.id + '_authored_' + localId;
    if (!r.succession || !r.succession.members || !r.succession.members[memberId]) return null;
    return FB.materializeRoyalMember(s, realm.id, memberId, { genealogy:true });
  }
  FB.materializeCourtLinks = function (s, rid, realms) {
    realms = realms || FBDATA.realms;
    var realm = realmIn(realms, rid);
    if (!s || !realm || !extendedCourt(realm.royalCourt)) return false;
    var queue = [], seen = Object.create(null);
    function enqueue(person) {
      if (!person || seen[key(person)]) return;
      seen[key(person)] = true; queue.push(person);
    }
    courtMembers(realm.royalCourt).forEach(function (m) { if (isLink(m)) enqueue(resolvePerson(realms, realm, m.id)); });
    for (var i = 0; i < queue.length && i < 256; i++) {
      var person = queue[i];
      materializeDeclared(s, person.realm, person.localId);
      parentRefs(person.realm, person.localId).forEach(function (ref) {
        if (typeof ref === 'string') enqueue(resolvePerson(realms, person.realm, ref));
      });
    }
    // Relink after every linked ancestor exists.
    queue.forEach(function (row) { materializeDeclared(s, row.realm, row.localId); });
    applyEdges(s, courtLinkEdges(realms).all);
    if (FB.ensureCharacterBynames) FB.ensureCharacterBynames(s);
    return true;
  };
  // The character a local id of a realm's court stands for, link or not.
  FB.courtLinkCharacter = function (s, realms, rid, localId) {
    realms = realms || FBDATA.realms;
    var realm = realmIn(realms, rid), person = realm && resolvePerson(realms, realm, localId);
    return person && s && s.chars[personCharId(person.realm, person.localId)] || null;
  };
  // A branch root keeps a declared mother who is a person of the receiving court.
  function linkedBranchMother(s, rid, source) {
    var realms = FBDATA.realms, from = realmIn(realms, origin(s, source)), to = origin(s, rid);
    var court = from && from.royalCourt, mother = from && isPlain(court) && linkIn(from, court.rulerMotherId);
    var person = mother && resolvePerson(realms, from, mother.id);
    var family = s.realms[rid] && s.realms[rid].succession;
    if (!person || rid === 'player' || person.realm.id !== to || !family) return null;
    var id = person.localId === RULER_LOCAL_ID ? 'royal_' + to + '_authored_ruler' : 'royal_' + to + '_authored_' + person.localId;
    return own(family.members, id) && family.members[id].sex === 'f' ? id : null;
  }
})();
