/* Fallowborn — shared action conditions.
   One pure reader and validator for the requirements that focuses, deeds,
   deed sections and action roles declare, and for the dated context that
   tenure archetype selectors share. Reading a condition never changes the
   campaign, the random stream, the id counter or any catalogue. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const C = FB.actionConditions = {};

  function own(value, key) {
    return !!value && Object.prototype.hasOwnProperty.call(value, key);
  }
  function plain(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function integer(value, min, max) {
    return typeof value === 'number' && Math.floor(value) === value &&
      value >= min && value <= max;
  }
  function idMap(table) {
    const out = {};
    if (Array.isArray(table)) {
      table.forEach(function (row) {
        if (plain(row) && typeof row.id === 'string') out[row.id] = 1;
      });
    } else if (plain(table)) {
      for (const id in table) if (own(table, id)) out[id] = 1;
    }
    return out;
  }

  /* ---- Dated context -----------------------------------------------------
     A context describes a campaign date and a household:
     { bookmarkId, year, culture, faith, era, governmentForm }. Tenure
     questions supply their own; action conditions read the player's. */
  const CONTEXT_FIELDS = ['bookmarksAny','erasAny','yearMin','yearMax','culturesAny',
    'cultureAncestorsAny','faithsAny','faithAncestorsAny','faithLawsAny',
    'governmentFormsAny','systemsAll'];

  function descendsFromAny(list, id, isA, state) {
    return !!id && list.some(function (ancestor) {
      return ancestor === id || isA(id, ancestor, state);
    });
  }

  /* The context's date. Only the question supplies one, so a context without
     a year or a known start fits no dated selector. */
  C.contextYear = function (context) {
    if (Number.isInteger(context.year)) return context.year;
    const bookmarkId = context.bookmarkId || context.bookmark;
    const bookmark = bookmarkId ? FB.bookmark(bookmarkId) : null;
    return bookmark && bookmark.date ? bookmark.date.year : null;
  };

  /* Each test answers whether the context passes one present selector field. */
  const CONTEXT_TESTS = {
    bookmarksAny:function (state, context, list) {
      return list.indexOf(context.bookmarkId || context.bookmark) >= 0;
    },
    erasAny:function (state, context, list) {
      return list.indexOf(context.era) >= 0;
    },
    yearMin:function (state, context, min) {
      const year = C.contextYear(context);
      return year !== null && year >= min;
    },
    yearMax:function (state, context, max) {
      const year = C.contextYear(context);
      return year !== null && year <= max;
    },
    culturesAny:function (state, context, list) {
      return list.indexOf(context.culture) >= 0;
    },
    cultureAncestorsAny:function (state, context, list) {
      return descendsFromAny(list, context.culture, FB.cultureIsA, state);
    },
    faithsAny:function (state, context, list) {
      return list.indexOf(context.faith) >= 0;
    },
    faithAncestorsAny:function (state, context, list) {
      return descendsFromAny(list, context.faith, FB.faithIsA, state);
    },
    faithLawsAny:function (state, context, list) {
      return list.indexOf(FB.faithValue(state, context.faith, 'legalTradition').value) >= 0;
    },
    governmentFormsAny:function (state, context, list) {
      return list.indexOf(context.governmentForm) >= 0;
    },
    systemsAll:function (state, context, list) {
      return !!state && list.every(function (id) { return FB.systemEnabled(state, id); });
    }
  };

  function contextFieldPresent(selector, field) {
    return field === 'yearMin' || field === 'yearMax'
      ? selector[field] !== undefined : !!selector[field];
  }

  /* The present fields, in the order given, that the context fails. Fields
     default to every shared context field. */
  C.contextFailures = function (state, context, selector, fields) {
    const failed = [];
    (fields || CONTEXT_FIELDS).forEach(function (field) {
      if (contextFieldPresent(selector, field) &&
          !CONTEXT_TESTS[field](state, context, selector[field])) failed.push(field);
    });
    return failed;
  };

  /* The player's own context: the saved start, the campaign date, the
     player's culture and faith, the era and the home government form. */
  C.playerContext = function (state) {
    const character = state.chars[state.player.charId];
    return {
      bookmarkId:state.start && state.start.id || null,
      year:state.date.year,
      culture:character ? character.culture : null,
      faith:character ? character.religion : null,
      era:FB.campaignEra(state),
      governmentForm:FB.station.context(state.player, state).formId
    };
  };

  C.contextFields = function () { return CONTEXT_FIELDS.slice(); };

  /* ---- Player reads ------------------------------------------------------ */

  /* Disguised in the ranks: any live chapter of the Sweet Polly Oliver chain
     (events_peasant.js) means she is afield with the army, not at home. */
  C.afield = function (state) {
    const f = state.player.flags;
    return !!(f.polly_1 || f.polly_2 || f.polly_3 || f.polly_4 || f.polly_reunion);
  };

  /* Whether a career record is chosen and worked past apprenticeship. */
  C.careerWorking = function (career) {
    return !!(career && career.chosen &&
      career.rank !== 'apprentice' && career.rank !== 'unassigned');
  };

  /* The profession the player works past apprenticeship, read without filling
     in a missing career record: a missing record would open as an
     apprenticeship before 16 and as chosen, ordinary work after it. */
  function workingProfession(state) {
    const c = state.chars[state.player.charId];
    if (!c) return null;
    const career = c.career;
    if (!career) {
      return FB.ageOf(c, state.date.year) < 16 ? null
        : state.player.professionBack || state.player.profession || FB.roleCareer('labor');
    }
    return C.careerWorking({ rank:career.rank,
      chosen:career.chosen === undefined ? career.rank !== 'unassigned' : career.chosen })
      ? career.profession : null;
  }

  function serviceActive(state) {
    const service = FB.householdServiceRecord && FB.householdServiceRecord(state);
    return !!(service && service.status === 'active');
  }

  /* The kind of following the player heads, landed or not, or null. */
  function headedKind(state) {
    const role = FB.mobile && FB.mobile.headedRole ? FB.mobile.headedRole(state) : null;
    return role ? role.kind : null;
  }

  function landlessRankTier(state) {
    const rank = FB.station.personalRank(state);
    return rank ? rank.tier : 0;
  }

  /* Standing with the player's liege; none without a liege. */
  function liegeStanding(state) {
    const liege = state.player.liege;
    return liege ? FB.standingOf(state, FB.political.realmReference(liege)) : 0;
  }

  function contextOf(state, scope) {
    if (!scope.context) scope.context = C.playerContext(state);
    return scope.context;
  }

  function rolesOf(state, scope) {
    if (!scope.roles) {
      scope.roles = {};
      FB.actionRoles(state).forEach(function (id) { scope.roles[id] = 1; });
    }
    return scope.roles;
  }

  /* ---- Validation helpers ------------------------------------------------ */

  function validateActionIdList(value, path, known, errors, flags) {
    if (!Array.isArray(value) || !value.length || value.length > 64) {
      errors.push(path + ' must be an array of 1 to 64 ids.');
      return;
    }
    const seen = {};
    for (let i = 0; i < value.length; i++) {
      const id = value[i];
      if (typeof id !== 'string' || !id ||
          (flags && !/^[a-z][a-z0-9_]*$/.test(id))) {
        errors.push(path + '[' + i + '] has an invalid id.');
      } else if (own(seen, id)) {
        errors.push(path + ' must not repeat ' + id + '.');
      } else if (known && !own(known, id)) {
        errors.push(path + ' references unknown id ' + id + '.');
      }
      seen[id] = 1;
    }
  }

  function checkBoolean(value, path, refs, errors) {
    if (typeof value !== 'boolean') errors.push(path + ' must be boolean.');
  }
  function checkInteger(min, max) {
    return function (value, path, refs, errors) {
      if (!integer(value, min, max)) {
        errors.push(path + ' must be an integer from ' + min + ' to ' + max + '.');
      }
    };
  }
  function checkList(known) {
    return function (value, path, refs, errors, options) {
      validateActionIdList(value, path, known(refs, options), errors, false);
    };
  }
  function stationIds() {
    const out = {};
    FB.station.meanings.forEach(function (id) { out[id] = 1; });
    return out;
  }
  function bookmarkIds(refs) {
    const out = Object.assign(idMap(FBDATA.bookmarks), idMap(refs.bookmarks));
    const sources = FB.bookmarkSources;
    if (sources && sources.manifestReport) {
      sources.manifestReport().dates.forEach(function (row) { out[row.id] = 1; });
    }
    return out;
  }
  function tableIds(name) {
    return function (refs) { return idMap(refs[name] || FBDATA[name]); };
  }
  function roleIds(refs, options) {
    return options && options.roleIds ? options.roleIds
      : idMap(refs.actionRoles || FBDATA.actionRoles);
  }

  /* ---- Field registry ---------------------------------------------------
     Each field names a validator and a pure test that answers whether the
     player passes the declared value. Fields are read in this order. */
  const FIELDS = {}, ORDER = [];
  function field(name, check, test) {
    FIELDS[name] = { check:check, test:test };
    ORDER.push(name);
  }
  function flag(name, read) {
    field(name, checkBoolean, function (state, value, scope) {
      return !!read(state, scope) === value;
    });
  }

  /* Station permissions beyond the single station and notStation. */
  field('stationsAll', checkList(stationIds), function (state, list) {
    return list.every(function (id) { return FB.station.has(state.player, id, state); });
  });
  field('stationsNone', checkList(stationIds), function (state, list) {
    return !list.some(function (id) { return FB.station.has(state.player, id, state); });
  });

  /* Career and work. careerRoles reads the household's trade; the qualified
     fields read only a career worked past apprenticeship. */
  field('careerRolesNone', checkList(function () { return FB.CAREER_ROLES; }), function (state, list) {
    return !FB.professionHasRole(state.player.profession, list);
  });
  field('qualifiedCareers', checkList(tableIds('careers')), function (state, list) {
    const profession = workingProfession(state);
    return !!profession && list.indexOf(profession) >= 0;
  });
  field('qualifiedRoles', checkList(function () { return FB.CAREER_ROLES; }), function (state, list) {
    const profession = workingProfession(state);
    return !!profession && FB.professionHasRole(profession, list);
  });
  field('qualifiedRolesNone', checkList(function () { return FB.CAREER_ROLES; }), function (state, list) {
    const profession = workingProfession(state);
    return !(profession && FB.professionHasRole(profession, list));
  });
  flag('householdServiceActive', serviceActive);
  /* An active appointment the household can work today. */
  flag('householdServiceReady', function (state) {
    return FB.householdServiceStatus && FB.householdServiceStatus(state).workReady;
  });
  /* Temporary levy service, which keeps the civilian career to return to. */
  flag('levyService', function (state) { return state.player.professionBack; });
  /* The primary role of the household's trade, not every role it also has. */
  field('primaryCareerRoles', checkList(function () { return FB.CAREER_ROLES; }), function (state, list) {
    return list.indexOf(FB.professionRole(state.player.profession)) >= 0;
  });

  /* Church offices. */
  flag('holdsBishopric', function (state) {
    return FB.bishopricSnapshot(state, state.chars[state.player.charId]);
  });
  flag('abbeyHead', function (state) { return FB.abbeyOf && FB.abbeyOf(state); });
  flag('churchOffice', function (state) { return FB.playerHoldsChurchOffice(state); });
  flag('churchOfficeOnly', function (state) {
    return FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(state);
  });
  flag('papalOffice', function (state) {
    return FB.papalOfficeOf && FB.papalOfficeOf(state, state.player.charId);
  });
  flag('underExcommunication', function (state) { return FB.playerExcommunicated(state); });
  /* An abbey, or a see, is the player's only holding. */
  flag('abbeyOnly', function (state) { return FB.playerAbbeyOnly && FB.playerAbbeyOnly(state); });
  flag('bishopricOnly', function (state) {
    return FB.playerBishopricOnly && FB.playerBishopricOnly(state);
  });
  /* Party to a current civil rent claim of a see: its bishop, possessor or judge. */
  flag('episcopalClaimParty', function (state) {
    return FB.episcopalClaims && FB.episcopalClaims.list(state, state.player.charId).length > 0;
  });
  /* A named ecclesiastical case to review, or a court the player may hold as its bishop. */
  flag('religiousCaseParty', function (state) {
    return FB.religiousCases && FB.religiousCases.entry(state);
  });
  /* A synodal settlement fee the player's local synod may enact or repeal. */
  flag('synodalFeeAgenda', function (state) {
    return FB.religiousCases && FB.religiousCases.synodalFeeAgenda(state);
  });
  /* Systems the player's own faith keeps, whatever the realm's form. */
  field('faithSystemsAll', checkList(tableIds('systems')), function (state, list) {
    const character = state.chars[state.player.charId];
    return !!character && list.every(function (id) {
      return FB.faithHasSystem(character.religion, id, state);
    });
  });

  /* Realm, war and command. atWar remains the player's own war. */
  flag('sovereign', function (state) { return FB.isPlayerSovereign(state); });
  field('vassalsMin', checkInteger(1, 1000), function (state, min) {
    return FB.playerVassals(state).length >= min;
  });
  flag('activePlot', function (state) { return state.player.plot; });
  flag('militaryCommand', function (state) {
    return FB.activeMilitaryCommand && FB.activeMilitaryCommand(state);
  });
  flag('holyWarHost', function (state) {
    return FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(state);
  });
  flag('liegeHost', function (state) {
    const p = state.player;
    return p.flags && p.flags.with_liege_host && p.liege && FB.isRealmAtWar(state, p.liege);
  });
  flag('restorationRight', function (state) {
    const character = state.chars[state.player.charId];
    return character && character.restorationRight;
  });

  /* Followings, ranks held without land and standing. */
  const HEADS = { any:1, commanded:1, coalition:1, none:1 };
  field('headsFollowing', function (value, path, refs, errors) {
    if (typeof value !== 'string' || !own(HEADS, value)) {
      errors.push(path + ' must be any, commanded, coalition or none.');
    }
  }, function (state, value) {
    const kind = headedKind(state);
    if (value === 'none') return !kind;
    if (value === 'any') return !!kind;
    return value === 'commanded' ? kind === 'commander' : kind === 'leader';
  });
  field('landlessRankMin', checkInteger(0, 7), function (state, min) {
    return landlessRankTier(state) >= min;
  });
  field('landlessRankMax', checkInteger(0, 7), function (state, max) {
    return landlessRankTier(state) <= max;
  });
  flag('standingProgression', function (state) { return FB.standingProgression(state); });
  flag('riseRewardByStanding', function (state) {
    return state.player.riseReward && FB.standingProgression(state);
  });
  flag('landlessCountyRoute', function (state) {
    return FB.landlessCountyRoute && FB.landlessCountyRoute(state);
  });
  /* Measured fields. An eligibility reason may name the declared value and
     the player's current value (C.reasonValues). */
  field('liegeStandingMin', checkInteger(-100, 100), function (state, min) {
    return liegeStanding(state) >= min;
  });
  field('prestigeMin', checkInteger(0, 100000), function (state, min) {
    return (Number(state.player.prestige) || 0) >= min;
  });
  /* Standing with the person in one of the player's roles (the deed routine
     roles), read without creating anyone. Nobody in the role fails. */
  field('roleStanding', function (value, path, refs, errors) {
    const roles = FB.deedRoutineRoles ? FB.deedRoutineRoles() : [];
    if (!plain(value) || roles.indexOf(value.role) < 0 ||
        value.min === undefined && value.max === undefined ||
        Object.keys(value).some(function (key) { return key !== 'role' && key !== 'min' && key !== 'max'; })) {
      errors.push(path + ' must name a role (' + roles.join(', ') + ') with min, max or both.');
      return;
    }
    ['min', 'max'].forEach(function (key) {
      if (value[key] !== undefined && !integer(value[key], -100, 100)) {
        errors.push(path + '.' + key + ' must be an integer from -100 to 100.');
      }
    });
    if (integer(value.min, -100, 100) && integer(value.max, -100, 100) && value.min > value.max) {
      errors.push(path + '.min must not exceed max.');
    }
  }, function (state, value) {
    const person = FB.getRole(state, value.role, false);
    if (!person) return false;
    const standing = FB.standingOf(state, { kind:'character', id:person.id });
    return (value.min === undefined || standing >= value.min) &&
      (value.max === undefined || standing <= value.max);
  });

  /* Situation. */
  flag('afield', C.afield);
  // The county the player lives in has a settlement to visit.
  flag('settlementsHere', function (state) {
    return FB.settlementsOf(state, state.player.provinceId).length > 0;
  });
  /* Held captive in an intrigue. A campaign whose intrigue record has not
     been prepared holds nobody; this read never prepares it. */
  flag('heldCaptive', function (state) {
    const intrigue = state.intrigue;
    return !!(intrigue && Array.isArray(intrigue.captives) && Array.isArray(intrigue.aiSchemes) &&
      Array.isArray(intrigue.leverage) && FB.intrigueCaptivityOf &&
      FB.intrigueCaptivityOf(state, state.player.charId));
  });

  /* Government and institutions. Each field asks the module that owns a
     government or institution whether it has a review for the player where
     the player now stands. Reads only; a missing module answers no. */
  function seatRealm(state) {
    const p = state.player;
    return p.liege || state.holder && state.holder[p.provinceId];
  }
  function selectionProfile(state) {
    const S = FB.governmentSelection, rid = S && S.localRealm(state);
    return rid ? S.profile(state, rid) : null;
  }
  flag('governanceEligible', function (state) {
    return FB.governanceEligible && FB.governanceEligible(state);
  });
  flag('estatesSeat', function (state) { return FB.parliamentActive && FB.parliamentActive(state); });
  flag('cityInstitutions', function (state) {
    return FB.playerCityInstitutions && FB.playerCityInstitutions(state).length > 0;
  });
  flag('localKingship', function (state) {
    const profile = selectionProfile(state);
    return !!profile && !profile.procedure;
  });
  flag('electiveSelection', function (state) {
    const profile = selectionProfile(state);
    return !!profile && !!profile.procedure;
  });
  flag('electiveConversion', function (state) {
    return FB.electiveCrown && !FB.electiveCrown(state, 'player') &&
      FB.electiveConversionTargets(state, 'player').length > 0;
  });
  flag('communityAssembly', function (state) {
    const support = FB.governments && FB.governments.support, rid = seatRealm(state);
    return support && support.isDelegated(state, rid) && support.row(state, rid);
  });
  flag('localFollowing', function (state) { return FB.mobile && FB.mobile.localRealm(state); });
  flag('ecclesiasticalGovernment', function (state) {
    const E = FB.ecclesiasticalGovernment;
    return E && (E.localRealm(state) ||
      E.conversionBindings && E.conversionBindings(state, seatRealm(state)).length);
  });
  flag('civicGovernment', function (state) {
    return FB.civicGovernment && FB.civicGovernment.localRealm(state);
  });
  flag('civicConstitution', function (state) {
    const V = FB.civicGovernment, rid = seatRealm(state);
    return V && V.conversionApplies && V.conversionApplies(state, rid) &&
      V.conversionProposer(state, rid).allowed;
  });
  flag('royalKingdom', function (state) { return FB.royalKingdom && FB.royalKingdom(state); });
  flag('provincialContinuity', function (state) {
    return FB.aristocracy && FB.aristocracy.continuityRealm(state);
  });

  /* Treasury. */
  field('goldMin', checkInteger(1, 1000000), function (state, min) {
    return state.player.gold >= min;
  });

  /* The player's dated context: the shared selector vocabulary. */
  const CONTEXT_KNOWN = {
    bookmarksAny:bookmarkIds,
    erasAny:tableIds('eras'),
    culturesAny:tableIds('cultures'),
    cultureAncestorsAny:tableIds('cultures'),
    faithsAny:tableIds('religions'),
    faithAncestorsAny:tableIds('religions'),
    faithLawsAny:tableIds('legalTraditions'),
    governmentFormsAny:tableIds('governmentForms'),
    systemsAll:tableIds('systems')
  };
  CONTEXT_FIELDS.forEach(function (name) {
    const check = own(CONTEXT_KNOWN, name) ? checkList(CONTEXT_KNOWN[name]) : checkInteger(1, 3000);
    field(name, check, function (state, value, scope) {
      return CONTEXT_TESTS[name](state, contextOf(state, scope), value);
    });
  });

  /* Action roles held earlier in the role table, or anywhere for actions. */
  field('rolesAny', checkList(roleIds), function (state, list, scope) {
    const held = rolesOf(state, scope);
    return list.some(function (id) { return own(held, id); });
  });
  field('rolesNone', checkList(roleIds), function (state, list, scope) {
    const held = rolesOf(state, scope);
    return !list.some(function (id) { return own(held, id); });
  });

  C.fields = function () { return ORDER.concat(['anyOf']); };

  /* ---- Validation -------------------------------------------------------- */

  /* Validates one condition record and pushes plain-English faults. Pure.
     options.roleIds limits rolesAny and rolesNone to the named roles;
     options.nested marks an anyOf part. */
  C.validate = function (value, path, references, errors, requireReason, options) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      errors.push(path + ' must be an object.');
      return;
    }
    const refs = references || FBDATA;
    const allowed = {
      reason:1, ageMin:1, ageMax:1, tierMin:1, tierMax:1, station:1, notStation:1, sex:1,
      professions:1, careerRoles:1, traitsAll:1, traitsAny:1, traitsNone:1,
      faiths:1, cultures:1, flagsAll:1, flagsAny:1, flagsNone:1,
      atWar:1, independent:1, traveling:1, landlessLeader:1, courtFigure:1, followers:1,
      anyOf:1
    };
    ORDER.forEach(function (name) { allowed[name] = 1; });
    for (const key of ['station','notStation']) {
      if (value[key] !== undefined &&
          (typeof value[key] !== 'string' || FB.station.meanings.indexOf(value[key]) < 0)) {
        errors.push(path + '.' + key + ' must name a station permission.');
      }
    }
    let restrictions = 0;
    for (const key in value) {
      if (!own(value, key)) continue;
      if (!own(allowed, key)) errors.push(path + '.' + key + ' is not recognized.');
      else if (key !== 'reason') restrictions++;
    }
    if (requireReason &&
        (typeof value.reason !== 'string' || !value.reason.trim())) {
      errors.push(path + '.reason must be a non-empty string.');
    } else if (!requireReason && value.reason !== undefined) {
      errors.push(path + '.reason is not recognized.');
    }
    if (!restrictions) errors.push(path + ' must declare at least one restriction.');
    for (const key of ['ageMin','ageMax']) {
      if (value[key] !== undefined &&
          (typeof value[key] !== 'number' || Math.floor(value[key]) !== value[key] ||
            value[key] < 0 || value[key] > 120)) {
        errors.push(path + '.' + key + ' must be an integer from 0 to 120.');
      }
    }
    for (const key of ['tierMin','tierMax']) {
      if (value[key] !== undefined &&
          (typeof value[key] !== 'number' || Math.floor(value[key]) !== value[key] ||
            value[key] < 0 || value[key] > 7)) {
        errors.push(path + '.' + key + ' must be an integer from 0 to 7.');
      }
    }
    if (typeof value.ageMin === 'number' && typeof value.ageMax === 'number' &&
        value.ageMin > value.ageMax) {
      errors.push(path + ' ageMin must not exceed ageMax.');
    }
    if (typeof value.tierMin === 'number' && typeof value.tierMax === 'number' &&
        value.tierMin > value.tierMax) {
      errors.push(path + ' tierMin must not exceed tierMax.');
    }
    if (value.sex !== undefined && value.sex !== 'm' && value.sex !== 'f') {
      errors.push(path + '.sex must be m or f.');
    }
    for (const key of ['atWar','independent','traveling','landlessLeader','courtFigure']) {
      if (value[key] !== undefined && typeof value[key] !== 'boolean') {
        errors.push(path + '.' + key + ' must be boolean.');
      }
    }
    if (value.followers !== undefined) {
      const fault = FB.riseFollowers.conditionFault(value.followers);
      if (fault) errors.push(path + '.followers ' + fault);
    }
    const lists = {
      professions:refs.careers,
      careerRoles:FB.CAREER_ROLES,
      traitsAll:refs.traits,
      traitsAny:refs.traits,
      traitsNone:refs.traits,
      faiths:refs.religions,
      cultures:refs.cultures
    };
    for (const key in lists) {
      if (value[key] !== undefined) {
        validateActionIdList(value[key], path + '.' + key,
          lists[key], errors, false);
      }
    }
    for (const key of ['flagsAll','flagsAny','flagsNone']) {
      if (value[key] !== undefined) {
        validateActionIdList(value[key], path + '.' + key,
          null, errors, true);
      }
    }
    ORDER.forEach(function (name) {
      if (value[name] !== undefined) {
        FIELDS[name].check(value[name], path + '.' + name, refs, errors, options);
      }
    });
    for (const pair of [['landlessRankMin','landlessRankMax'], ['yearMin','yearMax']]) {
      if (typeof value[pair[0]] === 'number' && typeof value[pair[1]] === 'number' &&
          value[pair[0]] > value[pair[1]]) {
        errors.push(path + ' ' + pair[0] + ' must not exceed ' + pair[1] + '.');
      }
    }
    if (value.anyOf !== undefined) {
      if (options && options.nested) {
        errors.push(path + '.anyOf must not appear inside anyOf.');
      } else if (!Array.isArray(value.anyOf) || !value.anyOf.length || value.anyOf.length > 8) {
        errors.push(path + '.anyOf must be an array of 1 to 8 condition records.');
      } else {
        const nested = Object.assign({}, options || {}, { nested:true });
        value.anyOf.forEach(function (part, i) {
          C.validate(part, path + '.anyOf[' + i + ']', refs, errors, false, nested);
        });
      }
    }
  };

  /* ---- Matching ---------------------------------------------------------- */

  function legacyMet(state, eligibility) {
    const character = state.chars[state.player.charId];
    const age = FB.ageOf(character, state.date.year);
    const traits = character.traits || [];
    const flags = state.player.flags || {};
    if (eligibility.ageMin !== undefined && age < eligibility.ageMin) return false;
    if (eligibility.ageMax !== undefined && age > eligibility.ageMax) return false;
    if (eligibility.station && !FB.station.has(state.player, eligibility.station, state)) return false;
    if (eligibility.notStation && FB.station.has(state.player, eligibility.notStation, state)) return false;
    if (!FB.station.reaches(state.player, eligibility.tierMin, state)) return false;
    if (FB.station.exceeds(state.player, eligibility.tierMax, state)) return false;
    if (eligibility.sex && character.sex !== eligibility.sex) return false;
    if (eligibility.professions &&
        eligibility.professions.indexOf(state.player.profession) < 0) return false;
    if (eligibility.careerRoles &&
        !FB.professionHasRole(state.player.profession, eligibility.careerRoles)) return false;
    if (eligibility.traitsAll && !eligibility.traitsAll.every(function (id) {
      return traits.indexOf(id) >= 0;
    })) return false;
    if (eligibility.traitsAny && !eligibility.traitsAny.some(function (id) {
      return traits.indexOf(id) >= 0;
    })) return false;
    if (eligibility.traitsNone && eligibility.traitsNone.some(function (id) {
      return traits.indexOf(id) >= 0;
    })) return false;
    if (eligibility.faiths && eligibility.faiths.indexOf(character.religion) < 0) return false;
    if (eligibility.cultures && eligibility.cultures.indexOf(character.culture) < 0) return false;
    if (eligibility.flagsAll && !eligibility.flagsAll.every(function (id) {
      return own(flags, id) && !!flags[id];
    })) return false;
    if (eligibility.flagsAny && !eligibility.flagsAny.some(function (id) {
      return own(flags, id) && !!flags[id];
    })) return false;
    if (eligibility.flagsNone && eligibility.flagsNone.some(function (id) {
      return own(flags, id) && !!flags[id];
    })) return false;
    if (eligibility.atWar !== undefined &&
        (!!state.player.war) !== eligibility.atWar) return false;
    if (eligibility.independent !== undefined &&
        (!state.player.liege) !== eligibility.independent) return false;
    if (eligibility.traveling !== undefined &&
        (!!state.player.travel) !== eligibility.traveling) return false;
    if (eligibility.landlessLeader !== undefined &&
        FB.mobile.landlessLeader(state) !== eligibility.landlessLeader) return false;
    if (eligibility.courtFigure !== undefined &&
        FB.startingCourtFigure(state) !== eligibility.courtFigure) return false;
    if (eligibility.followers && !FB.riseFollowers.meets(state, eligibility.followers)) return false;
    return true;
  }

  function conditionsMet(state, conditions, scope) {
    if (!legacyMet(state, conditions)) return false;
    for (let i = 0; i < ORDER.length; i++) {
      const name = ORDER[i];
      if (conditions[name] !== undefined &&
          !FIELDS[name].test(state, conditions[name], scope)) return false;
    }
    return !conditions.anyOf || conditions.anyOf.some(function (part) {
      return conditionsMet(state, part, scope);
    });
  }

  /* Whether the player meets a validated condition record. Pure. */
  C.met = function (state, conditions) {
    return !conditions || conditionsMet(state, conditions, { context:null, roles:null });
  };

  /* Named values an eligibility reason may show. For each measured field the
     record declares at its top level: the declared value under the field's
     own name and the player's current value under the value name. Pure. */
  const MEASURED = {
    liegeStandingMin:{ name:'liegeStanding', read:function (state) {
      return Math.round(liegeStanding(state));
    } },
    prestigeMin:{ name:'prestige', read:function (state) {
      return Math.round(Number(state.player.prestige) || 0);
    } }
  };
  C.reasonValues = function (state, conditions) {
    const out = {};
    for (const name in MEASURED) {
      if (own(MEASURED, name) && conditions && conditions[name] !== undefined) {
        out[name] = conditions[name];
        out[MEASURED[name].name] = MEASURED[name].read(state);
      }
    }
    return out;
  };

  /* ---- Action roles -------------------------------------------------------
     FBDATA.actionRoles lists roles in order. The player holds every role
     whose conditions pass; a role may read only roles listed before it. */
  const ROLE_TABLE = {
    type:'array', maxItems:64, uniqueBy:['id'],
    items:{ type:'object', fields:{
      id:{ type:'string', maxLength:64, pattern:'^[a-z][a-z0-9_]*$' },
      conditions:{ type:'object' }
    } }
  };

  /* Faults of a role table against the given catalogues. Pure. */
  C.roleFaults = function (table, references) {
    const refs = references || FBDATA;
    const errors = FB.schema.faults(table, ROLE_TABLE, 'actionRoles');
    if (errors.length) return errors;
    const earlier = {};
    table.forEach(function (role, i) {
      C.validate(role.conditions, 'actionRoles[' + i + '].conditions', refs, errors, false,
        { roleIds:Object.assign({}, earlier) });
      earlier[role.id] = 1;
    });
    return errors;
  };

  function computeRoles(state, table) {
    const scope = { context:null, roles:{} }, out = [];
    table.forEach(function (role) {
      if (conditionsMet(state, role.conditions, scope)) {
        scope.roles[role.id] = 1;
        out.push(role.id);
      }
    });
    return out;
  }

  /* The ids of the roles the player holds, in table order. Read once per
     turn and household; a mod that changes the table invalidates it. */
  let roleCache = null;
  FB.actionRoles = function (state) {
    const p = state && state.player;
    if (!p || !state.chars || !state.chars[p.charId]) return [];
    const table = FBDATA.actionRoles || [];
    const key = [state.turn, p.charId, p.tier, (p.provs || []).length, p.profession,
      p.liege || '', FB.liveRulesRevision ? FB.liveRulesRevision() : 0].join('|');
    if (!roleCache || roleCache.state !== state || roleCache.table !== table ||
        roleCache.key !== key) {
      roleCache = { state:state, table:table, key:key, roles:computeRoles(state, table) };
    }
    return roleCache.roles.slice();
  };
  FB.actionRoles.invalidate = function () { roleCache = null; };
})();
