/* Fallowborn — player activity.
   FOCUSES run every day until changed (work, drill, prayer...).
   INSTANTS are one-shot deeds (poach, scheme, petitions...) that spend the day
   and may have day-cooldowns. Daily rates are tuned so a season (90 days) of a
   focus roughly equals one old seasonal deed. */
window.FB = window.FB || {};

(function () {
  'use strict';

  const D = 90; // days per season
  /* The wait after a petition for a barony or a county. Other routes have none. */
  function rankPetitionDays(route) {
    if (route === 'county') return FBDATA.balance.countyPetitionDays;
    return route === 'barony' ? FBDATA.balance.baronyPetitionDays : 0;
  }
  FB.countyPetitionDays = function () { return rankPetitionDays('county'); };

  function me(state) { return state.chars[state.player.charId]; }
  function adult(state) { return FB.ageOf(me(state), state.date.year) >= 16; }
  function adultDeedReason() {
    return FB.T('You can do this when you come of age at 16.');
  }
  /* Why a player ruler under 16 cannot start a war or levy an extra tax, or
     null. Wars already under way and wars declared on them are not affected. */
  FB.minorRulerRestriction = function (state) {
    return me(state) && !adult(state) ? adultDeedReason() : null;
  };
  function female(state) { return me(state).sex === 'f'; }
  /* A deed name for households on a rise path (js/rise_paths.js). Others keep
     the authored label. */
  function pathLabel(label) {
    return function (s) {
      return FB.risePaths.names(s) ? label()
        : FB.dataText(s, s.player.charId, 'action', this.id, this, 'label', {});
    };
  }
  function vocationalMultiplier(state, focus) {
    // Work done by an exclusive operation, such as household service, keeps its own rate.
    if (focus && focusRoutineExclusive(state, resolvedFocusRoutine(state, focus))) return 1;
    if (!focus || !focus.vocational || !FB.householdWorkMultiplier) return 1;
    const profession = state.player.profession;
    const vocations = Array.isArray(focus.vocational) ? focus.vocational : [focus.vocational];
    let relevant = false;
    for (let i = 0; i < vocations.length && !relevant; i++) {
      relevant = FB.professionDoesWork(profession, vocations[i]);
    }
    return relevant ? FB.householdWorkMultiplier(state, profession) : 1;
  }
  // disguised in the ranks (js/action_conditions.js): her focus options become
  // a soldier's, not a housewife's or a market-day's
  function afield(state) {
    return FB.actionConditions.afield(state);
  }
  function suitorReady(state) {
    return !!(state.player.flags.courting && FB.getRole(state, 'suitor'));
  }
  /* daily chance equivalent to a once-per-season probability */
  function dch(seasonalProb) { return FB.chance(seasonalProb / D); }
  function skillDch(seasonalProb) {
    const rate = FBDATA.balance.focusSkillGainRate;
    return dch(seasonalProb * (rate === undefined ? 1 : rate));
  }
  function skillUp(state, key) {
    const m = me(state);
    if (!FB.gainSkill(m, key, 1)) return; // soft-capped: the point didn't land
    FB.news(state, FB.msg('news.action.skill_improves', {
      forms: {
        select: 'value', param: 'skill', cases: {
          dip: '📈 Your diplomacy improves ({value}).',
          mar: '📈 Your martial improves ({value}).',
          ste: '📈 Your stewardship improves ({value}).',
          int: '📈 Your intrigue improves ({value}).',
          lea: '📈 Your learning improves ({value}).',
          other: '📈 Your skill improves ({value}).'
        }
      }
    }, { skill: key, value: FB.skillOf(m, key) }));
  }
  function activeCareer(state) {
    return FB.careerOf ? FB.careerOf(state, me(state)) : null;
  }
  function workingCareer(state) {
    const career = activeCareer(state);
    return FB.actionConditions.careerWorking(career) ? career : null;
  }
  function qualifiedRole(state, role) {
    const career = workingCareer(state);
    return !!(career && FB.professionHasRole(career.profession, role));
  }
  function specializationFx(state) {
    const specialization = FB.careerSpecialization &&
      FB.careerSpecialization(state, me(state));
    return specialization && specialization.fx || {};
  }
  function craftTradeFocusGold(state) {
    return Number(specializationFx(state).focusGold) || 0;
  }
  function administrationStandingTarget(state) {
    if (state.player.liege) {
      return FB.political.realmReference(state.player.liege);
    }
    const localRealm = (state.holder &&
      state.holder[state.player.provinceId]) ||
      (state.owner && state.owner[state.player.provinceId]);
    if (localRealm && localRealm !== 'player') {
      return FB.political.realmReference(localRealm);
    }
    const lord = FB.getRole(state, 'lord', false);
    return lord ? { kind:'character', id:lord.id } : null;
  }

  function serfHarvestConflict(state, pid) {
    if (FB.countyOccupiedOrBesieged &&
        FB.countyOccupiedOrBesieged(state, pid)) return 'siege';
    const armies = [];
    const records = state && Array.isArray(state.armies) ? state.armies : [];
    for (const army of records) {
      if (army && army.at === pid && Number(army.men) > 0) armies.push(army);
    }
    if (FB.armiesHostile) {
      for (let i = 0; i < armies.length; i++) {
        for (let j = i + 1; j < armies.length; j++) {
          if (FB.armiesHostile(state, armies[i], armies[j])) return 'battle';
        }
      }
    }
    if (FB.hostileHostAtHome && state && state.player &&
        state.player.provinceId === pid && FB.hostileHostAtHome(state)) {
      return 'hostile';
    }
    return armies.length ? 'army' : 'peace';
  }

  function serfHarvestConflictFactor(kind) {
    const factors = {
      army:['serfHarvestArmyFactor', 0.90],
      hostile:['serfHarvestHostileFactor', 0.65],
      battle:['serfHarvestBattleFactor', 0.50],
      siege:['serfHarvestSiegeFactor', 0.40]
    };
    const record = factors[kind];
    if (!record) return 1;
    const authored = Number(FBDATA.balance[record[0]]);
    return FB.clamp(isFinite(authored) ? authored : record[1], 0, 1);
  }

  /* A serf's Toil return is partly the household's saleable harvest, not a
     fixed hired wage. The provisions quote carries seasonal scarcity while
     the strongest immediate local conflict condition reduces usable yield. */
  FB.serfHarvestQuote = function (state, base) {
    const wages = FBDATA.balance.serfWage || [1, 3];
    let value = base === undefined
      ? (Number(wages[0]) + Number(wages[1])) / 2 : Number(base);
    if (!isFinite(value)) value = 0;
    value = Math.max(0, value);
    const pid = state && state.player ? state.player.provinceId : null;
    const price = pid && FB.marketPrice
      ? FB.marketPrice(state, pid, 'provisions') : 1;
    const authoredExposure = Number(FBDATA.balance.serfHarvestMarketExposure);
    const exposure = FB.clamp(isFinite(authoredExposure)
      ? authoredExposure : 0.75, 0, 1);
    const marketFactor = Math.max(0, 1 + (price - 1) * exposure);
    const conflict = pid ? serfHarvestConflict(state, pid) : 'peace';
    const conflictFactor = serfHarvestConflictFactor(conflict);
    return {
      provinceId:pid,
      base:value,
      provisionsPrice:price,
      marketFactor:marketFactor,
      conflict:conflict,
      conflictFactor:conflictFactor,
      gold:value * marketFactor * conflictFactor
    };
  };

  /* ================= FOCUSES (daily) =================
     gain (optional): the focus's expected per-season gold/prestige/piety,
     shown in the topbar stat breakdown. It mirrors tick's trickle (random
     ranges at their midpoint) — a changed tick wants its gain changed too. */
  const FOCUS_HANDLERS = [

  /* Commoner and career focuses: who sees each one is the data record's
     childhood, contexts and visibility, and its daily work is its routine in
     FBDATA.focusRoutines. Only the stable id binding stays here. */
  { id: 'study' },
  { id: 'play' },

  { id: 'rest' },
  { id: 'pray' },
  { id: 'toil' },
  { id: 'militia' },

  { id: 'work_land' },
  { id: 'market' },
  { id: 'keep_house' },

  { id: 'craft_work' },
  { id: 'trade_run' },

  { id: 'keep_records' },
  { id: 'practice_physic' },
  { id: 'scholarly_work' },
  { id: 'drill' },
  { id: 'stand_guard' },

  { id: 'copy_books' },
  { id: 'serve_church' },

  /* Noble, ruler, church and situational focuses. Who is offered each one,
     its description and its daily work are data: the visibility and desc of
     its FBDATA.focuses record and its FBDATA.focusRoutines operations. None
     keeps a protected guard. */
  { id: 'manage_manor' },
  { id: 'serve_lord' },
  { id: 'courtly_graces' },
  { id: 'train_arms' },
  { id: 'lead_host' },
  { id: 'scheming' },

  { id: 'shepherd_diocese' },
  { id: 'administer_temporalities' },
  { id: 'govern' },
  { id: 'patronize' },
  ];

  /* ================= CONVERSION (faith & culture) =================
     docs/designs/conversion.md — deliberate player conversion to another
     culture or religion. Piety pays for faith, prestige for culture; costs
     and penalties escalate with scope (self < household < realm). These
     character-facing deeds never move county community population. */
  function doctrineWrite(target, path, value) {
    const parts = String(path || '').split('.');
    let cursor = target;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cursor[parts[i]] || typeof cursor[parts[i]] !== 'object' ||
          Array.isArray(cursor[parts[i]])) cursor[parts[i]] = {};
      cursor = cursor[parts[i]];
    }
    cursor[parts[parts.length - 1]] = JSON.parse(JSON.stringify(value));
  }

  function doctrineDelete(target, path) {
    const parts = String(path || '').split('.');
    const trail = [];
    let cursor = target;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cursor || typeof cursor !== 'object' ||
          Array.isArray(cursor) || !Object.prototype.hasOwnProperty.call(
            cursor, parts[i])) return;
      trail.push({ parent:cursor, key:parts[i] });
      cursor = cursor[parts[i]];
    }
    if (!cursor || typeof cursor !== 'object' || Array.isArray(cursor)) return;
    delete cursor[parts[parts.length - 1]];
    for (let i = trail.length - 1; i >= 0; i--) {
      const child = trail[i].parent[trail[i].key];
      if (!child || typeof child !== 'object' || Array.isArray(child) ||
          Object.keys(child).length) break;
      delete trail[i].parent[trail[i].key];
    }
  }

  function doctrineOption(kind, doctrineId, optionId) {
    const definitions = FB.doctrineDefinitions ? FB.doctrineDefinitions(kind) : [];
    let definition = null;
    for (let i = 0; i < definitions.length; i++) {
      if (definitions[i].id === doctrineId) definition = definitions[i];
    }
    if (!definition) return null;
    const options = FB.doctrineOptions(kind, doctrineId);
    for (let i = 0; i < options.length; i++) {
      if (options[i].id === optionId) {
        return { doctrine:definition, option:options[i] };
      }
    }
    return null;
  }

  function doctrineIdentity(state, kind) {
    const me = state && state.player && state.chars &&
      state.chars[state.player.charId];
    return me ? (kind === 'faith' ? me.religion : me.culture) : null;
  }

  function doctrineParent(state, kind, identityId) {
    if (kind === 'faith') {
      const rel = FB.religionOf(identityId, state);
      return state.faiths && state.faiths[identityId] && rel.parent
        ? rel.parent : identityId;
    }
    const culture = FB.cultureOf(identityId, state);
    return state.cultures && state.cultures[identityId] && culture.parent
      ? culture.parent : identityId;
  }

  function doctrineRelation(kind, count) {
    if (kind === 'culture') {
      const threshold = Number(FBDATA.balance.cultureDoctrineDivergenceThreshold) || 3;
      return count >= threshold ? 'foreign' : 'same_group';
    }
    const hostile = Number(FBDATA.balance.faithDoctrineHostileThreshold) || 5;
    const schism = Number(FBDATA.balance.faithDoctrineSchismThreshold) || 3;
    return count >= hostile ? 'hostile' : count >= schism ? 'schismatic' : 'in_fold';
  }

  function doctrineBranchIdentity(state, kind, identityId, parentId) {
    const raw = kind === 'faith'
      ? state.faiths && state.faiths[identityId]
      : state.cultures && state.cultures[identityId];
    if (!raw) return false;
    if (raw.doctrineBranch !== undefined) return raw.doctrineBranch === true;
    /* v1.172.0 created doctrine branches before it saved an explicit marker.
       Recognize its deterministic ids and generated display name so those
       short-lived saves can still return cleanly to their parent. */
    const generatedId = kind === 'faith'
      ? /^generated_faith_[0-9]+$/.test(identityId)
      : /^culture_[0-9]+$/.test(identityId);
    const parent = kind === 'faith'
      ? FB.religionOf(parentId, state) : FB.cultureOf(parentId, state);
    if (!generatedId || !parent || !raw.name) return false;
    const englishName = 'Reformed ' + parent.name;
    const localizedName = FB.T(kind === 'faith'
      ? 'Reformed {faith}' : 'Reformed {culture}', kind === 'faith'
      ? { faith:parent.name } : { culture:parent.name });
    return raw.name === englishName || raw.name === localizedName;
  }

  FB.doctrineReformSources = function (state, kind, doctrineId, optionId) {
    if (kind === 'culture' && doctrineId === 'marriage_lineage' && optionId === 'maternal') {
      return FB.maternalCustomSources(state);
    }
    const identityId = doctrineIdentity(state, kind);
    const parentId = doctrineParent(state, kind, identityId);
    const ids = kind === 'faith' ? FB.religionIds(state, true) : FB.cultureIds(state, true);
    if (parentId && ids.indexOf(parentId) < 0) ids.push(parentId);
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (FB.doctrineOption(state, kind, id, doctrineId).definition.id !== optionId) continue;
      if (id === identityId || id === parentId ||
          FB.conversionTargetEncountered(state, kind, id)) out.push(id);
    }
    return out;
  };

  FB.doctrineReformStatus = function (state, kind, doctrineId, optionId) {
    const out = {
      ok:false, reason:'', kind:kind, doctrineId:doctrineId,
      optionId:optionId, identityId:null, parentId:null,
      pietyCost:0, prestigeCost:0, divergence:0, relation:null,
      createsBranch:false, restoresDoctrine:false, restoresParent:false
    };
    const p = state && state.player;
    const me = p && state.chars && state.chars[p.charId];
    if (!p || !me || p.dead || me.dead) {
      out.reason = FB.T('Only a living character may reform doctrines.');
      return out;
    }
    if (kind !== 'faith' && kind !== 'culture') {
      out.reason = FB.T('That doctrine cannot be reformed.');
      return out;
    }
    if (FB.ageOf(me, state.date.year) < 16) {
      out.reason = FB.T('Only an adult may reform doctrines.');
      return out;
    }
    if (p.war) {
      out.reason = FB.T('You must first make peace.');
      return out;
    }
    const found = doctrineOption(kind, doctrineId, optionId);
    if (!found) {
      out.reason = FB.T('That doctrine option is not available.');
      return out;
    }
    out.identityId = doctrineIdentity(state, kind);
    const current = FB.doctrineOption(
      state, kind, out.identityId, doctrineId).definition;
    if (current && current.id === optionId) {
      out.reason = FB.T('That doctrine is already followed.');
      return out;
    }
    out.sources = FB.doctrineReformSources(state, kind, doctrineId, optionId);
    if (!out.sources.length) {
      out.reason = FB.T('Encounter a faith or culture that follows this doctrine first.');
      return out;
    }
    const history = p.doctrineReforms && p.doctrineReforms[kind];
    const prior = history && history.charId === p.charId ? history : null;
    const cooldownDays = prior ? prior.cooldownDays :
      (Number(FBDATA.balance.doctrineReformCooldownDays) || 360);
    const last = p.cooldowns && p.cooldowns['reform_doctrine:' + kind];
    if (last !== undefined && state.turn - last < cooldownDays) {
      out.reason = FB.T('Ready in {days} days.', {
        days:cooldownDays - (state.turn - last)
      });
      return out;
    }
    out.parentId = doctrineParent(state, kind, out.identityId);
    const parentOption = FB.doctrineOption(
      state, kind, out.parentId, doctrineId).definition;
    out.restoresDoctrine = out.parentId !== out.identityId &&
      parentOption && parentOption.id === optionId;
    const projected = FB.doctrineDivergence(state, kind, out.identityId,
      out.parentId, doctrineId, optionId);
    out.divergence = projected.count;
    out.relation = doctrineRelation(kind, projected.count);
    if (kind === 'culture') {
      let projectedTradition = FB.doctrineValue(
        state, kind, out.identityId, 'regional_tradition').value;
      if (doctrineId === 'regional_tradition') {
        projectedTradition = found.option.value;
      }
      if (projectedTradition !== FB.cultureGroup(out.parentId, state)) {
        out.relation = 'foreign';
      }
    }
    out.createsBranch = out.parentId === out.identityId;
    out.restoresParent = !out.createsBranch && projected.count === 0 &&
      doctrineBranchIdentity(state, kind, out.identityId, out.parentId);
    const currentDivergence = FB.doctrineDivergence(
      state, kind, out.identityId, out.parentId).count;
    const escalation = Number(FBDATA.balance.doctrineReformEscalation) || 0.25;
    out.reformCount = Math.max(currentDivergence, prior ? Number(prior.count) || 0 : 0);
    const multiplier = 1 + out.reformCount * escalation;
    out.cooldownDays = Math.ceil((Number(FBDATA.balance.doctrineReformCooldownDays) || 360) * multiplier);
    out.popularOpinion = out.restoresDoctrine ? 0 :
      -Math.ceil((Number(FBDATA.balance.doctrineReformPopularPenalty) || 5) *
        Math.max(projected.count, out.reformCount + 1));
    const cost = found.option.cost || found.doctrine.cost || {};
    out.pietyCost = Math.ceil((Number(cost.piety) || 0) * multiplier);
    out.prestigeCost = Math.ceil((Number(cost.prestige) || 0) * multiplier);
    if ((Number(p.piety) || 0) < out.pietyCost) {
      out.reason = FB.T('Requires {needed} piety; currently {current}.', {
        needed:out.pietyCost, current:Math.floor(Number(p.piety) || 0)
      });
      return out;
    }
    if ((Number(p.prestige) || 0) < out.prestigeCost) {
      out.reason = FB.T('Requires {needed} prestige; currently {current}.', {
        needed:out.prestigeCost, current:Math.floor(Number(p.prestige) || 0)
      });
      return out;
    }
    out.ok = true;
    return out;
  };

  function restorePlayerDoctrineIdentity(state, kind, fromId, parentId) {
    const field = kind === 'faith' ? 'religion' : 'culture';
    const me = state && state.player && state.chars &&
      state.chars[state.player.charId];
    if (me && me[field] === fromId) {
      me[field] = parentId;
    }
  }

  FB.applyDoctrineReform = function (state, kind, doctrineId, optionId) {
    const status = FB.doctrineReformStatus(
      state, kind, doctrineId, optionId);
    if (!status.ok) return false;
    const p = state.player;
    const me = state.chars[p.charId];
    const found = doctrineOption(kind, doctrineId, optionId);
    let identityId = status.identityId;
    FB.learnMaternalCustoms(state);

    if (kind === 'faith') {
      if (status.createsBranch) {
        const parent = FB.religionOf(identityId, state);
        const properties = {};
        doctrineWrite(properties, found.doctrine.path, found.option.value);
        if (status.relation === 'in_fold' && parent.head) properties.head = {};
        const created = FB.foundFaith(state, {
          name:FB.T('Reformed {faith}', { faith:parent.name }),
          icon:parent.icon, parent:identityId,
          relationToParent:status.relation, properties:properties,
          doctrineBranch:true
        }, { convertFounder:true });
        if (!created) return false;
        identityId = created;
      } else if (!status.restoresParent) {
        const rawFaith = state.faiths[identityId];
        if (!rawFaith.properties || typeof rawFaith.properties !== 'object') {
          rawFaith.properties = {};
        }
        if (status.restoresDoctrine) {
          doctrineDelete(rawFaith.properties, found.doctrine.path);
        } else {
          doctrineWrite(rawFaith.properties,
            found.doctrine.path, found.option.value);
        }
        rawFaith.relationToParent = status.relation;
        if (status.relation !== 'in_fold') {
          rawFaith.properties.head = null;
        } else {
          const parent = FB.religionOf(rawFaith.parent, state);
          if (parent && parent.head) rawFaith.properties.head = {};
        }
        if (FB.invalidateFaithState) FB.invalidateFaithState(state);
      }
    } else {
      if (status.createsBranch) {
        const parent = FB.cultureOf(identityId, state);
        const definition = {
          name:FB.T('Reformed {culture}', { culture:parent.name }),
          parent:identityId, relationToParent:status.relation,
          founderId:me.id, originProvinceId:p.provinceId,
          doctrineBranch:true
        };
        doctrineWrite(definition, found.doctrine.path, found.option.value);
        const created = FB.createCulture(state, definition);
        if (!created) return false;
        me.culture = created;
        identityId = created;
      } else if (!status.restoresParent) {
        const rawCulture = state.cultures[identityId];
        if (status.restoresDoctrine) {
          doctrineDelete(rawCulture, found.doctrine.path);
        } else {
          doctrineWrite(rawCulture, found.doctrine.path, found.option.value);
        }
        rawCulture.relationToParent = status.relation;
        if (FB.configureCultures) FB.configureCultures(state);
      }
    }
    if (status.restoresParent) {
      restorePlayerDoctrineIdentity(state, kind, identityId, status.parentId);
      identityId = status.parentId;
    }
    p.piety = Math.max(0, (Number(p.piety) || 0) - status.pietyCost);
    p.prestige = Math.max(0,
      (Number(p.prestige) || 0) - status.prestigeCost);
    p.cooldowns = p.cooldowns || {};
    p.cooldowns['reform_doctrine:' + kind] = state.turn;
    p.doctrineReforms = p.doctrineReforms || {};
    p.doctrineReforms[kind] = {
      charId:p.charId, count:status.reformCount + 1, cooldownDays:status.cooldownDays
    };
    if (status.popularOpinion) FB.applyEffects(state, { popularOpinion:status.popularOpinion });
    if (kind === 'faith') {
      p.encounteredFaiths = p.encounteredFaiths || {};
      p.encounteredFaiths[identityId] = 1;
    } else {
      p.encounteredCultures = p.encounteredCultures || {};
      p.encounteredCultures[identityId] = 1;
    }
    FB.refreshLiveRules(state);
    if (FB.news) {
      FB.news(state, FB.msg('news.doctrine.reformed', '{identity} has reformed its doctrines.', {
        identity:kind === 'faith'
          ? FB.religionOf(identityId, state).name
          : FB.cultureOf(identityId, state).name
      }));
    }
    return identityId;
  };

  function conversionBalance(key, fallback) {
    const value = FBDATA.balance[key];
    return value !== undefined ? value : fallback;
  }

  const CONVERSION_RELATION_MULT_KEYS = {
    in_fold:'faithConversionInFoldMult',
    schismatic:'faithConversionSchismaticMult',
    foreign:'faithConversionForeignMult',
    hostile:'faithConversionHostileMult'
  };

  function conversionScopes(kind) {
    return kind === 'faith' ? ['self', 'household', 'realm'] : ['self', 'household'];
  }

  function conversionDeedId(kind) {
    return kind === 'faith' ? 'convert_faith' : 'adopt_culture';
  }

  function conversionBaseCosts(kind, scope) {
    if (kind === 'faith') {
      if (scope === 'realm') return {
        piety:conversionBalance('faithConversionRealmPiety', 600),
        prestige:conversionBalance('faithConversionRealmPrestige', 400)
      };
      if (scope === 'household') return {
        piety:conversionBalance('faithConversionHouseholdPiety', 250),
        prestige:conversionBalance('faithConversionHouseholdPrestige', 150)
      };
      return { piety:conversionBalance('faithConversionSelfPiety', 100), prestige:0 };
    }
    if (scope === 'household') return {
      piety:conversionBalance('cultureAdoptionHouseholdPiety', 150),
      prestige:conversionBalance('cultureAdoptionHouseholdPrestige', 450)
    };
    return { piety:0, prestige:conversionBalance('cultureAdoptionSelfPrestige', 150) };
  }

  function conversionCooldownDays(kind, scope) {
    if (scope === 'household' || scope === 'realm') {
      return conversionBalance(kind === 'faith'
        ? 'faithConversionHouseholdCooldown' : 'cultureAdoptionHouseholdCooldown', 1460);
    }
    return conversionBalance(kind === 'faith'
      ? 'faithConversionSelfCooldown' : 'cultureAdoptionSelfCooldown', 730);
  }

  function conversionPopularOpinion(scope) {
    if (scope === 'realm') {
      // Each county already answers by its own communities.
      return conversionBalance('conversionPopularOpinionRealm', 0);
    }
    if (scope === 'household') {
      return conversionBalance('conversionPopularOpinionHousehold', -30);
    }
    return conversionBalance('conversionPopularOpinionSelf', -10);
  }

  function conversionOldFoldRealmIds(state, fromReligion) {
    const out = [];
    for (const rid in (state.realms || {})) {
      if (!Object.prototype.hasOwnProperty.call(state.realms, rid) ||
          rid === 'player') continue;
      const realm = state.realms[rid];
      if (!realm || !realm.alive) continue;
      const faith = FB.realmReligionId(state, rid);
      if (faith && FB.faithInFold(state, faith, fromReligion)) out.push(rid);
    }
    return out;
  }

  function conversionOldCultureRealmIds(state, fromCulture) {
    const out = [];
    for (const rid in (state.realms || {})) {
      if (!Object.prototype.hasOwnProperty.call(state.realms, rid) ||
          rid === 'player') continue;
      const realm = state.realms[rid];
      if (!realm || !realm.alive) continue;
      const rCult = realm.culture || (realm.capital && FB.world && FB.world.byId[realm.capital] && FB.world.byId[realm.capital].culture);
      if (rCult === fromCulture) out.push(rid);
    }
    return out;
  }

  function conversionVassalIds(state) {
    const out = [];
    for (const rid in (state.realms || {})) {
      if (!Object.prototype.hasOwnProperty.call(state.realms, rid) ||
          rid === 'player') continue;
      const realm = state.realms[rid];
      if (realm && realm.alive && realm.liege === 'player') out.push(rid);
    }
    return out;
  }

  /* Abandoning a faith that recognizes the Papacy while a Pope reigns earns a
     sentence. Converting to another faith that still recognizes the same
     office does not. The sentence's cause is 'apostasy'; absolutionRemedyMet
     in js/papacy.js remedies it only by returning to the fold. */
  function conversionExcommunicationObedience(state, fromReligion, toReligion) {
    if (!FB.systemEnabled(state, 'excommunication', { faith:fromReligion })) return null;
    if (!FB.faithHasSystem(fromReligion, 'papacy', state)) return null;
    const fromOffice = FB.faithOfficeId(fromReligion, state);
    if (fromOffice && FB.faithOfficeId(toReligion, state) === fromOffice) {
      return null;
    }
    if (!FB.ensurePapacy) return null;
    /* Conversion cards and the Deeds-row probe ask this question for every
       encountered faith. Creation/load already normalizes the Papacy, so the
       ordinary preview path can read its saved Roman obedience directly;
       reserve the world-wide repair for an incomplete legacy/modded shape. */
    const saved = state && FB.papacyState(state);
    const papacy = saved && saved.romanObedience && saved.obediences &&
      typeof saved.obediences === 'object' && !Array.isArray(saved.obediences) &&
      saved.obediences[saved.romanObedience]
      ? saved : FB.ensurePapacy(state);
    const obedience = papacy && papacy.obediences &&
      papacy.obediences[papacy.romanObedience];
    const pope = obedience && obedience.claimantId &&
      state.chars[obedience.claimantId];
    if (!obedience || !pope || pope.dead) return null;
    return obedience;
  }

  /* Soft-gating: conversion options are accessible only for traditions the
     player dynasty has encountered through family, court, realm, neighboring
     borders, diplomacy, trade, travel, or shared cultural/faith heritage. */
  function countyContainsConversionIdentity(state, pid, kind, targetId) {
    if (!pid) return false;
    if (kind === 'faith' && FB.countyReligionShare) {
      return FB.countyReligionShare(state, pid, targetId) > 0;
    }
    if (kind === 'culture' && FB.countyCultureShare) {
      return FB.countyCultureShare(state, pid, targetId) > 0;
    }
    const province = FB.world && FB.world.byId && FB.world.byId[pid];
    return !!(province && (kind === 'faith'
      ? province.religion === targetId : province.culture === targetId));
  }

  /* The protagonist's relatives and those wed to them, by id. The daily
     discovery pass asks every day while the family changes a few times a year,
     so inside the day loop the lists last until a family link moves. Other
     readers list them afresh. Callers read life and culture from the person. */
  let familyList = null;
  function familyIds(state) {
    const revision = FB.familyRevision(), me = state.player.charId;
    if (!FB.dayRead || !familyList || familyList.state !== state || familyList.revision !== revision || familyList.me !== me) {
      familyList = { state:state, revision:revision, me:me, kin:Object.keys(FB.kinOf(state).byId || {}),
        spouses:FB.spouseLinksTo(state, me).slice() };
    }
    return familyList;
  }
  /* Whether listing the household could still find a culture that neither the
     protagonist, their first spouse nor any living relative has. Only another
     spouse or an inherited housemate is left to have it. */
  function housemateHas(state, c, cultureId, reads) {
    if (!reads.housemates) {
      FB.spouseOf(state, c); // the household listing also clears a dead spouse's link
      reads.housemates = familyIds(state).spouses.concat(state.player.inheritedHouseholdIds || []);
    }
    return reads.housemates.some(function (id) {
      const person = state.chars[id];
      return !!person && !person.dead && person.culture === cultureId;
    });
  }

  FB.conversionTargetPresence = function (state, kind, targetId, strictInteraction, reads) {
    if (!state || !targetId) return null;
    const p = state.player;
    if (!p) return null;
    const c = p.charId && state.chars ? state.chars[p.charId] : null;
    if (!c) return null;
    // Optional read batch belongs to one synchronous discovery pass, never a turn.
    reads = reads || {};

    if (strictInteraction && kind === 'culture') {
      const locationId = p.travel ? p.travel.currentId : p.provinceId;
      if ((!p.travel || p.travel.phase === 'arrived') && countyContainsConversionIdentity(state,
          locationId, kind, targetId)) {
        return { kind:'local', label:FB.T('Local community') };
      }
      if (!reads.contacts) {
        reads.contacts = [c.fatherId, c.motherId, c.betrothedId].concat(c.childrenIds || [],
          Object.keys(p.friendContacts || {}), familyIds(state).kin);
        for (const id of Object.keys(p.socialAttention || {})) {
          const contact = state.chars[id];
          if (contact && FB.socialAttentionPresence(state, contact).status === 'active') reads.contacts.push(id);
        }
        if (p.travel && p.travel.phase === 'arrived' && p.travel.targetCharId) reads.contacts.push(p.travel.targetCharId);
      }
      for (const id of reads.contacts) {
        const contact = state.chars[id];
        if (contact && !contact.dead && contact.culture === targetId) {
          return { kind:'family_contact', label:FB.T('Personal contact'), name:contact.name };
        }
      }
    }

    if (kind === 'faith' ? c.religion === targetId : c.culture === targetId) {
      return { kind:'self', label:FB.T('Current') };
    }
    if (c.spouseId && state.chars[c.spouseId]) {
      const sp = state.chars[c.spouseId];
      if ((!strictInteraction || !sp.dead) &&
          (kind === 'faith' ? sp.religion === targetId : sp.culture === targetId)) {
        return { kind:'spouse', label:FB.T('Spouse'), name:sp.name };
      }
    }
    const capPid = state.realms && state.realms.player && state.realms.player.capital
      ? state.realms.player.capital : p.provinceId;
    if (countyContainsConversionIdentity(state, capPid, kind, targetId)) {
      return { kind:'capital', label:FB.T('Capital') };
    }
    const rProvs = reads.provinces || (reads.provinces = FB.realmProvinces
      ? FB.realmProvinces(state, 'player') : (p.provs || [p.provinceId]));
    for (let i = 0; i < rProvs.length; i++) {
      const pid = rProvs[i];
      if (countyContainsConversionIdentity(state, pid, kind, targetId)) {
        return { kind:'realm', label:FB.T('Realm') };
      }
    }
    if (FB.householdMembers && (!strictInteraction || kind !== 'culture' || housemateHas(state, c, targetId, reads))) {
      const household = reads.household || (reads.household = FB.householdMembers(state));
      for (let i = 0; i < household.length; i++) {
        const hm = household[i];
        if (hm && (kind === 'faith' ? hm.religion === targetId : hm.culture === targetId)) {
          return { kind:'household', label:FB.T('Household'), name:hm.name };
        }
      }
    }
    for (let i = 0; !strictInteraction && i < rProvs.length; i++) {
      const pid = rProvs[i];
      const prov = FB.world && FB.world.byId && FB.world.byId[pid];
      if (prov && prov.adj) {
        for (let j = 0; j < prov.adj.length; j++) {
          const npid = prov.adj[j];
          if (countyContainsConversionIdentity(
            state, npid, kind, targetId)) {
            return { kind:'neighbor', label:FB.T('Neighbor') };
          }
        }
      }
    }
    if (p.network) {
      for (const nid in p.network) {
        const nc = state.chars && state.chars[nid];
        if (nc && (!strictInteraction || !nc.dead) &&
            (kind === 'faith' ? nc.religion === targetId : nc.culture === targetId)) {
          return { kind:'network', label:FB.T('Contact'), name:nc.name };
        }
      }
    }
    if (p.captives && p.captives.length) {
      for (let i = 0; i < p.captives.length; i++) {
        const cap = state.chars && state.chars[p.captives[i]];
        if (cap && (!strictInteraction || !cap.dead) &&
            (kind === 'faith' ? cap.religion === targetId : cap.culture === targetId)) {
          return { kind:'network', label:FB.T('Captive'), name:cap.name };
        }
      }
    }
    if (state.realms) {
      const pRealm = state.realms.player;
      const lieges = reads.lieges || (reads.lieges = p.liege ? FB.liegeChain(state, p.liege) : []);
      for (const rid in state.realms) {
        if (!Object.prototype.hasOwnProperty.call(state.realms, rid) || rid === 'player') continue;
        const r = state.realms[rid];
        if (!r || !r.alive) continue;
        let isInteracted = false;
        let relKind = 'diplomacy';
        if (r.liege === 'player') { isInteracted = true; relKind = 'vassal'; }
        else if (pRealm && pRealm.liege === rid) { isInteracted = true; relKind = 'liege'; }
        else if (lieges.indexOf(rid) >= 0) { isInteracted = true; relKind = 'liege'; }
        else if (state.pacts && state.pacts[rid] > state.turn) { isInteracted = true; relKind = 'treaty'; }
        else if (FB.areAlliedSnapshot && FB.areAlliedSnapshot(state, 'player', rid)) { isInteracted = true; relKind = 'treaty'; }
        else if (p.war && p.war.enemy === rid) { isInteracted = true; relKind = 'war'; }
        else if (p.tradePartners && p.tradePartners.indexOf(rid) >= 0) { isInteracted = true; relKind = 'trade'; }
        else if (p.treaties && p.treaties[rid]) { isInteracted = true; relKind = 'treaty'; }
        else if (p.wars && p.wars.indexOf(rid) >= 0) { isInteracted = true; relKind = 'war'; }
        else if (!strictInteraction && p.standings && p.standings[rid] !== undefined) { isInteracted = true; relKind = 'standing'; }

        if (isInteracted) {
          const rFaith = FB.realmReligionId ? FB.realmReligionId(state, rid) : r.religion;
          const ruler = FB.realmRulerCharacterSnapshot
            ? FB.realmRulerCharacterSnapshot(state, rid) : null;
          const rulerCulture = ruler ? ruler.culture : r.ruler && r.ruler.culture;
          if (kind === 'faith' ? rFaith === targetId :
              rulerCulture === targetId || countyContainsConversionIdentity(state, r.capital, kind, targetId)) {
            return {
              kind:relKind,
              label:relKind === 'trade' ? FB.T('Trade')
                : relKind === 'vassal' ? FB.T('{Term:vassal}')
                : relKind === 'liege' ? FB.T('{Term:liege}')
                : relKind === 'war' ? FB.T('War')
                : FB.T('Diplomacy')
            };
          }
          if (r.rulerId && state.chars[r.rulerId]) {
            const ruler = state.chars[r.rulerId];
            if (kind === 'faith' ? ruler.religion === targetId : ruler.culture === targetId) {
              return {
                kind:relKind,
                label:relKind === 'trade' ? FB.T('Trade')
                  : relKind === 'vassal' ? FB.T('{Term:vassal}')
                  : relKind === 'liege' ? FB.T('{Term:liege}')
                  : relKind === 'war' ? FB.T('War')
                  : FB.T('Diplomacy')
              };
            }
          }
        }
      }
    }
    if (strictInteraction) return null;
    if (kind === 'faith') {
      const myGroup = FB.faithGroup ? FB.faithGroup(c.religion, state) : '';
      const targetGroup = FB.faithGroup ? FB.faithGroup(targetId, state) : '';
      if (myGroup && targetGroup && myGroup === targetGroup) {
        return { kind:'tradition', label:FB.T('Tradition') };
      }
      if (FB.faithInFold && FB.faithInFold(state, targetId, c.religion)) {
        return { kind:'tradition', label:FB.T('In-Fold') };
      }
      const rel = FB.religionOf ? FB.religionOf(targetId, state) : null;
      if (rel && (rel.founderId === p.charId || rel.createdTurn !== undefined)) {
        return { kind:'tradition', label:FB.T('Reformed') };
      }
    } else {
      const myGroup = FB.cultureGroup ? FB.cultureGroup(c.culture, state) : '';
      const targetGroup = FB.cultureGroup ? FB.cultureGroup(targetId, state) : '';
      if (myGroup && targetGroup && myGroup === targetGroup && myGroup !== 'other') {
        return { kind:'tradition', label:FB.T('Related') };
      }
      const culture = FB.cultureOf && FB.cultureOf(targetId, state);
      if (culture && culture.createdTurn !== undefined) {
        return { kind:'tradition', label:FB.T('Reformed') };
      }
    }
    if (p.visitedProvinces && p.visitedProvinces.length) {
      for (let i = 0; i < p.visitedProvinces.length; i++) {
        if (countyContainsConversionIdentity(
          state, p.visitedProvinces[i], kind, targetId)) {
          return { kind:'travel', label:FB.T('Travel') };
        }
      }
    }
    if (kind === 'culture' && p.encounteredCultures && p.encounteredCultures[targetId]) {
      return { kind:'campaign', label:FB.T('Known') };
    }
    if (kind === 'faith' && p.encounteredFaiths && p.encounteredFaiths[targetId]) {
      return { kind:'campaign', label:FB.T('Known') };
    }
    return null;
  };

  FB.conversionTargetEncountered = function (state, kind, targetId, strictInteraction) {
    if (kind === 'culture' && FB.permitsMatrilinealMarriage(state, targetId) &&
        !FB.maternalCustomSources(state).length) return false;
    return !!FB.conversionTargetPresence(state, kind, targetId, strictInteraction);
  };

  /* Knowledge snapshots the custom at contact time, rather than rereading old
     visited counties after their inhabitants have changed doctrine. */
  FB.maternalCustomSources = function (state) {
    const known = state.maternalCustomKnowledge || {};
    const ids = FB.cultureIds(state, true), out = Object.keys(known), reads = {};
    for (const id of ids) {
      if (!Object.prototype.hasOwnProperty.call(known, id) && FB.permitsMatrilinealMarriage(state, id) &&
          FB.conversionTargetPresence(state, 'culture', id, true, reads)) out.push(id);
    }
    return out;
  };

  FB.learnMaternalCustoms = function (state) {
    const reads = {};
    for (const id of FB.cultureIds(state, true)) {
      if (state.maternalCustomKnowledge && state.maternalCustomKnowledge[id]) continue;
      if (!FB.permitsMatrilinealMarriage(state, id)) continue;
      const source = FB.conversionTargetPresence(state, 'culture', id, true, reads);
      if (!source) continue;
      state.maternalCustomKnowledge = state.maternalCustomKnowledge || {};
      state.maternalCustomKnowledge[id] = {
        cultureId:id, turn:state.turn || 0, source:source.kind
      };
    }
  };

  FB.conversionStatus = function (state, kind, targetId, scope) {
    const out = {
      ok:false, reason:'', kind:kind, targetId:targetId || null,
      scope:scope || 'self', targetValid:false,
      pietyCost:0, prestigeCost:0, relation:null, relationMult:1,
      popularOpinion:0, oldFoldRealmIds:[], foldStanding:0,
      vassalIds:[], vassalStanding:0, excommunicates:false
    };
    const p = state && state.player;
    const c = p && state.chars && state.chars[p.charId];
    if (!p || !c || c.dead || p.dead) {
      out.reason = FB.T('Only a living character may convert.');
      return out;
    }
    if (kind !== 'faith' && kind !== 'culture') {
      out.reason = FB.T('That conversion is not possible.');
      return out;
    }
    if (conversionScopes(kind).indexOf(scope) < 0) {
      out.reason = FB.T('That conversion is not possible.');
      return out;
    }
    if (kind === 'faith' && scope === 'realm' && FB.systemEnabled(state, 'ruler_conversion', { realm:'player' }))
      return FB.rulerFaithConversionStatus(state, 'player', targetId);
    if (kind === 'faith') {
      if (!targetId || !FB.faithAvailable(targetId, state) ||
          scope === 'realm' && !FB.faithAvailable(targetId, state, 'ruler')) {
        out.reason = FB.T('That faith cannot be adopted.');
        return out;
      }
      // A setback can take a ruler's faith away from the court, not from the ruler.
      if (targetId === c.religion && (scope === 'self' || scope === 'household' ||
          !FB.courtChanges.mayResume(state, targetId))) {
        out.reason = FB.T('You already confess that faith.');
        return out;
      }
    } else {
      if (!targetId || !(FB.cultureAssignable
          ? FB.cultureAssignable(targetId, state)
          : (FB.cultureExists
            ? FB.cultureExists(targetId, state) : FBDATA.cultures[targetId]))) {
        out.reason = FB.T('That culture cannot be adopted.');
        return out;
      }
      if (targetId === c.culture && (scope === 'self' ||
          !FB.householdMembers(state).some(function (member) {
            return member && !member.dead && member.culture !== targetId;
          }))) {
        out.reason = FB.T('That is already your culture.');
        return out;
      }
    }
    out.targetValid = true;
    out.encountered = !FB.conversionTargetEncountered || FB.conversionTargetEncountered(state, kind, targetId);
    if (kind === 'culture' && FB.permitsMatrilinealMarriage(state, targetId) &&
        !FB.maternalCustomSources(state).length) {
      out.customUnknown = true;
      out.reason = FB.T('Encounter followers of maternal marriage before adopting this culture.');
      return out;
    }
    if (kind === 'culture' && c.cultureAdoptionUntil > state.turn) {
      out.reason = FB.T('Ready in {days} days.', { days:c.cultureAdoptionUntil - state.turn });
      return out;
    }
    if (scope === 'realm') {
      const realm = state.realms && state.realms.player;
      if (!FB.station.isLanded(p, state) || !realm || !realm.alive) {
        out.reason = FB.T('Only a landed ruler may proclaim a realm conversion.');
        return out;
      }
      const marker = p.realmFaithConversion;
      if (marker && typeof marker === 'object' && marker.charId === p.charId) {
        out.reason = FB.T('This ruler has already led the realm to a new faith.');
        return out;
      }
      if (p.war) {
        out.reason = FB.T('You must first make peace.');
        return out;
      }
    }
    const deedId = conversionDeedId(kind);
    const cooldowns = p.cooldowns || {};
    const scopesToCheck = ['self', 'household', 'realm'];
    for (let i = 0; i < scopesToCheck.length; i++) {
      const sc = scopesToCheck[i];
      const last = cooldowns[deedId + ':' + sc];
      if (last !== undefined) {
        const cdDays = conversionCooldownDays(kind, sc);
        if (state.turn - last < cdDays) {
          out.reason = FB.T('Ready in {days} days.', {
            days:cdDays - (state.turn - last)
          });
          return out;
        }
      }
    }
    const deedLast = cooldowns[deedId];
    if (deedLast !== undefined) {
      const cdDays = conversionCooldownDays(kind, scope);
      if (state.turn - deedLast < cdDays) {
        out.reason = FB.T('Ready in {days} days.', {
          days:cdDays - (state.turn - deedLast)
        });
        return out;
      }
    }
    const base = conversionBaseCosts(kind, scope);
    if (kind === 'faith') {
      out.relation = FB.faithRelation(state, c.religion, targetId);
      const multKey = CONVERSION_RELATION_MULT_KEYS[out.relation];
      out.relationMult = multKey ? Number(conversionBalance(multKey, 1)) : 1;
    } else {
      out.relation = FB.cultureRelation ? FB.cultureRelation(state, c.culture, targetId) : 'foreign';
      out.relationMult = out.relation === 'same_group'
        ? Number(conversionBalance('cultureAdoptionSameGroupMult', 0.8))
        : Number(conversionBalance('cultureAdoptionForeignMult', 1.25));
    }
    out.pietyCost = Math.ceil(base.piety * out.relationMult);
    out.prestigeCost = Math.ceil(base.prestige * out.relationMult);
    out.popularOpinion = conversionPopularOpinion(scope);
    if (scope !== 'self') {
      if (kind === 'faith') {
        if (scope === 'realm') {
          Object.assign(out, FB.playerConversionTerms(state, targetId));
          out.foldStanding = conversionBalance('faithConversionRealmRealmStanding', -25);
        } else {
          out.oldFoldRealmIds = conversionOldFoldRealmIds(state, c.religion);
          out.foldStanding = conversionBalance('faithConversionHouseholdRealmStanding', -10);
        }
      } else {
        out.oldFoldRealmIds = conversionOldCultureRealmIds(state, c.culture);
        out.foldStanding = conversionBalance('cultureAdoptionHouseholdRealmStanding', -15);
      }
    }
    if (FB.station.isLanded(p, state) && (kind === 'faith' ? scope === 'realm' : scope === 'household')) {
      out.vassalIds = conversionVassalIds(state);
      out.vassalStanding = conversionBalance(
        kind === 'faith' ? 'faithConversionVassalStanding' : 'cultureAdoptionVassalStanding',
        kind === 'faith' ? -35 : -25
      );
    }
    if (kind === 'faith') {
      out.excommunicates =
        !!conversionExcommunicationObedience(state, c.religion, targetId);
    }
    if ((Number(p.piety) || 0) < out.pietyCost) {
      out.reason = FB.T('Requires {needed} piety; currently {current}.', {
        needed:out.pietyCost, current:Math.floor(Number(p.piety) || 0)
      });
      return out;
    }
    if ((Number(p.prestige) || 0) < out.prestigeCost) {
      out.reason = FB.T('Requires {needed} prestige; currently {current}.', {
        needed:out.prestigeCost, current:Math.floor(Number(p.prestige) || 0)
      });
      return out;
    }
    out.ok = true;
    return out;
  };

  FB.applyConversion = function (state, kind, targetId, scope, reviewed) {
    const status = FB.conversionStatus(state, kind, targetId, scope);
    if (!status.ok) return false;
    if (status.rulerDecision) return FB.applyRulerFaithConversion(state, 'player', targetId, reviewed);
    FB.learnMaternalCustoms(state);
    const p = state.player;
    const c = state.chars[p.charId];
    const from = kind === 'faith' ? c.religion : c.culture;

    p.piety = Math.max(0, (Number(p.piety) || 0) - status.pietyCost);
    p.prestige = Math.max(0, (Number(p.prestige) || 0) - status.prestigeCost);

    const converts = [c];
    if (scope !== 'self' && FB.householdMembers) {
      const household = FB.householdMembers(state);
      for (let i = 0; i < household.length; i++) {
        if (converts.indexOf(household[i]) < 0) converts.push(household[i]);
      }
    }
    for (let i = 0; i < converts.length; i++) {
      if (kind === 'faith') converts[i].religion = targetId;
      else converts[i].culture = targetId;
    }
    if (kind === 'faith' && scope === 'realm' &&
        state.realms && state.realms.player) {
      state.realms.player.religion = targetId;
      const governing = state.authority && state.authority.governments &&
        state.authority.governments.player;
      if (governing && governing.eliteFaithId !== undefined)
        governing.eliteFaithId = targetId;
      FB.settlePlayerConversion(state, targetId, status);
    }

    if (status.popularOpinion) {
      FB.applyEffects(state, { popularOpinion:status.popularOpinion });
    }
    if (status.oldFoldRealmIds.length) {
      for (let i = 0; i < status.oldFoldRealmIds.length; i++) {
        FB.adjustStanding(state, FB.political.realmReference(status.oldFoldRealmIds[i]),
          status.foldStanding, kind === 'faith' ? 'deed:convert_faith' : 'deed:adopt_culture');
      }
    }
    for (let i = 0; i < status.vassalIds.length; i++) {
      FB.adjustStanding(state, FB.political.realmReference(status.vassalIds[i]),
        status.vassalStanding, kind === 'faith' ? 'deed:convert_faith' : 'deed:adopt_culture');
    }

    if (scope !== 'self' && FB.addModifier) {
      const modId = kind === 'faith' ? 'zealot_unrest' : 'cultural_unrest';
      // A realm conversion has already stirred the counties that resist it.
      const pids = (kind === 'faith' && scope === 'realm')
        ? []
        : (p.provs && p.provs.length ? p.provs : [p.provinceId]);
      for (let i = 0; i < pids.length; i++) {
        if (pids[i]) {
          const culture = FB.countyCulture
            ? FB.countyCulture(state, pids[i]) : null;
          if (kind === 'faith' || !culture || culture !== targetId) {
            FB.addModifier(state, modId, pids[i], { silent:true });
          }
        }
      }
    }

    if (status.excommunicates && FB.ensurePapacy) {
      const papacy = FB.ensurePapacy(state);
      const obedience = papacy && papacy.obediences &&
        papacy.obediences[papacy.romanObedience];
      const pope = obedience && obedience.claimantId &&
        state.chars[obedience.claimantId];
      if (obedience && pope && !pope.dead) {
        papacy.excommunications = papacy.excommunications || {};
        papacy.excommunications[obedience.id + ':' + c.id] = {
          targetId:c.id,
          targetRealmId:(FB.realmIdForRulerCharacter &&
            FB.realmIdForRulerCharacter(state, c)) || 'player',
          obedienceId:obedience.id,
          cause:'apostasy',
          justified:true,
          issuedTurn:state.turn,
          issuingClaimantId:obedience.claimantId,
          clearedTurn:null
        };
        FB.addTrait(c, 'excommunicated');
        if (FB.adjustPapalSupporterOpinions) {
          FB.adjustPapalSupporterOpinions(state, obedience.id, -25);
        }
        FB.news(state, FB.msg('news.papacy.excommunicated',
          '⛓ {target} is excommunicated by {pope}.', {
            target:FB.fullName(c),
            pope:FB.papalDisplayName(state, pope)
          }));
      }
    }

    p.cooldowns = p.cooldowns || {};
    p.cooldowns[conversionDeedId(kind)] = state.turn;
    p.cooldowns[conversionDeedId(kind) + ':' + scope] = state.turn;
    if (kind === 'faith' && scope === 'realm') {
      p.realmFaithConversion = {
        charId:p.charId, turn:state.turn, from:from, to:targetId
      };
    }
    FB.refreshLiveRules(state);

    const targetParam = kind === 'faith'
      ? { faith:{ $data:'religion', id:targetId } }
      : { culture:{ $data:'culture', id:targetId } };
    const params = { name:FB.fullName(c) };
    for (const key in targetParam) params[key] = targetParam[key];
    let text;
    if (kind === 'faith') {
      text = scope === 'realm'
        ? '✝ {name} proclaims the {faith} faith throughout the realm; the old faithful seethe.'
        : scope === 'household'
          ? '✝ {name} leads the whole household into the {faith} faith.'
          : '✝ {name} turns to the {faith} faith.';
    } else {
      text = scope === 'household'
        ? '🌍 {name} raises the household in the {culture} way of life.'
        : '🌍 {name} takes up the {culture} way of life.';
    }
    FB.news(state, FB.msg(
      kind === 'faith' ? 'news.action.convert_faith' : 'news.action.adopt_culture',
      text, params));
    if (FB.ui && FB.ui.refresh) FB.ui.refresh();
    return true;
  };

  /* County projects are a separate territorial-policy boundary. Land owns
     their explicit county context while events, AI decisions, and the UI all
     share this authoritative player-order contract. */
  FB.countyCommunityProjectOrderStatus = function (state, pid, kind,
    targetId, policyId) {
    const out = {
      ready:false, pid:pid, kind:kind, target:targetId, policy:policyId,
      active:FB.countyCommunityProject
        ? FB.countyCommunityProject(state, pid, kind) : null,
      reason:''
    };
    const p = state && state.player;
    const c = p && state.chars && state.chars[p.charId];
    const province = FB.world && FB.world.byId && FB.world.byId[pid];
    if (!p || !c || c.dead || p.dead) {
      out.reason = FB.T('Only a living ruler may direct county conversion.');
      return out;
    }
    if (!province || province.wasteland || !FB.station.holdsCounty(p, state) ||
        !FB.playerDirectlyHoldsCounty ||
        !FB.playerDirectlyHoldsCounty(state, pid)) {
      out.reason = FB.T('You must directly hold this county as a count or higher.');
      return out;
    }
    const targetValid = kind === 'faith'
      ? FB.faithExists(targetId, state) && FB.faithAvailable(targetId, state, 'project')
      : kind === 'culture' && !!(FB.cultureAssignable
        ? FB.cultureAssignable(targetId, state)
        : (FB.cultureExists
          ? FB.cultureExists(targetId, state) : FBDATA.cultures[targetId]));
    if (!targetValid || !FBDATA.countyCommunityPolicies ||
        !FBDATA.countyCommunityPolicies[policyId]) {
      out.reason = FB.T('That county project is not possible.');
      return out;
    }
    const share = kind === 'faith' && FB.countyReligionShare
      ? FB.countyReligionShare(state, pid, targetId)
      : kind === 'culture' && FB.countyCultureShare
        ? FB.countyCultureShare(state, pid, targetId) : 0;
    if (share >= 1) {
      out.reason = FB.T('Everyone in this county already follows that identity.');
      return out;
    }
    if (FB.conversionTargetEncountered &&
        !FB.conversionTargetEncountered(state, kind, targetId)) {
      out.reason = FB.T('Your dynasty has not encountered that identity.');
      return out;
    }
    if (out.active && out.active.target === targetId &&
        out.active.policy === policyId && out.active.sponsor === 'player') {
      out.reason = FB.T('That county project is already underway.');
      return out;
    }
    out.ready = true;
    return out;
  };

  FB.orderCountyCommunityProject = function (state, pid, kind,
    targetId, policyId) {
    const status = FB.countyCommunityProjectOrderStatus(
      state, pid, kind, targetId, policyId);
    if (!status.ready || !FB.startCountyCommunityProject) return false;
    return !!FB.startCountyCommunityProject(state, pid, {
      kind:kind, target:targetId, policy:policyId, sponsor:'player'
    });
  };

  FB.cancelCountyCommunityProject = function (state, pid, kind) {
    if (!state || !state.player || !FB.station.rulesRealm(state.player, state) ||
        !FB.playerDirectlyHoldsCounty ||
        !FB.playerDirectlyHoldsCounty(state, pid) ||
        !FB.stopCountyCommunityProject) return false;
    return FB.stopCountyCommunityProject(state, pid, kind);
  };

  FB.playerControlsSettlementCommunity = function (state, pid, settlement) {
    const p = state && state.player;
    if (!p || !FB.station.isLanded(p, state)) return false;
    return FB.settlementConstructionAuthority(state, pid, Number(settlement)).direct;
  };

  FB.settlementCommunityProjectOrderStatus = function (state, pid,
    settlement, kind, targetId, policyId) {
    const out = {
      ready:false, pid:pid, settlement:settlement, kind:kind,
      target:targetId, policy:policyId,
      active:FB.settlementCommunityProject
        ? FB.settlementCommunityProject(state, pid, settlement, kind) : null,
      reason:''
    };
    const p = state && state.player;
    const c = p && state.chars && state.chars[p.charId];
    const sites = state && FB.settlementsOf
      ? FB.settlementsOf(state, pid) : [];
    if (!p || !c || c.dead || p.dead) {
      out.reason = FB.T('Only a living ruler may direct settlement conversion.');
      return out;
    }
    if (!sites[settlement] || !FB.playerControlsSettlementCommunity ||
        !FB.playerControlsSettlementCommunity(state, pid, settlement)) {
      out.reason = FB.T('You must hold authority over this exact settlement.');
      return out;
    }
    const targetValid = kind === 'faith'
      ? FB.faithExists(targetId, state) && FB.faithAvailable(targetId, state, 'project')
      : kind === 'culture' && !!(FB.cultureAssignable
        ? FB.cultureAssignable(targetId, state)
        : (FB.cultureExists
          ? FB.cultureExists(targetId, state) : FBDATA.cultures[targetId]));
    if (!targetValid || !FBDATA.countyCommunityPolicies ||
        !FBDATA.countyCommunityPolicies[policyId]) {
      out.reason = FB.T('That settlement project is not possible.');
      return out;
    }
    const communities = FB.settlementCommunities
      ? FB.settlementCommunities(state, pid, settlement) : [];
    const field = kind === 'faith' ? 'religion' : 'culture';
    let total = 0, matching = 0;
    for (let i = 0; i < communities.length; i++) {
      total += communities[i].count;
      if (communities[i][field] === targetId) matching += communities[i].count;
    }
    if (total && matching === total) {
      out.reason = FB.T('Everyone in this settlement already follows that identity.');
      return out;
    }
    if (FB.conversionTargetEncountered &&
        !FB.conversionTargetEncountered(state, kind, targetId)) {
      out.reason = FB.T('Your dynasty has not encountered that identity.');
      return out;
    }
    if (out.active && out.active.target === targetId &&
        out.active.policy === policyId && out.active.sponsor === 'player') {
      out.reason = FB.T('That settlement project is already underway.');
      return out;
    }
    out.ready = true;
    return out;
  };

  FB.orderSettlementCommunityProject = function (state, pid, settlement,
    kind, targetId, policyId) {
    const status = FB.settlementCommunityProjectOrderStatus(
      state, pid, settlement, kind, targetId, policyId);
    if (!status.ready || !FB.startSettlementCommunityProject) return false;
    return !!FB.startSettlementCommunityProject(state, pid, settlement, {
      kind:kind, target:targetId, policy:policyId, sponsor:'player'
    });
  };

  FB.cancelSettlementCommunityProject = function (state, pid, settlement,
    kind) {
    if (!FB.playerControlsSettlementCommunity ||
        !FB.playerControlsSettlementCommunity(state, pid, settlement) ||
        !FB.stopSettlementCommunityProject) return false;
    return FB.stopSettlementCommunityProject(state, pid, settlement, kind);
  };

  /* Deed-row probe: the cheapest self-scope target decides whether the row
     is enabled, and its reason explains why not. A culture whose maternal
     custom is still unknown is refused before it has a price, so it speaks for
     the deed only when no other culture is left. */
  function conversionProbe(state, kind) {
    const c = me(state);
    const ids = kind === 'faith'
      ? FB.religionIds(state, true) : (FB.cultureIds
        ? FB.cultureIds(state, true) : Object.keys(FBDATA.cultures));
    let cheapest = null, unpriced = null;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (id === (kind === 'faith' ? c.religion : c.culture)) continue;
      const st = FB.conversionStatus(state, kind, id, 'self');
      if (!st.targetValid) continue;
      if (st.ok) return true;
      if (st.customUnknown) { unpriced = unpriced || st; continue; }
      if (!cheapest ||
          (st.pietyCost + st.prestigeCost) <
            (cheapest.pietyCost + cheapest.prestigeCost)) cheapest = st;
    }
    cheapest = cheapest || unpriced;
    if (cheapest && cheapest.reason) return cheapest.reason;
    return kind === 'faith'
      ? FB.T('There is no other faith to turn to.')
      : FB.T('There is no other culture to adopt.');
  }

  function conversionReadyTurn(state, kind) {
    const deedId = conversionDeedId(kind);
    const cooldowns = state.player.cooldowns || {};
    let readyTurn = null;
    function note(key, scope) {
      const last = cooldowns[key];
      if (last === undefined) return;
      const candidate = last + conversionCooldownDays(kind, scope);
      if (readyTurn === null || candidate > readyTurn) readyTurn = candidate;
    }
    note(deedId, 'self');
    for (const scope of ['self', 'household', 'realm']) {
      note(deedId + ':' + scope, scope);
    }
    return readyTurn;
  }

  /* ================= INSTANTS (one-shot deeds) ================= */

  let validatedFreedomTerms = null;

  FB.invalidateFreedomTerms = function () { validatedFreedomTerms = null; };

  FB.validateFreedomTerms = function (catalogue, timing) {
    catalogue = catalogue || FBDATA.freedomTerms;
    timing = timing || FBDATA.freedomBargaining;
    if (!Array.isArray(catalogue) || !catalogue.length || catalogue.length > 32) {
      throw new Error('Freedom terms must be a non-empty array.');
    }
    if (!timing || typeof timing !== 'object') {
      throw new Error('Freedom bargaining timings are required.');
    }
    for (const key of Object.keys(timing)) if (['petitionMinStanding','offerDays','petitionCooldownDays','finalServiceDays'].indexOf(key) < 0) throw new Error('freedomBargaining.' + key + ' is unsupported.');
    const timingKeys = ['petitionMinStanding','offerDays',
      'petitionCooldownDays','finalServiceDays'];
    for (let i = 0; i < timingKeys.length; i++) {
      const key = timingKeys[i];
      if (!Number.isInteger(timing[key])) {
        throw new Error('Freedom bargaining ' + key + ' must be an integer.');
      }
    }
    if (timing.petitionMinStanding < -100 ||
        timing.petitionMinStanding > 100 || timing.offerDays <= 0 ||
        timing.petitionCooldownDays < timing.offerDays || timing.petitionCooldownDays > 7200 ||
        timing.finalServiceDays < 0 || timing.finalServiceDays > 360) {
      throw new Error('Freedom bargaining timings are outside their bounds.');
    }

    const seen = {};
    const bands = [];
    let hasImmediate = false;
    let hasService = false;
    for (let i = 0; i < catalogue.length; i++) {
      const term = catalogue[i];
      if (!term || typeof term !== 'object' || Array.isArray(term) ||
          typeof term.id !== 'string' ||
          !/^[a-z][a-z0-9_]*$/.test(term.id) || seen[term.id]) {
        throw new Error('Freedom terms require unique lowercase ids.');
      }
      for (const key of Object.keys(term)) if (['id','minStanding','maxStanding','priceFactor','serviceDays'].indexOf(key) < 0) throw new Error('freedomTerms.' + term.id + '.' + key + ' is unsupported.');
      seen[term.id] = 1;
      const min = term.minStanding;
      const max = term.maxStanding === undefined ? 100 : term.maxStanding;
      if (!Number.isInteger(min) || !Number.isInteger(max) ||
          min < -100 || max > 100 || min > max) {
        throw new Error('Freedom term ' + term.id +
          ' has invalid Standing bounds.');
      }
      if (typeof term.priceFactor !== 'number' ||
          !isFinite(term.priceFactor) || term.priceFactor <= 0 || term.priceFactor > 10) {
        throw new Error('Freedom term ' + term.id +
          ' has an invalid price factor.');
      }
      if (!Number.isInteger(term.serviceDays) || term.serviceDays < 0 ||
          term.serviceDays > 360) {
        throw new Error('Freedom term ' + term.id +
          ' has invalid service days.');
      }
      if (term.serviceDays) hasService = true;
      else hasImmediate = true;
      if (term.serviceDays &&
          term.serviceDays !== timing.finalServiceDays) {
        throw new Error('Freedom service terms must use finalServiceDays.');
      }
      bands.push({
        id:term.id, minStanding:min, maxStanding:max,
        priceFactor:term.priceFactor, serviceDays:term.serviceDays
      });
    }
    bands.sort(function (a, b) {
      return a.minStanding - b.minStanding || a.maxStanding - b.maxStanding ||
        (a.id < b.id ? -1 : 1);
    });
    let expected = timing.petitionMinStanding;
    for (let i = 0; i < bands.length; i++) {
      const band = bands[i];
      if (band.maxStanding < timing.petitionMinStanding) continue;
      if (band.minStanding > expected) {
        throw new Error('Freedom terms leave an uncovered Standing band.');
      }
      if (band.minStanding < expected) {
        throw new Error('Freedom terms contain overlapping Standing bands.');
      }
      expected = band.maxStanding + 1;
    }
    if (expected <= 100) {
      throw new Error('Freedom terms must cover Standing through 100.');
    }
    if (!hasImmediate || !hasService) {
      throw new Error('Freedom terms require immediate and service-bearing terms.');
    }
    return bands;
  };

  function freedomTerms() {
    if (!validatedFreedomTerms) {
      const list = FB.validateFreedomTerms();
      const byId = {};
      for (let i = 0; i < list.length; i++) byId[list[i].id] = list[i];
      validatedFreedomTerms = { list:list, byId:byId };
    }
    return validatedFreedomTerms;
  }
  FB.freedomTermDefinition = function (id) {
    return freedomTerms().byId[id] || null;
  };

  function freedomOfferFamilyValid(record) {
    const fields = ['headCost','spouseCount','spouseUnitCost',
      'descendantCount','descendantUnitCost','familySize'];
    let present = 0;
    for (let i = 0; i < fields.length; i++) {
      if (record && record[fields[i]] !== undefined) present++;
    }
    if (!present) return true;
    if (!record || present !== fields.length) return false;
    for (let i = 0; i < fields.length; i++) {
      if (!Number.isInteger(record[fields[i]]) || record[fields[i]] < 0) {
        return false;
      }
    }
    const relativesPresent = record.relativeCount !== undefined ||
      record.relativeUnitCost !== undefined;
    if (relativesPresent && (!Number.isInteger(record.relativeCount) ||
        record.relativeCount < 0 || !Number.isInteger(record.relativeUnitCost) ||
        record.relativeUnitCost < 0)) return false;
    const expectedSize = 1 + record.spouseCount + record.descendantCount +
      (relativesPresent ? record.relativeCount : 0);
    return record.headCost > 0 && record.familySize === expectedSize &&
      record.baseCost === record.headCost +
        record.spouseCount * record.spouseUnitCost +
        record.descendantCount * record.descendantUnitCost +
        (relativesPresent ? record.relativeCount * record.relativeUnitCost : 0);
  }

  function freedomOfferMembersValid(record) {
    if (!record || record.memberIds === undefined) return true;
    if (!Array.isArray(record.memberIds) || !record.memberIds.length ||
        record.memberIds.length > 128 ||
        (record.familySize !== undefined &&
          record.memberIds.length !== record.familySize)) return false;
    const seen = {};
    for (let i = 0; i < record.memberIds.length; i++) {
      const id = record.memberIds[i];
      if (typeof id !== 'string' || !id || seen[id]) return false;
      seen[id] = 1;
    }
    return !record.protagonistId || !!seen[record.protagonistId];
  }

  function freedomOfferTermValid(record, term) {
    return !!(record && term && Number.isInteger(record.baseCost) &&
      record.baseCost > 0 && Number.isInteger(record.price) && record.price >= 0 &&
      Number.isInteger(record.requiredStanding) &&
      Number.isInteger(record.serviceDays) &&
      record.serviceDays === term.serviceDays &&
      freedomOfferFamilyValid(record) && freedomOfferMembersValid(record));
  }
  FB.freedomOfferSemanticsValid = function (record) {
    return freedomOfferTermValid(record,
      record && freedomTerms().byId[record.termId]);
  };
  function freedomPriceFactor(key, fallback) {
    const value = Number(FBDATA.balance[key]);
    return isFinite(value) && value >= 0 ? value : fallback;
  }

  function freedomDescendants(state, protagonist) {
    const out = [], seen = {};
    // Children who were born free need no release and add nothing to its price.
    const childrenFree = FB.risePaths.childrenFree(state, protagonist);
    const queue = [protagonist];
    if (protagonist) seen[protagonist.id] = 1;
    for (let i = 0; i < queue.length; i++) {
      const children = FB.childrenOf ? FB.childrenOf(state, queue[i]) : [];
      for (let j = 0; j < children.length; j++) {
        const child = children[j];
        if (!child || seen[child.id]) continue;
        seen[child.id] = 1;
        queue.push(child);
        if (!childrenFree || !FB.socialStation.isFree(child, state)) out.push(child);
      }
    }
    return out;
  }

  const FREEDOM_FAMILY_KINDS = ['spouse', 'parent', 'sibling', 'descendant'];

  function freedomFamilyOfKind(state, me, kind) {
    if (kind === 'spouse') {
      if (FB.spousesSnapshot) return FB.spousesSnapshot(state, me);
      const spouse = me.spouseId && state.chars[me.spouseId];
      return spouse ? [spouse] : [];
    }
    if (kind === 'parent') return FB.parentsOf ? FB.parentsOf(state, me) : [];
    if (kind === 'sibling') return FB.siblingsOf ? FB.siblingsOf(state, me) : [];
    return freedomDescendants(state, me);
  }

  function freedomFamilyKind(state, c) {
    if (!state || !state.player || !state.chars || !c) return null;
    const me = state.chars[state.player.charId];
    if (!me || c.id === me.id) return null;
    for (const kind of FREEDOM_FAMILY_KINDS) {
      if (freedomFamilyOfKind(state, me, kind).some(function (relative) {
        return relative.id === c.id;
      })) return kind;
    }
    return null;
  }
  FB.freedomFamilyKind = freedomFamilyKind;

  FB.freedomAdditionalRelatives = function (state) {
    const out = [];
    if (!state || !state.player || !state.chars) return out;
    const me = state.chars[state.player.charId];
    if (!me) return out;
    const candidates = (FB.parentsOf ? FB.parentsOf(state, me) : []).concat(
      FB.siblingsOf ? FB.siblingsOf(state, me) : []);
    const seen = {};
    const unitCost = Math.ceil(Number(FBDATA.balance.freedomCost) *
      freedomPriceFactor('freedomRelativeFactor', 0.50));
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!c || c.dead || seen[c.id] ||
          !FB.isUnfreeCharacter(state, c)) continue;
      seen[c.id] = 1;
      out.push({
        id:c.id, name:FB.fullName(c),
        kind:freedomFamilyKind(state, c), cost:unitCost
      });
    }
    return out;
  };

  FB.freedomCoveredCharacterIds = function (state, additionalIds) {
    const out = [], seen = {};
    if (!state || !state.player || !state.chars) return out;
    const me = state.chars[state.player.charId];
    function add(c) {
      if (!c || c.dead || seen[c.id]) return;
      seen[c.id] = 1;
      out.push(c.id);
    }
    add(me);
    const spouses = me && FB.spousesSnapshot
      ? FB.spousesSnapshot(state, me) : [];
    for (let i = 0; i < spouses.length; i++) add(spouses[i]);
    const descendants = freedomDescendants(state, me);
    for (let i = 0; i < descendants.length; i++) add(descendants[i]);
    const allowed = {};
    const optional = FB.freedomAdditionalRelatives(state);
    for (let i = 0; i < optional.length; i++) allowed[optional[i].id] = 1;
    additionalIds = Array.isArray(additionalIds) ? additionalIds : [];
    for (let i = 0; i < additionalIds.length; i++) {
      if (allowed[additionalIds[i]]) add(state.chars[additionalIds[i]]);
    }
    return out;
  };

  FB.freedomPurchaseQuote = function (state, additionalIds) {
    const headCost = Math.ceil(Number(FBDATA.balance.freedomCost));
    const validHeadCost = isFinite(headCost) && headCost > 0 ? headCost : 0;
    const quote = {
      headCost:validHeadCost,
      spouseCount:0,
      spouseUnitCost:validHeadCost
        ? Math.ceil(validHeadCost * freedomPriceFactor(
          'freedomSpouseFactor', 0.50)) : 0,
      descendantCount:0,
      descendantUnitCost:validHeadCost
        ? Math.ceil(validHeadCost * freedomPriceFactor(
          'freedomDescendantFactor', 0.25)) : 0,
      familySize:validHeadCost ? 1 : 0,
      price:validHeadCost
    };
    if (!validHeadCost || !state || !state.player || !state.chars ||
        !FB.childrenOf) return quote;
    const protagonist = state.chars[state.player.charId];
    if (!protagonist || protagonist.dead) return quote;
    const spouses = FB.spousesSnapshot
      ? FB.spousesSnapshot(state, protagonist)
      : (protagonist.spouseId && state.chars[protagonist.spouseId] &&
          !state.chars[protagonist.spouseId].dead
        ? [state.chars[protagonist.spouseId]] : []);
    quote.spouseCount = spouses.length;
    const descendants = freedomDescendants(state, protagonist);
    for (let i = 0; i < descendants.length; i++) {
      if (!descendants[i].dead) quote.descendantCount++;
    }
    quote.familySize = 1 + quote.spouseCount + quote.descendantCount;
    quote.price = quote.headCost + quote.spouseCount * quote.spouseUnitCost +
      quote.descendantCount * quote.descendantUnitCost;
    const selected = FB.freedomCoveredCharacterIds(state, additionalIds);
    const coreSize = quote.familySize;
    if (selected.length > coreSize) {
      quote.relativeCount = selected.length - coreSize;
      quote.relativeUnitCost = Math.ceil(validHeadCost * freedomPriceFactor(
        'freedomRelativeFactor', 0.50));
      quote.familySize += quote.relativeCount;
      quote.price += quote.relativeCount * quote.relativeUnitCost;
    }
    return quote;
  };

  FB.freedomPurchasePrice = function (state) {
    return FB.freedomPurchaseQuote(state).price;
  };

  FB.freedomServiceActive = function (state) {
    const offer = state.player.freedomOffer;
    return !!offer && offer.status === 'service';
  };

  /* A freedom contract replaces an open offer of other terms. */
  FB.supersedeFreedomOffer = function (state) {
    const offer = state.player.freedomOffer;
    if (!offer || offer.status !== 'offered') return;
    offer.status = 'superseded';
    offer.supersededTurn = state.turn || 0;
  };

  FB.freedomPurchaseStatus = function (state, additionalIds) {
    const quote = FB.freedomPurchaseQuote(state, additionalIds);
    const out = {
      ready:false, reason:'', quote:quote,
      gold:state && state.player ? Math.floor(state.player.gold) : 0,
      affordable:false, lord:null, lordStanding:0
    };
    if (!state || !state.player || !FB.station.isSerf(state.player, state)) {
      out.reason = FB.T('Only a {term:serf} household needs to purchase freedom.');
      return out;
    }
    out.affordable = out.gold >= quote.price;
    const protagonist = state.chars && state.chars[state.player.charId];
    if (!protagonist || protagonist.dead ||
        FB.ageOf(protagonist, state.date.year) < 16) {
      out.reason = FB.T('You can do this when you come of age at 16.');
      return out;
    }
    if (state.player.travel) {
      out.reason = FB.T('Return home before purchasing freedom.');
      return out;
    }
    const tenure = FB.activeSerfTenure && FB.activeSerfTenure(state);
    const home = freedomHome(state);
    if (!tenure || tenure.provinceId !== home.provinceId ||
        tenure.settlement !== home.settlementIndex) {
      out.reason = FB.T('No active customary tenure binds this household.');
      return out;
    }
    if (FB.freedomServiceActive(state)) {
      out.reason = FB.T('Final service is already underway.');
      return out;
    }
    const refusal = FB.freedomStartRefusal(state);
    if (refusal) {
      out.reason = refusal;
      return out;
    }
    const lord = freedomCurrentLord(state);
    out.lord = lord;
    out.lordStanding = lord
      ? FB.standingOf(state, { kind:'character', id:lord.id }) : 0;
    if (!lord) {
      out.reason = FB.T('No current lord can authorize the purchase.');
      return out;
    }
    if (out.lordStanding < -20) {
      out.reason = FB.T('The lord despises you and refuses.');
      return out;
    }
    if (!quote.price) {
      out.reason = FB.T('The purchase price is unavailable.');
      return out;
    }
    if (!out.affordable) {
      out.reason = FB.T('Requires {money:price}; you have {money:gold}.', {
        price:quote.price, gold:out.gold
      });
      return out;
    }
    out.ready = true;
    out.reason = FB.T('Available now.');
    return out;
  };

  FB.freedomPurchaseBreakdown = function (state, quote) {
    quote = quote || FB.freedomPurchaseQuote(state);
    const base = FB.T(
      'Family shares: head {money:head}; spouse shares {spouses} × {money:spouse}; descendant shares {descendants} × {money:descendant}.', {
        head:quote.headCost,
        spouses:quote.spouseCount,
        spouse:quote.spouseUnitCost,
        descendants:quote.descendantCount,
        descendant:quote.descendantUnitCost
      });
    if (quote.relativeCount) {
      return base + ' ' + FB.T(
        'Selected parent or sibling shares {relatives} x {money:relative}.', {
          relatives:quote.relativeCount, relative:quote.relativeUnitCost
        });
    }
    return base;
  };

  function freedomHome(state) {
    const p = state.player;
    return {
      provinceId:p.provinceId || p.home || null,
      settlementIndex:(p.homeSettlement !== undefined
        ? p.homeSettlement : (p.settlement !== undefined ? p.settlement : 0)) | 0
    };
  }

  function freedomInvitation(state) {
    const invitation = state.player.freedomInvitation;
    if (!invitation || typeof invitation !== 'object' ||
        ['lords_notice','legacy_invitation'].indexOf(invitation.source) < 0 ||
        invitation.protagonistId !== state.player.charId) return null;
    return invitation;
  }

  FB.inviteFreedomOffer = function (state, source) {
    if (!state || !state.player || !FB.station.isSerf(state.player, state)) return false;
    source = source === 'legacy_invitation' ? source : 'lords_notice';
    state.player.freedomInvitation = {
      version:1, source:source,
      protagonistId:state.player.charId,
      createdTurn:state.turn || 0
    };
    return state.player.freedomInvitation;
  };

  FB.ensureFreedomOffer = function (state) {
    if (!state || !state.player) return null;
    const p = state.player;
    p.flags = p.flags || {};
    if (p.freedomInvitation &&
        (typeof p.freedomInvitation !== 'object' ||
          p.freedomInvitation.version !== 1 ||
          ['lords_notice','legacy_invitation'].indexOf(
            p.freedomInvitation.source) < 0 ||
          typeof p.freedomInvitation.protagonistId !== 'string' ||
          !p.freedomInvitation.protagonistId ||
          p.freedomInvitation.protagonistId !== p.charId ||
          !Number.isInteger(p.freedomInvitation.createdTurn) ||
          p.freedomInvitation.createdTurn < 0)) {
      delete p.freedomInvitation;
    }
    if (p.flags.freedom_promised) {
      if (!p.freedomInvitation) {
        FB.inviteFreedomOffer(state, 'legacy_invitation');
      }
      delete p.flags.freedom_promised;
    }
    const record = p.freedomOffer;
    if (record === undefined || record === null) return null;
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      p.freedomOffer = { version:1, status:'invalid' };
      return p.freedomOffer;
    }
    const statuses = ['offered','service','expired','invalid','resolved','superseded'];
    const sources = ['petition','lords_notice','legacy_invitation'];
    let invalid = record.version !== 1 || statuses.indexOf(record.status) < 0 ||
      sources.indexOf(record.source) < 0;
    const activeTenure = p.tenure && p.tenure.status === 'active'
      ? p.tenure : null;
    const activeTenureRevision = activeTenure &&
      Number.isInteger(activeTenure.revision) ? activeTenure.revision : 0;
    if (record.tenureRevision === undefined && activeTenureRevision === 0) {
      record.tenureRevision = 0;
    }
    const integerFields = ['tenureFormedTurn','tenureRevision','settlementIndex',
      'requiredStanding','baseCost','price','serviceDays',
      'createdTurn','expiryTurn','cooldownUntil'];
    for (let i = 0; i < integerFields.length; i++) {
      if (!Number.isInteger(record[integerFields[i]])) invalid = true;
    }
    if (typeof record.termId !== 'string' ||
        typeof record.protagonistId !== 'string' || !record.protagonistId ||
        typeof record.lordId !== 'string' || !record.lordId ||
        typeof record.provinceId !== 'string' || !record.provinceId ||
        record.baseCost <= 0 || record.price < 0 || record.serviceDays < 0 ||
        record.tenureFormedTurn < 0 || record.settlementIndex < 0 ||
        !isFinite(record.standingAtCreation) ||
        record.standingAtCreation < -100 || record.standingAtCreation > 100 ||
        record.requiredStanding < -100 || record.requiredStanding > 100 ||
        record.createdTurn < 0 || record.expiryTurn < 0 ||
        record.cooldownUntil < 0 ||
        record.expiryTurn < record.createdTurn ||
        record.cooldownUntil < record.expiryTurn) invalid = true;
    const term = freedomTerms().byId[record.termId];
    if (!freedomOfferTermValid(record, term)) {
      invalid = true;
    }
    if (record.advocacy !== undefined) {
      const advocacy = record.advocacy;
      const advocacyKeys = advocacy && typeof advocacy === 'object'
        ? Object.keys(advocacy).sort().join(',') : '';
      const unassistedStanding = record.source === 'petition'
        ? record.actualLordStandingAtCreation
        : Math.max(40, record.actualLordStandingAtCreation);
      const expectedEffectiveStanding = FB.clamp(
        unassistedStanding + FBDATA.balance.serfAdvocacyBonus, -100, 100);
      const expectedTerm = freedomTermAtStanding(expectedEffectiveStanding);
      if (!advocacy || typeof advocacy !== 'object' ||
          Array.isArray(advocacy) ||
          advocacyKeys !== 'bonus,characterId,role,standingAtCreation,standingRequired' ||
          typeof advocacy.characterId !== 'string' || !advocacy.characterId ||
          ['steward','priest'].indexOf(advocacy.role) < 0 ||
          advocacy.standingRequired !== FBDATA.balance.serfAdvocacyStanding ||
          !isFinite(advocacy.standingAtCreation) ||
          advocacy.standingAtCreation < advocacy.standingRequired ||
          advocacy.standingAtCreation > 100 ||
          advocacy.bonus !== FBDATA.balance.serfAdvocacyBonus ||
          !isFinite(record.actualLordStandingAtCreation) ||
          record.actualLordStandingAtCreation < -100 ||
          record.actualLordStandingAtCreation > 100 ||
          !isFinite(record.effectiveStandingAtCreation) ||
          record.effectiveStandingAtCreation < -100 ||
          record.effectiveStandingAtCreation > 100 ||
          record.actualLordStandingAtCreation !== record.standingAtCreation ||
          record.effectiveStandingAtCreation !== expectedEffectiveStanding ||
          !expectedTerm || expectedTerm.id !== record.termId ||
          record.requiredStanding !== expectedTerm.minStanding) invalid = true;
    } else if (record.actualLordStandingAtCreation !== undefined ||
        record.effectiveStandingAtCreation !== undefined) {
      invalid = true;
    }
    if (record.status === 'service') {
      if (!Number.isInteger(record.acceptedTurn) ||
          record.acceptedTurn < record.createdTurn ||
          !Number.isInteger(record.paidPrice) || record.paidPrice !== record.price ||
          !Number.isInteger(record.serviceEndTurn) ||
          record.serviceEndTurn !== record.acceptedTurn + record.serviceDays ||
          record.serviceDays <= 0) invalid = true;
    }
    if (invalid) record.status = 'invalid';
    return record;
  };

  function freedomCurrentLord(state) {
    return FB.serfFreedomLord(state);
  }
  FB.freedomCurrentLord = freedomCurrentLord;

  /* A lord's own invitation stays open after the household's path changes. */
  function freedomPetitionRefusal(state, invitation) {
    return invitation ? FB.riseFreedom.contractReason(state) : FB.freedomStartRefusal(state, true);
  }

  function freedomTermAtStanding(standing) {
    const terms = freedomTerms().list;
    let selected = null;
    for (let i = 0; i < terms.length; i++) {
      if (standing >= terms[i].minStanding &&
          standing <= terms[i].maxStanding) selected = terms[i];
    }
    return selected;
  }

  function freedomAdvocateValid(state, advocacy) {
    if (!advocacy || typeof advocacy !== 'object' ||
        ['steward','priest'].indexOf(advocacy.role) < 0 ||
        state.roles[advocacy.role] !== advocacy.characterId) return false;
    const c = state.chars[advocacy.characterId];
    const tenure = FB.activeSerfTenure && FB.activeSerfTenure(state);
    if (!c || c.dead || !tenure || !FB.characterResidence ||
        FB.characterResidence(state, c) !== tenure.provinceId ||
        state.roles.rival === c.id ||
        (state.player.rivalContacts && state.player.rivalContacts[c.id])) {
      return false;
    }
    return FB.standingOf(state, { kind:'character', id:c.id }) >=
      advocacy.standingRequired;
  }

  FB.freedomAdvocates = function (state) {
    const out = [];
    if (!state || !state.player || !FB.station.isSerf(state.player, state) ||
        !FB.activeSerfTenure || !FB.activeSerfTenure(state)) return out;
    const p = state.player;
    const tenure = FB.activeSerfTenure(state);
    const protagonist = state.chars && state.chars[p.charId];
    const lord = freedomCurrentLord(state);
    const lordStanding = lord
      ? FB.standingOf(state, { kind:'character', id:lord.id }) : -100;
    const existing = p.freedomOffer;
    if (!protagonist || protagonist.dead ||
        FB.ageOf(protagonist, state.date.year) < 16 || p.travel ||
        (p.flags && p.flags.in_prison) ||
        (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, p.charId)) ||
        !lord ||
        (lordStanding < FBDATA.freedomBargaining.petitionMinStanding &&
          !freedomInvitation(state)) ||
        (existing && ['offered','service'].indexOf(existing.status) >= 0) ||
        (existing && (state.turn || 0) < existing.cooldownUntil)) return out;
    const required = FBDATA.balance.serfAdvocacyStanding;
    for (const role of ['steward','priest']) {
      const id = state.roles && state.roles[role];
      const c = id && state.chars && state.chars[id];
      if (!c || c.dead || state.roles.rival === c.id ||
          (p.rivalContacts && p.rivalContacts[c.id]) ||
          !FB.characterResidence ||
          FB.characterResidence(state, c) !== tenure.provinceId) continue;
      const standing = FB.standingOf(state, { kind:'character', id:c.id });
      if (standing < required) continue;
      out.push({ id:c.id, role:role, name:FB.fullName(c), standing:standing });
    }
    return out;
  };

  FB.freedomAdvocacyPreview = function (state, advocateId) {
    const lord = freedomCurrentLord(state);
    if (!lord) return null;
    const actual = FB.standingOf(state, { kind:'character', id:lord.id });
    const invitation = freedomInvitation(state);
    const floor = invitation ? 40 : actual;
    let advocate = null;
    const advocates = FB.freedomAdvocates(state);
    for (let i = 0; i < advocates.length; i++) {
      if (advocates[i].id === advocateId) advocate = advocates[i];
    }
    const without = FB.clamp(Math.max(actual, floor), -100, 100);
    const bonus = FBDATA.balance.serfAdvocacyBonus;
    const effective = FB.clamp(without + (advocate ? bonus : 0), -100, 100);
    const baseTerm = freedomTermAtStanding(without);
    const term = freedomTermAtStanding(effective);
    return {
      actualLordStanding:actual, invitationFloor:invitation ? 40 : null,
      advocate:advocate, bonus:advocate ? bonus : 0,
      effectiveStanding:effective,
      unassistedTermId:baseTerm && baseTerm.id,
      unassistedMinStanding:baseTerm && baseTerm.minStanding,
      unassistedMaxStanding:baseTerm && baseTerm.maxStanding,
      termId:term && term.id,
      termMinStanding:term && term.minStanding,
      termMaxStanding:term && term.maxStanding,
      changesTerm:!!(advocate && baseTerm && term && baseTerm.id !== term.id)
    };
  };

  FB.freedomOfferAcceptanceStatus = function (state, record) {
    record = record || (state && state.player && state.player.freedomOffer);
    const out = { ready:false, reason:'', offer:record || null, term:null };
    if (!state || !state.player || !record || typeof record !== 'object') {
      out.reason = FB.T('No offer of freedom is recorded.'); return out;
    }
    if (record.status !== 'offered') {
      out.reason = record.status === 'service'
        ? FB.T('Final service is already underway.')
        : (record.status === 'expired'
          ? FB.T('These terms have expired.')
          : FB.T('These terms are no longer valid.'));
      return out;
    }
    if ((state.turn || 0) > record.expiryTurn) {
      out.reason = FB.T('These terms have expired.'); return out;
    }
    const p = state.player;
    if (p.travel) {
      out.reason = FB.T('Return home before accepting these terms.'); return out;
    }
    if ((p.flags && p.flags.in_prison) ||
        (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, p.charId))) {
      out.reason = FB.T('You are imprisoned.'); return out;
    }
    const protagonist = state.chars && state.chars[p.charId];
    if (!protagonist || protagonist.dead || record.protagonistId !== p.charId) {
      out.reason = FB.T('The offer was made to the previous head of the household.'); return out;
    }
    if (!FB.station.isSerf(p, state)) {
      out.reason = FB.T('The household is no longer held in serfdom.'); return out;
    }
    const tenure = FB.activeSerfTenure && FB.activeSerfTenure(state);
    const home = freedomHome(state);
    if (!tenure || tenure.formedTurn !== record.tenureFormedTurn) {
      out.reason = FB.T('The tenure named in the offer is no longer active.'); return out;
    }
    if ((tenure.revision || 0) !== record.tenureRevision) {
      out.reason = FB.T('The customary terms named in the offer have changed.'); return out;
    }
    if (home.provinceId !== record.provinceId ||
        home.settlementIndex !== record.settlementIndex ||
        tenure.provinceId !== record.provinceId ||
        tenure.settlement !== record.settlementIndex) {
      out.reason = FB.T('The household no longer occupies the home named in the offer.'); return out;
    }
    const lord = freedomCurrentLord(state);
    if (!lord || lord.id !== record.lordId) {
      out.reason = FB.T('The lord who made these terms no longer holds authority here.'); return out;
    }
    const standing = FB.standingOf(state, { kind:'character', id:lord.id });
    if (standing < record.requiredStanding) {
      if (!record.advocacy || !freedomAdvocateValid(state, record.advocacy)) {
        out.reason = record.advocacy
          ? FB.T('Support for these terms has been lost.')
          : FB.T('Standing with {lord} has fallen below +{standing}.', {
            lord:FB.fullName(lord), standing:record.requiredStanding
          });
        return out;
      }
    }
    const term = freedomTerms().byId[record.termId];
    if (!freedomOfferTermValid(record, term)) {
      out.reason = FB.T('The recorded terms are damaged and cannot be accepted.'); return out;
    }
    if (p.gold < record.price) {
      out.reason = FB.T('The offer requires {money:price}; you have {money:gold}.', {
        price:record.price, gold:Math.floor(p.gold)
      });
      return out;
    }
    out.ready = true;
    out.term = term;
    return out;
  };

  FB.freedomPetitionStatus = function (state) {
    const out = { ready:false, reason:'', offer:null, invitation:null,
      standing:0, threshold:FBDATA.freedomBargaining.petitionMinStanding,
      lord:null };
    if (!state || !state.player) {
      out.reason = FB.T('No household can make this petition.'); return out;
    }
    const p = state.player;
    out.offer = p.freedomOffer || null;
    out.invitation = freedomInvitation(state);
    if (!FB.station.isSerf(p, state)) {
      out.reason = FB.T('Only a {term:serf} household needs terms of freedom.'); return out;
    }
    const protagonist = state.chars[p.charId];
    if (!protagonist || protagonist.dead ||
        FB.ageOf(protagonist, state.date.year) < 16) {
      out.reason = adultDeedReason(); return out;
    }
    const lord = freedomCurrentLord(state);
    out.lord = lord;
    if (lord) {
      out.standing = FB.standingOf(state, { kind:'character', id:lord.id });
    }
    /* Existing records remain inspectable even when present circumstances
       would block creating or accepting a new offer. */
    if (out.offer && ['offered','service','expired','invalid'].indexOf(
        out.offer.status) >= 0) {
      out.ready = true;
      return out;
    }
    if (p.travel) {
      out.reason = FB.T('Return home before petitioning the lord.'); return out;
    }
    if ((p.flags && p.flags.in_prison) ||
        (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, p.charId))) {
      out.reason = FB.T('You are imprisoned.'); return out;
    }
    const tenure = FB.activeSerfTenure && FB.activeSerfTenure(state);
    const home = freedomHome(state);
    if (!tenure || tenure.provinceId !== home.provinceId ||
        tenure.settlement !== home.settlementIndex) {
      out.reason = FB.T('No active customary tenure binds this household.'); return out;
    }
    const refusal = freedomPetitionRefusal(state, out.invitation);
    if (refusal) { out.reason = refusal; return out; }
    if (!lord) {
      out.reason = FB.T('No current lord can receive the petition.'); return out;
    }
    if (out.offer && (state.turn || 0) < out.offer.cooldownUntil) {
      out.reason = FB.T('You may petition again in {days} days.', {
        days:out.offer.cooldownUntil - (state.turn || 0)
      });
      return out;
    }
    if (out.standing < out.threshold && !out.invitation) {
      out.needsStanding = true;
      out.reason = FB.T('Requires +{standing} Standing with the current lord.', {
        standing:out.threshold
      });
      return out;
    }
    out.ready = true;
    return out;
  };

  FB.createFreedomOffer = function (state, requestedSource, advocateId,
      additionalIds) {
    if (!state || !state.player) return false;
    const p = state.player;
    const existing = p.freedomOffer;
    if (existing && existing.status === 'offered' &&
        (state.turn || 0) <= existing.expiryTurn) return existing;
    if (existing && existing.status === 'service') return existing;

    /* A petition never materializes a missing role: creation must not consume
       RNG merely because the player opened a negotiation surface. */
    const resolvedLord = freedomCurrentLord(state);
    if (!resolvedLord) return false;
    const status = FB.freedomPetitionStatus(state);
    if (!resolvedLord || !status.ready ||
        (existing && (state.turn || 0) < existing.cooldownUntil)) return false;
    const invitation = freedomInvitation(state);
    if (freedomPetitionRefusal(state, invitation)) return false;
    const source = invitation ? invitation.source : 'petition';
    const actualStanding = FB.standingOf(state, {
      kind:'character', id:resolvedLord.id
    });
    let advocate = null;
    const advocates = FB.freedomAdvocates(state);
    for (let i = 0; i < advocates.length; i++) {
      if (advocates[i].id === advocateId) advocate = advocates[i];
    }
    if (advocateId && !advocate) return false;
    const invitationFloor = invitation || source === 'lords_notice' ? 40 : -100;
    const effectiveStanding = FB.clamp(
      Math.max(actualStanding, invitationFloor) +
        (advocate ? FBDATA.balance.serfAdvocacyBonus : 0),
      -100, 100);
    const selected = freedomTermAtStanding(effectiveStanding);
    if (!selected) return false;
    const familyQuote = FB.freedomPurchaseQuote(state, additionalIds);
    const memberIds = FB.freedomCoveredCharacterIds(state, additionalIds);
    const baseCost = familyQuote.price;
    if (!baseCost) return false;
    const home = freedomHome(state);
    const tenure = FB.activeSerfTenure(state);
    const createdTurn = state.turn || 0;
    const timing = FBDATA.freedomBargaining;
    const record = {
      version:1, status:'offered', source:source,
      termId:selected.id, protagonistId:p.charId, lordId:resolvedLord.id,
      tenureFormedTurn:tenure.formedTurn,
      tenureRevision:tenure.revision || 0,
      provinceId:home.provinceId, settlementIndex:home.settlementIndex,
      standingAtCreation:actualStanding,
      requiredStanding:selected.minStanding,
      baseCost:baseCost,
      headCost:familyQuote.headCost,
      spouseCount:familyQuote.spouseCount,
      spouseUnitCost:familyQuote.spouseUnitCost,
      descendantCount:familyQuote.descendantCount,
      descendantUnitCost:familyQuote.descendantUnitCost,
      familySize:familyQuote.familySize,
      memberIds:memberIds,
      price:Math.ceil(baseCost * selected.priceFactor),
      serviceDays:selected.serviceDays,
      createdTurn:createdTurn,
      expiryTurn:createdTurn + timing.offerDays,
      cooldownUntil:createdTurn + timing.petitionCooldownDays
    };
    if (familyQuote.relativeCount) {
      record.relativeCount = familyQuote.relativeCount;
      record.relativeUnitCost = familyQuote.relativeUnitCost;
    }
    if (advocate) {
      record.advocacy = {
        characterId:advocate.id, role:advocate.role,
        standingRequired:FBDATA.balance.serfAdvocacyStanding,
        standingAtCreation:advocate.standing,
        bonus:FBDATA.balance.serfAdvocacyBonus
      };
      record.actualLordStandingAtCreation = actualStanding;
      record.effectiveStandingAtCreation = effectiveStanding;
    }
    p.freedomOffer = record;
    if (invitation) delete p.freedomInvitation;
    if (FB.save && FB.save.autosave) FB.save.autosave();
    return record;
  };

  function freedomDateLabel(state, turn) {
    const date = FB.dateAtTurn(state, turn);
    return FB.T('{season} {year}, day {day}', {
      season:FB.seasonName(date.season), year:date.year, day:date.day
    });
  }

  FB.freedomOfferView = function (state) {
    const record = state && state.player && state.player.freedomOffer;
    if (!record || typeof record !== 'object') return null;
    const status = FB.freedomOfferAcceptanceStatus(state, record);
    const lord = state.chars && state.chars[record.lordId];
    const province = FB.world && FB.world.byId && FB.world.byId[record.provinceId];
    const settlements = record.provinceId && FB.settlementsOf
      ? FB.settlementsOf(state, record.provinceId) : [];
    const settlement = settlements[record.settlementIndex];
    const effectiveStatus = record.status === 'offered' &&
      (state.turn || 0) > record.expiryTurn ? 'expired' : record.status;
    const expiryKnown = Number.isInteger(record.expiryTurn);
    const cooldownKnown = Number.isInteger(record.cooldownUntil);
    const serviceEndKnown = Number.isInteger(record.serviceEndTurn);
    const advocate = record.advocacy && state.chars &&
      state.chars[record.advocacy.characterId];
    const unassistedStanding = record.advocacy
      ? FB.clamp(record.source === 'petition'
        ? record.actualLordStandingAtCreation
        : Math.max(40, record.actualLordStandingAtCreation), -100, 100)
      : null;
    const unassistedTerm = unassistedStanding === null
      ? null : freedomTermAtStanding(unassistedStanding);
    let familyPricing = null;
    if (freedomOfferFamilyValid(record) && record.familySize !== undefined) {
      familyPricing = {
        headCost:record.headCost,
        spouseCount:record.spouseCount,
        spouseUnitCost:record.spouseUnitCost,
        descendantCount:record.descendantCount,
        descendantUnitCost:record.descendantUnitCost,
        familySize:record.familySize,
        price:record.baseCost
      };
      if (record.relativeCount) {
        familyPricing.relativeCount = record.relativeCount;
        familyPricing.relativeUnitCost = record.relativeUnitCost;
      }
    }
    return {
      status:effectiveStatus,
      source:record.source,
      termId:record.termId,
      lordId:record.lordId,
      lordName:lord ? FB.fullName(lord) : FB.T('the former local lord'),
      homeName:settlement ? settlement.name
        : (province ? FB.L(province.name) : FB.T('the former home')),
      price:Number.isInteger(record.price) ? record.price : 0,
      baseCost:Number.isInteger(record.baseCost) ? record.baseCost : 0,
      familyPricing:familyPricing,
      serviceDays:Number.isInteger(record.serviceDays) ? record.serviceDays : 0,
      requiredStanding:Number.isInteger(record.requiredStanding)
        ? record.requiredStanding : 0,
      standingAtCreation:isFinite(record.standingAtCreation)
        ? record.standingAtCreation : 0,
      advocacy:record.advocacy ? {
        characterId:record.advocacy.characterId,
        name:advocate ? FB.fullName(advocate) : FB.T('the former supporter'),
        role:record.advocacy.role,
        standingAtCreation:record.advocacy.standingAtCreation,
        bonus:record.advocacy.bonus,
        actualLordStanding:record.actualLordStandingAtCreation,
        effectiveStanding:record.effectiveStandingAtCreation,
        changedTerm:!!(unassistedTerm &&
          unassistedTerm.id !== record.termId)
      } : null,
      createdTurn:record.createdTurn,
      tenureRevision:record.tenureRevision,
      expiryTurn:record.expiryTurn,
      expiryLabel:expiryKnown ? freedomDateLabel(state, record.expiryTurn)
        : FB.T('Unknown'),
      cooldownUntil:record.cooldownUntil,
      cooldownDays:cooldownKnown
        ? Math.max(0, record.cooldownUntil - (state.turn || 0)) : 0,
      acceptanceReady:status.ready,
      acceptanceReason:status.reason,
      serviceEndTurn:record.serviceEndTurn,
      serviceEndLabel:serviceEndKnown
        ? freedomDateLabel(state, record.serviceEndTurn) : '',
      serviceDaysRemaining:!serviceEndKnown ? 0
        : Math.max(0, record.serviceEndTurn - (state.turn || 0))
    };
  };

  FB.beginFreedomFinalService = function (state) {
    const status = FB.freedomOfferAcceptanceStatus(state);
    if (!status.ready || !status.term || status.term.serviceDays <= 0) return false;
    const record = status.offer;
    const acceptedTurn = state.turn || 0;
    state.player.gold -= record.price;
    record.status = 'service';
    record.acceptedTurn = acceptedTurn;
    record.paidPrice = record.price;
    record.serviceEndTurn = acceptedTurn + record.serviceDays;
    FB.news(state, FB.msg('news.freedom.service_accepted',
      'Freedom agreement accepted. {days} days of final service remain before the household becomes free.', {
        days:record.serviceDays
      }), { outcomeCharacterIds:record.memberIds || [],
        outcomeImpacts:[{ type:'gold', amount:-record.price }] });
    return record;
  };

  FB.acceptFreedomOffer = function (state, options) {
    options = options || {};
    const status = FB.freedomOfferAcceptanceStatus(state);
    if (!status.ready) return false;
    let result;
    if (status.term.serviceDays > 0) {
      result = FB.beginFreedomFinalService(state);
    } else {
      result = FB.resolveSerfFreedom(state, {
        route:'manumission', offerCreatedTurn:status.offer.createdTurn
      }, options.context || {});
    }
    if (!result) return false;
    if (options.spendDay !== false && FB.game && FB.game.passDay) {
      FB.game.passDay({ skipFocus:true });
    }
    return result;
  };

  FB.freedomSuccession = function (state) {
    if (state && state.player) FB.riseFreedom.succession(state);
    const record = state && state.player && state.player.freedomOffer;
    if (record && record.status === 'offered' &&
        record.protagonistId !== state.player.charId) record.status = 'invalid';
    if (record && record.status === 'service' &&
        Array.isArray(record.memberIds) &&
        record.memberIds.indexOf(state.player.charId) < 0) {
      record.status = 'invalid';
    }
    if (state && state.player && state.player.freedomInvitation &&
        state.player.freedomInvitation.protagonistId !== state.player.charId) {
      delete state.player.freedomInvitation;
    }
  };

  function familyManumissionCost(kind) {
    const base = Math.ceil(Number(FBDATA.balance.freedomCost));
    if (!isFinite(base) || base <= 0) return 0;
    const factor = kind === 'descendant'
      ? freedomPriceFactor('freedomDescendantFactor', 0.25)
      : freedomPriceFactor('freedomRelativeFactor', 0.50);
    return Math.ceil(base * factor);
  }

  function familyManumissionAuthority(state) {
    const p = state.player;
    const out = { lord:null, reason:'' };
    if (!FB.station.isFree(p, state)) {
      out.reason = FB.T(
        'Secure your own lawful freedom before redeeming relatives separately.');
      return out;
    }
    const me = state.chars[p.charId];
    if (!me || me.dead || FB.ageOf(me, state.date.year) < 16) {
      out.reason = adultDeedReason();
      return out;
    }
    if (p.travel || FB.characterLocation(state, me) !== p.provinceId) {
      out.reason = FB.T('Return home before arranging a manumission.');
      return out;
    }
    if ((p.flags && p.flags.in_prison) || FB.justiceCustodyOf(state, me.id)) {
      out.reason = FB.T('A captive cannot arrange a manumission.');
      return out;
    }
    const ownsHomeCounty = FB.settlementCountyHolder(state, p.provinceId) === 'player';
    const lord = ownsHomeCounty ? me : freedomCurrentLord(state);
    if (!lord || lord.dead || FB.justiceCustodyOf(state, lord.id)) {
      out.reason = FB.T('No local lord can authorize this manumission.');
      return out;
    }
    out.lord = lord;
    if (!ownsHomeCounty && FB.standingOf(state, { kind:'character', id:lord.id }) < -20) {
      out.reason = FB.T('The lord despises you and refuses.');
    }
    return out;
  }

  function familyManumissionTerms(state, c, kind, authority) {
    const out = {
      relevant:false, ready:false, reason:'', character:null,
      kind:null, price:0, lord:null
    };
    if (!c || !kind || c.dead || !FB.isUnfreeCharacter(state, c)) return out;
    out.relevant = true;
    out.character = c;
    out.kind = kind;
    out.price = familyManumissionCost(kind);
    authority = authority || familyManumissionAuthority(state);
    out.lord = authority.lord;
    if (authority.reason) {
      out.reason = authority.reason;
    } else if (FB.justiceCustodyOf(state, c.id)) {
      out.reason = FB.T('{name} is in custody.', { name:FB.fullName(c) });
    } else if (FB.characterResidence(state, c) !== state.player.provinceId ||
        FB.characterLocation(state, c) !== state.player.provinceId) {
      out.reason = FB.T('{name} must live in and be present in your home {term:county}.', {
        name:FB.fullName(c)
      });
    } else if (!Number.isSafeInteger(out.price) || out.price <= 0) {
      out.reason = FB.T('The manumission price is unavailable.');
    }
    return out;
  }

  function familyManumissionFundsReason(price, gold) {
    if (!Number.isFinite(gold)) return FB.T('Household funds are unavailable.');
    return gold >= price ? '' :
      FB.T('Requires {money:price}; you have {money:gold}.', {
        price:price, gold:Math.floor(gold)
      });
  }

  FB.familyManumissionStatus = function (state, characterId) {
    const c = state && state.chars && state.chars[characterId];
    const out = familyManumissionTerms(state, c, freedomFamilyKind(state, c));
    if (!out.relevant) return out;
    out.reason = out.reason || familyManumissionFundsReason(out.price, state.player.gold);
    out.ready = !out.reason;
    return out;
  };

  FB.familyManumissionCandidates = function (state) {
    if (!state || !state.player || !state.chars) return [];
    const me = state.chars[state.player.charId];
    const authority = familyManumissionAuthority(state);
    if (authority.reason) return [];
    const seen = new Set([me.id]);
    const out = [];
    for (const kind of FREEDOM_FAMILY_KINDS) {
      for (const relative of freedomFamilyOfKind(state, me, kind)) {
        if (seen.has(relative.id)) continue;
        seen.add(relative.id);
        const terms = familyManumissionTerms(state, relative, kind, authority);
        if (terms.relevant && !terms.reason) out.push(terms);
      }
    }
    return out;
  };

  FB.familyManumissionQuote = function (state, ids) {
    const out = {
      ready:false, reason:'', terms:null, lord:null, price:null, remaining:null
    };
    if (!state || !state.player || !state.chars) return out;
    if (!Array.isArray(ids) || !ids.length) {
      out.reason = FB.T('Choose at least one relative.');
      return out;
    }
    const authority = familyManumissionAuthority(state);
    out.lord = authority.lord;
    if (authority.reason) {
      out.reason = authority.reason;
      return out;
    }
    const members = [];
    const seen = new Set();
    let price = 0;
    for (const id of ids) {
      const c = typeof id === 'string' && state.chars[id];
      const member = familyManumissionTerms(state, c, freedomFamilyKind(state, c), authority);
      if (seen.has(id) || !member.relevant) {
        out.reason = FB.T('One of the selected people is no longer an eligible bound relative.');
        return out;
      }
      if (member.reason) {
        out.reason = member.reason;
        return out;
      }
      seen.add(id);
      members.push({ id:id, kind:member.kind, price:member.price });
      price += member.price;
    }
    if (!Number.isSafeInteger(price)) {
      out.reason = FB.T('The manumission price is unavailable.');
      return out;
    }
    const p = state.player;
    out.terms = {
      sponsorId:p.charId, provinceId:p.provinceId, lordId:authority.lord.id,
      members:members
    };
    out.price = price;
    out.remaining = Number.isFinite(p.gold) ? p.gold - price : null;
    out.reason = familyManumissionFundsReason(price, p.gold);
    out.ready = !out.reason;
    return out;
  };

  function commitFamilyManumission(state, terms, price) {
    state.player.gold -= price;
    const released = [];
    for (const member of terms.members) {
      const c = state.chars[member.id];
      c.station = 1;
      delete c.unfree;
      c.manumission = {
        turn:state.turn || 0, year:state.date.year,
        sponsorId:terms.sponsorId, lordId:terms.lordId, price:member.price
      };
      released.push(c);
    }
    for (const member of terms.members) {
      FB.adjustStanding(state, { kind:'character', id:member.id }, 20, 'freedom:purchased');
      FB.news(state, FB.msg('news.freedom.family_manumission',
        '📜 {name} receives lawful freedom for {money:price}.', {
          name:FB.fullName(state.chars[member.id]), price:member.price
        }));
    }
    return released;
  }

  FB.resolveFamilyManumissionGroup = function (state, terms) {
    if (!terms || !Array.isArray(terms.members) ||
        terms.members.some(function (member) { return !member; })) return false;
    const quote = FB.familyManumissionQuote(state, terms.members.map(function (member) {
      return member.id;
    }));
    if (!quote.ready || quote.terms.sponsorId !== terms.sponsorId ||
        quote.terms.provinceId !== terms.provinceId || quote.terms.lordId !== terms.lordId ||
        quote.terms.members.some(function (member, i) {
          return member.kind !== terms.members[i].kind || member.price !== terms.members[i].price;
        })) return false;
    return commitFamilyManumission(state, quote.terms, quote.price);
  };

  FB.resolveFamilyManumission = function (state, characterId) {
    if (!state || !state.player || !state.chars) return false;
    const quote = FB.familyManumissionQuote(state, [characterId]);
    return quote.ready ? commitFamilyManumission(state, quote.terms, quote.price)[0] : false;
  };

  function queueFreedomOfferEvent(state, record) {
    if (!record || record.status !== 'offered') return false;
    const alreadyQueued = (state.eventQueue || []).some(function (item) {
      return item.id === 'manumission' && item.ctx &&
        item.ctx.offerCreatedTurn === record.createdTurn;
    });
    if (alreadyQueued) return true;
    FB.queueEvent(state, 'manumission', {
      offerCreatedTurn:record.createdTurn,
      lordId:record.lordId,
      protagonistId:record.protagonistId,
      locationId:record.provinceId,
      provinceId:record.provinceId,
      settlementIndex:record.settlementIndex,
      tenureFormedTurn:record.tenureFormedTurn,
      tenureRevision:record.tenureRevision,
      price:record.price,
      serviceDays:record.serviceDays,
      expiryTurn:record.expiryTurn
    });
    return true;
  }

  FB.fns.freedom_lords_notice = function (state) {
    const active = state.player.freedomOffer;
    if (active && active.status === 'service') return false;
    FB.inviteFreedomOffer(state, 'lords_notice');
    const offer = FB.createFreedomOffer(state, 'lords_notice');
    if (offer && state.player.freedomInvitation) {
      delete state.player.freedomInvitation;
    }
    const queued = !!offer && queueFreedomOfferEvent(state, offer);
    if (queued && FB.save && FB.save.autosave) FB.save.autosave();
    return queued;
  };
  FB.fns.freedom_offer_context_valid = function (state, ctx) {
    const offer = state && state.player && state.player.freedomOffer;
    if (!(offer && offer.status === 'offered' && ctx &&
      ctx.offerCreatedTurn === offer.createdTurn &&
      ctx.lordId === offer.lordId &&
      ctx.protagonistId === offer.protagonistId &&
      ctx.locationId === offer.provinceId &&
      ctx.provinceId === offer.provinceId &&
      ctx.settlementIndex === offer.settlementIndex &&
      ctx.tenureFormedTurn === offer.tenureFormedTurn &&
      ctx.tenureRevision === offer.tenureRevision &&
      ctx.price === offer.price &&
      ctx.serviceDays === offer.serviceDays &&
      ctx.expiryTurn === offer.expiryTurn)) return false;
    const p = state.player;
    const protagonist = state.chars && state.chars[p.charId];
    const lord = freedomCurrentLord(state);
    const home = freedomHome(state);
    const tenure = FB.activeSerfTenure && FB.activeSerfTenure(state);
    const term = FB.freedomTermDefinition(offer.termId);
    return !!(FB.station.isSerf(p, state) && protagonist && !protagonist.dead &&
      p.charId === offer.protagonistId && (state.turn || 0) <= offer.expiryTurn &&
      lord && lord.id === offer.lordId && tenure &&
      tenure.formedTurn === offer.tenureFormedTurn &&
      (tenure.revision || 0) === offer.tenureRevision &&
      tenure.provinceId === offer.provinceId &&
      tenure.settlement === offer.settlementIndex &&
      home.provinceId === offer.provinceId &&
      home.settlementIndex === offer.settlementIndex && term &&
      term.serviceDays === offer.serviceDays);
  };
  FB.fns.freedom_offer_accept_ready = function (state, ctx) {
    return FB.fns.freedom_offer_context_valid(state, ctx) &&
      FB.freedomOfferAcceptanceStatus(state).ready;
  };
  FB.fns.freedom_accept_offer = function (state, ctx) {
    return FB.fns.freedom_offer_context_valid(state, ctx) &&
      !!FB.acceptFreedomOffer(state, { spendDay:false, context:ctx });
  };

  /* The historical hostile acts remain ordinary event data, while this
     boundary owns deed eligibility and its shared cooldown. Merely opening
     the picker therefore cannot spend time, consume RNG, or start cooldown. */
  FB.resolveSerfHostileDeed = function (state, optionIndex) {
    const status = FB.instantStatus(state, 'poach');
    const ev = FB.eventById && FB.eventById('serf_desperate_measures');
    const option = ev && ev.options && ev.options[optionIndex];
    const ctx = {};
    if (!status.shown || !status.can || !option ||
        (FB.eventOptionStatus &&
          !FB.eventOptionStatus(state, ev, option, ctx).ready)) return false;
    const receipt = FB.resolveEventOption(state, ev, option, ctx, {
      automated:false
    });
    if (!receipt) return false;
    state.player.cooldowns = state.player.cooldowns || {};
    state.player.cooldowns.poach = state.turn;
    return receipt;
  };

  /* Protected deed guards. A handler without show names in guard only what
     its sheet or transaction needs to run at all; the deed's data visibility
     decides who among those players is offered it, and a mod's visibility can
     widen it no further. docs/MODDING.md lists every guard. Pure. */
  function holdsLandGuard(s) { return FB.station.isLanded(s.player, s); }
  function rulesRealmGuard(s) { return FB.station.rulesRealm(s.player, s); }
  function liegeLandGuard(s) { return FB.station.isLanded(s.player, s) && !!s.player.liege; }
  function liegeRealmGuard(s) { return FB.station.rulesRealm(s.player, s) && !!s.player.liege; }
  function vassalsGuard(s) { return FB.playerVassals(s).length > 0; }
  function townHearings(s) {
    return !!(s.industryLaws && (s.industryLaws.votes || []).some(function (v) { return v.consumer === 'town'; }));
  }

  const DEED_HANDLERS = [

  /* Work and life deeds. Who is offered each one is its data visibility and
     eligibility (data/actions.js). A show function here is only a protected
     guard: the state the deed's own transaction or sheet cannot run without.
     Data decides who is offered them but never shows one past its guard. The
     guards are listed in docs/MODDING.md (Protected deed guards). */
  { id: 'poach', opensChoices:true, noConsume:true, deferCooldown:true,
    requiresAdult:true,
    run: function () {
      if (FB.ui && FB.ui.showSerfHostileDeeds) {
        FB.ui.showSerfHostileDeeds();
      }
    } },
  /* Its chance, branches, Standing, rival heat and news are the deedRoutines
     record. Guard: a rival exists. */
  { id: 'scheme_rival', requiresAdult:true, automatableRecurring:true,
    desc: function (s) {
      const r = FB.getRole(s, 'rival');
      return r
        ? FB.T('Undermine {name} by fair means or foul.', { name: r.name })
        : FB.T('Undermine your rival by fair means or foul.');
    },
    show: function (s) { return !!FB.getRole(s, 'rival'); } },
  { id: 'seek_match', opensChoices:true, requiresAdult:true,
    cd: FB.marriageProspectRefreshDays(), noConsume: true,
    cooldownDays: function () {
      return FB.marriageProspectRefreshDays();
    },
    cooldownReason: function (s, days) {
      if (s.player.flags && s.player.flags.match_refused) {
        const spouseCount = FB.spousesOf(s, me(s)).length;
        return spouseCount
          ? FB.T(
            'That proposal was refused. You can seek an additional spouse in {days} days.', {
              days:days
            })
          : FB.T(
            'That proposal was refused. You can seek another match in {days} days.', {
              days:days
            });
      }
      return FB.T('Ready in {days} days.', { days:days });
    },
    uiLabel: function (s) {
      const m = me(s);
      const spouses = FB.spousesOf(s, m).length;
      if (spouses) return FB.T('💍 Seek an additional spouse…');
      if (s.player.flags && s.player.flags.match_refused) {
        return FB.T('💍 Seek another match…');
      }
      return FB.T('💍 Seek a match…');
    },
    desc: function (s) {
      const m = me(s);
      const spouses = FB.spousesOf(s, m).length;
      if (!spouses) {
        return s.player.flags && s.player.flags.match_refused
          ? FB.T('Ask local kin and gossips to find another prospective spouse among the county’s communities.')
          : FB.T('Ask local kin and gossips to find a spouse among the county’s communities.');
      }
      const doctrine = FB.marriageDoctrine(m.religion, s);
      const limit = doctrine.spouseLimit[m.sex === 'f' ? 'f' : 'm'];
      return FB.T(
        'Ask local kin and gossips about an additional spouse. {current} of {limit} spouse places are filled.', {
          current:spouses, limit:limit
        });
    },
    /* Guard: marriage law allows another spouse, no courtship is under way
       and no clerical celibacy binds the player. */
    show: function (s) {
      const m = me(s);
      const clergyCelibate = FB.religiousCelibate && FB.religiousCelibate(s, m);
      return FB.canWed(s) && !s.player.courtingId && !clergyCelibate;
    },
    run: function (s) {
      const cands = FB.refreshSuitors(s);
      if (FB.ui && FB.ui.showSuitorPicker) FB.ui.showSuitorPicker();
      else { // no UI to choose with: take the peer match through the old door
        FB.pickSuitor(s, cands[1] ? cands[1].id : cands[0].id);
        FB.queueEvent(s, 'meet_suitor', {});
      }
    } },
  { id: 'propose', opensChoices:true, noConsume:true, deferCooldown:true,
    /* Guard: a courted suitor is ready to hear a proposal. */
    show: function (s) { return suitorReady(s) && FB.canPropose(s); },
    run: function (s) {
      const p = s.player, m = s.chars[p.charId];
      const targetId = p.courtingId;
      function propose(lineage) {
        if (p.charId !== m.id || p.courtingId !== targetId ||
            !FB.instantStatus(s, 'propose').can ||
            !FB.marriageLineageStatus(s, m, s.chars[targetId], lineage).ok) return;
        FB.ensureCourtshipTerms(s);
        p.courtshipTerms.lineage = lineage;
        p.cooldowns = p.cooldowns || {};
        p.cooldowns.propose = s.turn;
        if (FB.ui && FB.ui.closeModal) FB.ui.closeModal();
        // a woman's suit can be overtaken by the war: about a quarter of the time
        // her intended is swept into the levy before he can answer, opening the
        // disguise-at-war chain (events_peasant.js, docs/designs/events.md). Same
        // female + low-station + once-per-life gate as the random opener.
        if (m.sex === 'f' && !FB.station.isLanded(p, s) && FB.ageOf(m, s.date.year) <= 35 &&
          !p.flags.polly_ever && FB.chance(0.25)) {
          FB.queueEvent(s, 'polly_propose_war', {});
        } else {
          FB.queueEvent(s, 'proposal_made', {});
        }
        if (FB.game && FB.game.passDay) FB.game.passDay({ skipFocus:true });
      }
      if (FB.ui && FB.ui.showMarriageLineageReview) {
        FB.ui.showMarriageLineageReview(m.id, targetId, propose);
      } else propose('paternal');
    } },

  { id: 'go_to_town', opensChoices:true, noConsume: true, requiresAdult:true,
    run: function (s) { if (FB.ui && FB.ui.showSettlements) FB.ui.showSettlements(); } },
  { id: 'attend_auction', opensChoices:true, noConsume:true, requiresAdult:true,
    desc: function (s) {
      let description = FB.T(
        'Attend a bounded market auction for one rare lot. Three bids decide the sale; losing spends no coin.');
      const claimTechnology = FB.station.rulesRealm(s.player, s) && FB.auctionLotTypeStatus
        ? FB.auctionLotTypeStatus(s, 'claim') : null;
      if (claimTechnology && !claimTechnology.ready) {
        description += ' ' + FB.T('Auctioned title rights are locked: {requirement}', {
          requirement:FB.techRequirementReason(s,
            FBDATA.auctionLotTypes.claim.requiresTech)
        });
      }
      return description;
    },
    // An open auction keeps its deed listed, even from prison.
    inUse: function (s) { return !!(FB.auctionOf && FB.auctionOf(s)); },
    can: function (s) {
      if (FB.auctionOf && FB.auctionOf(s)) return true;
      const remaining = FB.auctionCooldownRemaining &&
        FB.auctionCooldownRemaining(s);
      return remaining ? FB.T('Ready in {days} days.', {
        days:remaining
      }) : true;
    },
    statusReadyTurn: function (s) {
      const cooldowns = s.player.cooldowns || {};
      const last = cooldowns.attend_auction;
      const configured = FBDATA.balance &&
        FBDATA.balance.auctionCooldownDays;
      return last === undefined ? null : last +
        (configured === undefined ? 360 : configured);
    },
    run: function (s) {
      const status = FB.auctionStatus && FB.auctionStatus(s);
      if (!status) return;
      if (status.active) {
        if (FB.ui && FB.ui.showAuction) FB.ui.showAuction();
      } else if (FB.ui && FB.ui.showAuctionVenuePicker) {
        if (status.ready) FB.ui.showAuctionVenuePicker(status.venues || []);
        else if (FB.ui.toast) FB.ui.toast(
          status.reason || FB.T('No auction is available.'));
      } else if (status.venues && status.venues.length && FB.beginAuction(s, status.venues[0])) {
        if (FB.ui && FB.ui.showAuction) FB.ui.showAuction();
      }
    } },
  { id:'games_calendar', opensChoices:true, noConsume:true,
    desc:function () { return FB.T('Browse funded games, admission, purses and travel dates.'); },
    run:function () { FB.ui.showGames(); } },
  { id:'host_games', opensChoices:true, noConsume:true, requiresAdult:true,
    desc:function () { return FB.T('Fund a seven-day gathering at a settlement you directly own.'); },
    guard:holdsLandGuard,
    can:function (s) { var q = FB.tournaments.eligibility(s,s.player.charId); return q.ok || q.reason; },
    run:function () { FB.ui.showHostGames(); } },
  { id: 'take_road', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function () { return FB.T('Choose a purpose and travel county by county over game time.'); },
    /* Guard: no journey is under way. */
    show: function (s) { return !s.player.travel; },
    can: function (s) {
      return FB.travelAnyPurposeEligible
        ? FB.travelAnyPurposeEligible(s) : FB.T('The roads are not ready.');
    },
    statusReadyTurn: function (s) {
      const cooldowns = s.player.cooldowns || {};
      const last = cooldowns.take_road;
      const configured = FBDATA.balance &&
        FBDATA.balance.travelCooldownDays;
      return last === undefined ? null : last +
        (configured === undefined ? 360 : configured);
    },
    run: function () {
      if (FB.ui && FB.ui.showTravelPurposes) FB.ui.showTravelPurposes();
    } },
  { id: 'travel_turn_back', noConsume: true,
    desc: function (s) {
      return s.player.travel && s.player.travel.phase === 'return'
        ? FB.T('You are already traveling home.')
        : (s.player.travel && s.player.travel.phase === 'arrived'
          ? (FB.travelPurposeKind(s.player.travel.purpose) === 'relationship'
            ? FB.T('Return along the saved route after the required visit. You may remain together as long as you like.')
            : (FB.station.isLanded(s.player, s)
              ? FB.T('Return along the saved route after the required residence. You may remain as a guest as long as you like.')
              : FB.T('Return along the saved route after the required stay. You may remain and keep finding local work as long as you like.')))
          : FB.T('Abandon the journey and retrace the road. Nothing is refunded.'));
    },
    /* Guard: a journey is under way. */
    show: function (s) { return !!s.player.travel; },
    can: function (s) {
      return FB.travelReturnEligible
        ? FB.travelReturnEligible(s)
        : (s.player.travel && s.player.travel.phase !== 'return'
          ? true : FB.T('Already returning home.'));
    },
    run: function (s) {
      const t = s.player.travel;
      if (t && t.phase === 'arrived' && FB.travelPurposeKind(t.purpose) === 'trade' &&
          !t.returnVenture && FB.ui && FB.ui.showReturnCargoPrompt) {
        FB.ui.showReturnCargoPrompt();
        return;
      }
      if (FB.travelTurnBack) FB.travelTurnBack(s);
    } },
  { id: 'travel_return_cargo', opensChoices:true, noConsume: true,
    desc: function (s) {
      const t = s.player.travel;
      if (t && t.returnVenture) {
        const good = FBDATA.marketGoods[t.returnVenture.goodId];
        const goodName = good ? (good.icon || '') + ' ' + (FB.dataText ? FB.dataText(s, s.player.charId, 'marketGood', t.returnVenture.goodId, good, 'name', {}) : good.name) : t.returnVenture.goodId;
        return FB.T('Loaded with {quantity} units of {good} to sell in {home}.', {
          quantity: Math.round(t.returnVenture.quantity * 10) / 10,
          good: goodName,
          home: FB.world.byId[t.homeId] ? FB.world.byId[t.homeId].name : t.homeId
        });
      }
      return FB.T('Purchase local commodities in this market to transport and sell in your home county on the road back.');
    },
    /* Guard: a trade journey has reached its market. */
    show: function (s) {
      const t = s.player.travel;
      return !!(t && t.phase === 'arrived' && FB.travelPurposeKind(t.purpose) === 'trade');
    },
    can: function (s) {
      const t = s.player.travel;
      if (!t || t.phase !== 'arrived' || FB.travelPurposeKind(t.purpose) !== 'trade') {
        return FB.T('You must reach a trade venture market first.');
      }
      if (t.returnVenture) {
        return FB.T('You have already loaded return cargo for the journey home.');
      }
      if (FB.tradeVentureReturnEligible) {
        return FB.tradeVentureReturnEligible(s);
      }
      return true;
    },
    run: function () {
      if (FB.ui && FB.ui.showReturnCargoSetup) FB.ui.showReturnCargoSetup();
    } },
  { id: 'travel_marriage_residence', opensChoices:true, noConsume: true,
    desc: function () {
      return FB.T('Reconsider abdication and residence in the wedding county before this journey ends.');
    },
    /* Guard: the journey carries a residence decision after a marriage. */
    show: function (s) {
      return !!(s.player.travel && s.player.travel.marriageResidence);
    },
    can: function (s) {
      return FB.travelMarriageResidenceEligible
        ? FB.travelMarriageResidenceEligible(s)
        : FB.T('The post-marriage residence decision is unavailable.');
    },
    run: function () {
      if (FB.ui && FB.ui.showMarriageResidence) {
        FB.ui.showMarriageResidence();
      }
    } },
  { id: 'travel_settle_here', opensChoices:true, noConsume: true,
    desc: function () {
      return FB.T('Move the household here. Each character may make this permanent move only once in their lifetime.');
    },
    /* Guard: an ordinary journey has arrived and the lifetime move is unused. */
    show: function (s) {
      return !!(s.player.travel && s.player.travel.phase === 'arrived' &&
        FB.travelPurposeKind(s.player.travel.purpose) !== 'frontier' &&
        !s.player.travelSettlement);
    },
    can: function (s) {
      return FB.travelSettlementEligible
        ? FB.travelSettlementEligible(s)
        : FB.T('A permanent home is not yet possible here.');
    },
    run: function () {
      if (FB.ui && FB.ui.showTravelSettlement) FB.ui.showTravelSettlement();
    } },
  { id: 'frontier_settle_here', opensChoices:true, noConsume: true,
    desc: function (s) {
      const status = FB.frontierStatus ? FB.frontierStatus(s) : null;
      return FB.T('Turn this proven corner of the waste into a real frontier county — your household’s permanent home under the lord of {gateway}, with a starter land plot but no title. Each character may make this permanent move only once in their lifetime.', {
        gateway: status ? status.gatewayName : ''
      });
    },
    /* Guard: a frontier withdrawal has arrived and the lifetime move is unused. */
    show: function (s) {
      return !!(s.player.travel && FB.travelPurposeKind(s.player.travel.purpose) === 'frontier' &&
        s.player.travel.phase === 'arrived' &&
        !s.player.travelSettlement);
    },
    can: function (s) {
      return FB.frontierSettlementEligible
        ? FB.frontierSettlementEligible(s)
        : FB.T('The homestead is not yet proven.');
    },
    run: function () {
      if (FB.ui && FB.ui.showFrontierSettlement) FB.ui.showFrontierSettlement();
    } },
  { id: 'retire', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function (s) {
      return FB.T('Retire in favor of an adult successor. {name} remains in the family at home as a retired elder.', {
        name: FB.fullName(me(s))
      });
    },
    can: function (s) {
      if (!FB.game || !FB.game.retirePreview) {
        return FB.T('Retirement is not possible.');
      }
      const preview = FB.game.retirePreview();
      return preview.eligible ? true : preview.blockers[0];
    },
    run: function () {
      if (FB.ui && FB.ui.showRetirement) FB.ui.showRetirement();
    } },

  { id: 'seek_blessing', requiresAdult:true,
    desc: function (s) {
      return FB.T('Bring your piety to the {temple} and ask for grace.',
        { temple: FB.templeWord(me(s).religion) });
    } },
  { id: 'seek_absolution', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function (s) {
      const status = FB.faithHasSystem(FB.playerHeadFaith(s), 'papacy', s) && FB.papalAbsolutionStatus &&
        FB.papalAbsolutionStatus(s, s.player.charId);
      if (status) {
        return FB.T('Petition your recognized Pope for absolution. The offering is {money:gold} and the penance costs {piety} piety.', {
          gold:status.offering, piety:status.piety
        });
      }
      return FB.T('Ask {title} to lift your excommunication. Costs {money:gold} and {piety} piety; Standing with rulers of the faith recovers by {standing}.', {
        title:FB.religiousHeadTitle(s, FB.playerHeadFaith(s)),
        gold:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.absolution.gold', 'religiousHeadAbsolutionGold', 100),
        piety:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.absolution.piety', 'religiousHeadAbsolutionPiety', 100),
        standing:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.absolution.opinion', 'religiousHeadAbsolutionOpinion', 20)
      });
    },
    /* Protected guard: the player's faith must offer absolution, through a
       head's absolution rules or the papacy. */
    show: function (s) {
      const c = me(s);
      const rules = c && FB.faithValue(s, c.religion, 'head.absolution').value;
      return c && rules !== null && (rules || FB.faithValue(s, c.religion, 'systems.papacy').value);
    },
    /* Protected guard: the absolving authority's own terms. */
    can: function (s) {
      if (FB.faithHasSystem(FB.playerHeadFaith(s), 'papacy', s) && FB.papalAbsolutionStatus) {
        const status = FB.papalAbsolutionStatus(s, s.player.charId);
        return status.ready ? true : status.reason;
      }
      if (s.player.war) return FB.T('You must first make peace.');
      if (!FB.religiousHeadOf(s, FB.playerHeadFaith(s))) return FB.T('The office of {title} is vacant; no head can absolve you.', { title:FB.religiousHeadTitle(s, FB.playerHeadFaith(s)) });
      if (s.player.gold < FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.absolution.gold', 'religiousHeadAbsolutionGold', 100)) {
        return FB.T('Absolution requires {money:gold}.',
          { gold:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.absolution.gold', 'religiousHeadAbsolutionGold', 100) });
      }
      if (s.player.piety < FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.absolution.piety', 'religiousHeadAbsolutionPiety', 100)) {
        return FB.T('Absolution requires {piety} piety.',
          { piety:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.absolution.piety', 'religiousHeadAbsolutionPiety', 100) });
      }
      return true;
    },
    run: function () {
      if (FB.ui && FB.ui.showAbsolution) FB.ui.showAbsolution();
    } },
  { id:'historical_ambitions', opensChoices:true, noConsume:true,
    guard:rulesRealmGuard,
    run:function () { if (FB.ui && FB.ui.showHistoricalAmbitions) FB.ui.showHistoricalAmbitions(); } },
  { id: 'papacy', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function () {
      return FB.T('Review the Pope, College, authority, investiture, sanctions, elections, and any rival obedience.');
    },
    run: function () {
      if (FB.ui && FB.ui.showPapacy) FB.ui.showPapacy();
    } },
  { id: 'restore_papacy', opensChoices:true, noConsume: true, requiresAdult:true,
    uiLabel:function (s) { return FB.T('Restore {title}', { title:FB.religiousHeadTitle(s, FB.playerHeadFaith(s)) }); },
    desc: function (s) {
      const seat = FB.world.byId[FB.religiousHeadSeat(s, FB.playerHeadFaith(s))];
      return FB.T('Grant {seat} to restore {title}. Gain {piety} piety and {prestige} prestige, reconcile rulers of the faith, and clear excommunication.', {
        seat:seat ? seat.name : '', title:FB.religiousHeadTitle(s, FB.playerHeadFaith(s)),
        piety:FB.religiousHeadBalance('religiousHeadRestorePiety', 200),
        prestige:FB.religiousHeadBalance('religiousHeadRestorePrestige', 150)
      });
    },
    /* Protected guard: the head office of the player's faith must be vacant. */
    show: function (s) {
      return !!FB.religiousHeadVacancy(s, FB.playerHeadFaith(s));
    },
    /* Protected guard: the restoration's seat and county requirements. */
    can: function (s) {
      const seat = FB.religiousHeadSeat(s, FB.playerHeadFaith(s));
      if (!FB.isPlayerSovereign(s)) return FB.T('Only a sovereign may restore this office.');
      if (!s.holder || s.holder[seat] !== 'player' ||
          s.player.provs.indexOf(seat) < 0) {
        return FB.T('You must hold {seat} personally.', { seat:(FB.world.byId[seat] || {}).name || '' });
      }
      if (s.player.provs.length < 2) {
        return FB.T('You need another county before granting {seat} away.', { seat:(FB.world.byId[seat] || {}).name || '' });
      }
      return FB.canRestoreReligiousHead(s, FB.playerHeadFaith(s), 'player')
        ? true : FB.T('This office cannot be restored from this world state.');
    },
    run: function () {
      if (FB.ui && FB.ui.showReligiousHeadRestoration) {
        FB.ui.showReligiousHeadRestoration(FB.playerHeadFaith(FB.state));
      }
    } },
  { id: 'claim_caliphate', opensChoices:true, noConsume: true, requiresAdult:true,
    uiLabel:function (s) { return FB.T('Claim the office of {title}', { title:FB.religiousHeadTitle(s, FB.playerHeadFaith(s)) }); },
    desc: function (s) {
      if (s && !FB.religiousHeadVacancy(s, FB.playerHeadFaith(s))) {
        const cause = FB.caliphateWarCause(s);
        const enemy = cause && s.realms[cause.enemy];
        if (enemy) {
          return FB.T('Wrest the office of {title} from {realm} in a succession war. The office passes to the victor; the loser keeps their lands.', {
            realm:enemy.name, title:FB.religiousHeadTitle(s, FB.playerHeadFaith(s))
          });
        }
      }
      return FB.T('Attach the vacant office of {title} to your realm. Requires {prestige} prestige and a demesne of {counties} counties, and spends {piety} piety.', {
        title:FB.religiousHeadTitle(s, FB.playerHeadFaith(s)),
        prestige:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.prestige', 'religiousHeadClaimPrestige', 500),
        counties:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.minRealm', 'religiousHeadClaimMinRealm', 6),
        piety:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.piety', 'religiousHeadClaimPiety', 300)
      });
    },
    /* Protected guard: the head office of the player's faith must be open to
       contest, and either vacant or held by a realm a succession war can reach. */
    show: function (s) {
      return !!(FB.religiousHeads.forFaith(s, me(s).religion) || {}).contest &&
        (!!FB.religiousHeadVacancy(s, FB.playerHeadFaith(s)) || !!FB.caliphateWarCause(s));
    },
    /* Protected guard: the claim's own office, war and demesne requirements. */
    can: function (s) {
      if (!FB.isPlayerSovereign(s)) return FB.T('Only an independent {term:king} or {term:emperor} may claim this office.');
      if (!(FB.religiousHeadHolderEligible &&
          FB.religiousHeadHolderEligible(s, FB.playerHeadFaith(s), 'player'))) {
        return FB.T('Your ruler does not meet this office’s holder requirements.');
      }
      if (!FB.religiousHeadVacancy(s, FB.playerHeadFaith(s))) {
        const playerRealm = FB.playerRealmId(s);
        if (s.player.war ||
            (FB.greatHolyWarCamp && FB.greatHolyWarCamp(s, 'player')) ||
            (playerRealm && FB.isRealmAtWar(s, playerRealm))) {
          return FB.warLockedReason(s);
        }
        const cause = FB.caliphateWarCause(s);
        if (!cause) return FB.T('The sitting head cannot be contested from this world state.');
        const blocked = diplomacyBlocksWar(s, cause.enemy);
        if (blocked === 'truce') return FB.truceText(s, 'player', cause.enemy);
        if (blocked === 'war') return activeWarReason(s, cause.enemy);
        if (blocked === 'alliance') return FB.T('Your defensive alliance forbids an attack on the head’s realm.');
        if (blocked === 'pact') return FB.T('A sworn peace pact protects the head’s realm.');
        return true;
      }
      if (s.player.prestige < FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.prestige', 'religiousHeadClaimPrestige', 500)) {
        return FB.T('You need {needed} prestige (now {current}).', {
          needed:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.prestige', 'religiousHeadClaimPrestige', 500),
          current:Math.round(s.player.prestige)
        });
      }
      if (s.player.piety < FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.piety', 'religiousHeadClaimPiety', 300)) {
        return FB.T('You need {needed} piety (now {current}).', {
          needed:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.piety', 'religiousHeadClaimPiety', 300),
          current:Math.round(s.player.piety)
        });
      }
      if ((s.player.provs ? s.player.provs.length : 0) < FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.minRealm', 'religiousHeadClaimMinRealm', 6)) {
        return FB.T('Your demesne needs at least {needed} counties (now {current}).', {
          needed:FB.religiousHeadRuleBalance(s, FB.playerHeadFaith(s), 'head.claim.minRealm', 'religiousHeadClaimMinRealm', 6),
          current:s.player.provs ? s.player.provs.length : 0
        });
      }
      if (!FB.controlsReligiousHeadClaim(s, FB.playerHeadFaith(s), 'player')) {
        return FB.T('Control one of these county groups: {counties}.', { counties:(FB.religionOf(FB.playerHeadFaith(s), s).head.claimCounties || []).map(function (set) { return set.map(function (id) { return (FB.world.byId[id] || {}).name || id; }).join(', '); }).join(' / ') });
      }
      return FB.canClaimReligiousHead(s, FB.playerHeadFaith(s), 'player')
        ? true : FB.T('Your realm is not eligible to claim this office.');
    },
    run: function () {
      const s = FB.state;
      if (s && !FB.religiousHeadVacancy(s, FB.playerHeadFaith(s))) {
        if (FB.ui && FB.ui.showCaliphateWarConfirmation) {
          FB.ui.showCaliphateWarConfirmation();
        }
        return;
      }
      if (FB.ui && FB.ui.showReligiousHeadClaim) {
        FB.ui.showReligiousHeadClaim(FB.playerHeadFaith(FB.state));
      }
    } },
  { id: 'convert_faith', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function () {
      return FB.T('Turn to another faith — privately, with your household, or across your whole realm. Piety and prestige pay the price, and the old faithful will not forgive it.');
    },
    /* Protected guard: the conversion transaction's own probe. */
    can: function (s) { return conversionProbe(s, 'faith'); },
    statusReadyTurn: function (s) {
      return conversionReadyTurn(s, 'faith');
    },
    run: function () {
      if (FB.ui && FB.ui.showConversionPicker) {
        FB.ui.showConversionPicker('faith');
      }
    } },
  { id: 'adopt_culture', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function () {
      return FB.T('Take up the language and customs of another people — yourself alone, or your whole household. Prestige pays the price, and your neighbors will mark the change.');
    },
    can: function (s) { return conversionProbe(s, 'culture'); },
    statusReadyTurn: function (s) {
      return conversionReadyTurn(s, 'culture');
    },
    run: function () {
      if (FB.ui && FB.ui.showConversionPicker) {
        FB.ui.showConversionPicker('culture');
      }
    } },
  { id: 'call_great_holy_war', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function () {
      return FB.T('Summon sovereigns of the faith to a 180-day gathering for an eligible sacred or regional cause.');
    },
    /* Protected guard: no campaign under way, and the player is a pope or the
       head of a faith whose head may call one. */
    show: function (s) {
      if (s.greatHolyWar || !FB.greatHolyWarsEnabled(s)) return false;
      if (FB.playerPope && FB.playerPope(s)) return true;
      const religionIds = FB.religionIds(s, false);
      for (let i = 0; i < religionIds.length; i++) {
        const religionId = religionIds[i];
        const religion = FB.religionOf(religionId, s);
        const source = FB.faithValue(s, religionId, 'head.greatHolyWar').sourceId;
        if (source && source !== religionId) continue;
        const head = religion && religion.head && religion.head.greatHolyWar &&
          FB.religiousHeadOf(s, religionId);
        if (head && head.id === 'player') return true;
      }
      return false;
    },
    run: function () {
      if (FB.ui && FB.ui.showGreatHolyWarTargets) FB.ui.showGreatHolyWarTargets();
    } },
  { id: 'join_great_holy_war', opensChoices:true, noConsume: true,
    desc: function (s) {
      if (FB.holyWarCausePlayerOptions(s).length) return FB.T('Answer the religious demands: fund submission and accept its support cost, or resist and face a possible campaign.');
      return FB.T('Take the campaign vow before the gathering ends. Freeholders and greater ranks may serve.');
    },
    /* Protected guard: a religious demand to answer, or a gathering in
       preparation the player has not pledged to, with a camp to join. */
    show: function (s) {
      const campaign = s.greatHolyWar;
      const pledge = s.player.greatHolyWar;
      if (FB.holyWarCausePlayerOptions(s).length) return true;
      return !!(campaign && campaign.phase === 'preparation' &&
        (!pledge || pledge.campaignId !== campaign.id) &&
        FB.playerGreatHolyWarJoinCamp(s));
    },
    run: function () {
      if (FB.ui && FB.ui.showGreatHolyWarJoin) FB.ui.showGreatHolyWarJoin();
    } },
  { id: 'great_holy_war_status', opensChoices:true, noConsume: true,
    desc: function (s) {
      const campaign = s.greatHolyWar;
      return campaign && campaign.phase === 'preparation'
        ? FB.T('Review the camps, target, and time remaining before the banners march.')
        : FB.T('Review coalition strength, resolve, occupations, vows, contribution, and claim standing.');
    },
    guard: function (s) { return !!s.greatHolyWar; },
    run: function () {
      if (FB.ui && FB.ui.showGreatHolyWarPanel) FB.ui.showGreatHolyWarPanel();
    } },
  { id: 'renew_great_holy_war_vow', opensChoices:true, noConsume: true,
    desc: function () {
      return FB.T('Keep your dynasty’s contribution and territorial eligibility under its new leader.');
    },
    /* Protected guard: an inherited pledge awaiting renewal. */
    show: function (s) {
      const pledge = s.player.greatHolyWar;
      return !!(s.greatHolyWar && pledge && pledge.renewalRequired);
    },
    run: function () {
      if (FB.ui && FB.ui.showGreatHolyWarRenewal) FB.ui.showGreatHolyWarRenewal();
    } },
  { id: 'withdraw_great_holy_war', opensChoices:true, noConsume: true,
    desc: function (s) {
      const cost = FB.greatHolyWarWithdrawalCost
        ? FB.greatHolyWarWithdrawalCost(s)
        : { piety:100, prestige:50, inherited:false, broken:false };
      if (cost.inherited) {
        return FB.T('Decline the inherited vow without a personal penalty, but surrender territorial eligibility.');
      }
      return cost.broken
        ? FB.T('Break the unfinished vow for {piety} piety and {prestige} prestige.', {
          piety:cost.piety, prestige:cost.prestige
        })
        : FB.T('Withdraw after fulfilling the term for {piety} piety and {prestige} prestige.', {
          piety:cost.piety, prestige:cost.prestige
        });
    },
    /* Protected guard: a live pledge to the current campaign. */
    show: function (s) {
      const campaign = s.greatHolyWar, pledge = s.player.greatHolyWar;
      return !!(campaign && pledge && pledge.campaignId === campaign.id &&
        !pledge.withdrawn &&
        (campaign.phase === 'preparation' || campaign.phase === 'active'));
    },
    run: function () {
      if (FB.ui && FB.ui.showGreatHolyWarWithdraw) FB.ui.showGreatHolyWarWithdraw();
    } },
  { id: 'great_holy_war_settlement', opensChoices:true, noConsume: true,
    desc: function () {
      return FB.T('Take your seat in the settlement council or decide a final territorial grant.');
    },
    guard: function (s) {
      return !!(FB.greatHolyWarSettlementNeedsPlayer &&
        FB.greatHolyWarSettlementNeedsPlayer(s));
    },
    run: function () {
      if (FB.ui && FB.ui.showGreatHolyWarSettlement) {
        FB.ui.showGreatHolyWarSettlement();
      }
    } },
  { id: 'give_alms', automatableRecurring:true, requiresAdult:true,
    desc:function (s) { return FB.T('Bread and coin for the poor at the {temple} gate.', { temple:FB.templeWord(me(s).religion) }); } },
  { id: 'begin_plot', opensChoices:true, noConsume: true, requiresAdult:true,
    /* Guard: no plot is already under way. */
    show: function (s) { return !s.player.plot; },
    run: function (s) { if (FB.ui && FB.ui.showPlots) FB.ui.showPlots(); } },
  { id: 'intrigue_assets', opensChoices:true, noConsume: true,
    /* Guard: a hostile scheme, captive or leverage exists to review. */
    show: function (s) { return !!(FB.intrigueAssetsAvailable &&
      FB.intrigueAssetsAvailable(s)); },
    run: function () {
      if (FB.ui && FB.ui.showIntrigueAssets) FB.ui.showIntrigueAssets();
    } },
  /* Its chance, branches, training and news are the deedRoutines record. */
  { id: 'mediate', automatableRecurring:true, requiresAdult:true },
  { id: 'swear_friend', requiresAdult:true,
    desc: function (s) {
      const f = FB.getRole(s, 'friend', false);
      return f
        ? FB.T('Bind {name} to your house by oath — for life.', { name: f.name })
        : FB.T('Bind your friend to your house by oath — for life.');
    },
    /* Guard: a friend exists to swear the oath with. */
    show: function (s) { return !!FB.getRole(s, 'friend', false); } },
  { id: 'send_envoy', opensChoices:true, noConsume: true,
    guard: rulesRealmGuard,
    can: function (s) {
      return s.player.gold >= 10 ? true :
        FB.T('An envoy without {money:10} in gifts insults his host.');
    },
    run: function (s) { if (FB.ui && FB.ui.showEnvoys) FB.ui.showEnvoys(); } },
  { id: 'foreign_policy', opensChoices:true, noConsume: true,
    guard: rulesRealmGuard,
    run: function () { if (FB.ui && FB.ui.showForeignPolicy) FB.ui.showForeignPolicy(); } },

  { id: 'better_household', opensChoices:true, noConsume: true,
    inUse: function (s) {
      const standards = s.player.householdStandards || {};
      return !!FB.householdShortfallFirst(s) || Object.keys(standards).some(function (id) {
        return standards[id] > 0;
      });
    },
    /* Guard: a child keeps only what the household already maintains, and
       the sheet needs a standard or property left to offer. */
    can: function (s) {
      if (!adult(s)) {
        if (FB.householdShortfallFirst(s)) return true;
        FB.ensureHouseholdStandards(s);
        for (const id of FB.householdStandardIds()) {
          if (FB.householdStandardLevel(s, id) > 0) return true;
        }
        return adultDeedReason();
      }
      return ((FBDATA.householdStandards && FB.householdStandardIds().length) ||
        FB.holdingAvailable(s).length) ? true : 'Nothing suitable for your station remains.';
    },
    run: function (s) {
      if (FB.ui && FB.ui.showHousehold) FB.ui.showHousehold();
      else if (FB.ui && FB.ui.showHoldings) FB.ui.showHoldings();
    } },

  { id: 'livelihoods', opensChoices:true, noConsume: true,
    desc: function (s) {
      return FB.station.isLanded(s.player, s)
        ? 'Manage household occupations, apprenticeships, workers, and family businesses.'
        : 'Choose occupations, arrange apprenticeships, staff shops, and grow family businesses.';
    },
    /* Guard: someone can work: an adult player, another household member or
       an enterprise. Data visibility also decides who may found enterprises
       (FB.enterprisesOffered), so this stays apart from it. */
    show: function (s) {
      return adult(s) || FB.householdMembers(s).length > 1 ||
        FB.enterpriseList(s).length > 0;
    },
    inUse: function (s) { return (s.player.enterprises || []).length > 0; },
    run: function () { if (FB.ui && FB.ui.showLivelihoods) FB.ui.showLivelihoods(); } },

  { id: 'petition_monopoly',
    noConsume:true, deferCooldown:true,
    desc: function (s) {
      if (s.player.guildMonopolies && s.player.guildMonopolies.incoming && s.player.guildMonopolies.incoming.lawId)
        return FB.T('Review the linked guild operating law and its original grantor.');
      if (FB.industryLaws.grantList(s).length)
        return FB.T('Review paid guild operating rights, non-member licenses and exemptions from the actual county ruler.');
      const status = FB.guildMonopolyPetitionStatus(s, true);
      if (!status.ready) return status.reason;
      return FB.T(
        'Ask {grantor} for a {years}-year monopoly: +{enterprise}% matching enterprise profit. Pay {money:25} or rely on Diplomacy.',
        {
          grantor:status.grantor.rulerName,
          years:status.terms.years,
          enterprise:Math.round(status.terms.enterpriseBonus * 100)
        });
    },
    /* Guard: the player is guildmaster of a trade a monopoly can cover. */
    show: function (s) { return !!FB.guildMonopolyCareer(s); },
    can: function (s) {
      if (s.player.guildMonopolies && s.player.guildMonopolies.incoming && s.player.guildMonopolies.incoming.lawId) return true;
      if (FB.industryLaws.grantList(s).length) return true;
      const status = FB.guildMonopolyPetitionStatus(s, true);
      return status.ready ? true : status.reason;
    },
    run: function (s) {
      if (FB.ui && FB.ui.showGuildMonopolyPetition) {
        FB.ui.showGuildMonopolyPetition();
      }
    } },

  { id:'review_serf_tenure', opensChoices:true, noConsume:true,
    desc:function () {
      return FB.T(
        'Review your station, home, current lord, and lawful routes to freedom.');
    },
    // A colonus reviews the registered estate instead.
    guard:function (s) {
      return !!(FB.activeSerfTenure && FB.activeSerfTenure(s)) && !FB.colonateTenure(s);
    },
    run:function () {
      if (FB.ui && FB.ui.showRankDetails) FB.ui.showRankDetails();
    } },

  { id:FB.colonateReviewDeed().handler, opensChoices:true, noConsume:true,
    desc:function () {
      return FB.T('Review your registered estate, possessor, obligations and routes to release.');
    },
    guard:function (s) { return !!FB.colonateTenure(s); },
    run:function () {
      if (FB.ui && FB.ui.showRankDetails) FB.ui.showRankDetails();
    } },

  { id:'household_service', opensChoices:true, noConsume:true,
    uiLabel:function (s) {
      const r = FB.householdServiceRecord(s);
      return r && r.status !== 'ended' ? FB.T('Review household service…') : FB.T('Offer household service…');
    },
    /* Guard: an unlanded household serves; an unfinished appointment does
       not keep the sheet open to a landed one. */
    show:function (s) { return !FB.station.isLanded(s.player, s); },
    inUse:function (s) {
      const r = FB.householdServiceRecord(s);
      return !!r && r.status !== 'ended';
    },
    run:function (s) {
      if (FB.ui && FB.ui.showHouseholdService) FB.ui.showHouseholdService();
    } },

  { id: 'buy_land', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function (s) {
      return FB.T('{money:gold} per plot. Land held together in one settlement is more productive.',
        { gold: FB.landPlotCost(s) });
    },
    // A household whose rise path counts herds instead of plots buys no plots.
    guard: function (s) { return !FB.riseHerds.replacesPlots(s); },
    run: function () {
      if (FB.ui && FB.ui.showLandMarket) FB.ui.showLandMarket();
    } },
  /* These rank launchers deliberately have zero catalogue cooldown. The
     on-demand sheet owns attempt eligibility and displays the real cooldown. */
  { id:'seek_station', opensChoices:true, noConsume:true,
    desc:function (s) {
      return FB.risePaths.step(s) ? FB.T('Review the next rank, every way to reach it and what is still needed.') :
        FB.T('Review civic means, completed service and live mandates for the next station.');
    },
    /* The sheet needs a next rank reached by Standing recognition. Data keeps
       out a landless head of a following, or a person with a rank of their
       own held without land: they rise by winning or being granted land. */
    guard:function (s) { return FB.risePaths.offersRecognition(s) && FB.station.next(s.player, s) !== null; },
    can:function (s) { return FB.standingElevationBar(s) || true; },
    run:function () { FB.ui.showRankElevation('standing'); } },
  { id: 'declare_manor', opensChoices:true, noConsume:true,
    uiLabel:pathLabel(function () { return '🏡 ' + FB.T('Have your land recognized'); }),
    desc: function (s) {
      const names = FB.risePaths.names(s);
      return names ? FB.T('Review recognition from {from} to {to}.', { from:names[1], to:names[2] })
        : FB.T('Review recognition from Freeholder to Gentry.');
    },
    run: function () {
      if (FB.ui && FB.ui.showRankElevation) {
        FB.ui.showRankElevation('manor');
      }
    } },
  { id:'found_settlement', opensChoices:true, noConsume:true, deferCooldown:true,
    desc:function () { return FB.T('Fund a hereditary settlement, or review your charter.'); },
    // A founding under way keeps its charter in reach.
    inUse:function (s) { return !!FB.activeSettlementFounding(s); },
    run:function () { FB.ui.showSettlementFounding(); } },
  { id: 'petition_barony', opensChoices:true, noConsume:true,
    deferCooldown:true,
    uiLabel:pathLabel(function () { return '📜 ' + FB.T('Ask your lord for a settlement'); }),
    desc: function (s) {
      const names = FB.risePaths.names(s);
      return names ? FB.T('Review a petition to rise from {from} to {to}.', { from:names[2], to:names[3] })
        : FB.T('Review a petition from Gentry to {Term:baron}.');
    },
    run: function () {
      if (FB.ui && FB.ui.showRankElevation) {
        FB.ui.showRankElevation('barony');
      }
    } },

  { id:'review_industry_hearings', opensChoices:true, noConsume:true,
    desc:function () { return FB.T('Inspect saved operating-law hearings, change an eligible ballot or settle an interrupted hearing.'); },
    // Folded history keeps the review reachable after every retained hearing has been summarized.
    guard:function (s) { return !!(s.industryLaws && s.industryLaws.votes && s.industryLaws.votes.length) ||
      !!(FB.industryLaws && FB.industryLaws.hasHistory(s)); },
    run:function () { if (FB.ui && FB.ui.showIndustryHearings) FB.ui.showIndustryHearings(); }
  },
  { id: 'bring_council_motion', opensChoices:true, readinessAlert:true,
    noConsume:true,
    desc: function (s) {
      if (s.industryLaws && (s.industryLaws.votes || []).some(function (v) { return v.consumer === 'town'; }))
        return FB.T('Review local ordinances and operating-law hearings, ballots and decisions.');
      const status = FB.localCouncilMotionStatus(s);
      return status.ready
        ? FB.T('Put one local ordinance to a seeded vote. Current chance: {chance}%.', {
          chance:Math.round(status.chance * 100)
        }) : status.reason;
    },
    // A council seat or a town operating-law hearing to review.
    guard: function (s) { return !!FB.localCouncilOf(s) || townHearings(s); },
    can: function (s) {
      if (s.industryLaws && (s.industryLaws.votes || []).some(function (v) { return v.consumer === 'town'; })) return true;
      const status = FB.localCouncilMotionStatus(s);
      return status.ready ? true : status.reason;
    },
    statusReadyTurn: function (s) {
      const seat = s.player.localCouncil;
      const readyTurn = seat && Number(seat.nextMotionTurn);
      return isFinite(readyTurn) ? readyTurn : null;
    },
    run: function () {
      if (FB.ui && FB.ui.showLocalCouncilMotion) {
        FB.ui.showLocalCouncilMotion();
      }
    } },

  { id: 'seek_castellany', opensChoices:true,
    noConsume:true,
    desc: function (s) {
      const status = FB.castellanAppointmentStatus(s, 'term');
      return status.visible
        ? FB.T('Petition for a ten-year or life appointment over the castle at {county}.', {
          county:status.provinceName
        }) : FB.T('Seek delegated command of the local castle.');
    },
    guard: function (s) { return FB.castellanAppointmentStatus(s, 'term').visible; },
    can: function (s) {
      const status = FB.castellanAppointmentStatus(s, 'term');
      return status.ready ? true : status.reason;
    },
    run: function () {
      if (FB.ui && FB.ui.showCastellanPetition) FB.ui.showCastellanPetition();
    } },

  { id: 'renew_castellany',
    desc: function (s) {
      const status = FB.castellanRenewalStatus(s);
      return status.ready
        ? FB.T('Ask for another ten years. Current chance: {chance}%.', {
          chance:Math.round(status.chance * 100)
        }) : status.reason;
    } },
  /* The castellan petitions and the field command run from their deed
     routines' operations, which hold their protected guards. */
  { id: 'resign_castellany',
    desc: function () { return FB.T('Lay down the castle keys and return the household to the gentry.'); } },

  { id: 'seek_field_command',
    desc: function (s) {
      const status = FB.militaryCommandStatus(s);
      const patron = status.patronRealmId && s.realms[status.patronRealmId];
      const ruler = patron && patron.ruler ? patron.ruler.name : FB.T('your ruler');
      const names = FB.risePaths.names(s);
      return names
        ? FB.T('Lead a contingent for {ruler}. Win a real field battle before the host disperses and earn the rank of {rank} in your own lifetime.', {
          ruler:ruler, rank:names[3] })
        : FB.T('Lead a contingent for {ruler}. Win a real field battle before the host disperses and earn a barony in your own lifetime.', {
          ruler:ruler
        });
    } },

  { id: 'hold_court',
    // A travelling court hears the people of the county where it stays.
    eventContext: function (s) {
      const host = s.player.travel ? null : FB.courtTravel.host(s);
      return host ? { locationId:host } : {};
    },
    guard: holdsLandGuard },
  { id: 'squeeze_taxes', automatableRecurring:true, requiresAdult:true,
    guard: holdsLandGuard },
  { id: 'grant_monopoly', opensChoices:true, noConsume: true,
    desc: function (s) {
      if (s.player.guildMonopolies && s.player.guildMonopolies.outgoing && s.player.guildMonopolies.outgoing.lawId)
        return FB.T('Review or revoke the linked guild operating law. Revocation ends future restrictions without a refund.');
      if (FB.industryLaws.grantList(s).length)
        return FB.T('Choose enforceable guild operating rights and the actual consideration from an existing local guildmaster.');
      const status = FB.guildMonopolyIssueStatus(s);
      if (!status.ready) return status.reason;
      return FB.T(
        'Grant one local Craft or Trade monopoly for {years} years: receive {money:fee}, gain +{tax}% tax, and change popular opinion by {opinion}.',
        {
          years:status.terms.years,
          fee:status.terms.rulerFee,
          tax:Math.round(status.terms.taxBonus * 100),
          opinion:status.terms.popularOpinion > 0
            ? '+' + status.terms.popularOpinion : status.terms.popularOpinion
        });
    },
    guard: holdsLandGuard,
    can: function (s) {
      if (s.player.guildMonopolies && s.player.guildMonopolies.outgoing && s.player.guildMonopolies.outgoing.lawId) return true;
      if (FB.industryLaws.grantList(s).length) return true;
      const status = FB.guildMonopolyIssueStatus(s);
      return status.ready ? true : status.reason;
    },
    run: function () {
      if (FB.ui && FB.ui.showGuildMonopolyGrant) FB.ui.showGuildMonopolyGrant();
    } },
  { id: 'build', opensChoices:true, noConsume: true,
    desc: function (s) {
      return s.player.flags.mason_visit ? 'The master mason waits — a quarter off your next work.'
        : 'Mills, walls, markets — stone outlasts silver.';
    },
    guard: function (s) { return FB.buildingCounties(s).length > 0; },
    can: function (s) {
      for (const pid of FB.buildingCounties(s)) if (FB.anyBuildable(s, pid)) return true;
      return 'Nothing more can be raised in your lands.';
    },
    run: function (s) { if (FB.ui && FB.ui.showBuildings) FB.ui.showBuildings(); } },
  { id: 'bishopric', opensChoices:true, noConsume: true,
    run: function () {
      if (FB.ui && FB.ui.showBishopric) FB.ui.showBishopric();
    } },
  { id:'abbeys', opensChoices:true, noConsume:true,
    run:function () { if (FB.ui && FB.ui.showAbbeys) FB.ui.showAbbeys(); } },
  { id: 'visit_diocese', opensChoices:true },
  { id: 'ecclesiastical_court', opensChoices:true },
  { id: 'convene_synod',
    /* Protected guard: one gathering per synodal interval, a dynamic readiness. */
    statusReadyTurn: synodalDeedReadyTurn,
    can: function (s) {
      const ready = synodalDeedReadyTurn(s);
      return ready !== null && s.turn < ready ? FB.T('Ready in {days} days.',{days:ready - s.turn}) : true;
    },
    routineEventContext: function (s, routine) {
      return synodalRoutine(routine) ? FB.religiousCases.synodalGathering(s, routine.costs) : {};
    } },
  { id: 'extraordinary_tithe' },
  { id: 'adopt_tech', opensChoices:true, noConsume: true,
    desc: function (s) {
      const rid = FB.techRealmId(s);
      const realm = s.realms[rid];
      const record = FB.realmTechRecord(s, rid);
      return FB.T('{realm}: {completed} completed · {active}/{slots} active research.', {
        realm:realm ? realm.name : FB.T('Your nation'),
        completed:record.completed.length,
        active:record.active.length,
        slots:FB.techSlotCount(s, rid)
      });
    },
    /* Freeholders and gentry read the catalogue; sovereigns direct national
       research and landed vassals advocate projects at court. Data offers it
       to free people (FB.techUiRelevant). */
    run: function (s) { if (FB.ui && FB.ui.showTech) FB.ui.showTech(); } },
  { id: 'hold_feast',
    desc: function (s) {
      return FB.faithValue(s, me(s).religion, 'feastDescription').value
        ? FB.faithDataText(s, s.player.charId, me(s).religion, 'feastDescription', {})
        : FB.T('Meat, mead, and politics.');
    } },
  { id:'county_challenge', opensChoices:true, noConsume:true, deferCooldown:true,
    desc:function () { return FB.T('Review a county challenge and the superior’s position.'); },
    // A challenge is mounted from a settlement held directly (FB.landedBaron).
    guard:function (s) { return FB.directSettlements(s).length > 0; },
    run:function () { FB.ui.showCountyProgression(); } },
  { id:'county_recognition', opensChoices:true, noConsume:true, deferCooldown:true,
    desc:function () { return FB.T('Ask your superior to recognize a disputed county.'); },
    // A superior to ask and a disputed county the player holds.
    guard:function (s) { return liegeRealmGuard(s) && Object.keys(s.settlementLordships.disputedCounties || {}).some(function (pid) { return FB.settlementCountyHolder(s, pid) === 'player'; }); },
    run:function () { FB.ui.showCountyProgression(); } },
  { id: 'petition_liege', opensChoices:true, noConsume:true,
    deferCooldown:true,
    desc: function (s) {
      const liege = s.player.liege && s.realms[s.player.liege];
      if (FB.landlessCountyRoute(s)) return FB.T('Ask a higher ruler for a county.');
      if (FB.station.isBaron(s.player, s)) {
        const names = FB.risePaths.names(s);
        return names ? FB.T('Review a petition to rise from {from} to {to}.', { from:names[3], to:FB.titleWordFor(s, 4) })
          : FB.T('Review a petition from {Term:baron} to Count.');
      }
      if (FB.station.rulesRealm(s.player, s) && liege && liege.alive && !FB.realmRank.isRoyal(liege, s)) {
        return FB.T('Ask for greater lands. Only the crown can raise you to {term:duke}.');
      }
      return FB.T('Ask for greater lands and higher style.');
    },
    /* Data offers it on a landless county route, or to a landed lord below
       the crown who is a baron or has a liege; a settlement lord on a path
       may live where a county needs recognition instead. */
    can: function (s) {
      if (FB.station.isBaron(s.player, s) || FB.landlessCountyRoute(s)) return true;
      const B = FBDATA.balance, days = FB.countyPetitionDays();
      const last = s.player.cooldowns && s.player.cooldowns.petition_liege;
      if (last !== undefined && s.turn - last < days) {
        return FB.T('Ready in {days} days.', { days:days - (s.turn - last) });
      }
      const standing = FB.standingOf(s, {
        kind:'realm', id:s.player.liege
      });
      if (standing < B.countyOpinion) return FB.T(
        'Your Standing with your {term:liege} must be {needed} or more (now {current}).',
        { needed:B.countyOpinion, current:Math.round(standing) });
      if (s.player.prestige < B.countyPrestige) return FB.T(
        'You need at least {needed} prestige (now {current}).',
        { needed:B.countyPrestige, current:Math.round(s.player.prestige) });
      if (FB.station.rulesRealm(s.player, s) && !FB.liegeGrantCandidates(s).length) {
        return FB.T('Your {term:liege} holds no adjoining land in his gift.');
      }
      return true;
    },
    statusReadyTurn: function (s) {
      if (FB.station.isBaron(s.player, s) || FB.landlessCountyRoute(s)) return null;
      const last = s.player.cooldowns && s.player.cooldowns.petition_liege;
      return last === undefined
        ? null : last + FB.countyPetitionDays();
    },
    run: function (s) {
      if (FB.station.isBaron(s.player, s) || FB.landlessCountyRoute(s)) {
        if (FB.ui && FB.ui.showRankElevation) {
          FB.ui.showCountyProgression();
        }
        return;
      }
      s.player.cooldowns = s.player.cooldowns || {};
      s.player.cooldowns.petition_liege = s.turn;
      FB.queueEvent(s, 'title_request', {});
      if (FB.noteDeedCompleted) FB.noteDeedCompleted(s, 'petition_liege');
      if (FB.game && FB.game.passDay) FB.game.passDay({ skipFocus:true });
    } },
  { id: 'claim_higher_title', opensChoices:true, noConsume:true,
    desc: function () {
      return FB.T('Review the next supported noble dignity.');
    },
    guard: rulesRealmGuard,
    run: function () {
      if (FB.ui && FB.ui.showRankElevation) {
        FB.ui.showRankElevation('higher');
      }
    } },
  { id: 'petition_county', opensChoices:true, noConsume: true,
    desc: function (s) {
      return FB.T('Ask the {term:liege} to strip a disgraced neighbor and invest you with his county. Service in the {term:liege}’s wars: {service}.',
        { service: s.player.warService || 0 });
    },
    guard: liegeRealmGuard,
    can: function (s) {
      const B = FBDATA.balance;
      const standing = FB.standingOf(s, {
        kind:'realm', id:s.player.liege
      });
      if (standing < B.petitionLiegeOp) {
        return FB.T('Your Standing with your {term:liege} must be {needed} or more (now {current}).', {
          needed: B.petitionLiegeOp,
          current: Math.round(standing)
        });
      }
      if (s.player.prestige < B.petitionPrestige) {
        return FB.T('You need at least {needed} prestige (now {current}).', {
          needed: B.petitionPrestige, current: Math.round(s.player.prestige)
        });
      }
      if ((s.player.warService || 0) < B.petitionService) {
        return FB.T('You must first bleed in your {term:liege}’s wars (service {needed}+, now {current}).', {
          needed: B.petitionService, current: s.player.warService || 0
        });
      }
      return true;
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showPetitionCounty) {
        FB.ui.showPetitionCounty(options && options.returnContext);
      }
    } },
  { id: 'buy_county', opensChoices:true, noConsume: true,
    guard: liegeRealmGuard,
    run: function (s, options) {
      if (FB.ui && FB.ui.showBuyCounty) {
        FB.ui.showBuyCounty(options && options.returnContext);
      }
    } },
  { id: 'settle_waste', opensChoices:true, noConsume: true,
    // Empty land must border the demesne.
    guard: function (s) {
      return FB.station.rulesRealm(s.player, s) && FB.wastelandCandidates(s).length > 0;
    },
    can: function (s) {
      const B = FBDATA.balance;
      if (!FB.wastelandCandidates(s).length) return FB.T(
        'No empty land borders your demesne.');
      if (s.player.gold < B.settleGold) return FB.T(
        'You need at least {money:needed} (now {money:current}).',
        { needed: B.settleGold, current: Math.floor(s.player.gold) });
      if (s.player.prestige < B.settlePrestige) return FB.T(
        'You need at least {needed} prestige (now {current}).',
        { needed: B.settlePrestige, current: Math.round(s.player.prestige) });
      return true;
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showSettleWaste) {
        FB.ui.showSettleWaste(options && options.returnContext);
      }
    } },
  { id: 'muster_host', opensChoices:true, noConsume:true,
    desc: function (s) {
      return FB.T('Choose county troop amounts, gather at your rally point or raise separate hosts, and review field costs before mustering.');
    },
    // A war of the player's own or a great holy war host to muster for.
    guard: function (s) {
      return !!s.player.war || !!(FB.playerGreatHolyWarHostActive &&
        FB.playerGreatHolyWarHostActive(s));
    },
    can: function (s) {
      const down = (s.armyDown || {})['player'];
      const rearmDays = FBDATA.balance.armyRearmDays;
      if (down !== undefined && s.turn - down < rearmDays) {
        return FB.T('The host needs {days} more days before it can muster again.', {
          days:rearmDays - (s.turn - down)
        });
      }
      let preview = FB.playerMusterPreview ? FB.playerMusterPreview(s) : null;
      // The sheet must remain reachable when the saved call is zero or too small.
      if (preview && !preview.canRaise && FB.playerMusterSelectionQuote) {
        const full = FB.playerMusterSelectionQuote(s, null, 'gather');
        if (full && full.valid) preview = Object.assign({}, preview, { canRaise:true });
      }
      if (preview && preview.territory && !preview.territory.rally) {
        return FB.T('Recruitment blocked: no eligible rally county.');
      }
      if (preview && !preview.canRaise) {
        return FB.T('At least {minimum} men must answer before a field host can form; only {men} are available. Hire mercenaries before mustering again.', {
          minimum:preview.minimum, men:preview.men
        });
      }
      return true;
    },
    statusReadyTurn: function (s) {
      const down = (s.armyDown || {})['player'];
      const configured = FBDATA.balance.armyRearmDays;
      return down === undefined ? null : down +
        (configured === undefined ? 60 : configured);
    },
    run: function (s) { if (FB.ui.showMusterPlan) FB.ui.showMusterPlan(); } },
  { id: 'demuster_host',
    desc: function (s) {
      const prev = FB.demusterPreview ? FB.demusterPreview(s) : null;
      if (!prev) return FB.T('Send the field host home.');
      const days = FBDATA.balance.armyRearmDays || 60;
      if (prev.where === 'own') {
        return FB.T('Send the host home where it stands. On your own land every man returns to the rolls — {men} preserved for the next muster, which must wait {days} days.',
          { men: prev.men, days: days });
      }
      if (prev.where === 'realm') {
        return FB.T('Send the host home where it stands. On your realm’s land only {pct}% return to the rolls — {men} preserved; the next muster must wait {days} days.',
          { men: prev.men, pct: Math.round(prev.frac * 100), days: days });
      }
      return FB.T('Send the host home where it stands. On foreign soil the host scatters — no men return to the rolls, and the next muster must wait {days} days.',
        { days: days });
    } },
  /* De-mustering and hiring a company run from their deed routines'
     operations, which hold their protected guards. */
  { id: 'hire_mercs', automatableRecurring:true,
    desc: function (s) {
      const w = s.player.war;
      const n = (w && w.mercCos) || 0;
      return FB.renderMessage(FB.msg('fx.action.mercenary_desc', {
        forms: {
          select: 'value', param: 'hasCompanies', cases: {
            none: '~150 spears: {money:15} now, {money:upkeep} a season while the host is raised.',
            some: {
              select: 'plural', param: 'count', cases: {
                one: '~150 spears: {money:15} now, {money:upkeep} a season while the host is raised. ({count} company under your banner)',
                other: '~150 spears: {money:15} now, {money:upkeep} a season while the host is raised. ({count} companies under your banner)'
              }
            },
            other: '~150 spears: {money:15} now, {money:upkeep} a season while the host is raised.'
          }
        }
      }, {
        hasCompanies: n ? 'some' : 'none', count: n,
        upkeep:FBDATA.balance.hostLogisticsMercenaryCompany === undefined
          ? 4 : FBDATA.balance.hostLogisticsMercenaryCompany
      }),
      { state: s, viewer: s.player.charId });
    } },
  { id: 'declare_war', opensChoices:true, noConsume: true, requiresAdult:true,
    // War needs land to fight from or a right to restore.
    guard: function (s) {
      const me = s.chars[s.player.charId];
      return FB.station.isLanded(s.player, s) || !!(me && me.restorationRight);
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showWarTargets) {
        FB.ui.showWarTargets(null, options && options.returnContext);
      }
    } },
  { id: 'raid_expedition', opensChoices:true, noConsume: true,
    desc: function () {
      return FB.T('Cross border or sea to plunder foreign wealth, livestock, goods, and thralls without a formal war.');
    },
    // Raid origins exist only for a household with a raiding tradition.
    guard: function (s) {
      return FB.canOrganizeRaid ? FB.canOrganizeRaid(s) :
        (FB.canRaid ? FB.canRaid(s) : false);
    },
    can: function (s) {
      if (s.player.flags && s.player.flags.in_prison) return FB.T('You are imprisoned.');
      if (FB.raidMuster && FB.raidMuster(s) <= 0) {
        return FB.T(
          'Too few people in your lands follow the reformed raiding tradition to muster a host. Spread your culture through a settlement project first.');
      }
      if (s.player.raidCooldownUntil && s.player.raidCooldownUntil > s.turn) {
        return FB.T('Your raiders are resting ({days} days remain).', {
          days: Math.max(1, s.player.raidCooldownUntil - s.turn)
        });
      }
      /* Route discovery belongs to the picker. Running it from Deed status
         makes every exact panel refresh pay for raid targeting and can leave
         the retained button stale until that work is requested elsewhere.
         The picker already presents an exact empty state when nothing is in
         reach. */
      return true;
    },
    statusReadyTurn: function (s) {
      return Number(s.player.raidCooldownUntil) || null;
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showRaidTargets) {
        FB.ui.showRaidTargets(options && options.returnContext);
      }
    } },
  { id: 'abandon_claim', noConsume: true,
    desc: function (s) {
      const claim = FB.fabricatedClaimOf(s);
      const pr = claim && FB.world.byId[claim.pid];
      return pr ? FB.T('Renounce your claim to {province}.',
        { province: pr.name }) : FB.T('Renounce the claim.');
    } },
  { id: 'declare_independence', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function (s) {
      const lg = s.realms[s.player.liege];
      return lg
        ? FB.T('Renounce {liege} and raise your own banner — it means war.', { liege: lg.name })
        : FB.T('Renounce your {term:liege} and raise your own banner — it means war.');
    },
    guard: liegeLandGuard,
    // A truce or a war with the sovereign; data then asks for prestige.
    can: function (s) {
      const sovereign = FB.topRealm(s, s.player.liege);
      if (FB.truceExpiry(s, 'player', sovereign)) return FB.truceText(s, 'player', sovereign);
      if (sovereign && FB.ordinaryWarBetween(s, 'player', sovereign)) return activeWarReason(s, sovereign);
      return true;
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showIndependence) {
        FB.ui.showIndependence(options && options.returnContext);
      }
    } },
  { id: 'pay_homage', opensChoices:true, noConsume: true,
    guard: liegeLandGuard,
    run: function (s, options) {
      if (FB.ui && FB.ui.showHomage) {
        FB.ui.showHomage(options && options.returnContext);
      }
    } },
  { id: 'appeal_lord', opensChoices:true, noConsume: true,
    // A higher lord above the liege to appeal to.
    guard: function (s) {
      return liegeRealmGuard(s) && FB.liegeChain(s, s.player.liege).length >= 2;
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showAppeal) {
        FB.ui.showAppeal(options && options.returnContext);
      }
    } },
  { id: 'swear_fealty', opensChoices:true, noConsume: true,
    // Counties to offer with the sword.
    guard: function (s) { return FB.station.holdsCounty(s.player, s) && !!(s.player.provs && s.player.provs.length); },
    can: function (s) { return FB.fealtyBar(s) || true; },
    run: function (s, options) {
      if (FB.ui && FB.ui.showFealty) {
        FB.ui.showFealty(options && options.returnContext);
      }
    } },
  { id: 'grant_land', opensChoices:true, noConsume: true,
    // A living realm with a county or a settlement site it can spare.
    guard: function (s) {
      if (!s.realms.player || !s.realms.player.alive) return false;
      return (s.player.provs && s.player.provs.length >= 2) ||
        FB.playerSettlementGrantSites(s).length > 0;
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showGrantLand) {
        FB.ui.showGrantLand(options && options.returnContext);
      }
    } },
  { id: 'demand_taxes', automatableRecurring:true, requiresAdult:true,
    desc: function (s) { return FB.T('Demand extraordinary taxes from eligible {term:vassal.other}. Their Standing falls by 15. During a fiscal crisis, their directly held counties also lose 10 Popular support for one year; repeated extraction refreshes this penalty.'); } },
  { id: 'revoke_county', opensChoices:true, noConsume: true,
    guard: vassalsGuard,
    can: function (s) {
      if (FB.fiscalRestriction && FB.fiscalRestriction(s)) return FB.fiscalRestriction(s);
      if (FB.councilNeedsConsent && FB.councilNeedsConsent(s)) {
        return FB.T('Your council will not suffer it — {term:crown_authority} is too weak ({authority}/100). Win their support, or let the crown’s rights mend with time.',
          { authority: Math.round(FB.effectiveCrownAuthority(s)) });
      }
      return true;
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showRevoke) {
        FB.ui.showRevoke(options && options.returnContext);
      }
    } },
  { id: 'governance', opensChoices:true, noConsume: true,
    run: function () {
      if (FB.ui && FB.ui.showGovernance) FB.ui.showGovernance();
    } },
  { id: 'the_estates', opensChoices:true, noConsume: true,
    compatibilityAlias:true,
    run: function (s) { if (FB.ui && FB.ui.showParliament) FB.ui.showParliament(); } },
  { id: 'coin_credit', opensChoices:true, noConsume: true, requiresAdult:true,
    desc: function () {
      return FB.T('Prices, reliable income, loans, pledged property, and trade ventures.');
    },
    /* Guard: the finance ledger has something to show (free status, debt,
       loans, loan offers or army supply sales); its read prepares the
       economy record, so it stays with the finance owner. */
    show: function (s) { return FB.financeUiRelevant(s); },
    run: function () { if (FB.ui && FB.ui.showFinance) FB.ui.showFinance(); } },
  { id: 'debase_coinage', opensChoices:true, noConsume: true,
    // A crown's own mint to debase.
    guard: function (s) { return FB.station.isRoyal(s.player, s); },
    can: function (s) {
      return FB.financeCanDebase(s) ? true :
        'The last debasement is still remembered. Five years must pass.';
    },
    statusReadyTurn: function (s) {
      const economy = s.economy;
      const configured = (FBDATA.balance &&
        FBDATA.balance.financeDebaseCooldown) || 1800;
      return !economy || economy.lastDebasementTurn === undefined ? null :
        economy.lastDebasementTurn + configured;
    },
    run: function (s, options) {
      if (FB.ui && FB.ui.showDebasement) {
        FB.ui.showDebasement(options && options.returnContext);
      }
    } },
  { id:'city_dealings', opensChoices:true, noConsume:true,
    run:function () { if (FB.ui && FB.ui.showLocalInstitutions) FB.ui.showLocalInstitutions('city'); } },
  { id:'offices_legitimacy', opensChoices:true, noConsume:true,
    run:function (s) { if (FB.systemEnabled(s, 'roman_offices') && FB.ui && FB.ui.showOffices) FB.ui.showOffices(); } },
  { id:'local_kingship', opensChoices:true, noConsume:true,
    run:function () { if (FB.ui && FB.ui.showLocalKingship) FB.ui.showLocalKingship(); } },
  { id:'elective_crown', opensChoices:true, noConsume:true,
    run:function (s) { if (!FB.ui) return;
      if (FB.governmentSelection.localRealm(s)) FB.ui.showLocalKingship();
      else if (FB.ui.showElectiveConversion) FB.ui.showElectiveConversion(); } },

  { id:'community_assembly', opensChoices:true, noConsume:true,
    run:function (s) { if (FB.ui && FB.ui.showCommunityAssembly) FB.ui.showCommunityAssembly(
      s.player.liege || s.holder && s.holder[s.player.provinceId]); } },
  { id:'mobile_coalition', opensChoices:true, noConsume:true,
    run:function (s) { if (FB.ui && FB.ui.showMobileFollowings) FB.ui.showMobileFollowings(); } },
  { id:'ecclesiastical_government', opensChoices:true, noConsume:true,
    // Protected guard: the sheet reviews an existing court, never a missing one.
    guard:function (s) { var rid = s.player.liege || s.holder[s.player.provinceId];
      return !!(rid && s.realms[rid] || FB.ecclesiasticalGovernment && FB.ecclesiasticalGovernment.localRealm(s)); },
    run:function (s) { FB.ui.showEcclesiasticalGovernment(FB.ecclesiasticalGovernment.localRealm(s) || s.player.liege || s.holder[s.player.provinceId]); } },
  { id:'civic_government', opensChoices:true, noConsume:true,
    run:function (s) { if (FB.ui && FB.ui.showCivicGovernment) FB.ui.showCivicGovernment(FB.civicGovernment.localRealm(s)); } },
  { id:'civic_constitution', opensChoices:true, noConsume:true,
    run:function (s) { FB.ui.showCivicConstitution(s.player.liege || s.holder[s.player.provinceId]); } },
  { id:'early_kingdom', opensChoices:true, noConsume:true,
    run:function () { FB.ui.showKingdom(); } },
  { id:'public_administration', opensChoices:true, noConsume:true,
    run:function (s) { if (FB.ui && FB.ui.showAdministration) FB.ui.showAdministration(); } },
  { id:'provincial_continuity', opensChoices:true, noConsume:true,
    run:function () { if (FB.ui && FB.ui.showProvincialContinuity) FB.ui.showProvincialContinuity(); } },
  { id:'church_dealings', opensChoices:true, noConsume:true,
    /* Protected guard: a see or congregation of the player's own faith to deal with. */
    show:function (s) { return !!FB.playerChurchInstitutions && FB.playerChurchInstitutions(s).length > 0; },
    run:function () { if (FB.ui && FB.ui.showLocalInstitutions) FB.ui.showLocalInstitutions('church'); } },
  { id:'religious_activities', opensChoices:true, noConsume:true,
    /* Protected guard: someone in the household who may take part. */
    show:function (s) {
      // The player is always the first candidate. Avoid enumerating every
      // possible household member when that first candidate already qualifies.
      return FB.religiousActivityVisible(s,s.player.charId) || FB.religiousActivityPeople(s).some(function (cid) {
        return cid !== s.player.charId && FB.religiousActivityVisible(s, cid);
      });
    },
    run:function () { FB.ui.showReligiousActivities(); } },
  { id:'religious_membership', opensChoices:true, noConsume:true,
    /* Protected guard: a religious institution the player belongs to or leads. */
    show:function (s) { return FB.hasPlayerReligiousInstitution(s); },
    run:function () { FB.ui.showReligiousInstitutions(); } },
  { id:'church_council', opensChoices:true, noConsume:true, requiresAdult:true,
    run:function () { if (FB.ui && FB.ui.showChurchCouncils) FB.ui.showChurchCouncils(); } },
  { id: 'royal_council', opensChoices:true, noConsume: true,
    compatibilityAlias:true,
    run: function (s) { if (FB.ui && FB.ui.showCouncil) FB.ui.showCouncil(); } }
  ];

  function actionHandlerMap(list, kind) {
    const out = {};
    for (const handler of list) {
      if (!handler || !handler.id || out[handler.id]) {
        throw new Error('Invalid ' + kind + ' handler catalogue.');
      }
      out[handler.id] = handler;
    }
    return out;
  }

  const FOCUS_HANDLER_BY_ID = actionHandlerMap(FOCUS_HANDLERS, 'focus');
  const DEED_HANDLER_BY_ID = actionHandlerMap(DEED_HANDLERS, 'deed');
  const FOCUS_BASELINE_IDS = FOCUS_HANDLERS.map(function (handler) {
    return handler.id;
  });
  const DEED_BASELINE_IDS = DEED_HANDLERS.map(function (handler) {
    return handler.id;
  });
  const DECLARATIVE_FOCUS_HANDLER = {
    id:'declarative_focus',
    show:function () { return false; },
    tick:function () {}
  };
  FOCUS_HANDLER_BY_ID.declarative_focus = DECLARATIVE_FOCUS_HANDLER;
  /* The private parts (show, tick and the like) a built-in focus's handler
     keeps beside its id, sorted; null for an unknown id. Pure; for review and
     tests, like FB.deeds.handlerParts. */
  FB.focusHandlerParts = function (id) {
    if (id === 'declarative_focus' || !actionOwn(FOCUS_HANDLER_BY_ID, id)) return null;
    return Object.keys(FOCUS_HANDLER_BY_ID[id]).filter(function (key) {
      return key !== 'id';
    }).sort();
  };
  const DECLARATIVE_DEED_HANDLER = {
    id:'declarative_deed',
    show:function () { return false; },
    run:function () { return false; }
  };
  DEED_HANDLER_BY_ID.declarative_deed = DECLARATIVE_DEED_HANDLER;

  /* Per-date action files (data/actions_<date>.js) each declare one
     FBDATA.datedActions table. They merge once, in load order, before the
     first catalogue: added records and routines join the shared tables, and
     variants append to the record they name, after its earlier variants. An
     empty table changes nothing. The catalogue validator then checks the
     merged records like any other. */
  const DATED_ACTION_FIELDS = { focuses:1, deeds:1, focusVariants:1, deedVariants:1,
    focusRoutines:1, deedRoutines:1, deedEvents:1 };
  function mergeDatedActions() {
    const dated = FBDATA.datedActions;
    if (dated === undefined) return;
    function fault(message) { throw new Error('Invalid dated actions: ' + message); }
    function plain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
    if (!plain(dated)) fault('FBDATA.datedActions must be an object keyed by date.');
    Object.keys(dated).forEach(function (date) {
      const table = dated[date], path = 'datedActions.' + date;
      if (!plain(table)) fault(path + ' must be an object.');
      Object.keys(table).forEach(function (key) {
        if (!Object.prototype.hasOwnProperty.call(DATED_ACTION_FIELDS, key)) fault(path + '.' + key + ' is not recognized.');
      });
      function addRecords(list, into, at) {
        if (list === undefined) return;
        if (!Array.isArray(list)) fault(at + ' must be an array.');
        list.forEach(function (record) { into.push(record); });
      }
      function addRows(rows, into, at) {
        if (rows === undefined) return;
        if (!plain(rows)) fault(at + ' must be an object keyed by id.');
        Object.keys(rows).forEach(function (id) {
          if (Object.prototype.hasOwnProperty.call(into, id)) fault(at + ' must not replace ' + id + '.');
          into[id] = rows[id];
        });
      }
      function addVariants(byId, records, at) {
        if (byId === undefined) return;
        if (!plain(byId)) fault(at + ' must be an object keyed by id.');
        Object.keys(byId).forEach(function (id) {
          const record = records.find(function (row) { return row && row.id === id; });
          if (!record) fault(at + ' names unknown id ' + id + '.');
          if (!Array.isArray(byId[id])) fault(at + '.' + id + ' must be an array.');
          if (!byId[id].length) return;
          record.variants = (Array.isArray(record.variants) ? record.variants : []).concat(byId[id]);
        });
      }
      addRecords(table.focuses, FBDATA.focuses, path + '.focuses');
      addRecords(table.deeds, FBDATA.deeds, path + '.deeds');
      addRows(table.focusRoutines, FBDATA.focusRoutines, path + '.focusRoutines');
      addRows(table.deedRoutines, FBDATA.deedRoutines, path + '.deedRoutines');
      addRows(table.deedEvents, FBDATA.deedEvents, path + '.deedEvents');
      addVariants(table.focusVariants, FBDATA.focuses, path + '.focusVariants');
      addVariants(table.deedVariants, FBDATA.deeds, path + '.deedVariants');
    });
  }
  mergeDatedActions();

  const FOCUS_CORE_LABELS = {};
  const DEED_CORE_LABELS = {};
  for (const definition of FBDATA.focuses) {
    FOCUS_CORE_LABELS[definition.id] = definition.label;
  }
  for (const definition of FBDATA.deeds) {
    DEED_CORE_LABELS[definition.id] = definition.label;
  }
  let focusById = {};
  let deedById = {};

  function actionRequirementIds(value) {
    if (value === undefined) return [];
    return Array.isArray(value) ? value : [value];
  }

  function actionOwn(value, key) {
    return Object.prototype.hasOwnProperty.call(value, key);
  }

  /* A display text: a non-empty string, or a forms selector record
     {forms:{select, param, cases}} whose cases are non-empty strings and
     include other. The selector reads a named value of the text's context. */
  function actionDisplayTextValid(value) {
    if (typeof value === 'string') return !!value.trim();
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).length !== 1) return false;
    const forms = value.forms;
    if (!forms || typeof forms !== 'object' || Array.isArray(forms) ||
        Object.keys(forms).sort().join() !== 'cases,param,select' ||
        (forms.select !== 'value' && forms.select !== 'plural') ||
        typeof forms.param !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*$/.test(forms.param) ||
        !forms.cases || typeof forms.cases !== 'object' || Array.isArray(forms.cases) ||
        Object.keys(forms.cases).length > 16) return false;
    const cases = Object.keys(forms.cases);
    return typeof forms.cases.other === 'string' && cases.every(function (key) {
      return typeof forms.cases[key] === 'string' && !!forms.cases[key].trim();
    });
  }

  /* Condition records share one vocabulary with action roles and context
     selectors (js/action_conditions.js). */
  function validateActionConditions(value, path, references, errors,
      requireReason) {
    FB.actionConditions.validate(value, path, references, errors, requireReason);
  }

  function validateActionTechRequirements(value, path, known, errors) {
    if (value === undefined) return;
    const ids = actionRequirementIds(value);
    if ((typeof value !== 'string' && !Array.isArray(value)) || ids.length > 64) {
      errors.push(path + ' must be one technology id or an array of up to 64 ids.');
      return;
    }
    const seen = {};
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (typeof id !== 'string' || !id) {
        errors.push(path + '[' + i + '] has an invalid technology id.');
      } else if (actionOwn(seen, id)) {
        errors.push(path + ' must not repeat ' + id + '.');
      } else if (!known || !actionOwn(known, id)) {
        errors.push(path + ' references unknown technology ' + id + '.');
      }
      seen[id] = 1;
    }
  }

  function validateDeclarativeResourceMap(value, path, errors, costs) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      errors.push(path + ' must be an object.');
      return;
    }
    const allowed = { gold:1, prestige:1, piety:1 };
    let useful = 0;
    for (const key in value) {
      if (!actionOwn(value, key)) continue;
      if (!actionOwn(allowed, key)) {
        errors.push(path + '.' + key + ' is not recognized.');
        continue;
      }
      const amount = value[key];
      const minimum = costs ? 0 : -1000000;
      if (typeof amount !== 'number' || !isFinite(amount) ||
          amount < minimum || amount > 1000000) {
        errors.push(path + '.' + key + ' must be a number from ' +
          minimum + ' to 1000000.');
      } else if (amount) useful++;
    }
    if (!useful) errors.push(path + ' must contain at least one non-zero resource.');
  }

  function actionEventKnown(events, id) {
    if (Array.isArray(events)) {
      for (let i = 0; i < events.length; i++) {
        if (events[i] && events[i].id === id) return true;
      }
      return false;
    }
    return !!events && actionOwn(events, id);
  }

  /* Reviewed public capabilities. The registry maps data ids to one bounded
     engine contract; it never exposes a core handler or an arbitrary UI
     function to mod data. */
  const DECLARATIVE_CAPABILITY_BY_ID = {
    resource_choice:{ kind:'deed' },
    fallback_focus:{ kind:'focus' }
  };

  function validateDeclarativeCapability(def, kind, path, errors) {
    if (def.capability === undefined) return null;
    if (typeof def.capability !== 'string' ||
        !actionOwn(DECLARATIVE_CAPABILITY_BY_ID, def.capability)) {
      errors.push(path + '.capability is not a recognized declarative capability.');
      return null;
    }
    const capability = DECLARATIVE_CAPABILITY_BY_ID[def.capability];
    if (capability.kind !== kind) {
      errors.push(path + '.capability ' + def.capability +
        ' is not available to a ' + kind + '.');
      return null;
    }
    return capability;
  }

  function validateDeclarativeTransaction(def, path, references, errors) {
    if (def.costs !== undefined) {
      validateDeclarativeResourceMap(def.costs, path + '.costs', errors, true);
    }
    if (def.effects !== undefined) {
      validateDeclarativeResourceMap(def.effects, path + '.effects', errors, false);
    }
    const hasEffects = def.effects !== undefined;
    const hasEvent = def.queueEvent !== undefined;
    if (hasEffects === hasEvent) {
      errors.push(path + ' must declare exactly one of effects or queueEvent.');
    }
    if (hasEvent && (typeof def.queueEvent !== 'string' ||
        !/^[a-z][a-z0-9_]*$/.test(def.queueEvent) ||
        !actionEventKnown(references.events, def.queueEvent))) {
      errors.push(path + ' references unknown event ' + def.queueEvent + '.');
    }
  }

  function validateDeclarativeChoices(def, references, errors) {
    const choices = def.choices;
    const path = 'deed.' + def.id + '.choices';
    if (!Array.isArray(choices) || !choices.length || choices.length > 12) {
      errors.push(path + ' must be an array of 1 to 12 choices.');
      return;
    }
    const seen = {};
    const allowed = {
      id:1, label:1, desc:1, requiresTech:1, visibility:1,
      eligibility:1, costs:1, effects:1, queueEvent:1, system:1, systems:1
    };
    for (let i = 0; i < choices.length; i++) {
      const choice = choices[i];
      const choicePath = path + '[' + i + ']';
      if (!choice || typeof choice !== 'object' || Array.isArray(choice)) {
        errors.push(choicePath + ' must be an object.');
        continue;
      }
      for (const key in choice) {
        if (actionOwn(choice, key) && !actionOwn(allowed, key)) {
          errors.push(choicePath + '.' + key + ' is not recognized.');
        }
      }
      if (typeof choice.id !== 'string' ||
          !/^[a-z][a-z0-9_]*$/.test(choice.id) ||
          actionOwn(Object.prototype, choice.id) || actionOwn(seen, choice.id)) {
        errors.push(choicePath + ' must have one unique lowercase id.');
        continue;
      }
      seen[choice.id] = 1;
      if (typeof choice.label !== 'string' || !choice.label.trim()) {
        errors.push(choicePath + ' must have a label.');
      }
      if (choice.desc !== undefined &&
          (typeof choice.desc !== 'string' || !choice.desc.trim())) {
        errors.push(choicePath + '.desc must be a non-empty string.');
      }
      validateActionTechRequirements(choice.requiresTech,
        choicePath + '.requiresTech', references.tech, errors);
      if (choice.visibility !== undefined) {
        validateActionConditions(choice.visibility,
          choicePath + '.visibility', references, errors, false);
      }
      if (choice.eligibility !== undefined) {
        validateActionConditions(choice.eligibility,
          choicePath + '.eligibility', references, errors, true);
      }
      validateDeclarativeTransaction(choice, choicePath, references, errors);
    }
  }

  function validateDeclarativeDeed(def, path, references, errors) {
    if (def.desc === undefined) {
      errors.push('deed.' + def.id + ' must have a description source.');
    }
    if (typeof def.spendsDay !== 'boolean') {
      errors.push('deed.' + def.id + ' spendsDay must be boolean.');
    }
    if (def.cooldownDays === undefined) {
      errors.push('deed.' + def.id + ' must declare cooldownDays.');
    }
    if (def.visibility !== undefined) {
      validateActionConditions(def.visibility,
        'deed.' + def.id + '.visibility', references, errors, false);
    }
    if ((references.deedRoutines || FBDATA.deedRoutines)[def.id]) {
      if (['effects','costs','queueEvent','choices','capability'].some(function (key) { return def[key] !== undefined; })) errors.push(path + ' routine supplies its entire transaction.');
      return;
    }
    validateDeclarativeCapability(def, 'deed', 'deed.' + def.id, errors);
    if (def.capability === 'resource_choice') {
      if (def.costs !== undefined || def.effects !== undefined ||
          def.queueEvent !== undefined) {
        errors.push('deed.' + def.id +
          ' resource_choice transactions must live on choices.');
      }
      validateDeclarativeChoices(def, references, errors);
    } else {
      if (def.choices !== undefined) {
        errors.push('deed.' + def.id +
          ' choices require the resource_choice capability.');
      }
      validateDeclarativeTransaction(def, 'deed.' + def.id,
        references, errors);
    }
  }

  /* Where a focus is offered: at home and/or afield. A built-in focus without
     contexts is offered at home; a declarative focus must declare them. */
  function validateFocusContexts(def, errors) {
    if (!Array.isArray(def.contexts) || !def.contexts.length ||
        def.contexts.length > 2) {
      errors.push('focus.' + def.id +
        ' contexts must be a non-empty array of home and/or afield.');
    } else {
      const seenContexts = {};
      for (const context of def.contexts) {
        if ((context !== 'home' && context !== 'afield') ||
            actionOwn(seenContexts, context)) {
          errors.push('focus.' + def.id +
            ' contexts must contain unique home or afield values.');
        }
        seenContexts[context] = 1;
      }
    }
  }

  function validateDeclarativeFocus(def, references, errors) {
    if (def.desc === undefined) {
      errors.push('focus.' + def.id + ' must have a description source.');
    }
    validateFocusContexts(def, errors);
    if (def.visibility !== undefined) {
      validateActionConditions(def.visibility,
        'focus.' + def.id + '.visibility', references, errors, false);
    }
    validateDeclarativeCapability(def, 'focus', 'focus.' + def.id, errors);
    if (def.capability === 'fallback_focus') {
      if (typeof def.fallbackScore !== 'number' ||
          Math.floor(def.fallbackScore) !== def.fallbackScore ||
          def.fallbackScore < 1 || def.fallbackScore > 1000000) {
        errors.push('focus.' + def.id +
          '.fallbackScore must be an integer from 1 to 1000000.');
      }
    } else if (def.fallbackScore !== undefined) {
      errors.push('focus.' + def.id +
        ' fallbackScore requires the fallback_focus capability.');
    }
    if (def.seasonal !== undefined) {
      validateDeclarativeResourceMap(def.seasonal,
        'focus.' + def.id + '.seasonal', errors, true);
    }
    if (def.dailyEffects !== undefined) {
      const daily = def.dailyEffects;
      if (!daily || typeof daily !== 'object' || Array.isArray(daily)) {
        errors.push('focus.' + def.id + '.dailyEffects must be an object.');
      } else {
        let useful = 0;
        for (const key in daily) {
          if (!actionOwn(daily, key)) continue;
          if (key !== 'health') {
            errors.push('focus.' + def.id + '.dailyEffects.' + key +
              ' is not recognized.');
          } else if (typeof daily[key] !== 'number' || !isFinite(daily[key]) ||
              daily[key] < -0.1 || daily[key] > 0.1) {
            errors.push('focus.' + def.id +
              '.dailyEffects.health must be a number from -0.1 to 0.1.');
          } else if (daily[key]) useful++;
        }
        if (!useful) errors.push('focus.' + def.id +
          '.dailyEffects must contain a non-zero health change.');
      }
    }
    if (def.skillChances !== undefined) {
      const chances = def.skillChances;
      const skills = { dip:1, mar:1, ste:1, int:1, lea:1 };
      if (!chances || typeof chances !== 'object' || Array.isArray(chances)) {
        errors.push('focus.' + def.id + '.skillChances must be an object.');
      } else {
        let useful = 0;
        for (const key in chances) {
          if (!actionOwn(chances, key)) continue;
          if (!actionOwn(skills, key)) {
            errors.push('focus.' + def.id + '.skillChances.' + key +
              ' is not recognized.');
          } else if (typeof chances[key] !== 'number' ||
              !isFinite(chances[key]) || chances[key] < 0 || chances[key] > 1) {
            errors.push('focus.' + def.id + '.skillChances.' + key +
              ' must be a number from 0 to 1.');
          } else if (chances[key]) useful++;
        }
        if (!useful) errors.push('focus.' + def.id +
          '.skillChances must contain at least one non-zero chance.');
      }
    }
    if (def.seasonal === undefined && def.dailyEffects === undefined &&
        def.skillChances === undefined && !(references.focusRoutines || FBDATA.focusRoutines)[def.id]) {
      errors.push('focus.' + def.id +
        ' must declare seasonal, dailyEffects, or skillChances.');
    }
  }

  const DEED_SECTION_TYPES = {
    tutorial:1, commitments:1, campaigns:1, holy_campaign:1,
    household_summary:1, next_steps:1, focus:1, deeds:1
  };

  function sectionById(id, sections) {
    for (const section of sections || FBDATA.deedSections || []) {
      if (section && section.id === id) return section;
    }
    return null;
  }

  function actionSectionRulerHeld(state, section) {
    if (section.deedRealmRuler) {
      const rid = state.realms && state.realms.player && state.realms.player.alive
        ? 'player'
        : (FB.realmIdForRulerCharacter && state.player.charId
          ? FB.realmIdForRulerCharacter(state, state.player.charId) : null);
      const realm = rid && state.realms && state.realms[rid];
      const form = realm && realm.alive && FB.governments && FB.governments.forRealm(state, rid);
      if (form && !(form.use && form.use.territory && form.use.territory.mobileFollowing) &&
          FB.realmTerritory && FB.realmTerritory(state, rid).length > 0) {
        return true;
      }
    }
    return actionEligibilityMet(state, section.deedConditions);
  }

  function actionSectionId(action, layout, state) {
    if (!action) return null;
    const defaults = FBDATA.deedSectionDefaults;
    const primary = action.section || action.group || defaults.theme;
    if (layout !== 'action-type') return primary;
    /* A section in both layouts keeps its own deeds in both. Legacy theme
       groups still honor the existing action-type preference. */
    const section = sectionById(primary);
    let resolved = action.actionTypeSection ||
      (section && section.layout === 'both' ? primary : null) ||
      action.layoutGroup ||
      defaults[action.flow === 'choices' ? 'choices' : 'immediate'];
    const target = sectionById(resolved);
    const s = state === undefined ? FB.state : state;
    if (target && target.deedConditions && target.fallbackSection &&
        s && s.player && !actionSectionRulerHeld(s, target)) {
      resolved = target.fallbackSection;
    }
    return resolved;
  }

  function sectionAvailable(state, section) {
    return !!section && FB.systemContentEnabled(state, section) &&
      (!section.availability || actionEligibilityMet(state, section.availability));
  }

  FB.validateDeedSections = function (sections, references) {
    const errors = [], seen = {}, singletonTypes = {};
    const refs = references || FBDATA;
    const fields = { id:1, type:1, order:1, layout:1, label:1, subhead:1,
      statusLine:1, availability:1, deedConditions:1, deedRealmRuler:1,
      fallbackSection:1, open:1, system:1, systems:1 };
    if (!Array.isArray(sections)) return ['deedSections must be an array.'];
    for (const section of sections) {
      const path = 'deedSections.' + (section && section.id);
      if (!section || typeof section !== 'object' || Array.isArray(section)) {
        errors.push('deedSections entries must be objects.');
        continue;
      }
      for (const key in section) {
        if (actionOwn(section, key) && !actionOwn(fields, key)) {
          errors.push(path + '.' + key + ' is not recognized.');
        }
      }
      if (typeof section.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(section.id) ||
          actionOwn(Object.prototype, section.id) || actionOwn(seen, section.id)) {
        errors.push(path + ' must have one unique lowercase id.');
      }
      seen[section.id] = true;
      if (!actionOwn(DEED_SECTION_TYPES, section.type)) {
        errors.push(path + ' has an unknown renderer type.');
      } else if (section.type !== 'deeds') {
        if (singletonTypes[section.type]) errors.push(path + ' repeats a singleton renderer.');
        singletonTypes[section.type] = true;
      }
      if (typeof section.order !== 'number' || !isFinite(section.order) ||
          Math.floor(section.order) !== section.order) {
        errors.push(path + ' order must be a finite integer.');
      }
      if (['theme', 'action-type', 'both'].indexOf(section.layout) < 0) {
        errors.push(path + ' has an invalid layout.');
      }
      for (const field of ['label', 'subhead', 'statusLine']) {
        if ((field === 'label' && (section.type === 'deeds' || section.type === 'focus')) ||
            section[field] !== undefined) {
          if (typeof section[field] !== 'string' || !section[field].trim()) {
            errors.push(path + '.' + field + ' must be a non-empty string.');
          }
        }
      }
      if (section.open !== undefined && typeof section.open !== 'boolean') {
        errors.push(path + '.open must be a boolean.');
      }
      errors.push.apply(errors, FB.systems.validateContent(section, path));
      if (section.availability !== undefined) {
        validateActionConditions(section.availability, path + '.availability', refs, errors, false);
      }
      if ((section.deedConditions !== undefined) !== (section.fallbackSection !== undefined)) {
        errors.push(path + ' must supply both deedConditions and fallbackSection together.');
      }
      if (section.deedConditions !== undefined) {
        if (section.type !== 'deeds' || section.layout !== 'action-type') {
          errors.push(path + '.deedConditions requires an action-type deeds section.');
        }
        validateActionConditions(section.deedConditions, path + '.deedConditions', refs, errors, false);
      }
      if (section.deedRealmRuler !== undefined &&
          (typeof section.deedRealmRuler !== 'boolean' || section.deedConditions === undefined)) {
        errors.push(path + '.deedRealmRuler must be a boolean paired with deedConditions.');
      }
      if (section.fallbackSection !== undefined) {
        const fallback = typeof section.fallbackSection === 'string'
          ? sectionById(section.fallbackSection, sections) : null;
        if (!fallback || fallback.id === section.id || fallback.type !== 'deeds' ||
            (fallback.layout !== 'action-type' && fallback.layout !== 'both') ||
            fallback.deedConditions !== undefined) {
          errors.push(path + '.fallbackSection must name another unconditional action-type or both deeds section.');
        }
      }
    }
    return errors;
  };

  FB.deeds = {
    registerSection:function (definition) {
      const sections = FBDATA.deedSections.slice();
      if (sectionById(definition && definition.id)) {
        throw new Error('A Deeds section with that id is already registered.');
      }
      sections.push(definition);
      FB.installActionData(FBDATA.focuses, FBDATA.deeds, sections);
    },
    sectionForAction:actionSectionId,
    action:function (id) { return deedById[id] || null; },
    sections:function (state, layout) {
      return (FBDATA.deedSections || []).filter(function (section) {
        return (section.layout === 'both' || section.layout === layout) &&
          sectionAvailable(state, section);
      }).slice().sort(function (a, b) {
        return a.order - b.order || (a.id < b.id ? -1 : (a.id > b.id ? 1 : 0));
      });
    },
    items:function (state, section, layout, listed) {
      if (!sectionAvailable(state, section)) return [];
      return (listed || FB.listInstants(state, { deferEligibility:true })).filter(function (item) {
        return actionSectionId(item.a, layout, state) === section.id;
      });
    },
    text:function (state, section, field) {
      return section[field] ? FB.dataText(state, state.player.charId,
        'deedSection', section.id, section, field, {}) : '';
    },
    /* Whether a deed's data visibility suits the player. */
    suits:function (state, id) {
      const action = deedById[id];
      return !!action && (!action.visibility || actionEligibilityMet(state, action.visibility));
    },
    /* Something already owned or promised keeps its deed, so it can still be
       managed or ended. Other buttons that open the same sheet ask this too. */
    fits:function (state, id) {
      const action = deedById[id];
      return FB.deeds.suits(state, id) || !!action && !!action.inUse && action.inUse(state);
    },
    /* Whether the deed's own visibility admits the player: data visibility,
       a commitment it keeps and its protected guards, before institution and
       section availability. Pure. */
    offered:function (state, id) {
      const action = deedById[id];
      return !!action && !!action.offered && !!action.offered(state);
    },
    /* Which private parts a built-in deed's handler keeps, and the routine
       operation it runs, if any. Pure; for review and tests. */
    handlerParts:function (id) {
      const def = (FBDATA.deeds || []).find(function (row) { return row.id === id; });
      const handler = def && DEED_HANDLER_BY_ID[def.handler];
      if (!handler || def.handler === 'declarative_deed') return null;
      const routine = FBDATA.deedRoutines[id];
      return { show:typeof handler.show === 'function', guard:typeof handler.guard === 'function',
        can:typeof handler.can === 'function', run:typeof handler.run === 'function',
        inUse:typeof handler.inUse === 'function', event:!!FBDATA.deedEvents[id],
        operation:routine && routine.operation || null };
    },
    /* The protected guards a built-in deed keeps in the engine: a visibility
       guard (a handler show or guard, or its routine operation's guard) hides
       it, an availability guard (a handler can or its operation's can) blocks
       it with its own reason. docs/MODDING.md lists them. Pure. */
    guards:function (id) {
      const action = deedById[id];
      const handler = action && !action.declarative && DEED_HANDLER_BY_ID[action.handler];
      const routine = handler && FBDATA.deedRoutines[id];
      const operation = routine && routine.operation ? DEED_OPERATIONS[routine.operation] : null;
      const out = [];
      if (handler && (typeof handler.show === 'function' || typeof handler.guard === 'function' ||
          operation && operation.guard)) {
        out.push('visibility');
      }
      if (handler && (typeof handler.can === 'function' || operation && operation.can)) out.push('availability');
      return out;
    },
    commitmentActions:function (name) {
      return FB.instants.filter(function (action) { return action.commitment === name; });
    }
  };

  /* Whether the household may look for new enterprises at home or at auction.
     One already owned keeps the work sheet open but adds no others. */
  FB.enterprisesOffered = function (state) { return FB.deeds.suits(state, 'livelihoods'); };

  /* ---- Variants ----------------------------------------------------------
     A focus or deed may list variants: the same work worded, pictured or
     priced for a period, culture or role. The first variant whose selector
     the player meets replaces the base record's fields; none matching keeps
     the base. Variants are chosen live and never saved: ids, cooldowns and
     focusBack keep naming the record. Numbers vary only where the record's
     work is data: a focus routine, a declarative focus or deed, a deed
     routine or a deed event. */
  const VARIANT_SELECTOR_FIELDS = FB.actionConditions.contextFields().concat(
    FB.actionConditions.fields().filter(function (name) { return /^roles/.test(name); }));
  const VARIANT_FIELDS = {
    focus:{ id:1, selector:1, label:1, desc:1, icon:1, art:1,
      routine:1, seasonal:1, dailyEffects:1, skillChances:1 },
    deed:{ id:1, selector:1, label:1, desc:1, icon:1, costs:1, effects:1, event:1 }
  };
  const VARIANT_KEYS = { id:1, selector:1 };
  /* Whether a catalogue kind names focuses (deeds are deed or action). */
  function focusKind(kind) {
    return actionOwn(VARIANT_FIELDS, kind) && VARIANT_FIELDS[kind] === VARIANT_FIELDS.focus;
  }
  function variantPlain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }

  /* The merged work one variant gives a record, or a fault. Pure. */
  function variantWork(def, isFocus, variant, references) {
    const out = { def:def, routine:null, deedRoutine:null, event:null, faults:[] };
    const focusRoutines = references.focusRoutines || FBDATA.focusRoutines;
    const deedRoutines = references.deedRoutines || FBDATA.deedRoutines;
    const deedEvents = references.deedEvents || FBDATA.deedEvents;
    if (isFocus) {
      const routine = actionOwn(focusRoutines, def.id) ? focusRoutines[def.id] : null;
      if (routine) out.routine = variant.routine !== undefined ? variant.routine : routine;
      else if (variant.routine !== undefined) out.faults.push('.routine needs a focus whose daily work is a data routine.');
      const numbers = {};
      if (variant.seasonal !== undefined) numbers.seasonal = variant.seasonal;
      if (variant.dailyEffects !== undefined) numbers.dailyEffects = variant.dailyEffects;
      if (variant.skillChances !== undefined) numbers.skillChances = variant.skillChances;
      if (Object.keys(numbers).length) {
        if (def.handler !== 'declarative_focus' || routine) {
          out.faults.push('.' + Object.keys(numbers)[0] + ' needs a declarative focus without a routine.');
        } else {
          out.def = Object.assign({}, def, numbers);
        }
      }
      return out;
    }
    const routine = actionOwn(deedRoutines, def.id) ? deedRoutines[def.id] : null;
    const event = actionOwn(deedEvents, def.id) ? deedEvents[def.id] : null;
    const declarative = def.handler === 'declarative_deed' && !routine &&
      def.capability !== 'resource_choice';
    const changes = {};
    if (variant.costs !== undefined) changes.costs = variant.costs;
    if (variant.effects !== undefined) changes.effects = variant.effects;
    if (event) out.event = variant.event !== undefined ? variant.event : event;
    else if (variant.event !== undefined) changes.queueEvent = variant.event;
    if (routine) {
      out.deedRoutine = routine;
      if (Object.keys(changes).length) {
        if (routine.chance && changes.effects !== undefined) {
          out.faults.push('.effects of a chance deed live on its success and failure branches.');
        } else if (routine.chance && changes.queueEvent !== undefined) {
          out.faults.push('.event of a chance deed lives on its success and failure branches.');
        } else {
          out.deedRoutine = Object.assign({}, routine, changes);
          if (changes.effects !== undefined && routine.queueEvent !== undefined &&
              changes.queueEvent === undefined) delete out.deedRoutine.queueEvent;
          if (changes.queueEvent !== undefined && routine.effects !== undefined &&
              changes.effects === undefined) delete out.deedRoutine.effects;
        }
      }
    } else if (Object.keys(changes).length) {
      if (!declarative) {
        out.faults.push(' costs, effects and event need a deed whose transaction or event is data.');
      } else {
        out.def = Object.assign({}, def, changes);
        if (changes.effects !== undefined && def.queueEvent !== undefined &&
            changes.queueEvent === undefined) delete out.def.queueEvent;
        if (changes.queueEvent !== undefined && def.effects !== undefined &&
            changes.effects === undefined) delete out.def.effects;
      }
    }
    return out;
  }

  /* Pure checks of one record's variants against the staged catalogues. */
  function validateActionVariants(def, kind, references, errors) {
    if (def.variants === undefined) return;
    const path = kind + '.' + def.id + '.variants';
    if (!Array.isArray(def.variants) || !def.variants.length || def.variants.length > 64) {
      errors.push(path + ' must be an array of 1 to 64 variants.');
      return;
    }
    const allowed = VARIANT_FIELDS[kind], seen = {};
    def.variants.forEach(function (variant, i) {
      const at = path + '[' + i + ']';
      if (!variantPlain(variant)) { errors.push(at + ' must be an object.'); return; }
      let changes = 0;
      for (const key in variant) {
        if (!actionOwn(variant, key)) continue;
        if (!actionOwn(allowed, key)) errors.push(at + '.' + key + ' is not recognized.');
        else if (!actionOwn(VARIANT_KEYS, key)) changes++;
      }
      if (typeof variant.id !== 'string' || variant.id.length > 64 ||
          !/^[a-z][a-z0-9_]*$/.test(variant.id) || actionOwn(Object.prototype, variant.id)) {
        errors.push(at + ' must have a lowercase id.');
      } else if (actionOwn(seen, variant.id)) {
        errors.push(path + ' must not repeat variant ' + variant.id + '.');
      } else seen[variant.id] = 1;
      if (!changes) errors.push(at + ' must change at least one field.');
      if (!variantPlain(variant.selector)) {
        errors.push(at + '.selector must be an object.');
      } else {
        for (const key in variant.selector) {
          if (actionOwn(variant.selector, key) && VARIANT_SELECTOR_FIELDS.indexOf(key) < 0) {
            errors.push(at + '.selector.' + key + ' is not a context or role selector field.');
          }
        }
        FB.actionConditions.validate(variant.selector, at + '.selector', references, errors, false);
      }
      function text(value, at2, limit) {
        if (value !== undefined && (typeof value !== 'string' || !value.trim() || value.length > limit)) {
          errors.push(at2 + ' must be a non-empty string of at most ' + limit + ' characters.');
        }
      }
      text(variant.label, at + '.label', 120);
      text(variant.desc, at + '.desc', 2000);
      if (variant.icon !== undefined && (typeof variant.icon !== 'string' ||
          !/^[^\sA-Za-z0-9]{1,8}$/.test(variant.icon))) {
        errors.push(at + '.icon must be one symbol without letters or spaces.');
      }
      /* Scenes are the Play button's own (js/ui_topbar.js); before the
         interface loads only their spelling is checked. */
      const scenes = FB.focusArtScenes ? FB.focusArtScenes() : null;
      if (variant.art !== undefined && (typeof variant.art !== 'string' ||
          !/^[a-z][a-z_]*$/.test(variant.art) || scenes && scenes.indexOf(variant.art) < 0)) {
        errors.push(at + '.art must name a daily focus scene.');
      }
      const isFocus = focusKind(kind);
      const work = variantWork(def, isFocus, variant, references);
      work.faults.forEach(function (fault) { errors.push(at + fault); });
      if (work.faults.length) return;
      if (isFocus && variant.routine !== undefined) {
        const table = {};
        table[def.id] = variant.routine;
        FB.validateFocusRoutines(table, [def], references).forEach(function (fault) {
          errors.push(at + '.routine' + fault.slice(('focusRoutines.' + def.id).length));
        });
      } else if (isFocus && work.def !== def) {
        const faults = [];
        validateDeclarativeFocus(work.def, references, faults);
        faults.forEach(function (fault) { errors.push(at + ': ' + fault); });
      }
      if (!isFocus && work.deedRoutine && (variant.costs !== undefined ||
          variant.effects !== undefined || variant.event !== undefined)) {
        const table = {};
        table[def.id] = work.deedRoutine;
        FB.validateDeedRoutines(table, [def], references).forEach(function (fault) {
          errors.push(at + fault.slice(('deedRoutines.' + def.id).length));
        });
      } else if (!isFocus && work.def !== def) {
        validateDeclarativeTransaction(work.def, at, references, errors);
      }
      if (!isFocus && work.event && variant.event !== undefined &&
          (typeof variant.event !== 'string' || !actionEventKnown(references.events, variant.event))) {
        errors.push(at + '.event references unknown event ' + variant.event + '.');
      }
    });
  }

  function validateActionRecords(records, handlers, baselineIds, kind, references) {
    const errors = [];
    const seen = {};
    const seenOrders = {};
    const allowedFlows = { immediate:1, no_day:1, choices:1 };
    const baselineFields = kind === 'focus'
      ? { id:1, label:1, desc:1, order:1, vocational:1,
          shortcutFamily:1, eligibility:1, handler:1, variants:1,
          visibility:1, contexts:1, childhood:1, duesNote:1, art:1 }
      : { id:1, label:1, desc:1, order:1, group:1, flow:1, layoutGroup:1,
          cooldownDays:1, requiresTech:1, visibility:1, eligibility:1, handler:1,
          section:1, actionTypeSection:1, availableWhileTraveling:1, commitment:1,
          variants:1 };
    const declarativeDeedFields = {
      id:1, label:1, desc:1, order:1, group:1, flow:1, layoutGroup:1,
      cooldownDays:1, requiresTech:1, visibility:1, eligibility:1,
      costs:1, effects:1, queueEvent:1, spendsDay:1, handler:1,
      capability:1, choices:1, section:1, actionTypeSection:1, availableWhileTraveling:1,
      variants:1
    };
    const declarativeFocusFields = {
      id:1, label:1, desc:1, order:1, handler:1, contexts:1,
      vocational:1, requiresTech:1, visibility:1, eligibility:1,
      seasonal:1, dailyEffects:1, skillChances:1,
      capability:1, fallbackScore:1, variants:1, childhood:1, duesNote:1, art:1
    };
    if (!Array.isArray(records)) return [kind + ' catalogue must be an array.'];
    for (let i = 0; i < records.length; i++) {
      const def = records[i];
      const path = kind + '[' + i + ']';
      if (!def || typeof def !== 'object' || Array.isArray(def)) {
        errors.push(path + ' must be an object.');
        continue;
      }
      const baseline = typeof def.id === 'string' &&
        baselineIds.indexOf(def.id) >= 0;
      const declarativeFocus = kind === 'focus' && !baseline &&
        def.handler === 'declarative_focus';
      const declarativeDeed = kind === 'deed' && !baseline &&
        def.handler === 'declarative_deed';
      const declarative = declarativeFocus || declarativeDeed;
      errors.push.apply(errors, FB.systems.validateContent(def, path));
      const allowedFields = declarativeFocus ? declarativeFocusFields
        : (declarativeDeed ? declarativeDeedFields : baselineFields);
      for (const key in def) {
        if (Object.prototype.hasOwnProperty.call(def, key) &&
            !actionOwn(allowedFields, key) && key !== 'systems' && key !== 'system' && key !== 'alsoUnder') {
          errors.push(path + '.' + key + ' is not recognized.');
        }
      }
      if (typeof def.id !== 'string' ||
          !/^[a-z][a-z0-9_]*$/.test(def.id) ||
          actionOwn(Object.prototype, def.id) || actionOwn(seen, def.id)) {
        errors.push(path + ' must have one unique lowercase id.');
        continue;
      }
      seen[def.id] = 1;
      if (!baseline && !declarative) {
        errors.push(kind + ' catalogue cannot add id ' + def.id + '.');
      }
      const orderLimit = declarative ? 100000 : records.length - 1;
      if (typeof def.order !== 'number' || Math.floor(def.order) !== def.order ||
          def.order < 0 || def.order > orderLimit) {
        errors.push(kind + '.' + def.id + ' order must be an integer from 0 to ' + orderLimit + '.');
      } else if (actionOwn(seenOrders, def.order)) {
        errors.push(kind + ' catalogue must not repeat order ' + def.order + '.');
      }
      seenOrders[def.order] = 1;
      if (typeof def.label !== 'string' || !def.label.trim()) {
        errors.push(kind + '.' + def.id + ' must have a label.');
      }
      if (def.desc !== undefined && !actionDisplayTextValid(def.desc)) {
        errors.push(kind + '.' + def.id + ' description must be a non-empty string or a forms selector.');
      }
      const expectedDeclarativeHandler = kind === 'focus'
        ? 'declarative_focus' : 'declarative_deed';
      if ((baseline && def.handler !== def.id) ||
          (declarative && def.handler !== expectedDeclarativeHandler) ||
          !handlers[def.handler]) {
        errors.push(kind + '.' + def.id + (baseline
          ? ' must retain its baseline handler.'
          : ' must use the ' + expectedDeclarativeHandler + ' handler.'));
        continue;
      }
      const handler = handlers[def.handler];
      if (kind === 'focus') {
        // A built-in focus without a show guard is offered by its data alone.
        if (typeof handler.tick !== 'function' && !(references.focusRoutines || FBDATA.focusRoutines)[def.id]) {
          errors.push(kind + '.' + def.id + ' handler is incomplete.');
        }
        for (const key of ['childhood', 'duesNote']) {
          if (def[key] !== undefined && typeof def[key] !== 'boolean') {
            errors.push(kind + '.' + def.id + '.' + key + ' must be boolean.');
          }
        }
        // The Play button scene, checked like a variant's.
        const scenes = FB.focusArtScenes ? FB.focusArtScenes() : null;
        if (def.art !== undefined && (typeof def.art !== 'string' ||
            !/^[a-z][a-z_]*$/.test(def.art) || scenes && scenes.indexOf(def.art) < 0)) {
          errors.push(kind + '.' + def.id + '.art must name a daily focus scene.');
        }
        if (!declarativeFocus) {
          if (def.contexts !== undefined) validateFocusContexts(def, errors);
          if (def.visibility !== undefined) {
            validateActionConditions(def.visibility,
              kind + '.' + def.id + '.visibility', references, errors, false);
          }
        }
        const vocations = Array.isArray(def.vocational)
          ? def.vocational : [def.vocational];
        const seenVocations = {};
        if (Array.isArray(def.vocational) &&
            (!vocations.length || vocations.length > 64)) {
          errors.push(kind + '.' + def.id +
            ' vocation list must contain 1 to 64 ids.');
        }
        for (const vocation of vocations) {
          if (vocation !== undefined &&
              (typeof vocation !== 'string' || !vocation)) {
            errors.push(kind + '.' + def.id + ' has an invalid vocation.');
          } else if (vocation !== undefined &&
              actionOwn(seenVocations, vocation)) {
            errors.push(kind + '.' + def.id +
              ' must not repeat vocation ' + vocation + '.');
          } else if (vocation !== undefined &&
              (!references.careers || !actionOwn(references.careers, vocation))) {
            errors.push(kind + '.' + def.id +
              ' references unknown vocation ' + vocation + '.');
          }
          if (vocation !== undefined && typeof vocation === 'string') {
            seenVocations[vocation] = 1;
          }
        }
        if (def.shortcutFamily !== undefined &&
            (typeof def.shortcutFamily !== 'string' || !def.shortcutFamily)) {
          errors.push(kind + '.' + def.id + ' has an invalid shortcut family.');
        }
        validateActionTechRequirements(def.requiresTech,
          kind + '.' + def.id + '.requiresTech', references.tech, errors);
        if (declarativeFocus) {
          validateDeclarativeFocus(def, references, errors);
        }
      } else {
        /* Who is offered a deed is its data visibility. A handler keeps at
           most one optional protected visibility guard: a show function, or a
           named guard in its place that data visibility cannot widen past. */
        if (handler.show !== undefined && typeof handler.show !== 'function' ||
            handler.guard !== undefined && (typeof handler.guard !== 'function' || handler.show !== undefined) ||
            typeof handler.run !== 'function' && !(references.deedEvents || FBDATA.deedEvents)[def.id] && !(references.deedRoutines || FBDATA.deedRoutines)[def.id]) {
          errors.push(kind + '.' + def.id + ' handler is incomplete.');
        }
        const sections = references.deedSections || FBDATA.deedSections;
        function validatePlacement(id, layout, field) {
          const section = sectionById(id, sections);
          if (!section || section.type !== 'deeds' ||
              (section.layout !== 'both' && section.layout !== layout)) {
            errors.push(kind + '.' + def.id + ' has an invalid ' + field + '.');
          }
        }
        validatePlacement(def.section || def.group, 'theme', 'section/group');
        if (def.group !== undefined) validatePlacement(def.group, 'theme', 'group');
        if (!actionOwn(allowedFlows, def.flow)) {
          errors.push(kind + '.' + def.id + ' has an invalid flow.');
        }
        if (def.layoutGroup !== undefined) validatePlacement(def.layoutGroup, 'action-type', 'layout group');
        if (def.actionTypeSection !== undefined) validatePlacement(def.actionTypeSection, 'action-type', 'action-type section');
        if (def.availableWhileTraveling !== undefined && typeof def.availableWhileTraveling !== 'boolean') {
          errors.push(kind + '.' + def.id + ' availableWhileTraveling must be a boolean.');
        }
        if (def.commitment !== undefined && (typeof def.commitment !== 'string' || !def.commitment)) {
          errors.push(kind + '.' + def.id + ' commitment must be a non-empty string.');
        }
        const handlerFlow = declarativeDeed
          ? (def.capability === 'resource_choice' ? 'choices'
            : (def.spendsDay ? 'immediate' : 'no_day'))
          : (handler.opensChoices ? 'choices'
            : (handler.noConsume ? 'no_day' : 'immediate'));
        if (def.flow !== handlerFlow) {
          errors.push(kind + '.' + def.id + ' flow must match its ' +
            (baseline ? 'baseline handler.' : 'handler.'));
        }
        if (def.cooldownDays !== undefined &&
            (typeof def.cooldownDays !== 'number' ||
              Math.floor(def.cooldownDays) !== def.cooldownDays ||
              def.cooldownDays < 0 || def.cooldownDays > 36000)) {
          errors.push(kind + '.' + def.id +
            ' cooldownDays must be an integer from 0 to 36000.');
        }
        if (def.cooldownDays !== undefined &&
            typeof handler.cooldownDays === 'function') {
          errors.push(kind + '.' + def.id +
            ' uses a protected dynamic cooldown.');
        }
        validateActionTechRequirements(def.requiresTech,
          kind + '.' + def.id + '.requiresTech', references.tech, errors);
        if (declarativeDeed) validateDeclarativeDeed(def, path, references, errors);
        else if (def.visibility !== undefined) {
          validateActionConditions(def.visibility,
            kind + '.' + def.id + '.visibility', references, errors, false);
        }
      }
      if (def.eligibility !== undefined) {
        validateActionConditions(def.eligibility,
          kind + '.' + def.id + '.eligibility', references, errors, true);
      }
      validateActionVariants(def, kind, references, errors);
      if (def.desc === undefined && typeof handler.desc !== 'function') {
        errors.push(kind + '.' + def.id + ' must have a description source.');
      }
    }
    for (const id of baselineIds) {
      if (!actionOwn(seen, id)) {
        errors.push(kind + ' catalogue must retain baseline id ' + id + '.');
      }
    }
    return errors;
  }

  FB.validateActionData = function (focusDefinitions, deedDefinitions, references) {
    const refs = references || FBDATA;
    return FB.validateDeedSections(refs.deedSections || FBDATA.deedSections, refs).concat(
      FB.validateActionPolicies(refs.actionPolicies || FBDATA.actionPolicies, refs),
      FB.validateDeedRoutines(refs.deedRoutines || FBDATA.deedRoutines, deedDefinitions || FBDATA.deeds, refs),
      FB.validateDeedEvents(refs.deedEvents || FBDATA.deedEvents, deedDefinitions || FBDATA.deeds, refs),
      FB.validateFocusRoutines(refs.focusRoutines || FBDATA.focusRoutines, focusDefinitions || FBDATA.focuses, refs),
      validateActionRecords(focusDefinitions || FBDATA.focuses,
        FOCUS_HANDLER_BY_ID, FOCUS_BASELINE_IDS, 'focus', refs),
      validateActionRecords(deedDefinitions || FBDATA.deeds,
        DEED_HANDLER_BY_ID, DEED_BASELINE_IDS, 'deed', refs),
      FB.actionConditions.roleFaults(refs.actionRoles || FBDATA.actionRoles, refs),
      FB.validateFocusDefaults(refs.focusDefaults || FBDATA.focusDefaults,
        focusDefinitions || FBDATA.focuses, refs),
      FB.validateFocusSuccessors(refs.focusSuccessors || FBDATA.focusSuccessors || [],
        focusDefinitions || FBDATA.focuses, refs));
  };

  /* Ordered default focus records: { id, focus, conditions }. Conditions are
     optional and use the action condition vocabulary without a reason. */
  const FOCUS_DEFAULT_TABLE = {
    type:'array', maxItems:128, uniqueBy:['id'],
    items:{ type:'object', fields:{
      id:{ type:'string', maxLength:64, pattern:'^[a-z][a-z0-9_]*$' },
      focus:{ type:'string', maxLength:64 },
      conditions:{ type:'object', optional:true }
    } }
  };
  FB.validateFocusDefaults = function (table, definitions, references) {
    const refs = references || FBDATA;
    const errors = FB.schema.faults(table, FOCUS_DEFAULT_TABLE, 'focusDefaults');
    if (errors.length) return errors;
    const known = {};
    for (const def of definitions || []) if (def && typeof def.id === 'string') known[def.id] = 1;
    table.forEach(function (row, i) {
      const at = 'focusDefaults[' + i + ']';
      if (!actionOwn(known, row.focus)) errors.push(at + '.focus names no focus.');
      if (row.conditions !== undefined) {
        validateActionConditions(row.conditions, at + '.conditions', refs, errors, false);
      }
    });
    return errors;
  };

  /* Ordered focus successor records: { id, from, focus, conditions }. When
     the saved focus is no longer offered, the first record that lists it in
     from, whose conditions pass and whose focus is offered names its
     replacement (FB.validateFocus). */
  const FOCUS_SUCCESSOR_TABLE = {
    type:'array', maxItems:128, uniqueBy:['id'],
    items:{ type:'object', fields:{
      id:{ type:'string', maxLength:64, pattern:'^[a-z][a-z0-9_]*$' },
      from:{ type:'array', minItems:1, maxItems:16, unique:true, items:{ type:'string', maxLength:64 } },
      focus:{ type:'string', maxLength:64 },
      conditions:{ type:'object', optional:true }
    } }
  };
  FB.validateFocusSuccessors = function (table, definitions, references) {
    const refs = references || FBDATA;
    const errors = FB.schema.faults(table, FOCUS_SUCCESSOR_TABLE, 'focusSuccessors');
    if (errors.length) return errors;
    const known = {};
    for (const def of definitions || []) if (def && typeof def.id === 'string') known[def.id] = 1;
    table.forEach(function (row, i) {
      const at = 'focusSuccessors[' + i + ']';
      if (!actionOwn(known, row.focus)) errors.push(at + '.focus names no focus.');
      row.from.forEach(function (id, j) {
        if (!actionOwn(known, id)) errors.push(at + '.from[' + j + '] names no focus.');
      });
      if (row.from.indexOf(row.focus) >= 0) errors.push(at + '.from must not name its own focus.');
      if (row.conditions !== undefined) {
        validateActionConditions(row.conditions, at + '.conditions', refs, errors, false);
      }
    });
    return errors;
  };

  function actionEligibilityMet(state, eligibility) {
    return FB.actionConditions.met(state, eligibility);
  }

  // The reason may name the declared and current values of measured fields.
  function actionEligibilityReason(state, kind, def) {
    return FB.dataText(state, state.player.charId, kind, def.id, def,
      'eligibility.reason', FB.actionConditions.reasonValues(state, def.eligibility));
  }

  const DECLARATIVE_RESOURCES = ['gold','prestige','piety'];

  function declarativeCostStatus(state, def) {
    const costs = def.costs || {};
    const missing = [];
    for (const key of DECLARATIVE_RESOURCES) {
      const amount = costs[key] || 0;
      if (amount > (Number(state.player[key]) || 0)) {
        missing.push({ resource:key, amount:amount });
      }
    }
    if (!missing.length) return { ready:true, reason:'' };
    const parts = missing.map(function (entry) {
      if (entry.resource === 'gold') {
        return FB.T('{money:amount}', { amount:entry.amount });
      }
      return entry.resource === 'prestige'
        ? FB.T('{amount} prestige', { amount:entry.amount })
        : FB.T('{amount} piety', { amount:entry.amount });
    });
    return {
      ready:false,
      reason:FB.T('Requires {costs}.', { costs:parts.join(', ') })
    };
  }

  function declarativeDeedPreview(state, def, spendsDay) {
    const costs = [];
    const effects = [];
    const afterCosts = {};
    for (const key of DECLARATIVE_RESOURCES) {
      const current = Number(state.player[key]) || 0;
      const cost = def.costs && def.costs[key] || 0;
      afterCosts[key] = Math.max(0, current - cost);
      if (cost) costs.push({ type:key, amount:-cost, cost:true });
    }
    for (const key of DECLARATIVE_RESOURCES) {
      const amount = def.effects && def.effects[key] || 0;
      if (!amount) continue;
      const next = Math.max(0, afterCosts[key] + amount);
      const applied = next - afterCosts[key];
      if (applied) effects.push({
        type:key, amount:applied, reward:applied > 0
      });
    }
    if (def.queueEvent) effects.push({
      type:'queue', eventId:def.queueEvent
    });
    return {
      costs:costs,
      effects:effects,
      queueEvent:def.queueEvent || null,
      spendsDay:spendsDay === undefined ? def.spendsDay : spendsDay
    };
  }

  function applyDeclarativeTransaction(state, transaction) {
    const costs = transaction.costs || {};
    const effects = transaction.effects || {};
    for (const key of DECLARATIVE_RESOURCES) {
      state.player[key] = Math.max(0,
        (Number(state.player[key]) || 0) - (costs[key] || 0));
    }
    for (const key of DECLARATIVE_RESOURCES) {
      state.player[key] = Math.max(0,
        (Number(state.player[key]) || 0) + (effects[key] || 0));
    }
    if (transaction.queueEvent) FB.queueEvent(state, transaction.queueEvent, {});
  }

  function declarativeChoiceById(def, id) {
    if (!def || !Array.isArray(def.choices)) return null;
    for (const choice of def.choices) if (choice.id === id) return choice;
    return null;
  }

  function declarativeChoiceVisible(state, choice) {
    return FB.systemContentEnabled(state, choice) &&
      (!choice.visibility || actionEligibilityMet(state, choice.visibility));
  }

  function declarativeChoiceText(state, def, choice, path) {
    return FB.dataText(state, state.player.charId, 'action',
      def.id + '.choice.' + choice.id, choice, path, {});
  }

  function declarativeChoiceStatusForDefinition(state, def, choice) {
    if (!choice) return {
      choice:null, shown:false, can:false, reason:'', preview:null,
      label:'', desc:''
    };
    const shown = sectionAvailable(state, sectionById(actionSectionId(def, 'theme'))) &&
      FB.systemContentEnabled(state, def) && declarativeChoiceVisible(state, choice);
    let can = shown;
    let reason = '';
    if (can && choice.requiresTech &&
        !FB.techRequirementMet(state, choice.requiresTech)) {
      can = false;
      reason = FB.techRequirementReason
        ? FB.techRequirementReason(state, choice.requiresTech)
        : FB.T('A required national technology has not been completed.');
    }
    if (can && choice.eligibility &&
        !actionEligibilityMet(state, choice.eligibility)) {
      can = false;
      reason = declarativeChoiceText(state, def, choice,
        'eligibility.reason');
    }
    if (can) {
      const cost = declarativeCostStatus(state, choice);
      if (!cost.ready) {
        can = false;
        reason = cost.reason;
      }
    }
    return {
      choice:choice,
      shown:shown,
      can:can,
      reason:reason,
      preview:shown
        ? declarativeDeedPreview(state, choice, def.spendsDay) : null,
      label:shown ? declarativeChoiceText(state, def, choice, 'label') : '',
      desc:shown && choice.desc !== undefined
        ? declarativeChoiceText(state, def, choice, 'desc') : ''
    };
  }

  FB.declarativeChoiceStatus = function (state, actionId, choiceId) {
    const action = deedById[actionId];
    const def = action && action.definition;
    if (!def || def.capability !== 'resource_choice') {
      return declarativeChoiceStatusForDefinition(state, null, null);
    }
    return declarativeChoiceStatusForDefinition(state, def,
      declarativeChoiceById(def, choiceId));
  };

  FB.declarativeChoiceStatuses = function (state, actionId) {
    const action = deedById[actionId];
    const def = action && action.definition;
    if (!def || def.capability !== 'resource_choice') return [];
    const out = [];
    for (const choice of def.choices) {
      const status = declarativeChoiceStatusForDefinition(state, def, choice);
      if (status.shown) out.push(status);
    }
    return out;
  };

  /* transaction is the resolved variant's record, or def itself. */
  function runDeclarativeDeed(state, def, options, transaction) {
    const status = FB.instantStatus(state, def.id);
    if (!status.shown || !status.can || !status.action ||
        status.action.definition !== def) return false;
    if (def.capability === 'resource_choice') {
      const choiceId = options && options.choiceId;
      if (!choiceId) {
        if (FB.ui && FB.ui.showDeclarativeActionChoices) {
          FB.ui.showDeclarativeActionChoices(def.id);
        }
        return false;
      }
      const choiceStatus = declarativeChoiceStatusForDefinition(state, def,
        declarativeChoiceById(def, choiceId));
      if (!choiceStatus.shown || !choiceStatus.can || !choiceStatus.choice) {
        return false;
      }
      applyDeclarativeTransaction(state, choiceStatus.choice);
      return true;
    }
    applyDeclarativeTransaction(state, transaction || def);
    return true;
  }

  const DECLARATIVE_SKILLS = ['dip','mar','ste','int','lea'];

  function declarativeFocusDailySkillChance(def, skill) {
    const authored = def.skillChances && def.skillChances[skill] || 0;
    const rate = FBDATA.balance.focusSkillGainRate;
    const effectiveRate = typeof rate === 'number' && isFinite(rate) ? rate : 1;
    return FB.clamp(authored * effectiveRate / D, 0, 1);
  }

  function declarativeFocusPreview(state, def) {
    const seasonal = [];
    const daily = [];
    const training = [];
    const mult = vocationalMultiplier(state, def);
    for (const key of DECLARATIVE_RESOURCES) {
      const amount = def.seasonal && def.seasonal[key] || 0;
      if (amount) seasonal.push({
        type:key, amount:amount * mult, reward:true
      });
    }
    const health = def.dailyEffects && def.dailyEffects.health || 0;
    if (health) {
      const current = Number(me(state).health) || 0;
      const target = current + health;
      const next = FB.clamp(target, 0, 10);
      const applied = next === target ? health : next - current;
      daily.push({ type:'health', amount:applied });
    }
    for (const skill of DECLARATIVE_SKILLS) {
      const dailyChance = declarativeFocusDailySkillChance(def, skill);
      if (!dailyChance) continue;
      training.push({
        skill:skill,
        dailyChance:dailyChance,
        seasonChance:1 - Math.pow(1 - dailyChance, D)
      });
    }
    return { seasonal:seasonal, daily:daily, training:training };
  }

  function tickDeclarativeFocus(state, def) {
    const seasonal = def.seasonal || {};
    for (const key of DECLARATIVE_RESOURCES) {
      state.player[key] = (Number(state.player[key]) || 0) +
        (seasonal[key] || 0) / D;
    }
    const health = def.dailyEffects && def.dailyEffects.health || 0;
    if (health) me(state).health = FB.clamp(me(state).health + health, 0, 10);
    for (const skill of DECLARATIVE_SKILLS) {
      const chance = declarativeFocusDailySkillChance(def, skill);
      if (chance && FB.chance(chance)) skillUp(state, skill);
    }
  }

  function statefulFocusPreview(state, action) {
    const id = action.id, policy = FBDATA.actionPolicies[id], steps = [];
    if (policy.trainingChance !== undefined) steps.push({kind:'training',chance:policy.trainingChance,skill:'int'});
    const preview = focusRoutinePreview(state,action,steps), gain = action.gain ? action.gain(state) : {};
    for (const resource of Object.keys(gain)) preview.seasonal.push({type:resource,amount:gain[resource] * vocationalMultiplier(state,action),reward:true});
    return preview;
  }

  FB.validateActionPolicies = function (table, refs) {
    const schemas = {
      keep_records:{},
      toil:{ injuryChance:[0,1], injuryHealth:[0,10] },
      trade_run:{ successBase:[0,1], skillChance:[0,.1], profitBase:[0,100], profitSkillDivisor:[1,100], loss:[0,100], stockThreshold:[0,10000], poorStockFactor:[0,1], minimum:[0,100], trainingChance:[0,1] }
    }, errors = [];
    if (!table || typeof table !== 'object' || Array.isArray(table)) return ['actionPolicies must be a policy table.'];
    for (const id of Object.keys(table)) {
      if (Object.prototype.hasOwnProperty.call(schemas,id)) continue;
      if (deedRoutinePolicyFields((refs && refs.deedRoutines || FBDATA.deedRoutines)[id])) errors.push.apply(errors, legacyRoutinePolicyFaults(id, table[id], (refs && refs.deedRoutines || FBDATA.deedRoutines)[id]));
      else if (focusPolicyStep((refs && refs.focusRoutines || FBDATA.focusRoutines)[id]) >= 0) errors.push.apply(errors, legacyFocusPolicyFaults(id, table[id], (refs && refs.focusRoutines || FBDATA.focusRoutines)[id]));
      else errors.push('actionPolicies.' + id + ' is not a registered transaction.');
    }
    for (const id of Object.keys(schemas)) {
      const policy = table[id], schema = schemas[id], at = 'actionPolicies.' + id;
      if (id === 'keep_records') {
        errors.push.apply(errors, FB.schema.faults(policy, {
          type:'object', fields:{
            professions:{ type:'array', minItems:1, maxItems:16, unique:true,
              items:{ type:'string', ref:{ table:'careers' } },
              test:function (ids) { return ids.indexOf('administration') >= 0; } }
          }
        }, at, { data:refs || FBDATA }));
        continue;
      }
      if (!policy || typeof policy !== 'object' || Array.isArray(policy)) { errors.push(at + ' needs a complete policy.'); continue; }
      for (const key of Object.keys(policy)) if (!Object.prototype.hasOwnProperty.call(schema,key)) errors.push(at + '.' + key + ' is unsupported.');
      for (const key of Object.keys(schema)) {
        const value = policy[key], bounds = schema[key];
        if (typeof value !== 'number' || !Number.isFinite(value) || value < bounds[0] || value > bounds[1]) errors.push(at + '.' + key + ' is outside its numeric bounds.');
      }
    }
    return errors;
  };

  /* Deed routine operations. A routine may name one trusted engine
     transaction instead of effects or an event. Each kind declares an
     optional protected guard (whether the transaction can run at all; a deed
     whose guard fails is not listed), an optional protected can (true or the
     blocked reason) and its run. Guards and can draw nothing and change
     nothing. The registry is laid out in labelled blocks by kind of deed, so
     separate changes add kinds without editing the same lines. */
  const DEED_OPERATIONS = {};
  function deedOperation(kind, spec) { DEED_OPERATIONS[kind] = spec; }
  FB.deedRoutineOperationKinds = function () { return Object.keys(DEED_OPERATIONS); };

  /* ---- Block: work and life operations ---- */

  /* What the player can do about the weather (js/weather.js). The routine's
     weatherAction record names the action: lay in provisions, give or ask
     for relief, or look to the granaries. The deed is listed only while the
     forecast calls for it. */
  const WEATHER_OPERATION = 'weather_action';
  function weatherStatus(s, routine) {
    return FB.weatherActionStatus(s, routine && routine.weatherAction);
  }
  deedOperation(WEATHER_OPERATION, {
    guard:function (s, routine) { return weatherStatus(s, routine).visible; },
    can:function (s, routine) { return weatherStatus(s, routine).reason || true; },
    notes:function (s, routine) { return weatherStatus(s, routine).notes; },
    run:function (s, routine) { FB.weatherActionRun(s, routine.weatherAction); }
  });

  /* ---- Block: faith and church operations ---- */

  /* ---- Block: realm and war operations ---- */
  function fiscalCan(s) {
    return FB.fiscalRestriction && FB.fiscalRestriction(s) ? FB.fiscalRestriction(s) : true;
  }
  deedOperation('mercenary_company', {
    guard:function (s) { return !!s.player.war; },
    can:fiscalCan,
    run:function (s) { FB.fns.war_mercs(s); }
  });
  // The council's refusal of extraordinary taxes, or null.
  FB.councilConsentReason = function (s) {
    return FB.councilNeedsConsent && FB.councilNeedsConsent(s)
      ? FB.T('Your council will not suffer it — {term:crown_authority} is too weak ({authority}/100). Win their support, or let the crown’s rights mend with time.',
        { authority: Math.round(FB.effectiveCrownAuthority(s)) }) : null;
  };
  deedOperation('extraordinary_taxes', {
    guard:vassalsGuard,
    can:function (s) {
      const fiscal = fiscalCan(s);
      if (fiscal !== true) return fiscal;
      return FB.councilConsentReason(s) || true;
    },
    run:function (s) { FB.demandTaxes(s); }
  });
  /* Economy as data: an extraordinary levy (FBDATA.extraordinaryLevies)
     named by the routine's extraordinaryLevy field. The quote in
     js/treasury.js gives the first blocker and its terms; the levy is listed
     only while its row admits the player's realm. */
  const LEVY_OPERATION = 'extraordinary_levy';
  function levyQuote(s, routine) {
    return FB.extraordinaryLevyQuote(s, 'player', routine && routine.extraordinaryLevy);
  }
  deedOperation(LEVY_OPERATION, {
    guard:function (s, routine) {
      return FB.station.isLanded(s.player, s) && levyQuote(s, routine).days > 0;
    },
    can:function (s, routine) { return levyQuote(s, routine).reason || true; },
    notes:function (s, routine) { return FB.extraordinaryLevyNotes(s, levyQuote(s, routine)); },
    run:function (s, routine) {
      const quote = levyQuote(s, routine);
      FB.imposeExtraordinaryLevy(s, 'player', quote.id, quote);
    }
  });
  deedOperation('castellan_renewal', {
    guard:function (s) { return FB.castellanRenewalStatus(s).visible; },
    can:function (s) {
      const status = FB.castellanRenewalStatus(s);
      return status.ready ? true : status.reason;
    },
    run:function (s) { FB.renewCastellany(s); }
  });
  deedOperation('castellan_resignation', {
    guard:function (s) { return !!FB.castellanyOf(s); },
    run:function (s) { FB.endCastellany(s, 'resignation'); }
  });
  deedOperation('contingent_command', {
    guard:function (s) {
      const status = FB.militaryCommandStatus(s);
      return status.visible && !status.active;
    },
    can:function (s) {
      const status = FB.militaryCommandStatus(s);
      return status.ready ? true : status.reason;
    },
    run:function (s) { FB.beginMilitaryCommand(s); }
  });
  // A holy war host is vow-bound; withdrawal runs its own path.
  deedOperation('host_demobilization', {
    guard:function (s) {
      return !!s.player.war && !(FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(s)) &&
        !!(FB.playerHost && FB.playerHost(s));
    },
    run:function (s) { if (FB.demusterPlayerHost) FB.demusterPlayerHost(s); }
  });
  deedOperation('claim_renunciation', {
    guard:function (s) { return !!FB.fabricatedClaimOf(s); },
    run:function (s) { FB.abandonFabricatedClaim(s); }
  });

  /* ---- Block: government and sheet operations ---- */

  /* Deed routines. A routine is either one fixed transaction (effects,
     queueEvent or a named operation) or a chance with success and failure
     branches. Costs are paid first, then the success roll is drawn, then the
     chosen branch's training roll, so a chance routine keeps the draw order
     of the deed it replaced. */
  const DEED_ROUTINE_SKILLS = ['dip','mar','ste','int','lea'];
  const DEED_ROUTINE_ROLES = ['friend','rival','priest','lord'];
  // The people a routine or a roleStanding condition may name by role.
  FB.deedRoutineRoles = function () { return DEED_ROUTINE_ROLES.slice(); };
  FB.validateDeedRoutines = function (table, definitions, refs) {
    refs = refs || FBDATA;
    const errors = [], deeds = {}, messages = {};
    function object(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function fields(v, allowed, path) { for (const key of Object.keys(v)) if (allowed.indexOf(key) < 0) errors.push(path + '.' + key + ' is unsupported.'); }
    function number(n, low, high, path) { if (typeof n !== 'number' || !Number.isFinite(n) || n < low || n > high) errors.push(path + ' is out of bounds.'); }
    function effects(v, path) {
      if (!object(v)) { errors.push(path + ' must be a record.'); return; }
      fields(v,['gold','piety','prestige','popularOpinion','setFlag','opinion','followers'],path);
      if (v.followers !== undefined && FB.riseFollowers.effectFault(v.followers))
        errors.push(path + '.followers ' + FB.riseFollowers.effectFault(v.followers));
      for (const key of ['gold','piety','prestige','popularOpinion']) if (v[key] !== undefined) number(v[key],-10000,10000,path + '.' + key);
      if (v.setFlag !== undefined && (typeof v.setFlag !== 'string' || !/^[a-z][a-z0-9_]*$/.test(v.setFlag))) errors.push(path + '.setFlag needs a stable flag.');
      if (v.opinion !== undefined) {
        const opinion = v.opinion;
        if (!object(opinion)) errors.push(path + '.opinion must be a record.');
        else { fields(opinion,['role','amt'],path + '.opinion'); if (DEED_ROUTINE_ROLES.indexOf(opinion.role) < 0) errors.push(path + '.opinion.role is unsupported.'); number(opinion.amt,-100,100,path + '.opinion.amt'); }
      }
    }
    function message(m, path) {
      if (!object(m) || typeof m.key !== 'string' || !/^news\.action\.[a-z][a-z0-9_]*$/.test(m.key) || messages[m.key] || typeof m.text !== 'string' || !m.text || m.text.length > 2000) errors.push(path + ' needs unique action news and bounded text.');
      else {
        fields(m,['key','text','role'],path);
        if (m.role !== undefined && DEED_ROUTINE_ROLES.indexOf(m.role) < 0) errors.push(path + '.role is unsupported.');
        messages[m.key] = true;
      }
    }
    function chance(c, path) {
      if (!object(c)) { errors.push(path + ' must be a record.'); return; }
      fields(c,['base','terms'],path);
      number(c.base,0,1,path + '.base');
      if (c.terms !== undefined && (!Array.isArray(c.terms) || c.terms.length > 4)) { errors.push(path + '.terms needs at most four modifiers.'); return; }
      (c.terms || []).forEach(function (term, i) {
        const at = path + '.terms[' + i + ']';
        // Standing with a person in a role, divided by divisor.
        if (object(term) && term.kind === 'standing') {
          const parameters = Object.assign({}, term);
          delete parameters.kind;
          fields(parameters,['role','divisor'],at);
          if (DEED_ROUTINE_ROLES.indexOf(term.role) < 0) errors.push(at + '.role is unsupported.');
          number(term.divisor,100,10000,at + '.divisor');
          return;
        }
        if (!object(term) || term.kind !== 'skill') { errors.push(at + ' needs a skill modifier.'); return; }
        fields(term,['kind','id','perPoint'],at);
        if (DEED_ROUTINE_SKILLS.indexOf(term.id) < 0) errors.push(at + ' names an unknown skill.');
        number(term.perPoint,-0.1,0.1,at + '.perPoint');
      });
    }
    function branch(b, path) {
      if (!object(b) || !Object.keys(b).length) { errors.push(path + ' needs a branch record.'); return; }
      fields(b,['effects','training','standing','rivalHeat','queueEvent','message'],path);
      if (b.effects !== undefined) effects(b.effects,path + '.effects');
      if (b.rivalHeat !== undefined) number(b.rivalHeat,-100,100,path + '.rivalHeat');
      if (b.training !== undefined) {
        if (!object(b.training)) errors.push(path + '.training must be a record.');
        else {
          fields(b.training,['skill','chance'],path + '.training');
          if (DEED_ROUTINE_SKILLS.indexOf(b.training.skill) < 0) errors.push(path + '.training.skill is unknown.');
          number(b.training.chance,0,1,path + '.training.chance');
        }
      }
      if (b.standing !== undefined) {
        const standing = b.standing;
        if (!object(standing)) errors.push(path + '.standing must be a record.');
        else {
          fields(standing,['role','create','amount'],path + '.standing');
          if (DEED_ROUTINE_ROLES.indexOf(standing.role) < 0 || typeof standing.create !== 'boolean') errors.push(path + '.standing needs a supported role and boolean create.');
          number(standing.amount,-100,100,path + '.standing.amount');
        }
      }
      if (b.queueEvent !== undefined && !actionEventKnown(refs.events,b.queueEvent)) errors.push(path + '.queueEvent is unknown.');
      if (b.message !== undefined) message(b.message,path + '.message');
    }
    for (const d of definitions) deeds[d.id] = d;
    if (!object(table) || Object.keys(table).length > 128) return ['deedRoutines needs at most 128 records.'];
    for (const id of Object.keys(table)) {
      const d = table[id], def = deeds[id], handler = def && DEED_HANDLER_BY_ID[def.handler], path = 'deedRoutines.' + id;
      if (!def || !handler || def.handler !== 'declarative_deed' && typeof handler.run === 'function' || (refs.deedEvents || FBDATA.deedEvents)[id]) errors.push(path + ' needs an action with shared transaction dispatch.');
      if (!object(d)) { errors.push(path + ' must be a record.'); continue; }
      fields(d, ['costs','effects','queueEvent','operation','income','message','chance','success','failure','policyFields','extraordinaryLevy','weatherAction'], path);
      if (d.costs !== undefined) validateDeclarativeResourceMap(d.costs,path + '.costs',errors,true);
      if (d.operation !== undefined && (typeof d.operation !== 'string' || !Object.prototype.hasOwnProperty.call(DEED_OPERATIONS, d.operation))) errors.push(path + '.operation is unknown.');
      // The extraordinary levy operation names its FBDATA.extraordinaryLevies row.
      if ((d.operation === LEVY_OPERATION) !== (d.extraordinaryLevy !== undefined)) errors.push(path + '.extraordinaryLevy is needed by the ' + LEVY_OPERATION + ' operation and by no other.');
      else if (d.extraordinaryLevy !== undefined && (typeof d.extraordinaryLevy !== 'string' ||
          !Object.prototype.hasOwnProperty.call(refs.extraordinaryLevies || FBDATA.extraordinaryLevies || {}, d.extraordinaryLevy))) errors.push(path + '.extraordinaryLevy is unknown.');
      // The weather action operation names its action in a typed record.
      if ((d.operation === WEATHER_OPERATION) !== (d.weatherAction !== undefined)) errors.push(path + '.weatherAction is needed by the ' + WEATHER_OPERATION + ' operation and by no other.');
      else if (d.weatherAction !== undefined) errors.push.apply(errors, FB.weatherActionFaults(d.weatherAction, refs, path + '.weatherAction'));
      if (d.chance !== undefined || d.success !== undefined || d.failure !== undefined) {
        if (d.effects !== undefined || d.queueEvent !== undefined || d.operation !== undefined || d.income !== undefined || d.message !== undefined) errors.push(path + ' keeps its effects, events and news on its success and failure branches.');
        chance(d.chance,path + '.chance');
        branch(d.success,path + '.success');
        branch(d.failure,path + '.failure');
      } else {
        if ([d.effects, d.queueEvent, d.operation].filter(Boolean).length !== 1) errors.push(path + ' needs exactly one effects record, queueEvent or operation.');
        if (d.queueEvent !== undefined && !actionEventKnown(refs.events,d.queueEvent)) errors.push(path + '.queueEvent is unknown.');
        if (d.effects !== undefined) effects(d.effects,path + '.effects');
        if (d.income !== undefined) {
          if (!object(d.income) || !d.effects) errors.push(path + '.income requires effects and a tax calculation.');
          else { fields(d.income,['kind','factor','minimum'],path + '.income'); if (d.income.kind !== 'tax') errors.push(path + '.income.kind is unknown.'); number(d.income.factor,0,2,path + '.income.factor'); number(d.income.minimum,0,10000,path + '.income.minimum'); }
        }
        if (d.message !== undefined) message(d.message,path + '.message');
      }
      if (d.policyFields !== undefined) errors.push.apply(errors, deedRoutinePolicyFieldFaults(d, path + '.policyFields'));
    }
    return errors;
  };
  FB.registerDeedRoutineMessages = function () {
    Object.keys(FBDATA.deedRoutines).forEach(function (id) {
      const routine = FBDATA.deedRoutines[id];
      [routine, routine.success, routine.failure].forEach(function (part) {
        const m = part && part.message;
        if (m) FB.registerMessage(m.key,{text:m.text});
      });
    });
  };

  /* Former actionPolicies records. A routine may name, in policyFields, the
     policy fields that used to set its numbers, each mapped to a numeric path
     in the routine. A mod that still sets the old policy has its values copied
     onto the routine when it is imported; the routine validator then checks
     the copied numbers against the routine's own bounds. */
  function deedRoutinePolicyFields(routine) {
    const fields = routine && typeof routine === 'object' && !Array.isArray(routine) ? routine.policyFields : null;
    return fields && typeof fields === 'object' && !Array.isArray(fields) ? fields : null;
  }
  function routinePolicyPath(path) {
    return typeof path === 'string' && /^[A-Za-z]+(\.[A-Za-z0-9]+){0,5}$/.test(path) ? path.split('.') : null;
  }
  function routinePolicyValue(routine, path) {
    const parts = routinePolicyPath(path);
    if (!parts || parts[0] === 'policyFields') return undefined;
    let value = routine;
    for (const part of parts) {
      if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, part)) return undefined;
      value = value[part];
    }
    return value;
  }
  function deedRoutinePolicyFieldFaults(routine, path) {
    const fields = deedRoutinePolicyFields(routine), faults = [];
    if (!fields || !Object.keys(fields).length || Object.keys(fields).length > 16) return [path + ' needs one to sixteen field paths.'];
    for (const key of Object.keys(fields)) {
      if (!/^[a-z][A-Za-z0-9]*$/.test(key) || typeof routinePolicyValue(routine, fields[key]) !== 'number') faults.push(path + '.' + key + ' needs a numeric routine path.');
    }
    return faults;
  }
  function legacyRoutinePolicyFaults(id, policy, routine) {
    const at = 'actionPolicies.' + id, fields = deedRoutinePolicyFields(routine), faults = [];
    if (!policy || typeof policy !== 'object' || Array.isArray(policy) || !Object.keys(policy).length) return [at + ' needs a policy record.'];
    for (const key of Object.keys(policy)) {
      if (!Object.prototype.hasOwnProperty.call(fields, key) || typeof routinePolicyValue(routine, fields[key]) !== 'number') faults.push(at + '.' + key + ' is unsupported.');
      else if (typeof policy[key] !== 'number' || !Number.isFinite(policy[key])) faults.push(at + '.' + key + ' is outside its numeric bounds.');
    }
    return faults;
  }
  /* Former actionPolicies records of converted focuses. A focus routine may
     hold one step whose operation declares policyFields; a legacy policy of
     the focus's id copies each of those fields onto the same-named step
     field. The step's operation validator then checks the copied numbers. */
  function focusPolicyStep(routine) {
    if (!Array.isArray(routine)) return -1;
    let found = -1;
    for (let i = 0; i < routine.length; i++) {
      const step = routine[i];
      const operation = step && typeof step.kind === 'string' && actionOwn(FOCUS_OPERATIONS, step.kind) ? FOCUS_OPERATIONS[step.kind] : null;
      if (!operation || !operation.policyFields) continue;
      if (found >= 0) return -1;
      found = i;
    }
    return found;
  }
  function legacyFocusPolicyFaults(id, policy, routine) {
    const at = 'actionPolicies.' + id, index = focusPolicyStep(routine), faults = [];
    if (!policy || typeof policy !== 'object' || Array.isArray(policy) || !Object.keys(policy).length) return [at + ' needs a policy record.'];
    const fields = FOCUS_OPERATIONS[routine[index].kind].policyFields;
    for (const key of Object.keys(policy)) {
      if (fields.indexOf(key) < 0) faults.push(at + '.' + key + ' is unsupported.');
      else if (typeof policy[key] !== 'number' || !Number.isFinite(policy[key])) faults.push(at + '.' + key + ' is outside its numeric bounds.');
    }
    return faults;
  }
  /* Pure. Returns the policies left in actionPolicies and the deed and focus
     routines that take the mapped values, or null when no policy maps onto a
     routine. A faulty legacy policy stays in actionPolicies so its validator
     reports it. */
  FB.legacyActionPolicyRoutines = function (policies, routines, focusRoutines) {
    const remaining = {}, mapped = {}, focusMapped = {};
    let any = false;
    for (const id of Object.keys(policies || {})) {
      const routine = routines && routines[id], policy = policies[id];
      const focusRoutine = focusRoutines && actionOwn(focusRoutines, id) ? focusRoutines[id] : null;
      if (!deedRoutinePolicyFields(routine) && focusPolicyStep(focusRoutine) >= 0 && !legacyFocusPolicyFaults(id, policy, focusRoutine).length) {
        const next = JSON.parse(JSON.stringify(focusRoutine)), step = next[focusPolicyStep(next)];
        for (const key of Object.keys(policy)) step[key] = policy[key];
        focusMapped[id] = next;
        any = true;
        continue;
      }
      if (!deedRoutinePolicyFields(routine) || legacyRoutinePolicyFaults(id, policy, routine).length) { remaining[id] = policy; continue; }
      const next = JSON.parse(JSON.stringify(routine));
      for (const key of Object.keys(policy)) {
        const parts = routinePolicyPath(next.policyFields[key]);
        let target = next;
        for (let i = 0; i < parts.length - 1; i++) target = target[parts[i]];
        target[parts[parts.length - 1]] = policy[key];
      }
      mapped[id] = next;
      any = true;
    }
    return any ? { actionPolicies:remaining, deedRoutines:mapped, focusRoutines:focusMapped } : null;
  };

  function deedRoutineEffects(state, routine) {
    const effects = Object.assign({}, routine.effects);
    if (routine.income) effects.gold = (effects.gold || 0) + Math.max(routine.income.minimum, Math.round(FB.playerTax(state) * routine.income.factor));
    return effects;
  }
  /* Terms add in declared order. A standing term reads the person in its role
     without creating one; nobody in the role adds nothing. */
  function deedRoutineChance(state, routine) {
    let chance = routine.chance.base;
    for (const term of routine.chance.terms || []) {
      if (term.kind === 'standing') {
        const person = FB.getRole(state, term.role, false);
        chance += person ? FB.standingOf(state, { kind:'character', id:person.id }) / term.divisor : 0;
      } else chance += FB.skillOf(me(state), term.id) * term.perPoint;
    }
    return FB.clamp(chance, 0, 1);
  }
  // A message naming a role's person passes that person's name as {name}.
  function deedRoutineMessage(state, message) {
    const person = message.role ? FB.getRole(state, message.role, false) : null;
    return FB.message(message.key, message.role ? { name:person ? person.name : '' } : {});
  }
  function deedRoutineImpacts(state, def, branch) {
    const rows = branch.effects ? FB.previewEventOption(state,{id:def.id},{effects:branch.effects},{}).sections.reduce(function (all,section) { return all.concat(section.impacts); },[]) : [];
    if (branch.standing && branch.standing.amount) rows.push({ type:'standing', amount:branch.standing.amount, reward:branch.standing.amount > 0, targetKind:'role', role:branch.standing.role });
    if (branch.rivalHeat) rows.push({ type:'rivalHeat', amount:branch.rivalHeat, reward:false });
    if (branch.queueEvent) rows.push({ type:'queue', eventId:branch.queueEvent });
    return rows;
  }
  function deedRoutinePreview(state, def, routine) {
    if (routine.chance) {
      const out = declarativeDeedPreview(state,{costs:routine.costs},!def.noConsume), chance = deedRoutineChance(state,routine);
      out.chance = chance;
      out.notes = [FB.T('Success chance: {chance}%', {chance:Math.round(chance * 1000) / 10})];
      for (const row of deedRoutineImpacts(state,def,routine.success)) out.notes.push(FB.T('On success: {effect}', {effect:FB.eventImpactText(state,row,'resolved')}));
      if (routine.success.training) out.notes.push(FB.T('Training on success: {chance}%.', {chance:routine.success.training.chance * 100}));
      for (const row of deedRoutineImpacts(state,def,routine.failure)) out.notes.push(FB.T('On failure: {effect}', {effect:FB.eventImpactText(state,row,'resolved')}));
      if (routine.failure.training) out.notes.push(FB.T('Training on failure: {chance}%.', {chance:routine.failure.training.chance * 100}));
      return out;
    }
    const out = declarativeDeedPreview(state,{costs:routine.costs,queueEvent:routine.queueEvent},!def.noConsume);
    if (routine.effects) out.effects = FB.previewEventOption(state,{id:def.id},{effects:deedRoutineEffects(state,routine)},{}).sections.reduce(function (rows,section) { return rows.concat(section.impacts); },[]);
    // An operation may describe its terms as Details lines.
    const operation = routine.operation ? DEED_OPERATIONS[routine.operation] : null;
    if (operation && operation.notes) out.notes = (out.notes || []).concat(operation.notes(state, routine));
    return out;
  }
  /* The training roll is drawn before the effects apply, and a missed roll
     still applies a zero skill change, as the converted deeds always did. */
  function runDeedRoutineBranch(state, id, routine, branch, eventContext) {
    const effects = Object.assign({}, branch.effects);
    if (branch.training) {
      effects.skills = {};
      effects.skills[branch.training.skill] = FB.chance(branch.training.chance) ? 1 : 0;
    }
    if (Object.keys(effects).length) FB.applyEffects(state,effects);
    if (branch.standing && branch.standing.amount) {
      const target = routineStandingTarget(state,branch.standing);
      if (target) FB.adjustStanding(state,target,branch.standing.amount,'deed:' + id);
    }
    if (branch.rivalHeat !== undefined) FB.changeRivalHeat(state,branch.rivalHeat);
    if (branch.queueEvent) FB.queueEvent(state,branch.queueEvent,eventContext ? eventContext(state,routine) : {});
    if (branch.message) FB.news(state,deedRoutineMessage(state,branch.message));
  }
  function runDeedRoutine(state, id, routine, eventContext) {
    // An operation's guard and can are checked again before anything is paid.
    const operation = routine.operation ? DEED_OPERATIONS[routine.operation] : null;
    if (operation && (operation.guard && !operation.guard(state, routine) || operation.can && operation.can(state, routine) !== true)) return false;
    if (!declarativeCostStatus(state,routine).ready) return false;
    for (const resource of Object.keys(routine.costs || {})) state.player[resource] -= routine.costs[resource];
    if (routine.chance) {
      runDeedRoutineBranch(state,id,routine,FB.chance(deedRoutineChance(state,routine)) ? routine.success : routine.failure,eventContext);
      return true;
    }
    if (operation) operation.run(state, routine);
    if (routine.effects) FB.applyEffects(state,deedRoutineEffects(state,routine));
    if (routine.queueEvent) FB.queueEvent(state,routine.queueEvent,eventContext ? eventContext(state,routine) : {});
    if (routine.message) FB.news(state,deedRoutineMessage(state,routine.message));
    return true;
  }

  FB.validateDeedEvents = function (table, definitions, refs) {
    refs = refs || FBDATA;
    const errors = [], deeds = {};
    for (const d of definitions) deeds[d.id] = d;
    if (!table || typeof table !== 'object' || Array.isArray(table) || Object.keys(table).length > 128) return ['deedEvents must be a bounded event-binding table.'];
    for (const id of Object.keys(table)) {
      const def = deeds[id], handler = def && DEED_HANDLER_BY_ID[def.handler];
      if (!def || !handler || typeof handler.run === 'function') errors.push('deedEvents.' + id + ' needs a deed with shared event dispatch.');
      if (typeof table[id] !== 'string' || !(refs.events || FBDATA.events).some(function (event) { return event.id === table[id]; })) errors.push('deedEvents.' + id + ' names an unknown event.');
    }
    return errors;
  };

  /* Focus routine operations. Each named kind declares its parameter fields
     (every step also has kind) and a pure validator of their types and
     bounds, and takes part in the shared routine through
     optional parts: gain (pure seasonal yield), tick (the daily work, the only
     part that may draw randomness, in declared step order) and preview
     (pure). A routine step names its kind; unknown kinds are rejected.

     The registry is laid out in labelled blocks, one per owning area. A new
     kind is added only inside the block for its area, so separate changes
     never edit the same lines. Validators receive a shared helper record:
     errors, refs, skills and the object, fields and number checks. */
  const FOCUS_OPERATIONS = {};
  function focusOperation(kind, spec) { FOCUS_OPERATIONS[kind] = spec; }
  FB.focusRoutineOperationKinds = function () { return Object.keys(FOCUS_OPERATIONS); };

  /* ---- Block: shared work operations ---- */
  function validateYieldStep(d, at, v) {
    if (d.kind === 'resource' && DECLARATIVE_RESOURCES.indexOf(d.resource) < 0) v.errors.push(at + '.resource is unknown.');
    if (d.balanceRange !== undefined || d.range !== undefined) {
      const range = d.range || (v.refs.balance || FBDATA.balance)[d.balanceRange];
      if (d.base !== undefined || d.balanceRange !== undefined && d.range !== undefined || !Array.isArray(range) || range.length !== 2 || range[0] > range[1] || range.some(function (n) { return !Number.isFinite(n) || Math.abs(n) > 100000; })) v.errors.push(at + '.balanceRange needs a bounded numeric pair instead of base.');
    } else v.number(d.base, -100000, 100000, at + '.base');
    if (d.terms !== undefined && (!Array.isArray(d.terms) || d.terms.length > 8)) v.errors.push(at + '.terms needs at most eight modifiers.');
    else for (const term of d.terms || []) {
      if (!v.object(term)) { v.errors.push(at + ' has an invalid modifier.'); continue; }
      if (term.kind === 'skill') {
        v.fields(term, ['kind','id','divisor','cap'], at + '.terms');
        if (term.cap !== undefined) v.number(term.cap, 0, 10000, at + '.cap');
        if (v.skills.indexOf(term.id) < 0) v.errors.push(at + ' names an unknown skill.');
        v.number(term.divisor, 1, 10000, at + '.divisor');
      } else if (term.kind === 'flag') {
        v.fields(term, ['kind','id','amount'], at + '.terms');
        if (typeof term.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(term.id)) v.errors.push(at + ' has an invalid flag.');
        v.number(term.amount, -100000, 100000, at + '.amount');
      } else if (term.kind === 'trait') {
        v.fields(term, ['kind','id'], at + '.terms');
        if (term.id !== 'prayerPiety' || d.resource !== 'piety') v.errors.push(at + ' has an unsupported trait yield channel.');
      } else if (term.kind === 'specialization') {
        v.fields(term, ['kind','id'], at + '.terms');
        const channel = d.kind === 'research' ? 'focusResearch' : d.resource === 'gold' ? 'focusGold' : d.resource === 'prestige' ? 'focusPrestige' : null;
        if (term.id !== channel) v.errors.push(at + ' has an incompatible specialization channel.');
      } else if (term.kind === 'income') {
        v.fields(term, ['kind','id','factor'], at + '.terms');
        if (d.resource !== 'gold' || ['tax','bishopric'].indexOf(term.id) < 0) v.errors.push(at + ' names an unsupported income source.');
        v.number(term.factor, 0, 1, at + '.factor');
      } else v.errors.push(at + ' has an unknown modifier kind.');
    }
  }
  focusOperation('resource', {
    fields:['resource','base','balanceRange','range','terms'],
    validate:validateYieldStep,
    gain:function (state, step, gain) { gain[step.resource] = (gain[step.resource] || 0) + routineResource(state, step, false); },
    tick:function (state, id, step) { state.player[step.resource] += routineResource(state, step, true) / D; }
  });
  focusOperation('research', {
    fields:['base','balanceRange','range','terms'],
    validate:validateYieldStep,
    tick:function (state, id, step) { FB.addResearch(state, routineResource(state, step, true) / D); },
    preview:function (state, step, preview) { preview.notes.push(FB.T('Research: {amount} per season', { amount:routineResource(state,step,false) })); }
  });
  focusOperation('health', {
    fields:['amount'],
    validate:function (d, at, v) { v.number(d.amount, -.1, .1, at + '.amount'); },
    tick:function (state, id, step) { me(state).health = FB.clamp(me(state).health + step.amount, 0, 10); },
    preview:function (state, step, preview) { preview.daily.push({ type:'health', amount:FB.clamp(me(state).health + step.amount, 0, 10) - me(state).health }); }
  });
  focusOperation('countySupport', {
    fields:['amount'],
    validate:function (d, at, v) { v.number(d.amount, -100, 100, at + '.amount'); },
    tick:function (state, id, step) { FB.setCountySupport(state, state.player.provinceId, FB.clamp(FB.countySupportBase(state, state.player.provinceId) + step.amount / D, -100, 100)); },
    preview:function (state, step, preview) { preview.notes.push(FB.T('County support: {amount} per season', { amount:step.amount })); }
  });
  focusOperation('followers', {
    fields:['amount'],
    validate:function (d, at, v) { v.number(d.amount, -100, 100, at + '.amount'); },
    tick:function (state, id, step) { FB.riseFollowers.company(state, step.amount); },
    preview:function (state, step, preview) { preview.notes.push(FB.T('Loyalty of your followers: {amount} per season', { amount:step.amount })); }
  });
  focusOperation('standing', {
    fields:['role','create','amount','specialization'],
    validate:function (d, at, v) {
      if (d.specialization !== undefined && d.specialization !== 'focusStanding') v.errors.push(at + '.specialization is unknown.');
      if (['lord','priest','liege','liegeOrLord','administration','faithHead','localBishop','faithHeadOrBishop'].indexOf(d.role) < 0 || typeof d.create !== 'boolean') v.errors.push(at + ' needs a supported role and boolean create.');
      v.number(d.amount, -100, 100, at + '.amount');
    },
    tick:function (state, id, step) {
      const amount = routineStandingAmount(state, step);
      if (!amount) return;
      const target = routineStandingTarget(state, step);
      if (target) FB.adjustStanding(state, target, amount / D, 'focus:' + id);
    },
    preview:function (state, step, preview) {
      preview.notes.push(FB.T('Standing with {role}: {amount} per season', {
        role:routineStandingRoleText(step.role), amount:routineStandingAmount(state, step)
      }));
    }
  });
  focusOperation('trait', {
    fields:['id','chance'],
    validate:function (d, at, v) {
      if (!actionOwn(v.refs.traits, d.id)) v.errors.push(at + ' names an unknown trait.');
      v.number(d.chance, 0, 1, at + '.chance');
    },
    tick:function (state, id, step) { if (dch(step.chance)) FB.addTrait(me(state), step.id); },
    preview:function (state, step, preview) {
      preview.notes.push(FB.T('{trait}: {chance}% chance per season', {
        trait:FB.dataText(state, state.player.charId, 'trait', step.id, FBDATA.traits[step.id], 'name', {}),
        chance:Math.round((1 - Math.pow(1 - step.chance / D, D)) * 1000) / 10
      }));
    }
  });
  focusOperation('training', {
    fields:['chance','skill','skills','sexSkills'],
    validate:function (d, at, v) {
      v.number(d.chance, 0, 1, at + '.chance');
      if ([d.skill,d.skills,d.sexSkills].filter(function (value) { return value !== undefined; }).length !== 1) v.errors.push(at + ' needs exactly one skill selector.');
      const selected = d.skill ? [d.skill] : d.skills || (v.object(d.sexSkills) ? [d.sexSkills.f,d.sexSkills.m] : []);
      if (!Array.isArray(selected) || !selected.length || selected.length > 5 || selected.some(function (k) { return v.skills.indexOf(k) < 0; })) v.errors.push(at + ' needs known training skills.');
      if (d.sexSkills && v.object(d.sexSkills)) v.fields(d.sexSkills, ['f','m'], at + '.sexSkills');
    },
    tick:function (state, id, step) {
      if (skillDch(step.chance)) skillUp(state, step.skills ? FB.pick(step.skills) : step.sexSkills ? step.sexSkills[me(state).sex] : step.skill);
    },
    preview:function (state, step, preview) {
      const selected = step.skills || [step.sexSkills ? step.sexSkills[me(state).sex] : step.skill];
      const rate = FBDATA.balance.focusSkillGainRate === undefined ? 1 : FBDATA.balance.focusSkillGainRate;
      const daily = FB.clamp(step.chance * rate / D, 0, 1) / selected.length;
      for (const skill of selected) preview.training.push({ skill:skill, dailyChance:daily, seasonChance:1 - Math.pow(1 - daily, D) });
    }
  });

  /* ---- Block: commoner and career work operations ----
     Trusted work algorithms for ordinary households. Besides gain, tick and
     preview an operation may declare exclusive (while true, this step does the
     day's work alone and later steps are skipped), guard (a reason the focus
     cannot be chosen now, a protected guard), and label or desc (text that
     replaces the focus record's own while it applies). */

  /* A step takes its numbers from a named actionPolicies record (policy) or
     carries them itself, never both. */
  function routinePolicyNumbers(step) {
    return step.policy !== undefined ? FBDATA.actionPolicies[step.policy] : step;
  }
  function validatePolicyNumbers(d, at, v, bounds) {
    const policies = v.refs.actionPolicies || FBDATA.actionPolicies;
    let source = d, path = at;
    if (d.policy !== undefined) {
      source = typeof d.policy === 'string' && actionOwn(policies, d.policy) ? policies[d.policy] : null;
      path = at + '.policy';
      if (!v.object(source)) { v.errors.push(at + '.policy names no action policy.'); return; }
      for (const key of Object.keys(bounds)) {
        if (d[key] !== undefined) v.errors.push(at + '.' + key + ' cannot be set beside a policy.');
      }
    }
    for (const key of Object.keys(bounds)) v.number(source[key], bounds[key][0], bounds[key][1], path + '.' + key);
  }
  function routineRange(step) {
    return step.range !== undefined ? step.range : FBDATA.balance[step.balanceRange];
  }
  function validateRoutineRange(d, at, v) {
    const balance = v.refs.balance || FBDATA.balance;
    const range = d.range !== undefined ? d.range
      : typeof d.balanceRange === 'string' && actionOwn(balance, d.balanceRange) ? balance[d.balanceRange] : null;
    if ((d.range === undefined) === (d.balanceRange === undefined) || !Array.isArray(range) ||
        range.length !== 2 || range.some(function (n) { return !Number.isFinite(n) || Math.abs(n) > 100000; }) ||
        range[0] > range[1]) {
      v.errors.push(at + ' needs exactly one of range or balanceRange naming a low and high number.');
    }
  }

  /* Household service: while an appointment is active its work replaces the
     rest of the routine. The household service system credits that work only
     under the Toil focus it appoints; the suspension reason is a protected guard. */
  function householdServiceWorking(state) {
    const service = state && state.player && FB.householdServiceRecord &&
      FB.householdServiceRecord(state);
    return !!(service && service.status === 'active');
  }
  focusOperation('householdService', {
    fields:[],
    validate:function () {},
    exclusive:householdServiceWorking,
    guard:function (state) {
      if (!householdServiceWorking(state)) return '';
      const status = FB.householdServiceStatus(state);
      return status.record && status.record.status === 'active' && !status.workReady
        ? status.reason || FB.T('This appointment is suspended.') : '';
    },
    gain:function (state, step, gain) {
      if (!householdServiceWorking(state)) return;
      const service = FB.householdServiceRecord(state);
      gain.gold = (gain.gold || 0) + FBDATA.householdServiceRoles[service.roleId].wage;
    },
    tick:function (state) { if (householdServiceWorking(state)) FB.tickHouseholdService(state); },
    label:function (state) {
      return householdServiceWorking(state) ? FB.householdServiceFocusLabel(state) : '';
    },
    desc:function (state) {
      if (!householdServiceWorking(state)) return '';
      const service = FB.householdServiceRecord(state);
      return FB.T(
        'Earn {money:pay} per 90 working days. Every 90 working days brings training, patron Standing and credit for one ordinary labor duty due within 180 days. Other dues remain. Rest and other focuses keep the appointment but earn no service pay or progress.',
        {pay:FBDATA.householdServiceRoles[service.roleId].wage});
    }
  });

  /* A serf's harvest: a wage drawn from the range, scaled by the provisions
     market and local conflict (FB.serfHarvestQuote), then the injury roll. A
     serf under a tenure with its own work text shows that label and description. */
  const SERF_HARVEST_NUMBERS = { injuryChance:[0, 1], injuryHealth:[0, 10] };
  function tenureWorkText(state, field, keyField) {
    if (!state || !state.player || !FB.station.isSerf(state.player, state) ||
        !FB.activeSerfTenure) return '';
    const tenure = FB.activeSerfTenure(state);
    const arch = tenure && FBDATA.tenureArchetypes &&
      FBDATA.tenureArchetypes[tenure.archetypeId];
    if (!arch || !arch[keyField] || !FB.tenureText) return '';
    return FB.tenureText(state, state.player.charId, 'tenureArchetype',
      tenure.archetypeId, arch, field, keyField);
  }
  focusOperation('serfHarvest', {
    fields:['range','balanceRange','policy'].concat(Object.keys(SERF_HARVEST_NUMBERS)),
    validate:function (d, at, v) {
      validateRoutineRange(d, at, v);
      validatePolicyNumbers(d, at, v, SERF_HARVEST_NUMBERS);
    },
    gain:function (state, step, gain) {
      const range = routineRange(step);
      gain.gold = (gain.gold || 0) + FB.serfHarvestQuote(state, (range[0] + range[1]) / 2).gold;
    },
    tick:function (state, id, step) {
      const range = routineRange(step), numbers = routinePolicyNumbers(step);
      const base = FB.rf(range[0], range[1]);
      state.player.gold += FB.serfHarvestQuote(state, base).gold / D;
      if (dch(numbers.injuryChance)) {
        me(state).health = Math.max(0, me(state).health - numbers.injuryHealth);
        FB.news(state, FB.msg('news.action.labor_hurts', 'The labor grinds you down.', {}));
      }
    },
    preview:function (state, step, preview) {
      const numbers = routinePolicyNumbers(step);
      preview.notes.push(FB.T('Each season, injury risk: {chance}%; health lost per injury: {health}.', {
        chance:Math.round((1 - Math.pow(1 - numbers.injuryChance / D, D)) * 1000) / 10,
        health:numbers.injuryHealth
      }));
    },
    label:function (state) { return tenureWorkText(state, 'workLabel', 'workLabelKey'); },
    desc:function (state) {
      const text = tenureWorkText(state, 'workDescription', 'workDescriptionKey');
      return text ? text + ' ' + FB.T('Earns harvest income; does not train skills.') : '';
    }
  });

  /* Stock trading: an expected seasonal profit from Stewardship, cut while
     the household's coin is below the stock threshold, and Stewardship training. */
  const STOCK_TRADING_NUMBERS = {
    successBase:[0, 1], skillChance:[0, .1], profitBase:[0, 100], profitSkillDivisor:[1, 100],
    loss:[0, 100], stockThreshold:[0, 10000], poorStockFactor:[0, 1], minimum:[0, 100],
    trainingChance:[0, 1]
  };
  function stockTradingGold(state, numbers) {
    const ste = FB.skillOf(me(state), 'ste');
    const c = numbers.successBase + ste * numbers.skillChance;
    let g = c * (numbers.profitBase + ste / numbers.profitSkillDivisor) - (1 - c) * numbers.loss; // expected seasonal profit
    if (state.player.gold < numbers.stockThreshold) g *= numbers.poorStockFactor;
    return Math.max(numbers.minimum, g) + craftTradeFocusGold(state);
  }
  focusOperation('stockTrading', {
    fields:['policy'].concat(Object.keys(STOCK_TRADING_NUMBERS)),
    validate:function (d, at, v) { validatePolicyNumbers(d, at, v, STOCK_TRADING_NUMBERS); },
    gain:function (state, step, gain) {
      gain.gold = (gain.gold || 0) + stockTradingGold(state, routinePolicyNumbers(step));
    },
    tick:function (state, id, step) {
      const numbers = routinePolicyNumbers(step);
      state.player.gold += stockTradingGold(state, numbers) / D;
      if (skillDch(numbers.trainingChance)) skillUp(state, 'ste');
    },
    preview:function (state, step, preview) {
      FOCUS_OPERATIONS.training.preview(state,
        { chance:routinePolicyNumbers(step).trainingChance, skill:'ste' }, preview);
    },
    desc:function (state, step) {
      return state.player.gold < routinePolicyNumbers(step).stockThreshold
        ? FB.T('Little stock, little profit — but a start.') : '';
    }
  });

  /* ---- Block: noble, ruler, church and situational operations ---- */
  /* Description values. An operation's optional describe part adds named
     values a focus description may show (see focusRoutineDescValues). The
     shared standing operation names the first standing step's seasonal
     amount and its recipient, read without creating anyone. */
  FOCUS_OPERATIONS.standing.describe = function (state, step, values) {
    if (values.standing !== undefined) return;
    values.standing = routineStandingAmount(state, step);
    const target = routineStandingTarget(state, Object.assign({}, step, { create:false }));
    const recipient = target && (target.kind === 'realm' ? state.realms[target.id] : state.chars[target.id]);
    values.recipient = recipient ? recipient.name : FB.T('your lord or patron');
  };
  /* A training part inside an operation previews like a training step. */
  function operationTrainingPreview(state, chance, skill, preview) {
    FOCUS_OPERATIONS.training.preview(state, { chance:chance, skill:skill }, preview);
  }
  function validateOperationSkill(d, at, v) {
    if (v.skills.indexOf(d.skill) < 0) v.errors.push(at + '.skill names an unknown skill.');
  }
  function holyWarHostActive(state) {
    return !!(FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(state));
  }

  /* The hosts a player may lead: the player's own war, a great holy war host,
     a ruler's contingent or a liege's host at war. */
  const FIELD_COMMAND_HOSTS = { anyOf:[{ atWar:true }, { holyWarHost:true }, { militaryCommand:true },
    { liegeHost:true }] };
  /* Without any of those, the following the player heads and commands while
     it has a host to lead (FB.followingInField), or null. Pure. */
  function fieldCommandFollowing(state) {
    if (FB.actionConditions.met(state, FIELD_COMMAND_HOSTS)) return null;
    const rid = commandFollowing(state);
    return rid && FB.followingInField && FB.followingInField(state, rid) ? rid : null;
  }

  /* Field command: the player leads a host. In the player's own war each day
     counts toward the next field battle; a great holy war host has no patron;
     otherwise the ruler who commissioned the contingent, or the liege whose
     host the player rides with, gains standing. Without any of those, the
     head of a following at war or with a host in the field steadies its hosts
     as Ride among the columns does (FB.steadyFollowingHosts). The training
     roll follows the command work. It applies only while the player has one
     of these hosts to lead. policyFields names the fields a former
     actionPolicies record of the focus's id still sets. */
  focusOperation('fieldCommand', {
    fields:['standing','trainingChance','skill'],
    policyFields:['standing','trainingChance'],
    validate:function (d, at, v) {
      v.number(d.standing, -100, 100, at + '.standing');
      v.number(d.trainingChance, 0, 1, at + '.trainingChance');
      validateOperationSkill(d, at, v);
    },
    applies:function (state) {
      return FB.actionConditions.met(state, FIELD_COMMAND_HOSTS) || !!fieldCommandFollowing(state);
    },
    tick:function (state, id, step) {
      if (state.player.war) state.player.war.led = (state.player.war.led || 0) + 1;
      else if (!holyWarHostActive(state)) {
        const following = fieldCommandFollowing(state);
        if (following) FB.steadyFollowingHosts(state, following);
        else {
          const command = FB.activeMilitaryCommand && FB.activeMilitaryCommand(state);
          const patronId = command ? command.patronRealmId : state.player.liege;
          FB.adjustStanding(state, FB.political.realmReference(patronId), step.standing / D, 'focus:' + id);
        }
      }
      if (skillDch(step.trainingChance)) skillUp(state, step.skill);
    },
    preview:function (state, step, preview) {
      operationTrainingPreview(state, step.trainingChance, step.skill, preview);
      if (state.player.war || holyWarHostActive(state)) return;
      const following = fieldCommandFollowing(state);
      if (!following) {
        preview.notes.push(FB.T('Patron Standing per season: {amount}.', { amount:step.standing }));
        return;
      }
      const read = FB.followingHostReadiness(state, following);
      if (read.wars) {
        preview.notes.push(FB.T('Host readiness: each day at war adds to your hosts’ next field battle, up to +{max}% battle power after {days} days. Now: +{now}%.', {
          max:commandPercent(read.fullBonus), days:read.fullDays, now:commandPercent(read.bonus) }));
      } else {
        preview.notes.push(FB.T('Host readiness: builds only while your following is at war, up to +{max}% battle power after {days} days.', {
          max:commandPercent(read.fullBonus), days:read.fullDays }));
      }
    },
    /* command: ownWar (also for a following's host), holyWar,
       rankedContingent (a rise path names the rank a field victory may win,
       as rank) or baronyContingent; none while the player rides with the
       liege's host. */
    describe:function (state, step, values) {
      if (state.player.war || fieldCommandFollowing(state)) values.command = 'ownWar';
      else if (holyWarHostActive(state)) values.command = 'holyWar';
      else if (FB.activeMilitaryCommand && FB.activeMilitaryCommand(state)) {
        const names = FB.risePaths.names(state);
        values.command = names ? 'rankedContingent' : 'baronyContingent';
        if (names) values.rank = names[3];
      }
    }
  });

  /* Plot progress: the player's plot gains power from the skill, may be
     discovered, and springs its resolution event once it has the power it
     needs. A hostile plot runs through the intrigue engine. A missing plot
     record ends the plot; a plot whose target is no longer valid ends with
     news. The training roll comes after the power gain, and only on the days
     the plot works, as before. */
  focusOperation('plotProgress', {
    fields:['powerBase','powerSkillDivisor','trainingChance','discoveryCap','discoveryBase','exposureFactor','skill'],
    policyFields:['powerBase','powerSkillDivisor','trainingChance','discoveryCap','discoveryBase','exposureFactor'],
    validate:function (d, at, v) {
      v.number(d.powerBase, 0, 100, at + '.powerBase');
      v.number(d.powerSkillDivisor, 1, 100, at + '.powerSkillDivisor');
      for (const key of ['trainingChance','discoveryCap','discoveryBase','exposureFactor']) v.number(d[key], 0, 1, at + '.' + key);
      if (d.discoveryBase > d.discoveryCap) v.errors.push(at + '.discoveryBase exceeds its cap.');
      validateOperationSkill(d, at, v);
    },
    tick:function (state, id, step) {
      const pl = state.player.plot;
      if (!pl) return;
      const def = FBDATA.plots[pl.id];
      if (!def) { state.player.plot = null; return; }
      if (def.hostile && FB.intrigueTickPlayerPlot) {
        FB.intrigueTickPlayerPlot(state);
        if (skillDch(step.trainingChance)) skillUp(state, step.skill);
        return;
      }
      if (def.target && !FB.plotTargetValid(state, def, pl.context)) {
        const lost = FB.plotContextLabel(state, def, pl.context);
        if (def.target === 'border_county_without_dejure') {
          FB.news(state, FB.msg('news.action.plot_target_lost',
            '🕸 The plot ends: {province} is no longer a valid target.',
            {
              province:lost || FB.messageParam(
                FB.message('fx.param.the_county', {})
              )
            }));
        } else {
          FB.news(state, FB.msg('news.action.plot_semantic_target_lost',
            '🕸 The plot ends: {target} is no longer a valid target.',
            {
              target:lost || FB.messageParam(FB.msg(
                'fx.param.the_intended_target', 'the intended target', {}
              ))
            }));
        }
        FB.fns.plot_end(state);
        return;
      }
      pl.power += (step.powerBase + FB.skillOf(me(state), step.skill) / step.powerSkillDivisor) / D;
      if (skillDch(step.trainingChance)) skillUp(state, step.skill);
      if (pl.sprung) return;
      if (dch(Math.min(step.discoveryCap, step.discoveryBase + (pl.exposure || 0) * step.exposureFactor))) {
        pl.sprung = 1;
        const discoveredCtx = {};
        for (const key in (pl.context || {})) discoveredCtx[key] = pl.context[key];
        discoveredCtx.plotId = pl.id;
        FB.queueEvent(state, 'plot_discovered', discoveredCtx);
        return;
      }
      if (pl.power >= def.need) {
        pl.sprung = 1;
        const resolutionCtx = {};
        for (const key in (pl.context || {})) resolutionCtx[key] = pl.context[key];
        resolutionCtx.plotId = pl.id;
        FB.queueEvent(state, def.event, resolutionCtx);
      }
    },
    preview:function (state, step, preview) {
      operationTrainingPreview(state, step.trainingChance, step.skill, preview);
      const plot = state.player.plot, def = plot && FBDATA.plots[plot.id];
      if (!def || def.hostile) return;
      preview.notes.push(FB.T('Plot power per season: {amount}.', { amount:step.powerBase + FB.skillOf(me(state), step.skill) / step.powerSkillDivisor }));
      const chance = Math.min(step.discoveryCap, step.discoveryBase + (plot.exposure || 0) * step.exposureFactor);
      preview.notes.push(FB.T('Discovery risk per season: {chance}%.', { chance:Math.round((1 - Math.pow(1 - chance / D, D)) * 1000) / 10 }));
    },
    /* plot: inMotion while a plot runs, with power and needed (the plot's
       power and need); none without one. */
    describe:function (state, step, values) {
      const pl = state.player.plot;
      if (!pl) return;
      const def = FBDATA.plots[pl.id];
      values.plot = 'inMotion';
      values.power = Math.floor(pl.power);
      values.needed = def ? def.need : '?';
    }
  });

  /* Research patronage: learned people funded by the household add to the
     nation's research, banked while no technology is under way. The yield
     uses the research step's arithmetic. */
  focusOperation('researchPatronage', {
    fields:FOCUS_OPERATIONS.research.fields.slice(),
    validate:function (d, at, v) { validateYieldStep(Object.assign({}, d, { kind:'research' }), at, v); },
    tick:FOCUS_OPERATIONS.research.tick,
    preview:FOCUS_OPERATIONS.research.preview,
    /* patronage: nationalProject while the nation researches a technology,
       named as technology; none while the work is banked. */
    describe:function (state, step, values) {
      const record = FB.realmTechRecord(state);
      const activeId = record.active && record.active[0];
      const active = activeId && FBDATA.tech[activeId];
      if (!active) return;
      values.patronage = 'nationalProject';
      values.technology = FB.dataText(state, state.player.charId, 'tech', activeId, active, 'name', {});
    }
  });

  /* ---- Block: command operations for leaders of a following ---- */
  /* Command operations work on the following the player heads, through the
     module that owns each value. Each declares a pure applies(state). A
     routine is offered only while at least one of its steps applies; a step
     whose kind has no applies test, such as training, always does. Custody
     or a lapsed commission keeps the headship but suspends command, so no
     command step applies then. Each preview says whether its effect applies
     and, if not, why. */
  const COMMAND_COUNCIL_DAYS = 30;
  function commandState(state) {
    const M = FB.mobile, rid = M && M.headedFollowing ? M.headedFollowing(state) : null;
    const leader = rid ? M.leader(state, rid) : null;
    return { rid:rid, commanding:!!leader && leader.id === state.player.charId };
  }
  function commandFollowing(state) {
    const command = commandState(state);
    return command.commanding ? command.rid : null;
  }
  // The living person who issued the commanded following's commission, or null.
  function commandSuperior(state) {
    const rid = commandFollowing(state);
    const issuer = rid ? FB.mobile.commandIssuer(state, rid) : null;
    const c = issuer && issuer.characterId ? state.chars[issuer.characterId] : null;
    return c && !c.dead && c.id !== state.player.charId ? c : null;
  }
  // Columns of the commanded following whose captain has a loyalty value.
  function commandCaptainColumns(state) {
    const rid = commandFollowing(state), r = rid ? FB.mobile.row(state, rid) : null;
    if (!r || !r.columns || !FB.mobile.captainLoyalty) return [];
    return r.columns.entries.filter(function (c) {
      return !!FB.mobile.captainLoyalty(state, rid, c.id);
    }).map(function (c) { return c.id; });
  }
  function commandCouncil(state) {
    const rid = commandFollowing(state);
    return rid ? FB.mobile.councilSupportMembers(state, rid) : null;
  }
  function commandAmount(d, at, v) { v.number(d.amount, -100, 100, at + '.amount'); }
  function commandPercent(fraction) { return Math.round(fraction * 1000) / 10; }
  focusOperation('hostReadiness', {
    fields:[],
    validate:function () {},
    applies:function (state) {
      const rid = commandFollowing(state);
      return !!rid && FB.followingHostReadiness(state, rid).hosts > 0;
    },
    tick:function (state) {
      const rid = commandFollowing(state);
      if (rid) FB.steadyFollowingHosts(state, rid);
    },
    preview:function (state, step, preview) {
      const command = commandState(state);
      const read = command.commanding ? FB.followingHostReadiness(state, command.rid) : null;
      if (command.rid && !command.commanding) {
        preview.notes.push(FB.T('Host readiness does not apply while your command is suspended.'));
      } else if (!read || !read.hosts) {
        preview.notes.push(FB.T('Host readiness does not apply: you have no host to lead.'));
      } else if (!read.wars) {
        preview.notes.push(FB.T('Host readiness: builds only while your following is at war, up to +{max}% battle power after {days} days.', {
          max:commandPercent(read.fullBonus), days:read.fullDays }));
      } else {
        preview.notes.push(FB.T('Host readiness: each day at war adds to your hosts’ next field battle, up to +{max}% battle power after {days} days. Now: +{now}%.', {
          max:commandPercent(read.fullBonus), days:read.fullDays, now:commandPercent(read.bonus) }));
      }
    }
  });
  focusOperation('memberSupport', {
    fields:['amount'],
    validate:commandAmount,
    applies:function (state) {
      const members = commandCouncil(state);
      return !!members && members.length > 0;
    },
    tick:function (state, id, step) {
      const rid = commandFollowing(state);
      if (rid) FB.mobile.changeMemberSupport(state, rid, step.amount / D);
    },
    preview:function (state, step, preview) {
      const command = commandState(state), members = commandCouncil(state);
      if (command.rid && !command.commanding) {
        preview.notes.push(FB.T('Member support does not apply while your command is suspended.'));
      } else if (!members) {
        preview.notes.push(FB.T('Member support does not apply: your following does not track it.'));
      } else if (!members.length) {
        preview.notes.push(FB.T('Member support does not apply: no member besides your captains can sit in council.'));
      } else {
        preview.notes.push(FB.T('Support of your following’s members: {amount} per season', { amount:step.amount }));
      }
    }
  });
  focusOperation('superiorStanding', {
    fields:['amount'],
    validate:commandAmount,
    applies:function (state) { return !!commandSuperior(state); },
    tick:function (state, id, step) {
      const c = commandSuperior(state);
      if (c) FB.adjustStanding(state, { kind:'character', id:c.id }, step.amount / D, 'focus:' + id);
    },
    preview:function (state, step, preview) {
      const command = commandState(state), c = commandSuperior(state);
      const commission = command.rid ? FB.mobile.commandSnapshot(state, command.rid) : null;
      if (command.rid && !command.commanding) {
        preview.notes.push(FB.T('Standing with your superior does not apply while your command is suspended.'));
      } else if (c) {
        preview.notes.push(FB.T('Standing with {name}, who issued your commission: {amount} per season', {
          name:c.name, amount:step.amount }));
      } else if (commission && commission.authority) {
        preview.notes.push(FB.T('Standing with your superior does not apply: your commission does not come from a person on the map.'));
      } else {
        preview.notes.push(FB.T('Standing with a superior does not apply: no one commissioned your following.'));
      }
    }
  });
  focusOperation('captainLoyalty', {
    fields:['amount'],
    validate:commandAmount,
    applies:function (state) { return commandCaptainColumns(state).length > 0; },
    // A council meets on the last day of every 30 turns, so a season holds three.
    tick:function (state, id, step) {
      if ((state.turn + 1) % COMMAND_COUNCIL_DAYS) return;
      const rid = commandFollowing(state);
      for (const columnId of commandCaptainColumns(state)) {
        FB.mobile.changeCaptainLoyalty(state, rid, columnId, step.amount * COMMAND_COUNCIL_DAYS / D, 'command_focus');
      }
    },
    preview:function (state, step, preview) {
      const command = commandState(state);
      if (command.rid && !command.commanding) {
        preview.notes.push(FB.T('Captains’ loyalty does not apply while your command is suspended.'));
      } else if (!commandCaptainColumns(state).length) {
        preview.notes.push(FB.T('Captains’ loyalty does not apply: no captain commands a column of your following.'));
      } else {
        preview.notes.push(FB.T('Loyalty of each of your captains: {amount} per season, raised at a council every {days} days', {
          amount:step.amount, days:COMMAND_COUNCIL_DAYS }));
      }
    }
  });

  /* Whether a routine applies to the player now: a step without an applies
     test always does; otherwise any step whose test passes. Pure. */
  function routineApplies(state, steps) {
    for (const step of steps) {
      const operation = FOCUS_OPERATIONS[step.kind];
      if (!operation || !operation.applies) return true;
    }
    for (const step of steps) if (FOCUS_OPERATIONS[step.kind].applies(state)) return true;
    return false;
  }
  function routineHasApplies(steps) {
    return !!steps && steps.some(function (step) {
      return actionOwn(FOCUS_OPERATIONS, step.kind) && !!FOCUS_OPERATIONS[step.kind].applies;
    });
  }

  FB.validateFocusRoutines = function (table, definitions, refs) {
    const errors = [], skills = ['dip','mar','ste','int','lea']; refs = refs || FBDATA;
    function object(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function fields(o, names, path) { for (const k of Object.keys(o)) if (names.indexOf(k) < 0) errors.push(path + '.' + k + ' is unsupported.'); }
    function number(v, min, max, path) { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) errors.push(path + ' is outside its numeric bounds.'); }
    const checks = { errors:errors, refs:refs, skills:skills, object:object, fields:fields, number:number };
    if (!object(table) || Object.keys(table).length > 128) return ['focusRoutines must have at most 128 records.'];
    const focuses = {}; for (const d of definitions) focuses[d.id] = d;
    for (const id of Object.keys(table)) {
      const path = 'focusRoutines.' + id, steps = table[id], def = focuses[id];
      if (!def || def.handler !== 'declarative_focus' && FOCUS_HANDLER_BY_ID[def.handler] && FOCUS_HANDLER_BY_ID[def.handler].tick) errors.push(path + ' needs a declarative focus or a focus with shared work operations.');
      if (!Array.isArray(steps) || !steps.length || steps.length > 8) { errors.push(path + ' needs one to eight ordered steps.'); continue; }
      for (let i = 0; i < steps.length; i++) {
        const d = steps[i], at = path + '[' + i + ']';
        if (!object(d)) { errors.push(at + ' must be an operation record.'); continue; }
        const operation = typeof d.kind === 'string' && actionOwn(FOCUS_OPERATIONS, d.kind) ? FOCUS_OPERATIONS[d.kind] : null;
        if (!operation) { errors.push(at + '.kind is unknown.'); continue; }
        fields(d, ['kind'].concat(operation.fields), at);
        operation.validate(d, at, checks);
      }
    }
    return errors;
  };
  function routineResource(state, step, random) {
    const range = step.range || step.balanceRange && FBDATA.balance[step.balanceRange];
    let amount = range ? (random ? FB.rf(range[0], range[1]) : (range[0] + range[1]) / 2) : step.base;
    for (const term of step.terms || []) {
      if (term.kind === 'skill') amount += Math.min(term.cap === undefined ? Infinity : term.cap, FB.skillOf(me(state), term.id) / term.divisor);
      if (term.kind === 'specialization') amount += Number(specializationFx(state)[term.id]) || 0;
      if (term.kind === 'income') amount += (term.id === 'tax' ? FB.playerTax(state) : FB.bishopricIncome(state)) * term.factor;
      if (term.kind === 'flag' && state.player.flags[term.id]) amount += term.amount;
      if (term.kind === 'trait') amount += FB.traitMechanic(me(state), term.id, true);
    }
    return amount;
  }
  /* An active exclusive step does the day's work alone: the steps after it
     add no gain, work, preview, guard or text. */
  function routineStepExclusive(state, step) {
    const operation = FOCUS_OPERATIONS[step.kind];
    return !!(operation && operation.exclusive && operation.exclusive(state, step));
  }
  function focusRoutineExclusive(state, steps) {
    for (const step of steps || []) if (routineStepExclusive(state, step)) return true;
    return false;
  }
  function routineGain(state, steps) {
    const gain = {};
    for (const step of steps) {
      const operation = FOCUS_OPERATIONS[step.kind];
      if (operation && operation.gain) operation.gain(state, step, gain);
      if (routineStepExclusive(state, step)) break;
    }
    return gain;
  }
  /* The named values a focus description may show: the routine's seasonal
     gains by resource (gold, prestige, piety), then the values its operations
     describe, in step order. Pure; no randomness. */
  function focusRoutineDescValues(state, steps) {
    const values = routineGain(state, steps);
    for (const step of steps) {
      const operation = FOCUS_OPERATIONS[step.kind];
      if (operation && operation.describe) operation.describe(state, step, values);
    }
    return values;
  }
  function tickFocusRoutine(state, id, steps) {
    for (const step of steps) {
      const operation = FOCUS_OPERATIONS[step.kind];
      const exclusive = routineStepExclusive(state, step);
      if (operation && operation.tick) operation.tick(state, id, step);
      if (exclusive) break;
    }
  }
  /* The first reason an operation's protected guard gives, or ''. */
  function focusRoutineGuard(state, steps) {
    for (const step of steps) {
      const operation = FOCUS_OPERATIONS[step.kind];
      const reason = operation && operation.guard ? operation.guard(state, step) : '';
      if (reason) return reason;
      if (routineStepExclusive(state, step)) break;
    }
    return '';
  }
  /* The first label or desc an operation supplies for its focus, and whether
     an active exclusive step supplied it; null when none applies. */
  function focusRoutineText(state, steps, part) {
    if (!state || !state.player || !steps) return null;
    for (const step of steps) {
      const operation = FOCUS_OPERATIONS[step.kind];
      const text = operation && operation[part] ? operation[part](state, step) : '';
      const exclusive = routineStepExclusive(state, step);
      if (text) return { text:text, exclusive:exclusive };
      if (exclusive) break;
    }
    return null;
  }
  function routineStandingAmount(state, step) {
    return step.amount + (step.specialization ? Number(specializationFx(state)[step.specialization]) || 0 : 0);
  }
  function routineStandingRoleText(role) {
    if (role === 'priest') return FB.T('your local priest');
    if (role === 'faithHead') return FB.T('the head of your faith');
    if (role === 'localBishop') return FB.T('your local bishop');
    if (role === 'faithHeadOrBishop') return FB.T('the head of your faith or your local bishop');
    return FB.T('your lord or patron');
  }
  /* The living head of the player's faith: a realm holding the office or a
     person. Nobody when the office is vacant, the faith has none or the
     player holds it. Reads only; nobody is created. */
  function faithHeadStandingTarget(state) {
    const me = state.chars[state.player.charId];
    const head = me && FB.religiousHeadSnapshot ? FB.religiousHeadSnapshot(state, me.religion) : null;
    if (!head || head.id === state.player.charId) return null;
    if (state.realms && state.realms[head.id] === head) {
      return state.realms.player === head ? null : FB.political.realmReference(head.id);
    }
    return head.dead ? null : { kind:'character', id:head.id };
  }
  /* The living holder of a church office seated in the player's county who
     shares the player's faith, other than the player. Reads only. */
  function localBishopStandingTarget(state) {
    const me = state.chars[state.player.charId];
    const defs = me && FB.localInstitutionDefinitions ? FB.localInstitutionDefinitions(state) : {};
    for (const id of Object.keys(defs || {})) {
      const def = defs[id];
      if (!def || def.provinceId !== state.player.provinceId || !def.officeId) continue;
      const holder = FB.religiousOfficeSnapshot ? FB.religiousOfficeSnapshot(state, def.officeId) : null;
      if (holder && state.chars[holder.id] === holder && !holder.dead && holder.id !== me.id &&
          holder.religion === me.religion) {
        return { kind:'character', id:holder.id };
      }
    }
    return null;
  }
  function routineStandingTarget(state, step) {
    if (step.role === 'faithHead') return faithHeadStandingTarget(state);
    if (step.role === 'localBishop') return localBishopStandingTarget(state);
    if (step.role === 'faithHeadOrBishop') return faithHeadStandingTarget(state) || localBishopStandingTarget(state);
    if (step.role === 'administration') return administrationStandingTarget(state);
    if (step.role === 'liege' || step.role === 'liegeOrLord' && state.player.liege) return state.player.liege ? FB.political.realmReference(state.player.liege) : null;
    const c = FB.getRole(state, step.role === 'liegeOrLord' ? 'lord' : step.role, step.create);
    return c ? { kind:'character', id:c.id } : null;
  }
  function focusRoutinePreview(state, def, steps) {
    const preview = { seasonal:[], daily:[], training:[], notes:[] }, mult = vocationalMultiplier(state, def);
    const gain = routineGain(state, steps);
    for (const key of Object.keys(gain)) preview.seasonal.push({ type:key, amount:gain[key] * mult, reward:true });
    for (const step of steps) {
      const operation = FOCUS_OPERATIONS[step.kind];
      if (operation && operation.preview) operation.preview(state, step, preview, def);
      if (routineStepExclusive(state, step)) break;
    }
    return preview;
  }

  /* The variant resolutions of one record, in declared order, each with the
     merged work it gives. Built once per catalogue; null without variants. */
  function variantResolutions(def, kind) {
    if (!Array.isArray(def.variants) || !def.variants.length) return null;
    const isFocus = focusKind(kind);
    return def.variants.map(function (variant) {
      const work = variantWork(def, isFocus, variant, FBDATA);
      return { variant:variant, def:work.def, routine:work.routine,
        deedRoutine:work.deedRoutine, event:work.event };
    });
  }

  /* The first resolution whose selector the player meets, or null. Pure. */
  function pickVariant(state, resolutions) {
    if (!resolutions || !state || !state.player || !state.chars ||
        !state.chars[state.player.charId]) return null;
    for (const resolution of resolutions) {
      if (FB.actionConditions.met(state, resolution.variant.selector)) return resolution;
    }
    return null;
  }

  function variantText(state, kind, def, variant, field) {
    return FB.dataText(state, state && state.player && state.player.charId,
      kind, def.id + '.variants.' + variant.id, variant, field, {});
  }

  /* The base label's leading symbol, read from its English source. */
  function leadingIcon(label) {
    const first = typeof label === 'string' ? label.split(' ')[0] : '';
    return first && first.length < label.length && !/[A-Za-z0-9]/.test(first) ? first : '';
  }

  /* A variant's label: its own text or the base text, with its own symbol
     in place of the base symbol. */
  function variantLabel(state, kind, def, variant, baseText) {
    let text = variant.label !== undefined ? variantText(state, kind, def, variant, 'label') : baseText;
    if (variant.icon === undefined) return text;
    const icon = leadingIcon(def.label);
    if (variant.label === undefined && icon && text.indexOf(icon + ' ') === 0) {
      text = text.slice(icon.length + 1);
    }
    return variant.icon + ' ' + text;
  }

  function projectActionDefinition(def, handler, kind, coreLabels) {
    const resolutions = variantResolutions(def, kind), isFocus = focusKind(kind);
    /* The resolved work for this player: a variant's, or the base record's. */
    const baseWork = { variant:null, def:def,
      routine:isFocus ? FBDATA.focusRoutines[def.id] || null : null,
      deedRoutine:isFocus ? null : FBDATA.deedRoutines[def.id] || null,
      event:isFocus ? null : FBDATA.deedEvents[def.id] || null };
    function work(state) { return pickVariant(state, resolutions) || baseWork; }
    const out = {};
    for (const key in def) {
      if (!Object.prototype.hasOwnProperty.call(def, key) ||
          key === 'desc' || key === 'cooldownDays') continue;
      out[key] = def[key];
    }
    for (const key in handler) {
      if (Object.prototype.hasOwnProperty.call(handler, key) && key !== 'id') {
        out[key] = handler[key];
      }
    }
    if (def.cooldownDays !== undefined) out.cd = def.cooldownDays;
    /* A deed without a protected guard is offered wherever its data allows.
       A protected guard (a handler show, or a named guard in its place) stays
       in the engine: data may narrow the deed but never widen it past what its
       sheet or transaction needs. */
    if (kind === 'action' && typeof out.show !== 'function') {
      const guard = handler.guard;
      out.show = guard ? function (state) { return !!guard(state); } : function () { return true; };
    }
    if (def.desc !== undefined) {
      out.desc = function (state) {
        return FB.dataText(state, state && state.player && state.player.charId,
          kind, def.id, def, 'desc',
          out.descValues && state && state.player ? out.descValues(state) : {});
      };
    }
    /* A built-in focus without a show of its own is offered by its data
       visibility (a deed without one was given an open show above). */
    if (typeof out.show !== 'function' && def.visibility) {
      out.show = function (state) { return actionEligibilityMet(state, def.visibility); };
    }
    if (typeof handler.uiLabel === 'function' &&
        def.label !== coreLabels[def.id]) delete out.uiLabel;
    const builtInFocus = kind === 'focus' && def.handler !== 'declarative_focus';
    if (builtInFocus) {
      /* A built-in focus is offered by its data visibility and, where its
         actionPolicies record lists professions, only to a career worked past
         apprenticeship among them. A handler show that remains is a protected
         guard: data narrows it but cannot widen it. */
      const guardShow = out.show;
      out.show = function (state) {
        if (guardShow && !guardShow(state)) return false;
        if (def.visibility && !actionEligibilityMet(state, def.visibility)) return false;
        const policy = actionOwn(FBDATA.actionPolicies, def.id) ? FBDATA.actionPolicies[def.id] : null;
        return !(policy && policy.professions) ||
          actionEligibilityMet(state, { qualifiedCareers:policy.professions });
      };
    }
    if (def.handler === 'declarative_focus') {
      out.definition = def;
      out.declarative = true;
      out.manualOnly = def.capability !== 'fallback_focus';
      if (def.capability === 'fallback_focus') {
        out.fallbackScore = def.fallbackScore;
      }
      out.supportsAfield = def.contexts.indexOf('afield') >= 0;
      out.show = function (state) {
        const context = afield(state) ? 'afield' : 'home';
        return def.contexts.indexOf(context) >= 0 &&
          (!def.visibility || actionEligibilityMet(state, def.visibility));
      };
      out.can = function (state) {
        return (!def.eligibility || actionEligibilityMet(state, def.eligibility))
          ? true : actionEligibilityReason(state, kind, def);
      };
      if (def.seasonal || resolutions) {
        out.gain = function (state) {
          const seasonal = work(state).def.seasonal || {};
          const gain = {};
          for (const key of DECLARATIVE_RESOURCES) {
            if (seasonal[key]) gain[key] = seasonal[key];
          }
          return def.seasonal || Object.keys(gain).length ? gain : null;
        };
      }
      out.preview = function (state) {
        return declarativeFocusPreview(state, work(state).def);
      };
      out.tick = function (state) {
        tickDeclarativeFocus(state, work(state).def);
      };
    } else if (def.handler === 'declarative_deed') {
      out.definition = def;
      out.declarative = true;
      out.manualOnly = true;
      out.noConsume = !def.spendsDay;
      out.opensChoices = def.capability === 'resource_choice';
      out.show = function (state) {
        if (def.visibility && !actionEligibilityMet(state, def.visibility)) {
          return false;
        }
        if (def.capability !== 'resource_choice') return true;
        for (const choice of def.choices) {
          if (declarativeChoiceVisible(state, choice)) return true;
        }
        return false;
      };
      out.can = function (state) {
        if (def.eligibility && !actionEligibilityMet(state, def.eligibility)) {
          return actionEligibilityReason(state, kind, def);
        }
        const cost = declarativeCostStatus(state, work(state).def);
        return cost.ready ? true : cost.reason;
      };
      out.preview = function (state) {
        return def.capability === 'resource_choice'
          ? { choices:def.choices.length, spendsDay:def.spendsDay }
          : declarativeDeedPreview(state, work(state).def);
      };
      out.run = function (state, options) {
        return runDeclarativeDeed(state, def, options, work(state).def);
      };
    } else if (def.eligibility && builtInFocus) {
      const handlerShow = out.show;
      out.show = function (state) {
        return !!handlerShow(state) && actionEligibilityMet(state, def.eligibility);
      };
    } else if (def.eligibility) {
      const handlerCan = out.can;
      out.can = function (state) {
        const guarded = handlerCan ? handlerCan(state) : true;
        if (guarded !== true) return guarded;
        return actionEligibilityMet(state, def.eligibility)
          ? true : actionEligibilityReason(state, kind, def);
      };
    }
    if (kind === 'action' && !out.declarative && typeof handler.show !== 'function') {
      /* Data visibility (or a commitment the deed keeps) decides who is
         offered it, within the handler's protected guard. */
      const guard = handler.guard;
      out.show = function (state) {
        return (!def.visibility || FB.deeds.fits(state, def.id)) && (!guard || !!guard(state));
      };
    } else if (kind === 'action' && def.visibility && !out.declarative) {
      const fittingShow = out.show;
      out.show = function (state) { return !!fittingShow(state) && FB.deeds.fits(state, def.id); };
    }
    if (kind === 'focus' && FBDATA.actionPolicies[def.id]) out.preview = function (state) { return statefulFocusPreview(state,out); };
    if (kind === 'action' && FBDATA.deedRoutines[def.id]) {
      const routine = FBDATA.deedRoutines[def.id], originalCan = out.can;
      // A variant changes costs, effects or the event, never the operation.
      const operation = routine.operation ? DEED_OPERATIONS[routine.operation] : null;
      if (operation && operation.guard) {
        const routineShow = out.show;
        out.show = function (state) { return !!routineShow(state) && !!operation.guard(state, routine); };
      }
      out.can = function (state) {
        const guarded = originalCan ? originalCan(state) : true; if (guarded !== true) return guarded;
        const ready = operation && operation.can ? operation.can(state, routine) : true; if (ready !== true) return ready;
        const cost = declarativeCostStatus(state,work(state).deedRoutine); return cost.ready ? true : cost.reason;
      };
      out.preview = function (state) { return deedRoutinePreview(state,out,work(state).deedRoutine); };
      out.run = function (state) { return runDeedRoutine(state,def.id,work(state).deedRoutine,handler.routineEventContext); };
    }
    if (kind === 'action' && FBDATA.deedEvents[def.id]) out.run = function (state) {
      const resolved = pickVariant(state, resolutions);
      FB.queueEvent(state, resolved ? resolved.event : FBDATA.deedEvents[def.id], handler && handler.eventContext ? handler.eventContext(state) : {});
    };
    const routineFocus = kind === 'focus' && !!FBDATA.focusRoutines[def.id];
    if (routineFocus) {
      out.tick = function (state) { tickFocusRoutine(state, def.id, work(state).routine); };
      out.gain = function (state) { return routineGain(state, work(state).routine); };
      out.preview = function (state) { return focusRoutinePreview(state, def, work(state).routine); };
      /* A description that names values ({prestige} and the like) or selects
         its text by one reads them from the resolved routine
         (focusRoutineDescValues). */
      if (def.desc !== undefined && (typeof def.desc !== 'string' || /\{[A-Za-z]/.test(def.desc))) {
        out.descValues = function (state) { return focusRoutineDescValues(state, work(state).routine); };
      }
      // The routine the player runs now: the resolved variant's, or the focus's own.
      out.resolveRoutine = function (state) { return work(state).routine; };
      /* A focus whose work cannot apply to the player is not offered. Only
         routines with an applies test (command operations) are checked. */
      if (routineHasApplies(baseWork.routine) || (resolutions || []).some(function (resolved) {
        return routineHasApplies(resolved.routine);
      })) {
        const routineShow = out.show;
        out.show = function (state) {
          return !!routineShow(state) && routineApplies(state, work(state).routine);
        };
      }
    }
    if (resolutions) {
      /* Wording, symbol and scene follow the resolved variant. */
      out.resolveVariant = function (state) {
        const resolved = pickVariant(state, resolutions);
        return resolved ? resolved.variant : null;
      };
      const baseDesc = out.desc;
      out.desc = function (state) {
        const variant = out.resolveVariant(state);
        if (variant && variant.desc !== undefined) return variantText(state, kind, def, variant, 'desc');
        return typeof baseDesc === 'function' ? baseDesc.call(this, state) : baseDesc;
      };
      /* The label a resolved variant gives in place of the base text. */
      out.resolveLabel = function (state, baseText) {
        const variant = out.resolveVariant(state);
        return variant ? variantLabel(state, kind, def, variant, baseText) : baseText;
      };
      if (!isFocus) {
        const baseLabel = out.uiLabel;
        out.uiLabel = function (state) {
          const base = typeof baseLabel === 'function' ? baseLabel.call(this, state)
            : FB.dataText(state, state && state.player && state.player.charId, kind, def.id, def, 'label', {});
          const variant = out.resolveVariant(state);
          return variant ? variantLabel(state, kind, def, variant, base) : base;
        };
      }
    }
    if (routineFocus) {
      /* Operation guards and wording follow the routine the player runs now;
         an operation's text comes before variant and record text. */
      const routines = [baseWork.routine].concat((resolutions || []).map(function (resolution) { return resolution.routine; }));
      const routineHas = function (part) {
        return routines.some(function (steps) {
          return Array.isArray(steps) && steps.some(function (step) {
            const operation = FOCUS_OPERATIONS[step.kind];
            return !!(operation && part(operation));
          });
        });
      };
      if (routineHas(function (operation) { return operation.guard; })) {
        const guardedCan = out.can;
        out.can = function (state) {
          const reason = focusRoutineGuard(state, work(state).routine);
          if (reason) return reason;
          return guardedCan ? guardedCan(state) : true;
        };
      }
      if (routineHas(function (operation) { return operation.desc; })) {
        const recordDesc = out.desc;
        out.desc = function (state) {
          const text = focusRoutineText(state, work(state).routine, 'desc');
          if (text) return text.text;
          return typeof recordDesc === 'function' ? recordDesc.call(this, state) : recordDesc;
        };
      }
    }
    // The deed's own visibility, before institution and section availability.
    if (kind === 'action') out.offered = out.show;
    if (def.system || def.systems) {
      const systemShow = out.show, systemCan = out.can, systemRun = out.run, systemTick = out.tick;
      out.show = function (state) {
        return FB.systemContentEnabled(state, def) && (!systemShow || systemShow(state));
      };
      out.can = function (state) {
        if (!FB.systemContentEnabled(state, def)) return FB.T('This institution is not available.');
        return systemCan ? systemCan(state) : true;
      };
      if (systemRun) out.run = function (state, options) {
        if (!FB.systemContentEnabled(state, def)) return false;
        return systemRun(state, options);
      };
      if (systemTick) out.tick = function (state) {
        if (!FB.systemContentEnabled(state, def)) return;
        return systemTick(state);
      };
    }
    if (kind === 'action') {
      const sectionShow = out.show, sectionCan = out.can, sectionRun = out.run;
      out.show = function (state) {
        return sectionAvailable(state, sectionById(actionSectionId(out, 'theme'))) &&
          sectionShow(state);
      };
      out.can = function (state) {
        if (!sectionAvailable(state, sectionById(actionSectionId(out, 'theme')))) {
          return FB.T('This institution is not available.');
        }
        return sectionCan ? sectionCan(state) : true;
      };
      out.run = function (state, options) {
        if (!sectionAvailable(state, sectionById(actionSectionId(out, 'theme')))) return false;
        return sectionRun(state, options);
      };
    }
    return out;
  }

  /* A built-in focus whose handler keeps a show as a protected guard is
     offered only while its data visibility record also passes. */
  function projectFocusData(def, handler, out) {
    if (def.visibility && def.handler !== 'declarative_focus' &&
        typeof handler.show === 'function') {
      const guarded = out.show;
      out.show = function (state) {
        return !!guarded(state) && actionEligibilityMet(state, def.visibility);
      };
    }
  }

  function buildActionCatalogs(focusDefinitions, deedDefinitions, references) {
    validatedFreedomTerms = null;
    freedomTerms();
    const errors = FB.validateActionData(focusDefinitions, deedDefinitions, references);
    if (errors.length) throw new Error('Invalid action catalogue: ' + errors.join(' '));
    const orderedFocusDefinitions = focusDefinitions.slice().sort(function (a, b) {
      return a.order - b.order;
    });
    const orderedDeedDefinitions = deedDefinitions.slice().sort(function (a, b) {
      return a.order - b.order;
    });
    const focuses = [];
    const deeds = [];
    const nextFocusById = {};
    const nextDeedById = {};
    for (const def of orderedFocusDefinitions) {
      const projected = projectActionDefinition(def,
        FOCUS_HANDLER_BY_ID[def.handler], 'focus', FOCUS_CORE_LABELS);
      projectFocusData(def, FOCUS_HANDLER_BY_ID[def.handler], projected);
      focuses.push(projected);
      nextFocusById[projected.id] = projected;
    }
    for (const def of orderedDeedDefinitions) {
      const projected = projectActionDefinition(def,
        DEED_HANDLER_BY_ID[def.handler], 'action', DEED_CORE_LABELS);
      deeds.push(projected);
      nextDeedById[projected.id] = projected;
    }
    return {
      sections:references.deedSections || FBDATA.deedSections,
      focusDefinitions:orderedFocusDefinitions,
      deedDefinitions:orderedDeedDefinitions,
      focuses:focuses,
      deeds:deeds,
      focusById:nextFocusById,
      deedById:nextDeedById
    };
  }

  function installActionCatalogs(built) {
    FBDATA.deedSections = built.sections;
    FBDATA.focuses = built.focusDefinitions;
    FBDATA.deeds = built.deedDefinitions;
    focusById = built.focusById;
    deedById = built.deedById;
    FB.focuses = built.focuses;
    FB.instants = built.deeds;
    FB.actionCatalogRevision = (FB.actionCatalogRevision || 0) + 1;
  }

  FB.installActionData = function (focusDefinitions, deedDefinitions, sections) {
    const references = Object.assign({}, FBDATA, { deedSections:sections || FBDATA.deedSections });
    const built = buildActionCatalogs(focusDefinitions, deedDefinitions, references);
    installActionCatalogs(built);
  };

  FB.rebuildActionCatalogs = function () {
    const built = buildActionCatalogs(FBDATA.focuses, FBDATA.deeds, FBDATA);
    installActionCatalogs(built);
  };

  FB.rebuildActionCatalogs();

  /* Variant ids the shipped catalogue declares, by kind and record. A mod
     appends variants and may replace its own, never a shipped one. */
  function shippedVariantIds(records) {
    const out = {};
    records.forEach(function (def) {
      if (!Array.isArray(def.variants)) return;
      const ids = out[def.id] = {};
      def.variants.forEach(function (variant) { ids[variant.id] = 1; });
    });
    return out;
  }
  const BUILTIN_VARIANT_IDS = { focuses:shippedVariantIds(FBDATA.focuses), deeds:shippedVariantIds(FBDATA.deeds) };
  /* Whether a shipped record declares this variant id; catalogue is the
     mod key, focuses or deeds. */
  FB.builtinActionVariant = function (catalogue, id, variantId) {
    const kind = catalogue;
    const ids = actionOwn(BUILTIN_VARIANT_IDS, kind) && actionOwn(BUILTIN_VARIANT_IDS[kind], id)
      ? BUILTIN_VARIANT_IDS[kind][id] : null;
    return !!ids && actionOwn(ids, variantId);
  };

  /* The variant record the player's focus or deed resolves to now, or null
     for the base record. kind is focus or deed. Pure. */
  FB.actionVariant = function (state, kind, id) {
    const catalogue = { focus:focusById, deed:deedById };
    const byId = actionOwn(catalogue, kind) ? catalogue[kind] : null;
    const action = byId && actionOwn(byId, id) ? byId[id] : null;
    return action && action.resolveVariant ? action.resolveVariant(state) : null;
  };

  /* The Play button scene a focus variant names, or ''. */
  FB.focusVariantArt = function (state, id) {
    const focus = actionOwn(focusById, id) ? focusById[id] : null;
    const variant = focus && focus.resolveVariant ? focus.resolveVariant(state) : null;
    // A focus record may name its own scene; a resolved variant's comes first.
    return variant && variant.art || focus && typeof focus.art === 'string' && focus.art || '';
  };

  function focusDefinitionRecord(focus) {
    if (typeof focus === 'string') return focusById[focus] || null;
    return focus && focus.id ? focus : null;
  }

  /* The routine a focus runs for this player: a resolved variant's routine,
     or the focus's own. */
  function resolvedFocusRoutine(state, focus) {
    const projected = actionOwn(focusById, focus.id) ? focusById[focus.id] : null;
    if (projected && projected.resolveRoutine) return projected.resolveRoutine(state);
    return actionOwn(FBDATA.focusRoutines, focus.id) ? FBDATA.focusRoutines[focus.id] : null;
  }

  /* A focus's routine operations may supply its label and description while
     they apply (household service, a tenure's own work text); that text comes
     before a resolved variant's text and the record's own. */
  FB.focusLabel = function (state, focus) {
    focus = focusDefinitionRecord(focus);
    if (!focus) return '';
    const routine = focusRoutineText(state, resolvedFocusRoutine(state, focus), 'label');
    if (routine) return routine.text;
    const base = FB.dataText(state, state && state.player && state.player.charId,
      'focus', focus.id, focus, 'label', {});
    const projected = actionOwn(focusById, focus.id) ? focusById[focus.id] : null;
    return projected && projected.resolveLabel ? projected.resolveLabel(state, base) : base;
  };

  FB.focusDescription = function (state, focus) {
    focus = focusDefinitionRecord(focus);
    if (!focus) return '';
    const routine = focusRoutineText(state, resolvedFocusRoutine(state, focus), 'desc');
    if (routine && routine.exclusive) return routine.text;
    const projected = focusById[focus.id] && focusById[focus.id].resolveVariant
      ? focusById[focus.id] : focus;
    let desc = routine ? routine.text : (typeof projected.desc === 'function' ? projected.desc(state) :
      FB.dataText(state, state && state.player && state.player.charId,
        'focus', focus.id, focus, 'desc', {}));
    // duesNote: a bound household still owes its lord whatever focus it keeps.
    if (state && focus.duesNote && FB.station.isSerf(state.player, state)) {
      desc += ' ' + FB.T('Choosing another daily focus does not cancel the work or payments you owe your lord.');
    }
    return desc;
  };

  /* ================= shared helpers ================= */

  const LOCAL_COUNCIL_DAYS = 360;
  const FEUDAL_TERM_DAYS = 3600;
  const FEUDAL_RENEWAL_WINDOW = 90;
  let localGovernmentDayState = null;
  let localGovernmentDayRealmRevision = -1;
  let localGovernmentDayTier = -1;
  let localGovernmentNextDue = -Infinity;

  function invalidateLocalGovernmentDay() {
    localGovernmentDayState = null;
    localGovernmentNextDue = -Infinity;
  }
  FB.invalidateLocalGovernmentDay = invalidateLocalGovernmentDay;

  function localCouncilCareer(profession) {
    return FB.professionHasRole(profession, ['trading', 'craft']) ||
      profession === 'administration';
  }

  FB.localCouncilOf = function (state) {
    const p = state && state.player;
    const seat = p && p.localCouncil;
    if (!seat || typeof seat !== 'object' || Array.isArray(seat)) return null;
    if (!seat.provinceId || !FB.world.byId[seat.provinceId]) return null;
    return seat;
  };

  FB.localCouncilOrdinance = function (state) {
    const seat = FB.localCouncilOf(state);
    if (!seat || !seat.ordinance || seat.ordinance.endTurn <= state.turn ||
        !FBDATA.localCouncilMotions[seat.ordinance.id]) return null;
    return seat.ordinance;
  };

  FB.endLocalCouncil = function (state, reason, silent) {
    const p = state.player;
    const seat = FB.localCouncilOf(state);
    if (!seat && !(p.flags && p.flags.councilman)) return false;
    delete p.localCouncil;
    if (p.flags) delete p.flags.councilman;
    if (!silent) {
      const province = seat && FB.world.byId[seat.provinceId];
      FB.news(state, FB.msg('news.local_council.ended',
        '⚖ Your seat on the council of {province} ends as the household’s circumstances change.', {
          province:province ? province.name :
            (seat && seat.provinceId ? seat.provinceId : p.provinceId)
        }));
    }
    return true;
  };

  FB.fns.local_council_elected = function (state) {
    const p = state.player;
    p.flags = p.flags || {};
    p.flags.councilman = 1;
    p.localCouncil = {
      provinceId:p.provinceId,
      holderCharId:p.charId,
      appointedTurn:state.turn || 0,
      nextMotionTurn:state.turn || 0,
      ordinance:null
    };
    return p.localCouncil;
  };

  FB.localCouncilValidate = function (state, silent) {
    const p = state && state.player;
    if (!p) return null;
    let seat = FB.localCouncilOf(state);
    if (!seat && p.flags && p.flags.councilman) {
      seat = FB.fns.local_council_elected(state);
    }
    if (!seat) return null;
    if (seat.holderCharId === undefined) seat.holderCharId = p.charId;
    if (seat.nextMotionTurn === undefined) seat.nextMotionTurn = state.turn || 0;
    const holder = state.chars && state.chars[p.charId];
    if (seat.holderCharId !== p.charId || p.dead || !holder || holder.dead ||
        p.provinceId !== seat.provinceId ||
        !FB.station.isFreeUnlanded(p, state) || !localCouncilCareer(p.profession)) {
      FB.endLocalCouncil(state, 'ineligible', silent);
      return null;
    }
    p.flags = p.flags || {};
    p.flags.councilman = 1;
    if (seat.ordinance && (seat.ordinance.endTurn <= state.turn ||
        !FBDATA.localCouncilMotions[seat.ordinance.id])) seat.ordinance = null;
    return seat;
  };

  FB.localCouncilMotionChance = function (state) {
    const me = state.chars[state.player.charId];
    const skills = me ? FB.skillOf(me, 'dip') + FB.skillOf(me, 'ste') : 0;
    return FB.clamp(0.50 + 0.02 * (skills - 10) +
      0.002 * FB.countyPopularSupport(state, state.player.provinceId), 0.20, 0.90);
  };

  FB.localCouncilMotionStatus = function (state) {
    const seat = FB.localCouncilValidate(state, true);
    if (!seat) return {
      visible:false, ready:false, chance:0,
      reason:FB.T('You do not hold a local council seat.')
    };
    const remaining = Math.max(0, (Number(seat.nextMotionTurn) || 0) - state.turn);
    return {
      visible:true,
      ready:remaining === 0,
      chance:FB.localCouncilMotionChance(state),
      daysRemaining:remaining,
      reason:remaining ? FB.T('The next council session is in {days} days.', {
        days:remaining
      }) : ''
    };
  };

  FB.resolveLocalCouncilVote = function (state, onPass) {
    const status = FB.localCouncilMotionStatus(state);
    if (!status.ready) return false;
    state.player.localCouncil.nextMotionTurn = state.turn + LOCAL_COUNCIL_DAYS;
    const passed = FB.chance(status.chance);
    if (passed) onPass();
    return {passed:passed, chance:status.chance};
  };

  FB.proposeLocalCouncilMotion = function (state, motionId, review) {
    if (FB.industryLaws && FB.industryLaws.forMotion(motionId)) {
      return FB.industryLaws.propose(state, motionId, review);
    }
    const status = FB.localCouncilMotionStatus(state);
    const def = FBDATA.localCouncilMotions[motionId];
    if (!status.ready || !def) return false;
    const seat = state.player.localCouncil;
    const result = FB.resolveLocalCouncilVote(state, function () {
      seat.ordinance = {
        id:motionId,
        passedTurn:state.turn,
        endTurn:state.turn + LOCAL_COUNCIL_DAYS
      };
    });
    const passed = result.passed;
    if (passed) {
      FB.news(state, FB.msg('news.local_council.motion_passed',
        '⚖ The council of {province} adopts {motion} for one year.', {
          province:FB.world.byId[seat.provinceId].name,
          motion:FB.dataParam('localCouncilMotion', motionId, 'name')
        }));
    } else {
      FB.news(state, FB.msg('news.local_council.motion_failed',
        '⚖ The council of {province} rejects {motion}.', {
          province:FB.world.byId[seat.provinceId].name,
          motion:FB.dataParam('localCouncilMotion', motionId, 'name')
        }));
    }
    return { passed:passed, chance:status.chance, motionId:motionId };
  };

  function castellanPatronId(state) {
    const p = state.player;
    const local = (state.holder && state.holder[p.provinceId]) ||
      (state.owner && state.owner[p.provinceId]);
    return local && local !== 'player' && state.realms[local] &&
      state.realms[local].alive ? local : null;
  }

  FB.castellanyOf = function (state) {
    const p = state && state.player;
    const record = p && p.castellany;
    if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
    return record;
  };

  FB.castellanAppointmentStatus = function (state, tenure) {
    tenure = tenure === 'life' ? 'life' : 'term';
    const p = state.player;
    const patronId = castellanPatronId(state);
    const patron = patronId && state.realms[patronId];
    const me = state.chars[p.charId];
    const bestSkill = me ? Math.max(FB.skillOf(me, 'mar'), FB.skillOf(me, 'ste')) : 0;
    const standing = patronId ? FB.standingOf(state, {
      kind:'realm', id:patronId
    }) : 0;
    const visible = FB.station.isGentry(p, state) && !(p.provs && p.provs.length) &&
      !FB.castellanyOf(state);
    let reason = '';
    if (!visible) reason = FB.T('Only landless gentry may seek this appointment.');
    else if (!patron) reason = FB.T('No living local {term:liege} can make the appointment.');
    else if (p.prestige < 200) reason = FB.T('Requires 200 prestige; currently {current}.', {
      current:Math.round(p.prestige)
    });
    else if (standing < 60) reason = FB.T('Requires 60 Standing with the appointing lord; currently {standing}.', {
      standing:Math.round(standing)
    });
    else if (bestSkill < 10) reason = FB.T('Requires Martial or Stewardship 10; your best is {skill}.', {
      skill:bestSkill
    });
    let base = 0.15 + standing / 400 + p.prestige / 1200 + bestSkill / 100;
    if (tenure === 'life') base -= 0.20;
    const uncluttered = FB.clamp(base, 0.10, 0.85);
    const chance = FB.liegeGrantChance(state, uncluttered);
    const province = FB.world.byId[p.provinceId];
    return {
      visible:visible, ready:visible && !reason, reason:reason,
      patronId:patronId, patron:patron, tenure:tenure,
      chance:chance, baseChance:uncluttered,
      provinceId:p.provinceId,
      provinceName:province ? province.name : p.provinceId,
      standing:standing, bestSkill:bestSkill
    };
  };

  FB.appointCastellan = function (state, tenure) {
    const status = FB.castellanAppointmentStatus(state, tenure);
    if (!status.ready) return false;
    if (!FB.chance(status.chance)) {
      FB.news(state, FB.msg('news.castellany.refused',
        '🏰 {liege} declines to entrust the castle of {province} to you.', {
          liege:FB.realmNameParam(state, status.patron),
          province:status.provinceName
        }));
      return { accepted:false, chance:status.chance, tenure:status.tenure };
    }
    const p = state.player;
    p.castellany = {
      provinceId:status.provinceId,
      appointerId:status.patronId,
      holderCharId:p.charId,
      tenure:status.tenure,
      grantTurn:state.turn,
      expiryTurn:status.tenure === 'term'
        ? state.turn + FEUDAL_TERM_DAYS : null,
      renewal:null,
      previousTier:2
    };
    FB.changePlayerLiege(state, status.patronId, 'office:castellany');
    FB.setPlayerTier(state, 3, { stationFarewell:false, attachLiege:false });
    FB.recordLiegeGrant(state);
    const appointmentMessage = status.tenure === 'life'
      ? FB.msg('news.castellany.appointed_life',
        '🏰 {liege} appoints you Castellan of {province} for life.', {
          liege:FB.realmNameParam(state, status.patron),
          province:status.provinceName
        })
      : FB.msg('news.castellany.appointed_term',
        '🏰 {liege} appoints you Castellan of {province} for ten years.', {
        liege:FB.realmNameParam(state, status.patron),
        province:status.provinceName
      });
    FB.news(state, appointmentMessage);
    return { accepted:true, chance:status.chance, tenure:status.tenure };
  };

  FB.castellanRenewalStatus = function (state) {
    const record = FB.castellanyOf(state);
    if (!record || record.tenure !== 'term' ||
        typeof record.expiryTurn !== 'number' || !isFinite(record.expiryTurn)) {
      return { visible:false, ready:false, chance:0,
        reason:FB.T('No fixed-term Castellan appointment is active.') };
    }
    const days = record.expiryTurn - state.turn;
    const visible = days <= FEUDAL_RENEWAL_WINDOW && days > 0;
    const me = state.chars[state.player.charId];
    const bestSkill = me ? Math.max(FB.skillOf(me, 'mar'), FB.skillOf(me, 'ste')) : 0;
    const standing = FB.standingOf(state, {
      kind:'realm', id:record.appointerId
    });
    const chance = FB.clamp(0.25 + standing / 300 + bestSkill / 80,
      0.20, 0.90);
    let reason = '';
    if (!visible) reason = days > FEUDAL_RENEWAL_WINDOW
      ? FB.T('Renewal opens ninety days before the term ends.')
      : FB.T('The appointment has reached its end.');
    else if (record.renewal) reason = FB.T('A renewal petition has already been made for this term.');
    return {
      visible:visible, ready:visible && !record.renewal,
      reason:reason, chance:chance, daysRemaining:Math.max(0, days)
    };
  };

  FB.renewCastellany = function (state) {
    const status = FB.castellanRenewalStatus(state);
    const record = FB.castellanyOf(state);
    if (!status.ready || !record) return false;
    record.renewal = 'petitioned';
    const accepted = FB.chance(status.chance);
    if (accepted) {
      record.expiryTurn += FEUDAL_TERM_DAYS;
      record.renewal = null;
      FB.news(state, FB.msg('news.castellany.renewed',
        '🏰 The Castellan appointment is renewed for another ten years.', {}));
    } else {
      FB.news(state, FB.msg('news.castellany.renewal_refused',
        '🏰 The appointing lord refuses to renew the Castellan appointment.', {}));
    }
    return { accepted:accepted, chance:status.chance };
  };

  FB.endCastellany = function (state, reason, silent) {
    const record = FB.castellanyOf(state);
    if (!record) return false;
    const province = FB.world.byId[record.provinceId];
    delete state.player.castellany;
    if (!(state.player.provs && state.player.provs.length) &&
        !FB.station.rulesRealm(state.player, state)) {
      if (FB.station.isBaron(state.player, state)) {
        FB.setPlayerTier(state, Math.max(2, record.previousTier || 2), {
          attachLiege:false, stationFarewell:false
        });
      }
      FB.changePlayerLiege(state, null, 'office:castellany_ended');
    }
    if (!silent) {
      FB.news(state, FB.msg('news.castellany.ended',
        '🏰 Your appointment as Castellan of {province} ends.', {
          province:province ? province.name : record.provinceId
        }));
    }
    return record;
  };

  FB.castellanyValidate = function (state, silent) {
    const record = FB.castellanyOf(state);
    if (!record) return null;
    const p = state.player;
    if (p.provs && p.provs.length) {
      delete p.castellany;
      return null;
    }
    if (record.tenure === 'term' &&
        (typeof record.expiryTurn !== 'number' || !isFinite(record.expiryTurn))) {
      const grantTurn = typeof record.grantTurn === 'number' &&
        isFinite(record.grantTurn) ? record.grantTurn : state.turn;
      record.expiryTurn = grantTurn + FEUDAL_TERM_DAYS;
    }
    const patron = state.realms[record.appointerId];
    const holder = (state.holder && state.holder[record.provinceId]) ||
      (state.owner && state.owner[record.provinceId]);
    let reason = null;
    const appointed = state.chars && state.chars[p.charId];
    if (record.holderCharId !== p.charId || p.dead || !appointed || appointed.dead) {
      reason = 'death';
    }
    else if (!patron || !patron.alive || holder !== record.appointerId) {
      reason = 'control_lost';
    } else if (record.tenure === 'term' && state.turn >= record.expiryTurn) {
      reason = 'expiry';
    } else if (!FB.station.isBaron(p, state)) reason = 'rank_changed';
    if (reason) {
      FB.endCastellany(state, reason, silent);
      return null;
    }
    return record;
  };

  function feudalTenure(value) {
    if (value === 'life') return 'life';
    if (value === 'term' || value === 'ten_year') return 'term';
    return 'hereditary';
  }

  FB.defaultFeudalCharterId = function () { return 'customary_service'; };
  FB.feudalCharterDef = function (charterId) {
    return FBDATA.feudalServiceCharters[charterId] ||
      FBDATA.feudalServiceCharters.customary_service;
  };

  FB.feudalCharterStatus = function (state, charterId) {
    if (!FB.systemContentEnabled(state, FBDATA.feudalServiceCharters[charterId])) {
      return { ready:false, reason:FB.T('This service charter is not available.'), missingTech:[] };
    }
    const def = FBDATA.feudalServiceCharters[charterId];
    if (!def) {
      return {
        ready:false,
        reason:FB.T('That service charter is not recognized.'),
        missingTech:[]
      };
    }
    const technology = FB.techRequirementStatus
      ? FB.techRequirementStatus(state, def.requiresTech) : {
          ready:!def.requiresTech || FB.techRequirementMet(state, def.requiresTech),
          requirements:[], missing:[]
        };
    if (!technology.ready) {
      return {
        ready:false,
        techLocked:true,
        requiredTech:technology.requirements,
        missingTech:technology.missing,
        reason:FB.techRequirementReason
          ? FB.techRequirementReason(state, def.requiresTech) : ''
      };
    }
    return { ready:true, reason:'', missingTech:[] };
  };

  /* A signed contract keeps its terms when a court changes faith or culture.
     The change decides only whether a new one can be made. */
  function feudalServiceOpen(state, rid) {
    const realm = state.realms && state.realms[rid];
    return FB.systemEnabled(state, 'feudal_service', { realm:rid, standing:!!(realm && realm.feudalContract) });
  }

  FB.feudalContractOf = function (state, rid) {
    const realm = state.realms && state.realms[rid];
    const record = realm && realm.feudalContract;
    const signed = { realm:rid, standing:true };
    const saved = record && FB.systemEnabled(state, 'feudal_service', signed) &&
      (!FBDATA.feudalServiceCharters[record.charterId] ||
        FB.systemContentEnabled(state, FBDATA.feudalServiceCharters[record.charterId], signed)) && record;
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      const tenure = feudalTenure(saved.tenure);
      const grantTurn = typeof saved.grantTurn === 'number' &&
        isFinite(saved.grantTurn) ? saved.grantTurn : 0;
      const expiryTurn = tenure === 'term'
        ? (typeof saved.expiryTurn === 'number' && isFinite(saved.expiryTurn)
          ? saved.expiryTurn : grantTurn + FEUDAL_TERM_DAYS)
        : null;
      return {
        liegeId:saved.liegeId || realm.liege || null,
        charterId:FB.systemContentEnabled(state, FBDATA.feudalServiceCharters[saved.charterId], signed)
          ? saved.charterId : FB.defaultFeudalCharterId(),
        tenure:tenure,
        grantTurn:grantTurn,
        expiryTurn:expiryTurn,
        renewal:saved.renewal || null
      };
    }
    return {
      liegeId:realm ? realm.liege || null : null,
      charterId:FB.defaultFeudalCharterId(), tenure:'hereditary',
      grantTurn:0, expiryTurn:null, renewal:null
    };
  };

  FB.ensureFeudalContracts = function (state) {
    if (!FB.systemEnabled(state, 'feudal_service', { standing:true })) return;
    const open = FB.systemEnabled(state, 'feudal_service');
    for (const rid of FB.playerVassals(state)) {
      const realm = state.realms[rid];
      if (!open && !realm.feudalContract || !feudalServiceOpen(state, rid)) continue;
      if (!realm.feudalContract || typeof realm.feudalContract !== 'object' ||
          Array.isArray(realm.feudalContract)) {
        realm.feudalContract = FB.feudalContractOf(state, rid);
      } else {
        const savedCharter = FBDATA.feudalServiceCharters[realm.feudalContract.charterId];
        if (savedCharter && !FB.systemContentEnabled(state, savedCharter, { realm:rid, standing:true })) continue;
        const normalized = FB.feudalContractOf(state, rid);
        realm.feudalContract.liegeId = normalized.liegeId;
        realm.feudalContract.charterId = normalized.charterId;
        realm.feudalContract.tenure = normalized.tenure;
        realm.feudalContract.grantTurn = normalized.grantTurn;
        realm.feudalContract.expiryTurn = normalized.expiryTurn;
        realm.feudalContract.renewal = normalized.renewal;
      }
    }
  };

  FB.feudalCharterBreakawayMultiplier = function (state, rid) {
    const contract = FB.feudalContractOf(state, rid);
    const def = FB.feudalCharterDef(contract.charterId);
    const value = Number(def.breakawayMultiplier);
    return isFinite(value) && value >= 0 ? value : 1;
  };

  FB.feudalGrantPreview = function (state, kind, id, charterId, tenure) {
    charterId = FBDATA.feudalServiceCharters[charterId]
      ? charterId : 'customary_service';
    const def = FB.feudalCharterDef(charterId);
    tenure = feudalTenure(tenure);
    let countyIds = [];
    if (kind === 'duchy') {
      for (const item of FB.grantableDuchies(state)) {
        if (item.did === id) countyIds = item.counties.slice();
      }
    } else if (state.player.provs.indexOf(id) >= 0) countyIds = [id];
    let tax = 0, levy = 0;
    for (const pid of countyIds) {
      tax += FB.countyTaxBase(state, pid,
        FBDATA.balance.taxPerDev * def.taxShare);
      levy += FB.domainCountyLevyBase(state, pid) * def.levyShare;
    }
    const tenureStanding = tenure === 'life' ? -5 : (tenure === 'term' ? -10 : 0);
    return {
      kind:kind, id:id, countyIds:countyIds,
      charterId:charterId, tenure:tenure,
      tax:tax, levy:levy,
      initialStanding:40 + (Number(def.standingBonus) || 0) + tenureStanding,
      breakawayMultiplier:Number(def.breakawayMultiplier) || 0,
      extraordinaryTaxExempt:!!def.extraordinaryTaxExempt,
      expiryTurn:tenure === 'term' ? state.turn + FEUDAL_TERM_DAYS : null
    };
  };

  function installFeudalContract(state, rid, charterId, tenure) {
    if (!FB.systemEnabled(state, 'feudal_service', { realm:rid })) return null;
    const realm = state.realms[rid];
    tenure = feudalTenure(tenure);
    charterId = FBDATA.feudalServiceCharters[charterId]
      ? charterId : 'customary_service';
    realm.feudalContract = {
      liegeId:'player', charterId:charterId, tenure:tenure,
      grantTurn:state.turn,
      expiryTurn:tenure === 'term' ? state.turn + FEUDAL_TERM_DAYS : null,
      renewal:null
    };
    invalidateLocalGovernmentDay();
    return realm.feudalContract;
  }

  FB.feudalRenewalValid = function (state, rid) {
    if (!feudalServiceOpen(state, rid)) return false;
    const realm = state.realms[rid];
    if (!realm || !realm.alive || realm.liege !== 'player') return false;
    const contract = FB.feudalContractOf(state, rid);
    return contract.tenure === 'term' && contract.renewal === 'queued' &&
      contract.expiryTurn > state.turn &&
      contract.expiryTurn - state.turn <= FEUDAL_RENEWAL_WINDOW;
  };

  FB.fns.feudal_renewal_valid = function (state, ctx) {
    return !!(ctx && FB.feudalRenewalValid(state, ctx.realmId));
  };

  FB.fns.feudal_renewal_accept = function (state, ctx) {
    const rid = ctx && ctx.realmId;
    if (!FB.feudalRenewalValid(state, rid)) return false;
    const realm = state.realms[rid];
    realm.feudalContract.expiryTurn += FEUDAL_TERM_DAYS;
    realm.feudalContract.renewal = null;
    invalidateLocalGovernmentDay();
    FB.news(state, FB.msg('news.feudal.tenure_renewed',
      '📜 The fixed-term grant of {realm} is renewed for another ten years.', {
        realm:FB.realmNameParam(state, realm)
      }));
    return true;
  };

  FB.fns.feudal_renewal_decline = function (state, ctx) {
    const rid = ctx && ctx.realmId;
    if (!FB.feudalRenewalValid(state, rid)) return false;
    state.realms[rid].feudalContract.renewal = 'declined';
    invalidateLocalGovernmentDay();
    return true;
  };

  FB.feudalTenureEndsAtDeath = function (state, rid) {
    const realm = state.realms && state.realms[rid];
    if (!realm || realm.liege !== 'player') return false;
    return FB.feudalContractOf(state, rid).tenure !== 'hereditary';
  };

  FB.revertFeudalRealm = function (state, rid, reason) {
    const realm = state.realms[rid];
    if (!realm || !realm.alive || realm.liege !== 'player') return false;
    const name = FB.realmNameParam(state, realm);
    if (state.player.war && state.player.war.enemy === rid) {
      if (FB.endPlayerWar) FB.endPlayerWar(state, true);
      else state.player.war = null;
    }
    for (const otherId in state.realms) {
      const other = state.realms[otherId];
      if (other && other.war && other.war.enemy === rid) other.war = null;
    }
    if (state.player.vassalLevyFavors) delete state.player.vassalLevyFavors[rid];
    const reverted = FB.escheatRealm(state, rid, { silent:true });
    if (!reverted) return false;
    if (FB.repairWars) FB.repairWars(state);
    if (FB.repairPolitics) FB.repairPolitics(state);
    FB.news(state, FB.msg('news.feudal.tenure_reverted',
      '📜 {realm} reverts to your hand as its non-hereditary tenure ends.', {
        realm:name
      }));
    const over = FB.domainOver(state);
    if (over) {
      FB.news(state, FB.msg('news.feudal.reversion_over_domain',
        '⚠ The reversion leaves your domain {count} counties over its limit.', {
          count:over
        }));
    }
    return true;
  };

  FB.ensureLocalGovernment = function (state, silent) {
    FB.localCouncilValidate(state, silent !== false);
    FB.castellanyValidate(state, silent !== false);
    FB.ensureFeudalContracts(state);
  };

  FB.localGovernmentTierChanged = function (state) {
    FB.localCouncilValidate(state, false);
    FB.castellanyValidate(state, false);
  };

  FB.localGovernmentDay = function (state) {
    /* New games and restored saves receive the full schema repair once.
       The daily path only validates offices that actually exist; rebuilding
       every vassal contract on all ninety days of a skip changed no outcome. */
    const p = state.player;
    if (p.localCouncil || (p.flags && p.flags.councilman)) {
      FB.localCouncilValidate(state, false);
    }
    if (p.castellany) FB.castellanyValidate(state, false);
    /* Common and gentle households cannot have direct feudal vassals. Avoid
       asking the realm hierarchy for an empty index on every ordinary day;
       their two personal offices above remain validated when present. */
    if (!FB.station.isLanded(p, state) || !FB.systemEnabled(state, 'feudal_service', { standing:true })) return;
    const realmRevision = FB.realmStateRevision
      ? FB.realmStateRevision() : state.turn;
    if (localGovernmentDayState === state &&
        localGovernmentDayRealmRevision === realmRevision &&
        localGovernmentDayTier === p.tier &&
        state.turn < localGovernmentNextDue) return;
    const vassals = FB.playerVassals(state).slice();
    const open = FB.systemEnabled(state, 'feudal_service');
    let nextDue = Infinity;
    for (const rid of vassals) {
      const realm = state.realms[rid];
      if (!open && !realm.feudalContract || !feudalServiceOpen(state, rid)) continue;
      if (!realm.feudalContract || typeof realm.feudalContract !== 'object' ||
          Array.isArray(realm.feudalContract)) {
        realm.feudalContract = FB.feudalContractOf(state, rid);
      }
      const contract = FB.feudalContractOf(state, rid);
      if (contract.tenure !== 'term' ||
          typeof contract.expiryTurn !== 'number' ||
          !isFinite(contract.expiryTurn)) continue;
      if (state.turn >= contract.expiryTurn) {
        FB.revertFeudalRealm(state, rid, 'fixed-term');
        continue;
      }
      nextDue = Math.min(nextDue, contract.expiryTurn);
      if (contract.expiryTurn - state.turn <= FEUDAL_RENEWAL_WINDOW &&
          !contract.renewal) {
        realm.feudalContract.renewal = 'queued';
        FB.queueEvent(state, 'vassal_tenure_renewal', {
          realmId:rid,
          realm:FB.realmNameParam(state, realm),
          ruler:realm.ruler ? realm.ruler.name : FB.realmNameParam(state, realm),
          days:contract.expiryTurn - state.turn
        });
      } else if (!contract.renewal) {
        nextDue = Math.min(nextDue,
          contract.expiryTurn - FEUDAL_RENEWAL_WINDOW);
      }
    }
    localGovernmentDayState = state;
    localGovernmentDayRealmRevision = FB.realmStateRevision
      ? FB.realmStateRevision() : state.turn;
    localGovernmentDayTier = p.tier;
    localGovernmentNextDue = nextDue;
  };

  FB.countySettlementTax = function (state, pid) {
    const B = FBDATA.balance || {};
    const villageRate = Number(B.settlementVillageTax !== undefined ? B.settlementVillageTax : 0.75);
    const townRate = Number(B.settlementTownTax !== undefined ? B.settlementTownTax : 2.0);
    const cityRate = Number(B.settlementCityTax !== undefined ? B.settlementCityTax : 4.5);
    let sum = 0;
    const info = FB.world && FB.world.sitesByProv && FB.world.sitesByProv[pid];
    if (info && FB.settlementVisibleCount && FB.siteKindRank) {
      const count = FB.settlementVisibleCount(
        state, pid, buildingIndexFor(state, pid).visibleFloor);
      for (let i = 0; i < count; i++) {
        const rank = FB.siteKindRank(state, info.list[i]);
        sum += rank >= 2 ? cityRate : (rank === 1 ? townRate : villageRate);
      }
    } else {
      const settlements = FB.settlementsOf ? FB.settlementsOf(state, pid) : [];
      for (let i = 0; i < settlements.length; i++) {
        const k = settlements[i].kind;
        if (k === 'city') sum += cityRate;
        else if (k === 'town') sum += townRate;
        else sum += villageRate;
      }
    }
    return sum;
  };

  function countyTaxBase(state, pid, rate, localTaxBonus) {
    const B = FBDATA.balance || {};
    const baseRate = Number(B.taxPerDev || 1.5);
    const dev = (state.dev && state.dev[pid]) || 1;
    const rateRatio = baseRate > 0 ? (rate / baseRate) : 1;
    const devTax = dev * rate;
    const settTax = FB.countySettlementTax(state, pid) * rateRatio;
    let total = devTax + settTax;
    if (FB.countyPopulationFactor) {
      total *= FB.countyPopulationFactor(state, pid);
    }
    const local = localTaxBonus === undefined
      ? (FB.modBonus ? FB.modBonus(state, 'tax', pid) : 0) : localTaxBonus;
    return total * Math.max(0, 1 + local);
  }

  // Pure county primitive shared with the batched AI fiscal snapshot.
  FB.countyTaxBase = countyTaxBase;

  /* One direct vassal's exact seasonal tax source. The settlement tax ledger
     and Governance use this same adapter. */
  FB.vassalTaxContribution = function (state, rid) {
    const realm = state.realms[rid];
    if (!realm || !realm.alive || realm.liege !== 'player') return 0;
    const contract = FB.feudalContractOf(state, rid);
    const charter = FB.feudalCharterDef(contract.charterId);
    const context = {};
    const fiscal = FB.settlementActorFiscal(state, rid, context);
    // Economy as data: the vassal's tax is its typed tax sources' total.
    const taxed = FB.taxSourceRevenue(state, rid, fiscal.tax, context).total;
    const total = FB.governments.call(state, rid, 'revenue', 'remittance', { amount:taxed, share:charter.taxShare, recipientId:realm.liege, kind:'realm' });
    return total;
  };

  /* One calculation feeds settlement, reliable income, and the displayed
     ledger. County rates are applied before domain and national modifiers.
     Economy as data: typed taxes and levies. The castellany rent is a balance
     key (data/tax_sources.js) read through FB.balanceFor. The rents are the
     player's typed tax sources (FB.taxSourceRevenue in js/treasury.js), the
     same rows every AI realm's snapshot totals; parts.sources, which is not
     enumerable, lists them by source ({ id, amount, share }). Tribute the
     liege's sources assess on the player joins the liege's cut and, when
     there is any, parts.tributeDues. */
  FB.playerTaxParts = function (state) {
    const B = FBDATA.balance;
    const p = state.player;
    const context = {};
    const fiscal = FB.settlementActorFiscal(state, 'player', context);
    const typed = FB.taxSourceRevenue(state, 'player', fiscal.tax, context);
    let rents = typed.total;
    if (FB.station.isBaron(p, state) && FB.castellanyOf && FB.castellanyOf(state)) {
      rents += FB.balanceFor(state, 'player', 'castellanyRent') *
        Math.max(0, 1 + FB.modBonus(state, 'tax', p.provinceId));
    }
    const bishopric = FB.bishopricIncome ? FB.bishopricIncome(state) : 0;
    const abbey = FB.abbeyIncome ? FB.abbeyIncome(state) : 0;
    const rentBase = rents;
    const rentTraits = [];
    const me = state.chars[p.charId];
    for (const tid of (me ? me.traits : [])) {
      const trait = FBDATA.traits[tid];
      const rate = trait && trait.estate && Number(trait.estate.rent);
      if (!isFinite(rate) || !rate) continue;
      const amount = rentBase * rate;
      rentTraits.push({ id:tid, amount:amount });
      rents += amount;
    }
    let dues = fiscal.duesIn;
    for (const vid of FB.playerVassals(state)) {
      dues += FB.vassalTaxContribution(state, vid);
    }
    const tolls = fiscal.tolls;
    const taxable = rents + tolls;
    const national = taxable * FB.techBonus(state, 'tax');
    const council = taxable * (FB.councilBonus ? FB.councilBonus(state, 'tax') : 0);
    const positions = taxable * (FB.positionBonus ? FB.positionBonus(state, 'tax') : 0);
    const monopoly = taxable *
      (FB.guildMonopolyTaxBonus ? FB.guildMonopolyTaxBonus(state) : 0);
    const papacy = taxable *
      (FB.papacyInvestitureTaxRate ? FB.papacyInvestitureTaxRate(state) : 0);
    const beforeLiege = taxable + national + council + positions + monopoly +
      papacy + bishopric + abbey + dues;
    const countyLiege = p.liege && (p.provs || []).length
      ? -FB.governments.call(state, 'player', 'revenue', 'remittance', {
        amount:taxable + national + council + positions + monopoly + papacy + bishopric,
        share:FB.parliamentAid ? FB.parliamentAid(state) : 0.25, recipientId:p.liege, kind:'realm'
      }) : 0;
    let liege = countyLiege - fiscal.duesOut;
    if (typed.tributeOut) liege -= typed.tributeOut;
    const parts = {
      rents:rents, rentBase:rentBase, rentTraits:rentTraits,
      countyLoss:fiscal.countyLoss, settlementLoss:fiscal.settlementLoss,
      dues:dues, tolls:tolls, taxable:taxable,
      national:national, council:council, positions:positions,
      monopoly:monopoly, papacy:papacy, bishopric:bishopric, abbey:abbey,
      liege:liege, countyLiege:countyLiege, settlementDues:fiscal.duesOut, total:beforeLiege + liege
    };
    if (typed.tributeOut) parts.tributeDues = typed.tributeOut;
    Object.defineProperty(parts, 'sources', { value:typed.lines, enumerable:false });
    // The customary settlement assessment the typed sources are drawn from.
    Object.defineProperty(parts, 'customary', { value:fiscal.tax, enumerable:false });
    // The county that has the ruler's court feeds it instead of paying tax.
    // The lines above still count that county, and these two correct them.
    const host = FB.courtTravel.host(state);
    if (host) {
      const visit = FB.courtTravel.exchange(state, host, parts, context);
      parts.hostId = host;
      parts.total += visit.food - visit.tax;
      parts.hostTax = -visit.tax;
      parts.hostFood = visit.food;
    }
    return parts;
  };

  FB.playerTax = function (state, parts) {
    return Math.round((parts || FB.playerTaxParts(state)).total);
  };

  /* ===== domain limit: how much land the player may hold in his own hand =====
     A lord can only govern so many counties directly; past the cap, income and
     levy bleed. The remedy is to grant the surplus to vassals (grant_land). */
  FB.domainCap = function (state) {
    const B = FBDATA.balance;
    const me = state.chars[state.player.charId];
    const ste = me ? FB.skillOf(me, 'ste') : 0;
    return (B.domainBase || 4) + Math.floor(ste / (B.domainStewPer || 5)) +
      FB.techBonus(state, 'domain') +
      (FB.householdStandardEffect
        ? FB.householdStandardEffect(state, 'domain') : 0);
  };
  FB.domainPenaltyForCount = function (state, held) {
    const over = Math.max(0, Math.max(0, Number(held) || 0) -
      FB.domainCap(state));
    if (!over) return 1;
    return Math.pow(1 - (FBDATA.balance.overDomainPenalty || 0.15), over);
  };
  /* counties held directly over the cap (0 if within it) */
  FB.domainOver = function (state) {
    const p = state.player;
    const held = (p.provs && p.provs.length) || 0;
    return Math.max(0, held - FB.domainCap(state));
  };
  /* multiplier applied to the player's OWN income and levy for overload */
  FB.domainPenalty = function (state) {
    return FB.domainPenaltyForCount(state,
      state.player.provs && state.player.provs.length || 0);
  };

  FB.domainCountyLevyBase = function (state, pid) {
    const modifier = FB.modBonus
      ? Math.max(0, 1 + FB.modBonus(state, 'levy', pid)) : 1;
    const popFactor = FB.countyPopulationFactor ? FB.countyPopulationFactor(state, pid) : 1.0;
    return (state.dev[pid] || 1) * popFactor * FBDATA.balance.levyPerDev * modifier;
  };

  /* The cleanup preview compares base county tax and levy plus direct-vassal
     land contributions. Character, household, item, building, office,
     policy, and national multipliers or flat bonuses remain outside this
     deliberately narrow estimate. */
  function domainLandProjection(state, grantedIds, charterId) {
    const held = (state.player.provs || []).slice();
    const granted = {};
    for (const pid of grantedIds) granted[pid] = 1;
    const remaining = held.filter(function (pid) { return !granted[pid]; });
    let existingTax = 0, existingLevy = 0;
    for (const rid of FB.playerVassals(state)) {
      existingTax += FB.vassalTaxContribution(state, rid);
      existingLevy += FB.vassalLevyContribution
        ? FB.vassalLevyContribution(state, rid) : 0;
    }
    let directTaxBefore = 0, directTaxAfter = 0, grantedTax = 0;
    let directLevyBefore = 0, directLevyAfter = 0, grantedLevy = 0;
    const sites = FB.directSettlements(state), capacity = FB.settlementCapacityProjection(state);
    const afterSites = sites.filter(function (site) { return !granted[site.provinceId]; });
    const afterSettlementPenalty = Math.pow(1 - (FBDATA.balance.overDomainPenalty || 0.15),
      Math.max(0, afterSites.length - capacity.limit));
    const afterCountyPenalty = FB.domainPenaltyForCount(state, remaining.length);
    const context = { capacities:{} }, customary = FB.feudalCharterDef(charterId || 'customary_service');
    for (const site of sites) {
      const pid = site.provinceId;
      const a = FB.settlementFiscalProjection(state, pid, site.settlement, context).amounts;
      directTaxBefore += a.tax + a.tolls - a.dues;
      directLevyBefore += a.availableLevy + a.specialists - a.specialistDues;
      const oldFactor = a.countyPenalty * a.settlementPenalty;
      const rawTax = oldFactor ? (a.tax + a.tolls) / oldFactor : 0;
      const rawLevy = oldFactor ? (a.levy + a.specialists) / oldFactor : 0;
      if (granted[pid] && !FB.settlementLordship(state, pid, site.settlement)) {
        grantedTax += rawTax * customary.taxShare;
        grantedLevy += rawLevy * customary.levyShare;
      } else {
        directTaxAfter += rawTax * afterCountyPenalty * afterSettlementPenalty - a.dues;
        directLevyAfter += rawLevy * afterCountyPenalty * afterSettlementPenalty - a.levyDues - a.specialistDues;
      }
    }
    // Existing baronial receipts are not themselves taxed by the new count.
    for (const pid of held) for (let slot = 0; slot < FB.settlementVisibleCount(state, pid); slot++) {
      const a = FB.settlementFiscalProjection(state, pid, slot, context).amounts;
      directTaxBefore += a.dues; directLevyBefore += a.levyDues + a.specialistDues;
      if (!granted[pid]) {
        directTaxAfter += a.dues; directLevyAfter += a.levyDues + a.specialistDues;
      }
    }
    return {
      beforeTax:directTaxBefore + existingTax,
      afterTax:directTaxAfter + existingTax + grantedTax,
      beforeLevy:directLevyBefore + existingLevy,
      afterLevy:directLevyAfter + existingLevy + grantedLevy
    };
  }

  FB.landGrantFiscalProjection = domainLandProjection;

  /* Deterministic, read-only cleanup proposal. Complete duchies are preferred
     when they fit the exact excess; remaining slots use the least-developed
     unprotected non-seat counties. Capital/home counties are never selected
     by the assistant, though the manual grant screen remains authoritative. */
  FB.domainCleanupPlan = function (state) {
    const p = state.player;
    const held = (p.provs || []).slice().sort();
    const excess = Math.max(0, held.length - FB.domainCap(state));
    const protectedIds = FB.protectionIds(state, 'grantCounty').slice().sort();
    const seatIds = {};
    if (p.provinceId) seatIds[p.provinceId] = 1;
    if (state.realms.player && state.realms.player.capital) {
      seatIds[state.realms.player.capital] = 1;
    }
    const selected = {}, grants = [];
    let remaining = excess;
    const duchies = FB.grantableDuchies(state).filter(function (item) {
      if (item.counties.length > remaining) return false;
      for (const pid of item.counties) {
        if (seatIds[pid] || FB.isProtected(state, 'grantCounty', pid)) return false;
      }
      return true;
    }).sort(function (a, b) {
      if (a.counties.length !== b.counties.length) {
        return b.counties.length - a.counties.length;
      }
      let ad = 0, bd = 0;
      for (const pid of a.counties) ad += state.dev[pid] || 1;
      for (const pid of b.counties) bd += state.dev[pid] || 1;
      return ad - bd || (a.did < b.did ? -1 : 1);
    });
    for (const duchy of duchies) {
      if (duchy.counties.length > remaining) continue;
      let overlaps = false;
      for (const pid of duchy.counties) if (selected[pid]) overlaps = true;
      if (overlaps) continue;
      grants.push({ kind:'duchy', id:duchy.did,
        countyIds:duchy.counties.slice().sort() });
      for (const pid of duchy.counties) selected[pid] = 1;
      remaining -= duchy.counties.length;
    }
    const counties = held.filter(function (pid) {
      return !selected[pid] && !seatIds[pid] &&
        !FB.isProtected(state, 'grantCounty', pid);
    }).sort(function (a, b) {
      return (state.dev[a] || 1) - (state.dev[b] || 1) ||
        (a < b ? -1 : 1);
    });
    for (let i = 0; i < counties.length && remaining > 0; i++) {
      grants.push({ kind:'county', id:counties[i], countyIds:[counties[i]] });
      selected[counties[i]] = 1;
      remaining--;
    }
    const grantedIds = Object.keys(selected).sort();
    const projection = domainLandProjection(state, grantedIds);
    return {
      excess:excess,
      unresolved:remaining,
      grants:grants,
      countyIds:grantedIds,
      protectedIds:protectedIds,
      projection:projection,
      key:[state.turn || 0, held.join(','), protectedIds.join(','),
        FB.domainCap(state), p.provinceId || '',
        state.realms.player && state.realms.player.capital || '',
        grants.map(function (grant) {
          return grant.kind + ':' + grant.id;
        }).join(','), projection.beforeTax, projection.afterTax,
        projection.beforeLevy, projection.afterLevy].join('|')
    };
  };

  FB.applyDomainCleanupPlan = function (state, reviewedPlan) {
    const current = FB.domainCleanupPlan(state);
    if (!reviewedPlan || reviewedPlan.key !== current.key) {
      return { ok:false, code:'stale', preview:current };
    }
    if (!current.grants.length || current.unresolved) {
      return { ok:false, code:'protected', preview:current };
    }
    for (const grant of current.grants) {
      const applied = grant.kind === 'duchy'
        ? FB.grantDuchy(state, grant.id)
        : FB.grantCounty(state, grant.id);
      if (!applied) {
        return { ok:false, code:'stale', preview:FB.domainCleanupPlan(state) };
      }
    }
    return { ok:true, grants:current.grants.slice() };
  };

  function governancePromotion(state) {
    const tier = state.player.tier;
    const offered = [];
    function offer(kind, id, progress) {
      if (!progress || !progress.total) return;
      offered.push({
        kind:kind,
        id:id,
        have:progress.have,
        total:progress.total,
        need:progress.need,
        titled:progress.titled !== false
      });
    }
    if (!FB.station.isDucal(tier, state)) {
      for (const did in FBDATA.duchies) {
        const progress = FB.duchyProgress(state, did);
        if (progress.have) offer('duchy', did, progress);
      }
    } else if (FB.station.isDuke(tier, state)) {
      for (const kid in FBDATA.kingdoms) {
        const progress = FB.kingdomProgress(state, kid);
        if (progress.have) offer('kingdom', kid, progress);
      }
    } else if (FB.station.isKing(tier, state)) {
      for (const eid in FBDATA.empires) {
        const progress = FB.empireProgress(state, eid);
        if (progress.have) offer('empire', eid, progress);
      }
    }
    offered.sort(function (a, b) {
      if (a.have !== b.have) return b.have - a.have;
      if (a.total !== b.total) return a.total - b.total;
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });
    return offered.length ? offered[0] : null;
  }

  /* Territorial politics is not a tier synonym: a barony qualifies, a
     see-only Bishop or Chief Qadi does not, and observe mode has no player
     management surface. */
  FB.governanceEligible = function (state) {
    if (!state || !state.player || !state.realms ||
        (FB.game && FB.game.observe)) return false;
    const p = state.player;
    if (p.dead || !FB.station.isLanded(p, state)) return false;
    if (p.provs && p.provs.length) return true;
    if (FB.playerAbbeyOnly && FB.playerAbbeyOnly(state)) return false;
    const me = state.chars && state.chars[p.charId];
    const ranks = me && me.religiousRanks || {};
    const seeOnly = !!(me && FB.faithHasSystem(me.religion, 'papacy', state) &&
      me.papalOffice !== 'pope' && !(p.flags && p.flags.pope) &&
      ((me.bishopric && typeof me.bishopric === 'object' &&
        !Array.isArray(me.bishopric)) ||
       (me.bishopricVacatedTurn === undefined &&
        ((ranks.catholic_monastic || 0) >= 4 ||
         (ranks.catholic_clerical || 0) >= 5 ||
         (p.flags && p.flags.bishop)))));
    if (seeOnly) return false;
    if (p.flags && p.flags.chief_qadi) return false;
    const office = FB.castellanyOf(state);
    const appointed = office && office.provinceId === p.provinceId &&
      office.holderCharId === p.charId &&
      office.appointerId === p.liege &&
      (office.tenure !== 'term' || state.turn < office.expiryTurn);
    if (!FB.station.isBaron(p, state) || !p.liege ||
        (!FB.landedBaron(state) && !appointed)) return false;
    const holder = (state.holder && state.holder[p.provinceId]) ||
      (state.owner && state.owner[p.provinceId]);
    return holder === p.liege && !!(state.realms[p.liege] &&
      state.realms[p.liege].alive);
  };

  /* One deterministic, locale-neutral political projection. It stores
     nothing and delegates domain, hierarchy, institution, tax, levy, and
     Standing values to their owning helpers. */
  FB.governanceSummary = function (state) {
    if (!FB.governanceEligible(state)) return null;
    const p = state.player;
    const playerRealm = state.realms.player && state.realms.player.alive
      ? state.realms.player : null;
    const directCounties = (p.provs || []).slice();
    const realmCounties = playerRealm
      ? FB.realmTerritory(state, 'player').slice() : [];
    directCounties.sort();
    realmCounties.sort();
    const council = FB.councilSummary ? FB.councilSummary(state) : null;
    const estates = FB.parliamentSummary ? FB.parliamentSummary(state) : null;
    const politics = FB.politicalSummary ? FB.politicalSummary(state) : null;
    const obligations = p.liege && FB.parliamentTerms
      ? FB.parliamentTerms(state) : null;
    const levyFavors = p.vassalLevyFavors || {};
    const directVassals = [];
    const vassalIds = FB.playerVassals(state).slice().sort();
    for (const rid of vassalIds) {
      let seatId = null;
      if (council) {
        for (const seat of council.seats) {
          if (seat.holderId === rid) {
            seatId = seat.id;
            break;
          }
        }
      }
      const until = Number(levyFavors[rid]);
      const contract = FB.feudalContractOf(state, rid);
      const charter = FB.feudalCharterDef(contract.charterId);
      directVassals.push({
        realmId:rid,
        countyIds:FB.realmHeldCounties(state, rid).slice().sort(),
        standing:FB.standingOf(state, FB.political.realmReference(rid)),
        taxContribution:FB.vassalTaxContribution(state, rid),
        levyContribution:FB.vassalLevyContribution
          ? FB.vassalLevyContribution(state, rid) : 0,
        charterId:contract.charterId,
        tenure:contract.tenure,
        grantTurn:contract.grantTurn,
        expiryTurn:contract.expiryTurn,
        renewal:contract.renewal,
        breakawayMultiplier:Number(charter.breakawayMultiplier) || 0,
        extraordinaryTaxExempt:!!charter.extraordinaryTaxExempt,
        councilSeatId:seatId,
        exceptionalLevyUntil:isFinite(until) && until > state.turn
          ? until : null
      });
    }
    let institution = 'none';
    if (estates) institution = 'estates';
    else if (council) institution = 'council';
    const pending = [];
    if (estates) {
      for (const id of estates.pendingEventIds) {
        pending.push({ kind:'event', id:id });
      }
    }
    if (council) {
      for (const id of council.vacancyIds) {
        pending.push({ kind:'vacancy', id:id });
      }
    }
    const domainCap = FB.domainCap(state);
    const domainExcess = Math.max(0, directCounties.length - domainCap);
    const warnings = [];
    if (domainExcess) {
      warnings.push({ id:'domain_excess', amount:domainExcess });
    }
    if (p.war) warnings.push({ id:'personal_war' });
    else if (p.flags && p.flags.with_liege_host) {
      warnings.push({ id:'liege_service' });
    } else if (FB.playerRealmAtWar && FB.playerRealmAtWar(state)) {
      warnings.push({ id:'realm_war' });
    }
    if (council && council.needsConsent) {
      warnings.push({ id:'council_consent' });
    }
    for (const rid of council ? council.schemerIds : []) {
      warnings.push({ id:'council_schemer', realmId:rid });
    }
    const sovereignId = p.liege ? FB.topRealm(state, p.liege)
      : (playerRealm ? 'player' : null);
    const grantableDuchies = FB.grantableDuchies(state).map(function (item) {
      return {
        id:item.did,
        countyIds:item.counties.slice().sort()
      };
    }).sort(function (a, b) {
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });
    const modifierCounties = [];
    if (FB.countyModifierSnapshot) {
      /* The same ownership rule the modifier consumers use, not the directly
         held list. A baron holds no county and would otherwise pay upkeep on
         a record with nowhere in the game to see it. */
      const scoped = (FB.modifierCounties
        ? FB.modifierCounties(state) : directCounties).slice().sort();
      for (const pid of scoped) {
        const records = FB.countyModifierSnapshot(state, pid).map(
          function (record) {
            const out = { id:record.id };
            if (record.endTurn !== undefined) out.endTurn = record.endTurn;
            if (record.sourceEventId) {
              out.sourceEventId = record.sourceEventId;
            }
            return out;
          });
        if (records.length) {
          modifierCounties.push({ provinceId:pid, records:records });
        }
      }
    }
    return {
      role:p.liege ? 'vassal' : (FB.station.isRoyal(p, state) ? 'crowned' : 'sovereign'),
      playerRealmId:playerRealm ? 'player' : null,
      liegeId:p.liege || null,
      sovereignId:sovereignId,
      homeCountyId:p.provinceId || null,
      capitalCountyId:playerRealm && playerRealm.capital
        ? playerRealm.capital : (p.provinceId || null),
      directCounties:directCounties,
      realmCounties:realmCounties,
      modifierCounties:modifierCounties,
      domainCap:domainCap,
      domainExcess:domainExcess,
      domainMultiplier:FB.domainPenalty(state),
      directVassals:directVassals,
      grantableDuchies:grantableDuchies,
      promotion:governancePromotion(state),
      institution:institution,
      estates:estates,
      council:council,
      politics:politics,
      obligations:obligations,
      localCouncil:FB.localCouncilOf(state),
      tenure:FB.castellanyOf(state)
        ? FB.castellanyOf(state).tenure : 'hereditary',
      tenureExpiryTurn:FB.castellanyOf(state)
        ? FB.castellanyOf(state).expiryTurn : null,
      warService:p.warService || 0,
      servingLiegeWar:!!(p.flags && p.flags.with_liege_host),
      pending:pending,
      warnings:warnings
    };
  };

  /* the current focus's expected per-season yield (the `gain` mirror of its
     daily tick), or null when the focus pays no gold/prestige/piety */
  FB.focusIncome = function (state) {
    if (state.player.travel) return null;
    for (const f of FB.focuses) {
      if (f.id === state.player.focus) {
        if (f.declarative && FB.focusStatus &&
            !FB.focusStatus(state, f.id).can) return null;
        if (!f.gain) return null;
        const raw = f.gain(state);
        if (!raw) return null;
        const out = {};
        const mult = vocationalMultiplier(state, f);
        for (const key in raw) {
          out[key] = raw[key] > 0 ? raw[key] * mult : raw[key];
        }
        return out;
      }
    }
    return null;
  };

  /* Locale-neutral standing seasonal cash flow. Credit capacity and the
     displayed ledger both use this numeric source; neither parses localized
     labels from incomeBreakdown. */
  FB.playerCivilianBudget = function (state, economy, ignoreAssignments, options) {
    const p = state.player;
    const publicCrown = FB.treasurySeparated(state, 'player');
    const preserved = FB.treasuryPreserved(state, 'player');
    let receipts = 0;
    let total = -FB.householdUpkeep(state) - (publicCrown ? 0 : FB.playerGovernmentCosts(state).total);
    if (FB.publicOfficeBudget && !preserved) total -= FB.publicOfficeBudget(state, 'player');
    if (FB.publicOfficerIncome) {
      const salary = FB.publicOfficerIncome(state, p.charId);
      total += salary; receipts += salary;
    }
    if (FB.householdStandardsUpkeep) total -= FB.householdStandardsUpkeep(state);
    if (FB.modifierUpkeep && !publicCrown) total -= FB.modifierUpkeep(state, 'gold');
    if (FB.station.isLanded(p, state) && !preserved) {
      if (publicCrown) {
        const fiscal = FB.settlementActorFiscal(state, { kind:'character', id:p.charId });
        const tax = fiscal.tax + fiscal.tolls + fiscal.national +
          (FB.bishopricIncome ? FB.bishopricIncome(state) : 0) + (FB.abbeyIncome ? FB.abbeyIncome(state) : 0);
        total += tax - fiscal.upkeep - fiscal.duesOut; receipts += Math.max(0, tax);
      } else {
        const tax = FB.playerTax(state); total += tax; receipts += Math.max(0, tax);
        total -= FB.buildingBonus(state, 'upkeep');
        if (FB.fortUpkeep) total -= FB.fortUpkeep(state);
      }
    }
    { const value = FB.holdingBonus(state, 'gold'); total += value; receipts += Math.max(0, value); }
    { const value = FB.landYield(state); total += value; receipts += Math.max(0, value); }
    { const value = FB.riseHerds.income(state); total += value; receipts += Math.max(0, value); }
    { const value = FB.itemBonus(state, 'gold'); total += value; receipts += Math.max(0, value); }
    if (FB.positionBonus) { const value = FB.positionBonus(state, 'gold'); total += value; receipts += Math.max(0, value); }
    if (FB.livelihoodBreakdown) {
      for (const line of FB.livelihoodBreakdown(state)) { total += line.amount; receipts += Math.max(0, line.amount); }
    }
    if (FB.retainerSeasonCost) total -= FB.retainerSeasonCost(state);
    total -= FB.riseFollowers.seasonCost(state);
    if (FB.enterpriseLaborSeasonCost) total -= FB.enterpriseLaborSeasonCost(state);
    if (FB.schoolingSeasonCost) total -= FB.schoolingSeasonCost(state);
    const focus = options && options.excludeFocus ? null : FB.focusIncome(state);
    if (focus && focus.gold) { total += focus.gold; receipts += Math.max(0, focus.gold); }
    if (!ignoreAssignments && FB.financeAssignedIncomeCost) {
      total -= FB.financeAssignedIncomeCost(state, economy);
    }
    return { receipts:receipts, surplus:total };
  };

  FB.reliableGoldIncome = function (state, ignoreAssignments, economy) {
    const budget = FB.playerCivilianBudget(state, economy, ignoreAssignments);
    let total = budget.surplus;
    if (FB.playerHostUpkeepParts && !FB.treasurySeparated(state, 'player'))
      total -= FB.playerHostUpkeepParts(state).total;
    if (FB.playerProvisionEstimate && !FB.treasuryPreserved(state, 'player')) total -= FB.playerProvisionEstimate(state);
    if (!ignoreAssignments && FB.fiscalAssignedIncome && !FB.treasuryPreserved(state,'player')) total -= FB.fiscalAssignedIncome(state, budget.surplus);
    return total;
  };

  /* Standing per-season gold/prestige/piety, itemized by source — feeds the
     topbar stat breakdown (hover on desktop, tap for a modal). Display-only:
     computed on demand, never stored, so labels render in the player's
     locale. Mirrors the season-boundary ledger in main.js and playerTax
     above; a change there wants a change here. */
  FB.incomeBreakdown = function (state) {
    const p = state.player;
    const publicCrown = FB.treasurySeparated(state, 'player');
    const preserved = FB.treasuryPreserved(state, 'player');
    if (FB.enterpriseList) FB.enterpriseList(state); // normalize legacy business holdings first
    const lines = { gold: [], prestige: [], piety: [] };
    let goldGroup = 'income';
    function add(stat, label, amount) {
      if (!amount) return; // a dry source is no line at all
      lines[stat].push({ label: label, amount: amount, group:stat === 'gold' ? goldGroup : undefined });
    }
    function taxSourceName(s, id) {
      const def = FBDATA.taxSources && Object.prototype.hasOwnProperty.call(FBDATA.taxSources, id) ? FBDATA.taxSources[id] : null;
      return def ? FB.dataText(s, p.charId, 'taxSource', id, def, 'name') : id;
    }
    function dataName(kind, id, def) {
      return def.icon + ' ' + FB.dataText(state, p.charId, kind, id, def, 'name');
    }
    /* buildings, grouped by kind across the demesne (⚙ Watermill ×2 +4);
       appends lines for one def key (tax feeds gold, piety feeds piety)
       and returns the summed amount for the tax arithmetic below */
    function addBuildings(stat, key, multiplier, isUpkeep) {
      let sum = 0;
      for (const row of FB.buildingProfiles.effectRows(state,key)) {
        const amt = row.amount * (multiplier || 1);
        sum += amt;
        const def = row.profileId ? Object.assign({icon:FBDATA.buildings[row.buildingId].icon},FBDATA.buildingProfiles[row.profileId]) : FBDATA.buildings[row.buildingId];
        let label = dataName(row.profileId ? 'buildingProfile' : 'building', row.profileId || row.buildingId, def) +
          (row.count > 1 ? ' ×' + row.count : '');
        if (isUpkeep) label = FB.T('{building} upkeep', { building:label });
        add(stat,label,amt);
      }
      return sum;
    }

    /* noble revenue (playerTax, unrounded so the lines tell the truth):
       demesne rents, vassal dues, tolls — grown by national technology,
       cut by a liege */
    if (FB.station.isLanded(p, state) && !publicCrown) {
      const tax = FB.playerTaxParts(state);
      /* Economy as data: one line per typed tax source. The first carries
         the customary label and any castellany rent; each source's part of
         the customary assessment (its share) is shown before the capacity
         penalties, which are scaled by the shares together. */
      const sources = tax.sources || [];
      let others = 0, shares = sources.length ? 0 : 1;
      for (let i = 0; i < sources.length; i++) {
        if (i) others += sources[i].amount;
        shares += sources[i].share;
      }
      const castellan = FB.castellanyOf && FB.castellanyOf(state);
      const sourceLines = [{ label:castellan || !sources.length || sources[0].share
        ? (castellan ? FB.T('Castellan’s stipend and revenues') : FB.T('Rents from your lands'))
        : taxSourceName(state, sources[0].id),
      amount:tax.rentBase - others - tax.countyLoss * (sources.length ? sources[0].share : 1) -
        tax.settlementLoss * (sources.length ? sources[0].share : 1) }];
      for (let i = 1; i < sources.length; i++) {
        sourceLines.push({ label:taxSourceName(state, sources[i].id),
          amount:sources[i].amount - (tax.countyLoss + tax.settlementLoss) * sources[i].share });
      }
      for (const line of sourceLines) add('gold', line.label, line.amount);
      add('gold', FB.T('County capacity penalty'), tax.countyLoss * shares);
      add('gold', FB.T('Settlement capacity penalty'), tax.settlementLoss * shares);
      for (const source of tax.rentTraits) {
        const trait = FBDATA.traits[source.id];
        if (!trait) continue;
        add('gold', FB.T('{trait} — direct rent', {
          trait:FB.dataText(state, p.charId, 'trait', source.id, trait, 'name', {})
        }), source.amount);
      }
      add('gold', FB.T('{Term:vassal} dues'), tax.dues);
      if (tax.hostId) {
        const host = { county:FB.L(FB.world.byId[tax.hostId].name) };
        add('gold', FB.T('Tax {county} does not pay while it feeds your court', host), tax.hostTax);
        add('gold', FB.T('Food for your court from {county}', host), tax.hostFood);
      }
      const grossBuildingTax = addBuildings('gold', 'tax');
      add('gold', FB.T('Building income: support and rebellion'), tax.tolls - grossBuildingTax);
      add('gold', FB.T('Tax rounding'), Math.round(tax.total) - tax.total);
      add('gold', FB.T('National technology'), tax.national);
      add('gold', FB.T('Royal Seneschal'), tax.council);
      add('gold', FB.T('Guild monopoly tolls'), tax.monopoly);
      add('gold', FB.T('Investiture policy'), tax.papacy);
      add('gold', FB.T('Episcopal temporalities'), tax.bishopric);
      add('gold', FB.T('Abbey office allowance'), tax.abbey);
      if (FB.positionContributions) {
        for (const source of FB.positionContributions(state, 'tax')) {
          const local = source.kind === 'local-ordinance';
          const def = local ? FBDATA.localCouncilMotions[source.id] :
            FBDATA.positions[source.id];
          if (!def) continue;
          const amount = tax.taxable * source.amount;
          const holder = source.charId && state.chars[source.charId];
          const name = FB.dataText(state, p.charId,
            local ? 'localCouncilMotion' : 'position', source.id, def, 'name');
          add('gold', holder ? FB.T('{position} — {name}', {
            position:name, name:holder.name
          }) : name, amount);
        }
      }
      if (p.liege) {
        add('gold', FB.T('{Term:liege}’s cut'), tax.liege);
      }
      goldGroup = 'buildings';
      addBuildings('gold', 'upkeep', -1, true);
      if (FB.fortUpkeep) {
        add('gold', FB.T('Fortification upkeep'), -FB.fortUpkeep(state));
      }
      addBuildings('piety', 'piety'); // chapels and temples pay in piety, not coin
    }
    if (FB.station.isLanded(p, state) && publicCrown && !preserved) {
      const fiscal = FB.settlementActorFiscal(state, { kind:'character', id:p.charId });
      add('gold', FB.T('Private settlement receipts'), fiscal.tax + fiscal.tolls + fiscal.national);
      add('gold', FB.T('Episcopal temporalities'), FB.bishopricIncome ? FB.bishopricIncome(state) : 0);
      add('gold', FB.T('Abbey office allowance'), FB.abbeyIncome ? FB.abbeyIncome(state) : 0);
      add('gold', FB.T('Private settlement dues'), -fiscal.duesOut);
      goldGroup = 'buildings';
      add('gold', FB.T('Private settlement upkeep'), -fiscal.upkeep);
      addBuildings('piety', 'piety');
    }
    if (FB.station.isLanded(p,state) && preserved) addBuildings('piety','piety');

    goldGroup = 'income';
    /* household property and carried treasures, line by line */
    if (FB.publicOfficerIncome) add('gold', FB.T('Public office remuneration'), FB.publicOfficerIncome(state,p.charId));
    for (const hid of FB.holdingList(state)) {
      const def = FBDATA.holdings[hid];
      if (!def || !def.fx) continue;
      for (const k in lines) {
        if (def.fx[k]) add(k, dataName('holding', hid, def), def.fx[k]);
      }
    }
    /* visitors to the household's pilgrimage buildings (paid each season by
       FB.buildingSpecialSeason); a public crown's treasury keeps a realm's */
    for (const row of FB.buildingPilgrimIncome(state)) {
      if (row.publicTreasury) continue;
      add('gold', FB.T('{building}: pilgrims', {
        building:dataName('building', row.buildingId, FBDATA.buildings[row.buildingId])
      }), row.gold);
    }
    const stock = FB.riseHerds.stock(state).map(function (herd) {
      return { label:FB.T('Herds: {animal}', { animal:FB.riseHerds.name(herd.id) }),
        amount:FB.riseHerds.incomeOf(state, herd.id, herd.count) };
    });
    const produce = FB.landBreakdown(state).map(function (land) {
      return { label:FB.T('Fields at {settlement}', { settlement: land.settlementName }), amount:land.amount };
    }).concat(stock);
    for (const line of produce) add('gold', line.label, line.amount);
    for (const ref of FB.equippedItemRefs(state, p.charId)) {
      const item = FB.resolveItem(state, ref);
      if (!item) continue;
      for (const k in lines) {
        if (item.fx[k]) {
          add(k, item.def.icon + ' ' + FB.itemName(state, ref, p.charId), item.fx[k]);
        }
      }
    }

    /* wages brought home by family members and profits from staffed enterprises */
    if (FB.livelihoodBreakdown) {
      for (const ln of FB.livelihoodBreakdown(state)) add('gold', ln.label, ln.amount);
      add('piety', FB.T('Household faith and learned service'), FB.livelihoodPiety(state));
    }
    if (FB.positionContributions) {
      for (const source of FB.positionContributions(state, 'gold')) {
        const local = source.kind === 'local-ordinance';
        const def = local ? FBDATA.localCouncilMotions[source.id] :
          FBDATA.positions[source.id];
        if (!def) continue;
        const holder = source.charId && state.chars[source.charId];
        const name = FB.dataText(state, p.charId,
          local ? 'localCouncilMotion' : 'position', source.id, def, 'name');
        add('gold', holder ? FB.T('{position} — {name}', {
          position:name, name:holder.name
        }) : name, source.amount);
      }
    }

    /* the daily focus trickle, as one expected season */
    const fg = FB.focusIncome(state);
    if (fg) {
      let flabel = null;
      for (const f of FB.focuses) {
        if (f.id === p.focus) { flabel = FB.focusLabel(state, f); break; }
      }
      for (const k in fg) { if (lines[k]) add(k, flabel, fg[k]); }
    }

    /* station, resident family, and recurring schooling are separate lines so
       a larger household never hides inside an unexplained flat charge */
    goldGroup = 'government';
    const government = publicCrown ? { administration:0, court:0 } : FB.playerGovernmentCosts(state);
    add('gold', FB.T('Government administration'), -government.administration);
    add('gold', FB.T('Official court expenses'), -government.court);
    if (FB.publicOfficeBudget && !preserved) add('gold', FB.T('Public office commitments'), -FB.publicOfficeBudget(state,'player'));
    goldGroup = 'household';
    const upkeep = FB.householdUpkeepParts(state);
    add('gold', FB.T('Household upkeep'), -upkeep.base);
    add('gold', FB.T('Family provisions and quarters'), -upkeep.family);
    if (FB.householdStandardsUpkeep) {
      add('gold', FB.T('Maintained household standards'),
        -FB.householdStandardsUpkeep(state));
    }
    if (FB.householdStandardEffect) {
      add('prestige', FB.T('Household luxuries'),
        FB.householdStandardEffect(state, 'prestige'));
    }
    if (FB.enterpriseUpgradeEffect) {
      add('prestige', FB.T('Expanded family enterprises'),
        FB.enterpriseUpgradeEffect(state, 'prestige'));
    }
    if (upkeep.marketAdjustment) {
      add('gold', FB.T('Local market prices for household necessities'),
        -upkeep.marketAdjustment);
    }
    if (state.player.marketHardship && state.player.marketHardship.active) {
      lines.gold.push({
        label:FB.T('Unfunded household necessities last season: {percent}%', {
          percent:Math.round(state.player.marketHardship.unpaidShare * 100)
        }),
        amount:0, group:'household'
      });
    }
    goldGroup = 'other';
    if (FB.modifierUpkeepEntries && !publicCrown) {
      for (const entry of FB.modifierUpkeepEntries(state, 'gold')) {
        const def = FBDATA.modifiers[entry.id];
        const province = FB.world.byId[entry.pid];
        if (!def) continue;
        add('gold', FB.T('{modifier} — {county}', {
          modifier:def.icon + ' ' +
            FB.dataText(state, p.charId, 'modifier', entry.id, def, 'name'),
          county:province ? province.name : entry.pid
        }), -entry.amount);
      }
    }
    goldGroup = 'army';
    if (FB.playerHostUpkeepParts && !publicCrown) {
      const hostUpkeep = FB.playerHostUpkeepParts(state);
      add('gold', FB.T('Raised-host base logistics'), -hostUpkeep.base);
      add('gold', FB.T('Levy equipment and transport'), -hostUpkeep.levy);
      add('gold', FB.T('Archer equipment and transport'), -hostUpkeep.archers);
      add('gold', FB.T('Cavalry equipment and transport'), -hostUpkeep.cavalry);
      add('gold', FB.T('Men-at-arms equipment and transport'), -hostUpkeep.retinue);
      if (FB.playerProvisionEstimate) add('gold', FB.T('Army provisions (estimated consumption)'), -FB.playerProvisionEstimate(state));
      /* unlocked classes (crossbows, pikes, cultural companies) bill per 100
         from the unit-class table */
      const billed = { levy:1, arch:1, cav:1, ret:1 };
      const byClass = hostUpkeep.byClass || {};
      for (const classId in byClass) {
        if (billed[classId] || !byClass[classId]) continue;
        const classDef = FBDATA.unitClasses && FBDATA.unitClasses[classId];
        add('gold', FB.T('{unitclass} upkeep', {
          unitclass:classDef
            ? FB.dataText(state, p.charId, 'unitClass', classId, classDef,
              'name', {})
            : classId
        }), -byClass[classId]);
      }
      add('gold', FB.T('Mercenary company contracts'), -hostUpkeep.mercenaries);
      if (hostUpkeep.reinforcement) {
        add('gold', FB.T('Replacement drilling for slain professionals'),
          -hostUpkeep.reinforcement);
      }
      if (hostUpkeep.campaignModifier) {
        add('gold', FB.T('Campaign supply modifiers'), -hostUpkeep.campaignModifier);
      }
    }
    if (publicCrown && !preserved && FB.playerProvisionEstimate)
      add('gold', FB.T('Army provisions (estimated consumption)'), -FB.playerProvisionEstimate(state));
    goldGroup = 'household';
    const service = [];
    if (FB.retainerRecords) {
      for (const record of FB.retainerRecords(state)) {
        const c = state.chars[record.charId];
        const def = FBDATA.positions[record.office];
        if (!c || !def) continue;
        service.push({ label:FB.T('{position} pay — {name}', {
          position:FB.dataText(state, p.charId, 'position', record.office, def, 'name'),
          name:c.name
        }), amount:-(record.pay || 0) });
      }
    }
    service.push({ label:FB.T('Food and lodging for your followers'), amount:-FB.riseFollowers.seasonCost(state) });
    for (const line of service) add('gold', line.label, line.amount);
    if (FB.enterpriseLaborRecords) {
      for (const record of FB.enterpriseLaborRecords(state)) {
        const c = state.chars[record.charId];
        if (!c) continue;
        add('gold', FB.T('Enterprise wage: {name}', { name:c.name }),
          -(record.pay || 0));
      }
    }
    if (FB.schoolingCostBreakdown) {
      for (const term of FB.schoolingCostBreakdown(state)) {
        const school = FBDATA.schooling[term.id];
        add('gold', FB.T('{school} — {name}', {
          school:FB.dataText(state, p.charId, 'schooling', term.id, school, 'name'),
          name:term.c.name
        }), -term.cost);
      }
    }
    goldGroup = 'other';
    if (FB.financeAssignedIncomeCost) {
      add('gold', FB.T('Revenue assigned to lenders'), -FB.financeAssignedIncomeCost(state));
    }
    if (FB.fiscalSettlementActive && FB.fiscalSettlementActive(state) && !preserved) {
      const surplus = lines.gold.reduce(function (sum, line) { return sum + (line.group === 'army' ? 0 : line.amount); }, 0);
      add('gold', FB.T('Financial settlement assignment'), -FB.fiscalAssignedIncome(state, surplus));
    }

    const out = {};
    for (const k in lines) {
      let total = 0;
      for (const ln of lines[k]) total += ln.amount;
      out[k] = { lines: lines[k], total: total };
    }
    /* Yearly rank payments stay separate from the seasonal estimate. */
    const rankPrestige = FB.rankPrestigeYearly(state);
    out.prestige.annualLines = [];
    for (const source of [
      { id:'ruling', label:FB.T('Ruling rank (yearly)') },
      { id:'guild', label:FB.T('Guild rank (yearly)') },
      { id:'religious', label:FB.T('Religious rank (yearly)') }
    ]) {
      if (rankPrestige[source.id]) out.prestige.annualLines.push({
        label:source.label, amount:rankPrestige[source.id]
      });
    }
    out.prestige.annualTotal = rankPrestige.total;
    /* Use the shared numeric gold total even if display lines are rounded.
       Annual coin revaluation is carried separately for the gold sheet. */
    out.gold.total = FB.reliableGoldIncome(state);
    out.gold.groups = [
      { id:'income', label:FB.T('Income subtotal') },
      { id:'government', label:FB.T('Government subtotal') },
      { id:'buildings', label:FB.T('Buildings and forts subtotal') },
      { id:'household', label:FB.T('Household subtotal') },
      { id:'army', label:FB.T('Army subtotal') },
      { id:'other', label:FB.T('Other costs subtotal') }
    ].map(function (group) {
      group.lines = out.gold.lines.filter(function (line) { return line.group === group.id; });
      group.total = group.lines.reduce(function (sum, line) { return sum + line.amount; }, 0);
      return group;
    }).filter(function (group) { return group.lines.length > 0; });
    if (FB.ensureEconomy) out.gold.coinAdjustment = FB.ensureEconomy(state).lastAdjustment;
    return out;
  };

  /* ================= plots (the intrigue game) ================= */
  FB.plotAvailable = function (state) {
    const out = [];
    if (state.player.plot) return out;
    for (const id in FBDATA.plots) {
      const def = FBDATA.plots[id];
      if (def.hidden) continue;
      if (def.trigger && !FB.checkTrigger(state, def.trigger)) continue;
      if (def.target && !FB.plotTargets(state, def).length) continue;
      out.push({ id: id, def: def });
    }
    return out;
  };

  function plotOption(context, label, desc, icon, extra) {
    const out = {
      context:context, label:label, desc:desc || '', icon:icon || '🕸'
    };
    extra = extra || {};
    for (const key in extra) {
      if (Object.prototype.hasOwnProperty.call(extra, key)) out[key] = extra[key];
    }
    return out;
  }

  function politicalRivalContext(state) {
    const rival = FB.getRole(state, 'rival', false);
    if (!rival || rival.dead) return null;
    const ctx = { characterId:rival.id };
    const rulingRealmId = FB.realmIdForRulerCharacter &&
      FB.realmIdForRulerCharacter(state, rival);
    const realmId = rulingRealmId ||
      (rival.royalLine && rival.royalLine.realmId) ||
      (rival.restorationRight && rival.restorationRight.realmId) || null;
    if (realmId && state.realms[realmId] && state.realms[realmId].alive) {
      ctx.realmId = realmId;
    }
    if (rival.restorationRight) {
      ctx.contractId = 'restoration_right:' +
        (rival.restorationRight.createdTurn || 0);
      return ctx;
    }
    const retainer = FB.retainerRecord && FB.retainerRecord(state, rival.id);
    if (retainer) {
      ctx.contractId = 'retainer:' + retainer.office + ':' +
        (retainer.startedTurn || 0);
      return ctx;
    }
    if (rulingRealmId && ctx.realmId && state.council &&
        state.council.seats) {
      for (const seatId in state.council.seats) {
        if (state.council.seats[seatId] === ctx.realmId) {
          ctx.institution = 'council';
          return ctx;
        }
      }
    }
    return ctx.realmId ? ctx : null;
  }

  FB.plotTargetOptions = function (state, def) {
    const out = [];
    if (!def || !def.target) return out;
    if (def.hostile && FB.intrigueTargetOptions) {
      return FB.intrigueTargetOptions(state, def);
    }
    if (def.target === 'border_county_without_dejure') {
      for (const pid of FB.claimCandidates(state)) {
        const pr = FB.world.byId[pid], realm = pr && state.realms[state.owner[pid]];
        out.push(plotOption(
          { pid:pid }, pr ? pr.name : pid,
          realm ? FB.T('Held by {realm}', { realm:realm.name }) :
            FB.T('Held by another realm'),
          '📜', { provinceId:pid, realmId:realm ? realm.id : null }
        ));
      }
    } else if (def.target === 'current_liege_obligation') {
      const liege = state.player.liege && state.realms[state.player.liege];
      if (liege && FB.parliamentActive && FB.parliamentActive(state) &&
          FB.parliamentAid(state) >
            (FBDATA.balance.parliamentAidMin || 0.10) + 0.001) {
        out.push(plotOption(
          { realmId:liege.id, institution:'estates', contractId:'obl' },
          FB.T('The obligations owed to {realm}', { realm:liege.name }),
          FB.T('Aid {aid}% · {scutage}', {
            aid:Math.round(FB.parliamentAid(state) * 100),
            scutage:FB.parliamentScutage(state)
              ? FB.T('scutage in force') : FB.T('personal service owed')
          }),
          '⚖', { realmId:liege.id }
        ));
      }
    } else if (def.target === 'active_guild_monopoly') {
      if (FB.guildMonopolyPlotTargets) {
        for (const target of FB.guildMonopolyPlotTargets(state)) {
          out.push(plotOption(
            { contractId:target.contractId }, target.label, target.desc,
            '📜', { contractId:target.contractId, realmId:target.realmId || null }
          ));
        }
      }
    } else if (def.target === 'council_schemer') {
      if (FB.councilSchemers) {
        for (const member of FB.councilSchemers(state)) {
          const traitDef = FBDATA.traits &&
            FBDATA.traits[member.realm.ruler.trait];
          out.push(plotOption(
            {
              realmId:member.rid,
              institution:'council',
              rulerGeneration:FB.realmRulerGeneration(state, member.rid)
            },
            FB.T('{ruler} of {realm}', {
              ruler:member.realm.ruler.name, realm:member.realm.name
            }),
            FB.T('{office} · {trait} · Standing {standing}', {
              office:FB.councilSeatName
                ? FB.councilSeatName(state, member.seat.id) : member.seat.id,
              trait:traitDef && FB.dataText
                ? FB.dataText(state, state.player.charId, 'trait',
                  member.realm.ruler.trait, traitDef, 'name', {})
                : member.realm.ruler.trait,
              standing:Math.round(FB.standingOf(state, {
                kind:'realm', id:member.rid
              }))
            }),
            '🗝', { realmId:member.rid }
          ));
        }
      }
    } else if (def.target === 'diplomatic_correspondence') {
      if (!FB.isPlayerSovereign(state)) return out;
      const seen = {};
      const ids = FB.foreignPolicyTargets(state).slice();
      for (const rid in (state.pacts || {})) {
        if (state.pacts[rid] > state.turn && ids.indexOf(rid) < 0) ids.push(rid);
      }
      const ally = FB.alliedRealm ? FB.alliedRealm(state, 'player') : null;
      if (ally && ids.indexOf(ally) < 0) ids.push(ally);
      ids.sort();
      for (const rid of ids) {
        const realm = state.realms[rid];
        if (!realm || !realm.alive || realm.liege || seen[rid]) continue;
        seen[rid] = 1;
        let relation = FB.T('neighboring sovereign');
        if (FB.areAllied(state, 'player', rid)) relation = FB.T('defensive ally');
        else if (state.pacts && state.pacts[rid] > state.turn) relation = FB.T('peace-pact partner');
        else if (FB.foreignPolicyStance(state, rid) > 0) relation = FB.T('Improve direction');
        else if (FB.foreignPolicyStance(state, rid) < 0) relation = FB.T('Provoke direction');
        out.push(plotOption(
          { realmId:rid }, FB.T('{ruler} of {realm}', {
            ruler:realm.ruler.name, realm:realm.name
          }),
          FB.T('{relation} · Standing {standing}', {
            relation:relation,
            standing:Math.round(FB.standingOf(state, FB.political.realmReference(rid)))
          }),
          '✉', { realmId:rid }
        ));
      }
    } else if (def.target === 'political_rival') {
      const context = politicalRivalContext(state);
      const rival = context && state.chars[context.characterId];
      if (rival) {
        let connection = FB.T('a political connection');
        if (context.institution === 'council') connection = FB.T('a seat on your Council');
        else if (context.contractId &&
            context.contractId.indexOf('restoration_right:') === 0) {
          connection = FB.T('a restoration claim');
        }
        else if (context.contractId &&
            context.contractId.indexOf('retainer:') === 0) {
          connection = FB.T('a household office');
        } else if (context.realmId) connection = FB.T('a royal or ruling house');
        out.push(plotOption(
          context, FB.fullName(rival),
          FB.T('Your rival · connected to {connection}', { connection:connection }),
          '🗡', { characterId:rival.id, realmId:context.realmId || null }
        ));
      }
    }
    return out;
  };

  function samePlotContext(expected, actual) {
    if (!expected || !actual) return false;
    for (const key in expected) {
      if (expected[key] !== actual[key]) return false;
    }
    return true;
  }

  FB.plotTargetValid = function (state, def, context) {
    if (!def || !def.target) return true;
    if (def.hostile && FB.intrigueTargetValid) {
      return FB.intrigueTargetValid(state, def, context);
    }
    for (const option of FB.plotTargetOptions(state, def)) {
      if (samePlotContext(option.context, context)) return true;
    }
    return false;
  };

  FB.plotTargetContext = function (state, def, context) {
    if (def && def.hostile && FB.intrigueTargetContext) {
      return FB.intrigueTargetContext(state, def, context);
    }
    for (const option of FB.plotTargetOptions(state, def)) {
      if (samePlotContext(option.context, context)) {
        const out = {};
        for (const key in option.context) out[key] = option.context[key];
        return out;
      }
    }
    return null;
  };

  FB.plotContextLabel = function (state, def, context) {
    for (const option of FB.plotTargetOptions(state, def)) {
      if (samePlotContext(option.context, context)) return option.label;
    }
    if (context && (context.provinceId || context.pid)) {
      const province = FB.world.byId[context.provinceId || context.pid];
      if (province) return province.name;
    }
    if (context && context.realmId && state.realms[context.realmId]) {
      return state.realms[context.realmId].name;
    }
    if (context && context.characterId && state.chars[context.characterId]) {
      return FB.fullName(state.chars[context.characterId]);
    }
    return '';
  };

  /* Legacy selector readers receive the primary stable id. New code uses
     plotTargetOptions so compound semantic contexts stay intact. */
  FB.plotTargets = function (state, def) {
    const out = [];
    for (const option of FB.plotTargetOptions(state, def)) {
      const ctx = option.context;
      out.push(ctx.provinceId || ctx.pid || ctx.realmId || ctx.characterId ||
        ctx.contractId);
    }
    return out;
  };

  FB.beginPlot = function (state, id, context) {
    const def = FBDATA.plots[id];
    if (!def || state.player.plot) return;
    if (def.hostile) return false;
    if (def.trigger && !FB.checkTrigger(state, def.trigger)) return;
    if (def.target) {
      context = FB.plotTargetContext(state, def, context);
      if (!context) return;
    }
    state.player.plot = { id: id, power: 0, context: context || {} };
    if (state.player.focus !== 'scheming') {
      state.player.focusBack = state.player.focus;
      state.player.focus = 'scheming';
    }
    FB.news(state, FB.msg('news.action.plot_begins',
      '🕸 A plot is set in motion: {plot}.', { plot: FB.dataParam('plot', id) }));
  };

  /* resolution events end their plot with the effect {custom:'plot_end'} */
  FB.fns.plot_end = function (state) {
    state.player.plot = null;
    FB.validateFocus(state);
  };

  FB.activePlotContext = function (state, id, ctx) {
    const plot = state.player.plot;
    const def = FBDATA.plots[id];
    if (!plot || plot.id !== id || !def) return false;
    if (!def.target) return true;
    if (ctx && !samePlotContext(plot.context, ctx)) return false;
    return FB.plotTargetValid(state, def, plot.context);
  };

  FB.fns.plot_event_context_valid = function (state, ctx) {
    const plot = state.player.plot;
    const id = ctx && ctx.plotId;
    const def = id && FBDATA.plots[id];
    if (!plot || plot.id !== id || !def) return false;
    if (!def.target) return true;
    return samePlotContext(plot.context, ctx) &&
      FB.plotTargetValid(state, def, plot.context);
  };

  /* ================= liege chain & vassalage ================= */

  /* One player-relative relationship score, backed by the legacy save
     fields. Typed targets keep callers from having to know whether a
     counterpart currently lives in character.opinion, player.liegeOp, or
     player.liegeOps. A materialized reigning ruler always resolves through
     the realm store, so the character and realm sheets cannot diverge. */
  FB.standingFaithBaseline = function (state, target) {
    if (!state || !state.player || !target || !FB.faithRelationBaseline) {
      return 0;
    }
    const playerCharacter = state.chars && state.chars[state.player.charId];
    if (!playerCharacter || !playerCharacter.religion) return 0;
    let observerReligion = null;
    if (target.kind === 'character') {
      const c = state.chars && state.chars[target.id];
      observerReligion = c && c.religion;
    } else if (target.kind === 'realm' && FB.realmReligionId) {
      observerReligion = FB.realmReligionId(state, target.id);
    }
    return observerReligion
      ? FB.faithRelationBaseline(
        state, observerReligion, playerCharacter.religion) : 0;
  };

  function standingFaithMarker(state, target) {
    if (target.kind === 'character') {
      const c = state.chars && state.chars[target.id];
      return c && isFinite(Number(c.faithStandingBase))
        ? Number(c.faithStandingBase) : 0;
    }
    const bases = state.player && state.player.realmStandingFaithBases;
    return bases && Object.prototype.hasOwnProperty.call(bases, target.id) &&
      isFinite(Number(bases[target.id])) ? Number(bases[target.id]) : 0;
  }

  function faithAdjustedStanding(state, target, stored) {
    const currentBase = FB.standingFaithBaseline(state, target);
    const storedBase = standingFaithMarker(state, target);
    return FB.clamp((Number(stored) || 0) - storedBase + currentBase,
      -100, 100);
  }

  FB.faithAdjustedRealmStanding = function (state, rid, stored) {
    return faithAdjustedStanding(state, FB.political.realmReference(rid), stored);
  };

  FB.markRealmStandingFaithBaseline = function (state, rid) {
    if (!state || !state.player || !rid || rid === 'player') return 0;
    const p = state.player;
    if (!p.realmStandingFaithBases ||
        typeof p.realmStandingFaithBases !== 'object' ||
        Array.isArray(p.realmStandingFaithBases)) {
      p.realmStandingFaithBases = {};
    }
    const baseline = FB.standingFaithBaseline(
      state, FB.political.realmReference(rid));
    p.realmStandingFaithBases[rid] = baseline;
    return baseline;
  };

  /* Version-3 saves written before faith baselines keep their earned totals.
     Add the current religious prior once, then remember it separately so a
     later schism changes only the prior rather than gifts or grievances. */
  FB.ensureFaithStandingBaselines = function (state) {
    if (!state || !state.player || Number(state.player.faithStandingMigration) >= 1) {
      return false;
    }
    const p = state.player;
    const playerCharacter = state.chars && state.chars[p.charId];
    if (!playerCharacter) return false;
    const chars = state.chars || {};
    for (const id in chars) {
      const c = chars[id];
      if (!c || c.dead || c.id === playerCharacter.id) continue;
      const target = { kind:'character', id:c.id };
      const currentBase = FB.standingFaithBaseline(state, target);
      const oldBase = isFinite(Number(c.faithStandingBase))
        ? Number(c.faithStandingBase) : 0;
      c.opinion = FB.clamp((Number(c.opinion) || 0) - oldBase + currentBase,
        -100, 100);
      c.faithStandingBase = currentBase;
    }
    const oldBases = p.realmStandingFaithBases &&
      typeof p.realmStandingFaithBases === 'object' &&
      !Array.isArray(p.realmStandingFaithBases)
      ? p.realmStandingFaithBases : {};
    const newBases = {};
    const realms = state.realms || {};
    for (const rid in realms) {
      if (rid === 'player' || !realms[rid] || !realms[rid].alive) continue;
      const currentBase = FB.standingFaithBaseline(
        state, FB.political.realmReference(rid));
      const oldBase = Object.prototype.hasOwnProperty.call(oldBases, rid) &&
        isFinite(Number(oldBases[rid])) ? Number(oldBases[rid]) : 0;
      const stored = rid === p.liege ? p.liegeOp :
        (p.liegeOps && p.liegeOps[rid]);
      const value = FB.clamp((Number(stored) || 0) - oldBase + currentBase,
        -100, 100);
      if (rid === p.liege) p.liegeOp = value;
      else {
        p.liegeOps = p.liegeOps || {};
        p.liegeOps[rid] = value;
      }
      const ruler = FB.realmRulerCharacterSnapshot &&
        FB.realmRulerCharacterSnapshot(state, rid);
      if (ruler) {
        ruler.opinion = value;
        ruler.realmStanding = value;
      }
      newBases[rid] = currentBase;
    }
    p.realmStandingFaithBases = newBases;
    p.faithStandingMigration = 1;
    if (FB.invalidatePoliticsState) FB.invalidatePoliticsState();
    return true;
  };

  FB.standingOf = function (state, target) {
    if (!state || !state.player || !target || !target.kind || !target.id) {
      return 0;
    }
    if (target.kind === 'character') {
      const c = state.chars && state.chars[target.id];
      if (!c || c.dead || c.id === state.player.charId) return 0;
      const rid = FB.realmIdForRulerCharacter &&
        FB.realmIdForRulerCharacter(state, c);
      if (rid) return FB.standingOf(state, FB.political.realmReference(rid));
      return faithAdjustedStanding(state, target, c.opinion);
    }
    if (target.kind === 'realm') {
      if (target.id === 'player') return 0;
      if (FB.realmRulerStandingSnapshot) {
        return FB.realmRulerStandingSnapshot(state, target.id) +
          (FB.fiscalStanding ? FB.fiscalStanding(state, target.id) : 0);
      }
      const p = state.player;
      const stored = target.id === p.liege ? p.liegeOp :
        (p.liegeOps && p.liegeOps[target.id]);
      return faithAdjustedStanding(state, target, stored) +
        (FB.fiscalStanding ? FB.fiscalStanding(state, target.id) : 0);
    }
    return 0;
  };

  FB.adjustStanding = function (state, target, amount, source) {
    if (!state || !state.player || !target || !target.kind || !target.id) {
      return 0;
    }
    amount = Number(amount) || 0;
    /* `source` deliberately remains transient metadata for now. It must not
       put rendered prose or an itemized explanation into saved state. */
    void source;
    if (target.kind === 'character') {
      const c = state.chars && state.chars[target.id];
      if (!c || c.dead || c.id === state.player.charId) return 0;
      const rid = FB.realmIdForRulerCharacter &&
        FB.realmIdForRulerCharacter(state, c);
      if (rid) {
        return FB.adjustStanding(state, FB.political.realmReference(rid), amount,
          source);
      }
      c.opinion = FB.clamp(FB.standingOf(state, target) + amount, -100, 100);
      c.faithStandingBase = FB.standingFaithBaseline(state, target);
      return c.opinion;
    }
    if (target.kind === 'realm') {
      if (target.id === 'player') return 0;
      const value = FB.clamp(FB.standingOf(state, target) -
        (FB.fiscalStanding ? FB.fiscalStanding(state, target.id) : 0) + amount,
        -100, 100);
      if (FB.setRealmRulerStanding) {
        return FB.setRealmRulerStanding(state, target.id, value);
      }
      const p = state.player;
      FB.markRealmStandingFaithBaseline(state, target.id);
      if (target.id === p.liege) p.liegeOp = value;
      else {
        p.liegeOps = p.liegeOps || {};
        p.liegeOps[target.id] = value;
      }
      return value;
    }
    return 0;
  };

  /* The direct liege uses a dedicated legacy field, so changing that pointer
     must move scores by realm identity before any later adjustment. */
  FB.changePlayerLiege = function (state, rid, source) {
    if (!state || !state.player) return null;
    const p = state.player;
    rid = rid || null;
    if (rid === 'player') rid = null;
    const oldRid = p.liege || null;
    if (oldRid === rid) {
      if (state.realms && state.realms.player &&
          state.realms.player.alive) {
        state.realms.player.liege = rid;
        if (FB.invalidateRealmCache) FB.invalidateRealmCache();
      }
      return rid;
    }
    const oldStanding = oldRid && oldRid !== 'player'
      ? FB.standingOf(state, FB.political.realmReference(oldRid)) : 0;
    const nextStanding = rid
      ? FB.standingOf(state, FB.political.realmReference(rid)) : 0;
    void source;
    p.liege = rid;
    p.liegeOp = 0;
    p.liegeOps = p.liegeOps || {};
    if (oldRid && oldRid !== 'player') {
      FB.setRealmRulerStanding(state, oldRid, oldStanding);
    }
    if (rid) {
      FB.setRealmRulerStanding(state, rid, nextStanding);
      delete p.liegeOps[rid];
    }
    if (state.realms && state.realms.player &&
        state.realms.player.alive) {
      state.realms.player.liege = rid;
    }
    if (FB.invalidateRealmCache) FB.invalidateRealmCache();
    if (FB.repairPolitics) FB.repairPolitics(state);
    return rid;
  };

  /* The current save shape records only counterpart-to-current-protagonist
     scores, not pairwise relationships. On succession every personal and
     political score therefore returns to its current faith baseline; copying
     a predecessor's earned score would invent a relationship the game never
     tracked. */
  FB.resetStandingsForSuccession = function (state) {
    if (!state || !state.player) return;
    const chars = state.chars || {};
    for (const id in chars) {
      const c = chars[id];
      if (!c) continue;
      if (c.id === state.player.charId) {
        c.opinion = 0;
        c.faithStandingBase = 0;
        continue;
      }
      const baseline = FB.standingFaithBaseline(state, {
        kind:'character', id:c.id
      });
      c.opinion = baseline;
      c.faithStandingBase = baseline;
      if (c.realmStanding !== undefined) c.realmStanding = 0;
    }
    state.player.liegeOp = 0;
    state.player.liegeOps = {};
    state.player.realmStandingFaithBases = {};
    const realms = state.realms || {};
    for (const rid in realms) {
      if (rid === 'player' || !realms[rid] || !realms[rid].alive) continue;
      const baseline = FB.standingFaithBaseline(state, {
        kind:'realm', id:rid
      });
      if (rid === state.player.liege) state.player.liegeOp = baseline;
      else state.player.liegeOps[rid] = baseline;
      state.player.realmStandingFaithBases[rid] = baseline;
      const ruler = FB.realmRulerCharacterSnapshot &&
        FB.realmRulerCharacterSnapshot(state, rid);
      if (ruler) {
        ruler.opinion = baseline;
        ruler.realmStanding = baseline;
      }
    }
  };

  /* Historical names remain compatibility adapters for saves, events, and
     mods. New code should use the typed Standing interface above. */
  FB.liegeOpOf = function (state, rid) {
    return FB.standingOf(state, FB.political.realmReference(rid));
  };
  FB.adjustLiegeOp = function (state, rid, amt) {
    return FB.adjustStanding(state, FB.political.realmReference(rid), amt,
      'legacy:adjustLiegeOp');
  };
  FB.realmOpinionOf = function (state, rid) {
    return FB.standingOf(state, FB.political.realmReference(rid));
  };
  FB.adjustRealmOpinion = function (state, rid, amt) {
    return FB.adjustStanding(state, FB.political.realmReference(rid), amt,
      'legacy:adjustRealmOpinion');
  };

  /* Retained for older UI mods and historical durable gift-message keys.
     Standing no longer changes its player-facing name by feudal context. */
  FB.rulerGiftUsesFavor = function (state, rid) {
    if (!rid || rid === 'player') return false;
    const p = state.player;
    const upward = p.liege ? FB.liegeChain(state, p.liege) : [];
    if (upward.indexOf(rid) >= 0) return true;
    let cur = state.realms[rid];
    const seen = {};
    while (cur && cur.liege && !seen[cur.id]) {
      seen[cur.id] = 1;
      if (cur.liege === 'player') return true;
      cur = state.realms[cur.liege];
    }
    return false;
  };

  FB.rulerCashGiftCost = function (state, rid) {
    const fallback = [0, 10, 15, 25, 40];
    const costs = FBDATA.balance.rulerCashGiftCostByRank || fallback;
    const r = state.realms && state.realms[rid];
    const rank = FB.clamp(r && r.rank || 1, 1, 4);
    const value = costs[rank] === undefined ? fallback[rank] : costs[rank];
    return Math.max(0, Number(value) || 0);
  };

  FB.rulerCashGiftOpinion = function () {
    const value = FBDATA.balance.rulerCashGiftOpinion;
    return value === undefined ? 15 : value;
  };

  FB.rulerGiftStatus = function (state, rid) {
    const realm = state.realms && state.realms[rid];
    const access = FB.rankAccessStatus(state, FB.political.realmReference(rid));
    const baseCost = realm ? FB.rulerCashGiftCost(state, rid) : 0;
    const cost = FB.rankAccessCashCost(state,
      FB.political.realmReference(rid), baseCost);
    const standing = FB.rankAccessStandingEffect(state,
      FB.political.realmReference(rid), FB.rulerCashGiftOpinion());
    const days = realm && FB.rulerGiftDaysRemainingSnapshot
      ? FB.rulerGiftDaysRemainingSnapshot(state, rid) : 0;
    const delivery = realm && FB.giftDeliveryPreview
      ? FB.giftDeliveryPreview(state, 'ruler', rid, {
        readOnly:true
      }) : null;
    const status = {
      ready:false,
      realmId:rid,
      cost:cost,
      baseCost:baseCost,
      standing:standing,
      cooldownDays:FB.socialGiftCooldownDays
        ? FB.socialGiftCooldownDays() : 90,
      daysRemaining:days,
      delivery:delivery,
      access:access,
      reason:''
    };
    if (!realm || !realm.alive || !realm.ruler || rid === 'player') {
      status.reason = FB.T('That ruler cannot receive a gift.');
    } else if (!access.ready) {
      status.reason = access.reason;
    } else if (delivery && delivery.pending) {
      status.reason = FB.T(
        'A gift courier is already traveling for this ruler.');
    } else if (days) {
      status.reason = FB.T('Ready in {days} days.', { days:days });
    } else if (delivery && delivery.foreign && !delivery.eligible) {
      status.reason = delivery.reason;
    } else if (state.player.gold < cost) {
      status.reason = FB.T(
        'Rank price: {money:cost}; you have {money:current}.', {
          cost:cost,
          current:Math.floor(state.player.gold)
        });
    } else {
      status.ready = true;
    }
    return status;
  };

  FB.giveRulerCashGift = function (state, rid) {
    const p = state.player;
    const r = rid && state.realms[rid];
    const status = FB.rulerGiftStatus(state, rid);
    const cost = status.cost;
    if (!r || !status.ready) return false;
    const boost = status.standing;
    const delivery = FB.giftDeliveryPreview &&
      FB.giftDeliveryPreview(state, 'ruler', rid);
    if (delivery && delivery.foreign) {
      return FB.dispatchGiftDelivery(state, {
        recipientKind:'ruler',
        recipientId:rid,
        giftKind:'cash',
        amount:cost,
        effect:boost
      });
    }
    if (!FB.treasuryTransferPersonal(state, 'player', FB.treasuryCounterparty(state, rid), cost)) return false;
    const standing = FB.adjustStanding(state, FB.political.realmReference(rid),
      boost, 'gift:cash');
    if (FB.noteRulerGift) FB.noteRulerGift(state, rid);
    if (FB.rulerGiftUsesFavor(state, rid)) {
      FB.news(state, FB.msg('news.realm.cash_gift_favor',
        '🎁 You offer {money:gold} to {ruler} of {realm}. (Standing {favor})', {
          gold:cost,
          ruler:r.ruler.name,
          realm:FB.realmNameParam(state, r),
          favor:Math.round(standing)
        }));
    } else {
      FB.news(state, FB.msg('news.realm.cash_gift_opinion',
        '🎁 You offer {money:gold} to {ruler} of {realm}. (Standing {opinion})', {
          gold:cost,
          ruler:r.ruler.name,
          realm:FB.realmNameParam(state, r),
          opinion:Math.round(standing)
        }));
    }
    return true;
  };

  FB.payHomage = function (state, rid) {
    const p = state.player;
    const r = state.realms[rid];
    if (!r || !r.alive) return;
    const m = state.chars[p.charId];
    FB.adjustStanding(state, FB.political.realmReference(rid),
      FBDATA.balance.homageOpinion + Math.floor(FB.skillOf(m, 'dip') / 2),
      'deed:homage');
    p.prestige += 2;
    FB.news(state, FB.msg('news.action.homage',
      '🙇 You bend the knee at the court of {realm}.', { realm: FB.realmNameParam(state, r) }));
  };

  /* higher-ranked sovereign realms bordering the player's lands, those at war included */
  function higherNeighbors(state) {
    const p = state.player;
    const cur = FB.playerRealmId(state);
    const playerRank = Math.max(1, FB.station.realmRank(p, state));
    const out = [];
    for (const pid of (p.provs || [])) {
      for (const nb in (FB.world.adj[pid] || {})) {
        const own = state.owner[nb];
        if (!own || own === cur || own === 'player' || out.indexOf(own) >= 0) continue;
        const realm = state.realms[own];
        if (realm && realm.alive && !realm.liege &&
            (realm.rank || 1) > playerRank) out.push(own);
      }
    }
    return out;
  }
  function ownRealmAtWar(state) {
    const cur = FB.playerRealmId(state);
    return !!cur && FB.isRealmAtWar(state, cur);
  }

  /* the ones at peace, which can take the player's oath now */
  FB.fealtyTargets = function (state) {
    return ownRealmAtWar(state) ? [] : higherNeighbors(state).filter(function (rid) {
      return !FB.isRealmAtWar(state, rid);
    });
  };

  /* Why nobody can take the player's oath now, or ''. */
  FB.fealtyBar = function (state) {
    const neighbors = higherNeighbors(state);
    if (!neighbors.length) return FB.T('No neighboring sovereign ranks above you.');
    if (ownRealmAtWar(state)) return FB.T('Your realm is at war. Swear fealty once there is peace.');
    return neighbors.every(function (rid) { return FB.isRealmAtWar(state, rid); })
      ? FB.T('Every neighboring sovereign who ranks above you is at war.') : '';
  };

  /* offer the player's lands to a higher-ranked neighboring sovereign. An
     independent player's realm dissolves; a vassal's old sovereign may call
     it treason. */
  FB.swearFealty = function (state, rid) {
    const p = state.player;
    const r = state.realms[rid];
    if (!r || !r.alive || p.war || FB.fealtyTargets(state).indexOf(rid) < 0) {
      return false;
    }
    const oldTop = p.liege ? FB.topRealm(state, p.liege) : null;
    const newTop = FB.topRealm(state, rid);
    if ((oldTop && FB.isRealmAtWar(state, oldTop)) || FB.isRealmAtWar(state, newTop)) {
      return false;
    }
    for (const pid of (p.provs || [])) {
      state.owner[pid] = newTop;
      state.holder[pid] = 'player';
    }
    FB.changePlayerLiege(state, rid, 'deed:swear_fealty');
    if (!state.realms.player || !state.realms.player.alive) FB.foundPlayerRealm(state);
    state.realms.player.liege = rid;
    state.realms.player.war = null;
    FB.invalidateRealmCache();
    for (const pid of FB.realmTerritory(state, 'player')) state.owner[pid] = newTop;
    FB.adjustStanding(state, FB.political.realmReference(rid), 20,
      'deed:swear_fealty');
    FB.invalidateRealmCache();
    FB.news(state, FB.msg('news.action.fealty',
      '🤝 You swear fealty to {liege}. Your banners now fly under {realm}.',
      { liege: FB.realmNameParam(state, r), realm: FB.realmNameParam(state, state.realms[newTop]) }));
    if (oldTop && oldTop !== newTop && state.realms[oldTop] && state.realms[oldTop].alive && FB.chance(0.5)) {
      p.war = { enemy: oldTop, target: null, wins: 0, losses: 0, seasons: 0,
        defending: true, casus: { type: 'defection' } };
      FB.warFooting(state);
      FB.news(state, FB.msg('news.action.fealty_war',
        '🔥 {realm} names you traitor — war for your defection!',
        { realm: FB.realmNameParam(state, state.realms[oldTop]) }));
    }
    if (FB.invalidateGuildMonopolies) FB.invalidateGuildMonopolies(state);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return true;
  };

  /* realms sworn directly to the player */
  FB.playerVassals = function (state) {
    if (FB.realmDirectVassals) {
      return FB.realmDirectVassals(state, 'player').slice();
    }
    const out = [];
    for (const id in state.realms) {
      const r = state.realms[id];
      if (r.alive && r.liege === 'player') out.push(id);
    }
    return out;
  };

  FB.vassalLevyFavor = function (state, rid) {
    const p = state.player;
    const favors = p.vassalLevyFavors;
    if (!favors || typeof favors !== 'object' ||
        Array.isArray(favors)) return null;
    const until = favors[rid];
    const r = state.realms[rid];
    if (!until || until <= state.turn || !r || !r.alive || r.liege !== 'player') {
      return null;
    }
    return { rid:rid, until:until };
  };

  FB.vassalLevyRate = function (state, rid) {
    const contract = FB.feudalContractOf(state, rid);
    const charter = FB.feudalCharterDef(contract.charterId);
    return (Number(charter.levyShare) || 0) +
      (FB.vassalLevyFavor(state, rid) ? (FBDATA.balance.vassalLevyFavorRate || 0.05) : 0);
  };

  /* One named vassal's exact contribution to the authoritative host ledger.
     playerCompositionBreakdown and Governance both consume this adapter. */
  FB.vassalLevyContribution = function (state, rid, recruitmentRealm) {
    const realm = state.realms[rid];
    if (!realm || !realm.alive || realm.liege !== 'player') return 0;
    const B = FBDATA.balance;
    const rate = FB.vassalLevyRate(state, rid);
    const government = FB.governments.forRealm(state, rid);
    let amount = 0;
    const context = { capacities:{} };
    for (const site of FB.directSettlements(state, rid)) {
      if (recruitmentRealm && FB.recruitmentCountyBlocked(state, recruitmentRealm, site.provinceId)) continue;
      const a = FB.settlementFiscalProjection(state, site.provinceId, site.settlement, context).amounts;
      amount += FB.governments.call(state, rid, 'levy', 'service', { amount:a.availableLevy + a.specialists - a.specialistDues, share:rate }, government);
    }
    return amount;
  };

  FB.vassalLevyFavorStatus = function (state, rid) {
    const realm = state.realms[rid];
    if (!realm || !realm.alive || realm.liege !== 'player') {
      return {
        ready:false,
        reason:FB.T('This ruler is not your direct {term:vassal}.')
      };
    }
    const active = FB.vassalLevyFavor(state, rid);
    if (active) {
      return {
        ready:false,
        reason:FB.T('The exceptional levy is already promised.'),
        until:active.until
      };
    }
    const value = FB.standingOf(state, FB.political.realmReference(rid));
    if (value < 40) {
      return {
        ready:false,
        reason:FB.T('Requires 40 Standing; currently {standing}.', {
          standing:Math.round(value)
        })
      };
    }
    return { ready:true, reason:'', until:null };
  };

  FB.canCallVassalLevyFavor = function (state, rid) {
    return FB.vassalLevyFavorStatus(state, rid).ready;
  };

  FB.callVassalLevyFavor = function (state, rid) {
    if (!FB.canCallVassalLevyFavor(state, rid)) return false;
    const r = state.realms[rid];
    const days = FBDATA.balance.vassalLevyFavorDays || 360;
    if (!state.player.vassalLevyFavors ||
        typeof state.player.vassalLevyFavors !== 'object' ||
        Array.isArray(state.player.vassalLevyFavors)) {
      state.player.vassalLevyFavors = {};
    }
    state.player.vassalLevyFavors[rid] = state.turn + days;
    FB.adjustStanding(state, FB.political.realmReference(rid), -15,
      'deed:exceptional_levy');
    FB.news(state, FB.msg('news.realm.vassal_levy_favor',
      '🛡 {realm} promises an exceptional levy for one year; Standing falls by 15.',
      { realm:FB.realmNameParam(state, r) }));
    return true;
  };

  /* A grant may found a new branch of the player's family, but it cannot be
     used to stack land on an existing ruling household or realm. Social
     station and an unexercised royal-line claim are not landholdings. This
     projection is deliberately read-only: callers may safely use it for lists
     and stale confirmation checks without consuming RNG or normalizing save state. */
  FB.landGrantRecipientStatus = function (state, charId) {
    const c = state && state.chars && state.chars[charId];
    const me = state && state.player && state.chars &&
      state.chars[state.player.charId];
    if (!state || !state.player || !c || !me) {
      return { ready:false, code:'missing', charId:charId || null,
        relation:null };
    }
    const kin = FB.kinOf(state);
    const relation = kin.byId[c.id] || null;
    if (!relation) {
      return { ready:false, code:'not_kin', charId:c.id, relation:null };
    }
    if (c.dead) {
      return { ready:false, code:'dead', charId:c.id, relation:relation };
    }
    if (c.id === me.spouseId || c.spouseId === me.id) {
      return { ready:false, code:'spouse', charId:c.id, relation:relation };
    }
    if (FB.ageOf(c, state.date.year) < 16) {
      return { ready:false, code:'minor', charId:c.id, relation:relation };
    }
    if (FB.isReigningRealmRuler && FB.isReigningRealmRuler(state, c)) {
      return { ready:false, code:'reigning', charId:c.id, relation:relation };
    }
    const externalAuthority = FB.isExternalHouseholdAuthority
      ? FB.isExternalHouseholdAuthority(state, c)
      : c.role === 'lord' || (state.roles && state.roles.lord === c.id);
    if (externalAuthority) {
      return { ready:false, code:'landed', charId:c.id, relation:relation };
    }
    return { ready:true, code:'eligible', charId:c.id, relation:relation };
  };

  FB.landGrantRecipients = function (state) {
    const out = [];
    if (!state || !state.chars || !state.player) return out;
    const kin = FB.kinOf(state);
    for (const charId in kin.byId) {
      const status = FB.landGrantRecipientStatus(state, charId);
      if (!status.ready) continue;
      const c = state.chars[charId];
      out.push({
        id:c.id,
        c:c,
        rel:status.relation,
        age:FB.ageOf(c, state.date.year)
      });
    }
    out.sort(function (a, b) {
      return a.c.born - b.c.born ||
        (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0);
    });
    return out;
  };

  /* Existing rulers receive land through their existing realm rather than
     through the new-house recipient path above. Only a living direct vassal
     is relevant: granting to a foreign ruler or an indirect vassal would
     silently rewrite sovereignty or the liege hierarchy. The projection is
     read-only and groups counties by a duchy only when that vassal already
     rules at least one de jure county there. */
  FB.vassalLandGrantOptions = function (state, rid) {
    const p = state && state.player;
    const realm = state && state.realms && state.realms[rid];
    const relevant = !!(p && realm && realm.alive && realm.liege === 'player');
    const configuredStanding = Number(
      FBDATA.balance.vassalLandGrantStanding);
    const out = {
      realmId:rid || null,
      relevant:relevant,
      ready:false,
      reason:null,
      standingGain:isFinite(configuredStanding)
        ? Math.max(0, configuredStanding) : 10,
      counties:[],
      duchies:[]
    };
    if (!relevant) {
      out.reason = FB.T('Land can be added only to one of your living direct {term:vassal.other}.');
      return out;
    }
    const held = (p.provs || []).slice();
    for (const pid of held) {
      const pr = FB.world.byId[pid];
      if (!pr || pr.wasteland) continue;
      out.counties.push({
        pid:pid,
        name:pr.name,
        duchy:pr.duchy || null,
        reserved:FB.isProtected(state, 'grantCounty', pid)
      });
    }
    out.counties.sort(function (a, b) {
      return a.name < b.name ? -1 : a.name > b.name ? 1 :
        (a.pid < b.pid ? -1 : 1);
    });
    const recipientDuchies = {};
    const territory = FB.realmTerritory ? FB.realmTerritory(state, rid) : [];
    const recipientTerritory = {};
    for (const pid of territory) {
      recipientTerritory[pid] = 1;
      const did = (FB.world.byId[pid] || {}).duchy;
      if (did) recipientDuchies[did] = (recipientDuchies[did] || 0) + 1;
    }
    for (const did in recipientDuchies) {
      const countyIds = [], reservedIds = [];
      for (const row of out.counties) {
        if (row.duchy !== did) continue;
        countyIds.push(row.pid);
        if (row.reserved) reservedIds.push(row.pid);
      }
      if (!countyIds.length) continue;
      const def = FBDATA.duchies[did] || {};
      const deJureIds = FB.duchyCounties(did);
      const completesDuchy = deJureIds.length >= 2 &&
        deJureIds.every(function (pid) {
          return !!recipientTerritory[pid] || countyIds.indexOf(pid) >= 0;
        });
      out.duchies.push({
        did:did,
        name:def.name || did,
        countyIds:countyIds,
        reservedIds:reservedIds,
        recipientCount:recipientDuchies[did],
        completesDuchy:completesDuchy,
        promotesDuchy:completesDuchy &&
          (!FB.realmMayAssumeDuchy || FB.realmMayAssumeDuchy(state, rid)),
        ready:!reservedIds.length && held.length - countyIds.length >= 1
      });
    }
    out.duchies.sort(function (a, b) {
      return a.name < b.name ? -1 : a.name > b.name ? 1 :
        (a.did < b.did ? -1 : 1);
    });
    if (held.length < 2) {
      out.reason = FB.T('You must keep at least one county in your own hand.');
      return out;
    }
    out.ready = out.counties.some(function (row) { return !row.reserved; });
    if (!out.ready) {
      out.reason = FB.T('Every county available to grant is reserved.');
    }
    return out;
  };

  /* Add demesne counties to one existing direct vassal. Their realm record,
     ruler, capital, service charter, and tenure remain untouched. The grouped
     duchy wrapper below may then raise a count whose de jure duchy is full. */
  FB.grantCountiesToVassal = function (state, rid, countyIds, options) {
    const projection = FB.vassalLandGrantOptions(state, rid);
    if (!projection.relevant || !Array.isArray(countyIds) ||
        !countyIds.length) return false;
    const p = state.player;
    const unique = [], seen = {};
    for (const pid of countyIds) {
      if (!pid || seen[pid] || p.provs.indexOf(pid) < 0 ||
          FB.isProtected(state, 'grantCounty', pid)) return false;
      const pr = FB.world.byId[pid];
      if (!pr || pr.wasteland) return false;
      seen[pid] = 1;
      unique.push(pid);
    }
    if (p.provs.length - unique.length < 1) return false;
    const realm = state.realms[rid];
    const owner = FB.playerRealmId(state) || 'player';
    for (const pid of unique) {
      p.provs.splice(p.provs.indexOf(pid), 1);
      state.holder[pid] = rid;
      state.owner[pid] = owner;
    }
    const standing = projection.standingGain;
    FB.adjustStanding(state, FB.political.realmReference(rid), standing,
      'deed:grant_existing_vassal');
    FB.invalidateRealmCache();
    options = options || {};
    if (options.duchyId) {
      const duchy = FBDATA.duchies[options.duchyId] || {};
      FB.news(state, FB.msg('news.realm.vassal_duchy_land_granted', {
        forms:{
          select:'plural', param:'count', cases:{
            one:'🎁 The remaining county you hold in {duchy} is granted to {ruler} of {realm}; Standing rises by {standing}.',
            other:'🎁 The {count} remaining counties you hold in {duchy} are granted to {ruler} of {realm}; Standing rises by {standing}.'
          }
        }
      }, {
        count:unique.length,
        duchy:duchy.name || options.duchyId,
        ruler:realm.ruler.name,
        realm:FB.realmNameParam(state, realm),
        standing:standing
      }));
    } else {
      const province = FB.world.byId[unique[0]];
      FB.news(state, FB.msg('news.realm.vassal_county_granted',
        '🎁 {province} is granted to {ruler} of {realm}; Standing rises by {standing}.', {
          province:province.name,
          ruler:realm.ruler.name,
          realm:FB.realmNameParam(state, realm),
          standing:standing
        }));
    }
    return true;
  };

  FB.grantRemainingDuchyCountiesToVassal = function (state, rid, did) {
    const options = FB.vassalLandGrantOptions(state, rid);
    let choice = null;
    for (const duchy of options.duchies) {
      if (duchy.did === did) { choice = duchy; break; }
    }
    if (!choice || !choice.ready) return false;
    if (!FB.grantCountiesToVassal(state, rid, choice.countyIds, {
      duchyId:did
    })) return false;
    if (FB.recognizeCompleteDuchy) {
      FB.recognizeCompleteDuchy(state, rid, { duchyId:did });
    }
    return true;
  };

  function namedGrantRecipient(state, recipientId, realmId) {
    if (recipientId === undefined || recipientId === null) return null;
    const status = FB.landGrantRecipientStatus(state, recipientId);
    const existing = state.realms[realmId];
    if (!status.ready || (existing && !existing.generated)) return false;
    return state.chars[recipientId];
  }

  /* Keep both established call shapes valid: family grants pass a recipient
     id, while the local-government API passes charter and tenure. New callers
     can use one explicit options object to combine all three choices. */
  function feudalGrantOptions(recipientOrOptions, charterOrTenure, tenure) {
    let recipientId = null;
    let charterId = 'customary_service';
    if (recipientOrOptions && typeof recipientOrOptions === 'object') {
      recipientId = recipientOrOptions.recipientId || null;
      charterId = recipientOrOptions.charterId;
      tenure = recipientOrOptions.tenure;
    } else if (FBDATA.feudalServiceCharters[recipientOrOptions]) {
      charterId = recipientOrOptions;
      tenure = charterOrTenure;
    } else {
      recipientId = recipientOrOptions || null;
      charterId = charterOrTenure;
    }
    if (!FBDATA.feudalServiceCharters[charterId]) {
      charterId = 'customary_service';
    }
    return {
      recipientId:recipientId,
      charterId:charterId,
      tenure:feudalTenure(tenure)
    };
  }

  /* Hand a demesne county to a new loyal vassal or eligible adult relative.
     Null/omitted recipients retain the legacy generated-house behavior used
     by Domain Cleanup and old callers. */
  FB.grantCounty = function (state, pid, recipientOrOptions,
      charterOrTenure, tenure) {
    const options = feudalGrantOptions(
      recipientOrOptions, charterOrTenure, tenure);
    if (FB.systemEnabled(state, 'feudal_service')) {
      if (!FB.feudalCharterStatus(state, options.charterId).ready) return false;
    } else {
      if (options.charterId !== 'customary_service' || options.tenure !== 'hereditary') return false;
    }
    const p = state.player;
    const pr = FB.world.byId[pid];
    if (!pr || !p.provs || p.provs.indexOf(pid) < 0 || p.provs.length < 2) {
      return false;
    }
    const vid = 'pv_' + pid;
    const recipient = namedGrantRecipient(state, options.recipientId, vid);
    if (recipient === false) return false;
    const preview = FB.feudalGrantPreview(state, 'county', pid,
      options.charterId, options.tenure);
    p.provs.splice(p.provs.indexOf(pid), 1);
    let revivedCourt = false;
    if (state.realms[vid]) {
      state.realms[vid].alive = true;
      state.realms[vid].liege = 'player';
      revivedCourt = true;
    } else {
      const identity = FB.countyDominantCommunity
        ? FB.countyDominantCommunity(state, pid) : null;
      FB.makeVassalRealm(state, {
        id:vid, titleKind:'county', titleId:pid, titlePlace:pr.name, capital:pid, rank:1,
        liege:'player',
        culture:identity && identity.culture || pr.culture,
        religion:identity && identity.religion || pr.religion
      });
    }
    state.holder[pid] = vid;
    state.owner[pid] = FB.playerRealmId(state) || 'player';
    if (recipient) {
      FB.assignRealmRulerCharacter(state, vid, recipient.id);
    } else {
      /* Repair after the county is attached, so an heir who is the protagonist
         can absorb the revived demesne through ordinary succession. */
      if (revivedCourt && FB.ensureRealmCourt) FB.ensureRealmCourt(state, vid);
      else if (revivedCourt && FB.rebuildRulerIndex) FB.rebuildRulerIndex(state);
    }
    installFeudalContract(state, vid, options.charterId, options.tenure);
    FB.adjustStanding(state, FB.political.realmReference(vid), preview.initialStanding,
      'deed:grant_county');
    FB.invalidateRealmCache();
    if (recipient) {
      FB.news(state, FB.msg('news.action.family_county_granted',
        '🎁 {name}, a member of your family, receives {province} and holds it in your name.',
        { province:pr.name, name:FB.fullName(recipient) }));
    } else {
      FB.news(state, FB.msg('news.action.county_granted',
        '🎁 {province} is granted to a loyal man — {name} holds it in your name.',
        { province: pr.name, name: state.realms[vid].ruler.name }));
    }
    return true;
  };

  /* every de jure duchy the player holds IN FULL (every de jure county in his
     own hand) — the raw material for granting a whole duchy to a duke at once */
  FB.grantableDuchies = function (state) {
    const p = state.player, by = {}, out = [];
    if (!p.provs) return out;
    for (const pid of p.provs) {
      const did = (FB.world.byId[pid] || {}).duchy;
      if (did) (by[did] = by[did] || []).push(pid);
    }
    for (const did in by) {
      const total = FB.duchyCounties(did).length; // every de jure county of the duchy
      // only grantable whole: hold the entire duchy in hand, and keep a seat of your own
      if (total >= 2 && by[did].length === total && p.provs.length - by[did].length >= 1) {
        out.push({ did: did, name: (FBDATA.duchies[did] || {}).name || did, counties: by[did] });
      }
    }
    return out;
  };

  /* raise a duke over a de jure duchy the player holds in full — hand him every
     county in it at once. Keeps at least one county in the player's own hand. */
  FB.grantDuchy = function (state, did, recipientOrOptions,
      charterOrTenure, tenure) {
    const options = feudalGrantOptions(
      recipientOrOptions, charterOrTenure, tenure);
    if (FB.systemEnabled(state, 'feudal_service')) {
      if (!FB.feudalCharterStatus(state, options.charterId).ready) return false;
    } else {
      if (options.charterId !== 'customary_service' || options.tenure !== 'hereditary') return false;
    }
    const p = state.player;
    if (!p.provs) return false;
    const cs = [];
    for (const pid of p.provs) if ((FB.world.byId[pid] || {}).duchy === did) cs.push(pid);
    const dej = FB.duchyCounties(did);
    // only a duchy held whole may be granted as a duchy — and always keep a seat
    if (dej.length < 2 || cs.length !== dej.length ||
        p.provs.length - cs.length < 1) return false;
    const preview = FB.feudalGrantPreview(state, 'duchy', did,
      options.charterId, options.tenure);
    let seat = cs[0];
    for (const pid of cs) if ((state.dev[pid] || 1) > (state.dev[seat] || 1)) seat = pid; // richest = ducal seat
    const dname = (FBDATA.duchies[did] || {}).name || did;
    const vid = 'pd_' + did;
    const recipient = namedGrantRecipient(state, options.recipientId, vid);
    if (recipient === false) return false;
    let revivedCourt = false;
    if (state.realms[vid]) {
      state.realms[vid].alive = true;
      state.realms[vid].liege = 'player';
      state.realms[vid].capital = seat;
      revivedCourt = true;
    } else {
      const seatProvince = FB.world.byId[seat] || {};
      const identity = FB.countyDominantCommunity
        ? FB.countyDominantCommunity(state, seat) : null;
      FB.makeVassalRealm(state, {
        id:vid, titleKind:'duchy', titleId:did, capital:seat, rank:2,
        liege:'player',
        culture:identity && identity.culture || seatProvince.culture,
        religion:identity && identity.religion || seatProvince.religion
      });
    }
    for (const pid of cs) {
      p.provs.splice(p.provs.indexOf(pid), 1);
      state.holder[pid] = vid;
      state.owner[pid] = FB.playerRealmId(state) || 'player';
    }
    if (recipient) {
      FB.assignRealmRulerCharacter(state, vid, recipient.id);
    } else {
      /* Keep revival identical for retained and compacted dead ruler records:
         the successor is eagerly loaded before the grant returns. */
      if (revivedCourt && FB.ensureRealmCourt) FB.ensureRealmCourt(state, vid);
      else if (revivedCourt && FB.rebuildRulerIndex) FB.rebuildRulerIndex(state);
    }
    installFeudalContract(state, vid, options.charterId, options.tenure);
    FB.adjustStanding(state, FB.political.realmReference(vid), preview.initialStanding,
      'deed:grant_duchy');
    FB.invalidateRealmCache();
    if (recipient) {
      FB.news(state, FB.msg('news.action.family_duchy_granted',
        '🎁 {name}, a member of your family, receives the {Term:duchy} of {duchy} and holds {count} counties in your name.',
        { duchy:dname, name:FB.fullName(recipient), count:cs.length }));
    } else {
      FB.news(state, FB.msg('news.action.duchy_granted',
        '🎁 The {Term:duchy} of {duchy} is granted to {name} — {count} counties held in your name.',
        { duchy: dname, name: state.realms[vid].ruler.name, count: cs.length }));
    }
    return true;
  };

  /* counties adjacent to the player's demesne held by another vassal of the
     same sovereign — the raw material of every intra-realm land deal. Skips
     the liege's own demesne and the player's own vassals (revoke_county is
     the tool for those) */
  FB.sameRealmNeighbors = function (state) {
    const p = state.player, seen = {}, out = [];
    if (!p.provs) return out;
    const myTop = FB.playerRealmId(state);
    for (const pid of p.provs) {
      for (const nb in (FB.world.adj[pid] || {})) {
        if (seen[nb] || p.provs.indexOf(nb) >= 0) continue;
        const pr = FB.world.byId[nb];
        const h = state.holder[nb];
        if (!pr || pr.wasteland || !h || h === 'player' || h === p.liege) continue;
        const hr = state.realms[h];
        if (!hr || !hr.alive || hr.liege === 'player') continue;
        if (FB.topRealm(state, h) !== myTop) continue;
        seen[nb] = 1;
        out.push({ pid: nb, holder: h });
      }
    }
    return out;
  };

  /* petitionable neighbors: the liege must already despise the sitting lord */
  FB.petitionCandidates = function (state) {
    const out = [];
    for (const c of FB.sameRealmNeighbors(state)) {
      const fav = state.realms[c.holder].favor || 0;
      if (fav > FBDATA.balance.petitionFavorMax) continue;
      out.push({ pid: c.pid, holder: c.holder, favor: fav });
    }
    return out;
  };

  /* buyable neighbors: a mere count, no vassals of his own — cheapest first */
  FB.buyCountyCandidates = function (state) {
    const B = FBDATA.balance, out = [];
    for (const c of FB.sameRealmNeighbors(state)) {
      const hr = state.realms[c.holder];
      if (!FB.realmRank.isCounty(hr, state)) continue;
      let hasVassals = false;
      for (const vid in state.realms) if (state.realms[vid].liege === c.holder) { hasVassals = true; break; }
      if (hasVassals) continue;
      const dev = state.dev[c.pid] || 1;
      out.push({ pid: c.pid, holder: c.holder, price: B.buyCountyBase + B.buyCountyPerDev * dev });
    }
    out.sort(function (a, b) { return a.price - b.price; });
    return out;
  };

  /* wasteland provinces bordering the player's demesne */
  FB.wastelandCandidates = function (state) {
    const p = state.player, seen = {}, out = [];
    if (!p.provs) return out;
    for (const pid of p.provs) {
      for (const nb in (FB.world.adj[pid] || {})) {
        if (seen[nb]) continue;
        const pr = FB.world.byId[nb];
        if (FB.wastelandSettlementEligible(pr)) { seen[nb] = 1; out.push(nb); }
      }
    }
    return out;
  };

  /* a weak neighbor sells out: gold changes hands, the county changes hands */
  FB.buyCounty = function (state, pid) {
    const p = state.player;
    let pick = null;
    for (const c of FB.buyCountyCandidates(state)) if (c.pid === pid) pick = c;
    if (!pick || p.gold < pick.price) return false;
    if (!FB.treasuryTransferPersonal(state, 'player', FB.treasuryCounterparty(state, pick.holder), pick.price)) return false;
    const pr = FB.world.byId[pid];
    const old = pick.holder;
    p.provs.push(pid);
    state.holder[pid] = 'player';
    FB.invalidateRealmCache();
    FB.realmBuryIfEmpty(state, old);
    FB.applyEffects(state, { opinionLiege: -8 });
    FB.news(state, FB.msg('news.action.county_purchase_record',
      'Bought {province} from its struggling lord.', { province: pr.name }));
    FB.news(state, FB.msg('news.action.county_bought',
      '💰 {province} is yours for {money:gold} — its old lord retires fat and forgotten. The court frowns on bought land.',
      { province: pr.name, gold: pick.price }));
    FB.checkTierPromotions(state);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return true;
  };

  /* several seasons' taxes squeezed out of every vassal at once — a skilled
     steward (demandTaxPerSte) wrings out meaningfully more */
  FB.demandTaxes = function (state) {
    if (FB.minorRulerRestriction(state)) return false;
    if (FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
    const B = FBDATA.balance;
    const p = state.player;
    const me = state.chars[p.charId];
    const steMul = 1 + (me ? FB.skillOf(me, 'ste') : 0) * (B.demandTaxPerSte || 0);
    const seasons = B.demandTaxSeasons || 3;
    let gold = 0, eligible = 0;
    for (const vid of FB.playerVassals(state)) {
      const contract = FB.feudalContractOf(state, vid);
      const charter = FB.feudalCharterDef(contract.charterId);
      if (charter.extraordinaryTaxExempt) continue;
      gold += FB.vassalTaxContribution(state, vid) * seasons;
      if (FB.fiscalCrisisQuote && FB.fiscalCrisisQuote(state).active) {
        for (const pid of FB.realmHeldCounties(state, vid)) FB.addModifier(state, 'fiscal_extraction', pid);
      }
      eligible++;
      FB.adjustStanding(state, FB.political.realmReference(vid), -15,
        'deed:demand_taxes');
      if (FB.standingOf(state, FB.political.realmReference(vid)) <= -50) {
        FB.queueEvent(state, 'vassal_revolt', { rid:vid });
      }
    }
    gold = Math.ceil(gold * steMul);
    if (gold > 0) {
      p.gold += gold;
      if (FB.notePoliticalMistreatment) {
        FB.notePoliticalMistreatment(state, 'extraordinary_tax', {
          vassals:eligible, gold:gold
        });
      }
      if (FB.councilAuthority) FB.councilAuthority(state, 4); // the crown rules without its council — they notice
      FB.news(state, FB.msg('news.action.extraordinary_taxes',
        '💰 Your {term:vassal.other} render {money:gold} in extraordinary taxes — grumbling all the while.',
        { gold: gold }));
      if (FB.noteTraitProgress) FB.noteTraitProgress(state, 'rent_shrewd', 1);
    }
  };

  /* ================= envoys & pacts (the diplomacy game) ================= */
  FB.politicalAttentionCapacity = function (state) {
    const p = state.player, B = FBDATA.balance;
    if (!FB.station.rulesRealm(p, state) || !FB.isPlayerSovereign(state)) return 0;
    if (FB.station.isImperial(p, state)) return B.politicalAttentionEmperor;
    if (FB.station.isRoyal(p, state)) return B.politicalAttentionKing;
    return B.politicalAttentionCount;
  };

  FB.foreignPolicyStore = function (state) {
    return state.player.foreignPolicy = state.player.foreignPolicy || {};
  };

  function foreignPolicyRead(state) {
    const policy = state && state.player && state.player.foreignPolicy;
    return policy && typeof policy === 'object' && !Array.isArray(policy)
      ? policy : {};
  }

  /* Alive sovereign neighbors of the independent player's realm. War and
     pacts deliberately do not remove a court from this list: war suspends an
     assignment, while a pact is only the hard guarantee of peace. */
  FB.foreignPolicyTargets = function (state) {
    const out = [];
    if (!FB.politicalAttentionCapacity(state)) return out;
    for (const id in state.realms) {
      const r = state.realms[id];
      if (id === 'player' || !r.alive || r.liege) continue;
      if (FB.realmsAdjacent(state, 'player', id)) out.push(id);
    }
    out.sort();
    return out;
  };

  FB.isForeignPolicyTarget = function (state, rid) {
    return FB.foreignPolicyTargets(state).indexOf(rid) >= 0;
  };

  /* Stable id order makes malformed/modded over-capacity saves deterministic.
     The UI prevents over-assignment, but only the first capacity entries tick. */
  FB.foreignPolicyAssignments = function (state) {
    const policy = foreignPolicyRead(state);
    const valid = {};
    for (const rid of FB.foreignPolicyTargets(state)) valid[rid] = 1;
    const assigned = [];
    for (const rid in policy) {
      if (valid[rid] && (policy[rid] === 1 || policy[rid] === -1)) assigned.push(rid);
    }
    assigned.sort();
    return assigned.slice(0, FB.politicalAttentionCapacity(state));
  };

  FB.foreignPolicyUsed = function (state) {
    return FB.foreignPolicyAssignments(state).length;
  };

  FB.foreignPolicyStance = function (state, rid) {
    if (FB.foreignPolicyAssignments(state).indexOf(rid) < 0) return 0;
    return foreignPolicyRead(state)[rid];
  };

  FB.foreignPolicyTargetStatus = function (state, rid) {
    const capacity = FB.politicalAttentionCapacity(state);
    const assignments = FB.foreignPolicyAssignments(state);
    const stance = FB.foreignPolicyStance(state, rid);
    const status = {
      relevant:false,
      ready:false,
      realmId:rid,
      capacity:capacity,
      used:assignments.length,
      stance:stance,
      amount:FB.foreignPolicyAmount(state),
      reason:''
    };
    if (!capacity) {
      status.reason = FB.T(
        'Political attention requires an independent county or greater realm.');
      return status;
    }
    if (!FB.isForeignPolicyTarget(state, rid)) {
      status.reason = FB.T(
        'This is not a neighboring sovereign court within political reach.');
      return status;
    }
    status.relevant = true;
    if (!stance && assignments.length >= capacity) {
      status.reason = FB.T(
        'All {capacity} political-attention assignments are in use. Set another court to Neutral first.', {
          capacity:capacity
        });
      return status;
    }
    status.ready = true;
    return status;
  };

  FB.setForeignPolicy = function (state, rid, stance) {
    const policy = FB.foreignPolicyStore(state);
    stance = stance === 1 ? 1 : (stance === -1 ? -1 : 0);
    if (!stance) {
      delete policy[rid];
      return true;
    }
    if (!FB.isForeignPolicyTarget(state, rid)) return false;
    const assigned = FB.foreignPolicyAssignments(state);
    if (assigned.indexOf(rid) < 0 &&
      assigned.length >= FB.politicalAttentionCapacity(state)) return false;
    policy[rid] = stance;
    return true;
  };

  FB.foreignPolicyAmount = function (state) {
    const B = FBDATA.balance;
    const c = state.chars[state.player.charId];
    const diplomacy = FB.skillSnapshot
      ? FB.skillSnapshot(state, c, 'dip') : FB.skillOf(c, 'dip');
    return B.foreignPolicyBase + Math.min(B.foreignPolicyDipCap,
      diplomacy / 20);
  };

  FB.tickForeignPolicy = function (state) {
    const policy = FB.foreignPolicyStore(state);
    const targets = FB.foreignPolicyTargets(state);
    const valid = {};
    for (const rid of targets) valid[rid] = 1;
    const ids = Object.keys(policy).sort();
    for (const rid of ids) {
      if (!valid[rid] || (policy[rid] !== 1 && policy[rid] !== -1)) delete policy[rid];
    }
    const active = FB.foreignPolicyAssignments(state);
    const warEnemy = state.player.war && state.player.war.enemy;
    const amount = FB.foreignPolicyAmount(state);
    for (const rid of active) {
      if (rid === warEnemy) continue;
      FB.adjustStanding(state, FB.political.realmReference(rid),
        policy[rid] * amount, 'foreign_policy');
    }
  };

  function diplomaticRealm(state, ctx) {
    const rid = ctx && (ctx.realmId || ctx.rid);
    const realm = rid && state.realms[rid];
    return realm && realm.alive && !realm.liege && rid !== 'player'
      ? realm : null;
  }

  function diplomaticContext(state, rid, extra) {
    const out = { realmId:rid };
    extra = extra || {};
    for (const key in extra) {
      if (Object.prototype.hasOwnProperty.call(extra, key)) out[key] = extra[key];
    }
    return out;
  }

  /* Extraordinary raids choose a historical enemy family from the current
     protagonist's faith and culture, then snapshot one plausible captor
     county. The families and both matching rules are data
     (FBDATA.raidingTraditions victims, profiles and fallbackProfile). The
     selector is deliberately geographic and read-only: no realm or county
     is changed, and the event picker owns the one seeded draw after it has
     chosen the story. */
  function historicCultureIs(state, cultureId, ids) {
    for (let i = 0; i < ids.length; i++) {
      if (cultureId === ids[i] ||
          (FB.cultureIsA && FB.cultureIsA(cultureId, ids[i], state))) return true;
    }
    return false;
  }

  function historicFaithIs(state, faithId, ids) {
    for (let i = 0; i < ids.length; i++) {
      if (FB.faithIsA(faithId, ids[i], state)) return true;
    }
    return false;
  }

  function historicRaidRules() {
    return (typeof FBDATA !== 'undefined' && FBDATA.raidingTraditions) || {};
  }

  FB.historicRaidProfiles = function () {
    const profiles = historicRaidRules().profiles;
    return profiles && typeof profiles === 'object' ? profiles : {};
  };

  function historicRaidFallback() {
    return historicRaidRules().fallbackProfile || null;
  }

  function historicRaidProfile(state) {
    const c = state.chars[state.player.charId];
    if (!c) return historicRaidFallback();
    const victims = historicRaidRules().victims || [];
    for (let i = 0; i < victims.length; i++) {
      const rule = victims[i];
      if (!rule || !rule.profile || (!rule.faiths && !rule.cultures)) continue;
      if (rule.faiths && !historicFaithIs(state, c.religion, rule.faiths)) continue;
      if (rule.cultures && !historicCultureIs(state, c.culture, rule.cultures)) continue;
      return rule.profile;
    }
    return historicRaidFallback();
  }

  function historicRaidCountyMatches(state, pr, profile, player) {
    if (!pr || pr.wasteland || pr.id === player.provinceId) return false;
    const holder = (state.holder && state.holder[pr.id]) || state.owner[pr.id];
    if (holder === 'player') return false;
    const culture = FB.countyCulture
      ? FB.countyCulture(state, pr.id) : pr.culture;
    const religion = FB.countyReligion
      ? FB.countyReligion(state, pr.id) : pr.religion;
    const profiles = FB.historicRaidProfiles();
    const raiders = Object.prototype.hasOwnProperty.call(profiles, profile)
      ? profiles[profile] : null;
    const cultures = raiders && raiders.cultures || [];
    const faiths = raiders && raiders.faiths || [];
    if (cultures.length || faiths.length) {
      return historicCultureIs(state, culture, cultures) ||
        historicFaithIs(state, religion, faiths);
    }
    return culture !== player.culture || religion !== player.religion;
  }

  function historicRaidContexts(state) {
    const out = [];
    const p = state.player;
    const c = state.chars[p.charId];
    if (!c || FB.station.isLanded(p, state) || !FB.world || !FB.world.provs) return out;
    let profile = historicRaidProfile(state);
    const home = FB.world.byId[p.provinceId];
    let candidates = FB.world.provs.filter(function (pr) {
      return historicRaidCountyMatches(state, pr, profile, {
        provinceId:p.provinceId, culture:c.culture, religion:c.religion
      });
    });
    if (!candidates.length && profile !== historicRaidFallback()) {
      profile = historicRaidFallback();
      candidates = FB.world.provs.filter(function (pr) {
        return historicRaidCountyMatches(state, pr, profile, {
          provinceId:p.provinceId, culture:c.culture, religion:c.religion
        });
      });
    }
    candidates.sort(function (a, b) {
      const adx = home ? a.sx - home.sx : 0;
      const ady = home ? a.sy - home.sy : 0;
      const bdx = home ? b.sx - home.sx : 0;
      const bdy = home ? b.sy - home.sy : 0;
      const distance = adx * adx + ady * ady - bdx * bdx - bdy * bdy;
      return distance || (a.id < b.id ? -1 : (a.id > b.id ? 1 : 0));
    });
    for (let i = 0; i < candidates.length && i < 6; i++) {
      out.push({ raidProfile:profile, destinationId:candidates[i].id });
    }
    return out;
  }

  /* A selector whose stories can fail to arrive draws its own context, or null,
     once the story's chance has passed. Every other selector returns undefined
     and draws nothing here. */
  FB.eventContextDraw = function (state, selector, contexts) {
    return selector === 'artifact_distant_rumors'
      ? FB.artifactRumorDraw(state, contexts) : undefined;
  };

  /* Reusable random-event context selectors. They return only stable,
     JSON-safe semantic ids; the event picker chooses one after choosing the
     authored story, so eligibility checks never consume RNG. */
  FB.eventContextOptions = function (state, selector) {
    if (selector === 'historic_raider') return historicRaidContexts(state);
    /* Artifact selectors stay available to every station: a serf can hear the
       same rumor a king hears, and a stolen relic matters at any rank. */
    if (selector === 'artifact_rumors') {
      return FB.artifactRumorContexts ? FB.artifactRumorContexts(state) : [];
    }
    if (selector === 'artifact_distant_rumors') return FB.artifactDistantContexts(state);
    if (selector === 'artifact_held') {
      return FB.artifactHeldContexts ? FB.artifactHeldContexts(state) : [];
    }
    const out = [];
    if (!FB.isPlayerSovereign(state)) return out;
    if (Object.prototype.hasOwnProperty.call(FB.royalStories, selector)) return FB.royalStories[selector](state);
    if (selector === 'foreign_policy_improve' ||
        selector === 'foreign_policy_provoke') {
      const stance = selector === 'foreign_policy_improve' ? 1 : -1;
      for (const rid of FB.foreignPolicyAssignments(state)) {
        if (FB.foreignPolicyStance(state, rid) !== stance) continue;
        if (state.player.war && state.player.war.enemy === rid) continue;
        out.push(diplomaticContext(state, rid));
      }
    } else if (selector === 'active_pact') {
      for (const rid in (state.pacts || {})) {
        if (state.pacts[rid] <= state.turn || !diplomaticRealm(state, {
          realmId:rid
        })) continue;
        out.push(diplomaticContext(state, rid, {
          pactEndTurn:state.pacts[rid]
        }));
      }
    } else if (selector === 'active_alliance') {
      const rid = FB.alliedRealm ? FB.alliedRealm(state, 'player') : null;
      if (rid && diplomaticRealm(state, { realmId:rid })) {
        out.push(diplomaticContext(state, rid, {
          rulerGeneration:FB.realmRulerGeneration(state, rid)
        }));
      }
    }
    out.sort(function (a, b) {
      return a.realmId < b.realmId ? -1 : (a.realmId > b.realmId ? 1 : 0);
    });
    return out;
  };

  function activePactWith(state, rid) {
    return !!(rid && state.pacts && state.pacts[rid] > state.turn);
  }

  FB.fns.diplomacy_pact_active = function (state, ctx) {
    const realm = diplomaticRealm(state, ctx);
    return !!(FB.isPlayerSovereign(state) && realm &&
      activePactWith(state, realm.id));
  };

  FB.fns.diplomacy_alliance_active = function (state, ctx) {
    const realm = diplomaticRealm(state, ctx);
    return !!(FB.isPlayerSovereign(state) && realm &&
      FB.areAllied(state, 'player', realm.id));
  };

  FB.fns.diplomacy_can_offer_pact = function (state, ctx) {
    const realm = diplomaticRealm(state, ctx);
    if (!FB.isPlayerSovereign(state) || !realm ||
        activePactWith(state, realm.id) ||
        FB.areAllied(state, 'player', realm.id)) return false;
    if (state.player.war && state.player.war.enemy === realm.id) return false;
    return FB.realmsAdjacent(state, 'player', realm.id);
  };

  FB.fns.diplomacy_can_offer_alliance = function (state, ctx) {
    const realm = diplomaticRealm(state, ctx);
    return !!(realm && FB.allianceOfferTargets(state).indexOf(realm.id) >= 0);
  };

  FB.fns.diplomacy_make_pact = function (state, ctx) {
    if (!FB.fns.diplomacy_can_offer_pact(state, ctx)) return false;
    const realm = diplomaticRealm(state, ctx);
    state.pacts = state.pacts || {};
    state.pacts[realm.id] = state.turn + 8 * 90;
    FB.news(state, FB.msg('news.diplomacy.pact_made',
      '🕊 {realm} swears a two-year pact of peace.', { realm:FB.realmNameParam(state, realm) }));
    return true;
  };

  FB.fns.diplomacy_extend_pact = function (state, ctx) {
    if (!FB.fns.diplomacy_pact_active(state, ctx)) return false;
    const realm = diplomaticRealm(state, ctx);
    state.pacts[realm.id] += 4 * 90;
    FB.news(state, FB.msg('news.diplomacy.pact_extended',
      '🕊 The pact with {realm} is renewed for another year.',
      { realm:FB.realmNameParam(state, realm) }));
    return true;
  };

  FB.fns.diplomacy_end_pact = function (state, ctx) {
    if (!FB.fns.diplomacy_pact_active(state, ctx)) return false;
    const realm = diplomaticRealm(state, ctx);
    delete state.pacts[realm.id];
    FB.news(state, FB.msg('news.diplomacy.pact_ended',
      '🕊 The pact with {realm} is allowed to lapse.', { realm:FB.realmNameParam(state, realm) }));
    return true;
  };

  FB.fns.diplomacy_form_alliance = function (state, ctx) {
    if (!FB.fns.diplomacy_can_offer_alliance(state, ctx)) return false;
    const realm = diplomaticRealm(state, ctx);
    if (!FB.formAlliance(state, 'player', realm.id, 'diplomatic_event')) {
      return false;
    }
    FB.news(state, FB.msg('news.diplomacy.alliance_formed',
      '🤝 Your crown and {realm} enter a defensive alliance.',
      { realm:FB.realmNameParam(state, realm) }));
    return true;
  };

  FB.fns.diplomacy_break_alliance = function (state, ctx) {
    if (!FB.fns.diplomacy_alliance_active(state, ctx)) return false;
    const realm = diplomaticRealm(state, ctx);
    FB.breakAlliance(state, 'player', realm.id);
    FB.news(state, FB.msg('news.diplomacy.alliance_ended',
      '🤝 The defensive alliance with {realm} is ended.',
      { realm:FB.realmNameParam(state, realm) }));
    return true;
  };

  FB.fns.diplomacy_succession_valid = function (state, ctx) {
    const realm = diplomaticRealm(state, ctx);
    return !!(FB.isPlayerSovereign(state) && realm && ctx &&
      ctx.rulerGeneration ===
      FB.realmRulerGeneration(state, realm.id));
  };

  FB.fns.diplomacy_succession_pact = function (state, ctx) {
    if (!FB.fns.diplomacy_succession_valid(state, ctx)) return false;
    if (FB.fns.diplomacy_pact_active(state, ctx)) {
      return FB.fns.diplomacy_extend_pact(state, ctx);
    }
    return FB.fns.diplomacy_make_pact(state, ctx);
  };

  FB.noteDiplomaticSuccession = function (state, rid, info) {
    const realm = diplomaticRealm(state, { realmId:rid });
    if (!realm || !FB.isPlayerSovereign(state)) return false;
    info = info || {};
    const related = info.formerAlliance || activePactWith(state, rid) ||
      FB.realmsAdjacent(state, 'player', rid) ||
      FB.foreignPolicyStance(state, rid);
    const successionChance = FBDATA.balance &&
      FBDATA.balance.diplomacySuccessionChance !== undefined
      ? FBDATA.balance.diplomacySuccessionChance : 0.35;
    if (!related || !FB.chance(successionChance)) return false;
    const compact = !!(info.formerAlliance || activePactWith(state, rid));
    FB.queueEvent(state, compact
      ? 'diplomacy_succession_compact' : 'diplomacy_succession_embassy', {
      realmId:rid,
      rulerGeneration:FB.realmRulerGeneration(state, rid),
      formerAlliance:info.formerAlliance ? 'yes' : 'no',
      pact:activePactWith(state, rid) ? 'yes' : 'no'
    });
    return true;
  };

  FB.envoyTargets = function (state) {
    const out = [];
    if (!FB.isPlayerSovereign(state)) return out;
    for (const id in state.realms) {
      const r = state.realms[id];
      if (id === 'player' || !r.alive || r.liege) continue; // sovereigns only
      if (state.player.war && state.player.war.enemy === id) continue;
      if (state.pacts && state.pacts[id] > state.turn) continue;
      if (FB.areAllied(state, 'player', id)) continue;
      if (!FB.realmsAdjacent(state, 'player', id)) continue;
      out.push(id);
    }
    return out;
  };

  FB.envoyStatus = function (state, rid) {
    const realm = state.realms && state.realms[rid];
    const status = {
      relevant:false,
      ready:false,
      realmId:rid,
      cost:10,
      durationDays:8 * 90,
      chance:0,
      reason:''
    };
    if (!FB.isPlayerSovereign(state)) {
      status.playerRank = true; // the same refusal at every court
      status.reason = FB.T('Only a sovereign may offer a foreign peace pact.');
      return status;
    }
    if (!realm || !realm.alive || rid === 'player' || realm.liege) {
      status.reason = FB.T('A peace envoy must address a living sovereign court.');
      return status;
    }
    if (!FB.realmsAdjacent(state, 'player', rid)) {
      status.reason = FB.T('Only a neighboring sovereign court lies within envoy reach.');
      return status;
    }
    status.relevant = true;
    status.chance = FB.envoyChance(state, rid);
    if (state.player.war && state.player.war.enemy === rid) {
      status.reason = FB.T('You are already at war with this realm.');
    } else if (state.pacts && state.pacts[rid] > state.turn) {
      status.reason = FB.T('A peace pact with this realm is already active.');
    } else if (FB.areAlliedSnapshot(state, 'player', rid)) {
      status.reason = FB.T('Your defensive alliance already forbids mutual attack.');
    } else if (state.player.gold < status.cost) {
      status.reason = FB.T(
        'An envoy requires {money:cost} in gifts; you have {money:current}.', {
          cost:status.cost,
          current:Math.floor(state.player.gold)
        });
    } else {
      status.ready = true;
    }
    return status;
  };

  FB.envoyChance = function (state, rid) {
    const p = state.player, m = state.chars[p.charId], B = FBDATA.balance;
    const diplomacy = FB.skillSnapshot
      ? FB.skillSnapshot(state, m, 'dip') : FB.skillOf(m, 'dip');
    let chance = 0.35 + diplomacy * 0.035 + p.prestige / 600 +
      FB.standingOf(state, FB.political.realmReference(rid)) /
        B.foreignOpinionEnvoyDivisor;
    if (FB.playerExcommunicated && FB.playerExcommunicated(state) &&
        FB.faithHasSystem(FB.realmReligionId(state, rid), 'papacy', state)) {
      chance -= 0.2;
    }
    return FB.clamp(chance, 0.1, 0.9);
  };

  FB.sendEnvoy = function (state, rid) {
    const p = state.player;
    const r = state.realms[rid];
    const status = FB.envoyStatus(state, rid);
    if (!r || !status.ready) return false;
    p.gold -= status.cost;
    if (FB.chance(FB.envoyChance(state, rid))) {
      state.pacts = state.pacts || {};
      state.pacts[rid] = state.turn + 8 * 90; // two years of peace
      FB.applyEffects(state, { prestige: 3, skills: { dip: FB.chance(0.5) ? 1 : 0 } });
      FB.news(state, FB.msg('news.action.envoy_success',
        '🕊 {realm} swears a pact of peace — two years of quiet borders.', { realm: FB.realmNameParam(state, r) }));
    } else {
      FB.news(state, FB.msg('news.action.envoy_failure',
        '🕊 The envoy returns, gifts refused. {realm} is unmoved.', { realm: FB.realmNameParam(state, r) }));
    }
    return true;
  };

  FB.allianceOfferTargets = function (state) {
    const out = [];
    const mine = state.realms.player;
    if (!FB.isPlayerSovereign(state) || !mine || !FB.realmRank.isRoyal(mine, state) || FB.allianceOf(state, 'player')) return out;
    for (const rid in state.realms) {
      const r = state.realms[rid];
      if (rid === 'player' || !r.alive || r.liege || !FB.realmRank.isRoyal(r, state) || r.war) continue;
      if (FB.allianceOf(state, rid) ||
          FB.standingOf(state, FB.political.realmReference(rid)) < 60) continue;
      if (!FB.realmsAdjacent(state, 'player', rid)) continue;
      out.push(rid);
    }
    return out;
  };

  /* Derived from living marriage links: no save migration or cached bonus. */
  FB.dynasticAllianceTieSnapshot = function (state, rid) {
    const result = { qualifying:false, bonus:0, marriages:[] };
    const me = state && state.player && state.chars[state.player.charId];
    const realm = state && state.realms && state.realms[rid];
    const succession = realm && realm.succession;
    const member = succession && succession.members && succession.members[succession.rulerMemberId];
    const ruler = FB.realmRulerCharacterSnapshot(state, rid) ||
      (realm && realm.alive && member && member.alive !== false && !member.charId ? {
        id:'compact:' + rid + ':' + member.id,
        royalLine:{ realmId:rid, memberId:member.id }
      } : null);
    if (!me || !ruler) return result;
    function close(a, b) {
      return ['self', 'parent_child', 'grandparent', 'full_sibling',
        'half_sibling'].indexOf(FB.kinshipDegreeSnapshot(state, a, b)) >= 0;
    }
    const seen = {};
    for (const id in state.chars) {
      const a = state.chars[id];
      if (a.dead || !close(me, a)) continue;
      for (const b of FB.spousesSnapshot(state, a)) {
        if (b.dead || !close(ruler, b) ||
            FB.closeMarriageKinSnapshot(state, a, b)) continue;
        const key = [a.id, b.id].sort().join(':');
        if (seen[key]) continue;
        seen[key] = true;
        result.marriages.push({ subjectId:a.id, partnerId:b.id });
      }
    }
    result.qualifying = result.marriages.length > 0;
    result.bonus = result.qualifying
      ? Number(FBDATA.balance.dynasticAllianceBonus === undefined
        ? 0.15 : FBDATA.balance.dynasticAllianceBonus) : 0;
    return result;
  };

  FB.allianceOfferStatus = function (state, rid) {
    const mine = state.realms && state.realms.player;
    const realm = state.realms && state.realms[rid];
    const standing = realm
      ? FB.standingOf(state, FB.political.realmReference(rid)) : 0;
    const status = {
      relevant:false,
      ready:false,
      realmId:rid,
      cost:25,
      standing:standing,
      standingRequired:60,
      chance:0,
      reason:''
    };
    status.tie = FB.dynasticAllianceTieSnapshot(state, rid);
    status.baseChance = realm ? FB.envoyChance(state, rid) : 0;
    status.dynasticBonus = status.tie.bonus;
    status.chance = Math.min(0.9, status.baseChance + status.dynasticBonus);
    if (!FB.isPlayerSovereign(state) || !mine || !FB.realmRank.isRoyal(mine, state)) {
      status.playerRank = true;
      status.reason = FB.T(
        'Only an independent {term:king} or {term:emperor} may offer a defensive alliance.');
      return status;
    }
    if (!realm || !realm.alive || rid === 'player' || realm.liege ||
        !FB.realmRank.isRoyal(realm, state)) {
      status.reason = FB.T(
        'A defensive alliance requires another independent {term:king} or {term:emperor}.');
      return status;
    }
    if (!FB.realmsAdjacent(state, 'player', rid)) {
      status.reason = FB.T(
        'A defensive alliance may be offered only to an adjacent sovereign.');
      return status;
    }
    status.relevant = true;
    if (FB.allianceSnapshot(state, 'player')) {
      status.reason = FB.T('Your realm already has one defensive ally.');
    } else if (FB.allianceSnapshot(state, rid)) {
      status.reason = FB.T('This realm already has one defensive ally.');
    } else if (realm.war || FB.isRealmAtWar(state, rid)) {
      status.reason = activeWarReason(state, rid);
    } else if (standing < status.standingRequired) {
      status.reason = FB.T(
        'Requires {needed} Standing; currently {current}.', {
          needed:status.standingRequired,
          current:Math.round(standing)
        });
    } else if (state.player.gold < status.cost) {
      status.reason = FB.T(
        'An alliance envoy requires {money:cost}; you have {money:current}.', {
          cost:status.cost,
          current:Math.floor(state.player.gold)
        });
    } else {
      status.ready = true;
    }
    return status;
  };

  FB.offerAlliance = function (state, rid) {
    const status = FB.allianceOfferStatus(state, rid);
    if (!status.ready) return false;
    state.player.gold -= status.cost;
    const r = state.realms[rid];
    if (FB.chance(status.chance) && FB.formAlliance(state, 'player', rid, 'envoy')) {
      FB.news(state, FB.msg('news.action.alliance_success',
        '🤝 {realm} accepts your envoy: your crowns will defend one another until either ruler dies.',
        { realm: FB.realmNameParam(state, r) }));
      return true;
    }
    FB.news(state, FB.msg('news.action.alliance_failure',
      '🕊 {realm} receives the gifts but refuses the defensive compact.', { realm: FB.realmNameParam(state, r) }));
    /* The action was valid and its envoy/gifts were spent even though the
       diplomatic proposal failed. Callers use this result to distinguish an
       executed attempt from a stale or blocked click. */
    return true;
  };

  FB.maybeRoyalMarriageAlliance = function (state, royalRealmId) {
    const mine = state.realms.player;
    const royal = state.realms[royalRealmId];
    if (!FB.isPlayerSovereign(state) || !mine || !FB.realmRank.isRoyal(mine, state) || !royal ||
        !royal.alive || royal.liege || !FB.realmRank.isRoyal(royal, state)) return false;
    if (!FB.realmsAdjacent(state, 'player', royalRealmId)) return false;
    if (!FB.formAlliance(state, 'player', royalRealmId, 'royal_marriage')) return false;
    FB.news(state, FB.msg('news.action.marriage_alliance',
      '🤝 The marriage binds your crown and {realm} in a defensive alliance.',
      { realm: FB.realmNameParam(state, royal) }));
    return true;
  };

  /* ================= household holdings (tall for commoners) =================
     Family property bought with gold; player.holdings persists across
     generations, so a line of serfs can still build something lasting. */
  FB.holdingList = function (state) {
    return state.player.holdings = state.player.holdings || []; // lazy init for older saves
  };

  FB.holdingBonus = function (state, key) {
    let sum = 0;
    for (const id of FB.holdingList(state)) {
      const def = FBDATA.holdings[id];
      if (def && def.fx && def.fx[key]) sum += def.fx[key];
    }
    /* A matching affinity building's personal ruler bonus reaches the
       household here, where its seasonal piety and prestige and its battle,
       education and health keys are already read. */
    if (Object.prototype.hasOwnProperty.call(FB.buildingRulerBonusKeys, key)) sum += FB.buildingRulerBonuses(state)[key];
    // An active school building teaches the household's children too.
    if (key === 'edu') sum += FB.buildingSchoolEducation(state);
    return sum;
  };

  FB.holdingAvailable = function (state) {
    const p = state.player;
    const done = FB.holdingList(state);
    const out = [];
    for (const id in FBDATA.holdings) {
      const def = FBDATA.holdings[id];
      if (def.eventOnly) continue;
      if (done.indexOf(id) >= 0) continue;
      if (!FB.station.reaches(p, def.tierMin, state)) continue;
      if (FB.station.exceeds(p, def.tierMax, state)) continue;
      if (def.professions && def.professions.indexOf(p.profession) < 0) continue;
      if (def.careerRoles && !FB.professionHasRole(p.profession, def.careerRoles)) continue;
      if (def.req && done.indexOf(def.req) < 0) continue;
      out.push({ id: id, def: def });
    }
    return out;
  };

  FB.holdingCost = function (state, id) {
    const def = FBDATA.holdings[id];
    if (!def) return 0;
    return FB.marketCostQuote ? FB.marketCostQuote(state, def.cost,
      def.marketBasket, state.player.provinceId, 'up') : def.cost;
  };

  FB.buyHolding = function (state, id) {
    const def = FBDATA.holdings[id];
    const done = FB.holdingList(state);
    if (!def || def.eventOnly || done.indexOf(id) >= 0) return;
    const protagonist = state.chars && state.chars[state.player.charId];
    if (protagonist && FB.ageOf(protagonist, state.date.year) < 16) return false;
    if (def.req && done.indexOf(def.req) < 0) return;
    const cost = FB.holdingCost(state, id);
    if (state.player.gold < cost) return;
    state.player.gold -= cost;
    done.push(id);
    FB.news(state, FB.msg('news.action.holding_bought',
      '🏠 {holding} now belongs to the household.', { holding: FB.dataParam('holding', id) }));
  };

  /* ================= freehold land (the road from freedom to a manor) =================
     Repeatable family plots belong to one stable derived settlement and pass
     to heirs. Contiguous holdings are worked more efficiently; five plots in
     one place may be declared a manor and raise the family into the gentry. */
  function canBuyFreeholdLand(state) {
    return FB.station.isFree(state.player, state) && !FB.riseHerds.replacesPlots(state);
  }

  FB.landPlotCost = function (state, quantity) {
    const plots = Math.max(1, Math.floor(Number(quantity) || 1));
    const raw = (FBDATA.balance.landPlotCost ||
      FBDATA.balance.farmCost || 120) * plots;
    return state && FB.marketCostQuote ? FB.marketCostQuote(state, raw, {
      materials:0.45, transport:0.35, provisions:0.20
    }, state.player.provinceId, 'up') : raw;
  };

  FB.landPlots = function (state) {
    const p = state.player;
    p.landPlots = p.landPlots || [];
    if (!p.landPlotMigration) {
      /* A legacy purchased farm becomes one plot. Legacy tier-2 lives were
         built around an assumed manor, so preserve that property and station.
         New games stamp the migration marker and receive only scenario land. */
      if (p.flags && p.flags.has_farm && !p.landPlots.length) {
        p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
        delete p.flags.has_farm;
      } else if (FB.station.isGentry(p, state) && !p.landPlots.length &&
          !(p.flags && (p.flags.abbot || p.flags.qadi))) {
        const need = FBDATA.balance.manorPlotRequirement || 5;
        for (let i = 0; i < need; i++) {
          p.landPlots.push({ provinceId:p.provinceId, settlement:0 });
        }
        p.manor = { provinceId:p.provinceId, settlement:0 };
      }
      p.landPlotMigration = 1;
    }
    return p.landPlots;
  };

  FB.landGroupYield = function (count) {
    const base = FBDATA.balance.landPlotYield || 1;
    const together = FBDATA.balance.landConsolidationBonus || 0.10;
    return base * count * (1 + Math.max(0, count - 1) * together);
  };

  FB.landBreakdown = function (state) {
    const groups = {};
    for (const plot of FB.landPlots(state)) {
      const key = plot.provinceId + ':' + plot.settlement;
      if (!groups[key]) {
        groups[key] = {
          provinceId:plot.provinceId, settlement:plot.settlement, count:0
        };
      }
      groups[key].count++;
    }
    const out = [];
    const together = FBDATA.balance.landConsolidationBonus || 0.10;
    for (const key in groups) {
      const g = groups[key];
      const settlements = FB.settlementsOf(state, g.provinceId);
      const province = FB.world.byId[g.provinceId];
      g.settlementName = settlements[g.settlement]
        ? settlements[g.settlement].name
        : (province ? province.name : '?');
      g.multiplier = 1 + Math.max(0, g.count - 1) * together;
      g.amount = FB.landGroupYield(g.count);
      out.push(g);
    }
    out.sort(function (a, b) {
      if (a.provinceId !== b.provinceId) return a.provinceId < b.provinceId ? -1 : 1;
      return a.settlement - b.settlement;
    });
    return out;
  };

  FB.landYield = function (state) {
    let total = 0;
    for (const group of FB.landBreakdown(state)) total += group.amount;
    return total;
  };

  FB.landCountAt = function (state, provinceId, settlement) {
    let count = 0;
    for (const plot of FB.landPlots(state)) {
      if (plot.provinceId === provinceId && plot.settlement === settlement) count++;
    }
    return count;
  };

  FB.landAvailable = function (state) {
    const p = state.player;
    if (!canBuyFreeholdLand(state)) return [];
    const out = [];
    const max = FBDATA.balance.landPlotMaxSettlement ||
      FBDATA.balance.manorPlotRequirement || 5;
    const settlements = FB.settlementsOf(state, p.provinceId);
    for (let i = 0; i < settlements.length; i++) {
      const count = FB.landCountAt(state, p.provinceId, i);
      if (count < max) out.push({
        provinceId:p.provinceId, settlement:i, settlementName:settlements[i].name,
        count:count
      });
    }
    return out;
  };

  FB.buyLandPlot = function (state, settlement) {
    const available = FB.landAvailable(state);
    let site = null;
    for (const item of available) if (item.settlement === settlement) site = item;
    const cost = FB.landPlotCost(state);
    if (!site || state.player.gold < cost) return false;
    state.player.gold -= cost;
    FB.landPlots(state).push({
      provinceId:state.player.provinceId, settlement:settlement
    });
    if (FB.landPlots(state).length === 1) FB.noteFamilyMilestone(state, 'property', state.player.provinceId, settlement);
    FB.news(state, FB.msg('news.action.land_bought',
      '🌾 The household buys another plot at {settlement}.',
      { settlement:site.settlementName }));
    if (FB.ui && FB.ui.maybeTip) {
      const names = FB.risePaths.names(state);
      FB.ui.maybeTip('first-plot', !names
        ? '💡 Your first plot of land! Plots yield every season and a cluster makes a {term:manor}. The Land tab manages them.'
        : FB.risePaths.nextNeedsPlots(state)
          ? FB.T('💡 Your first plot of land! Plots yield every season, and enough of them together can make you {rank}. The Land tab manages them.', {
            rank:names[2] })
          : FB.T('💡 Your first plot of land! Plots yield every season. The Land tab manages them.'),
        '#sidetabs .tab[data-tab="prov"]');
    }
    return true;
  };

  FB.largestLandCluster = function (state) {
    let best = null;
    for (const group of FB.landBreakdown(state)) {
      if (!best || group.count > best.count) best = group;
    }
    return best;
  };

  FB.manorSite = function (state) {
    const need = FBDATA.balance.manorPlotRequirement || 5;
    let best = null;
    for (const group of FB.landBreakdown(state)) {
      if (group.count >= need && (!best || group.count > best.count)) best = group;
    }
    return best;
  };

  /* Every condition for a first manor, met or not, for the review sheet.
     FB.rankElevationStatus stays the authority on whether it can be claimed. */
  FB.manorRequirements = function (state) {
    const p = state.player;
    const need = FBDATA.balance.manorPlotRequirement || 5;
    const cluster = FB.largestLandCluster(state);
    const plots = cluster ? cluster.count : 0;
    const cost = FB.rankElevationCost(state, p.tier, FB.station.next(p, state));
    return [
      { id:'generation', met:FB.freeholderEstablished(state),
        text:FB.T('Freeholder standing inherited by an heir of a later generation') },
      { id:'adult', met:!!adult(state), text:FB.T('An adult head of the household') },
      { id:'home', met:!p.travel, text:FB.T('At home, not travelling') },
      { id:'plots', met:!!FB.manorSite(state),
        text:FB.T('{plots} plots in one settlement (most now: {current})', {
          plots:need, current:plots
        }) },
      { id:'prestige', met:p.prestige >= FBDATA.balance.manorPrestige,
        text:FB.T('At least {needed} prestige (now {current})', {
          needed:FBDATA.balance.manorPrestige, current:Math.floor(p.prestige)
        }) },
      { id:'gold', met:p.gold >= cost.gold,
        text:FB.T('{money:gold} to pay (now {money:current})', {
          gold:cost.gold, current:p.gold
        }) }
    ];
  };

  /* What a petition for a settlement asks beside the later generation, read
     without meeting the lord. FB.rankElevationStatus stays the authority. */
  FB.baronyRequirements = function (state) {
    const p = state.player, B = FBDATA.balance;
    const lord = FB.getRole(state, 'lord', false);
    const standing = lord ? Math.round(FB.standingOf(state, { kind:'character', id:lord.id })) : 0;
    const cost = FB.rankElevationCost(state, p.tier, FB.station.next(p, state));
    const wait = rankElevationCooldownStatus(state, 'barony');
    const rows = [
      { id:'home', met:!p.travel, text:FB.T('At home, not travelling') },
      { id:'site', met:!!FB.baronyPetitionSite(state), text:FB.T('A settlement your count can grant') },
      { id:'prestige', met:p.prestige >= B.baronyPrestige,
        text:FB.T('At least {needed} prestige (now {current})', {
          needed:B.baronyPrestige, current:Math.floor(p.prestige)
        }) },
      { id:'patron', met:!!lord && standing >= B.baronyOpinion,
        text:FB.T('{needed} Standing with your lord (now {current})', {
          needed:B.baronyOpinion, current:standing
        }) },
      { id:'cost', met:!rankElevationShortage(state, cost), text:FB.T('Enough to pay the cost') }
    ];
    if (wait) rows.push({ id:'cooldown', met:false, text:wait });
    return rows;
  };

  function rankElevationAmount(values, tier) {
    const value = values && Number(values[tier]);
    return isFinite(value) ? Math.max(0, value) : 0;
  }

  /* A lord without land whose government leads from rank 3 to a county. */
  FB.landlessCountyRoute = function (state) {
    const rule = FB.risePaths.landless(state) ? FB.station.promotion(state.player, state) : null;
    return !!rule && rule.route === 'county';
  };

  FB.rankElevationCost = function (state, fromTier, toTier) {
    const B = FBDATA.balance || {};
    const from = FB.clamp(Math.floor(Number(fromTier) || 0), 0, 7);
    const to = FB.clamp(Math.floor(Number(toTier) || 0), 0, 7);
    const cost = { gold:0, prestige:0, piety:0 };
    // The manor and barony rules of a rise path keep their cost in every era.
    const step = state && state.player && state.player.tier === from ? FB.risePaths.step(state) : null;
    const ordinary = !!step && step.kinds.some(function (kind) { return kind !== 'standing'; });
    if (!ordinary && FB.station.usesStanding(from, state)) {
      let current = from;
      for (let step = 0; step < FB.station.bandCount && FB.station.above(to, current, state); step++) {
        const rule = FB.station.promotion(current, state);
        if (!rule || !rule.cost || rule.next === null || FB.station.above(rule.next, to, state)) break;
        cost.gold += rule.cost.gold;
        cost.prestige += rule.cost.prestige;
        cost.piety += rule.cost.piety;
        current = rule.next;
      }
      return cost;
    }
    for (let tier = 2; tier < FB.station.bandCount; tier++) {
      if (!FB.station.reaches(tier, 0, state) || !FB.station.above(tier, from, state) ||
          FB.station.above(tier, to, state)) continue;
      cost.gold += rankElevationAmount(B.rankElevationGoldByTier, tier);
      cost.prestige += rankElevationAmount(
        B.rankElevationPrestigeByTier, tier);
      cost.piety += rankElevationAmount(B.rankElevationPietyByTier, tier);
    }
    return cost;
  };

  FB.rankElevationCostText = function (cost) {
    cost = cost || { gold:0, prestige:0, piety:0 };
    return cost.piety
      ? FB.T('Cost: {money:gold}, {prestige} prestige, and {piety} piety.', {
        gold:cost.gold, prestige:cost.prestige, piety:cost.piety
      })
      : FB.T('Cost: {money:gold} and {prestige} prestige.', {
        gold:cost.gold, prestige:cost.prestige
      });
  };
  /* The same cost beside a label that already says it is one. */
  FB.rankElevationCostValue = function (cost) {
    cost = cost || {};
    const parts = [];
    if (cost.gold) parts.push(FB.T('{money:gold}', { gold:cost.gold }));
    if (cost.prestige) parts.push(FB.T('{prestige} prestige', { prestige:cost.prestige }));
    if (cost.piety) parts.push(FB.T('{piety} piety', { piety:cost.piety }));
    return parts.length ? parts.join(' · ') : FB.T('None');
  };

  FB.rankElevationBreakdown = function (state, fromTier, toTier) {
    const rows = [];
    const from = FB.clamp(Math.floor(Number(fromTier) || 0), 0, 7);
    const to = FB.clamp(Math.floor(Number(toTier) || 0), 0, 7);
    for (let tier = 2; tier < FB.station.bandCount; tier++) {
      if (!FB.station.reaches(tier, 0, state) || !FB.station.above(tier, from, state) ||
          FB.station.above(tier, to, state)) continue;
      rows.push({ tier:tier, name:FB.titleWordFor(state, tier),
        cost:FB.rankElevationCost(state, FB.station.previous(tier, state), tier) });
    }
    return rows.sort(function (a, b) {
      return FB.station.above(a, b, state) ? 1 : FB.station.above(b, a, state) ? -1 : 0;
    });
  };

  function rankElevationShortage(state, cost) {
    const p = state.player;
    if (p.gold < cost.gold) return FB.T(
      'This elevation requires {money:gold}; you have {money:current}.', {
        gold:cost.gold, current:p.gold
      });
    if (p.prestige < cost.prestige) return FB.T(
      'This elevation requires {prestige} prestige; you have {current}.', {
        prestige:cost.prestige, current:Math.round(p.prestige)
      });
    if (p.piety < cost.piety) return FB.T(
      'This elevation requires {piety} piety; you have {current}.', {
        piety:cost.piety, current:Math.round(p.piety)
      });
    return '';
  }

  function highestRankElevationTarget(state) {
    const p = state.player;
    if (!FB.station.rulesRealm(p, state) || FB.station.isImperial(p, state)) return null;
    const liege = p.liege && state.realms[p.liege];
    const duchyBlocked = !!(liege && liege.alive && !FB.realmRank.isRoyal(liege, state));
    let target = p.tier;
    if (FB.playerDuchy(state) && !duchyBlocked) target = FB.station.higherTier(target, FB.station.tierFor('isDuke', p, state) || target, state);
    if (FB.isPlayerSovereign(state) && FB.playerKingdom(state)) {
      target = FB.station.higherTier(target, FB.station.tierFor('isKing', p, state) || target, state);
    }
    if (FB.isPlayerSovereign(state) && FB.playerEmpire(state)) {
      target = FB.station.higherTier(target, FB.station.tierFor('isEmperor', p, state) || target, state);
    }
    return FB.station.above(target, p, state) ? target : null;
  }

  function rankElevationTitleData(state, targetTier) {
    let place = '';
    if (FB.station.isBaron(targetTier, state) || FB.station.isCount(targetTier, state) ||
        targetTier === 3 && FB.risePaths.step(state)) {
      const home = FB.world && FB.world.byId[state.player.provinceId];
      place = home ? home.name : state.player.provinceId;
    } else if (FB.station.isDuke(targetTier, state)) {
      const did = FB.playerDuchy(state);
      place = did && FBDATA.duchies[did] ? FBDATA.duchies[did].name : '';
    } else if (FB.station.isKing(targetTier, state)) {
      const kid = FB.playerKingdom(state);
      place = kid && FBDATA.kingdoms[kid] ? FBDATA.kingdoms[kid].name : '';
    } else if (FB.station.isEmperor(targetTier, state)) {
      const eid = FB.playerEmpire(state);
      place = eid && FBDATA.empires[eid] ? FBDATA.empires[eid].name : '';
    }
    return FB.rankTitleSnapshot(state, targetTier, place || null);
  }

  function rankElevationRouteVisible(player, route, state) {
    const rule = FB.station.promotion(player, state, route);
    return !!(rule && rule.route === route && FB.station.next(player, state) !== null);
  }

  function rankElevationActionId(route) {
    if (route === 'standing') return 'seek_station';
    if (route === 'manor') return 'declare_manor';
    if (route === 'barony') return 'petition_barony';
    if (route === 'county') return 'petition_liege';
    return route === 'higher' ? 'claim_higher_title' : null;
  }
  FB.rankElevationDeed = function (route) { return FB.deeds.action(rankElevationActionId(route)); };

  function rankElevationCooldownStatus(state, route) {
    const id = rankElevationActionId(route);
    const days = rankPetitionDays(route);
    const last = id && state.player.cooldowns && state.player.cooldowns[id];
    if (!days || last === undefined || state.turn - last >= days) return '';
    return FB.T('You may try again in {days} days.', {
      days:days - (state.turn - last)
    });
  }

  FB.rankElevationStatus = function (state, targetTier, options) {
    options = options || {};
    const p = state && state.player;
    if (!p) return {
      visible:false, eligible:false, ready:false,
      reason:FB.T('No household is available.'),
      cost:{ gold:0, prestige:0, piety:0 }
    };
    let route = options.route || '';
    const promotion = FB.station.promotion(p, state, route);
    if (!route) route = promotion && promotion.route || '';
    if (promotion && promotion.route === 'standing') {
      if (route !== 'standing') return { visible:false, eligible:false, ready:false,
        route:route, cost:{ gold:0, prestige:0, piety:0 }, reason:FB.T('Use the current station recognition routes.') };
      const standing = FB.standingElevationStatus(state, null, options.county, false, options.riseRoute);
      if (targetTier !== undefined && targetTier !== null && targetTier !== standing.targetTier) return null;
      return standing;
    }
    let expectedTarget = route === 'higher'
      ? (options.region ? null : highestRankElevationTarget(state))
      : promotion && promotion.route === route ? FB.station.next(p, state) : null;
    if (route === 'higher' && options.region) {
      const duchy = FBDATA.duchies[options.region], kingdom = FBDATA.kingdoms[options.region];
      const progress = duchy ? FB.duchyProgress(state, options.region) :
        kingdom ? FB.kingdomProgress(state, options.region) : null;
      const liege = p.liege && state.realms[p.liege];
      expectedTarget = FB.station.rulesRealm(p, state) && !FB.station.isImperial(p, state) && progress && progress.total && progress.have >= progress.need &&
        (duchy ? progress.titled && (!liege || !liege.alive || FB.realmRank.isRoyal(liege, state)) : FB.isPlayerSovereign(state))
        ? FB.station.tierFor(duchy ? 'isDuke' : 'isKing', p, state) : null;
    }
    const target = targetTier === undefined || targetTier === null
      ? (expectedTarget || (route === 'higher' && FB.station.rulesRealm(p, state) && !FB.station.isImperial(p, state)
        ? FB.station.next(p, state) : null))
      : Math.floor(Number(targetTier));
    let eligible = !!target && FB.station.above(target, p, state) && target === expectedTarget;
    const names = route === 'manor' || route === 'barony' ? FB.risePaths.names(state) : null;
    let reason = '';
    let site = null;
    let grantorId = null;
    if (p.travel) {
      eligible = false;
      reason = FB.T('Return home before seeking recognition at a new rank.');
    } else if (route === 'manor') {
      site = FB.manorSite(state);
      if (!FB.station.isFreeholder(p, state)) {
        eligible = false;
        reason = FB.T('Only a freeholder may declare a first {term:manor}.');
      } else if (!FB.freeholderEstablished(state)) {
        eligible = false;
        reason = names
          ? FB.T('An heir of a later generation must hold the rank of {from} before the household can become {to}.', {
            from:names[1], to:names[2] })
          : FB.T('An heir of a later generation must inherit your Freeholder standing before the household can seek Gentry recognition.');
      } else if (!adult(state)) {
        eligible = false;
        reason = adultDeedReason();
      } else if (!site) {
        eligible = false;
        reason = FB.T('You need {plots} plots together in one settlement.', {
          plots:FBDATA.balance.manorPlotRequirement
        });
      } else if (p.prestige < FBDATA.balance.manorPrestige) {
        eligible = false;
        reason = names
          ? FB.T('You need at least {needed} prestige to become {rank}.', {
            needed:FBDATA.balance.manorPrestige, rank:names[2] })
          : FB.T('You need at least {needed} prestige to declare a {term:manor}.', {
            needed:FBDATA.balance.manorPrestige
          });
      }
    } else if (route === 'barony') {
      site = FB.baronyPetitionSite(state);
      const lord = FB.getRole(state, 'lord', true);
      grantorId = lord && lord.id || null;
      const standing = lord
        ? FB.standingOf(state, { kind:'character', id:lord.id }) : 0;
      if (!FB.station.isGentry(p, state) || !FB.gentryEstablished(state)) {
        eligible = false;
        reason = names
          ? FB.T('An heir of a later generation must hold the rank of {from} before the household can become {to}.', {
            from:names[2], to:names[3] })
          : FB.T('Only an established gentle house may accept this barony.');
      } else if (!site) {
        eligible = false;
        reason = FB.T('Your count has no eligible settlement to grant. The county seat is protected.');
      } else if (p.prestige < FBDATA.balance.baronyPrestige) {
        eligible = false;
        reason = FB.T('You need at least {needed} prestige (now {current}).', {
          needed:FBDATA.balance.baronyPrestige,
          current:Math.round(p.prestige)
        });
      } else if (!lord || standing < FBDATA.balance.baronyOpinion) {
        eligible = false;
        reason = lord
          ? FB.T('You need at least {needed} Standing with your lord (now {current}).', {
            needed:FBDATA.balance.baronyOpinion,
            current:Math.round(standing)
          })
          : names ? FB.T('No current lord can grant this rank.') : FB.T('No current lord can grant this barony.');
      }
    } else if (route === 'county') {
      const candidates = FB.countyGrantCandidates(state);
      const candidate = options.county ? candidates.filter(function (q) { return q.provinceId === options.county; })[0] : candidates[0];
      grantorId = candidate && candidate.grantorId || null;
      site = candidate ? { provinceId:candidate.provinceId, settlement:0 } : null;
      const standing = grantorId ? FB.standingOf(state, FB.political.realmReference(grantorId)) : 0;
      if (!FB.landedBaron(state) && !FB.landlessCountyRoute(state) || !candidate) {
        eligible = false;
        reason = FB.T('No higher ruler can grant a county. Their seat, last personal county and {term:vassal.other}’ counties are protected.');
      } else if (FB.realmWars(state, 'player').length) {
        eligible = false;
        reason = FB.T('Finish your campaign before petitioning for a county.');
      } else if (standing < FBDATA.balance.countyOpinion) {
        eligible = false;
        reason = FB.T('You need {needed} Standing with the granting ruler (now {current}).', {
          needed:FBDATA.balance.countyOpinion,
          current:Math.round(standing)
        });
      } else if (p.prestige < FBDATA.balance.countyPrestige) {
        eligible = false;
        reason = FB.T('You need at least {needed} prestige (now {current}).', {
          needed:FBDATA.balance.countyPrestige,
          current:Math.round(p.prestige)
        });
      }
    } else if (route === 'higher' && !expectedTarget) {
      eligible = false;
      reason = FB.T('Your lands do not yet support a higher dignity.');
    }
    const cost = target
      ? FB.rankElevationCost(state, p.tier, target)
      : { gold:0, prestige:0, piety:0 };
    const cooldown = eligible ? rankElevationCooldownStatus(state, route) : '';
    const shortage = eligible && !cooldown
      ? rankElevationShortage(state, cost) : '';
    return {
      visible:rankElevationRouteVisible(p, route, state),
      eligible:eligible,
      ready:eligible && !cooldown && !shortage,
      reason:reason || cooldown || shortage,
      route:route,
      fromTier:p.tier,
      targetTier:target || null,
      region:options.region || null,
      titleData:route === 'county' && site ? FB.rankTitleSnapshot(state, 4, FB.world.byId[site.provinceId].name) :
        target && options.region && (FBDATA.duchies[options.region] || FBDATA.kingdoms[options.region])
        ? FB.rankTitleSnapshot(state, target,
          (FBDATA.duchies[options.region] || FBDATA.kingdoms[options.region]).name) :
        target ? rankElevationTitleData(state, target) : null,
      cost:cost,
      site:site,
      settlementGrant:route === 'barony' && site ? FB.settlementGrantQuote(state,
        site.provinceId, site.settlement, p.charId, FB.settlementCountyHolder(state, site.provinceId)) : null,
      liegeId:p.liege || null,
      grantorId:grantorId
    };
  };

  function rankElevationContext(state, status) {
    const ctx = {
      protagonistId:state.player.charId,
      route:status.route,
      region:status.region || null,
      fromTier:status.fromTier,
      targetTier:status.targetTier,
      titleData:status.titleData,
      goldCost:status.cost.gold,
      prestigeCost:status.cost.prestige,
      pietyCost:status.cost.piety,
      usesPiety:status.cost.piety ? 'yes' : 'other',
      liegeId:status.liegeId,
      grantorId:status.grantorId,
      settlementGrant:status.settlementGrant || null,
      grantChance:status.route === 'county' ? FB.countyPetitionChance(state, status.grantorId) :
        status.route === 'barony' && status.grantorId ? FB.baronyGrantChance(state, status.grantorId) : null,
      siteProvinceId:status.site ? status.site.provinceId : null,
      siteSettlement:status.site ? status.site.settlement : null,
      standingStamp:status.stamp || null
    };
    if (status.riseRoute) ctx.riseRoute = status.riseRoute;
    return ctx;
  }

  FB.rankElevationContextStatus = function (state, ctx) {
    if (!ctx || ctx.protagonistId !== state.player.charId ||
        ctx.fromTier !== state.player.tier ||
        ctx.liegeId !== (state.player.liege || null)) return null;
    const status = FB.rankElevationStatus(state, ctx.targetTier, {
      route:ctx.route, region:ctx.region || null, county:ctx.route === 'county' || ctx.route === 'standing' ? ctx.siteProvinceId : null,
      riseRoute:ctx.riseRoute
    });
    if (!status || !status.eligible || (status.stamp || null) !== (ctx.standingStamp || null) || status.cost.gold !== ctx.goldCost ||
        status.cost.prestige !== ctx.prestigeCost ||
        status.cost.piety !== ctx.pietyCost ||
        status.grantorId !== ctx.grantorId ||
        (status.route === 'barony' && FB.baronyGrantChance(state, status.grantorId) !== ctx.grantChance) ||
        (status.route === 'county' && FB.countyPetitionChance(state, status.grantorId) !== ctx.grantChance) ||
        JSON.stringify(status.settlementGrant || null) !== JSON.stringify(ctx.settlementGrant || null) ||
        (status.site ? status.site.provinceId : null) !== ctx.siteProvinceId ||
        (status.site ? status.site.settlement : null) !== ctx.siteSettlement ||
        JSON.stringify(status.titleData) !== JSON.stringify(ctx.titleData)) {
      return null;
    }
    return status;
  };

  FB.queueRankElevationOffer = function (state, route) {
    const status = FB.rankElevationStatus(state, null, { route:route });
    if (!status.eligible) return false;
    return FB.queueEvent(state, 'rank_elevation_offer',
      rankElevationContext(state, status));
  };

  FB.rankElevationContext = rankElevationContext;

  FB.claimRankElevation = function (state, ctx, options) {
    const status = FB.rankElevationContextStatus(state, ctx);
    if (!status || !status.ready) return false;
    const p = state.player, settles = !!status.riseRoute && status.reward === 'settlement';
    if (status.route === 'standing' && status.site && !settles && !FB.countyInvestiture(state,
      status.site.provinceId, status.grantorId, status.grantorId)) return false;
    if (status.route === 'county' && !FB.countyInvestiture(state, status.site.provinceId, status.grantorId, status.grantorId)) return false;
    if ((status.route === 'barony' || settles) &&
        !FB.confirmSettlementGrant(state, status.settlementGrant)) return false;
    if (status.route === 'county') FB.recordLiegeGrant(state);
    p.gold -= status.cost.gold;
    p.prestige -= status.cost.prestige;
    p.piety -= status.cost.piety;
    if (status.riseRoute) {
      if (status.reward && !settles) FB.risePaths.award(state, status.reward);
      if (!settles) FB.setPlayerTier(state, status.targetTier, { attachLiege:false });
    } else if (status.route === 'standing') {
      if (status.site && status.formId) FB.authoritySetGovernment(state, 'player', status.formId);
      FB.setPlayerTier(state, status.targetTier, { attachLiege:false });
      if (FB.station.rulesRealm(p, state)) FB.foundPlayerRealm(state);
    } else if (status.route === 'manor') {
      p.manor = {
        provinceId:status.site.provinceId,
        settlement:status.site.settlement
      };
      FB.setPlayerTier(state, 2);
    } else if (status.route === 'barony') {
      // Settlement and title were granted together before charging the reviewed costs.
    } else if (status.route === 'higher') {
      FB.setPlayerTier(state, status.targetTier, { attachLiege:false });
      FB.foundPlayerRealm(state);
      if (status.region) {
        state.realms.player.ambitionTitleRegion = status.region;
        FB.setRealmTitle(state, state.realms.player,
          FB.station.isDuke(status.targetTier, state) ? 'duchy' : 'kingdom', status.region);
      }
      if (FB.station.mayHoldCouncil(status.targetTier, state) && FB.councilEnsure) FB.councilEnsure(state);
    }
    const titleData = FB.titleSnapshot(state);
    if (FB.notePlayerStatus) FB.notePlayerStatus(state, titleData);
    if (state.peakTier === undefined || FB.station.above(p, state.peakTier, state)) {
      state.peakTier = p.tier;
      state.peakTitleData = titleData;
    }
    const params = {
      title:{ $title:titleData },
      gold:status.cost.gold,
      prestige:status.cost.prestige,
      piety:status.cost.piety
    };
    FB.news(state, status.cost.piety
      ? FB.msg('news.world.crown_claimed',
        '👑 The household commits {money:gold}, {prestige} prestige, and {piety} piety to be recognized as {title}.', params)
      : FB.msg('news.world.rank_claimed',
        '👑 The household commits {money:gold} and {prestige} prestige to be recognized as {title}.', params),
    { kind:'rank' });
    if (!(options && options.combinedResult)) FB.queueEvent(state, 'rank_elevation_result', {
      protagonistId:p.charId,
      titleData:titleData,
      usesPiety:status.cost.piety ? 'yes' : 'other'
    });
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return true;
  };

  function noteRankElevationAttempt(state, route) {
    const id = rankElevationActionId(route);
    if (!id) return;
    if (route === 'barony' || route === 'county') {
      state.player.cooldowns = state.player.cooldowns || {};
      state.player.cooldowns[id] = state.turn;
    }
    if (FB.noteDeedCompleted) FB.noteDeedCompleted(state, id);
  }

  function refuseRankElevation(state, status) {
    if (status.route === 'barony') {
      FB.news(state, FB.msg('news.action.barony_refused',
        'The lord smiles, promises nothing, and speaks of the weather.', {}));
      if (status.grantorId) {
        FB.adjustStanding(state, {
          kind:'character', id:status.grantorId
        }, -5, 'deed:petition_barony');
      }
    } else {
      FB.applyEffects(state, { prestige:-5 });
      if (status.grantorId) {
        FB.adjustStanding(state, {
          kind:'realm', id:status.grantorId
        }, -8, 'deed:petition_liege');
      }
      FB.news(state, FB.msg('news.action.county_title_refused',
        'The {term:liege} postpones the county petition, and the court takes note.', {}));
    }
    FB.queueEvent(state, 'rank_elevation_refused', {
      protagonistId:state.player.charId,
      route:status.route
    });
  }

  FB.attemptRankElevation = function (state, route, reviewedContext) {
    const status = reviewedContext ? FB.rankElevationContextStatus(state, reviewedContext) :
      FB.rankElevationStatus(state, null, { route:route });
    if (!status || status.route !== route) return { attempted:false, claimed:false, status:status };
    if (!status.ready) {
      return { attempted:false, claimed:false, status:status };
    }
    let accepted = true;
    if (route === 'barony') {
      accepted = FB.chance(FB.baronyGrantChance(state, status.grantorId));
    } else if (route === 'county') {
      accepted = FB.chance(FB.countyPetitionChance(state, status.grantorId));
    }
    if (!accepted) {
      noteRankElevationAttempt(state, route);
      refuseRankElevation(state, status);
      return { attempted:true, claimed:false, status:status };
    }
    const claimed = FB.claimRankElevation(
      state, rankElevationContext(state, status));
    if (!claimed) {
      return {
        attempted:false,
        claimed:false,
        status:FB.rankElevationStatus(state, null, { route:route })
      };
    }
    noteRankElevationAttempt(state, route);
    return { attempted:true, claimed:true, status:status };
  };

  FB.fns.rank_elevation_context_valid = function (state, ctx) {
    return !!FB.rankElevationContextStatus(state, ctx);
  };
  FB.fns.rank_elevation_offer = function (state) {
    return FB.queueRankElevationOffer(state, 'county');
  };
  FB.fns.rank_elevation_claim = function (state, ctx) {
    return FB.claimRankElevation(state, ctx);
  };
  FB.fns.liege_land_grant = function (state) {
    /* The ordinary Baron -> Count route is the paid county offer above.
       This handler belongs to the established Count+ land-petition event. */
    return FB.station.rulesRealm(state.player, state) && FB.grantByLiege(state);
  };

  FB.declareManor = function (state) {
    return FB.queueRankElevationOffer(state, 'manor');
  };


  /* ---- automation (the ⚙ Automation dialog): one purchase per season ----
     The cheapest choice. As for AI builders, a special building that only
     its holder matches is bought only when no other choice is affordable;
     FB.canBuildAt already refuses one that would be idle. A landmark stays
     the player's own decision. */
  FB.autoBuild = function (state) {
    // The cheapest choice of each rank: [ordinary or county-matched, holder-only].
    const best = [null, null];
    const steadyGold = FB.reliableGoldIncome(state);
    const demesneContext = FB.buildingDemesneContext(state);
    for (const pid of demesneContext.provinces) {
      if (FB.isProtected(state, 'autoBuildCounty', pid)) continue;
      const context = FB.buildingContext(state, pid, demesneContext);
      let county = null;
      for (let idx = 0; idx < context.visibleCount; idx++) {
        const options = FB.buildable(state, pid, idx, context);
        for (const id in FBDATA.buildings) for (const profileId of FB.buildingProfiles.ids(id)) {
          if (FB.canBuildAt(state,pid,idx,id,context,profileId)) options.push({id:id,profileId:profileId,
            def:FB.buildingProfiles.definition(id,profileId),cost:FB.buildCost(state,pid,id,undefined,profileId)});
        }
        for (const b of options) {
          if (b.def.landmark) continue;
          if (b.def.upkeep && steadyGold < b.def.upkeep) continue;
          const affinity = FBDATA.buildings[b.id] && FBDATA.buildings[b.id].affinity;
          const rank = affinity && !affinityCountyFits(state, affinity,
            county || (county = countyAffinityIdentity(state, pid))) ? 1 : 0;
          if (!best[rank] || b.cost < best[rank].b.cost) best[rank] = { b:b, pid:pid, idx:idx };
        }
      }
    }
    // keep a prudent reserve so upkeep and events never find an empty chest
    const pick = best.find(function (q) { return q && state.player.gold >= q.b.cost + 25; });
    if (!pick) return false;
    return FB.build(state, pick.pid, pick.idx, pick.b.id, pick.b.profileId);
  };

  /* ================= demesne buildings =================
     One of each PER SETTLEMENT of a province (settlements are derived and
     stable — FB.settlementsOf), raisable in ANY province the player holds.
     state.buildings maps province id ->
     [{ s: settlement index, id, devGranted?, ruined? }], so conquest takes
     them with the land. Bonuses keep summing demesne-wide. */
  FB.demesne = function (state) {
    const p = state.player;
    return (p.provs && p.provs.length) ? p.provs : [p.provinceId];
  };

  FB.homeProv = function (state) {
    return FB.demesne(state)[0];
  };

  // Residence is household scope, not authority over the county's works.
  FB.canManageCountyBuildings = function (state, pid) {
    return !!(state.player && FB.station.isLanded(state.player, state) &&
      ((state.holder && state.holder[pid]) || (state.owner && state.owner[pid])) === 'player');
  };

  FB.buildingCounties = function (state) {
    if (!state.player || !FB.station.isLanded(state.player, state)) return [];
    const counties = {};
    for (const site of FB.directSettlements(state)) counties[site.provinceId] = true;
    return Object.keys(counties).sort();
  };

  /* Building reads fan out through seasonal finance, population, markets,
     host composition, automation, and the county ledger. Retain one transient
     per-county aggregation until that county's list changes. Nothing here is
     serialized, and callers still receive the original canonical list (or a
     fresh legacy compatibility projection) from FB.builtIn. */
  let buildingIndexState = null;
  let buildingIndexStore = null;
  let buildingIndexByCounty = Object.create(null);
  const BUILDING_COUNT_BONUS_KEYS = {
    tax:1, upkeep:1, piety:1, levy:1, retinue:1, archers:1
  };
  const EMPTY_BUILDING_INDEX = {
    raw:null,
    length:0,
    list:[],
    all:Object.create(null),
    standing:Object.create(null),
    usable:Object.create(null),
    occupied:Object.create(null),
    constructionGroups:Object.create(null),
    bySettlement:Object.create(null),
    bonuses:Object.create(null),
    bonusCounts:Object.create(null),
    standingNonFort:0,
    standingTotal:0,
    visibleFloor:0
  };

  function buildingSettlementIndex(value) {
    const numeric = Number(value);
    return isFinite(numeric) && numeric >= 0 ? Math.floor(numeric) : 0;
  }

  function resetBuildingIndex() {
    buildingIndexState = null;
    buildingIndexStore = null;
    buildingIndexByCounty = Object.create(null);
  }

  FB.invalidateBuildingIndex = function (state, pid, militaryAlreadyInvalidated) {
    /* A lordship transaction has already notified military inputs through the
       world invalidator, with no intervening read. Ordinary building changes
       keep their own notification. */
    if (militaryAlreadyInvalidated !== true) {
      FB.militaryInputRevision = (FB.militaryInputRevision || 0) + 1;
    }
    const store = state && state.buildings || null;
    if (state && pid !== undefined && buildingIndexState === state &&
        buildingIndexStore === store) {
      delete buildingIndexByCounty[pid];
      return;
    }
    resetBuildingIndex();
  };

  function buildingIndexFor(state, pid) {
    const store = state && state.buildings || null;
    if (buildingIndexState !== state || buildingIndexStore !== store) {
      buildingIndexState = state;
      buildingIndexStore = store;
      buildingIndexByCounty = Object.create(null);
    }
    const raw = store && Array.isArray(store[pid]) ? store[pid] : null;
    const previous = buildingIndexByCounty[pid];
    const institutionKey = raw && raw.some(function (r) { return r && r.institutionBinding; })
      ? FB.buildingInstitutionCountyKey(state, pid, raw) : '';
    /* Array replacement and direct append/pop are common in compatibility
       code and test setup, so detect both without walking the records again. */
    const operationKey = raw && (raw.some(function (r) { return r && r.waterOperation; }) || FB.buildingSeasons.hasCounty(state,pid))
      ? FB.buildingOperations.countyKey(state, pid, raw) : '';
    /* Ruler and county affinity depends on the holder, its ruler and the
       county's residents. Only counties with such a building pay for the key.
       The index remembers whether it has one, so a cache hit does not read
       every record again. */
    const unchanged = !!previous && previous.raw === raw && previous.length === (raw ? raw.length : 0);
    let affinityKey = unchanged && previous.affinity
      ? FB.buildingOperations.affinityKey(state, pid, raw) : '';
    if (unchanged && previous.institutionKey === institutionKey && previous.operationKey === operationKey &&
        previous.affinityKey === affinityKey) return previous;

    if (!raw) {
      buildingIndexByCounty[pid] = EMPTY_BUILDING_INDEX;
      return EMPTY_BUILDING_INDEX;
    }

    const index = {
      raw:raw,
      institutionKey:institutionKey,
      operationKey:operationKey,
      affinityKey:affinityKey,
      length:raw.length,
      list:raw,
      all:Object.create(null),
      standing:Object.create(null),
      usable:Object.create(null),
      occupied:Object.create(null),
      constructionGroups:Object.create(null),
      bySettlement:Object.create(null),
      bonuses:Object.create(null),
      bonusCounts:Object.create(null),
      standingNonFort:0,
      standingTotal:0,
      visibleFloor:0,
      affinity:false
    };

    let legacy = false;
    for (let i = 0; i < raw.length; i++) {
      const entry = raw[i];
      if (typeof entry === 'string' || (entry && typeof entry === 'object' &&
          entry.s !== buildingSettlementIndex(entry.s))) {
        legacy = true;
        break;
      }
    }
    if (legacy) {
      index.list = raw.map(function (entry) {
        if (typeof entry === 'string') return { s:0, id:entry };
        if (!entry || typeof entry !== 'object' ||
            entry.s === buildingSettlementIndex(entry.s)) return entry;
        const copy = {};
        for (const key in entry) copy[key] = entry[key];
        copy.s = buildingSettlementIndex(entry.s);
        return copy;
      });
    }

    for (let i = 0; i < index.list.length; i++) {
      const entry = index.list[i];
      if (!entry || typeof entry !== 'object') continue;
      const id = entry.id;
      if (!id) continue;
      index.all[id] = (index.all[id] || 0) + 1;
      const settlement = buildingSettlementIndex(entry.s);
      const local = index.bySettlement[settlement] || (index.bySettlement[settlement] = {
        all:Object.create(null), standing:Object.create(null), bonuses:Object.create(null), bonusCounts:Object.create(null)
      });
      local.all[id] = (local.all[id] || 0) + 1;
      const siteKey = settlement + ':' + id;
      const group = FBDATA.buildings[id] && FBDATA.buildings[id].constructionGroup;
      // Ruins count too: a repaired one must be seen by the next key check.
      if (FBDATA.buildings[id] && FBDATA.buildings[id].affinity) index.affinity = true;
      if (!index.occupied[siteKey] && group) {
        index.constructionGroups[group.id] = (index.constructionGroups[group.id] || 0) + 1;
      }
      index.occupied[siteKey] = 1;
      if (entry.ruined) continue;
      index.visibleFloor = Math.max(index.visibleFloor, settlement + 1);
      local.standing[id] = (local.standing[id] || 0) + 1;
      index.standingTotal++;
      index.standing[id] = (index.standing[id] || 0) + 1;
      const fortification = FB.isFortificationBuilding(id);
      if (!fortification || (Number(entry.level) || 0) > 0) {
        index.usable[id] = (index.usable[id] || 0) + 1;
      }
      const def = FB.buildingOperations ? FB.buildingOperations.effects(state, pid, entry, id) : FBDATA.buildings[id];
      if (!fortification && !(def && def.fort)) index.standingNonFort++;
      if (!def || def.fort) continue;
      if (entry.institutionBinding && !FB.buildingInstitutionOperating(state, pid, entry)) continue;
      // Personal, so kept apart from the settlement's ordinary bonuses.
      if (def.affinityStatus && def.affinityStatus.ruler && def.rulerBonus) {
        (local.ruler || (local.ruler = Object.create(null)))[id] = def.rulerBonus;
      }
      // An active building's special effect; a dormant projection has none.
      if (def.special) (local.special || (local.special = Object.create(null)))[id] = def.special;
      for (const key in def) {
        const amount = def[key];
        if (typeof amount !== 'number' || !amount) continue;
        index.bonuses[key] = (index.bonuses[key] || 0) + amount;
        local.bonuses[key] = (local.bonuses[key] || 0) + amount;
        if (BUILDING_COUNT_BONUS_KEYS[key]) {
          const localCounts = local.bonusCounts[key] || (local.bonusCounts[key] = Object.create(null));
          localCounts[id] = (localCounts[id] || 0) + 1;
        }
        if (BUILDING_COUNT_BONUS_KEYS[key]) {
          const counts = index.bonusCounts[key] ||
            (index.bonusCounts[key] = Object.create(null));
          counts[id] = (counts[id] || 0) + 1;
        }
      }
    }
    if (index.affinity && !affinityKey) index.affinityKey = FB.buildingOperations.affinityKey(state, pid, raw);
    buildingIndexByCounty[pid] = index;
    return index;
  }

  FB.builtIn = function (state, pid) {
    const index = buildingIndexFor(state, pid);
    if (!index.raw) return [];
    if (index.list === index.raw) return index.raw;
    return index.list.slice();
  };

  function builtInForWrite(state, pid) {
    state.buildings = state.buildings || {};
    const list = state.buildings[pid] = state.buildings[pid] || [];
    for (let i = 0; i < list.length; i++) {
      if (typeof list[i] === 'string') list[i] = { s: 0, id: list[i] };
      else if (list[i] && typeof list[i] === 'object') {
        list[i].s = buildingSettlementIndex(list[i].s);
      }
    }
    return list;
  }

  FB.buildingCountIn = function (state, pid, id, includeRuins) {
    const index = buildingIndexFor(state, pid);
    return (includeRuins ? index.all[id] : index.standing[id]) || 0;
  };

  /* Physical occupancy is shared across holders and includes ruins. Reuse
     the county index rather than walking assets for every candidate/site. */
  FB.buildingConstructionGroupStatus = function (state, pid, id) {
    const def = FBDATA.buildings[id];
    const group = def && def.constructionGroup;
    const out = { ok:true, count:0, limit:null, remaining:null, reason:'' };
    if (!group) return out;
    out.limit = group.maxCounty;
    out.count = buildingIndexFor(state, pid).constructionGroups[group.id] || 0;
    out.remaining = Math.max(0, out.limit - out.count);
    out.ok = out.remaining > 0;
    if (!out.ok) out.reason = FB.T('This construction group is full in this county ({count}/{limit}, including ruins).', {
      count:out.count, limit:out.limit
    });
    return out;
  };

  FB.buildingCount = function (state, id, includeRuins) {
    let count = 0;
    if (FB.isFortificationBuilding(id) || (FBDATA.buildings[id] && FBDATA.buildings[id].fort)) {
      for (const pid of FB.realmHeldCounties(state, 'player')) count += FB.buildingCountIn(state, pid, id, includeRuins);
      return count;
    }
    for (const site of FB.directSettlements(state)) {
      const local = buildingIndexFor(state, site.provinceId).bySettlement[site.settlement];
      if (local) count += (includeRuins ? local.all[id] : local.standing[id]) || 0;
    }
    return count;
  };
  FB.hasBuilding = function (state, id) {
    if (FB.isFortificationBuilding(id)) return FB.realmHeldCounties(state, 'player').some(function (pid) {
      return FB.hasBuildingIn(state, pid, id);
    });
    return FB.buildingCount(state, id) > 0;
  };

  /* A standing building with this role anywhere in the player's demesne,
     read like FB.hasBuilding (events gate on it through buildingRoles). */
  FB.hasBuildingRole = function (state, role) {
    const table = FBDATA.buildings || {};
    for (const id in table) {
      if (Object.prototype.hasOwnProperty.call(table, id) &&
          FB.buildingRole(id) === role && FB.hasBuilding(state, id)) return true;
    }
    return false;
  };

  /* built in ONE province (walls guard the county they stand in) */
  FB.hasBuildingIn = function (state, pid, id) {
    return !!buildingIndexFor(state, pid).usable[id];
  };

  FB.buildingBonusIn = function (state, pid, key) {
    return buildingIndexFor(state, pid).bonuses[key] || 0;
  };

  FB.buildingBonusAt = function (state, pid, slot, key) {
    const local = buildingIndexFor(state, pid).bySettlement[slot];
    return local && local.bonuses[key] || 0;
  };
  FB.buildingEffectScope = function (key) {
    if (key === 'research') return 'national';
    if (['dev', 'pop', 'populationCapacity', 'populationFamineProtection',
      'populationCrisisProtection', 'migrationAttraction', 'communityFaithPressure'].indexOf(key) >= 0) return 'county';
    return 'local';
  };

  FB.standingBuildingCountIn = function (state, pid, includeForts) {
    const index = buildingIndexFor(state, pid);
    return includeForts ? index.standingTotal : index.standingNonFort;
  };

  FB.buildingBonusCounts = function (state, key, recruitmentRealm) {
    const out = Object.create(null);
    for (const site of FB.directSettlements(state)) {
      if (recruitmentRealm && FB.recruitmentCountyBlocked(state, recruitmentRealm, site.provinceId)) continue;
      const local = buildingIndexFor(state, site.provinceId).bySettlement[site.settlement];
      const counts = local && local.bonusCounts[key];
      if (counts) for (const id in counts) out[id] = (out[id] || 0) + counts[id];
    }
    return out;
  };
  FB.buildingBonus = function (state, key) {
    let sum = 0;
    for (const site of FB.directSettlements(state)) sum += FB.buildingBonusAt(state, site.provinceId, site.settlement, key);
    return sum;
  };

  /* Personal ruler bonuses of affinity buildings (FB.BUILDING_AFFINITY_BONUS).
     Without any such building in the catalogue no holdings are walked. */
  const RULER_BONUS_KEYS = FB.buildingRulerBonusKeys = Object.freeze({ piety:1, prestige:1, battle:1, edu:1, health:1 });
  function rulerBonusCatalogue() {
    const table = FBDATA.buildings || {};
    for (const id in table) {
      const affinity = table[id] && table[id].affinity;
      if (affinity && affinity.rulerBonus && Object.keys(affinity.rulerBonus).length) return true;
    }
    return false;
  }

  /* The active, holder-matching affinity buildings in the actor's own
     settlements (the player's when actor is omitted). Each building type
     counts once for its holder, however many copies stand. */
  FB.buildingRulerBonuses = function (state, actor) {
    const out = { piety:0, prestige:0, battle:0, edu:0, health:0 };
    if (!state || !rulerBonusCatalogue()) return out;
    const seen = Object.create(null);
    // Few counties hold such a building; the sites of the others are not listed.
    function pays(pid) {
      const sites = buildingIndexFor(state, pid).bySettlement;
      for (const slot in sites) if (sites[slot] && sites[slot].ruler) return true;
      return false;
    }
    for (const site of FB.directSettlements(state, actor, pays)) {
      const local = buildingIndexFor(state, site.provinceId).bySettlement[site.settlement];
      const rows = local && local.ruler;
      if (!rows) continue;
      for (const id in rows) {
        if (seen[id]) continue;
        seen[id] = true;
        for (const key in rows[id]) {
          if (Object.prototype.hasOwnProperty.call(RULER_BONUS_KEYS, key)) out[key] += Number(rows[id][key]) || 0;
        }
      }
    }
    return out;
  };

  /* Who keeps a seasonal ruler bonus outside the player's household (the
     player is paid through FB.holdingBonus). An AI ruler keeps prestige as
     the realm's station prestige and piety personally, as rank progression
     reads them; a baron keeps both personally. One key per person. */
  function rulerBonusPayee(state, holder) {
    if (!holder || !state.chars) return null;
    if (holder.kind !== 'character') {
      const realm = state.realms && state.realms[holder.id];
      if (holder.id === 'player' || !realm || !realm.alive) return null;
      const ruler = FB.realmRulerCharacterSnapshot(state, holder.id);
      return { key:ruler ? 'c:' + ruler.id : 'r:' + holder.id, realm:realm, character:ruler || null };
    }
    const c = state.chars[holder.id];
    if (!c || c.dead || c.id === state.player.charId) return null;
    const rid = FB.realmIdForRulerCharacter(state, c);
    const realm = rid && rid !== 'player' && state.realms[rid] && state.realms[rid].alive ? state.realms[rid] : null;
    return { key:'c:' + c.id, realm:realm, character:c };
  }

  /* Seasonal piety and prestige for AI rulers and barons. Walks only
     counties holding an affinity building; battle, education and health
     have no AI reader, so AI holders receive only these two parts. */
  FB.buildingRulerSeason = function (state) {
    if (!state || !state.buildings || !state.player || !rulerBonusCatalogue()) return;
    const paid = Object.create(null);
    for (const pid of Object.keys(state.buildings).sort()) {
      const raw = state.buildings[pid];
      if (!Array.isArray(raw) || !FB.buildingOperations.hasAffinity(raw)) continue;
      const index = buildingIndexFor(state, pid);
      for (const slot of Object.keys(index.bySettlement).sort(function (a, b) { return a - b; })) {
        const rows = index.bySettlement[slot].ruler;
        if (!rows) continue;
        const payee = rulerBonusPayee(state, FB.settlementHolder(state, pid, Number(slot)));
        if (!payee) continue;
        for (const id in rows) {
          if (paid[payee.key + ':' + id]) continue;
          paid[payee.key + ':' + id] = true;
          const bonus = rows[id];
          if (bonus.piety && payee.character) {
            payee.character.piety = (Number(payee.character.piety) || 0) + bonus.piety;
          }
          if (bonus.prestige && payee.realm) {
            payee.realm.stationPrestige = Math.max(0, Number(payee.realm.stationPrestige) || 0) + bonus.prestige;
          } else if (bonus.prestige && payee.character) {
            payee.character.prestige = (Number(payee.character.prestige) || 0) + bonus.prestige;
          }
        }
      }
    }
  };

  /* ================= special effects of buildings =================
     A building's optional special field (FB.buildingSpecialFaults) works only
     while the building stands and is active: the building index lists each
     settlement's active specials and a dormant projection has none, so idle,
     ruined and otherwise dormant buildings give nothing. Each building type
     counts once for its holder, however many copies stand. Without a special
     of the kind in the catalogue nothing is walked. */
  const GATHERING_EVENT = 'building_gathering';
  function specialCatalogue(kind) {
    const table = FBDATA.buildings || {};
    for (const id in table) {
      const special = table[id] && table[id].special;
      if (special && special.kind === kind) return true;
    }
    return false;
  }
  function specialRecord(entry, kind) {
    const def = FBDATA.buildings[typeof entry === 'string' ? entry : entry && entry.id];
    return !!(def && def.special && def.special.kind === kind && (typeof entry === 'string' || !entry.ruined));
  }

  /* The active specials of one kind in the actor's own settlements (the
     player's when actor is omitted), one row per building type. skip(pid)
     leaves a county out before its copy can count. */
  FB.buildingSpecials = function (state, actor, kind, skip) {
    const out = [];
    if (!state || !state.buildings || !specialCatalogue(kind)) return out;
    const seen = Object.create(null);
    for (const site of FB.directSettlements(state, actor)) {
      if (skip && skip(site.provinceId)) continue;
      const local = buildingIndexFor(state, site.provinceId).bySettlement[site.settlement];
      const rows = local && local.special;
      if (!rows) continue;
      for (const id of Object.keys(rows).sort()) {
        if (seen[id] || rows[id].kind !== kind) continue;
        seen[id] = true;
        out.push({ buildingId:id, provinceId:site.provinceId, settlement:site.settlement, special:rows[id] });
      }
    }
    return out;
  };

  /* Every active special of one kind in the world, by county and settlement.
     Only counties holding a standing copy are indexed. */
  FB.buildingSpecialSites = function (state, kind) {
    const out = [];
    if (!state || !state.buildings || !specialCatalogue(kind)) return out;
    for (const pid of Object.keys(state.buildings).sort()) {
      const raw = state.buildings[pid];
      if (!Array.isArray(raw) || !raw.some(function (r) { return specialRecord(r, kind); })) continue;
      const bySettlement = buildingIndexFor(state, pid).bySettlement;
      for (const slot of Object.keys(bySettlement).sort(function (a, b) { return a - b; })) {
        const rows = bySettlement[slot].special;
        if (!rows) continue;
        for (const id of Object.keys(rows).sort()) {
          if (rows[id].kind === kind) out.push({ buildingId:id, provinceId:pid, settlement:Number(slot), special:rows[id] });
        }
      }
    }
    return out;
  };

  /* unit: men of an existing unhired class for the realm's host. The class
     keeps its own era and technology rules, and a county the realm cannot
     recruit from adds nobody. Barons raise no host of their own. */
  FB.buildingSpecialUnits = function (state, realmId) {
    const rid = realmId || 'player', out = [];
    const rows = FB.buildingSpecials(state, rid, 'unit', function (pid) {
      return !!(FB.recruitmentCountyBlocked && FB.recruitmentCountyBlocked(state, rid, pid));
    });
    for (const row of rows) {
      const classId = row.special.unitClass, def = (FBDATA.unitClasses || {})[classId];
      if (!def || def.hired || !FB.unitClassEraAllowed(state, classId) ||
          def.requiresTech && !FB.techRequirementMet(state, def.requiresTech, rid)) continue;
      out.push({ buildingId:row.buildingId, provinceId:row.provinceId, settlement:row.settlement,
        unitClass:classId, men:row.special.men });
    }
    return out;
  };

  /* school: the household's children gain the active schools' education
     chance through FB.holdingBonus, at most one school's limit in all. */
  FB.buildingSchoolEducation = function (state) {
    let sum = 0;
    for (const row of FB.buildingSpecials(state, undefined, 'school')) sum += Number(row.special.edu) || 0;
    return Math.min(FB.BUILDING_SPECIAL_LIMITS.school.edu, sum);
  };

  /* Who receives a special's gold, prestige and piety at a settlement. The
     household is one payee whether it holds as a realm or in person. */
  function specialPayee(state, holder) {
    if (!holder || !state.player) return null;
    if (holder.kind === 'realm' && holder.id === 'player' ||
        holder.kind === 'character' && holder.id === state.player.charId) {
      return { key:'player', player:true, holder:holder, realm:null, character:null };
    }
    const payee = rulerBonusPayee(state, holder);
    return payee ? { key:payee.key, player:false, holder:holder, realm:payee.realm, character:payee.character } : null;
  }
  function creditSpecialGold(state, payee, amount) {
    if (!(amount > 0)) return 0;
    if (payee.player) {
      if (payee.holder.kind === 'realm' && FB.treasurySeparated && FB.treasurySeparated(state, 'player')) {
        return FB.treasuryCredit(state, 'player', amount) ? amount : 0;
      }
      state.player.gold = (Number(state.player.gold) || 0) + amount;
      return amount;
    }
    if (payee.holder.kind === 'realm') return FB.treasuryCredit && FB.treasuryCredit(state, payee.holder.id, amount) ? amount : 0;
    return FB.creditBaronyAccount && FB.creditBaronyAccount(state, payee.holder.id, amount) ? amount : 0;
  }

  /* pilgrimage: every living realm of a listed faith sends visitors, and each
     building type pays its holder goldPerVisitor for each, at most goldCap
     a season. cache shares one count per faith list within a pass. */
  FB.buildingPilgrimVisitors = function (state, faiths, cache) {
    const key = faiths.join(',');
    if (cache && cache[key] !== undefined) return cache[key];
    let count = 0;
    for (const rid of Object.keys(state.realms || {})) {
      const realm = state.realms[rid];
      const faith = realm && realm.alive ? FB.realmReligionId(state, rid) : null;
      if (faith && faiths.some(function (id) { return FB.faithIsA(faith, id, state); })) count++;
    }
    if (cache) cache[key] = count;
    return count;
  };
  function pilgrimIncome(state, special, cache) {
    const visitors = FB.buildingPilgrimVisitors(state, special.faiths, cache);
    return { visitors:visitors,
      gold:Math.min(special.goldCap, Math.round(visitors * special.goldPerVisitor * 100) / 100) };
  }
  /* What the household's own pilgrimage buildings bring next season, for its
     breakdowns. A public crown's treasury, not the purse, receives a realm's. */
  FB.buildingPilgrimIncome = function (state) {
    const out = [], cache = Object.create(null);
    for (const row of FB.buildingSpecials(state, undefined, 'pilgrimage')) {
      const holder = FB.settlementHolder(state, row.provinceId, row.settlement);
      const income = pilgrimIncome(state, row.special, cache);
      out.push({ buildingId:row.buildingId, provinceId:row.provinceId, settlement:row.settlement,
        visitors:income.visitors, gold:income.gold,
        publicTreasury:!!(holder && holder.kind === 'realm' && FB.treasurySeparated && FB.treasurySeparated(state, 'player')) });
    }
    return out;
  };

  /* gathering: once a year the household is offered the building's own event;
     an AI ruler or baron takes the first choice that costs no gold. */
  function gatheringAffordable(state, choice) {
    return !(choice.gold < 0) || (Number(state.player.gold) || 0) >= -choice.gold;
  }
  function gatheringLedger(state) {
    const ledger = state.player.buildingGatherings;
    return ledger && typeof ledger === 'object' && !Array.isArray(ledger) ? ledger : null;
  }
  // The exact queued offer, still active, still the household's and not yet taken this year.
  function gatheringContext(state, ctx) {
    const id = ctx && ctx.gatheringBuildingId;
    if (!state || !state.player || typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(FBDATA.buildings, id)) return null;
    const def = FBDATA.buildings[id], special = def && def.special;
    const pid = ctx.gatheringProvinceId, slot = ctx.gatheringSettlement, ledger = gatheringLedger(state);
    if (!special || special.kind !== 'gathering' || ctx.gatheringYear !== state.date.year ||
        ledger && ledger[id] === state.date.year || typeof pid !== 'string' || !FB.world.byId[pid] ||
        !Number.isSafeInteger(slot) || slot < 0) return null;
    const local = buildingIndexFor(state, pid).bySettlement[slot];
    if (!local || !local.special || !local.special[id]) return null;
    const payee = specialPayee(state, FB.settlementHolder(state, pid, slot));
    return payee && payee.player ? { buildingId:id, def:def, special:special, provinceId:pid, settlement:slot } : null;
  }
  function offerGathering(state, row) {
    const queued = (state.eventQueue || []).some(function (item) {
      return item && item.id === GATHERING_EVENT && item.ctx && item.ctx.gatheringBuildingId === row.buildingId &&
        item.ctx.gatheringYear === state.date.year;
    });
    const ledger = gatheringLedger(state);
    if (queued || ledger && ledger[row.buildingId] === state.date.year) return null;
    return FB.queueEvent(state, GATHERING_EVENT, { gatheringBuildingId:row.buildingId,
      gatheringProvinceId:row.provinceId, gatheringSettlement:row.settlement, gatheringYear:state.date.year });
  }
  FB.buildingGatheringYear = function (state, observe) {
    if (!state || !state.buildings || !state.player) return;
    const offered = Object.create(null);
    for (const row of FB.buildingSpecialSites(state, 'gathering')) {
      const payee = specialPayee(state, FB.settlementHolder(state, row.provinceId, row.settlement));
      if (!payee || offered[payee.key + ':' + row.buildingId]) continue;
      offered[payee.key + ':' + row.buildingId] = true;
      if (payee.player) {
        if (!observe) offerGathering(state, row);
        continue;
      }
      const choice = row.special.choices.filter(function (c) { return !(c.gold < 0); })[0];
      if (!choice) continue;
      creditSpecialGold(state, payee, choice.gold || 0);
      if (choice.piety && payee.character) payee.character.piety = (Number(payee.character.piety) || 0) + choice.piety;
      if (choice.prestige && payee.realm) {
        payee.realm.stationPrestige = Math.max(0, (Number(payee.realm.stationPrestige) || 0) + choice.prestige);
      } else if (choice.prestige && payee.character) {
        payee.character.prestige = (Number(payee.character.prestige) || 0) + choice.prestige;
      }
    }
  };

  /* Each season: pilgrimage income for every holder, each building type once
     per payee; on a new year also the gatherings. */
  FB.buildingSpecialSeason = function (state, newYear, observe) {
    if (!state || !state.buildings || !state.player) return;
    const paid = Object.create(null), cache = Object.create(null);
    for (const row of FB.buildingSpecialSites(state, 'pilgrimage')) {
      const payee = specialPayee(state, FB.settlementHolder(state, row.provinceId, row.settlement));
      if (!payee || paid[payee.key + ':' + row.buildingId]) continue;
      paid[payee.key + ':' + row.buildingId] = true;
      creditSpecialGold(state, payee, pilgrimIncome(state, row.special, cache).gold);
    }
    if (newYear) FB.buildingGatheringYear(state, observe);
  };

  /* The gathering event (data/events_works_technology.js) renders its title,
     text and choice labels from the building's own data, and each choice
     applies that data's gold, prestige and piety to the household once. */
  FB.buildingGatheringOptionStatus = function (state, option, ctx) {
    const custom = option && option.effects && option.effects.custom;
    const match = typeof custom === 'string' && /^building_gathering_([0-2])$/.exec(custom);
    const g = match ? gatheringContext(state, ctx) : null;
    const choice = g && g.special.choices[Number(match[1])];
    if (!choice) return { visible:false, ready:false, techLocked:false, requiredTech:[], missingTech:[] };
    const ready = gatheringAffordable(state, choice);
    return { visible:true, ready:ready, techLocked:false, requiredTech:[], missingTech:[],
      reason:ready ? '' : FB.T('Requires {money:cost}.', { cost:-choice.gold }) };
  };
  function gatheringImpacts(gold, prestige, piety, resolved) {
    const out = [];
    [['gold', gold], ['prestige', prestige], ['piety', piety]].forEach(function (row) {
      if (!row[1]) return;
      const record = { type:row[0], amount:row[1] };
      if (resolved) record.resolved = true;
      out.push(record);
    });
    return out;
  }
  FB.fns = FB.fns || {};
  FB.eventImpactAdapters = FB.eventImpactAdapters || {};
  FB.fns.building_gathering_valid = function (state, ctx) { return !!gatheringContext(state, ctx); };
  [0, 1, 2].forEach(function (index) {
    const id = 'building_gathering_' + index;
    FB.fns[id] = function (state, ctx) {
      const g = gatheringContext(state, ctx), choice = g && g.special.choices[index];
      if (!choice || !gatheringAffordable(state, choice)) return false;
      const p = state.player;
      const ledger = gatheringLedger(state) || (p.buildingGatherings = {});
      ledger[g.buildingId] = state.date.year;
      if (choice.gold) p.gold = (Number(p.gold) || 0) + choice.gold;
      if (choice.prestige) p.prestige = (Number(p.prestige) || 0) + choice.prestige;
      if (choice.piety) p.piety = (Number(p.piety) || 0) + choice.piety;
      return true;
    };
    FB.eventImpactAdapters[id] = {
      preview:function (state, ctx) {
        const g = gatheringContext(state, ctx), choice = g && g.special.choices[index];
        return choice ? gatheringImpacts(choice.gold || 0, choice.prestige || 0, choice.piety || 0, false) : [];
      },
      capture:function (state) {
        const p = state.player;
        return { gold:Number(p.gold) || 0, prestige:Number(p.prestige) || 0, piety:Number(p.piety) || 0 };
      },
      report:function (state, before) {
        if (!before) return [];
        const p = state.player;
        return gatheringImpacts((Number(p.gold) || 0) - before.gold, (Number(p.prestige) || 0) - before.prestige,
          (Number(p.piety) || 0) - before.piety, true);
      }
    };
  });
  const gatheringTextParams = FB.textParams;
  FB.textParams = function (state, viewer, source, ctx, semantic) {
    const out = gatheringTextParams(state, viewer, source, ctx, semantic);
    const id = state && ctx && ctx.gatheringBuildingId;
    const def = typeof id === 'string' && Object.prototype.hasOwnProperty.call(FBDATA.buildings, id) ? FBDATA.buildings[id] : null;
    const special = def && def.special;
    if (!special || special.kind !== 'gathering') return out;
    function text(path) {
      return semantic ? { $data:'building', id:id, path:path }
        : FB.dataText(state, viewer || state.player.charId, 'building', id, def, path, {});
    }
    out.gatheringBuilding = text('name');
    out.gatheringTitle = text('special.title');
    out.gatheringText = text('special.text');
    for (let i = 0; i < 3; i++) out['gatheringChoice' + i] = special.choices[i] ? text('special.choices.' + i + '.label') : '';
    return out;
  };
  FB.buildingDemesneContext = function (state) {
    const provinces = FB.buildingCounties(state), standing = Object.create(null), byProvince = Object.create(null);
    for (const site of FB.directSettlements(state)) {
      byProvince[site.provinceId] = 1;
      const local = buildingIndexFor(state, site.provinceId).bySettlement[site.settlement];
      if (local) for (const id in local.standing) standing[id] = (standing[id] || 0) + local.standing[id];
    }
    return { state:state, store:state.buildings || null, revision:FB.militaryInputRevision, provinces:provinces, byProvince:byProvince, standing:standing };
  };

  FB.buildingContext = function (state, pid, demesneContext) {
    if (!demesneContext || demesneContext.state !== state ||
        demesneContext.store !== (state.buildings || null) ||
        demesneContext.revision !== FB.militaryInputRevision) {
      demesneContext = null;
    }
    const index = buildingIndexFor(state, pid);
    return {
      state:state,
      pid:pid,
      revision:FB.militaryInputRevision,
      index:index,
      visibleCount:FB.settlementVisibleCount(state, pid, index.visibleFloor),
      held:FB.buildingCounties(state).indexOf(pid) >= 0,
      demesne:demesneContext
    };
  };

  function buildingContextDemesneCount(state, context, id) {
    if (!context.demesne) context.demesne = FB.buildingDemesneContext(state);
    return context.demesne.standing[id] || 0;
  }

  /* copies of the same building beyond the first in the same county cost
     cost × buildingRepeatCostGrowth^(copies standing) — the price climbs
     instead of the bonus shrinking */
  FB.buildCost = function (state, pid, id, realmId, profileId) {
    return buildingCost(state, pid, id, realmId,
      landmarkCopies(id, FB.buildingCountIn(state, pid, id, true)), 1, profileId);
  };

  // A landmark is one of a kind, so no copy of it raises a repeat price.
  function landmarkCopies(id, copies) {
    return FBDATA.buildings[id] && FBDATA.buildings[id].landmark ? 0 : copies;
  }

  /* The single Chronicle line for a completed landmark: the player's own, or
     one naming the AI realm or private lord who raised it. */
  function landmarkCompletedNews(state, pid, idx, id, builder) {
    const st = FB.settlementsOf ? FB.settlementsOf(state, pid)[idx] : null;
    const province = FB.world.byId[pid].name;
    const params = { building:FB.dataParam('building', id), settlement:st ? st.name : province, province:province };
    if (builder === null) {
      FB.news(state, FB.msg('news.action.landmark_completed',
        '🏛 The landmark {building} is completed in {settlement}, {province}.', params));
      return;
    }
    params.builder = builder;
    FB.news(state, FB.msg('news.world.landmark_completed',
      '🏛 {builder} completes the landmark {building} in {settlement}, {province}.', params));
  }

  function buildingCost(state, pid, id, realmId, copies, multiplier, profileId) {
    const def = FB.buildingProfiles.definition(id, profileId);
    if (!def || def.fort) return 0;
    let c = def.cost * multiplier * Math.pow(FBDATA.balance.buildingRepeatCostGrowth || 1.5, copies) *
      Math.max(0, FB.techCostFactor(state, 'build', realmId) -
        (!realmId && FB.councilBonus ? FB.councilBonus(state, 'build') : 0));
    c *= Math.max(0, 1 +
      (FB.modBonus ? FB.modBonus(state, 'buildingCost', pid) : 0));
    if (!realmId && state.player.flags.mason_visit) c *= 0.75;
    return FB.marketCostQuote ? FB.marketCostQuote(state, c,
      def.marketBasket, pid, 'up') : Math.round(c);
  }

  FB.canBuildAt = function (state, pid, idx, id, context, profileId) {
    const def = FB.buildingProfiles.definition(id, profileId);
    const pr = FB.world.byId[pid];
    context = context && context.state === state && context.pid === pid &&
      context.revision === FB.militaryInputRevision && context.index === buildingIndexFor(state, pid)
      ? context : FB.buildingContext(state, pid);
    if (!def || def.fort || typeof idx !== 'number' || !isFinite(idx) ||
        Math.floor(idx) !== idx || !FB.settlementConstructionAuthority(state, pid, idx).direct ||
        idx < 0 || idx >= context.visibleCount) return false;
    if (!FB.buildingApplicabilityStatus(state, pid, id).ready) return false;
    // A landmark's county, site, single copy, rank and both matches.
    if (def.landmark && !FB.buildingLandmarkStatus(state, pid, idx, id, undefined, def).ready) return false;
    // New construction needs a matching holder or county; repair does not.
    if (def.affinity && !FB.buildingAffinityStatus(state, pid, idx, id, def).constructable) return false;
    if (profileId != null && !FB.buildingProfiles.status(state, pid, idx, id, profileId).ready) return false;
    if (!FB.buildingInstitutionStatus(state, pid, idx, id, undefined, null, def).allowed) return false;
    if (!FB.buildingOperations.constructionReady(state, pid, idx, id, FB.settlementActor(state), profileId)) return false;
    if (!FB.production.industrialConstructionReady(state,pid,idx,id,FB.settlementActor(state),profileId)) return false;
    if (def.requiresTech && !FB.techRequirementMet(state, def.requiresTech)) return false;
    if (context.index.occupied[(idx | 0) + ':' + id]) return false;
    if (def.devMin && (state.dev[pid] || 1) < def.devMin) return false;
    if (def.coastal && (!pr || !pr.coastal)) return false;
    if (def.terrains && (!pr || def.terrains.indexOf(pr.terrain) < 0)) return false;
    if (def.homeOnly && FB.homeProv(state) !== pid) return false;
    if (def.maxCounty && FB.buildingCountIn(state, pid, id, false) >= def.maxCounty) return false;
    if (!FB.buildingConstructionGroupStatus(state, pid, id).ok) return false;
    if (def.maxDemesne &&
        buildingContextDemesneCount(state, context, id) >= def.maxDemesne) return false;
    return true;
  };

  /* Every condition must hold and none depends on another, so their order
     does not change the answer. The county, the works already standing and the known
     techniques rule most works out before anyone asks who holds the site. */
  FB.aiCanBuildAt = function (state, rid, pid, idx, id, profileId) {
    const def = FB.buildingProfiles.definition(id, profileId);
    const pr = FB.world && FB.world.byId ? FB.world.byId[pid] : null;
    if (!def || def.fort || !pr || pr.wasteland) return false;
    const dev = (state.dev && state.dev[pid]) || 1;
    if (def.devMin && dev < def.devMin) return false;
    if (def.coastal && !pr.coastal) return false;
    if (def.terrains && def.terrains.indexOf(pr.terrain) < 0) return false;
    const done = FB.builtIn(state, pid);
    for (let i = 0; i < done.length; i++) {
      if (done[i].id === id && done[i].s === idx) return false;
    }
    if (def.maxCounty && FB.buildingCountIn(state, pid, id, false) >= def.maxCounty) return false;
    if (!FB.buildingConstructionGroupStatus(state, pid, id).ok) return false;
    const actor = FB.settlementActor(state, rid);
    if (def.homeOnly && (actor.kind !== 'realm' || !state.realms[actor.id] || state.realms[actor.id].capital !== pid)) return false;
    const techRealm = actor.kind === 'realm' ? actor.id : FB.settlementCountyHolder(state, pid);
    if (def.requiresTech && FB.techRequirementMet &&
        !FB.techRequirementMet(state, def.requiresTech, techRealm)) return false;
    if (!FB.settlementConstructionAuthority(state, pid, idx, actor).direct) return false;
    const sts = FB.settlementsOf ? FB.settlementsOf(state, pid) : [];
    if (!sts[idx]) return false;
    if (!FB.buildingApplicabilityStatus(state, pid, id, actor).ready) return false;
    if (def.landmark && !FB.buildingLandmarkStatus(state, pid, idx, id, rid, def).ready) return false;
    if (def.affinity && !FB.buildingAffinityStatus(state, pid, idx, id, def).constructable) return false;
    if (profileId != null && !FB.buildingProfiles.status(state, pid, idx, id, profileId, rid).ready) return false;
    if (!FB.buildingInstitutionStatus(state, pid, idx, id, rid, null, def).allowed) return false;
    if (!FB.buildingOperations.constructionReady(state, pid, idx, id, actor, profileId)) return false;
    if (!FB.production.industrialConstructionReady(state,pid,idx,id,actor,profileId)) return false;
    if (def.maxDemesne) {
      let copies = 0;
      for (const site of FB.directSettlements(state, actor)) {
        const local = buildingIndexFor(state, site.provinceId).bySettlement[site.settlement];
        copies += local && local.standing[id] || 0;
      }
      if (copies >= def.maxDemesne) return false;
    }
    return true;
  };

  FB.buildBarony = function (state, cid, pid, idx, id, profileId) {
    const actor = { kind:'character', id:cid }, def = FB.buildingProfiles.definition(id, profileId);
    if (cid === state.player.charId || !def || !FB.aiCanBuildAt(state, actor, pid, idx, id, profileId)) return false;
    const cost = FB.buildCost(state, pid, id, FB.settlementCountyHolder(state, pid), profileId);
    const institutional = FB.buildingInstitutionStatus(state, pid, idx, id, actor, null, def);
    if (!institutional.allowed) return false;
    if (!FB.spendBaronyConstruction(state, cid, cost, def.upkeep || 0)) return false;
    const record = { s:idx, id:id };
    FB.buildingProfiles.attach(record, profileId);
    if (institutional.binding) record.institutionBinding = institutional.binding;
    FB.buildingOperations.bind(state, pid, record);
    builtInForWrite(state, pid).push(record);
    FB.invalidateBuildingIndex(state, pid);
    if (def.dev) record.devGranted = FB.changeCountyDevelopment(state, pid, def.dev, 'building');
    if (FB.reconcileSettlementCommunities) FB.reconcileSettlementCommunities(state, pid);
    if (def.landmark) landmarkCompletedNews(state, pid, idx, id, FB.fullName(state.chars[cid]));
    return true;
  };

  FB.buildRealm = function (state, rid, pid, idx, id, reserve, profileId) {
    const def = FB.buildingProfiles.definition(id, profileId);
    if (rid === 'player' || !state.treasuryAccounting || !def || !FB.aiCanBuildAt(state, rid, pid, idx, id, profileId)) return false;
    const institutional = FB.buildingInstitutionStatus(state, pid, idx, id, rid, null, def);
    if (!institutional.allowed) return false;
    const cost = FB.buildCost(state, pid, id, rid, profileId);
    const reserves = FB.treasuryConstructionReserves(state);
    if (!reserves || reserves[rid] === undefined) return false;
    const floor = reserves[rid] + (def.upkeep || 0) * (FBDATA.balance.realmReserveSeasons || 2);
    reserve = reserve === undefined ? floor : Math.max(floor, reserve);
    if (!FB.treasurySpendOptional(state, rid, cost, reserve)) return false;
    const entry = { s:idx, id:id };
    FB.buildingProfiles.attach(entry, profileId);
    if (institutional.binding) entry.institutionBinding = institutional.binding;
    FB.buildingOperations.bind(state, pid, entry);
    builtInForWrite(state, pid).push(entry);
    FB.invalidateBuildingIndex(state, pid);
    if (def.dev) entry.devGranted = FB.changeCountyDevelopment(state, pid, def.dev, 'ai_construction');
    if (FB.reconcileSettlementCommunities) FB.reconcileSettlementCommunities(state, pid);
    if (def.landmark) {
      // The year spaces the realm's next landmark (aiLandmarksYear below).
      state.realms[rid].landmarkYear = state.date.year;
      landmarkCompletedNews(state, pid, idx, id, FB.realmNameParam(state, rid));
    }
    return true;
  };

  /* ================= AI construction that fits =================
     A special building (one with affinity) works only while its holder or
     the county's main residents match. AI realms, barons and the player's
     automation raise one only where FB.aiCanBuildAt or FB.canBuildAt finds
     a match, so none of them builds an idle one. Where only the holder
     matches, the building idles under a successor of another culture and
     faith, so that choice ranks after every other candidate; the order among
     the rest is unchanged. These helpers read the identities that
     FB.buildingAffinityStatus reads and draw no numbers; the shared gates
     stay the authority. Engine code names no building, culture or faith. */
  // The order of a special building that declares no aiBuildOrder, as the baron builder's default.
  const AI_AFFINITY_BUILD_ORDER = 100;
  // An AI realm raises a landmark from Duke (station tier 5) upward, once in this many years.
  const AI_LANDMARK_TIER = 5;
  const AI_LANDMARK_YEARS = 20;

  function affinityListed(state, list, id, isA) {
    return !!id && Array.isArray(list) && list.some(function (v) { return isA(id, v, state); });
  }
  // The county matches only when its main residents fit every listed kind.
  function affinityCountyFits(state, affinity, county) {
    return (!affinity.cultures || affinityListed(state, affinity.cultures, county.culture, FB.cultureIsA)) &&
      (!affinity.faiths || affinityListed(state, affinity.faiths, county.faith, FB.faithIsA));
  }
  // A holder matches on any listed culture or faith.
  function affinityHolderFits(state, affinity, who) {
    return !!who && (affinityListed(state, affinity.cultures, who.culture, FB.cultureIsA) ||
      affinityListed(state, affinity.faiths, who.faith, FB.faithIsA));
  }
  function countyAffinityIdentity(state, pid) {
    return { culture:FB.countyCulture(state, pid) || null, faith:FB.countyReligion(state, pid) || null };
  }
  // An AI realm's own settlements are held by its living ruler, or else by its recorded identity.
  function realmAffinityIdentity(state, rid) {
    const realm = state.realms && state.realms[rid], c = FB.realmRulerCharacterSnapshot(state, rid);
    if (c && !c.dead) return { culture:c.culture || null, faith:c.religion || null };
    return realm ? { culture:realm.ruler && realm.ruler.culture || realm.culture || null,
      faith:FB.realmReligionId(state, rid) || null } : null;
  }

  /* Stable: special buildings whose county does not fit move behind every
     other candidate. The baron builder's entries name their county. */
  function holderOnlyLast(state, pid, entries) {
    const identities = Object.create(null);
    let first = null, later = null;
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i], def = FBDATA.buildings[entry.id], affinity = def && def.affinity;
      let fits = true;
      if (affinity) {
        const county = entry.pid || pid;
        fits = affinityCountyFits(state, affinity,
          identities[county] || (identities[county] = countyAffinityIdentity(state, county)));
      }
      if (!fits && !later) { first = entries.slice(0, i); later = []; }
      if (later) (fits ? first : later).push(entry);
    }
    return later ? first.concat(later) : entries;
  }

  // The annual realm pass in progress, so its shared candidate list is narrowed once per realm.
  let realmPass = null;

  /* Special buildings without an aiBuildOrder, and each living AI realm's
     held counties. Construction during the pass dirties the holdings cache,
     so, as the ordinary pass does, holdings are read before any purchase. */
  function aiRealmPass(state) {
    const pass = { state:state, source:null, special:false, unordered:[],
      held:Object.create(null), realms:Object.create(null) };
    for (const id of Object.keys(FBDATA.buildings).sort()) {
      const def = FBDATA.buildings[id], order = def.aiBuildOrder;
      if (!def.affinity || def.landmark || def.fort) continue;
      pass.special = true;
      if (!(typeof order === 'number' && isFinite(order))) pass.unordered.push(id);
    }
    if (pass.special) {
      for (const rid of Object.keys(state.realms)) {
        const realm = state.realms[rid];
        if (rid !== 'player' && realm && realm.alive) pass.held[rid] = FB.realmHeldCounties(state, rid).slice();
      }
    }
    return pass;
  }

  function realmPassOrder(a, b) {
    return a.order-b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) ||
      (String(a.profileId) < String(b.profileId) ? -1 : String(a.profileId) > String(b.profileId) ? 1 : 0);
  }

  /* Once per realm and pass, before any county or site is checked: a
     special building stays a candidate only when its dates and technology
     allow it and the ruler or one of the realm's held counties could match.
     One without an aiBuildOrder joins at AI_AFFINITY_BUILD_ORDER. Without
     special buildings the shared list is returned unchanged. */
  function realmPassCandidates(state, rid, source) {
    if (realmPass.realms[rid]) return realmPass.realms[rid];
    const who = realmAffinityIdentity(state, rid), counties = [], seen = Object.create(null);
    const year = state.date && state.date.year, holderFits = Object.create(null);
    function fits(id) {
      const def = FBDATA.buildings[id], scope = def.applicability;
      if (!FB.buildingProfiles.ids(id).length) {
        if (scope && typeof year === 'number' && (scope.yearMin !== undefined && year < scope.yearMin ||
            scope.yearMax !== undefined && year > scope.yearMax)) return false;
        if (def.requiresTech && !FB.techRequirementMet(state, def.requiresTech, rid)) return false;
      }
      if (holderFits[id] === undefined) holderFits[id] = affinityHolderFits(state, def.affinity, who);
      if (holderFits[id]) return true;
      if (!counties.length) {
        for (const pid of realmPass.held[rid] || []) {
          const county = countyAffinityIdentity(state, pid), key = county.culture + '|' + county.faith;
          if (!seen[key]) { seen[key] = true; counties.push(county); }
        }
      }
      return counties.some(function (county) { return affinityCountyFits(state, def.affinity, county); });
    }
    const list = [];
    let changed = false, kept = 0, skipped = 0;
    for (const entry of source) {
      const def = FBDATA.buildings[entry.id];
      if (def && def.affinity) {
        if (!fits(entry.id)) { changed = true; skipped++; continue; }
        kept++;
      }
      list.push(entry);
    }
    for (const id of realmPass.unordered) {
      if (!fits(id)) { skipped++; continue; }
      list.push({ id:id, order:AI_AFFINITY_BUILD_ORDER, profileId:null });
      changed = true; kept++;
    }
    if (changed) list.sort(realmPassOrder);
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing && kept) timing.count('World annual: AI special building candidates', kept);
    if (timing && skipped) timing.count('World annual: AI special buildings skipped by realm', skipped);
    return (realmPass.realms[rid] = { list:changed ? list : source, who:who, holderFits:holderFits, special:kept > 0 });
  }

  // Per county: a special building stays only when the ruler or this county matches.
  function countyPassCandidates(state, pid, realm) {
    if (!realm.special) return realm.list;
    const county = countyAffinityIdentity(state, pid);
    let list = null;
    for (let i = 0; i < realm.list.length; i++) {
      const entry = realm.list[i], affinity = FBDATA.buildings[entry.id].affinity;
      const keep = !affinity || realm.holderFits[entry.id] || affinityCountyFits(state, affinity, county);
      if (!keep && !list) list = realm.list.slice(0, i);
      else if (keep && list) list.push(entry);
    }
    return list || realm.list;
  }

  /* The shared building ranking (the annual realm pass and the baron
     builder's investment preference) keeps its policy order and then puts
     holder-only special buildings last. Inside the annual realm pass, its
     candidate list is first narrowed by realm and county. */
  const rankBuildingPriorities = FB.aiDecisions.buildingPriorities;
  FB.aiDecisions.buildingPriorities = function (state, realmId, pid, entries, parameters) {
    if (realmPass && realmPass.special && realmPass.state === state && realmId !== 'player') {
      if (!realmPass.source) realmPass.source = entries;
      if (entries === realmPass.source)
        entries = countyPassCandidates(state, pid, realmPassCandidates(state, realmId, entries));
    }
    return holderOnlyLast(state, pid, rankBuildingPriorities.call(this, state, realmId, pid, entries, parameters));
  };

  function realmLandmarkReady(state, rid, year) {
    const realm = state.realms[rid];
    if (!realm || !realm.alive) return false;
    if (typeof realm.landmarkYear === 'number' && year - realm.landmarkYear < AI_LANDMARK_YEARS) return false;
    const context = FB.station.context(realm, state);
    return FB.station.reaches({ tier:FB.realmRank.tier(realm, state) || 0, formId:context.formId,
      era:context.era }, AI_LANDMARK_TIER, state);
  }

  // As the ordinary pass: a hostile host in the county or a holy-war occupation.
  function countyContested(state, pid) {
    const holder = (state.holder && state.holder[pid]) || state.owner[pid];
    const controller = !holder ? null : holder === 'player' ? 'player' :
      (FB.topRealm ? FB.topRealm(state, holder) : holder);
    if (controller && FB.armiesHostile) {
      for (const army of state.armies || []) {
        if (army.at === pid && FB.armiesHostile(state, army, { realm:controller })) return true;
      }
    }
    const war = state.greatHolyWar, occupation = war && war.occupations && war.occupations[pid];
    return !!(occupation && (occupation.progress || occupation.occupied));
  }

  /* After the ordinary pass, a wealthy AI realm of Duke rank or higher may
     raise one landmark it qualifies for, at most once in AI_LANDMARK_YEARS.
     The holder realm is checked before any site, and the price must leave
     its normal reserves and the landmark's reserved upkeep untouched, with
     recurring receipts that carry the upkeep. Purchase goes through
     FB.buildRealm, which records the year and the Chronicle line. */
  function aiLandmarksYear(state, annualBudget) {
    if (!state || !state.realms || !state.date || !state.treasuryAccounting ||
        state.treasuryAccounting.mode !== 'active') return false;
    const ids = Object.keys(FBDATA.buildings).filter(function (id) {
      return FBDATA.buildings[id].landmark && !FBDATA.buildings[id].fort;
    }).sort();
    if (!ids.length) return false;
    const year = state.date.year, decided = Object.create(null);
    let snapshot = annualBudget && annualBudget.snapshot || undefined, reserves = null, bought = false;
    for (const id of ids) {
      const def = FBDATA.buildings[id], pid = def.landmark.county, pr = FB.world.byId[pid];
      if (!pr || pr.wasteland) continue;
      const rid = FB.settlementCountyHolder(state, pid);
      if (!rid || rid === 'player' || decided[rid]) continue;
      if (!realmLandmarkReady(state, rid, year)) { decided[rid] = true; continue; }
      if (FB.playerDirectlyHoldsCounty(state, pid) || countyContested(state, pid) ||
          FB.buildingWorldCount(state, id)) continue;
      const cost = FB.buildCost(state, pid, id, rid), upkeep = def.upkeep || 0;
      const net = FB.treasuryCivilianNet(state, rid);
      if (net === null || net < upkeep || cost > FB.treasuryAvailable(state, rid)) continue;
      reserves = reserves || FB.treasuryConstructionReserves(state, snapshot);
      if (!reserves || reserves[rid] === undefined) continue;
      const reserve = reserves[rid] + upkeep * FB.balanceFor(state, rid, 'realmReserveSeasons');
      if (cost + reserve > FB.treasuryAvailable(state, rid)) continue;
      const sites = FB.settlementsOf(state, pid);
      for (let slot = 0; slot < sites.length; slot++) {
        if (!FB.aiCanBuildAt(state, rid, pid, slot, id)) continue;
        if (FB.buildRealm(state, rid, pid, slot, id, reserve)) {
          decided[rid] = bought = true;
          snapshot = undefined; reserves = null;
          const timing = FB.game && FB.game._fastForwardTiming;
          if (timing) timing.count('World annual: AI landmarks raised');
        }
        break;
      }
    }
    return bought;
  }

  /* The annual AI building pass (js/world.js) runs with the realm and
     county narrowing above, then offers landmarks. With work it does one piece
     a call, as the pass itself: the narrowing is read before the first piece,
     holds only while a piece runs, and the landmarks are the last piece. */
  const ordinaryAiBuildingsYear = FB.aiBuildingsYear;
  FB.aiBuildingsYear = function (state, annualBudget, work) {
    const whole = !work;
    if (whole) work = {};
    if (!work.ordinary) {
      work.ordinary = { open:true };
      work.realmPass = state && state.realms && state.dev ? aiRealmPass(state) : null;
    }
    if (work.ordinary.open) {
      const outer = realmPass;
      realmPass = work.realmPass;
      try { ordinaryAiBuildingsYear.call(this, state, annualBudget, whole ? undefined : work.ordinary); }
      finally { realmPass = outer; }
      work.open = !whole;
      if (work.open) return;
    }
    work.open = false;
    if (aiLandmarksYear(state, annualBudget) && annualBudget) annualBudget.snapshot = null;
  };

  /* what one settlement can still raise: one of each building per
     settlement, subject to county/demesne limits and siting gates */
  FB.buildable = function (state, pid, idx, context) {
    context = context && context.state === state && context.pid === pid &&
      context.revision === FB.militaryInputRevision && context.index === buildingIndexFor(state, pid)
      ? context : FB.buildingContext(state, pid);
    const out = [];
    for (const id in FBDATA.buildings) {
      const def = FBDATA.buildings[id];
      if (def.fort) continue;
      if (!FB.canBuildAt(state, pid, idx, id, context)) continue;
      out.push({ id: id, def: def, cost: FB.buildCost(state, pid, id) });
    }
    return out;
  };

  FB.buildingSlots = function (state, pid, id, context) {
    context = context && context.state === state && context.pid === pid &&
      context.revision === FB.militaryInputRevision && context.index === buildingIndexFor(state, pid)
      ? context : FB.buildingContext(state, pid);
    const out = [];
    for (let idx = 0; idx < context.visibleCount; idx++) {
      if (FB.canBuildAt(state, pid, idx, id, context)) out.push(idx);
    }
    return out;
  };

  FB.buildableCount = function (state, pid, idx, context) {
    context = context && context.state === state && context.pid === pid &&
      context.revision === FB.militaryInputRevision && context.index === buildingIndexFor(state, pid)
      ? context : FB.buildingContext(state, pid);
    let count = 0;
    for (const id in FBDATA.buildings) {
      if (!FBDATA.buildings[id].fort && (FB.canBuildAt(state, pid, idx, id, context) ||
          FB.buildingProfiles.ids(id).some(function (profileId) { return FB.canBuildAt(state,pid,idx,id,context,profileId); }))) count++;
    }
    return count;
  };

  FB.buildingOpenCount = function (state, pid, demesneContext) {
    const context = FB.buildingContext(state, pid, demesneContext);
    let open = 0;
    for (let idx = 0; idx < context.visibleCount; idx++) {
      open += FB.buildableCount(state, pid, idx, context);
    }
    return open;
  };

  /* A landmark is one of a kind among inherited works too:
     openingInfrastructure may place it once. openingLandmarks already refuses
     its own repeats and any building those works place. */
  function repeatedLandmarkPlacements(rows) {
    const seen = Object.create(null), errors = [];
    (Array.isArray(rows) ? rows : []).forEach(function (row, index) {
      const id = row && row.buildingId;
      const def = typeof id === 'string' && Object.prototype.hasOwnProperty.call(FBDATA.buildings, id)
        ? FBDATA.buildings[id] : null;
      if (!def || !def.landmark) return;
      if (seen[id]) errors.push('openingInfrastructure: placement ' + index +
        ' repeats a landmark; only one can exist in the world.');
      seen[id] = true;
    });
    return errors;
  }

  const compileWorksAllowingRepeats = FB.compileOpeningInfrastructure;
  FB.compileOpeningInfrastructure = function (definition) {
    const plan = compileWorksAllowingRepeats(definition);
    const repeats = repeatedLandmarkPlacements(plan.placements);
    // As for any other fault, no part of the inventory is applied.
    return repeats.length
      ? { explicit:plan.explicit, placements:[], errors:plan.errors.concat(repeats) } : plan;
  };

  const validateBookmarkAllowingRepeats = FB.validateBookmark;
  FB.validateBookmark = function (definition, resolvedRevision, storyContext, worldOnly) {
    const errors = validateBookmarkAllowingRepeats(definition, resolvedRevision, storyContext, worldOnly);
    const works = definition && definition.openingInfrastructure;
    if (!works || definition.revisions !== undefined && !resolvedRevision) return errors;
    const label = definition.id ? definition.id : '?';
    return errors.concat(repeatedLandmarkPlacements(works.placements).map(function (error) {
      return 'Bookmark ' + label + ': ' + error;
    }));
  };

  /* anything raisable in any settlement of the county (deed/picker gates) */
  FB.anyBuildable = function (state, pid) {
    const context = FB.buildingContext(state, pid);
    for (let idx = 0; idx < context.visibleCount; idx++) {
      if (FB.buildableCount(state, pid, idx, context)) return true;
    }
    return false;
  };

  FB.build = function (state, pid, idx, id, profileId) {
    const def = FB.buildingProfiles.definition(id, profileId);
    if (!def || !FB.canBuildAt(state, pid, idx, id, null, profileId)) return false;
    const cost = FB.buildCost(state, pid, id, undefined, profileId);
    const institutional = FB.buildingInstitutionStatus(state, pid, idx, id, undefined, null, def);
    if (!institutional.allowed) return false;
    if (!FB.treasuryPlayerWorksSpend(state,cost)) return false;
    const done = builtInForWrite(state, pid);
    delete state.player.flags.mason_visit; // the mason's discount is spent
    const record = { s: idx, id: id };
    FB.buildingProfiles.attach(record, profileId);
    if (institutional.binding) record.institutionBinding = institutional.binding;
    FB.buildingOperations.bind(state, pid, record);
    done.push(record);
    FB.invalidateBuildingIndex(state, pid);
    if (def.dev) {
      record.devGranted = FB.changeCountyDevelopment(state, pid, def.dev,
        'building');
    }
    if (FB.reconcileSettlementCommunities) {
      FB.reconcileSettlementCommunities(state, pid);
    }
    const fx = {};
    if (def.pop) fx.popularOpinion = def.pop;
    if (def.prestige) fx.prestige = def.prestige;
    FB.applyEffects(state, fx, {});
    if (def.landmark) {
      landmarkCompletedNews(state, pid, idx, id, null);
      return true;
    }
    const st = FB.settlementsOf ? FB.settlementsOf(state, pid)[idx] : null;
    FB.news(state, FB.msg('news.action.building_raised',
      '🏗 {building} rises in {settlement}, {province}.',
      { building: FB.dataParam('building', id),
        settlement: st ? st.name : FB.world.byId[pid].name,
        province: FB.world.byId[pid].name }));
    return true;
  };

  FB.repairBuildingStatus = function (state, pid, idx, id) {
    const out = { ready:false, cost:0, reason:'', fort:false, targetLevel:0, completeTurn:null };
    let def = FBDATA.buildings[id];
    if (!state || !def || typeof idx !== 'number' || !isFinite(idx) ||
        Math.floor(idx) !== idx || idx < 0) {
      out.reason = FB.T('This building cannot be repaired.');
      return out;
    }
    const ruin = FB.builtIn(state, pid).filter(function (entry) {
      return entry.s === idx && entry.id === id && entry.ruined;
    })[0];
    if (!ruin) {
      out.reason = FB.T('There are no ruins of this building to repair.');
      return out;
    }
    def = FB.buildingProfiles.assetDefinition(ruin);
    if (!def) return out;
    if (def.fort === true) {
      const fort = FB.fortProjectStatus(state, pid, idx, 0, { repair:true });
      out.fort = true;
      out.ready = fort.ok;
      out.cost = fort.cost;
      out.targetLevel = fort.targetLevel;
      out.completeTurn = fort.completeTurn;
      out.reason = fort.ok ? '' : fort.reason === 'gold'
        ? FB.T('Requires {money:cost}.', { cost:fort.cost })
        : fort.reason === 'contested'
          ? FB.T('Repairs cannot begin while the county is contested.')
          : FB.T('You must hold the county at {Term:baron} rank or higher, with no other active fort.');
      return out;
    }
    const context = FB.buildingContext(state, pid);
    out.cost = buildingCost(state, pid, id, null,
      landmarkCopies(id, Math.max(0, FB.buildingCountIn(state, pid, id, true) - 1)), 0.5, ruin.buildingProfile && ruin.buildingProfile.id);
    const institutional = FB.buildingInstitutionStatus(state, pid, idx, id, undefined, ruin);
    if (!institutional.allowed) {
      out.reason = institutional.reason;
    } else if (!FB.settlementConstructionAuthority(state, pid, idx).direct || idx >= context.visibleCount) {
      out.reason = FB.T('You must hold this settlement directly at {Term:baron} rank or higher.');
    } else if ((def.maxCounty && FB.buildingCountIn(state, pid, id, false) >= def.maxCounty) ||
        (def.maxDemesne && buildingContextDemesneCount(state, context, id) >= def.maxDemesne)) {
      out.reason = FB.T('The standing-building limit has already been reached.');
    } else if (!isFinite(out.cost) || !isFinite(FB.treasuryPlayerWorksFunds(state)) || FB.treasuryPlayerWorksFunds(state) < out.cost) {
      out.reason = FB.T('Requires {money:cost}.', { cost:out.cost });
    } else {
      out.ready = true;
    }
    return out;
  };

  FB.repairBuilding = function (state, pid, idx, id, quotedCost) {
    const status = FB.repairBuildingStatus(state, pid, idx, id);
    if (!status.ready || quotedCost !== undefined && quotedCost !== status.cost) return false;
    if (status.fort) return !!FB.startFortProject(state, pid, idx,
      status.targetLevel, { repair:true });
    const record = builtInForWrite(state, pid).filter(function (entry) {
      return entry.s === idx && entry.id === id && entry.ruined;
    })[0];
    if (!record) return false;
    if (!FB.treasuryPlayerWorksSpend(state,status.cost)) return false;
    delete state.player.flags.mason_visit;
    delete record.ruined;
    const removed = Number(record.devRemoved);
    if (isFinite(removed) && removed > 0) {
      record.devGranted = (Number(record.devGranted) || 0) +
        FB.changeCountyDevelopment(state, pid, removed, 'building_repair');
    }
    delete record.devRemoved;
    FB.invalidateBuildingIndex(state, pid);
    if (FB.reconcileSettlementCommunities) FB.reconcileSettlementCommunities(state, pid);
    FB.news(state, FB.msg('news.action.building_repaired',
      '{building} is repaired in {province}.', {
        building:FB.dataParam('building', id), province:FB.world.byId[pid].name
      }));
    return true;
  };

  FB.demolishBuilding = function (state, pid, idx, id) {
    if (!state || !FBDATA.buildings[id]) return false;
    const fortification = FB.isFortificationBuilding(id);
    if (!fortification && !FB.settlementConstructionAuthority(state, pid, idx).direct) return false;
    if (fortification) return !!FB.demolishFort && FB.demolishFort(state, pid, idx);
    const done = FB.builtIn(state, pid);
    const grouped = !!FBDATA.buildings[id].constructionGroup;
    for (let i = 0; i < done.length; i++) {
      if (done[i].id === id && done[i].s === idx && (!done[i].ruined || grouped || done[i].institutionBinding)) {
        const record = builtInForWrite(state, pid)[i];
        const wasRuined = !!record.ruined;
        if (grouped || record.institutionBinding) builtInForWrite(state, pid).splice(i, 1);
        record.ruined = true;
        FB.invalidateBuildingIndex(state, pid);
        const granted = Number(record.devGranted);
        if (!wasRuined && isFinite(granted) && granted) {
          record.devRemoved = -FB.changeCountyDevelopment(state, pid, -granted, 'demolition');
          record.devGranted = 0;
        }
        if (FB.reconcileSettlementCommunities) {
          FB.reconcileSettlementCommunities(state, pid);
        }
        return true;
      }
    }
    return false;
  };

  function playerBorderLands(state) {
    if (state.realms.player && state.realms.player.alive) return FB.realmTerritory(state, 'player').slice();
    return (state.player.provs || []).slice();
  }

  function heldTitleSets(state) {
    const p = state.player, d = {}, k = {}, e = {};
    if (FB.station.isDucal(p, state)) for (const id of FB.playerDuchies(state)) d[id] = 1;
    if (FB.station.isRoyal(p, state)) for (const id of FB.playerKingdoms(state)) k[id] = 1;
    if (FB.station.isImperial(p, state)) for (const id of FB.playerEmpires(state)) e[id] = 1;
    return { duchy: d, kingdom: k, empire: e };
  }

  function deJureCauses(state, pid, titles) {
    const dj = FB.dejureOf(pid), customary = FB.customaryWarRights(state, 'player', pid);
    if (!dj.duchy) return customary;
    const out = [];
    if (dj.duchy && titles.duchy[dj.duchy]) {
      out.push({ type:'dejure', target:pid,
        titleKind:'duchy', titleId:dj.duchy });
    }
    if (dj.kingdom && titles.kingdom[dj.kingdom]) {
      out.push({ type:'dejure', target:pid,
        titleKind:'kingdom', titleId:dj.kingdom });
    }
    if (dj.empire && titles.empire[dj.empire]) {
      out.push({ type:'dejure', target:pid,
        titleKind:'empire', titleId:dj.empire });
    }
    return out.concat(customary);
  }

  function deJureCause(state, pid, titles) {
    return deJureCauses(state, pid, titles)[0] || null;
  }

  function fabricatedClaimRecord(state, repair) {
    return FB.fabricatedClaimsOf(state)[0] || null;
  }
  FB.fabricatedClaimOf = function (state) {
    return fabricatedClaimRecord(state, false);
  };

  /* The one religious succession war: a sovereign Sunni king or emperor may
     contest a sitting Caliph. The stake is the office, not land, so no shared
     border is required — victory transfers the Caliphate, the loser keeps his
     realm. Returns a warCauses-shaped record or null. */
  FB.caliphateWarClaimantEligible = function (state) {
    const p = state.player;
    const c = state.chars[p.charId];
    return !!(c && !c.dead && !!(FB.religiousHeads.forFaith(state, c.religion) || {}).contest &&
      FB.religiousHeadHolderEligible &&
      FB.religiousHeadHolderEligible(state, c.religion, 'player') &&
      FB.station.isRoyal(p, state) &&
      FB.isPlayerSovereign(state));
  };

  FB.caliphateWarCause = function (state, readOnly) {
    const c = state.chars[state.player.charId];
    if (!adult(state) || !FB.caliphateWarClaimantEligible(state)) return null;
    const head = readOnly && FB.religiousHeadSnapshot
      ? FB.religiousHeadSnapshot(state, c.religion)
      : FB.religiousHeadOf(state, c.religion);
    if (!head) return null;
    const enemy = FB.topRealm(state, head.id);
    if (!enemy || enemy === 'player' || enemy === FB.playerRealmId(state)) return null;
    const enemyRealm = state.realms[enemy];
    if (!enemyRealm || !enemyRealm.alive || !enemyRealm.capital) return null;
    return { type: 'caliphate', enemy:enemy, target:enemyRealm.capital,
      officeId:FB.faithOfficeId(c.religion, state) };
  };

  function diplomacyBlocksWar(state, enemy, readOnly) {
    if (FB.fiscalRestriction && FB.fiscalRestriction(state)) return FB.fiscalRestriction(state);
    if (FB.truceExpiry(state, 'player', enemy)) return 'truce';
    if (FB.ordinaryWarBetween && FB.ordinaryWarBetween(state, 'player', enemy)) return 'war';
    if (state.pacts && state.pacts[enemy] > state.turn) return 'pact';
    if ((readOnly && FB.areAlliedSnapshot
      ? FB.areAlliedSnapshot(state, 'player', enemy)
      : FB.areAllied(state, 'player', enemy))) return 'alliance';
    return null;
  }

  function annotateReligiousWarCause(state, cause, readOnly) {
    const c = state.chars[state.player.charId];
    if (!c || !cause || !FB.sameFaithHeadWarPolicy) return cause;
    cause.sameFaithHeadWar = FB.sameFaithHeadWarPolicy(
      state, c.religion, cause.enemy, cause.target, readOnly);
    cause.sacrilegious = cause.sameFaithHeadWar === 'sacrilege';
    return cause;
  }

  function aggressionScaled(value, multiplier) {
    value = Number(value) || 0;
    const scaled = Math.round(Math.abs(value) * multiplier);
    return value < 0 ? -scaled : scaled;
  }

  function aggressionStandingEntries(state, ids, intended) {
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      const rid = ids[i];
      const realm = state.realms[rid];
      if (!realm || !realm.alive) continue;
      const before = FB.standingOf(state, FB.political.realmReference(rid));
      const after = FB.clamp(before + intended, -100, 100);
      out.push({
        realmId:rid,
        realmName:realm.name || rid,
        before:before,
        after:after,
        change:after - before
      });
    }
    return out;
  }

  function aggressionForeignRealms(state) {
    const out = [];
    const ownSovereign = FB.playerRealmId(state);
    for (const rid in state.realms) {
      const realm = state.realms[rid];
      if (rid === 'player' || rid === ownSovereign || !realm ||
          !realm.alive || realm.liege) continue;
      out.push(rid);
    }
    out.sort();
    return out;
  }

  FB.warEnemyStandingPreview = function (state, enemy, projectedStanding) {
    const current = projectedStanding === undefined
      ? FB.standingOf(state, FB.political.realmReference(enemy))
      : Number(projectedStanding) || 0;
    const configured = FBDATA.balance.warEnemyStandingCeiling;
    const ceiling = FB.clamp(configured === undefined ? -60 :
      Number(configured) || 0, -100, 100);
    const after = Math.min(current, ceiling);
    return {
      enemy:enemy,
      current:current,
      after:after,
      change:after - current,
      ceiling:ceiling
    };
  };

  /* War itself makes the opposing ruler Hostile, independently of whether
     the cause is lawful. The stamp makes this one declaration consequence,
     not a seasonal drain; a later war receives its own fresh record. */
  FB.applyPlayerWarEnemyStanding = function (state, war, source) {
    if (!state || !war || !war.enemy || war.enemyStandingApplied) return null;
    const preview = FB.warEnemyStandingPreview(state, war.enemy);
    if (preview.change) {
      FB.adjustStanding(state, FB.political.realmReference(war.enemy),
        preview.change, source || 'war:enemy');
    }
    war.enemyStandingApplied = 1;
    return preview;
  };

  function aggressionOpposition(state, commonVoiceChange, vassals, foreign) {
    const out = [];
    if (commonVoiceChange < 0) {
      out.push({ kind:'commons', projectedChange:commonVoiceChange });
    }
    const affected = {};
    for (let i = 0; i < vassals.length; i++) {
      affected[vassals[i].realmId] = vassals[i];
    }
    const politics = FB.politicalSummary ? FB.politicalSummary(state) : null;
    const blocRows = [];
    if (politics && politics.polityId === 'player') {
      for (let bi = 0; bi < politics.blocs.length; bi++) {
        const bloc = politics.blocs[bi];
        let standingTotal = 0, memberCount = 0;
        for (let mi = 0; mi < bloc.members.length; mi++) {
          const entry = affected[bloc.members[mi].id];
          if (!entry) continue;
          standingTotal += entry.after;
          memberCount++;
        }
        if (memberCount) {
          blocRows.push({
            kind:'bloc',
            bloc:bloc,
            projectedStanding:standingTotal / memberCount
          });
        }
      }
      blocRows.sort(function (a, b) {
        return a.projectedStanding - b.projectedStanding ||
          b.bloc.influence - a.bloc.influence ||
          (a.bloc.id < b.bloc.id ? -1 : (a.bloc.id > b.bloc.id ? 1 : 0));
      });
    }
    for (let j = 0; j < Math.min(2, blocRows.length); j++) {
      out.push(blocRows[j]);
    }
    if (vassals.length && !blocRows.length) {
      out.push({ kind:'vassals', count:vassals.length });
    }
    if (foreign.length) out.push({ kind:'foreign', count:foreign.length });
    return out;
  }

  /* One read-only cause adapter powers the picker, the explicit aggression
     confirmation, and the mutation below. Clamps are included in the
     projection so a ruler already at a resource or Standing floor sees the
     exact change that declaration will apply. */
  FB.warCausePreview = function (state, cause) {
    if (!state || !state.player || !cause || !cause.target) return null;
    const out = {
      type:cause.type,
      target:cause.target,
      enemy:cause.enemy || state.owner[cause.target] || null,
      declarationPrestige:FB.warPrestigeReward
        ? FB.warPrestigeReward(cause, 'declaration') : 5,
      victoryPrestige:FB.warPrestigeReward
        ? FB.warPrestigeReward(cause, 'conquest') : 50,
      aggression:null,
      truceExpiry:FB.truceExpiry(state, 'player', cause.enemy || state.owner[cause.target])
    };
    if (cause.type !== 'aggression') {
      if (cause.type === 'restoration') out.victoryPrestige = 100;
      else if (cause.type === 'caliphate') {
        out.victoryPrestige = FB.religiousHeadBalance
          ? FB.religiousHeadBalance('religiousHeadClaimWarPrestige', 100)
          : 100;
      }
      out.enemyStanding = FB.warEnemyStandingPreview(state, out.enemy);
      return out;
    }
    const B = FBDATA.balance;
    const recent = FB.aggressiveWarHistory
      ? FB.aggressiveWarHistory(state) : [];
    const escalation = Math.max(0,
      Number(B.warAggressionEscalationPerRecent) || 0);
    const multiplier = 1 + recent.length * escalation;
    const intendedPrestige = aggressionScaled(
      B.warAggressionPrestige === undefined ? -20 :
        B.warAggressionPrestige, multiplier);
    const intendedVassal = aggressionScaled(
      B.warAggressionVassalStanding === undefined ? -10 :
        B.warAggressionVassalStanding, multiplier);
    const intendedForeign = aggressionScaled(
      B.warAggressionForeignStanding === undefined ? -5 :
        B.warAggressionForeignStanding, multiplier);
    const prestigeAfter = Math.max(0,
      (Number(state.player.prestige) || 0) + intendedPrestige);
    const vassalIds = FB.playerVassals(state).slice().sort();
    const vassals = aggressionStandingEntries(
      state, vassalIds, intendedVassal);
    const foreign = aggressionStandingEntries(
      state, aggressionForeignRealms(state), intendedForeign);
    const modifier = FBDATA.modifiers &&
      FBDATA.modifiers.conquered_without_right;
    const supportStacks = FB.aggressionDeclarationCount ? FB.aggressionDeclarationCount(state, 'player') : 0;
    const realmBurden = FBDATA.modifiers && FBDATA.modifiers.aggressive_rule;
    out.declarationPrestige = 0;
    out.victoryPrestige = 0;
    out.aggression = {
      recentCount:recent.length,
      realmSupportChange:realmBurden ? (realmBurden.fx.commonVoice || 0) + (realmBurden.supportPerStack || 0) * supportStacks : 0,
      realmSupportDays:realmBurden ? realmBurden.days : 4320,
      escalationMultiplier:multiplier,
      prestigeChange:prestigeAfter -
        (Number(state.player.prestige) || 0),
      commonVoiceChange:realmBurden ? (realmBurden.fx.commonVoice || 0) + (realmBurden.supportPerStack || 0) * supportStacks : 0,
      intendedVassalStanding:intendedVassal,
      intendedForeignStanding:intendedForeign,
      vassals:vassals,
      foreign:foreign,
      opposition:aggressionOpposition(
        state, realmBurden ? (realmBurden.fx.commonVoice || 0) + (realmBurden.supportPerStack || 0) * supportStacks : 0,
        vassals, foreign),
      breakawayMultiplier:FB.aggressiveWarBreakawayMultiplier
        ? FB.aggressiveWarBreakawayMultiplier(state, 1) : 1,
      modifier:modifier ? {
        id:'conquered_without_right',
        days:modifier.days,
        supportStacks:supportStacks,
        fx:FB.modifierEffects ? FB.modifierEffects(state, 'conquered_without_right', { supportStacks:supportStacks }) : modifier.fx || {}
      } : null
    };
    let enemyStanding = FB.standingOf(state, {
      kind:'realm', id:out.enemy
    });
    for (let i = 0; i < foreign.length; i++) {
      if (foreign[i].realmId === out.enemy) {
        enemyStanding = foreign[i].after;
        break;
      }
    }
    out.enemyStanding = FB.warEnemyStandingPreview(
      state, out.enemy, enemyStanding);
    return out;
  };

  FB.applyWarOfAggressionConsequences = function (state, cause) {
    const preview = FB.warCausePreview(state, cause);
    const consequence = preview && preview.aggression;
    if (!consequence) return false;
    const p = state.player;
    p.prestige += consequence.prestigeChange;
    // The campaign declaration applies county support penalties once.
    for (let i = 0; i < consequence.vassals.length; i++) {
      const entry = consequence.vassals[i];
      FB.adjustStanding(state, FB.political.realmReference(entry.realmId),
        entry.change, 'war:aggression');
    }
    for (let j = 0; j < consequence.foreign.length; j++) {
      const entry = consequence.foreign[j];
      FB.adjustStanding(state, FB.political.realmReference(entry.realmId),
        entry.change, 'war:aggression');
    }
    if (FB.recordAggressiveWar) FB.recordAggressiveWar(state, cause);
    FB.news(state, FB.msg('news.action.war_aggression_cost',
      '⚔ The War of Aggression stains your rule: prestige {prestige}, Popular support {voice} in every currently ruled county, and condemnation from direct {term:vassal.other} and foreign courts.', {
        prestige:consequence.prestigeChange,
        voice:consequence.commonVoiceChange
      }));
    return preview;
  };

  /* Semantic causes are the authoritative declaration surface. Passing true
     keeps diplomatically blocked causes so the UI can explain the exact lock. */
  FB.warCauses = function (state, includeBlocked, readOnly) {
    const p = state.player, out = [], seen = {};
    const playerRealm = 'player';
    const me = state.chars[p.charId];
    const restoration = me && me.restorationRight;
    if (restoration) {
      const rr = state.realms[restoration.realmId];
      if (!rr || !rr.alive || !rr.capital) {
        if (!readOnly) delete me.restorationRight;
      } else {
        const blocked = diplomacyBlocksWar(state, rr.id, readOnly);
        if (!blocked || includeBlocked) {
          out.push(annotateReligiousWarCause(state, {
            type: 'restoration',
            target: rr.capital,
            enemy: rr.id,
            titleName: restoration.titleName || rr.name,
            blocked: blocked
          }, readOnly));
        }
      }
    }
    const caliphate = FB.caliphateWarCause(state, readOnly);
    if (caliphate) {
      const blocked = diplomacyBlocksWar(state, caliphate.enemy, readOnly);
      if (!blocked || includeBlocked) {
        caliphate.blocked = blocked;
        out.push(annotateReligiousWarCause(state, caliphate, readOnly));
      }
    }
    const mine = playerBorderLands(state);
    if (!mine.length || !FB.station.rulesRealm(p, state)) return out;
    const mySovereign = FB.playerRealmId(state);
    const titles = heldTitleSets(state);
    const claim = fabricatedClaimRecord(state, !readOnly);
    for (const pid of mine) {
      for (const nb in (FB.world.adj[pid] || {})) {
        if (seen[nb]) continue;
        const pr = FB.world.byId[nb], enemy = FB.warTargetDefender(state, 'player', nb);
        if (!pr || pr.wasteland || !enemy || enemy === 'player') continue;
        let cause = deJureCause(state, nb, titles);
        if (!cause && FB.fabricatedClaimsOf(state).some(function (entry) { return entry.pid === nb; })) cause = { type: 'fabricated', target: nb };
        if (!cause) cause = { type: 'aggression', target: nb };
        cause.enemy = enemy;
        cause.blocked = diplomacyBlocksWar(state, enemy, readOnly);
        annotateReligiousWarCause(state, cause, readOnly);
        seen[nb] = 1;
        if (!cause.blocked || includeBlocked) out.push(cause);
      }
    }
    // A package can extend beyond the current frontier through other lawful
    // objectives against the same defender. Do not grow aggression this way.
    const connected = out.filter(function (cause) { return ['dejure', 'fabricated', 'customary'].indexOf(cause.type) >= 0; });
    for (let i = 0; i < connected.length; i++) {
      const previous = connected[i];
      Object.keys(FB.world.adj[previous.target] || {}).sort().forEach(function (pid) {
        if (seen[pid] || FB.warTargetDefender(state, 'player', pid) !== previous.enemy) return;
        let cause = deJureCause(state, pid, titles);
        if (!cause && FB.fabricatedClaimsOf(state).some(function (entry) { return entry.pid === pid; })) cause = { type:'fabricated', target:pid };
        if (!cause) return;
        cause.enemy = previous.enemy;
        cause.blocked = diplomacyBlocksWar(state, cause.enemy, readOnly);
        annotateReligiousWarCause(state, cause, readOnly);
        seen[pid] = 1;
        if (!cause.blocked || includeBlocked) { out.push(cause); connected.push(cause); }
      });
    }
    return out;
  };

  FB.realmWarCauses = function (state, rid, includeBlocked) {
    return FB.warCauses(state, includeBlocked, true).filter(function (cause) {
      return cause.enemy === rid ||
        (!cause.enemy && state.owner[cause.target] === rid);
    });
  };

  /* The catalogue groups by territorial objective, while its final review
     can offer every independently valid legal basis for that same county.
     Keep warCauses's most-specific default for older callers and derive the
     expanded read-only set only when a player is choosing a justification. */
  FB.warJustifications = function (state, target, enemy, includeBlocked) {
    const base = FB.warCauses(state, true, true).filter(function (cause) {
      const causeEnemy = cause.enemy || state.owner[cause.target];
      return cause.target === target && (!enemy || causeEnemy === enemy);
    });
    if (!base.length) return [];
    const rid = enemy || base[0].enemy || state.owner[target];
    const blocked = diplomacyBlocksWar(state, rid, true);
    if (blocked && !includeBlocked) return [];
    const out = [], seen = {};
    function add(cause) {
      const key = [cause.type, cause.target, cause.titleKind || '',
        cause.titleId || '', cause.titleName || '', cause.rightId || ''].join('|');
      if (seen[key]) return;
      seen[key] = 1;
      const copy = {};
      for (const field in cause) copy[field] = cause[field];
      copy.enemy = rid;
      copy.blocked = blocked;
      annotateReligiousWarCause(state, copy, true);
      out.push(copy);
    }
    const titles = heldTitleSets(state);
    for (const cause of base) {
      if (cause.type === 'dejure' || cause.type === 'customary') {
        for (const right of deJureCauses(state, target, titles)) add(right);
      } else {
        add(cause);
      }
    }
    const claim = FB.fabricatedClaimsOf(state).filter(function (c) { return c.pid === target; })[0];
    if (claim && claim.pid === target && out.some(function (cause) {
      return cause.type === 'dejure' || cause.type === 'customary';
    })) {
      add({ type:'fabricated', target:target });
    }
    if (out.some(function (cause) { return cause.type !== 'aggression'; })) {
      return out.filter(function (cause) {
        return cause.type !== 'aggression';
      });
    }
    return out;
  };

  function activeWarReason(state, realmId) {
    const sovereign = realmId;
    const realm = sovereign && state.realms[sovereign];
    const opponents = FB.warOpponents ? FB.warOpponents(state, realmId) : [];
    const names = opponents.map(function (id) {
      const opponent = state.realms[id];
      return opponent ? opponent.name : id;
    }).join(', ');
    if (names) {
      return FB.T('{realm} is at war with {opponents}.', {
        realm:realm ? realm.name : sovereign || FB.T('This realm'),
        opponents:names
      });
    }
    return FB.T('{realm} is at war.', {
      realm:realm ? realm.name : sovereign || FB.T('This realm')
    });
  }

  FB.warCauseBlockedReason = function (state, cause) {
    if (!cause) { cause = state; state = FB.state; }
    if (!cause || !cause.blocked) return '';
    if (cause.blocked === 'truce') return FB.truceText(state, 'player', cause.enemy);
    if (cause.blocked === 'war') return activeWarReason(state, cause.enemy);
    if (cause.blocked === 'alliance') {
      return FB.T('Your defensive alliance forbids an attack on this realm.');
    }
    if (cause.blocked === 'pact') {
      return FB.T('A sworn peace pact protects this realm.');
    }
    return FB.T('This cause cannot be pressed now.');
  };

  FB.warTargets = function (state) {
    const out = [];
    for (const cause of FB.warCauses(state)) if (out.indexOf(cause.target) < 0) out.push(cause.target);
    return out;
  };

  FB.warLockedReason = function (state) {
    const all = FB.warCauses(state, true);
    let allianceBlocked = false, pactBlocked = false;
    for (const cause of all) {
      if (cause.blocked === 'truce') return FB.truceText(state, 'player', cause.enemy);
      if (cause.blocked === 'war') return activeWarReason(state, cause.enemy);
      if (cause.blocked === 'alliance') allianceBlocked = true;
      if (cause.blocked === 'pact') pactBlocked = true;
    }
    if (allianceBlocked && pactBlocked) {
      return FB.T('Peace pacts or your defensive alliance protect every reachable neighboring target.');
    }
    if (allianceBlocked) {
      return FB.T('Your defensive alliance protects every reachable neighboring target.');
    }
    if (pactBlocked) {
      return FB.T('Sworn peace pacts protect every reachable neighboring target.');
    }
    const me = state.chars[state.player.charId];
    if (!FB.station.rulesRealm(state.player, state) && !(me && me.restorationRight)) {
      return FB.castellanyOf && FB.castellanyOf(state)
        ? FB.T('An appointed Castellan holds no county from which to wage a foreign war.')
        : FB.T('A {term:baron} must first hold a county before waging a foreign war.');
    }
    if (!playerBorderLands(state).length && !(me && me.restorationRight)) {
      return FB.T('You hold no landed realm from which to wage war.');
    }
    if (FB.fabricatedClaimOf(state)) {
      return FB.T('Your fabricated claim no longer borders your realm; it remains valid if the frontier reaches it again.');
    }
    return FB.T('No neighboring hostile realm can be reached from your border.');
  };

  FB.claimCandidates = function (state) {
    const out = [], seen = {};
    if (FB.landedBaron(state)) {
      FB.directSettlements(state).forEach(function (site) {
        if (!seen[site.provinceId] && !FB.countyClaim(state, site.provinceId)) {
          seen[site.provinceId] = true; out.push(site.provinceId);
        }
      });
      return out.sort();
    }
    if (!FB.station.rulesRealm(state.player, state)) return out;
    const mine = playerBorderLands(state), mySovereign = FB.playerRealmId(state);
    const titles = heldTitleSets(state);
    for (const pid of mine) {
      for (const nb in (FB.world.adj[pid] || {})) {
        if (seen[nb] || FB.fabricatedClaimsOf(state).some(function (c) { return c.pid === nb; })) continue;
        const pr = FB.world.byId[nb], enemy = FB.warTargetDefender(state, 'player', nb);
        if (!pr || pr.wasteland || !enemy || enemy === 'player') continue;
        if (deJureCause(state, nb, titles)) continue;
        seen[nb] = 1;
        out.push(nb);
      }
    }
    return out;
  };

  FB.abandonFabricatedClaim = function (state) {
    const claim = FB.fabricatedClaimOf(state);
    if (!claim) return false;
    const pr = FB.world.byId[claim.pid];
    FB.consumeFabricatedClaim(state, claim.pid);
    FB.news(state, FB.msg('news.action.claim_abandoned',
      '📜 You abandon the claim to {province}.', { province: pr ? pr.name : '' }));
    return true;
  };

  /* =========================================================================
     RAIDING MECHANICS (FB.canRaid, FB.raidRange, FB.raidTargets,
     FB.calculateRaidSpoils, FB.executeRaid)
     ========================================================================= */

  function raidCharacterEligible(state, charId) {
    if (!state || !state.player) return null;
    const cid = charId || state.player.charId;
    const c = state.chars && state.chars[cid];
    if (!c) return null;
    const currentYear = (state.date && state.date.year) || 867;
    if (FB.ageOf(c, currentYear) < 16) return null;
    if (state.player.flags && state.player.flags.in_prison) return null;
    if (!FB.station.isLanded(state.player, state)) return null;
    return c;
  }

  FB.raidTerritorialShare = function (state, charId) {
    const c = raidCharacterEligible(state, charId);
    if (!c) return 0;
    if (FB.hasFaithRaidingTradition &&
        FB.hasFaithRaidingTradition(c.religion, state)) return 1;
    if (!FB.hasCulturalRaidingTradition ||
        !FB.hasCulturalRaidingTradition(c.culture, state)) return 0;
    const campaignCulture = state.cultures &&
      Object.prototype.hasOwnProperty.call(state.cultures, c.culture);
    if (!campaignCulture) return 1;
    return FB.identityTerritoryShare
      ? FB.identityTerritoryShare(
        state, 'culture', c.culture, 'player') : 0;
  };

  FB.raidMuster = function (state, charId) {
    const full = FB.playerLevy ? FB.playerLevy(state) : 120;
    return Math.max(0, Math.round(full * FB.clamp(
      FB.raidTerritorialShare(state, charId), 0, 1)));
  };

  FB.canOrganizeRaid = function (state, charId) {
    const c = raidCharacterEligible(state, charId);
    return !!(c && FB.hasRaidingTradition(
      c.culture, c.religion, state));
  };

  FB.canRaid = function (state, charId) {
    return FB.canOrganizeRaid(state, charId) &&
      FB.raidMuster(state, charId) > 0;
  };

  FB.raidOriginPids = function (state, charId) {
    if (!FB.canOrganizeRaid(state, charId)) return [];
    const p = state.player;
    const c = state.chars[charId || p.charId];
    let pids = p.provs && p.provs.length
      ? p.provs.slice() : (p.provinceId ? [p.provinceId] : []);
    const campaignCulture = state.cultures &&
      Object.prototype.hasOwnProperty.call(state.cultures, c.culture);
    const faithRaiding = FB.hasFaithRaidingTradition &&
      FB.hasFaithRaidingTradition(c.religion, state);
    if (!campaignCulture || faithRaiding) return pids;
    if (FB.station.isBaron(p, state)) {
      const home = p.homeSettlement !== undefined
        ? p.homeSettlement : (p.settlement !== undefined ? p.settlement : 0);
      return FB.settlementCultureShare && FB.settlementCultureShare(
        state, p.provinceId, Number(home) || 0, c.culture) > 0
        ? [p.provinceId] : [];
    }
    return pids.filter(function (pid) {
      return FB.countyCultureShare &&
        FB.countyCultureShare(state, pid, c.culture) > 0;
    });
  };

  FB.raidHasSupportedSeafaring = function (state, charId, originPid) {
    const c = raidCharacterEligible(state, charId);
    if (!c || !FB.cultureValue ||
        !FB.cultureValue(state, c.culture, 'doctrines.seafaring').value) {
      return false;
    }
    const campaignCulture = state.cultures &&
      Object.prototype.hasOwnProperty.call(state.cultures, c.culture);
    if (!campaignCulture) return true;
    if (originPid) {
      if (FB.station.isBaron(state.player, state) && originPid === state.player.provinceId) {
        const home = state.player.homeSettlement !== undefined
          ? state.player.homeSettlement
          : (state.player.settlement !== undefined ? state.player.settlement : 0);
        return !!(FB.settlementCultureShare && FB.settlementCultureShare(
          state, originPid, Number(home) || 0, c.culture) > 0);
      }
      return !!(FB.countyCultureShare &&
        FB.countyCultureShare(state, originPid, c.culture) > 0);
    }
    const origins = FB.raidOriginPids(state, charId);
    for (let i = 0; i < origins.length; i++) {
      if (FB.raidHasSupportedSeafaring(state, charId, origins[i])) return true;
    }
    return false;
  };

  FB.raidRange = function (state, charId) {
    let range = (FBDATA.balance && FBDATA.balance.raidBaseRange) || 2;
    const realmId = FB.playerRealmId ? FB.playerRealmId(state) : 'player';

    if (FB.hasCapability && FB.hasCapability(state, 'seafaring_raids', realmId)) {
      range += (FBDATA.balance && FBDATA.balance.raidLongshipRange) || 4;
    } else if (FB.raidHasSupportedSeafaring(state, charId)) {
      range += (FBDATA.balance && FBDATA.balance.raidLongshipRange) || 4;
    }
    if (FB.capabilityLevel) {
      range += FB.capabilityLevel(state, 'oceanic_navigation', realmId);
      if (FB.hasCapability(state, 'mounted_reach', realmId)) range += 1;
    }

    return range;
  };

  FB.raidRangePx = function (state, charId) {
    const realmId = FB.playerRealmId ? FB.playerRealmId(state) : 'player';
    const hasLongships = (FB.hasCapability &&
      FB.hasCapability(state, 'seafaring_raids', realmId)) ||
      FB.raidHasSupportedSeafaring(state, charId);

    // Pixel reaches come from the geography base's map scale
    // (europe_regional: 85px overland, about 2.4 county widths; 200px by sea)
    const cavalryPx = FB.mapScale('raidCavalryPx');
    const navigationPx = FB.mapScale('raidNavigationPx');
    let overlandPx = FB.mapScale('raidOverlandPx');
    if (FB.capabilityLevel) {
      overlandPx += cavalryPx * FB.capabilityLevel(state, 'mounted_reach', realmId);
    }

    // Naval reach with longships across open water
    let navalPx = 0;
    if (hasLongships) {
      navalPx = FB.mapScale('raidNavalPx');
      if (FB.capabilityLevel) {
        navalPx += navigationPx * FB.capabilityLevel(state, 'oceanic_navigation', realmId);
      }
    }

    return { overland: overlandPx, naval: navalPx };
  };

  let raidNavalReachWorld = null;
  let raidNavalReachable = null;

  function navalRaidReachable() {
    if (raidNavalReachWorld === FB.world && raidNavalReachable) {
      return raidNavalReachable;
    }
    const reachable = {};
    const coasts = [];
    const inlandPx = FB.mapScale('raidNavalInlandPx');
    for (let i = 0; i < FB.world.provs.length; i++) {
      if (FB.world.provs[i].coastal) coasts.push(FB.world.provs[i]);
    }
    for (let i = 0; i < FB.world.provs.length; i++) {
      const province = FB.world.provs[i];
      if (province.coastal) {
        reachable[province.id] = true;
        continue;
      }
      for (let k = 0; k < coasts.length; k++) {
        if (Math.hypot(province.sx - coasts[k].sx,
            province.sy - coasts[k].sy) <= inlandPx) {
          reachable[province.id] = true;
          break;
        }
      }
    }
    raidNavalReachWorld = FB.world;
    raidNavalReachable = reachable;
    return reachable;
  }

  function raidOriginContext(state, charId) {
    const realmId = FB.playerRealmId ? FB.playerRealmId(state) : 'player';
    const nationalLongships = FB.hasCapability &&
      FB.hasCapability(state, 'seafaring_raids', realmId);
    const range = FB.raidRangePx(state, charId);
    return {
      range:range,
      // River reach is immutable and shared across scans and executions.
      naval:range.naval > 0 ? navalRaidReachable() : {},
      origins:FB.raidOriginPids(state, charId).map(function (pid) {
        return { province:FB.world.byId[pid], seafaring:!!(nationalLongships ||
          FB.raidHasSupportedSeafaring(state, charId, pid)) };
      }).filter(function (origin) { return !!origin.province; })
    };
  }

  function closestRaidOrigin(context, target) {
    let distance = Infinity, pid = null;
    for (let i = 0; i < context.origins.length; i++) {
      const origin = context.origins[i], sp = origin.province;
      const sameLand = (sp.landmass && target.landmass && sp.landmass === target.landmass) ||
        (FB.world.waterAdj && FB.world.waterAdj[sp.id] && FB.world.waterAdj[sp.id][target.id]);
      const d = Math.hypot(target.sx - sp.sx, target.sy - sp.sy);
      if (d < distance && ((sameLand && d <= context.range.overland) ||
          (origin.seafaring && context.naval[target.id] && d <= context.range.naval))) {
        distance = d;
        pid = sp.id;
      }
    }
    return { pid:pid, distance:distance };
  }

  FB.raidTargets = function (state, charId, options) {
    const out = [];
    if (!FB.canRaid(state, charId) || !FB.world || !FB.world.byId) return out;
    const playerRealm = FB.playerRealmId ? FB.playerRealmId(state) : 'player';
    const originContext = raidOriginContext(state, charId);

    const startPids = originContext.origins.map(function (origin) {
      return origin.province.id;
    });
    if (!startPids.length) return out;

    const dist = {};
    const originByPid = {};
    for (let i = 0; i < startPids.length; i++) {
      const sp = startPids[i];
      dist[sp] = 0;
    }

    // Evaluate all target provinces by physical distance from raider territory
    for (let j = 0; j < FB.world.provs.length; j++) {
      const tp = FB.world.provs[j];
      if (tp.wasteland || dist[tp.id] === 0) continue;

      const closest = closestRaidOrigin(originContext, tp);
      const bestDistPx = closest.distance;
      originByPid[tp.id] = closest.pid;

      if (bestDistPx < Infinity) {
        dist[tp.id] = Math.max(1, Math.round(bestDistPx / 35));
      }
    }

    for (const pid in dist) {
      if (dist[pid] === 0) continue;
      const pr = FB.world.byId[pid];
      if (!pr || pr.wasteland) continue;
      const enemyRealm = state.owner && state.owner[pid];
      if (!enemyRealm || enemyRealm === playerRealm || enemyRealm === 'player') continue;
      if (state.holder && state.holder[pid] === 'player') continue;
      if (state.pacts && state.pacts[enemyRealm] && state.pacts[enemyRealm] > state.turn) continue;
      if (FB.areAllied && FB.areAllied(state, playerRealm, enemyRealm)) continue;

      // Check if passage to target is blocked by intermediate hostile forts
      const originPid = originByPid[pid] || startPids[0];
      const route = FB.raidMarchRoute
        ? FB.raidMarchRoute(state, originPid, pid, charId) : [pid];
      if (!route) continue;

      let intermediateCounties = 0;
      let intermediateForts = 0;
      for (let sIdx = 0; sIdx < route.length - 1; sIdx++) {
        const stepPid = route[sIdx];
        if (stepPid === originPid) continue;
        const stepOwner = state.owner && state.owner[stepPid];
        const isStepFriendly = (stepOwner === playerRealm || stepOwner === 'player' || (FB.areAllied && FB.areAllied(state, playerRealm, stepOwner)));
        if (!isStepFriendly) {
          intermediateCounties++;
          const stepFort = FB.fortAt ? FB.fortAt(state, stepPid) : null;
          if (stepFort && !stepFort.ruined && stepFort.level > 0) {
            intermediateForts++;
          }
        }
      }

      const r = state.realms && state.realms[enemyRealm];
      const fort = FB.fortAt ? FB.fortAt(state, pid) : null;
      const fortLevel = (fort && !fort.ruined) ? (Number(fort.level) || 0) : 0;
      const dev = (state.dev && state.dev[pid]) || pr.dev0 || pr.dev || 1;
      const pop = FB.countyPopulation ? FB.countyPopulation(state, pid) : 6000;
      const endowmentObj = FB.marketEndowments ? FB.marketEndowments(state, pid) : null;
      const endowments = (endowmentObj && Array.isArray(endowmentObj.tags)) ? endowmentObj.tags : (Array.isArray(endowmentObj) ? endowmentObj : []);
      const buildingCount = FB.standingBuildingCountIn(state, pid, true);

      let wealthScore = dev * 10 + buildingCount * 8 + endowments.length * 15;
      if (pr.coastal) wealthScore += 10;

      let hazardScore = fortLevel * 45 + intermediateForts * 30;
      if (r && r.rank) hazardScore += r.rank * 5;

      out.push({
        pid: pid,
        originPid: originPid,
        name: pr.name,
        terrain: pr.terrain,
        coastal: !!pr.coastal,
        distance: dist[pid],
        route: route,
        intermediateCounties: intermediateCounties,
        intermediateForts: intermediateForts,
        realmId: enemyRealm,
        realmName: r ? r.name : enemyRealm,
        rulerName: r && r.ruler ? r.ruler.name : FB.T('Local Lord'),
        fortLevel: fortLevel,
        fortName: fort && !fort.ruined ? (FBDATA.fortifications && FBDATA.fortifications[fort.id] ? FBDATA.fortifications[fort.id].name : FB.T('Fort')) : FB.T('Unfortified'),
        dev: dev,
        pop: pop,
        endowments: endowments,
        buildingCount: buildingCount,
        wealthScore: wealthScore,
        hazardScore: hazardScore
      });
      if (options && options.firstOnly) return out;
    }

    out.sort(function (a, b) {
      return (b.wealthScore - b.hazardScore * 0.5) - (a.wealthScore - a.hazardScore * 0.5) ||
        (a.distance - b.distance) || (a.name < b.name ? -1 : 1);
    });

    return out;
  };

  FB.raidMarchRoute = function (state, fromPid, toPid, charId) {
    if (!fromPid || !toPid || fromPid === toPid || !FB.world || !FB.world.byId) return [toPid];
    const fromPr = FB.world.byId[fromPid];
    const toPr = FB.world.byId[toPid];
    if (!fromPr || !toPr) return [toPid];

    const playerRealm = FB.playerRealmId ? FB.playerRealmId(state) : 'player';
    const hasLongships = (FB.hasCapability &&
      FB.hasCapability(state, 'seafaring_raids', playerRealm)) ||
      (FB.raidHasSupportedSeafaring &&
        FB.raidHasSupportedSeafaring(state, charId, fromPid));

    function isHostileFort(pid) {
      if (pid === fromPid || pid === toPid) return false;
      const owner = state.owner && state.owner[pid];
      if (owner === playerRealm || owner === 'player' || (FB.areAllied && FB.areAllied(state, playerRealm, owner))) {
        return false;
      }
      const fort = FB.fortAt ? FB.fortAt(state, pid) : null;
      return !!(fort && !fort.ruined && fort.level > 0);
    }

    // 1. Same landmass overland path avoiding intermediate hostile forts
    const sameLand = (fromPr.landmass && toPr.landmass && fromPr.landmass === toPr.landmass) ||
                     (FB.world.waterAdj && FB.world.waterAdj[fromPid] && FB.world.waterAdj[fromPid][toPid]);

    if (sameLand && FB.world.adj) {
      const prev = {};
      prev[fromPid] = fromPid;
      const q = [fromPid];
      let found = false;

      for (let qi = 0; qi < q.length; qi++) {
        const cur = q[qi];
        const neighbors = [];
        const adj = FB.world.adj[cur] || {};
        for (const nb in adj) neighbors.push(nb);
        const wadj = FB.world.waterAdj && FB.world.waterAdj[cur];
        if (wadj) for (const nb in wadj) if (neighbors.indexOf(nb) < 0) neighbors.push(nb);

        for (let i = 0; i < neighbors.length; i++) {
          const nb = neighbors[i];
          if (prev[nb] !== undefined) continue;
          if (isHostileFort(nb)) continue; // Intermediate hostile fort blocks passage!
          prev[nb] = cur;
          if (nb === toPid) {
            found = true;
            break;
          }
          q.push(nb);
        }
        if (found) break;
      }

      if (found) {
        const path = [toPid];
        let step = toPid;
        while (step !== fromPid) {
          step = prev[step];
          if (step !== fromPid) path.unshift(step);
        }
        return path;
      }
    }

    // 2. Naval longship expedition (can land on coast to bypass overland forts)
    if (hasLongships) {
      if (toPr.coastal) {
        return [toPid];
      }
      let bestCoast = null;
      let minCoastDist = Infinity;
      let bestInlandPath = null;

      for (let i = 0; i < FB.world.provs.length; i++) {
        const cp = FB.world.provs[i];
        if (cp.coastal && !cp.wasteland && cp.landmass === toPr.landmass) {
          const d = Math.hypot(toPr.sx - cp.sx, toPr.sy - cp.sy);
          if (d < minCoastDist) {
            if (cp.id === toPid) {
              minCoastDist = d;
              bestCoast = cp.id;
              bestInlandPath = [toPid];
            } else if (FB.world.adj) {
              const prev = {}; prev[cp.id] = cp.id;
              const q = [cp.id];
              let f = false;
              for (let qi = 0; qi < q.length; qi++) {
                const cur = q[qi];
                const adj = FB.world.adj[cur] || {};
                for (const nb in adj) {
                  if (prev[nb] !== undefined || isHostileFort(nb)) continue;
                  prev[nb] = cur;
                  if (nb === toPid) { f = true; break; }
                  q.push(nb);
                }
                if (f) break;
              }
              if (f) {
                const path = [toPid];
                let step = toPid;
                while (step !== cp.id) {
                  step = prev[step];
                  if (step !== cp.id) path.unshift(step);
                }
                minCoastDist = d;
                bestCoast = cp.id;
                bestInlandPath = path;
              }
            }
          }
        }
      }
      if (bestInlandPath) {
        return bestInlandPath;
      }
    }

    // Completely blocked by intermediate forts
    return null;
  };

  FB.calculateRaidSpoils = function (state, targetPid, strategy, charId, preview, previewOptions) {
    const force = preview && previewOptions && previewOptions.force;
    const previewTarget = preview && previewOptions && previewOptions.target;
    const previewShared = preview && previewOptions && previewOptions.shared;
    const pr = FB.world.byId[targetPid];
    const dev = previewTarget ? previewTarget.dev :
      ((state.dev && state.dev[targetPid]) || (pr && (pr.dev0 || pr.dev)) || 1);
    const pop = previewTarget ? previewTarget.pop :
      (FB.countyPopulation ? FB.countyPopulation(state, targetPid) : 6000);
    const fort = previewTarget ? null : (FB.fortAt ? FB.fortAt(state, targetPid) : null);
    const fortLevel = previewTarget ? previewTarget.fortLevel :
      ((fort && !fort.ruined) ? (Number(fort.level) || 0) : 0);
    const endowmentObj = previewTarget ? null :
      (FB.marketEndowments ? FB.marketEndowments(state, targetPid) : null);
    const endowments = previewTarget ? (previewTarget.endowments || []) :
      ((endowmentObj && Array.isArray(endowmentObj.tags)) ? endowmentObj.tags :
        (Array.isArray(endowmentObj) ? endowmentObj : []));
    const buildings = preview ? [] :
      (FB.builtIn ? FB.builtIn(state, targetPid).filter(function (b) { return !b.ruined; }) : []);
    const buildingCount = previewTarget ? previewTarget.buildingCount :
      (preview && FB.standingBuildingCountIn
        ? FB.standingBuildingCountIn(state, targetPid, true) : buildings.length);

    const cid = charId || state.player.charId;
    const c = state.chars && state.chars[cid];
    let mar;
    let prowess;
    if (previewShared && previewShared.charId === cid &&
        previewShared.martial !== undefined) {
      mar = previewShared.martial;
      prowess = previewShared.prowess;
    } else {
      mar = FB.skillOf ? FB.skillOf(c, 'mar') : 10;
      prowess = (c && c.prowess) || 10;
      if (previewShared) {
        previewShared.charId = cid;
        previewShared.martial = mar;
        previewShared.prowess = prowess;
      }
    }

    const isSack = strategy === 'sack';
    const mult = isSack ? 1.35 : 0.65;

    const p = state.player;
    const raidOrigins = force ? [force.at] : FB.raidOriginPids
      ? FB.raidOriginPids(state, charId) : [];
    const homePid = previewTarget && previewTarget.originPid ||
      (pr && closestRaidOrigin(raidOriginContext(state, charId), pr).pid) ||
      raidOrigins[0] || p.provinceId || (p.provs && p.provs[0]);
    const playerRealm = force ? force.realm : FB.playerRealmId ? FB.playerRealmId(state) : 'player';

    // 1. Initial Raider Strength
    let initialMen;
    if (force) {
      initialMen = force.men;
    } else if (previewShared && previewShared.initialMen !== undefined) {
      initialMen = previewShared.initialMen;
    } else {
      initialMen = FB.raidMuster
        ? FB.raidMuster(state, charId)
        : ((FB.playerLevy ? FB.playerLevy(state) : 0) || 120);
      if (previewShared) previewShared.initialMen = initialMen;
    }
    let currentMen = initialMen;
    let totalCasualties = 0;
    let wounded = false;
    let stoppedProvince = null;
    let repelled = false;
    const marchSkirmishes = [];

    // Calculate march route through intermediate counties (respecting fort zone of control)
    const route = previewTarget && previewTarget.route ? previewTarget.route :
      (FB.raidMarchRoute
        ? FB.raidMarchRoute(state, homePid, targetPid, charId) : [targetPid]);
    if (!route || !route.length) {
      return {
        targetPid: targetPid,
        originPid: homePid,
        strategy: strategy,
        success: false,
        victoryGrade: 'repelled',
        combatAdvantage: 0.1,
        stoppedProvince: 'fort_blocked',
        route: [],
        marchSkirmishes: [{ pid: targetPid, name: pr ? pr.name : targetPid, casualties: 0, repelled: true, defenders: 100 }],
        raiderMen: initialMen,
        survivingMen: initialMen,
        garrisonMen: 100,
        gold: 0,
        prestige: -20,
        goods: { provisions:0, wares:0, materials:0, transport:0, luxuries:0 },
        popLoss: 0,
        captives: 0,
        ruinedBuildings: [],
        devLoss: false,
        casualties: 0,
        wounded: false
      };
    }

    let finalAdvantage = 1;
    // defenders the warband actually faces at the target under the chosen
    // strategy — the picker shows this next to the risk label, so it must be
    // the effective force (Swift Skirmishes slip past most of the garrison),
    // not the raw muster
    let targetEffectiveDef = 0;

    // 2. Sequential combat simulation across all counties along the march
    for (let step = 0; step < route.length; step++) {
      const stepPid = route[step];
      const stepPr = FB.world.byId[stepPid];
      if (!stepPr || stepPr.wasteland) continue;

      const stepOwner = state.owner && state.owner[stepPid];
      const isHomeOrAlly = (stepOwner === playerRealm || stepOwner === 'player' ||
                           (FB.areAllied && FB.areAllied(state, playerRealm, stepOwner)));

      // Friendly territory passed unhindered
      if (isHomeOrAlly && stepPid !== targetPid) {
        continue;
      }

      let stepData = previewShared && previewShared.steps && previewShared.steps[stepPid];
      if (!stepData) {
        const stepFort = FB.fortAt ? FB.fortAt(state, stepPid) : null;
        stepData = {
          dev:(state.dev && state.dev[stepPid]) ||
            (stepPr && (stepPr.dev0 || stepPr.dev)) || 1,
          fortLevel:(stepFort && !stepFort.ruined) ?
            (Number(stepFort.level) || 0) : 0
        };
        if (previewShared) {
          previewShared.steps = previewShared.steps || {};
          previewShared.steps[stepPid] = stepData;
        }
      }
      const stepDev = stepData.dev;
      const stepFortLevel = stepData.fortLevel;
      let stepRealmMen = 0;
      let stepRealmDev = 0;
      if (stepOwner && (stepOwner !== 'player' || force)) {
        if (previewShared) {
          previewShared.realmMen = previewShared.realmMen || {};
          previewShared.realmDev = previewShared.realmDev || {};
        }
        if (FB.realmDefensiveStrength) {
          if (previewShared && Object.prototype.hasOwnProperty.call(
              previewShared.realmMen, stepOwner)) {
            stepRealmMen = previewShared.realmMen[stepOwner];
          } else {
            stepRealmMen = FB.realmDefensiveStrength(state, stepOwner);
            if (previewShared) previewShared.realmMen[stepOwner] = stepRealmMen;
          }
        }
        if (FB.realmStrength) {
          if (previewShared && Object.prototype.hasOwnProperty.call(
              previewShared.realmDev, stepOwner)) {
            stepRealmDev = previewShared.realmDev[stepOwner];
          } else {
            stepRealmDev = FB.realmStrength(state, stepOwner);
            if (previewShared) previewShared.realmDev[stepOwner] = stepRealmDev;
          }
        }
      }

      // Base defensive power: county population levies + dedicated fort garrison
      let stepDefenders = stepDev * 18;
      if (stepFortLevel > 0) {
        const fortDef = FBDATA.fortLevels && FBDATA.fortLevels[stepFortLevel];
        const baseG = (fortDef && fortDef.garrison) || (stepFortLevel * 45);
        // Dedicated garrison troops have a 3.5x force-multiplier behind fortified defenses
        stepDefenders += Math.round(baseG * 3.5);
      }
      if (stepRealmMen > 0) {
        /* the county's own share of its realm's host — levies are raised in
           proportion to county development — answers the raid: a border
           hamlet of a great kingdom faces only its own muster, not a flat
           tithe of the entire realm, while a one-county petty realm defends
           home with everything it has */
        const realmShare = stepRealmDev > 0 ? Math.min(1, stepDev / stepRealmDev) : 0;
        stepDefenders += Math.round(stepRealmMen * realmShare);
      }
      stepDefenders = Math.max(30, stepDefenders);

      const isTarget = (stepPid === targetPid);
      // Fort defense multiplier: storming stone walls and battlements in a Deep Sack faces massive defensive advantages
      if (isTarget && stepFortLevel > 0 && isSack) {
        stepDefenders = Math.round(stepDefenders * (1 + stepFortLevel * 0.55));
      }

      // Effective defenders: target county faces full assault; intermediate passage counties are border garrisons/patrols
      const effectiveDef = isTarget
        ? (isSack ? stepDefenders : Math.max(20, Math.round(stepDefenders * 0.35)))
        : (isSack ? Math.max(20, Math.round(stepDefenders * 0.65)) : Math.max(12, Math.round(stepDefenders * 0.22)));

      const raiderPower = Math.round(currentMen * (1 + (mar * 0.03) + (prowess * 0.015)));
      const stepAdv = raiderPower / (raiderPower + effectiveDef);

      if (isTarget) {
        finalAdvantage = stepAdv;
        targetEffectiveDef = effectiveDef;
      }

      if (stepAdv < 0.38) {
        // Repelled in this county!
        repelled = true;
        stoppedProvince = stepPid;
        // Catastrophic slaughter at the walls or in fierce defense
        const casFrac = stepFortLevel > 0
          ? 0.40 + (0.45 - stepAdv) * 0.55
          : 0.25 + (0.50 - stepAdv) * 0.45;
        const cas = Math.max(15, Math.round(currentMen * Math.min(0.70, casFrac)));
        totalCasualties += cas;
        currentMen = Math.max(0, currentMen - cas);
        if (!preview && FB.chance(0.55)) wounded = true;
        marchSkirmishes.push({
          pid: stepPid,
          name: stepPr.name,
          casualties: cas,
          repelled: true,
          defenders: stepDefenders
        });
        break;
      }

      // Break through / overcome local defenders
      let cas = 0;
      if (isTarget && stepFortLevel > 0 && isSack) {
        // Direct storming of a fortified stronghold: scaling walls under missile and boiling oil fire
        // Baseline assault casualties scale steeply with fort level: Tier 1: 12-18%, Tier 2: 20-30%, Tier 3: 28-40%, Tier 4: 38-52%
        let fortAssaultBase = 0.08 + stepFortLevel * 0.08;
        if (stepAdv < 0.52) {
          fortAssaultBase += (0.55 - stepAdv) * 0.40; // Heavy assault resistance
        }
        cas = Math.max(12 * stepFortLevel, Math.round(currentMen * Math.min(0.55, fortAssaultBase)));
        if (!preview && stepFortLevel >= 2 && FB.chance(0.25)) wounded = true;
      } else if (stepAdv < 0.48) {
        // Contested field skirmish
        const casFrac = 0.08 + (0.55 - stepAdv) * 0.28;
        cas = Math.max(5, Math.round(currentMen * Math.min(0.22, casFrac)));
        if (!preview && FB.chance(0.15)) wounded = true;
      } else if (stepFortLevel > 0 || effectiveDef > 100) {
        // Light attrition against garrisons / outer crofts
        cas = Math.max(2, Math.round(currentMen * 0.045));
      } else {
        // Unfortified open countryside skirmish
        cas = Math.max(1, Math.round(currentMen * 0.025));
      }

      totalCasualties += cas;
      currentMen = Math.max(1, currentMen - cas);
      marchSkirmishes.push({
        pid: stepPid,
        name: stepPr.name,
        casualties: cas,
        repelled: false,
        defenders: stepDefenders
      });
    }

    const success = !repelled;
    let victoryGrade = 'triumphant';
    if (!success) {
      victoryGrade = 'repelled';
    } else if (finalAdvantage < 0.52 || totalCasualties >= Math.round(initialMen * 0.18)) {
      victoryGrade = 'costly';
    }

    // Plunder scales with remaining raider strength after fighting through route
    const hostSurvivalFrac = Math.max(0.40, currentMen / Math.max(1, initialMen));

    let baseGold = Math.round((dev * 7 + mar * 2 + (isSack ? 30 : 12)) * mult * hostSurvivalFrac);
    if (buildingCount) baseGold += Math.round(buildingCount * 6 * mult * hostSurvivalFrac);
    baseGold += Math.round(FB.marketRaidYield(endowments, 'gold') * mult * hostSurvivalFrac);
    if (fortLevel > 0) {
      const fortDampener = Math.max(0.40, 1 - fortLevel * (isSack ? 0.12 : 0.20));
      baseGold = Math.round(baseGold * fortDampener);
    }
    baseGold = Math.max(8, baseGold);

    if (victoryGrade === 'costly') {
      baseGold = Math.round(baseGold * 0.65);
    } else if (!success) {
      baseGold = 0;
    }

    const goods = { provisions:0, wares:0, materials:0, transport:0, luxuries:0 };
    if (success) {
      goods.provisions = Math.round((10 + dev * 2) * mult * hostSurvivalFrac);
      goods.provisions += Math.round(FB.marketRaidYield(endowments, 'provisions') * mult * hostSurvivalFrac);
      goods.wares = Math.round(FB.marketRaidYield(endowments, 'wares', 4) * mult * hostSurvivalFrac);
      goods.materials = Math.round(FB.marketRaidYield(endowments, 'materials', 3) * mult * hostSurvivalFrac);
      goods.transport = Math.round(FB.marketRaidYield(endowments, 'transport') * mult * hostSurvivalFrac);
      goods.luxuries = Math.round(FB.marketRaidYield(endowments, 'luxuries', isSack ? 3 : 0) * mult * hostSurvivalFrac);
      if (victoryGrade === 'costly') {
        for (const k in goods) goods[k] = Math.round(goods[k] * 0.60);
      }
    }

    const popRate = isSack ? 0.045 : 0.018;
    const popLoss = success ? Math.max(40, Math.round(pop * popRate * hostSurvivalFrac * (victoryGrade === 'costly' ? 0.65 : 1.0))) : 0;
    const captives = success ? Math.max(15, Math.round(popLoss * 0.45 * hostSurvivalFrac)) : 0;

    const ruinedBuildingIds = [];
    if (success && isSack && buildings.length) {
      const ruinChance = Math.max(0.15, 0.45 - fortLevel * 0.08);
      for (let i = 0; i < buildings.length; i++) {
        if (!preview && FB.chance(ruinChance)) {
          ruinedBuildingIds.push(buildings[i].id);
        }
      }
    }

    let devLoss = false;
    if (!preview && success && isSack && dev >= 3 && fortLevel <= 1 && FB.chance(0.20)) {
      devLoss = true;
    }

    let prestigeChange = 0;
    if (success) {
      prestigeChange = Math.round(isSack ? 15 + dev * 2 : 8);
      if (victoryGrade === 'costly') prestigeChange = Math.round(prestigeChange * 0.60);
    } else {
      prestigeChange = -Math.round(20 + dev * 2);
    }

    const targetDefenders = targetEffectiveDef ||
      (marchSkirmishes.length ? marchSkirmishes[marchSkirmishes.length - 1].defenders : 40);

    return {
      targetPid: targetPid,
      originPid: homePid,
      strategy: strategy,
      success: success,
      victoryGrade: victoryGrade,
      combatAdvantage: finalAdvantage,
      stoppedProvince: stoppedProvince,
      route: route,
      marchSkirmishes: marchSkirmishes,
      raiderMen: initialMen,
      survivingMen: currentMen,
      garrisonMen: targetDefenders,
      gold: baseGold,
      prestige: prestigeChange,
      goods: goods,
      popLoss: popLoss,
      captives: captives,
      ruinedBuildings: ruinedBuildingIds,
      devLoss: devLoss,
      casualties: totalCasualties,
      wounded: wounded
    };
  };

  /* A local mobile sortie uses the existing skirmish/fort model, with its
     actual host instead of a territorial muster. Only existing coin and food
     can be taken; no occupation, conquest or abstract reward is applied. */
  FB.boundedPillageQuote = function (s,army,pid,limits,commander) {
    const pr=FB.world.byId[pid], stock=FB.marketProvisionSnapshot(s,pid), holder=s.holder[pid];
    if (!army || !commander || !pr || !stock || !holder || !limits || !s.treasuryAccounting ||
        s.treasuryAccounting.mode!=='active' || !FB.treasuryCounterparty(s,holder) || !FB.treasuryCounterparty(s,army.realm)) return null;
    const detached=JSON.parse(JSON.stringify(s));
    const result=FB.calculateRaidSpoils(detached,pid,'skirmish',commander.id,true,{force:army,
      shared:{charId:commander.id,martial:FB.skillSnapshot(s,commander,'mar'),prowess:commander.prowess || 10},
      target:{dev:s.dev[pid] || 1,pop:FB.countyPopulation(s,pid),fortLevel:(FB.fortAt(s,pid) || {}).level || 0,
        buildingCount:0,endowments:[],originPid:army.at,route:[pid]}});
    const gold=result.success ? Math.min(limits.maxGold,Math.floor(FB.treasuryAvailable(s,holder)*limits.stockShare)) : 0;
    // Whole units preserve market rounding exactly, even for fractional stocks.
    const carriage=FB.mobile.hostSupplySnapshot(detached,army);
    const food=result.success ? Math.min(limits.maxFood,Math.floor(stock.stock*limits.stockShare),
      Math.floor(carriage.capacity*Math.max(0,army.men-result.casualties)/Math.max(1,army.men))) : 0;
    return {schema:1,turn:s.turn,countyId:pid,holderId:holder,hostId:army.id,men:army.men,
      defenders:result.garrisonMen,success:result.success,casualties:Math.min(army.men,result.casualties),gold:gold,food:food};
  };
  FB.commitBoundedPillage = function (s,army,pid,limits,commander,reviewed) {
    const q=FB.boundedPillageQuote(s,army,pid,limits,commander);
    if (!q || JSON.stringify(q)!==JSON.stringify(reviewed)) return false;
    const row=FB.mobile.row(s,army.realm), camp=FB.mobile.migration(s,army.realm);
    if (!row || army.at!==camp.at || row.food+q.food>1000000000000) return false;
    if (q.gold && !FB.treasuryTransfer(s,q.holderId,army.realm,q.gold)) return false;
    if (q.food) {FB.marketWithdrawProvisions(s,pid,q.food);row.food+=q.food;}
    FB.applyHostLosses(army,q.casualties,s);
    row.lastRaid=JSON.parse(JSON.stringify(q));
    if (q.success) {
      FB.addMarketShock(s,{pid:pid,source:'raid_devastation',severe:true,production:-0.20,demand:0.15,flow:-0.25,seasons:4});
      if (s.player.provinceId===pid && !FB.station.isLanded(s.player,s)) FB.queueLifecycleEvents(s,'home_raid',{});
    }
    FB.news(s,FB.msg('news.mobile.raid',
      '{realm} raids {province}: {money:gold} and {food} food taken, {casualties} fighters lost.',
      {realm:FB.realmNameParam(s,army.realm),province:FB.world.byId[pid].name,gold:q.gold,food:q.food,casualties:q.casualties}));
    if (army.men<(FBDATA.balance.armyMinMen || 40)) FB.disbandArmy(s,army);
    return true;
  };
  FB.executeRaid = function (state, targetPid, strategy, charId, captiveChoice) {
    if (FB.raidMuster && FB.raidMuster(state, charId) <= 0) return false;
    const spoils = FB.calculateRaidSpoils(state, targetPid, strategy, charId);
    const p = state.player;
    const pr = FB.world.byId[targetPid];
    const targetRid = state.owner && state.owner[targetPid];
    const homePid = spoils.originPid || p.provinceId ||
      (p.provs && p.provs[0]);

    p.gold = (Number(p.gold) || 0) + spoils.gold;
    p.prestige = (Number(p.prestige) || 0) + spoils.prestige;

    // Apply casualties to player home county / levy pool
    if (spoils.casualties > 0 && homePid && FB.changeCountyPopulation) {
      FB.changeCountyPopulation(state, homePid, -spoils.casualties, 'raid_casualties');
    }
    // Severe casualties or repelled raid triggers army recovery / rearm window;
    // the floor remembers the expedition's surviving strength, so the home
    // host reads what actually marched back, not a shattered remnant
    if (!spoils.success || spoils.casualties >= 30) {
      state.armyDown = state.armyDown || {};
      state.armyDown.player = state.turn;
      state.armyDownSurvival = state.armyDownSurvival || {};
      state.armyDownSurvival.player = {
        turn: state.turn,
        frac: Math.max(0.15, Math.round((spoils.survivingMen / Math.max(1, spoils.raiderMen)) * 100) / 100)
      };
    }

    if (spoils.success) {
      captiveChoice = captiveChoice || 'settle';
      spoils.captiveChoice = captiveChoice;
      var settledCaptives = 0;
      if (captiveChoice === 'settle') {
        if (FB.moveCommunityPopulation && homePid) {
          settledCaptives = FB.moveCommunityPopulation(
            state, targetPid, homePid, spoils.captives, 'raid_captives').count;
        }
      } else if (captiveChoice === 'bond') {
        p.bondedWorkers = (p.bondedWorkers || 0) + Math.max(1, Math.round(spoils.captives / 25));
      } else if (captiveChoice === 'ransom') {
        const extraGold = Math.round(spoils.captives * 0.25);
        p.gold += extraGold;
        p.prestige += 10;
        spoils.ransomGold = extraGold;
      }
      if (FB.changeCountyPopulation) {
        FB.changeCountyPopulation(state, targetPid,
          -Math.max(0, spoils.popLoss - settledCaptives), 'raid_losses');
      }

      if (spoils.ruinedBuildings.length && state.buildings && state.buildings[targetPid]) {
        const bList = state.buildings[targetPid];
        let buildingsChanged = false;
        for (let i = 0; i < bList.length; i++) {
          if (spoils.ruinedBuildings.indexOf(bList[i].id) >= 0) {
            bList[i].ruined = true;
            buildingsChanged = true;
          }
        }
        if (buildingsChanged && FB.invalidateBuildingIndex) {
          FB.invalidateBuildingIndex(state, targetPid);
        }
        if (buildingsChanged && FB.reconcileSettlementCommunities) {
          FB.reconcileSettlementCommunities(state, targetPid);
        }
      }

      if (spoils.devLoss && state.dev && state.dev[targetPid] > 1) {
        state.dev[targetPid] = Math.max(1, state.dev[targetPid] - 1);
        if (FB.reconcileSettlementCommunities) {
          FB.reconcileSettlementCommunities(state, targetPid);
        }
      }

      if (FB.addMarketShock) {
        FB.addMarketShock(state, {
          pid: targetPid,
          source: 'raid_devastation',
          severe: true,
          production: strategy === 'sack' ? -0.35 : -0.20,
          demand: 0.15,
          flow: -0.25,
          seasons: (FBDATA.balance && FBDATA.balance.raidMarketShockSeasons) || 4
        });
      }
    } else {
      if (targetRid && targetRid !== 'player' && state.realms && state.realms[targetRid]) {
        const tr = state.realms[targetRid];
        tr.prestige = (Number(tr.prestige) || 0) + 15;
      }
    }

    if (targetRid && targetRid !== 'player' && FB.adjustStanding) {
      const penalty = (FBDATA.balance && FBDATA.balance.raidStandingPenalty) || -25;
      FB.adjustStanding(state, FB.political.realmReference(targetRid), penalty, 'deed:raid_expedition');
    }

    FB.riseFollowers.fight(state, !!spoils.success, true);
    // A ruler who shares spoils decides later who gets this money.
    if (spoils.success) FB.warSpoils.gain(state, spoils.gold + (spoils.ransomGold || 0));

    if (spoils.wounded && state.chars && state.chars[p.charId]) {
      const me = state.chars[p.charId];
      if (FB.addTrait) FB.addTrait(me, 'wounded');
    }

    const cdDays = (FBDATA.balance && FBDATA.balance.raidCooldownDays) || 180;
    p.raidCooldownUntil = state.turn + cdDays;
    let hostileReport = null;
    if (FB.recordHostileEvent) {
      hostileReport = FB.recordHostileEvent(state, {
        kind:'raid', targetPid:targetPid, targetRealmId:targetRid || null,
        strategy:strategy, success:!!spoils.success,
        victoryGrade:spoils.victoryGrade || null,
        combatAdvantage:spoils.combatAdvantage,
        stoppedProvince:spoils.stoppedProvince || null,
        marchSkirmishes:(spoils.marchSkirmishes || []).map(function (step) {
          return {
            pid:step.pid, casualties:step.casualties || 0,
            repelled:!!step.repelled, defenders:step.defenders || 0
          };
        }),
        raiderMen:spoils.raiderMen, survivingMen:spoils.survivingMen,
        garrisonMen:spoils.garrisonMen, casualties:spoils.casualties,
        wounded:!!spoils.wounded, gold:spoils.gold,
        ransomGold:spoils.ransomGold || 0, prestige:spoils.prestige,
        goods:spoils.goods || {}, captives:spoils.captives,
        captiveChoice:spoils.captiveChoice || null,
        popLoss:spoils.popLoss, ruinedBuildings:spoils.ruinedBuildings || [],
        devLoss:!!spoils.devLoss
      });
      if (hostileReport) spoils.hostileReportId = hostileReport.id;
    }
    p.lastRaid = {
      targetPid: targetPid,
      strategy: strategy,
      turn: state.turn,
      success: spoils.success,
      reportId: hostileReport && hostileReport.id || null
    };

    if (FB.news) {
      if (spoils.success) {
        FB.news(state, FB.msg('news.raid.success',
          '⚔ Your raid on {province} returns victorious: {money:gold} gold, provisions, and {captives} captives.', {
            province: pr ? pr.name : targetPid,
            gold: spoils.gold,
            captives: spoils.captives
          }), { hostileReportId:hostileReport && hostileReport.id || '' });
      } else {
        FB.news(state, FB.msg('news.raid.repelled',
          '🛡 Your raid on {province} was repelled by the defending garrison with {casualties} casualties.', {
            province: pr ? pr.name : targetPid,
            casualties: spoils.casualties
          }), { hostileReportId:hostileReport && hostileReport.id || '' });
      }
    }

    return spoils;
  };

  FB.fns.fabricate_claim_success = function (state, ctx) {
    const pid = ctx && ctx.pid;
    if (pid && FB.world.byId[pid] &&
        FB.claimCandidates(state).indexOf(pid) >= 0) {
      FB.saveFabricatedClaim(state, pid);
      FB.news(state, FB.msg('news.action.claim_fabricated',
        '📜 Witnesses and ink establish your claim to {province}.',
        { province: FB.world.byId[pid].name }));
    }
    FB.fns.plot_end(state);
  };

  FB.fns.fabricate_claim_failure = function (state) {
    state.player.prestige = Math.max(0, state.player.prestige - 5);
    FB.news(state, FB.msg('news.action.claim_failed',
      '📜 The false witnesses unravel. This attempt establishes no claim, and your name suffers.', {}));
    FB.fns.plot_end(state);
  };

  function plotRealmContext(state, id, ctx) {
    if (!FB.activePlotContext(state, id, ctx)) return null;
    const rid = ctx && ctx.realmId;
    const realm = rid && state.realms[rid];
    return realm && realm.alive ? realm : null;
  }

  FB.fns.plot_correspondence_steal = function (state, ctx) {
    const realm = plotRealmContext(state, 'diplomatic_correspondence', ctx);
    if (!realm) {
      if (state.player.plot &&
          state.player.plot.id === 'diplomatic_correspondence') FB.fns.plot_end(state);
      return false;
    }
    FB.adjustStanding(state, FB.political.realmReference(realm.id), -12,
      'plot:correspondence_stolen');
    state.player.prestige += 7;
    const war = realm.war;
    FB.news(state, war
      ? FB.msg('news.plot.correspondence_war',
        '✉ Stolen letters show {realm} committed to war with {enemy}.', {
          realm:FB.realmNameParam(state, realm),
          enemy:state.realms[war.enemy] ? FB.realmNameParam(state, state.realms[war.enemy]) :
            FB.messageParam(FB.message('fx.param.the_enemy', {}))
        })
      : FB.msg('news.plot.correspondence_temper', {
        forms:{
          select:'value', param:'temper', cases:{
            bellicose:'✉ Stolen letters expose {realm}’s court as dangerously bellicose; no war order is presently sealed.',
            cautious:'✉ Stolen letters expose {realm}’s court as cautious; no war order is presently sealed.',
            other:'✉ Stolen letters expose {realm}’s court as watchful; no war order is presently sealed.'
          }
        }
      }, {
        realm:FB.realmNameParam(state, realm),
        temper:realm.aggression >= 0.65 ? 'bellicose' :
          (realm.aggression <= 0.25 ? 'cautious' : 'watchful')
      }));
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_correspondence_preserve = function (state, ctx) {
    const realm = plotRealmContext(state, 'diplomatic_correspondence', ctx);
    if (!realm) {
      if (state.player.plot &&
          state.player.plot.id === 'diplomatic_correspondence') FB.fns.plot_end(state);
      return false;
    }
    FB.adjustStanding(state, FB.political.realmReference(realm.id), 10,
      'plot:correspondence_preserved');
    if (state.pacts && state.pacts[realm.id] > state.turn) {
      state.pacts[realm.id] += 90;
    }
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_correspondence_provoke = function (state, ctx) {
    const realm = plotRealmContext(state, 'diplomatic_correspondence', ctx);
    if (!realm) {
      if (state.player.plot &&
          state.player.plot.id === 'diplomatic_correspondence') FB.fns.plot_end(state);
      return false;
    }
    FB.adjustStanding(state, FB.political.realmReference(realm.id), -18,
      'plot:correspondence_forged');
    FB.setForeignPolicy(state, realm.id, -1);
    state.player.prestige += 5;
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_correspondence_failure = function (state, ctx) {
    const realm = plotRealmContext(state, 'diplomatic_correspondence', ctx);
    if (realm) {
      FB.adjustStanding(state, FB.political.realmReference(realm.id), -15,
        'plot:correspondence_exposed');
      if (state.pacts && state.pacts[realm.id] > state.turn + 90) {
        state.pacts[realm.id] -= 90;
      }
    }
    FB.fns.plot_end(state);
    return !!realm;
  };

  function politicalRival(state, ctx) {
    if (!FB.activePlotContext(state, 'rival_claimant', ctx)) return null;
    const rival = ctx && state.chars[ctx.characterId];
    return rival && !rival.dead && state.roles.rival === rival.id ? rival : null;
  }

  FB.fns.plot_rival_discredit = function (state, ctx) {
    const rival = politicalRival(state, ctx);
    if (!rival) {
      if (state.player.plot && state.player.plot.id === 'rival_claimant') {
        FB.fns.plot_end(state);
      }
      return false;
    }
    let consequence = 'standing';
    if (rival.restorationRight) {
      delete rival.restorationRight;
      consequence = 'claim';
    } else if (FB.retainerRecord && FB.retainerRecord(state, rival.id)) {
      FB.removeRetainer(state, rival.id, 'dismissed');
      consequence = 'office';
    } else if (ctx.institution === 'council' && ctx.realmId &&
        state.council && state.council.seats && FB.councilDismiss) {
      for (const seatId in state.council.seats) {
        if (state.council.seats[seatId] === ctx.realmId) {
          if (FB.councilDismiss(state, seatId)) consequence = 'council';
          break;
        }
      }
    }
    FB.adjustStanding(state, { kind:'character', id:rival.id }, -18,
      'plot:rival_discredited');
    FB.changeRivalHeat(state, 18);
    state.player.prestige += 8;
    FB.news(state, FB.msg('news.plot.rival_discredited', {
      forms:{
        select:'value', param:'consequence', cases:{
          claim:'🗡 Evidence ruins {rival}’s claim before it can be pressed.',
          office:'🗡 Evidence drives {rival} from household office.',
          council:'🗡 Evidence drives {rival} from the Council board.',
          standing:'🗡 Evidence publicly blackens {rival}’s political name.',
          other:'🗡 Evidence publicly blackens {rival}’s political name.'
        }
      }
    }, { rival:FB.fullName(rival), consequence:consequence }));
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_rival_settlement = function (state, ctx) {
    const rival = politicalRival(state, ctx);
    if (!rival) {
      if (state.player.plot && state.player.plot.id === 'rival_claimant') {
        FB.fns.plot_end(state);
      }
      return false;
    }
    FB.adjustStanding(state, { kind:'character', id:rival.id }, 15,
      'plot:rival_settlement');
    FB.endRivalry(state, rival.id);
    state.player.prestige += 4;
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_rival_dossier = function (state, ctx) {
    const rival = politicalRival(state, ctx);
    if (!rival) {
      if (state.player.plot && state.player.plot.id === 'rival_claimant') {
        FB.fns.plot_end(state);
      }
      return false;
    }
    FB.adjustStanding(state, { kind:'character', id:rival.id }, -8,
      'plot:rival_dossier');
    FB.changeRivalHeat(state, 25);
    state.player.prestige += 5;
    FB.gainSkill(state.chars[state.player.charId], 'int', 2);
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_rival_failure = function (state, ctx) {
    const rival = politicalRival(state, ctx);
    if (rival) {
      FB.adjustStanding(state, { kind:'character', id:rival.id }, -20,
        'plot:rival_exposed');
      FB.changeRivalHeat(state, 25);
    }
    FB.fns.plot_end(state);
    return !!rival;
  };

  function discoveryPlotHandler(state, ctx, kind) {
    const id = ctx && ctx.plotId;
    const names = {
      feudal_obligation:{
        success:'plot_obligation_evidence', failure:'plot_obligation_failure'
      },
      guild_monopoly:{
        success:'plot_guild_expose', failure:'plot_guild_failure'
      },
      council_counter:{
        success:'plot_council_expose', failure:'plot_council_failure'
      },
      diplomatic_correspondence:{
        success:'plot_correspondence_steal', failure:'plot_correspondence_failure'
      },
      rival_claimant:{
        success:'plot_rival_discredit', failure:'plot_rival_failure'
      }
    };
    const name = names[id] && names[id][kind];
    if (!name || !FB.fns[name]) return false;
    FB.fns[name](state, ctx);
    return true;
  }

  FB.fns.plot_discovery_abandon = function (state, ctx) {
    const id = ctx && ctx.plotId;
    if (!state.player.plot || state.player.plot.id !== id) return false;
    const def = FBDATA.plots[id];
    if (!def || (def.target && !FB.plotTargetValid(state, def, ctx))) {
      FB.fns.plot_end(state);
      return false;
    }
    if (id === 'feudal_obligation' && ctx.realmId) {
      FB.adjustStanding(state, FB.political.realmReference(ctx.realmId), -8,
        'plot:obligation_abandoned');
    } else if (id === 'guild_monopoly' && FB.fns.plot_guild_discovery) {
      FB.fns.plot_guild_discovery(state, ctx, false);
      return true;
    } else if (id === 'council_counter' && FB.fns.plot_council_discovery) {
      FB.fns.plot_council_discovery(state, ctx, false);
      return true;
    } else if (id === 'diplomatic_correspondence' && ctx.realmId) {
      FB.adjustStanding(state, FB.political.realmReference(ctx.realmId), -8,
        'plot:correspondence_abandoned');
    } else if (id === 'rival_claimant') {
      const rival = state.chars[ctx.characterId];
      if (rival && !rival.dead && state.roles.rival === rival.id) {
        FB.adjustStanding(state, { kind:'character', id:rival.id }, -8,
          'plot:rival_abandoned');
        FB.changeRivalHeat(state, 12);
      }
    }
    FB.fns.plot_end(state);
    return true;
  };

  FB.fns.plot_discovery_contain = function (state, ctx) {
    const plot = state.player.plot;
    const def = plot && FBDATA.plots[plot.id];
    if (!plot || !def || plot.id !== (ctx && ctx.plotId) ||
        (def.target && !FB.plotTargetValid(state, def, ctx))) {
      if (plot) FB.fns.plot_end(state);
      return false;
    }
    plot.sprung = 0;
    plot.exposure = (plot.exposure || 0) + 1;
    plot.power = Math.max(0, plot.power - 4);
    return true;
  };

  FB.fns.plot_discovery_success = function (state, ctx) {
    if (ctx && ctx.plotId === 'fabricate_claim') FB.fns.fabricate_claim_success(state, ctx);
    else if (discoveryPlotHandler(state, ctx, 'success')) return;
    else {
      FB.applyEffects(state, { prestige: 6, skills: { int: 2 } }, ctx || {});
      FB.fns.plot_end(state);
    }
  };

  FB.fns.plot_discovery_failure = function (state, ctx) {
    if (ctx && ctx.plotId === 'fabricate_claim') FB.fns.fabricate_claim_failure(state, ctx);
    else if (discoveryPlotHandler(state, ctx, 'failure')) return;
    else {
      FB.applyEffects(state, {
        prestige: -12,
        popularOpinion: -5,
        opinion: { role: 'lord', amt: -10 }
      }, ctx || {});
      FB.fns.plot_end(state);
    }
  };

  FB.startPlayerWar = function (state, causeOrTarget, opts) {
    if (FB.minorRulerRestriction(state)) return false;
    if (FB.fiscalRestriction && FB.fiscalRestriction(state)) return false;
    // Reject an unconfirmed review without repairing campaign save records.
    if (causeOrTarget && causeOrTarget.type === 'aggression' &&
        !(opts && opts.confirmAggression)) return false;
    if (causeOrTarget && causeOrTarget.type === 'customary' &&
        !FB.customaryWarRights(state, 'player', causeOrTarget.target).some(function (right) {
          return right.rightId === causeOrTarget.rightId;
        })) return false;
    FB.ensureWars(state);
    if (FB.playerChurchOfficeOnly && FB.playerChurchOfficeOnly(state)) return false;
    opts = opts || {};
    const playerRealm = 'player';
    let cause = causeOrTarget && typeof causeOrTarget === 'object' ? causeOrTarget : null;
    if (!cause) {
      const target = String(causeOrTarget || '');
      for (const c of FB.warCauses(state)) if (c.target === target) { cause = c; break; }
    }
    if (!cause || !cause.target || cause.blocked) return false;
    if (cause.type === 'aggression') {
      if (!opts.confirmAggression) return false;
      let liveAggression = null;
      for (const current of FB.warCauses(state)) {
        if (current.type === 'aggression' &&
            current.target === cause.target &&
            current.enemy === cause.enemy) {
          liveAggression = current;
          break;
        }
      }
      if (!liveAggression) return false;
      cause = liveAggression;
    }
    if (cause.type === 'caliphate') {
      const liveCaliphate = FB.caliphateWarCause(state);
      if (!liveCaliphate || liveCaliphate.enemy !== cause.enemy ||
          liveCaliphate.target !== cause.target ||
          (cause.officeId && liveCaliphate.officeId !== cause.officeId)) return false;
      cause = liveCaliphate;
    }
    const enemy = cause.enemy || state.owner[cause.target];
    if (!enemy || diplomacyBlocksWar(state, enemy)) return false;
    const c = state.chars[state.player.charId];
    const sameFaithPolicy = c && FB.sameFaithHeadWarPolicy
      ? FB.sameFaithHeadWarPolicy(state, c.religion, enemy, cause.target) : null;
    if (sameFaithPolicy === 'sacrilege' && !opts.confirmSacrilege) return false;
    const declaration = FB.warDeclarationPreview(state, 'player', [cause]);
    if (!declaration.valid || (declaration.unlawful && !opts.confirmUnlawful)) return false;
    const newWar = { legacy:false,
      enemy: enemy, target: cause.target, wins: 0, losses: 0, seasons: 0,
      defending: false,
      casus: {
        type: cause.type,
        target: cause.target,
        titleKind: cause.titleKind || null,
        titleId: cause.titleId || null,
        titleName: cause.titleName || null,
        officeId:cause.officeId || null,
        sacrilegious:sameFaithPolicy === 'sacrilege'
      }
    };
    // Registration wrappers can refuse a newly ineligible public command.
    // Charge conduct and publish the declaration only after a war exists.
    const registered = FB.registerOrdinaryWar(state, 'player', newWar);
    if (!registered) return false;
    if (cause.type === 'aggression') {
      FB.applyWarOfAggressionConsequences(state, cause);
    }
    if (sameFaithPolicy === 'sacrilege') {
      FB.applySacrilegiousWarConsequences(state, c.religion);
    }
    if (cause.type === 'aggression') {
      FB.news(state, FB.msg('news.action.war_aggression_declared',
        '⚔ You declare a War of Aggression upon {enemy} for {province}!', {
          enemy: state.realms[enemy] ? FB.realmNameParam(state, state.realms[enemy]) : enemy,
          province: FB.world.byId[cause.target].name
        }));
    } else {
      FB.news(state, FB.msg('news.action.war_declared',
        '⚔ You declare war upon {enemy} for {province}!', {
          enemy: state.realms[enemy] ? FB.realmNameParam(state, state.realms[enemy]) : enemy,
          province: FB.world.byId[cause.target].name
        }));
      state.player.prestige += FB.warPrestigeReward
        ? FB.warPrestigeReward(cause, 'declaration') : 5;
    }
    registered.legacy = false;
    registered.objectives = [{ target:cause.target, type:cause.type,
      titleKind:cause.titleKind || null, titleId:cause.titleId || null }];
    if (cause.type === 'customary') {
      registered.casus.rightId = cause.rightId;
      registered.casus.basis = cause.basis;
      registered.objectives[0].rightId = cause.rightId;
      registered.objectives[0].basis = cause.basis;
    }
    FB.recordWarDeclaration(state, registered, declaration);
    FB.withOrdinaryWar(state, registered.id, function () {
      FB.warFooting(state);
      FB.queueWarEvent(state, 'war_muster', {});
    });
    return true;
  };

  /* Afield, disguised in the ranks, only focuses whose contexts name afield
     are offered; at home those naming home. A built-in focus without
     contexts is offered at home. */
  const HOME_CONTEXT = ['home'];
  function focusContextPermits(state, focus) {
    return (focus.contexts || HOME_CONTEXT).indexOf(afield(state) ? 'afield' : 'home') >= 0;
  }

  function focusStatusForAction(state, focus, options) {
    // Only a childhood focus is offered before the age of 16.
    const shown = !state.player.travel &&
      (adult(state) || !!focus.childhood) && !!focus.show(state) &&
      focusContextPermits(state, focus);
    let can = shown;
    let reason = '';
    if (can && focus.requiresTech &&
        !FB.techRequirementMet(state, focus.requiresTech)) {
      can = false;
      reason = FB.techRequirementReason
        ? FB.techRequirementReason(state, focus.requiresTech)
        : FB.T('A required national technology has not been completed.');
    }
    if (can && focus.can) {
      const result = focus.can(state);
      if (result !== true) {
        can = false;
        reason = result;
      }
    }
    return {
      action:focus,
      shown:shown,
      can:can,
      reason:reason,
      preview:shown && focus.preview && !(options && options.deferPreview)
        ? focus.preview(state) : null
    };
  }

  FB.focusStatus = function (state, id) {
    const focus = focusById[id] || null;
    if (!focus) return {
      action:null, shown:false, can:false, reason:'', preview:null
    };
    return focusStatusForAction(state, focus);
  };

  FB.listFocusChoices = function (state) {
    if (state.player.travel) return [];
    const out = [];
    for (const focus of FB.focuses) {
      const status = focusStatusForAction(state, focus);
      if (status.shown) out.push(status);
    }
    return out;
  };

  FB.listFocuses = function (state) {
    const out = [];
    for (const focus of FB.focuses) {
      const status = focusStatusForAction(state, focus, { deferPreview:true });
      if (status.can) out.push(status.action);
    }
    return out;
  };

  function actionCooldownDays(state, action) {
    return action.cooldownDays ? action.cooldownDays(state) : action.cd;
  }

  // A routine is a synodal gathering when its queued event hosts the fee review.
  function synodalRoutine(routine) {
    const ev = routine && routine.queueEvent ? FB.eventById(routine.queueEvent) : null;
    return !!ev && (ev.options || []).some(function (o) { return !!o && !!o.review && o.review.type === 'synodal_fee'; });
  }

  function synodalDeedReadyTurn(state) {
    const routine = FBDATA.deedRoutines.convene_synod, action = deedById.convene_synod;
    if (!routine || !synodalRoutine(routine) || !action) return null;
    const days = actionCooldownDays(state,action);
    if (!(days > 0)) return null;
    const last = FB.religiousCases.synodalFeeLastGathering(state);
    return last === null ? null : last + days;
  }

  function instantStatusReadyTurnForAction(state, action) {
    if (action.id === 'ecclesiastical_court' && FB.religiousCases && FB.religiousCases.entry(state)) return null;
    if (FB.episcopalClaims && FB.episcopalClaims.entry(state,action.id)) return null;
    let readyTurn = null;
    if (action.cd !== undefined) {
      const cooldowns = state.player.cooldowns || {};
      const last = cooldowns[action.id];
      if (last !== undefined) {
        readyTurn = last + actionCooldownDays(state, action);
      }
    }
    if (action.statusReadyTurn) {
      const customValue = action.statusReadyTurn(state);
      const custom = Number(customValue);
      if (customValue !== null && customValue !== undefined &&
          isFinite(custom) &&
          (readyTurn === null || custom > readyTurn)) {
        readyTurn = custom;
      }
    }
    return readyTurn;
  }

  function instantStatusForAction(state, action, shown, options) {
    shown = shown === undefined ? !!action.show(state) : !!shown;
    let can = shown, reason = '';
    if (can && action.requiresAdult && !adult(state)) {
      can = false;
      reason = adultDeedReason();
    }
    if (can && action.cd !== undefined && !(action.id === 'ecclesiastical_court' && FB.religiousCases && FB.religiousCases.entry(state)) && !(FB.episcopalClaims && !(options && options.pastoralOnly) && FB.episcopalClaims.entry(state,action.id))) {
      const cooldownDays = actionCooldownDays(state, action);
      const cooldowns = state.player.cooldowns || {};
      const last = cooldowns[action.id];
      if (last !== undefined && state.turn - last < cooldownDays) {
        can = false;
        const days = cooldownDays - (state.turn - last);
        reason = action.cooldownReason
          ? action.cooldownReason(state, days)
          : FB.T('Ready in {days} days.', { days:days });
      }
    }
    if (can && action.requiresTech &&
        !FB.techRequirementMet(state, action.requiresTech)) {
      can = false;
      reason = FB.T('A required national technology has not been completed.');
    }
    if (can && action.can) {
      const result = action.can(state);
      if (result !== true) {
        can = false;
        reason = result;
      }
    }
    return {
      action:action,
      shown:shown,
      can:can,
      reason:reason,
      preview:shown && action.preview && !(options && options.deferPreview)
        ? action.preview(state) : null
    };
  }

  FB.instantStatus = function (state, id, options) {
    const action = deedById[id] || null;
    if (!action) return {
      action:null, shown:false, can:false, reason:''
    };
    return instantStatusForAction(state, action,
      options && options.shown, options);
  };

  FB.instantStatusReadyTurn = function (state, id) {
    const action = deedById[id] || null;
    return action ? instantStatusReadyTurnForAction(state, action) : null;
  };

  /* Private handler permission: data flow alone cannot identify deeds that
     resolve without opening choices. Mod-added deeds remain manual-only. */
  FB.recurringDeeds = function (state, automaticOnly) {
    return (FB.instants || []).filter(function (action) {
      const days = Number(actionCooldownDays(state, action));
      const recurring = isFinite(days) && days > 0;
      return !action.compatibilityAlias && !action.declarative &&
        (recurring || !automaticOnly && action.readinessAlert === true) &&
        (!automaticOnly ||
          (action.automatableRecurring === true && !action.opensChoices &&
            !action.noConsume && !action.deferCooldown));
    });
  };

  FB.autoRecurringDeed = function (state, selected) {
    const p = state.player;
    if (!selected || !Object.keys(selected).some(function (id) { return selected[id] === true; }) ||
        p.travel || (p.flags && p.flags.in_prison) ||
        (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(state, p.charId)) ||
        (FB.ui && FB.ui.deedInteractionBusy && FB.ui.deedInteractionBusy())) return false;
    for (const action of FB.recurringDeeds(state, true)) {
      if (Object.prototype.hasOwnProperty.call(selected, action.id) &&
          selected[action.id] === true &&
          FB.runInstant(state, action.id, { automaticDay:true }) === true) return true;
    }
    return false;
  };

  FB.listInstants = function (state, options) {
    const deferEligibility = !!(options && options.deferEligibility);
    const out = [];
    for (const a of FB.instants) {
      if (state.player.travel && !a.availableWhileTraveling) continue;
      if (a.compatibilityAlias) continue;
      const shown = !!(FB.loadTiming ? FB.loadTiming.measure('Deed visibility: ' + a.id,a.show,a,[state]) : a.show(state));
      if (!shown) continue;
      if (deferEligibility) {
        out.push({ a:a, statusDeferred:true });
      } else {
        /* The definition is already in hand: resolve it directly instead of
           repeating instantStatus's id scan for every listed deed. */
        const status = instantStatusForAction(state, a, true);
        out.push({
          a:a, can:status.can, reason:status.reason, preview:status.preview
        });
      }
    }
    return out;
  };

  FB.setFocus = function (state, id) {
    const status = FB.focusStatus(state, id);
    if (!status.can) return;
    /* System reach telemetry (counted only after the player's own input). */
    if (state.player.focus !== id && FB.game && FB.game.noteDeedUse) FB.game.noteDeedUse(focusDef(id));
    state.player.focus = id;
    /* A chosen focus, the current one included, is First steps' focus step
       and the campaign's first-focus telemetry step. */
    if (FB.noteFocusChosen) FB.noteFocusChosen(state, id);
    if (FB.ui && FB.ui.refresh) FB.ui.refresh();
  };

  /* The role set (FB.actionRoles) is read once per day. It is read again
     within the day when the rank the player holds without land or the
     following they head changes, so a start that grants the rank after its
     first focus, or a leader who loses the following, sees the new role's
     lists at once. Reading the key changes nothing. */
  (function () {
    const dailyRoles = FB.actionRoles;
    if (!dailyRoles) return;
    let seen = null;
    function headshipKey(state) {
      if (!state || !state.player || !state.chars) return '';
      const rank = FB.station && FB.station.personalRank ? FB.station.personalRank(state) : null;
      const rid = FB.mobile && FB.mobile.headedFollowing ? FB.mobile.headedFollowing(state) : null;
      return (rank ? rank.tier : 0) + '|' + (rid || '');
    }
    FB.actionRoles = function (state) {
      const key = headshipKey(state);
      if (!seen || seen.state !== state || seen.key !== key) {
        dailyRoles.invalidate();
        seen = { state:state, key:key };
      }
      return dailyRoles(state);
    };
    FB.actionRoles.invalidate = function () {
      seen = null;
      dailyRoles.invalidate();
    };
  })();

  /* The first FBDATA.focusDefaults record whose conditions pass names the
     wanted focus. Only that one is tried: when it is not offered, the
     fallback_focus rule below chooses. Reading the records is pure. */
  function wantedDefaultFocus(state) {
    for (const record of FBDATA.focusDefaults || []) {
      if (!record.conditions || actionEligibilityMet(state, record.conditions)) return record.focus;
    }
    return null;
  }

  FB.defaultFocus = function (state) {
    const want = wantedDefaultFocus(state);
    const shown = FB.listFocuses(state);
    for (const f of shown) if (f.id === want) return want;
    let fallback = null;
    for (const f of shown) {
      if (!f.declarative || f.capability !== 'fallback_focus') continue;
      if (!fallback || f.fallbackScore > fallback.fallbackScore ||
          (f.fallbackScore === fallback.fallbackScore &&
            (f.order < fallback.order ||
              (f.order === fallback.order && f.id < fallback.id)))) {
        fallback = f;
      }
    }
    if (fallback) return fallback.id;
    for (const f of shown) if (!f.declarative) return f.id;
    return null;
  };

  /* Explicitly rebuilt with the data-backed compatibility projections. A
     same-length catalogue replacement must never retain a stale definition. */
  function focusDef(id) {
    return focusById[id] || null;
  }

  FB.validateFocus = function (state) {
    if (state.player.travel) return;
    if (FB.socialAttentionEnsure) FB.socialAttentionEnsure(state);
    const cur = state.player.focus;
    const currentDefinition = focusDef(cur);
    if (cur && !currentDefinition) {
      state.player.focus = FB.defaultFocus(state);
      return;
    }
    // daily hot path: if the current focus is still offered, skip the full
    // listFocuses sweep (all ~27 show() callbacks) entirely. While afield the
    // menu is pared to a whitelist that show() alone can't see, so take the
    // full sweep and let a now-irrelevant home focus fall through to a soldier's.
    if (cur && !afield(state)) {
      /* Daily validation needs only availability. Declarative focus previews
         allocate effect ledgers and calculate seasonal projections for the
         Deeds UI; doing that work for the active focus on every day changed
         no simulation result. */
      if (focusStatusForAction(state, currentDefinition, {
        deferPreview:true
      }).can) return;
    }
    const shown = FB.listFocuses(state);
    for (const f of shown) if (f.id === cur) return;
    const back = state.player.focusBack;
    state.player.focusBack = null;
    // a role change hides the focus: its named successor takes its place
    const successor = focusSuccessor(state, cur, shown);
    if (successor) { state.player.focus = successor; return; }
    // a war footing ends: return to the focus held before the war, if it still
    // fits, or to that focus's successor
    if (back) {
      for (const f of shown) if (f.id === back) { state.player.focus = back; return; }
      const backSuccessor = focusSuccessor(state, back, shown);
      if (backSuccessor) { state.player.focus = backSuccessor; return; }
    }
    state.player.focus = FB.defaultFocus(state);
  };

  /* The focus named by the first FBDATA.focusSuccessors record that lists id
     in from, whose conditions pass and whose focus is offered, or null. Pure. */
  function focusSuccessor(state, id, shown) {
    if (!id) return null;
    for (const record of FBDATA.focusSuccessors || []) {
      if (record.from.indexOf(id) < 0) continue;
      if (record.conditions && !actionEligibilityMet(state, record.conditions)) continue;
      for (const f of shown) if (f.id === record.focus) return record.focus;
    }
    return null;
  }

  FB.tickFocus = function (state) {
    if (state.player.travel) return;
    FB.validateFocus(state);
    const f = focusDef(state.player.focus);
    if (!f) return;
    const mult = vocationalMultiplier(state, f);
    const before = {
      gold:state.player.gold,
      prestige:state.player.prestige,
      piety:state.player.piety
    };
    f.tick(state);
    if (mult > 1) {
      for (const key of ['gold', 'prestige', 'piety']) {
        const gained = state.player[key] - before[key];
        if (gained > 0) state.player[key] += gained * (mult - 1);
      }
    }
    if (f.vocational && FB.householdStories && state.player.gold > before.gold) {
      FB.householdStories.focusPaid(state, f.id, state.player.gold - before.gold);
    }
  };

  FB.runInstant = function (state, id, options) {
    const automaticDay = !!(options && options.automaticDay);
    if (automaticDay && !FB.recurringDeeds(state, true).some(function (action) {
      return action.id === id;
    })) return false;
    if (options && options.pastoralOnly && !(FB.bishopricSnapshot && FB.bishopricSnapshot(state,me(state)))) return;
    const status = FB.instantStatus(state, id, options);
    if (!status.shown || !status.can) return;
    /* System reach telemetry (counted only after the player's own input). */
    if (!automaticDay && FB.game && FB.game.noteDeedUse) FB.game.noteDeedUse(status.action);
    if (id === 'ecclesiastical_court' && FB.religiousCases && FB.religiousCases.entry(state)) {
      if (FB.ui && FB.ui.showReligiousCases) FB.ui.showReligiousCases();
      return;
    }
    if (id !== 'bishopric' && FB.episcopalClaims && FB.episcopalClaims.entry(state,id) && !(options && options.pastoralOnly)) {
      if (FB.ui && FB.ui.showEpiscopalClaims) FB.ui.showEpiscopalClaims();
      return;
    }
    if (id === 'seek_match' && !(options && options.localMatch) &&
        FB.ui && FB.ui.showMatchChoices) {
      FB.ui.showMatchChoices();
      return;
    }
    const a = status.action;
    if (a) {
      const declarative = !!a.declarative;
      if (!declarative && a.cd !== undefined && !a.deferCooldown) {
        state.player.cooldowns = state.player.cooldowns || {};
        state.player.cooldowns[id] = state.turn;
      }
      const completed = a.run(state, options || {});
      if (declarative && completed !== true) return;
      if (declarative && a.cd !== undefined) {
        state.player.cooldowns = state.player.cooldowns || {};
        state.player.cooldowns[id] = state.turn;
      }
      if (automaticDay) {
        if (FB.noteDeedCompleted) FB.noteDeedCompleted(state, id);
        return true; // passDay owns this day's simulation, not a nested tick
      }
      if (a.noConsume) {
        if (declarative && FB.noteDeedCompleted) {
          FB.noteDeedCompleted(state, id);
        }
        if (FB.ui && FB.ui.refresh) FB.ui.refresh();
      }
      else if (FB.game && FB.game.passDay) {
        /* The deed itself has resolved even if a newly raised decision keeps
           the following daily pass from advancing. Picker-backed deeds stamp
           only when their eventual confirmation calls passDay(skipFocus). */
        if (FB.noteDeedCompleted) FB.noteDeedCompleted(state, id);
        FB.game.passDay({ skipFocus: true });
        if (FB.ui && FB.ui.maybeFirstTimeFlowTip) {
          FB.ui.maybeFirstTimeFlowTip();
        }
        if (id === 'poach' && FB.ui && FB.ui.resumePostFirstStepsTips) {
          FB.ui.resumePostFirstStepsTips();
        }
      }
    }
  };
  FB.registerDeedRoutineMessages();
})();
