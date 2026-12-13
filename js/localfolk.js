/* Fallowborn - bounded, persistent settlement households. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const VENUES = ['commons', 'work', 'worship', 'hospitality'];

  function own(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function safeId(value) {
    return String(value || 'county').replace(/[^A-Za-z0-9_-]/g, '_');
  }

  function worldKey(state) {
    const code = String(state && state.seed || 'world');
    const bookmark = state && state.start && state.start.id || '867';
    return code.split('-')[0] + '|' + bookmark;
  }

  function currentLocationId(state) {
    if (!state || !state.player) return null;
    const travel = state.player.travel;
    if (!travel) return state.player.provinceId || null;
    return travel.phase === 'arrived' ? travel.currentId || null : null;
  }
  FB.localFolkCurrentLocationId = currentLocationId;

  function readCounty(state, pid) {
    const table = state && state.localFolk;
    const county = table && typeof table === 'object' && !Array.isArray(table)
      ? table[pid] : null;
    return county && typeof county === 'object' &&
      !Array.isArray(county) && Array.isArray(county.households)
      ? county : null;
  }

  function householdMembers(state, household) {
    const out = [];
    const ids = household && Array.isArray(household.memberIds)
      ? household.memberIds : [];
    for (let i = 0; i < ids.length; i++) {
      const c = state.chars && state.chars[ids[i]];
      if (c) out.push(c);
    }
    return out;
  }

  FB.localFolkAt = function (state, pid, settlement) {
    const county = readCounty(state, pid);
    if (!county) return [];
    const out = [];
    for (let i = 0; i < county.households.length; i++) {
      const household = county.households[i];
      if (!household || (settlement !== undefined && settlement !== null &&
          Number(household.settlement) !== Number(settlement))) continue;
      const members = householdMembers(state, household);
      for (let j = 0; j < members.length; j++) {
        if (!members[j].dead) out.push(members[j]);
      }
    }
    return out;
  };

  FB.localFolkCurrent = function (state) {
    const pid = currentLocationId(state);
    return pid ? FB.localFolkAt(state, pid) : [];
  };

  FB.localFolkRecord = function (state, cid) {
    const c = state && state.chars && state.chars[cid];
    if (!c || !c.localFolk || typeof c.localFolk !== 'object') return null;
    const county = readCounty(state, c.localFolk.provinceId);
    if (!county) return null;
    for (let i = 0; i < county.households.length; i++) {
      const household = county.households[i];
      if (household && household.id === c.localFolk.householdId &&
          Array.isArray(household.memberIds) &&
          household.memberIds.indexOf(c.id) >= 0) {
        return {
          character:c,
          provinceId:c.localFolk.provinceId,
          settlement:Number(household.settlement) || 0,
          household:household,
          role:c.localFolk.role || 'resident'
        };
      }
    }
    return null;
  };

  FB.localFolkHouseholdOf = function (state, cid) {
    const record = FB.localFolkRecord(state, cid);
    if (!record) return null;
    return {
      id:record.household.id,
      provinceId:record.provinceId,
      settlement:record.settlement,
      members:householdMembers(state, record.household),
      role:record.role
    };
  };

  FB.detachLocalFolk = function (state, cid) {
    const record = FB.localFolkRecord(state, cid);
    if (!record) return false;
    const members = record.household.memberIds;
    const at = members.indexOf(cid);
    if (at >= 0) members.splice(at, 1);
    if (!members.length) {
      const county = readCounty(state, record.provinceId);
      const householdAt = county && county.households.indexOf(record.household);
      if (householdAt >= 0) county.households.splice(householdAt, 1);
    }
    delete record.character.localFolk;
    delete record.character.homeProvinceId;
    if (state.player.localActivityTurns) {
      delete state.player.localActivityTurns[cid];
    }
    if (FB.touchFamily) FB.touchFamily();
    if (record.provinceId === currentLocationId(state) ||
        record.provinceId === state.player.provinceId) {
      FB.localFolkEnsure(state, record.provinceId);
    }
    return true;
  };

  FB.localFolkKnown = function (state, cid) {
    if (!state || !state.player || !cid) return false;
    const p = state.player;
    const contacts = p.friendContacts;
    if (contacts && typeof contacts === 'object' && !Array.isArray(contacts) &&
        contacts[cid]) return true;
    if (p.courtingId === cid) return true;
    if (p.socialAttention && p.socialAttention[cid]) return true;
    if (p.rivalContacts && p.rivalContacts[cid]) return true;
    return !!(state.roles &&
      (state.roles.friend === cid || state.roles.rival === cid));
  };

  /* ===== Local life: local folk profiles =====
     Household tables come from one profile: the most specific row of
     FBDATA.localFolkProfiles that matches the county's head settlement
     kind, the campaign era and a culture and faith, or else the default,
     the FBDATA.balance localFolk* keys. FBDATA.localFolkVenues adds places
     to the four built-in venues. Both tables are read live and hold no
     saved state. Record shapes: docs/designs/characters.md (Local life as
     data). */
  const RANK_KINDS = ['village', 'town', 'city'];
  const ID_PATTERN = /^[a-z][a-z0-9_]*$/;
  const MATCH_FIELDS = ['kinds', 'eras', 'cultures', 'faiths'];
  /* Career ranks a profile may rename. */
  const NAMED_RANKS = { apprentice:1, journeyman:1, master:1 };
  /* Profile fields that are one balance key's value, with that key. */
  const BALANCE_FIELDS = {
    households:'localFolkHouseholds',
    familyHouseholds:'localFolkFamilyHouseholds',
    settlementSlots:'localFolkSettlementSlots',
    adultAge:'localFolkAdultAge',
    ages:'localFolkHouseholdAges',
    sizes:'localFolkHouseholdSizes',
    unfreeLabourChance:'localFolkUnfreeLabourChance'
  };

  function rankKind(kind) {
    return RANK_KINDS[FB.settlementKindRank(kind)] || RANK_KINDS[0];
  }

  /* The culture and its ancestors, nearest first. */
  function cultureLine(state, culture) {
    const line = FB.cultureLineage ? FB.cultureLineage(culture, state) : [];
    return line.length ? line : [culture];
  }

  function profileIds() {
    const table = FBDATA.localFolkProfiles || {};
    return Object.keys(table).filter(function (id) {
      return table[id] && table[id].match;
    }).sort();
  }

  /* null when the match lists do not fit, else how far up the culture line
     the nearest listed culture sits. */
  function matchDepth(match, kind, query) {
    if (match.kinds && match.kinds.indexOf(kind) < 0) return null;
    if (match.eras && match.eras.indexOf(query.era) < 0) return null;
    if (match.faiths && match.faiths.indexOf(query.faith) < 0) return null;
    if (!match.cultures) return 0;
    for (let i = 0; i < query.line.length; i++) {
      if (match.cultures.indexOf(query.line[i]) >= 0) return i;
    }
    return null;
  }

  /* The matching row naming the most lists, then the nearest culture. A
     settlement kind no matching row names falls back to the village, town
     or city of its rank. */
  function resolveProfile(state, pid, culture, faith) {
    const ids = profileIds();
    if (!ids.length) return null;
    const table = FBDATA.localFolkProfiles;
    const sites = FB.settlementsOf(state, pid);
    const head = sites[0] && sites[0].kind || RANK_KINDS[0];
    const query = {
      era:FB.campaignEra(state), faith:faith, line:cultureLine(state, culture)
    };
    const named = ids.some(function (id) {
      const match = table[id].match;
      return !!(match.kinds && match.kinds.indexOf(head) >= 0 &&
        matchDepth(match, head, query) !== null);
    });
    const kind = named ? head : rankKind(head);
    let best = null, bestScore = 0, bestDepth = 0;
    for (let i = 0; i < ids.length; i++) {
      const match = table[ids[i]].match;
      const depth = matchDepth(match, kind, query);
      if (depth === null) continue;
      const score = Object.keys(match).length;
      if (!best || score > bestScore ||
          score === bestScore && depth < bestDepth) {
        best = { id:ids[i], row:table[ids[i]] };
        bestScore = score;
        bestDepth = depth;
      }
    }
    return best;
  }

  /* One household's tables; a field the profile omits keeps its balance
     key. `id` is null for the default profile. */
  function folkTables(state, pid, culture, faith) {
    const found = resolveProfile(state, pid, culture, faith);
    const row = found ? found.row : {};
    const balance = FBDATA.balance;
    const tables = {
      id:found ? found.id : null,
      professions:row.professions || null,
      professionPools:balance.localFolkProfessionPools,
      traderStationChance:row.traderStationChance,
      traderStationByKind:balance.localFolkTraderStationChance,
      rankNames:row.rankNames || null,
      requests:row.requests || null
    };
    for (const field in BALANCE_FIELDS) {
      tables[field] = row[field] !== undefined
        ? row[field] : balance[BALANCE_FIELDS[field]];
    }
    return tables;
  }
  FB.localFolkTables = folkTables;

  /* The household count, family count and settlement slots follow the
     county's own culture and faith, before any household has its own. */
  function countyTables(state, pid) {
    if (!profileIds().length) return folkTables(state, pid);
    const pr = FB.world.byId[pid];
    return folkTables(state, pid,
      FB.countyCulture(state, pid) || pr && pr.culture,
      FB.countyReligion(state, pid) || pr && pr.religion);
  }

  /* A list is taken in turn, as the balance pools are; a role-to-weight
     record is drawn from the household's own seeded stream. */
  function weightedRole(weights) {
    const roles = Object.keys(weights).sort();
    let total = 0;
    for (let i = 0; i < roles.length; i++) total += weights[roles[i]];
    let roll = FB.rng() * total;
    for (let i = 0; i < roles.length; i++) {
      if (roll < weights[roles[i]]) return roles[i];
      roll -= weights[roles[i]];
    }
    return roles[roles.length - 1];
  }

  /* A venue row's kind, era, culture and faith gates, against the resident. */
  function venueGated(state, record, row) {
    if (!row.kinds && !row.eras && !row.cultures && !row.faiths) return true;
    const c = record && record.character;
    if (!c) return false;
    if (row.kinds) {
      const site = FB.settlementsOf(state, record.provinceId)[record.settlement];
      const kind = site && site.kind || RANK_KINDS[0];
      if (row.kinds.indexOf(kind) < 0 &&
          row.kinds.indexOf(rankKind(kind)) < 0) return false;
    }
    if (row.eras && row.eras.indexOf(FB.campaignEra(state)) < 0) return false;
    if (row.faiths && row.faiths.indexOf(c.religion) < 0) return false;
    return !row.cultures || cultureLine(state, c.culture).some(function (id) {
      return row.cultures.indexOf(id) >= 0;
    });
  }

  function venueRow(id) {
    const table = FBDATA.localFolkVenues;
    return table && own(table, id) ? table[id] : null;
  }

  /* The queued context of a resident's scene; `venue` for a shared activity. */
  function residentContext(state, record, venue) {
    const settlement =
      FB.settlementsOf(state, record.provinceId)[record.settlement];
    const cid = record.character.id;
    const context = { localFolkId:cid };
    if (venue) context.localFolkVenue = venue;
    context.localFolkProvinceId = record.provinceId;
    context.localFolkSettlement = record.settlement;
    context.settlement = settlement ? settlement.name : record.provinceId;
    context.participants = { resident:cid };
    context.participantKinds = { resident:'contact' };
    return context;
  }

  /* A profile may name, per career role, an event its residents bring after
     a shared activity. */
  function queueRequest(state, record) {
    const c = record.character;
    const requests = folkTables(state, record.provinceId,
      c.culture, c.religion).requests;
    const role = requests && c.career &&
      FB.professionRole(c.career.profession);
    if (!role || !own(requests, role) || !FB.queueEvent) return;
    const request = requests[role];
    if (request.chance !== undefined && !FB.chance(request.chance)) return;
    FB.queueEvent(state, request.event, residentContext(state, record));
  }

  FB.localFolkRequestContextValid = function (state, ctx) {
    const cid = ctx && ctx.localFolkId;
    const record = cid ? FB.localFolkRecord(state, cid) : null;
    return !!(record && !record.character.dead && ctx.participants &&
      ctx.participants.resident === cid &&
      ctx.localFolkProvinceId === record.provinceId &&
      currentLocationId(state) === record.provinceId);
  };
  FB.fns = FB.fns || {};
  FB.fns.local_folk_request_valid = function (state, ctx) {
    return FB.localFolkRequestContextValid(state, ctx);
  };

  /* A resident's rank takes the profile's period name, where it has one. */
  function localRankName(state, c) {
    const local = c && c.localFolk, career = c && c.career;
    if (!local || !career || career.specialization || !profileIds().length) {
      return null;
    }
    if (FB.religiousInstitutionCareerTitle &&
        FB.religiousInstitutionCareerTitle(state, c, career.profession)) {
      return null;
    }
    const found = resolveProfile(state, local.provinceId,
      c.culture, c.religion);
    const names = found && found.row.rankNames;
    if (!names || !own(names, career.rank)) return null;
    return FB.dataText(state, state.player.charId, 'localFolkProfile',
      found.id, found.row, 'rankNames.' + career.rank, {});
  }
  const careerTitle = FB.careerTitle;
  FB.careerTitle = function (state, c) {
    const title = careerTitle.apply(this, arguments);
    const named = localRankName(state, c);
    return named === null ? title : named;
  };

  /* Pure checks of the two tables. `data` is the whole catalogue with any
     candidate rows merged in; `rows` holds only the rows to check in full
     (the catalogue itself checks every row). */
  FB.localFolkFaults = function (data, rows) {
    const out = [];
    const profiles = data.localFolkProfiles || {};
    const venues = data.localFolkVenues || {};
    const checkedProfiles = (rows || data).localFolkProfiles || {};
    const checkedVenues = (rows || data).localFolkVenues || {};

    function record(value) {
      return !!value && typeof value === 'object' && !Array.isArray(value);
    }
    function only(value, allowed, path) {
      if (!record(value)) {
        out.push(path + ' must be an object.');
        return false;
      }
      Object.keys(value).forEach(function (key) {
        if (allowed.indexOf(key) < 0) {
          out.push(path + '.' + key + ' is not recognized.');
        }
      });
      return true;
    }
    function balanceValue(key, value, path) {
      const table = {};
      table[key] = value;
      FB.balanceLayers.problems(table).forEach(function (problem) {
        out.push(path + ': ' + FB.balanceLayers.describe(problem));
      });
    }
    function list(values, known, path) {
      if (!Array.isArray(values) || !values.length ||
          !values.every(function (value, i) {
            return typeof value === 'string' && values.indexOf(value) === i;
          })) {
        out.push(path + ' must be a non-empty list of different ids.');
        return;
      }
      values.forEach(function (value) {
        if (known ? !own(known, value) : !ID_PATTERN.test(value)) {
          out.push(path + ' names an unknown id ' + value + '.');
        }
      });
    }
    function gates(row, path) {
      if (row.kinds !== undefined) list(row.kinds, null, path + '.kinds');
      if (row.eras !== undefined) {
        list(row.eras, data.eras || {}, path + '.eras');
      }
      if (row.cultures !== undefined) {
        list(row.cultures, data.cultures || {}, path + '.cultures');
      }
      if (row.faiths !== undefined) {
        list(row.faiths, data.religions || {}, path + '.faiths');
      }
    }
    function eventWith(id, validator, path) {
      const found = (data.events || []).filter(function (ev) {
        return ev && ev.id === id;
      })[0];
      if (!found) out.push(path + ' names no event.');
      else if (found.contextValidator !== validator) {
        out.push(path + ' needs an event whose contextValidator is ' +
          validator + '.');
      }
    }
    function chance(value) {
      return typeof value === 'number' && value > 0 && value <= 1;
    }

    Object.keys(checkedProfiles).forEach(function (id) {
      const row = checkedProfiles[id], path = 'localFolkProfiles.' + id;
      if (!ID_PATTERN.test(id)) out.push(path + ' needs a lower case id.');
      if (!only(row, Object.keys(BALANCE_FIELDS).concat(['match',
          'professions', 'traderStationChance', 'rankNames', 'requests']),
          path)) return;
      if (only(row.match, MATCH_FIELDS, path + '.match')) {
        if (!Object.keys(row.match).length) {
          out.push(path + '.match needs at least one list; the localFolk* ' +
            'balance keys are the profile for every county.');
        }
        gates(row.match, path + '.match');
      }
      Object.keys(BALANCE_FIELDS).forEach(function (field) {
        if (row[field] !== undefined) {
          balanceValue(BALANCE_FIELDS[field], row[field], path + '.' + field);
        }
      });
      if (row.traderStationChance !== undefined) {
        balanceValue('localFolkTraderStationChance',
          { village:row.traderStationChance }, path + '.traderStationChance');
      }
      const work = row.professions;
      if (Array.isArray(work)) {
        balanceValue('localFolkProfessionPools', { village:work },
          path + '.professions');
      } else if (work !== undefined) {
        if (!record(work) || !Object.keys(work).length ||
            !Object.keys(work).every(function (role) {
              return own(FB.CAREER_ROLES, role) && !!FB.roleCareer(role) &&
                typeof work[role] === 'number' && isFinite(work[role]) &&
                work[role] > 0;
            })) {
          out.push(path + '.professions must be a list of career roles or ' +
            'map career roles to weights above 0.');
        }
      }
      if (row.rankNames !== undefined && only(row.rankNames,
          Object.keys(NAMED_RANKS), path + '.rankNames')) {
        Object.keys(row.rankNames).forEach(function (rank) {
          const name = row.rankNames[rank];
          if (typeof name !== 'string' || !name.trim()) {
            out.push(path + '.rankNames.' + rank + ' must be non-empty text.');
          }
        });
      }
      if (row.requests !== undefined) {
        if (!record(row.requests)) {
          out.push(path + '.requests must map career roles to requests.');
        } else Object.keys(row.requests).forEach(function (role) {
          const request = row.requests[role], at = path + '.requests.' + role;
          if (!own(FB.CAREER_ROLES, role)) {
            out.push(at + ' names no career role.');
          }
          if (!only(request, ['event', 'chance'], at)) return;
          eventWith(request.event, 'local_folk_request_valid', at + '.event');
          if (request.chance !== undefined && !chance(request.chance)) {
            out.push(at + '.chance must be above 0 and at most 1.');
          }
        });
      }
    });

    /* Two equally specific rows that can match one household are a fault.
       Different cultures on one line are told apart by the nearer one. */
    const ids = Object.keys(profiles).filter(function (id) {
      return record(profiles[id]) && record(profiles[id].match);
    }).sort();
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = profiles[ids[i]].match, b = profiles[ids[j]].match;
        if (!own(checkedProfiles, ids[i]) && !own(checkedProfiles, ids[j])) continue;
        if (Object.keys(a).length !== Object.keys(b).length) continue;
        if (MATCH_FIELDS.every(function (field) {
          return !a[field] || !b[field] || [].concat(a[field]).some(function (value) {
            return [].concat(b[field]).indexOf(value) >= 0;
          });
        })) {
          out.push('localFolkProfiles.' + ids[j] + '.match is as specific as ' +
            ids[i] + ' and can match the same households.');
        }
      }
    }

    Object.keys(checkedVenues).forEach(function (id) {
      const row = checkedVenues[id], path = 'localFolkVenues.' + id;
      const builtIn = VENUES.indexOf(id) >= 0;
      if (!ID_PATTERN.test(id)) out.push(path + ' needs a lower case id.');
      if (!only(row, ['label', 'desc', 'event', 'kinds', 'eras', 'cultures',
          'faiths', 'cooldownDays'], path)) return;
      /* The character sheet always offers the built-in venues. */
      if (builtIn && (row.kinds || row.eras || row.cultures || row.faiths)) {
        out.push(path + ' is offered everywhere and cannot be gated.');
      }
      gates(row, path);
      if ((!builtIn || row.label !== undefined) &&
          (typeof row.label !== 'string' || !row.label.trim())) {
        out.push(path + '.label must be non-empty text.');
      }
      if (row.desc !== undefined &&
          (typeof row.desc !== 'string' || !row.desc.trim())) {
        out.push(path + '.desc must be non-empty text.');
      }
      if (!builtIn || row.event !== undefined) {
        eventWith(row.event, 'local_folk_activity_valid', path + '.event');
      }
      if (row.cooldownDays !== undefined) {
        balanceValue('localFolkActivityCooldownDays', row.cooldownDays,
          path + '.cooldownDays');
      }
    });
    return out;
  };
  /* ===== end local folk profiles ===== */

  /* Local households follow the default career of each role in the profile's
     professions, else in the settlement kind's pool; a kind without a pool
     uses the village pool. */
  function professionFor(tables, kind, generation, householdIndex, memberIndex) {
    const listed = tables.professions;
    if (listed && !Array.isArray(listed)) {
      return FB.roleCareer(weightedRole(listed));
    }
    const pools = tables.professionPools;
    const pool = listed || (own(pools, kind) ? pools[kind] : pools.village);
    return FB.roleCareer(pool[(generation + householdIndex + memberIndex) % pool.length]);
  }

  function stationFor(tables, profession, kind) {
    if (FB.professionHasRole(profession, 'labor')) {
      return FB.chance(tables.unfreeLabourChance) ? 0 : 1;
    }
    if (FB.professionHasRole(profession, 'trading')) {
      const traders = tables.traderStationByKind;
      const odds = tables.traderStationChance !== undefined
        ? tables.traderStationChance
        : own(traders, kind) ? traders[kind] : undefined;
      if (odds !== undefined && FB.chance(odds)) return 2;
    }
    return 1;
  }

  function installCareer(state, c, profession, adult) {
    c.career = {
      profession:profession,
      rank:adult ? 'journeyman' : 'unassigned',
      experience:0,
      startedYear:state.date.year,
      guildRank:'none',
      guildStanding:0,
      chosen:!!adult
    };
    c.careerHistory = {};
  }

  function newPerson(state, spec, household, role, index) {
    const id = 'lf_' + safeId(household.provinceId) + '_' +
      household.generation + '_' + index;
    const c = FB.makeCharacter(state, {
      id:id,
      sex:spec.sex,
      culture:spec.culture,
      religion:spec.religion,
      born:spec.born,
      dyn:spec.dyn || null,
      fatherId:spec.fatherId || null,
      motherId:spec.motherId || null,
      station:spec.station,
      unfree:spec.unfree,
      role:'local_folk'
    });
    c.health = spec.health === undefined ? 8 : spec.health;
    c.homeProvinceId = household.provinceId;
    c.localFolk = {
      provinceId:household.provinceId,
      householdId:household.id,
      settlement:household.settlement,
      role:role
    };
    installCareer(state, c, spec.profession || FB.roleCareer('labor'),
      FB.ageOf(c, state.date.year) >= spec.adultAge);
    household.memberIds.push(c.id);
    return c;
  }

  function createHousehold(state, pid, generation, householdIndex) {
    const pr = FB.world && FB.world.byId && FB.world.byId[pid];
    const county = countyTables(state, pid);
    const settlements = FB.settlementsOf(state, pid);
    const settlementIndex = householdIndex % Math.max(1,
      Math.min(county.settlementSlots, settlements.length));
    const settlement = settlements[settlementIndex] || settlements[0];
    const me = state.chars[state.player.charId];
    const household = {
      id:'lfh_' + safeId(pid) + '_' + generation,
      provinceId:pid,
      generation:generation,
      settlement:settlementIndex,
      memberIds:[]
    };
    const scope = 'local-folk|' + worldKey(state) + '|' + pid + '|' + generation;
    return FB.withSeed(scope, function () {
      const identity = FB.pickSettlementCommunity
        ? FB.pickSettlementCommunity(state, pid, settlementIndex)
        : FB.pickCountyCommunity
          ? FB.pickCountyCommunity(state, pid) : null;
      const culture = identity && identity.culture || pr && pr.culture ||
        me && me.culture;
      const religion = identity && identity.religion || pr && pr.religion ||
        me && me.religion;
      const kind = settlement && settlement.kind || RANK_KINDS[0];
      /* This household's own culture and faith pick its profile. */
      const tables = folkTables(state, pid, culture, religion);
      const ages = tables.ages, sizes = tables.sizes;
      const adultAge = tables.adultAge;
      if (householdIndex < county.familyHouseholds) {
        const fatherAge = FB.ri(ages.head[0], ages.head[1]);
        const motherAge = FB.clamp(fatherAge +
          FB.ri(ages.spouseOffset[0], ages.spouseOffset[1]),
          ages.spouse[0], ages.spouse[1]);
        const fatherProfession = professionFor(tables, kind, generation,
          householdIndex, 0);
        const fatherStation = stationFor(tables, fatherProfession, kind);
        const father = newPerson(state, {
          sex:'m', culture:culture, religion:religion,
          born:state.date.year - fatherAge,
          station:fatherStation, unfree:fatherStation === 0,
          profession:fatherProfession, adultAge:adultAge
        }, household, 'adult', 0);
        father.dyn = FB.dynastyName(culture, father.name,
          pr ? pr.name : pid, father.sex, state);
        const motherProfession = professionFor(tables, kind, generation,
          householdIndex, 1);
        const motherStation = stationFor(tables, motherProfession, kind);
        const mother = newPerson(state, {
          sex:'f', culture:culture, religion:religion,
          born:state.date.year - motherAge,
          dyn:father.dyn,
          station:motherStation, unfree:motherStation === 0,
          profession:motherProfession, adultAge:adultAge
        }, household, 'adult', 1);
        father.spouseId = mother.id;
        mother.spouseId = father.id;
        FB.sealMarriageLineage(state, father, mother,
          FB.preferredMarriageLineage(state, father, mother));
        const childCount = FB.ri(sizes.children[0], sizes.children[1]);
        const oldest = Math.max(0, Math.min(ages.childMax,
          Math.min(fatherAge, motherAge) - ages.parentAtBirth));
        for (let childIndex = 0; childIndex < childCount; childIndex++) {
          const age = oldest ? FB.ri(0, oldest) : 0;
          const child = newPerson(state, {
            culture:culture, religion:religion,
            born:state.date.year - age,
            dyn:FB.childDynastySource(state, father, mother, false).dyn,
            fatherId:father.id, motherId:mother.id,
            station:Math.max(fatherStation, motherStation),
            unfree:fatherStation === 0 && motherStation === 0,
            /* A profile's children grow into its livelihoods. */
            profession:tables.professions
              ? professionFor(tables, kind, generation, householdIndex,
                childIndex + 2)
              : FB.roleCareer('labor'),
            health:7, adultAge:adultAge
          }, household, 'child', childIndex + 2);
          father.childrenIds.push(child.id);
          mother.childrenIds.push(child.id);
        }
      } else {
        const adultCount = FB.ri(sizes.siblings[0], sizes.siblings[1]);
        let dynasty = null;
        for (let adultIndex = 0; adultIndex < adultCount; adultIndex++) {
          const profession = professionFor(tables, kind, generation,
            householdIndex, adultIndex);
          const station = stationFor(tables, profession, kind);
          const adult = newPerson(state, {
            culture:culture, religion:religion,
            born:state.date.year - FB.ri(ages.sibling[0], ages.sibling[1]),
            dyn:dynasty,
            station:station, unfree:station === 0,
            profession:profession, adultAge:adultAge
          }, household, adultCount > 1 ? 'sibling' : 'adult', adultIndex);
          if (!dynasty) {
            dynasty = FB.dynastyName(culture, adult.name,
              pr ? pr.name : pid, adult.sex, state);
            adult.dyn = dynasty;
          }
        }
      }
      return household;
    });
  }

  function ensureTable(state) {
    if (!state.localFolk || typeof state.localFolk !== 'object' ||
        Array.isArray(state.localFolk)) state.localFolk = {};
    return state.localFolk;
  }

  FB.localFolkEnsure = function (state, pid) {
    if (!state || !state.player || !state.chars || !pid ||
        !FB.world.byId[pid] || FB.world.byId[pid].wasteland) return null;
    const table = ensureTable(state);
    let county = readCounty(state, pid);
    if (!county) {
      county = table[pid] = { nextGeneration:0, households:[] };
    }
    county.nextGeneration = Math.max(0,
      Math.floor(Number(county.nextGeneration) || 0));
    county.households = county.households.filter(function (household) {
      return household && Array.isArray(household.memberIds);
    });
    for (let householdIndex = 0;
         householdIndex < county.households.length; householdIndex++) {
      const members = householdMembers(state, county.households[householdIndex]);
      for (let memberIndex = 0; memberIndex < members.length; memberIndex++) {
        const member = members[memberIndex];
        if (!member.careerHistory ||
            typeof member.careerHistory !== 'object' ||
            Array.isArray(member.careerHistory)) member.careerHistory = {};
      }
      const generation = Math.floor(Number(
        county.households[householdIndex].generation));
      if (isFinite(generation) && generation >= county.nextGeneration) {
        county.nextGeneration = generation + 1;
      }
    }
    const target = countyTables(state, pid).households;
    while (county.households.length < target) {
      const generation = county.nextGeneration++;
      county.households.push(createHousehold(state, pid, generation,
        county.households.length));
    }
    return county;
  };

  function queueReferences(state, cid) {
    const queue = state.eventQueue || [];
    for (let i = 0; i < queue.length; i++) {
      const participants = queue[i] && queue[i].ctx && queue[i].ctx.participants;
      if (!participants) continue;
      for (const slot in participants) if (own(participants, slot) &&
          participants[slot] === cid) return true;
    }
    return false;
  }

  function connected(state, c) {
    if (!c) return false;
    const p = state.player;
    if (FB.localFolkKnown(state, c.id) || queueReferences(state, c.id)) return true;
    if (p.plot && (p.plot.targetId === c.id || p.plot.charId === c.id)) return true;
    const retainers = p.retainers || [];
    for (let i = 0; i < retainers.length; i++) {
      if (retainers[i] && retainers[i].charId === c.id) return true;
    }
    if (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, c.id)) return true;
    if (c.spouseId && c.spouseId !== p.charId) {
      const spouse = state.chars[c.spouseId];
      if (spouse && !spouse.localFolk) return true;
    }
    if (c.spouseId === p.charId || c.betrothedId === p.charId) return true;
    return false;
  }

  function retainedFamily(state, homeId, currentId) {
    const retained = {}, pending = [];
    function keep(id) {
      if (!id || retained[id] || !state.chars[id]) return;
      retained[id] = true;
      pending.push(id);
    }
    for (const id in state.chars) if (own(state.chars, id)) {
      const c = state.chars[id], local = c && c.localFolk;
      if (c && (!local || connected(state, c) || !c.dead &&
          (local.provinceId === homeId || local.provinceId === currentId))) keep(id);
    }
    // Retained residents and outside relatives keep the full linked family.
    // Unconnected distant households provide no roots, so they still expire.
    while (pending.length) {
      const c = state.chars[pending.pop()];
      ['fatherId','motherId','spouseId','betrothedId'].forEach(function (key) { keep(c[key]); });
      (c.childrenIds || []).forEach(keep);
    }
    return retained;
  }

  function removeHousehold(state, household, retained) {
    const ids = household && household.memberIds || [];
    for (let i = 0; i < ids.length; i++) {
      const c = state.chars[ids[i]];
      if (c && c.localFolk && !retained[c.id]) delete state.chars[ids[i]];
    }
  }

  FB.localFolkPrune = function (state) {
    if (!state || !state.player || !state.localFolk ||
        typeof state.localFolk !== 'object') {
      return;
    }
    const homeId = state.player.provinceId;
    const currentId = currentLocationId(state);
    const retained = retainedFamily(state, homeId, currentId);
    let changed = false;
    const activityTurns = state.player.localActivityTurns;
    if (activityTurns && typeof activityTurns === 'object' &&
        !Array.isArray(activityTurns)) {
      for (const cid in activityTurns) if (own(activityTurns, cid)) {
        const activityCharacter = state.chars[cid];
        if (!activityCharacter || activityCharacter.dead ||
            !activityCharacter.localFolk) delete activityTurns[cid];
      }
    }
    for (const pid in state.localFolk) if (own(state.localFolk, pid)) {
      const county = readCounty(state, pid);
      if (!county) {
        delete state.localFolk[pid];
        changed = true;
        continue;
      }
      const active = pid === homeId || pid === currentId;
      const kept = [];
      for (let i = 0; i < county.households.length; i++) {
        const household = county.households[i];
        const members = householdMembers(state, household);
        const memberIds = [];
        for (let memberIndex = 0; memberIndex < members.length; memberIndex++) {
          const member = members[memberIndex];
          if (member.dead && !retained[member.id]) {
            delete state.chars[member.id];
            changed = true;
          } else {
            memberIds.push(member.id);
          }
        }
        household.memberIds = memberIds;
        const retainedMembers = householdMembers(state, household);
        const live = retainedMembers.filter(function (c) { return !c.dead; });
        const keep = live.length && (active || retainedMembers.some(function (c) {
          return connected(state, c);
        }));
        if (keep) kept.push(household);
        else {
          removeHousehold(state, household, retained);
          changed = true;
        }
      }
      county.households = kept;
      if (!active && !kept.length) delete state.localFolk[pid];
    }
    if (changed && FB.touchFamily) FB.touchFamily();
  };

  FB.localFolkArrive = function (state, pid) {
    if (state && state.player && (!state.player.localActivityTurns ||
        typeof state.player.localActivityTurns !== 'object' ||
        Array.isArray(state.player.localActivityTurns))) {
      state.player.localActivityTurns = {};
    }
    FB.localFolkPrune(state);
    return FB.localFolkEnsure(state, pid);
  };

  FB.localFolkYear = function (state) {
    if (!state || !state.player) return;
    FB.localFolkPrune(state);
    FB.localFolkEnsure(state, state.player.provinceId);
    const currentId = currentLocationId(state);
    if (currentId && currentId !== state.player.provinceId) {
      FB.localFolkEnsure(state, currentId);
    }
    for (const pid in state.localFolk) if (own(state.localFolk, pid)) {
      const county = readCounty(state, pid);
      if (!county) continue;
      for (let householdIndex = 0;
           householdIndex < county.households.length; householdIndex++) {
        const members = householdMembers(state, county.households[householdIndex]);
        for (let memberIndex = 0; memberIndex < members.length; memberIndex++) {
          const c = members[memberIndex];
          if (c.dead || !c.localFolk || c.localFolk.role !== 'child' ||
              FB.ageOf(c, state.date.year) < folkTables(state, pid,
                c.culture, c.religion).adultAge) continue;
          c.localFolk.role = 'adult';
          if (c.career) {
            c.career.rank = 'journeyman';
            c.career.chosen = true;
            c.career.startedYear = state.date.year;
          }
        }
      }
    }
  };

  /* The built-in venues, offered everywhere, then each registry venue whose
     gates fit this resident, by id. */
  FB.localFolkVenueIds = function (state, cid) {
    const added = Object.keys(FBDATA.localFolkVenues || {}).filter(function (id) {
      return VENUES.indexOf(id) < 0;
    }).sort();
    return VENUES.concat(added.filter(function (id) {
      return !!FB.localFolkVenue(state, cid, id);
    }));
  };

  FB.localFolkVenue = function (state, cid, venue) {
    const builtIn = VENUES.indexOf(venue) >= 0;
    const row = venueRow(venue);
    const record = FB.localFolkRecord(state, cid);
    if (!builtIn && (!row || !venueGated(state, record, row))) return null;
    const c = record && record.character;
    const settlements = record ? FB.settlementsOf(state, record.provinceId) : [];
    const settlement = record && settlements[record.settlement];
    const labels = {
      commons:FB.T('The commons'),
      work:FB.T('Shared work'),
      worship:FB.T('The {temple}', {
        temple:c && FB.templeWord
          ? FB.templeWord(c.religion, state) : FB.T('worship place')
      }),
      hospitality:settlement && (settlement.kind === RANK_KINDS[1] ||
        settlement.kind === RANK_KINDS[2] || record.settlement === 0)
        ? FB.T('Market and hospitality') : FB.T('Hearth and hospitality')
    };
    return {
      id:venue,
      label:row && row.label
        ? FB.dataText(state, state.player.charId, 'localFolkVenue', venue,
          row, 'label', {})
        : labels[venue],
      desc:row && row.desc
        ? FB.dataText(state, state.player.charId, 'localFolkVenue', venue,
          row, 'desc', {})
        : null,
      eventId:row && row.event || 'local_folk_' + venue
    };
  };

  FB.localFolkActivityStatus = function (state, cid, venue) {
    const record = FB.localFolkRecord(state, cid);
    const c = record && record.character;
    const venueRecord = FB.localFolkVenue(state, cid, venue);
    const p = state && state.player;
    const me = p && state.chars[p.charId];
    const turns = p && p.localActivityTurns;
    const lastTurn = turns && typeof turns === 'object' &&
      !Array.isArray(turns) && isFinite(Number(turns[cid]))
      ? Number(turns[cid]) : null;
    /* One wait per resident; a venue may ask for a longer or shorter one. */
    const row = venueRow(venue);
    const cooldown = row && row.cooldownDays !== undefined
      ? row.cooldownDays : FBDATA.balance.localFolkActivityCooldownDays;
    const remaining = lastTurn === null ? 0 : Math.max(0,
      cooldown - (state.turn - lastTurn));
    const status = {
      ready:false, relevant:!!record, known:FB.localFolkKnown(state, cid),
      remaining:remaining, cooldown:cooldown,
      venue:venueRecord, reason:'', character:c
    };
    if (!record || !c || c.dead || !venueRecord) {
      status.reason = FB.T('That local meeting is no longer available.');
    } else if (!me || me.dead || FB.ageOf(me, state.date.year) < 16) {
      status.reason = FB.T('You must be at least 16 to join local activities.');
    } else if (FB.ageOf(c, state.date.year) < 16) {
      status.reason = FB.T('Children are shown with their household but cannot be activity partners.');
    } else if ((p.flags && p.flags.in_prison) ||
        (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, me.id))) {
      status.reason = FB.T('A captive cannot join local activities.');
    } else if (currentLocationId(state) !== record.provinceId) {
      status.reason = state.player.travel && state.player.travel.phase !== 'arrived'
        ? FB.T('Reach a destination before meeting local people.')
        : FB.T('You must be in their county to meet them.');
    } else if (remaining) {
      status.reason = FB.T('Available again in {days} days.', {
        days:remaining
      });
    } else {
      status.ready = true;
    }
    return status;
  };

  FB.beginLocalFolkActivity = function (state, cid, venue) {
    const status = FB.localFolkActivityStatus(state, cid, venue);
    if (!status.ready || !FB.queueEvent) return false;
    return !!FB.queueEvent(state, status.venue.eventId,
      residentContext(state, FB.localFolkRecord(state, cid), venue));
  };

  FB.localFolkActivityContextValid = function (state, ctx) {
    const cid = ctx && ctx.localFolkId;
    const status = cid && FB.localFolkActivityStatus(
      state, cid, ctx.localFolkVenue);
    const record = status && status.ready
      ? FB.localFolkRecord(state, cid) : null;
    return !!(record && ctx.participants &&
      ctx.participants.resident === cid &&
      ctx.localFolkProvinceId === record.provinceId &&
      Number(ctx.localFolkSettlement) === record.settlement);
  };

  FB.resolveLocalFolkActivity = function (state, ctx) {
    const cid = ctx && ctx.localFolkId;
    const c = cid && state.chars[cid];
    const record = c && !c.dead ? FB.localFolkRecord(state, cid) : null;
    if (!record) return false;
    if (!state.player.localActivityTurns ||
        typeof state.player.localActivityTurns !== 'object' ||
        Array.isArray(state.player.localActivityTurns)) {
      state.player.localActivityTurns = {};
    }
    state.player.localActivityTurns[cid] = state.turn;
    if (FB.noteFriendContact) {
      FB.noteFriendContact(state, c, {
        source:'local_folk', cultivated:false
      });
    }
    queueRequest(state, record);
    return true;
  };
})();
