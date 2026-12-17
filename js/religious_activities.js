/* Pure activity proposals over canonical travel, institution property and projects. */
(function () {
  'use strict';
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function plain(v) { return !!v && Object.prototype.toString.call(v) === '[object Object]'; }
  function number(v) { return typeof v === 'number' && isFinite(v) && v >= 0; }
  function ident(v) { return typeof v === 'string' && /^[a-z][a-z0-9_]{0,79}$/.test(v); }
  function keys(v, allowed) { return plain(v) && Object.keys(v).every(function (k) { return allowed.indexOf(k) >= 0; }); }
  function list(v) { return Array.isArray(v) && v.length <= 32 && v.every(ident); }
  var activeIndexes = new WeakMap();
  function activeIds(s) {
    var ids = activeIndexes.get(s);
    if (!ids) {
      ids = Object.keys(s.chars).filter(function (cid) { return !!s.chars[cid].religiousActivity; }).sort();
      activeIndexes.set(s, ids);
    }
    return ids;
  }
  FB.religiousActivityManaged = function (s, cid) {
    var c = s.chars[cid];
    return !!(c && !c.dead && (cid === s.player.charId ||
      (FB.isHouseholdCharacter(s, cid) || FB.manageableKinKind(s, cid)) &&
      !(FB.isExternalHouseholdAuthority && FB.isExternalHouseholdAuthority(s, c))));
  };
  FB.religiousActivityPeople = function (s) {
    return [s.player.charId].concat(Object.keys(s.chars).sort().filter(function (cid) {
      return cid !== s.player.charId && FB.religiousActivityManaged(s, cid);
    })).slice(0, 64);
  };
  FB.religiousActivityVisible = function (s, cid) {
    var c = s.chars[cid || s.player.charId];
    var institutions, location;
    return !!c && (!!c.religiousActivity || [FBDATA.religiousActivities, FBDATA.religiousPatronage].some(function (table) {
      return Object.keys(table).some(function (id) {
        var d = table[id];
        if (!live(s,d) || d.faithIds.length && d.faithIds.indexOf(c.religion) < 0) return false;
        if (d.weather && !weatherOffered(s, d, c.id)) return false;
        if (!d.institutionId) return true;
        if (!institutions) institutions = FB.localInstitutionDefinitions(s);
        var institution = institutions[d.institutionId];
        if (!institution) return false;
        if (location === undefined) location = at(s,c.id);
        if (institution.provinceId !== location &&
            !(institution.offMap && institution.jurisdictionIds.indexOf(location) >= 0)) return false;
        // Visibility needs availability, not detached membership, leadership,
        // recognition and property snapshots for every declared activity.
        return FB.religiousInstitutionAvailable(s,d.institutionId);
      });
    }));
  };
  function live(s, d) {
    return d.period.yearMin <= s.date.year && (d.period.yearMax === null || s.date.year <= d.period.yearMax) &&
      (!d.openings.length || d.openings.some(function (o) { return o.id === s.start.id && o.revision === (s.start.revision || 'baseline'); }));
  }
  /* An activity with a weather field answers a forecast: it is offered only
     while next season's forecast at the person's location names one of its
     kinds (js/weather.js). */
  function weatherOffered(s, d, cid) {
    return !!FB.weatherForecastMatches && !!FB.weatherForecastMatches(s, at(s, cid), d.weather.forecastKinds);
  }
  function at(s, cid) {
    if (FB.householdParties && FB.householdParties.journeys && FB.householdParties.journeys.location(s,cid)) return FB.characterLocation(s,s.chars[cid]);
    return cid === s.player.charId ? (s.player.travel ? s.player.travel.currentId : s.player.provinceId) : FB.characterResidence(s, s.chars[cid]);
  }
  function available(s, c) {
    if (c && FB.householdParties && FB.householdParties.journeys && FB.householdParties.journeys.location(s,c.id)) return false;
    return c && !c.dead && !c.captive && !c.exiled && (c.health === undefined || c.health > 0) && FB.ageOf(c, s.date.year) >= 16 &&
      !(FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(s, c.id)) &&
      !(FB.justiceCustodyOf && FB.justiceCustodyOf(s, c.id)) &&
      !(s.justice && s.justice.exiles && s.justice.exiles[c.id] && s.justice.exiles[c.id].endTurn > s.turn) &&
      (!(FB.isHouseholdCharacter(s, c.id) || FB.manageableKinKind(s, c.id)) || !FB.atWarPersonally(s)) &&
      (c.id !== s.player.charId || !(s.player.flags && s.player.flags.in_prison));
  }
  function house(s, iid) {
    var d = FB.localInstitutionDefinitions(s)[iid];
    return d && (s.abbeys && s.abbeys.houses || []).filter(function (h) { return h.id === d.abbeyId; })[0] || null;
  }
  function participant(s, d, cid) {
    var c = s.chars[cid], ins = d.institutionId && FB.religiousInstitutionSnapshot(s, d.institutionId);
    if (!available(s, c) || !live(s, d) || d.faithIds.length && d.faithIds.indexOf(c.religion) < 0 ||
        d.provinceIds && d.provinceIds.indexOf(at(s, cid)) < 0 ||
        !d.affiliationIds.every(function (aid) { return (c.religiousAffiliations || []).some(function (a) {
          return a.id === aid && (!d.institutionId || a.institutionId === d.institutionId);
        }); })) return false;
    /* The legacy protection projection repairs modifier rows; isolate that read. */
    if (d.institutionId && (!ins || !ins.available) ||
        (d.institutionId || d.protectedWorship) && !FB.political.worshipProtected(copy(s), at(s, cid))) return false;
    if (d.roleIds.length && (!ins || !ins.members[cid] || ins.members[cid].status !== 'active' ||
        d.roleIds.indexOf(ins.members[cid].roleId) < 0 ||
        !FB.religiousInstitutionRoleEligibility(s, d.institutionId, cid, ins.members[cid].roleId))) return false;
    return !d.institutionId || ins.definition.provinceId === at(s, cid) ||
      ins.definition.offMap && ins.definition.jurisdictionIds.indexOf(at(s, cid)) >= 0;
  }
  function payer(s, cid, kind) {
    if (kind === 'household') return FB.religiousActivityManaged(s, cid) ? { kind:kind, id:s.player.charId, funds:s.player.gold } : null;
    var rid = FB.treasuryCharacterRealm(s, cid);
    return rid && rid !== 'player' && FB.treasuryCounterparty(s, rid) ?
      { kind:kind, id:rid, funds:FB.treasuryAvailable(s, rid) } : null;
  }
  function pay(s, p, cost) {
    if (!p || p.funds < cost) return false;
    if (p.kind === 'household') { s.player.gold -= cost; return true; }
    return FB.treasuryTransfer(s, p.id, null, cost);
  }
  function earned(c, d, s) {
    var r = c.religiousActivityHistory || {}, legacy = d.legacy;
    return !!r[d.milestone] || !!(legacy && ((legacy.trait && (c.traits || []).indexOf(legacy.trait) >= 0) ||
      legacy.pathId && c.religiousRanks && c.religiousRanks[legacy.pathId] >= legacy.rank ||
      c.id === s.player.charId && (s.player.travelHistory || []).some(function (h) { return h.purpose === legacy.purpose; })));
  }
  function reward(s, cid, d) {
    var c = s.chars[cid], already = earned(c, d, s);
    c.religiousActivityHistory = c.religiousActivityHistory || {};
    c.religiousActivityHistory[d.milestone] = { turn:s.turn, activityId:d.id, performed:true, rewarded:!already };
    if (already) return;
    Object.keys(d.reward.skills).forEach(function (k) { c.skills[k] = Math.max(c.skills[k] || 0, Math.min(20, (c.skills[k] || 0) + d.reward.skills[k])); });
    if (FB.religiousActivityManaged(s, cid) && d.payer === 'household') { s.player.piety += d.reward.piety; s.player.prestige += d.reward.prestige; }
  }
  function commonValid(d) {
    return plain(d) && typeof d.name === 'string' && keys(d.period, ['yearMin','yearMax']) &&
      Number.isInteger(d.period.yearMin) && (d.period.yearMax === null || Number.isInteger(d.period.yearMax) && d.period.yearMax >= d.period.yearMin) &&
      Array.isArray(d.openings) && d.openings.length <= 32 && d.openings.every(function (o) {
        return keys(o, ['id','revision']) && typeof o.id === 'string' && typeof o.revision === 'string';
      }) && list(d.faithIds) && list(d.affiliationIds) && list(d.roleIds) &&
      (d.institutionId === null || ident(d.institutionId));
  }
  FB.religiousActivityCatalogFaults = function (data) {
    var faults = [], activities = data.religiousActivities || {}, patrons = data.religiousPatronage || {};
    Object.keys(activities).forEach(function (id) {
      var d = activities[id];
      if (!ident(id) || !keys(d, ['name','period','openings','faithIds','affiliationIds','roleIds','institutionId','mode','purpose','siteId','payer','cost','reserve','duration','calendar','interruption','recipient','milestone','reward','legacy','service','ai','provinceIds','protectedWorship','weather']) ||
          !commonValid(d) || ['journey','local'].indexOf(d.mode) < 0 || ['household','public'].indexOf(d.payer) < 0 ||
          d.weather !== undefined && (d.mode !== 'local' || !keys(d.weather, ['forecastKinds','modifier']) ||
            !Array.isArray(d.weather.forecastKinds) || d.weather.forecastKinds.length > 8 || !d.weather.forecastKinds.every(ident) ||
            !ident(d.weather.modifier) || plain(data.modifiers) && (!plain(data.modifiers[d.weather.modifier]) || data.modifiers[d.weather.modifier].scope !== 'county')) ||
          d.provinceIds !== undefined && (d.mode !== 'local' || !list(d.provinceIds) || !d.provinceIds.length ||
            d.provinceIds.some(function (v, i) { return d.provinceIds.indexOf(v) !== i; })) ||
          d.protectedWorship !== undefined && (d.mode !== 'local' || typeof d.protectedWorship !== 'boolean') ||
          d.ai !== undefined && (d.ai !== true || d.payer !== 'public' || d.mode !== 'local') ||
          d.payer === 'public' && d.reward && (d.reward.piety !== 0 || d.reward.prestige !== 0) ||
          !number(d.cost) || !number(d.reserve) || !Number.isInteger(d.duration) || d.duration < 0 || d.duration > 360 ||
          d.calendar !== 'any_day' || d.interruption !== 'retain_cost' || !ident(d.milestone) ||
          !keys(d.reward, ['piety','prestige','skills']) || !number(d.reward.piety) || d.reward.piety > 30 ||
          !number(d.reward.prestige) || d.reward.prestige > 10 || !plain(d.reward.skills) || Object.keys(d.reward.skills).some(function (k) {
            return FB.SKILLS.indexOf(k) < 0 || !number(d.reward.skills[k]) || d.reward.skills[k] > 2;
          }) || !['participant','institution'].some(function (v) { return d.recipient === v; }) ||
          d.mode === 'journey' && (d.payer !== 'household' || d.cost !== 0 || d.duration !== 0 || d.institutionId !== null ||
            d.reward.piety || d.reward.prestige || Object.keys(d.reward.skills).length || !data.travelPurposes[d.purpose] ||
            !(data.travelSites || []).some(function (site) { return site.id === d.siteId && site.purpose === d.purpose; })) ||
          d.mode === 'local' && (d.purpose !== null || d.siteId !== null || d.duration < 1) ||
          d.recipient === 'institution' && !d.institutionId ||
          d.service !== null && (!keys(d.service, ['fund','cost']) || !ident(d.service.fund) || !number(d.service.cost) || !d.institutionId) ||
          d.legacy !== null && (!keys(d.legacy, ['trait','pathId','rank','purpose']) ||
            d.legacy.trait !== null && !data.traits[d.legacy.trait] ||
            d.legacy.pathId !== null && (!data.religiousPaths[d.legacy.pathId] || !Number.isInteger(d.legacy.rank)))) {
        faults.push('religiousActivities.' + id); return;
      }
      if (d.faithIds.some(function (v) { return !data.religions[v]; }) ||
          d.affiliationIds.some(function (v) { return !data.religiousAffiliations[v]; })) faults.push('religiousActivities.' + id + '.eligibility');
    });
    Object.keys(patrons).forEach(function (id) {
      var d = patrons[id];
      if (!ident(id) || !keys(d, ['name','period','openings','faithIds','affiliationIds','roleIds','institutionId','payer','reserve','foundation','funds','outreach','ai']) ||
          !commonValid(d) || !d.institutionId || ['household','public'].indexOf(d.payer) < 0 || !number(d.reserve) ||
          d.ai !== undefined && (d.ai !== true || d.payer !== 'public') ||
          !plain(d.funds) || !Object.keys(d.funds).length || Object.keys(d.funds).length > 8 || Object.keys(d.funds).some(function (f) {
            var v = d.funds[f]; return !ident(f) || !keys(v, ['name','capacity','unitCost']) || v.name !== undefined && typeof v.name !== 'string' || !Number.isInteger(v.capacity) ||
              v.capacity < 1 || v.capacity > 64 || !number(v.unitCost) || v.unitCost <= 0;
          }) || !keys(d.foundation, ['startup','capital','treasury','landRequired']) ||
          !number(d.foundation.startup) || !number(d.foundation.capital) || !number(d.foundation.treasury) || d.foundation.landRequired !== true ||
          !list(d.outreach)) faults.push('religiousPatronage.' + id);
    });
    if (Object.keys(activities).length > 128 || Object.keys(patrons).length > 128) faults.push('religiousActivities.capacity');
    return faults;
  };
  FB.religiousActivityQuote = function (s, activityId, cid) {
    var d = FBDATA.religiousActivities[activityId], c = s.chars[cid];
    if (!d || !c || FB.religiousActivityCatalogFaults(FBDATA).length) return null;
    var p = payer(s, cid, d.payer), travel = null, h = d.institutionId && house(s, d.institutionId), reason = null;
    if (!participant(s, d, cid)) reason = 'eligibility';
    // A prayer for the weather may be said again for every forecast it answers.
    if (c.religiousActivity || Object.keys(c.religiousActivityHistory || {}).length >= 64 || !d.weather && earned(c, d, s)) reason = reason || 'commitment';
    if (d.weather && !weatherOffered(s, d, cid)) reason = reason || 'weather';
    if (activeIds(s).length >= 64) reason = reason || 'capacity';
    if (cid === s.player.charId && s.player.travel) reason = reason || 'travel';
    if (d.mode === 'journey') {
      var site = (FBDATA.travelSites || []).filter(function (v) { return v.id === d.siteId; })[0];
      travel = site && FB.travelSiteSnapshot(s, site.id);
      if (cid !== s.player.charId || !travel) reason = reason || 'route';
    }
    var cost = travel ? travel.cost : d.cost;
    if (!p || p.funds - cost < d.reserve) reason = reason || 'funds';
    if (d.service && (!h || !h.activityInstitutionId || (h.restrictedFunds[d.service.fund] || 0) < d.service.cost ||
        !h.activityServices[d.service.fund] || h.activityServices[d.service.fund].unitCost !== d.service.cost)) reason = reason || 'service';
    return copy({ activityId:activityId, cid:cid, allowed:!reason, reason:reason, payer:p, cost:cost, duration:d.duration,
      recipient:d.institutionId || cid, interruption:d.interruption, travel:travel,
      facts:{ turn:s.turn, date:s.date, start:s.start, definition:d, actor:c, location:at(s, cid),
        house:h || null, institution:d.institutionId && FB.religiousInstitutionSnapshot(s, d.institutionId),
        funds:p, travel:s.player.travel || null, history:s.player.travelHistory || [],
        cooldowns:s.player.cooldowns, owner:s.owner, holder:s.holder, health:c.health } });
  };
  function localCommitment(s, q) {
    var d = q.facts.definition;
    return { activityId:q.activityId, startTurn:s.turn, dueTurn:s.turn + d.duration,
      location:q.facts.location, institutionId:d.institutionId, paid:q.cost, definition:d };
  }
  function startLocalActivity(s, cid, commitment) {
    s.chars[cid].religiousActivity = commitment;
    activeIds(s).push(cid);
  }
  FB.religiousActivityApply = function (s, reviewed) {
    var q = reviewed && FB.religiousActivityQuote(s, reviewed.activityId, reviewed.cid);
    if (!q || !q.allowed || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    var d = q.facts.definition;
    if (d.mode === 'journey') {
      if (!FB.travelStart(s, d.purpose, q.travel.destinationId, null)) return false;
      s.player.travel.religiousActivity = { activityId:q.activityId, cid:q.cid, milestone:d.milestone, definition:copy(d) };
      return true;
    }
    if (!pay(s, q.payer, q.cost)) return false;
    startLocalActivity(s, q.cid, localCommitment(s, q));
    return true;
  };
  FB.religiousActivityFinish = function (s, cid, cancel) {
    var c = s.chars[cid], a = c && c.religiousActivity;
    if (!a) return false;
    var d = a.definition, h = d.institutionId && house(s, d.institutionId);
    var valid = !cancel && participant(s, d, cid) && (d.payer !== 'household' || FB.religiousActivityManaged(s, cid)) && at(s, cid) === a.location &&
      (cid !== s.player.charId || !s.player.travel) && (!d.service || h && h.activityInstitutionId &&
        h.activityServices[d.service.fund] && h.activityServices[d.service.fund].unitCost === d.service.cost &&
        (h.restrictedFunds[d.service.fund] || 0) >= d.service.cost);
    if (valid && s.turn < a.dueTurn) return false;
    delete c.religiousActivity;
    activeIndexes.set(s, activeIds(s).filter(function (id) { return id !== cid; }));
    if (!valid) return false;
    if (d.service) {
      var fund = d.service.fund, cost = d.service.cost, balance = h.restrictedFunds[fund];
      var uses = Math.round(balance / cost);
      // Keep exact whole-use targets on their unit boundary as they are consumed.
      h.restrictedFunds[fund] = balance === uses * cost ? (uses - 1) * cost : balance - cost;
      h.activitySpent = (h.activitySpent || 0) + cost;
    }
    d = copy(d); d.id = a.activityId; reward(s, cid, d);
    if (d.weather) {
      // The prayers ease the season at the place they were said.
      FB.addModifier(s, d.weather.modifier, a.location, { silent:true });
      if (FB.religiousActivityManaged(s, cid) && FB.world.byId[a.location]) {
        FB.news(s, FB.msg('news.weather.prayers', '🙏 Prayers for the season are said at {county}.',
          { county:FB.world.byId[a.location].name }));
      }
    }
    return true;
  };
  FB.religiousActivityTick = function (s) {
    activeIndexes.set(s, activeIds(s).filter(function (cid) { return !!(s.chars[cid] && s.chars[cid].religiousActivity); }));
    activeIds(s).slice(0, 64).forEach(function (cid) { FB.religiousActivityFinish(s, cid, false); });
    var t = s.player.travel, a = t && t.religiousActivity;
    if (a && !t.completed && !FB.religiousActivityJourneyReady(s, t)) FB.travelCancel(s);
  };
  FB.religiousActivityJourneyReady = function (s, t) {
    var a = t && t.religiousActivity;
    return !!(a && a.cid === s.player.charId && participant(s, a.definition, a.cid));
  };
  FB.religiousActivityJourneyDone = function (s, t) {
    var a = t.religiousActivity, c = a && s.chars[a.cid];
    if (!c || a.cid !== s.player.charId) return;
    c.religiousActivityHistory = c.religiousActivityHistory || {};
    if (!c.religiousActivityHistory[a.milestone]) c.religiousActivityHistory[a.milestone] = {
      activityId:a.activityId, turn:s.turn, performed:false, journeyCompleted:true, rewarded:false
    };
  };
  function land(s, g) {
    if (!g || !keys(g, ['provinceId','settlement','count']) || !Number.isInteger(g.settlement) || g.settlement < 0 ||
        !Number.isInteger(g.count) || g.count <= 0) return null;
    var count = (s.player.landPlots || []).filter(function (v) {
      return v.provinceId === g.provinceId && v.settlement === g.settlement;
    }).length;
    return count === g.count ? copy(g) : null;
  }
  function serviceFunding(s, d, profileId, fund, h, location) {
    if (d.payer !== 'household' || !h || h.activityInstitutionId !== d.institutionId ||
        h.activityProfileId !== profileId || !ident(fund) || !Object.prototype.hasOwnProperty.call(d.funds, fund)) return null;
    var declared = d.funds[fund], saved = h.activityServices && h.activityServices[fund];
    if (!saved || saved.unitCost !== declared.unitCost || saved.capacity !== declared.capacity) return null;
    var unitCost = saved.unitCost, capacity = saved.capacity;
    var balance = Object.prototype.hasOwnProperty.call(h.restrictedFunds, fund) ? h.restrictedFunds[fund] : 0;
    if (!number(balance) || !number(capacity * unitCost) || balance > capacity * unitCost) return null;
    var services = Object.keys(FBDATA.religiousActivities).sort().filter(function (id) {
      var a = FBDATA.religiousActivities[id];
      return a.mode === 'local' && a.institutionId === d.institutionId && a.service &&
        a.service.fund === fund && a.service.cost === unitCost && live(s, a) &&
        (!a.provinceIds || a.provinceIds.indexOf(location) >= 0);
    }).map(function (id) { return { id:id, definition:FBDATA.religiousActivities[id] }; });
    if (!services.length) return null;
    var funded = 0;
    while (funded < capacity && balance >= (funded + 1) * unitCost) funded++;
    return { balance:balance, unitCost:unitCost, capacity:capacity, fundedUses:funded,
      remainingUses:capacity - funded, services:services };
  }
  FB.religiousServiceFundingOptions = function (s, profileId, cid) {
    var d = FBDATA.religiousPatronage[profileId];
    if (!d || d.payer !== 'household' || !live(s, d) || !FB.religiousActivityManaged(s, cid)) return [];
    var h = house(s, d.institutionId), location = at(s, cid), out = [];
    var def = h && FB.localInstitutionDefinitions(s)[d.institutionId];
    if (!def || def.provinceId !== location && !(def.offMap && def.jurisdictionIds.indexOf(location) >= 0)) return out;
    Object.keys(d.funds).sort().forEach(function (fund) {
      var f = serviceFunding(s, d, profileId, fund, h, location);
      if (f) out.push({ fund:fund, targetUses:Math.min(f.capacity, f.fundedUses + 1) });
    });
    return out;
  };
  FB.religiousPatronageQuote = function (s, profileId, cid, action, terms) {
    var d = FBDATA.religiousPatronage[profileId], c = s.chars[cid], t = terms || {};
    if (!d || !c || FB.religiousActivityCatalogFaults(FBDATA).length || !keys(t, ['fund','amount','land','provinceId','settlement','target','policy','targetUses'])) return null;
    var ins = FB.religiousInstitutionSnapshot(s, d.institutionId), h = house(s, d.institutionId), p = payer(s, cid, d.payer);
    var reason = participant(s, d, cid) ? null : 'eligibility', g = t.land && land(s, t.land), cost = 0, project = null;
    var shortfall = action === 'donation' && Object.prototype.hasOwnProperty.call(t, 'targetUses'), funding;
    if (s.player.travel && cid === s.player.charId) reason = reason || 'travel';
    if (['foundation','donation','outreach'].indexOf(action) < 0) reason = reason || 'action';
    if (action === 'foundation' && !keys(t, ['land']) || action === 'donation' && !keys(t, shortfall ? ['fund','targetUses'] : t.land ? ['land'] : ['fund','amount']) ||
        action === 'outreach' && !keys(t, ['fund','amount','provinceId','settlement','target','policy'])) reason = reason || 'terms';
    if (action === 'foundation') {
      cost = d.foundation.startup + d.foundation.capital + d.foundation.treasury;
      if (!ins || !ins.definition.abbeyId || !ins.definition.provinceId || h || (s.abbeys && s.abbeys.houses || []).length >= 12 ||
          (s.abbeys && s.abbeys.houses || []).some(function (v) { return v.provinceId === ins.definition.provinceId; }) ||
          !g || g.provinceId !== ins.definition.provinceId || cid !== s.player.charId || d.payer !== 'household') reason = reason || 'property';
    } else if (!h || h.activityInstitutionId !== d.institutionId ||
        h.activityProfileId !== profileId && (d.payer !== 'public' || Object.keys(d.funds).some(function (id) {
          return !h.activityServices[id] || h.activityServices[id].capacity !== d.funds[id].capacity ||
            h.activityServices[id].unitCost !== d.funds[id].unitCost;
        }))) reason = reason || 'recipient';
    if (t.land && (!g || !Number.isInteger(g.count) || g.count <= 0 || cid !== s.player.charId || d.payer !== 'household' ||
        !ins || g.provinceId !== ins.definition.provinceId ||
        FB.financeCollateralPledged(s, 'land', t.land.provinceId + ':' + t.land.settlement, { readOnly:true }) ||
        s.player.manor && s.player.manor.provinceId === t.land.provinceId && s.player.manor.settlement === t.land.settlement)) reason = reason || 'property';
    if (g && h && h.plots.length >= 64 && !h.plots.some(function (v) {
      return v.provinceId === g.provinceId && v.settlement === g.settlement;
    })) reason = reason || 'capacity';
    if (shortfall) {
      funding = serviceFunding(s, d, profileId, t.fund, h, at(s, cid));
      if (d.payer !== 'household' || !p) reason = reason || 'payer';
      if (!funding) reason = reason || 'serviceUnavailable';
      else if (!Number.isInteger(t.targetUses) || t.targetUses < 1 || t.targetUses > funding.capacity) reason = reason || 'fund';
      else {
        funding.targetUses = t.targetUses;
        funding.targetBalance = t.targetUses * funding.unitCost;
        cost = Math.max(0, funding.targetBalance - funding.balance);
        funding.householdLeft = p ? p.funds - cost : null;
        if (!cost) reason = reason || 'funded';
      }
    } else if (action === 'donation' || action === 'outreach') {
      cost = t.land ? 0 : t.amount;
      if (!t.land && (!number(cost) || cost <= 0 || !d.funds[t.fund] ||
          h && (h.restrictedFunds[t.fund] || 0) + cost > d.funds[t.fund].capacity * d.funds[t.fund].unitCost)) reason = reason || 'fund';
    }
    if (action === 'outreach') {
      project = FB.communityProjectFundingSnapshot(s, t.provinceId, t.settlement);
      if (t.land || !d.funds[t.fund] || cost !== d.funds[t.fund].unitCost || !project || !project.control || project.project.target !== t.target || project.project.policy !== t.policy ||
          d.outreach.indexOf(t.policy) < 0 || project.project.target !== c.religion ||
          !ins || ins.definition.jurisdictionIds.indexOf(t.provinceId) < 0 ||
          project.project.sponsor !== (p && p.kind === 'public' ? p.id : 'player') ||
          (project.project.activitySupport && project.project.activitySupport.untilTurn > s.turn)) reason = reason || 'project';
    }
    if (!p || !number(cost) || p.funds - cost < d.reserve) reason = reason || 'funds';
    return copy({ profileId:profileId, cid:cid, action:action, terms:t, allowed:!reason, reason:reason, payer:p, cost:cost,
      recipient:d.institutionId, land:g || null, startup:action === 'foundation' ? d.foundation.startup : 0,
      upkeep:d.funds, capacity:d.funds, project:project, funding:funding,
      facts:{ turn:s.turn, date:s.date, start:s.start, definition:d, actor:c, location:at(s, cid), institution:ins,
        house:h, houses:s.abbeys || null, land:s.player.landPlots || [], manor:s.player.manor || null,
        finance:s.economy || null, owner:s.owner, holder:s.holder, payer:p } });
  };
  function depositRestrictedGift(h, q) {
    var fund = q.terms.fund;
    h.restrictedFunds[fund] = q.funding ? q.funding.targetBalance : (h.restrictedFunds[fund] || 0) + q.cost;
  }
  FB.religiousPatronageApply = function (s, reviewed) {
    var q = reviewed && FB.religiousPatronageQuote(s, reviewed.profileId, reviewed.cid, reviewed.action, reviewed.terms);
    if (!q || !q.allowed || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    var d = FBDATA.religiousPatronage[q.profileId], h = house(s, d.institutionId), t = q.terms;
    if (!pay(s, q.payer, q.cost)) return false;
    if (q.action === 'foundation') {
      var def = FB.localInstitutionDefinitions(s)[d.institutionId];
      h = { id:def.abbeyId, provinceId:def.provinceId, religion:def.religion, culture:def.culture,
        activityInstitutionId:d.institutionId, activityProfileId:q.profileId, activityServices:copy(d.funds),
        foundedTurn:s.turn, holderId:null, patronDyn:s.chars[q.cid].dyn || null,
        capital:d.foundation.capital, treasury:d.foundation.treasury, rents:0, plots:[], restrictedFunds:{}, activitySpent:d.foundation.startup };
      if (!s.abbeys) s.abbeys = { v:1, houses:[] };
      s.abbeys.houses.push(h);
    }
    if (q.land) {
      s.player.landPlots = s.player.landPlots.filter(function (v) { return v.provinceId !== q.land.provinceId || v.settlement !== q.land.settlement; });
      var old = h.plots.filter(function (v) { return v.provinceId === q.land.provinceId && v.settlement === q.land.settlement; })[0];
      if (old) old.count += q.land.count; else h.plots.push(copy(q.land));
    } else if (q.action === 'donation') depositRestrictedGift(h, q);
    if (q.action === 'outreach') {
      /* A prepaid service is consumed once. Population owns its one support record. */
      h.activitySpent = (h.activitySpent || 0) + q.cost;
      FB.communityProjectFund(s, t.provinceId, t.settlement, q.project.project, {
        institutionId:d.institutionId, amount:q.cost, untilTurn:s.turn + 360
      });
    }
    return true;
  };
  FB.religiousActivitySponsorshipQuote = function (s, activityId, cid) {
    var activity = FB.religiousActivityQuote(s, activityId, cid);
    // Service funding is the last enrollment check. Every other check must pass.
    if (!activity || activity.reason !== 'service') return null;
    var d = activity.facts.definition, h = activity.facts.house;
    if (d.mode !== 'local' || d.payer !== 'household' || !h || !h.activityProfileId) return null;
    var donation = FB.religiousPatronageQuote(s, h.activityProfileId, cid, 'donation', { fund:d.service.fund, targetUses:1 });
    if (!donation || !donation.allowed || donation.recipient !== activity.recipient ||
        donation.funding.unitCost !== d.service.cost || donation.payer.id !== activity.payer.id) return null;
    var total = activity.cost + donation.cost;
    var reserve = Math.max(d.reserve, donation.facts.definition.reserve);
    var householdLeft = activity.payer.funds - total;
    if (householdLeft < reserve) return null;
    return { activity:activity, donation:donation, total:total, reserve:reserve, householdLeft:householdLeft };
  };
  FB.religiousActivitySponsorshipApply = function (s, reviewed) {
    var activity = reviewed && reviewed.activity;
    var q = activity && FB.religiousActivitySponsorshipQuote(s, activity.activityId, activity.cid);
    if (!q || JSON.stringify(q) !== JSON.stringify(reviewed)) return false;
    var h = house(s, q.donation.recipient), commitment = localCommitment(s, q.activity);
    // Both canonical effects are ready before the single household debit.
    if (!pay(s, q.activity.payer, q.total)) return false;
    depositRestrictedGift(h, q.donation);
    startLocalActivity(s, q.activity.cid, commitment);
    return true;
  };
  FB.religiousActivityCancel = function (s, cid, reviewed) {
    var c = s.chars[cid];
    if (!FB.religiousActivityManaged(s, cid) || !c.religiousActivity || JSON.stringify(c.religiousActivity) !== JSON.stringify(reviewed)) return false;
    FB.religiousActivityFinish(s, cid, true);
    return true;
  };
  FB.religiousPatronageOptions = function (s, profileId, cid) {
    var d = FBDATA.religiousPatronage[profileId], out = [], groups = {};
    if (!d) return out;
    var def = FB.localInstitutionDefinitions(s)[d.institutionId];
    if (!def) return out;
    var existing = house(s, d.institutionId);
    if (cid === s.player.charId && d.payer === 'household') {
      (s.player.landPlots || []).forEach(function (p) {
        if (p.provinceId !== def.provinceId) return;
        var key = p.provinceId + ':' + p.settlement;
        if (!groups[key]) groups[key] = { provinceId:p.provinceId, settlement:p.settlement, count:0 };
        groups[key].count++;
      });
      Object.keys(groups).sort().slice(0, 32).forEach(function (key) { out.push({ action:existing ? 'donation' : 'foundation', terms:{ land:groups[key] } }); });
    }
    if (!existing) {
      if (!out.length) out.push({ action:'foundation', terms:{} });
      return out;
    }
    Object.keys(d.funds).sort().forEach(function (fund) { out.push({ action:'donation', terms:{ fund:fund, amount:d.funds[fund].unitCost } }); });
    def.jurisdictionIds.forEach(function (pid) {
      var rec = s.population && s.population.counties[pid];
      var scopes = [null].concat(Object.keys(rec && rec.settlementCommunityProjects || {}).slice(0, 32).map(Number));
      scopes.forEach(function (index) {
        var q = FB.communityProjectFundingSnapshot(s, pid, index);
        if (!q || d.outreach.indexOf(q.project.policy) < 0) return;
        Object.keys(d.funds).sort().forEach(function (fund) {
          out.push({ action:'outreach', terms:{ fund:fund, amount:d.funds[fund].unitCost,
            provinceId:pid, settlement:index, target:q.project.target, policy:q.project.policy } });
        });
      });
    });
    return out.slice(0, 64);
  };
  FB.religiousActivityAI = function (s) {
    var activities = Object.keys(FBDATA.religiousActivities).sort().filter(function (id) { return FBDATA.religiousActivities[id].ai; });
    var patrons = Object.keys(FBDATA.religiousPatronage).sort().filter(function (id) { return FBDATA.religiousPatronage[id].ai; });
    var period = Math.floor(s.turn / 90), applied = 0, attempts = 0;
    if (!activities.length && !patrons.length || period < 1 || s.religiousActivityAI && s.religiousActivityAI.period >= period) return 0;
    s.religiousActivityAI = { period:period };
    var realms = Object.keys(s.realms).sort(), offset = period * 16 % Math.max(1, realms.length);
    for (var i = 0; i < Math.min(16, realms.length) && applied < 4 && attempts < 64; i++) {
      var rid = realms[(offset + i) % realms.length], realm = s.realms[rid];
      if (rid === 'player' || !realm.alive || !FB.treasuryCounterparty(s, rid) || FB.isRealmAtWar(s, rid)) continue;
      var c = FB.realmRulerCharacterSnapshot(s, rid), success = false;
      if (!c || FB.religiousActivityManaged(s, c.id)) continue;
      activities.some(function (id) {
        if (attempts++ >= 64) return true;
        var q = FB.religiousActivityQuote(s, id, c.id);
        if (q && q.allowed && q.payer.id === rid && FB.religiousActivityApply(s, q)) { applied++; success = true; return true; }
        return false;
      });
      if (success) continue;
      patrons.some(function (id) {
        return FB.religiousPatronageOptions(s, id, c.id).some(function (option) {
          if (attempts++ >= 64) return true;
          if (option.action === 'foundation') return false;
          var q = FB.religiousPatronageQuote(s, id, c.id, option.action, option.terms);
          if (q && q.allowed && q.payer.id === rid && FB.religiousPatronageApply(s, q)) { applied++; success = true; return true; }
          return false;
        }) || success;
      });
    }
    return applied;
  };
  FB.validateReligiousActivityState = function (s) {
    var count = 0, defs = FB.localInstitutionDefinitions(s), provinces = {};
    (FB.campaignBookmark(s).provinces || []).forEach(function (p) { provinces[p.id] = true; });
    function fail(path) { throw new Error(FB.T('Invalid v4 save field at {path}.', { path:path })); }
    function turn(v) { return Number.isInteger(v) && v >= 0 && v <= s.turn; }
    function definition(d, id) {
      var data = Object.assign({}, FBDATA, { religiousActivities:{}, religiousPatronage:{} });
      data.religiousActivities[id] = d;
      return !FB.religiousActivityCatalogFaults(data).length;
    }
    Object.keys(s.chars).forEach(function (cid) {
      var c = s.chars[cid], a = c.religiousActivity, history = c.religiousActivityHistory;
      if (a !== undefined) {
        count++;
        if (!plain(a) || !ident(a.activityId) || !definition(a.definition, a.activityId) || a.definition.mode !== 'local' ||
            !turn(a.startTurn) || !Number.isInteger(a.dueTurn) || a.dueTurn !== a.startTurn + a.definition.duration ||
            !provinces[a.location] || a.institutionId !== a.definition.institutionId ||
            a.definition.provinceIds && a.definition.provinceIds.indexOf(a.location) < 0 ||
            a.institutionId && !defs[a.institutionId] || !number(a.paid)) fail('chars.' + cid + '.religiousActivity');
      }
      if (history !== undefined) {
        if (!plain(history) || Object.keys(history).length > 64) fail('chars.' + cid + '.religiousActivityHistory');
        Object.keys(history).forEach(function (id) {
          var r = history[id];
          if (!ident(id) || !plain(r) || !ident(r.activityId) || !turn(r.turn) || typeof r.performed !== 'boolean' ||
              typeof r.rewarded !== 'boolean' || r.journeyCompleted !== undefined && r.journeyCompleted !== true)
            fail('chars.' + cid + '.religiousActivityHistory.' + id);
        });
      }
    });
    if (count > 64) fail('religiousActivities.capacity');
    var t = s.player.travel, a = t && t.religiousActivity;
    if (a !== undefined && a !== null && (!plain(a) || a.cid !== s.player.charId || !ident(a.activityId) ||
        !definition(a.definition, a.activityId) || a.definition.mode !== 'journey' || a.milestone !== a.definition.milestone ||
        a.definition.purpose !== t.purpose)) fail('player.travel.religiousActivity');
    (s.abbeys && s.abbeys.houses || []).forEach(function (h) {
      if (!h.activityInstitutionId) return;
      var def = defs[h.activityInstitutionId];
      if (!def || def.abbeyId !== h.id || def.provinceId !== h.provinceId || !ident(h.activityProfileId) ||
          !number(h.capital) || !number(h.treasury) || !number(h.activitySpent) ||
          !plain(h.restrictedFunds) || !plain(h.activityServices) || Object.keys(h.activityServices).length > 8 ||
          !Array.isArray(h.plots) || h.plots.length > 64) fail('abbeys.activityProperty');
      Object.keys(h.activityServices).forEach(function (id) {
        var r = h.activityServices[id];
        if (!ident(id) || !plain(r) || !Number.isInteger(r.capacity) || r.capacity < 1 || r.capacity > 64 ||
            !number(r.unitCost) || r.unitCost === 0) fail('abbeys.activityServices');
      });
      Object.keys(h.restrictedFunds).forEach(function (id) {
        if (!h.activityServices[id] || !number(h.restrictedFunds[id]) ||
            h.restrictedFunds[id] > h.activityServices[id].capacity * h.activityServices[id].unitCost) fail('abbeys.restrictedFunds');
      });
      h.plots.forEach(function (p) {
        if (!provinces[p.provinceId] || !Number.isInteger(p.settlement) || p.settlement < 0 || !Number.isInteger(p.count) || p.count < 1) fail('abbeys.plots');
      });
    });
    Object.keys(s.population && s.population.counties || {}).forEach(function (pid) {
      var county = s.population.counties[pid];
      var scopes = [county.communityProjects].concat(Object.keys(county.settlementCommunityProjects || {}).map(function (id) {
        return county.settlementCommunityProjects[id];
      }));
      scopes.forEach(function (projects) {
        var support = projects && projects.faith && projects.faith.activitySupport;
        if (support !== undefined && (!plain(support) || !defs[support.institutionId] || !number(support.amount) ||
            support.amount === 0 || !Number.isInteger(support.untilTurn) || support.untilTurn < 0 || support.untilTurn > s.turn + 360)) fail('population.activitySupport');
      });
    });
    if (s.religiousActivityAI !== undefined && (!plain(s.religiousActivityAI) || !Number.isInteger(s.religiousActivityAI.period) ||
        s.religiousActivityAI.period < 0 || s.religiousActivityAI.period > Math.floor(s.turn / 90))) fail('religiousActivityAI');
  };

  var activityReviewArgs = {type:'object',fields:{activityId:{type:'string',ref:{table:'religiousActivities'}}}};
  FB.eventStateReaders.register({id:'religious_activity_available',system:'religious_institutions',args:activityReviewArgs,
    read:function (s,a) { var q = FB.religiousActivityQuote(s,a.activityId,s.player.charId); return !!(q && q.allowed); }});
  FB.eventStateReaders.register({id:'religious_service_funding',system:'religious_institutions',
    args:{type:'object',fields:{profileId:{type:'string',ref:{table:'religiousPatronage'}},
      fund:{type:'string',pattern:/^[a-z][a-z0-9_]{0,79}$/},state:{enum:['exhausted','low','funded']}},test:function (a,c) {
      var d = (c.data || FBDATA).religiousPatronage[a.profileId]; return !!(d && Object.prototype.hasOwnProperty.call(d.funds,a.fund));
    }},read:function (s,a) {
      var d = FBDATA.religiousPatronage[a.profileId], h = house(s,d.institutionId), c = s.chars[s.player.charId];
      if (!h || h.activityInstitutionId !== d.institutionId || !participant(s,d,c.id) ||
          !h.activityServices || !h.activityServices[a.fund] ||
          h.activityServices[a.fund].unitCost !== d.funds[a.fund].unitCost) return false;
      var amount = h.restrictedFunds[a.fund] || 0, unit = d.funds[a.fund].unitCost;
      return a.state === 'exhausted' ? amount < unit : a.state === 'low' ? amount >= unit && amount < 2 * unit : amount >= unit;
    }});
  function eventActivityBlocker(reason) {
    var reasons = {
      eligibility:FB.T('Current presence, faith or admission does not meet the declaration.'),
      commitment:FB.T('An existing commitment or earned milestone prevents another start.'),
      capacity:FB.T('The active activity or service capacity is full.'),
      travel:FB.T('The participant is already traveling.'),
      route:FB.T('The declared journey is unavailable.'),
      funds:FB.T('The actual payer cannot cover the payment and reserve.'),
      service:FB.T('The existing restricted service has insufficient matching funding.'),
      recipient:FB.T('The declared receiving house is unavailable.'),
      fund:FB.T('The gift does not fit the existing fund capacity.'),
      property:FB.T('The original property is unavailable.'),
      project:FB.T('The existing sponsored project no longer qualifies.')
    };
    return reasons[reason] || FB.T('The current declaration or procedural terms do not permit this decision.');
  }
  function eventPaymentReport(s,amount) {
    var preview = FB.previewEventOption(s,null,{effects:{gold:amount}},{});
    return (preview.sections[0] ? preview.sections[0].impacts : []).concat([{type:'system',system:'story'}]);
  }
  FB.eventReviews.register('religious_activity',{
    owner:'religious_institutions',args:activityReviewArgs,
    quote:function (s,a) {return FB.religiousActivityQuote(s,a.activityId,s.player.charId);},
    apply:function (s,a,q) {return FB.religiousActivityApply(s,q);},
    report:function (s,a,q) {return eventPaymentReport(s,-q.cost);},
    details:function (s,a,q) {
      var d = FBDATA.religiousActivities[a.activityId];
      return [FB.dataText(s,s.player.charId,'religiousActivity',a.activityId,d,'name',{}),
        FB.T('Payment: {money:cost}. Reserve: {money:reserve}.',{cost:q.cost,reserve:d.reserve}),
        q.travel ? FB.T('{days} days outward, plus the return journey and any delays.',{days:q.travel.days}) : FB.T('Duration in days: {days}.',{days:q.duration}),
        q.travel ? FB.T('The existing journey owns its arrival reward, supplies, encounters and cancellation. Arrival does not certify a rite.') :
          FB.T('Once completed: {piety} piety, {prestige} prestige. Interruption retains the initial payment; unused service funding remains with the institution.',{piety:d.reward.piety,prestige:d.reward.prestige}),
        d.service ? FB.T('Completion consumes {money:cost} from the existing restricted service fund.',{cost:d.service.cost}) : FB.T('No restricted service fund is consumed.'),
        FB.T('Skill benefits: {skills}.',{skills:Object.keys(d.reward.skills).map(function (k) {return FB.T('{skill}: +{amount}',{skill:FB.T(FB.SKILL_NAMES[k]),amount:d.reward.skills[k]});}).join(', ') || FB.T('None')}),
        q.allowed ? FB.T('The participant and funding currently qualify.') : eventActivityBlocker(q.reason)];
    }
  });
  FB.eventReviews.register('religious_patronage',{
    owner:'religious_institutions',
    args:{type:'object',fields:{profileId:{type:'string',ref:{table:'religiousPatronage'}},
      fund:{type:'string',pattern:/^[a-z][a-z0-9_]{0,79}$/},units:{type:'integer',min:1,max:64}},test:function (a,c) {
      var d = (c.data || FBDATA).religiousPatronage[a.profileId];
      return !!(d && Object.prototype.hasOwnProperty.call(d.funds,a.fund) && a.units <= d.funds[a.fund].capacity);
    }},
    quote:function (s,a) {var d = FBDATA.religiousPatronage[a.profileId];
      return FB.religiousPatronageQuote(s,a.profileId,s.player.charId,'donation',{fund:a.fund,amount:a.units * d.funds[a.fund].unitCost});},
    apply:function (s,a,q) {return FB.religiousPatronageApply(s,q);},
    report:function (s,a,q) {return eventPaymentReport(s,-q.cost);},
    details:function (s,a,q) {var d = FBDATA.religiousPatronage[a.profileId];
      return [FB.dataText(s,s.player.charId,'religiousPatronage',a.profileId,d,'name',{}),
        FB.T('Gift: {money:cost}. Reserve: {money:reserve}. Prepaid services: {units}.',{cost:q.cost,reserve:d.reserve,units:a.units}),
        FB.T('The gift enters the existing restricted institutional fund. Household property and the office holder’s private purse receive nothing. Unspent gifts remain institutional property.'),
        q.allowed ? FB.T('The existing recipient and capacity permit this gift.') : eventActivityBlocker(q.reason)];}
  });

})();
