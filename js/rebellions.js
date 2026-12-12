/* Fallowborn -- county revolts, armed rebels, and negotiated settlements. */
window.FB = window.FB || {};
(function () {
  'use strict';
  /* ===== Revolts and descent: revolt balance =====
     Every revolt number is a balance key read through FB.balanceFor, so the
     era, government form, bookmark and mod layers can retune it: for the
     county's holder when it decides a warning, a threshold or talks, and for
     the revolt's target realm when it times or ends an armed revolt. The
     fallback is the key's shipped value. */
  function balance(state, realmId, key, fallback) {
    var value = Number(FB.balanceFor(state, realmId, key));
    return isFinite(value) ? value : fallback;
  }
  function countyRealm(state, pid) { return state.holder[pid] || state.owner[pid]; }
  /* ===== end revolt balance ===== */
  function store(state) {
    if (!state.rebellions || typeof state.rebellions !== 'object') state.rebellions = {};
    var out = state.rebellions;
    if (!out.groups || typeof out.groups !== 'object' || Array.isArray(out.groups)) out.groups = {};
    if (!out.warnings || typeof out.warnings !== 'object' || Array.isArray(out.warnings)) out.warnings = {};
    if (!out.cooldowns || typeof out.cooldowns !== 'object' || Array.isArray(out.cooldowns)) out.cooldowns = {};
    return out;
  }
  var noGroups = {};
  function groups(state) { return state.rebellions && state.rebellions.groups || noGroups; }
  function countyName(pid) { return FB.world.byId[pid].name; }
  // Register authored fallbacks before saved Chronicle entries can be rendered.
  FB.msg('news.rebellion.ended', { forms:{ select:'value', param:'reason', cases:{
      independence:'The uprising in {county} ends with independence.',
      concession:'The uprising in {county} ends in a negotiated settlement.',
      other:'The rebel hosts in {county} are defeated. Occupation ends; resentment remains, with a two-year revolt cooldown.'
    } } });
  FB.msg('news.rebellion.muster', 'The commons of {county} muster {men} rebels against {realm}.');
  FB.msg('news.rebellion.independence', 'The rebel counties of {counties} become independent under a new ruler.');
  FB.msg('news.rebellion.occupied', 'Rebels occupy {county}. Collection and muster cease until the county is recovered.');
  FB.msg('news.rebellion.warning', 'The commons of {county} give their ruler 90 days to settle their grievance.');
  FB.msg('news.rebellion.ai_settlement', 'The ruler of {county} accepts costly local concessions to avert revolt.');
  FB.msg('news.rebellion.installed', 'The rebel counties of {counties} pass to {realm}, whose ruler pressed the claim.');
  FB.msg('news.rebellion.granted', 'The rebels of {counties} win their demand from {realm}.');
  /* A revolt's news reads its kind's own text for the moment when the kind
     has some, otherwise the shared message. source is the revolt record or
     the compiled kind. */
  function notice(state, key, params, source) {
    var kind = source && kindOf(source);
    FB.news(state, FB.message(kind && kind.news[key] || 'news.rebellion.' + key, params));
  }
  FB.rebellionById = function (state, id) { return groups(state)[id] || null; };
  var indexState = null, indexGroups = null, indexRevision = -1, indexCounties = {}, indexRealms = {};
  function invalidateIndex() { indexState = null; }
  function index(state) {
    var rows = groups(state), revision = FB.realmStateRevision();
    if (indexState === state && indexGroups === rows && indexRevision === revision) return;
    indexState = state; indexGroups = rows; indexRevision = revision;
    indexCounties = {}; indexRealms = {};
    for (var id in rows) {
      indexRealms[rows[id].target] = true;
      for (var pid in rows[id].counties) {
        indexCounties[pid] = rows[id];
        if (state.holder[pid]) indexRealms[state.holder[pid]] = true;
        if (state.owner[pid]) indexRealms[state.owner[pid]] = true;
      }
    }
  }
  FB.countyInOpenRevolt = function (state, pid) { index(state); return indexCounties[pid] || null; };
  FB.realmHasRebellion = function (state, rid) { index(state); return !!indexRealms[rid]; };
  function targetOf(state, pid) {
    var holder = state.holder[pid] || state.owner[pid];
    return holder === 'player' || (holder && FB.liegeChain(state, holder).indexOf('player') >= 0)
      ? 'player' : state.owner[pid];
  }
  function supportUnits(state, pid) {
    var rid = countyRealm(state, pid);
    return 1 + Math.max(0, balance(state, rid, 'revoltSeveritySupport', -20) - FB.countyPopularSupport(state, pid)) /
      balance(state, rid, 'revoltSeverityStep', 20);
  }
  /* kindId names the revolt kind whose response costs and odds apply; left
     out, the player's terms read the commons uprising's kind and an AI
     ruler's the default kind. */
  FB.revoltResponseTerms = function (state, counties, rulerId, kindId) {
    counties = (counties || []).filter(function (pid, i, ids) {
      return FB.world.byId[pid] && ids.indexOf(pid) === i;
    });
    var units = counties.reduce(function (sum, pid) { return sum + supportUnits(state, pid); }, 0);
    var severity = units / Math.max(1, counties.length);
    var player = !rulerId || rulerId === 'player', rid = player ? 'player' : rulerId;
    var options = kindOf(kindId !== undefined ? kindId : player ? playerUprising(state) : null).player;
    var ruler = player ? state.chars[state.player.charId] : FB.realmRulerCharacterSnapshot(state, rulerId);
    var dip = ruler ? FB.skillOf(ruler, 'dip') : 0;
    var goldShare = player ? Math.ceil(Math.max(0, state.player.gold) * balance(state, rid, 'revoltGoldShare', 0.2)) : 0;
    var prestige = player ? Math.ceil(Math.max(0, state.player.prestige) * balance(state, rid, 'revoltPrestigeShare', 0.1)) : 0;
    var penalty = balance(state, rid, 'revoltSeverityPenalty', 0.05), floor = balance(state, rid, 'revoltChanceFloor', 0.1);
    var suppression = balance(state, rid, 'revoltSuppressionBase', 0.65);
    var talks = optionChance(options.negotiate), force = optionChance(options.suppress);
    return { counties:counties, units:units, severity:severity, prestige:prestige,
      concede:Math.ceil(balance(state, rid, 'revoltConcessionGold', 180) * units * optionCost(options.concede)) + goldShare,
      negotiate:Math.ceil(balance(state, rid, 'revoltNegotiationGold', 120) * units * optionCost(options.negotiate)) + goldShare,
      suppress:Math.ceil(balance(state, rid, 'revoltSuppressionGold', 150) * units * optionCost(options.suppress)) + goldShare,
      negotiationChance:FB.clamp(balance(state, rid, 'revoltNegotiationBase', 0.30) +
        dip * balance(state, rid, 'revoltNegotiationDiplomacy', 0.04) - penalty * (severity - 1) + talks,
        floor, balance(state, rid, 'revoltNegotiationCap', 0.9)),
      suppressionChance:FB.clamp(suppression - penalty * (severity - 1) + force, floor, suppression + Math.max(0, force)) };
  };
  function responseCounties(state, ctx) {
    if (ctx && ctx.localCountyIds) return ctx.localCountyIds;
    var row = state.collectiveDemands && state.collectiveDemands.uprising;
    var group = row && row.rebellionId && FB.rebellionById(state, row.rebellionId);
    var counties = (row && row.countyIds || []).slice();
    if (group) Object.keys(group.counties).forEach(function (pid) {
      if (counties.indexOf(pid) < 0) counties.push(pid);
    });
    return counties;
  }
  function terms(state, ctx) { return FB.revoltResponseTerms(state, responseCounties(state, ctx), 'player'); }
  function settlement(state, pid) {
    FB.addModifier(state, 'uprising_settlement', pid, { silent:true });
  }
  function aiExpense(state, pid, action) {
    var rid = countyRealm(state, pid);
    var days = Math.ceil(balance(state, rid, 'revoltAiExpenseDays', 360) * supportUnits(state, pid) *
      (action === 'concede' ? balance(state, rid, 'revoltAiConcessionExpenseFactor', 1.5) : 1));
    FB.addModifier(state, 'uprising_response_cost', pid, { silent:true });
    var record = FB.countyModifierRecords(state, pid).filter(function (r) { return r.id === 'uprising_response_cost'; })[0];
    if (record) record.endTurn = state.turn + Math.min(balance(state, rid, 'revoltAiExpenseMaxDays', 3600), days);
  }
  function pay(state, ctx, action) {
    if (!FB.fns.commons_uprising_valid(state, ctx)) return false;
    var quote = terms(state, ctx);
    if (!quote.counties.length || state.player.gold < quote[action]) return false;
    state.player.gold -= quote[action];
    state.player.prestige -= quote.prestige;
    return true;
  }
  var textParams = FB.textParams;
  FB.textParams = function (state, viewer, source, ctx, semantic) {
    var out = textParams(state, viewer, source, ctx, semantic);
    if (state && ctx && ctx.uprisingId) {
      var quote = terms(state, ctx);
      out.revoltConcessionGold = quote.concede;
      out.revoltNegotiationGold = quote.negotiate;
      out.revoltSuppressionGold = quote.suppress;
      out.revoltPrestige = quote.prestige;
      out.revoltNegotiationChance = Math.round(quote.negotiationChance * 100);
      out.revoltSuppressionChance = Math.round(quote.suppressionChance * 100);
    }
    return out;
  };
  FB.registerChancePolicy('revolt_negotiation', function (state, ctx) { return terms(state, ctx).negotiationChance; });
  FB.registerChancePolicy('revolt_suppression', function (state, ctx) { return terms(state, ctx).suppressionChance; });
  var optionStatus = FB.eventOptionStatus;
  FB.eventOptionStatus = function (state, ev, option, ctx) {
    var result = optionStatus(state, ev, option, ctx);
    var custom = option && option.effects && option.effects.custom;
    var action = custom === 'commons_uprising_buy_concession' ? 'concede' :
      custom === 'commons_uprising_pay_negotiation' ? 'negotiate' :
      custom === 'commons_uprising_pay_suppression' ? 'suppress' : null;
    if (action && !kindOf(playerUprising(state)).player[action]) {
      // The uprising's kind does not offer this answer.
      result.visible = false;
      result.ready = false;
      return result;
    }
    if (action && !result.techLocked) {
      var cost = terms(state, ctx)[action];
      result.visible = true;
      result.ready = result.ready && state.player.gold >= cost;
      if (state.player.gold < cost) result.reason = FB.T('Requires {money:cost}.', { cost:cost });
    }
    return result;
  };
  ['negotiation', 'suppression'].forEach(function (kind) {
    var action = kind === 'negotiation' ? 'negotiate' : 'suppress';
    FB.fns['commons_uprising_pay_' + kind] = function (state, ctx) { return pay(state, ctx, action); };
  });
  function responsePreview(action) {
    return { preview:function (state, ctx) {
      var quote = terms(state, ctx);
      return [{ type:'gold', amount:-quote[action] }, { type:'prestige', amount:-quote.prestige }];
    }, report:function () { return []; } };
  }
  FB.eventImpactAdapters.commons_uprising_pay_negotiation = responsePreview('negotiate');
  FB.eventImpactAdapters.commons_uprising_pay_suppression = responsePreview('suppress');
  ['concede', 'local_settle', 'suppress'].forEach(function (action) {
    var adapter = FB.eventImpactAdapters['commons_uprising_' + action];
    FB.eventImpactAdapters['commons_uprising_' + action] = {
      preview:function (state, ctx) {
        var out = adapter.preview(state, ctx);
        if (!out.length) return out;
        if (action === 'suppress') out.push({ type:'commonVoice', amount:balance(state, 'player', 'revoltSuppressionSupport', -20) });
        else responseCounties(state, ctx).forEach(function (pid) {
          out.push({ type:'modifier', action:'add', id:'uprising_settlement', pid:pid });
        });
        return out;
      }, report:adapter.report
    };
  });
  FB.eventImpactAdapters.commons_uprising_buy_concession = {
    preview:function (state, ctx) {
      return responsePreview('concede').preview(state, ctx).concat(
        FB.eventImpactAdapters.commons_uprising_concede.preview(state, ctx));
    }, report:FB.eventImpactAdapters.commons_uprising_concede.report
  };

  /* quiet leaves out the ending notice when a victory has already
     announced it. */
  function finish(state, group, reason, quiet) {
    var saved = store(state), kind = kindOf(group), defeat = reason === 'defeat';
    if (defeat && kind.defeatSupport) Object.keys(group.counties).forEach(function (pid) {
      FB.adjustCountySupport(state, pid, kind.defeatSupport);
    });
    (state.armies || []).slice().forEach(function (host) {
      if (host.rebellionId === group.id) FB.disbandArmy(state, host);
    });
    var cooldown = defeat && kind.defeatCooldown !== null ? kind.defeatCooldown :
      kindNumber(state, group.target, kind, 'cooldownDays', 'revoltCooldownDays', 720);
    Object.keys(group.counties).forEach(function (pid) {
      FB.removeModifier(state, 'commons_uprising', pid, { notice:false });
      saved.cooldowns[pid] = state.turn + cooldown;
      delete saved.warnings[pid];
    });
    delete saved.groups[group.id];
    delete state.realms[group.faction];
    if (state.armyCohorts) delete state.armyCohorts[group.faction];
    if (state.armyDown) delete state.armyDown[group.faction];
    if (state.armyDetachmentDown) delete state.armyDetachmentDown[group.faction];
    invalidateIndex();
    var row = state.collectiveDemands && state.collectiveDemands.uprising;
    if (row && row.rebellionId === group.id) {
      state.collectiveDemands.uprising = null;
      state.collectiveDemands.uprisingCooldownUntil = state.turn + cooldown;
    }
    FB.invalidateRealmCache();
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    if (!quiet) notice(state, 'ended', { county:Object.keys(group.counties).map(countyName).join(', '), reason:reason }, group);
  }
  function settleOpenCounties(state, counties) {
    var rows = groups(state);
    Object.keys(rows).forEach(function (id) {
      var row = rows[id];
      var affected = Object.keys(row.counties).filter(function (pid) { return counties.indexOf(pid) >= 0; });
      if (!affected.length) return;
      // A merged host represents every county in its uprising. A military peace
      // therefore requires terms covering the full group, never a cheap local exit.
      if (affected.length === Object.keys(row.counties).length) finish(state, row, 'concession');
    });
  }
  var concede = FB.fns.commons_uprising_concede;
  FB.fns.commons_uprising_concede = function (state, ctx) {
    var counties = responseCounties(state, ctx).slice();
    if (!concede(state, ctx)) return false;
    counties.forEach(function (pid) { settlement(state, pid); });
    settleOpenCounties(state, counties);
    return true;
  };
  FB.fns.commons_uprising_buy_concession = function (state, ctx) {
    if (!FB.fns.commons_uprising_valid(state, ctx)) return false;
    var quote = terms(state, ctx);
    if (state.player.gold < quote.concede) return false;
    if (!FB.fns.commons_uprising_concede(state, ctx)) return false;
    state.player.gold -= quote.concede;
    state.player.prestige -= quote.prestige;
    return true;
  };
  var suppress = FB.fns.commons_uprising_suppress;
  FB.fns.commons_uprising_suppress = function (state, ctx) {
    var counties = responseCounties(state, ctx).slice();
    if (!suppress(state, ctx)) return false;
    counties.forEach(function (pid) { FB.adjustCountySupport(state, pid, balance(state, 'player', 'revoltSuppressionSupport', -20)); });
    Object.keys(groups(state)).forEach(function (id) {
      var group = groups(state)[id];
      if (Object.keys(group.counties).every(function (pid) { return counties.indexOf(pid) >= 0; })) finish(state, group, 'defeat');
    });
    return true;
  };
  FB.fns.commons_uprising_suppression_failed = function (state, ctx) {
    if (!FB.fns.commons_uprising_valid(state, ctx)) return false;
    responseCounties(state, ctx).forEach(function (pid) {
      FB.adjustCountySupport(state, pid, balance(state, 'player', 'revoltSuppressionFailedSupport', -30));
    });
    return FB.fns.commons_uprising_endure(state, ctx);
  };
  FB.eventImpactAdapters.commons_uprising_suppression_failed = {
    preview:function (state, ctx) {
      return FB.eventImpactAdapters.commons_uprising_endure.preview(state, ctx).concat([{ type:'commonVoice',
        amount:balance(state, 'player', 'revoltSuppressionFailedSupport', -30) }]);
    }, report:function () { return []; }
  };
  FB.applyRevoltLocalSettlement = function (state, rid, counties, success) {
    if (rid !== 'player') counties.forEach(function (pid) { aiExpense(state, pid, 'negotiate'); });
    if (success) {
      counties.forEach(function (pid) { settlement(state, pid); });
      settleOpenCounties(state, counties);
    }
  };
  FB.localRevoltResponseAllowed = function (state, counties) {
    return counties.every(function (pid) {
      var group = FB.countyInOpenRevolt(state, pid);
      return !group || Object.keys(group.counties).every(function (id) { return counties.indexOf(id) >= 0; });
    });
  };
  FB.rebelLevySize = function (state, pid) {
    // Potential population levy, before support and refusal suppress recruitment.
    var maximum = (state.dev[pid] || 1) * (FB.countyPopulationFactor ? FB.countyPopulationFactor(state, pid) : 1) * FBDATA.balance.levyPerDev;
    maximum += buildingBonusIn ? buildingBonusIn(state, pid, 'levy') : 0;
    return Math.max(1, Math.floor(maximum * FB.clamp(-FB.countyPopularSupport(state, pid) / 100, 0.5, 1)));
  };
  function join(state, group, pid, muster, silent) {
    if (!group.counties[pid]) group.counties[pid] = { joinedTurn:state.turn, progress:0 };
    var county = group.counties[pid], kind = kindOf(group);
    invalidateIndex();
    if (muster && !county.mustered) {
      county.mustered = true;
      var men = FB.rebelLevySize(state, pid);
      state.armies.push({ id:FB.uid(), realm:group.faction, rebellionId:group.id,
        homeCounty:pid, at:pid, from:pid, men:men, size:men, units:{ levy:men },
        moveLeft:0, path:[], goal:null, supply:100 });
      if (!silent) notice(state, 'muster', {
        county:countyName(pid), men:men, realm:FB.realmNameParam(state, state.realms[group.target]) }, group);
    }
    // A tax grievance is also a strike on collection and muster.
    if (kind.taxBurden) {
      FB.addModifier(state, 'commons_uprising', pid, { silent:true });
      var effect = FB.countyModifierRecords(state, pid).filter(function (r) { return r.id === 'commons_uprising'; })[0];
      if (effect) delete effect.endTurn;
    }
    var row = state.collectiveDemands && state.collectiveDemands.uprising;
    if (row && row.rebellionId === group.id && row.countyIds.indexOf(pid) < 0) {
      row.countyIds.push(pid);
      row.countyStates[pid] = { phase:'active', joinedTurn:state.turn,
        dueTurn:state.turn + kindNumber(state, group.target, kind, 'activeDays', 'revoltActiveDays', 180) };
      if (row.visitedCountyIds.indexOf(pid) < 0) row.visitedCountyIds.push(pid);
    }
  }
  /* ===== Revolts and descent: revolt kinds =====
     FBDATA.revoltKinds (data/revolt_kinds.js) is compiled here once per
     table and mod revision, so the daily and monthly passes read a kind in
     constant time. A revolt record (an armed group, an AI county warning or
     the commons uprising row) names its kind in `kind`. The default kind is
     stored by leaving the field out, so an older record and every record of
     the default kind read the same way and keep their saved shape.
     docs/designs/war.md (Revolt kinds) gives the record shape. */
  var DEFAULT_KIND = 'commons_tax';
  var kindRevision = 0, kindIndex = null;
  function own(value, key) { return !!value && Object.prototype.hasOwnProperty.call(value, key); }
  function finite(value, fallback) {
    return value === undefined || value === null || !isFinite(Number(value)) ? fallback : Number(value);
  }
  function list(value) { return Array.isArray(value) && value.length ? value.slice() : null; }
  function toSet(items) {
    if (!items) return null;
    var map = Object.create(null);
    for (var i = 0; i < items.length; i++) map[items[i]] = true;
    return map;
  }
  function overlaps(wantedSet, lineage) {
    for (var i = 0; i < lineage.length; i++) if (wantedSet[lineage[i]]) return true;
    return false;
  }
  function person(state, id) {
    var c = typeof id === 'string' && state.chars && state.chars[id];
    return c && !c.dead ? c : null;
  }

  /* Where a rebel realm takes its culture and faith: the county majority,
     the revolt's leader or its claimant. A missing leader or claimant falls
     back to the county. */
  var SOURCES = {
    county:{
      culture:function (state, group, pid) { return FB.countyCulture(state, pid); },
      faith:function (state, group, pid) { return FB.countyReligion(state, pid); }
    },
    leader:{
      culture:function (state, group) { var c = person(state, group.leaderId); return c && c.culture; },
      faith:function (state, group) { var c = person(state, group.leaderId); return c && c.religion; }
    },
    claimant:{
      culture:function (state, group) { var c = person(state, group.claimantId); return c && c.culture; },
      faith:function (state, group) { var c = person(state, group.claimantId); return c && c.religion; }
    }
  };
  function templateCulture(state, group, kind, pid) {
    var from = own(SOURCES, kind.template.culture) && SOURCES[kind.template.culture];
    return from ? from.culture(state, group, pid) || SOURCES.county.culture(state, group, pid) : null;
  }
  function templateFaith(state, group, kind, pid) {
    var from = own(SOURCES, kind.template.faith) && SOURCES[kind.template.faith];
    return from ? from.faith(state, group, pid) || SOURCES.county.faith(state, group, pid) : null;
  }

  /* A grievance of faith or culture: the county majority against the
     holder's own. Related faiths in one fold and cultures of one lineage do
     not count. */
  var MISMATCH = {
    faith:function (state, holder, pid) {
      var mine = FB.realmReligionId(state, holder), theirs = FB.countyReligion(state, pid);
      return !!mine && !!theirs && mine !== theirs && !FB.faithInFold(state, mine, theirs);
    },
    culture:function (state, holder, pid) {
      var mine = FB.realmCultureId(state, holder), theirs = FB.countyCulture(state, pid);
      return !!mine && !!theirs && mine !== theirs && !FB.cultureIsA(theirs, mine, state) && !FB.cultureIsA(mine, theirs, state);
    }
  };

  /* What winning a demand gives, county by county. A privilege adds its
     county effect (an AI holder) or is granted (the player); toleration adds
     the named county modifier; a law moves the player's royal policy to the
     named level (an AI holder keeps no royal policy, so it grants nothing);
     an office appoints the revolt's leader, or its claimant, to the named
     authority office in the holder's court. */
  function grantPrivilege(state, target, spec, pid) {
    var def = FBDATA.privileges && FBDATA.privileges[spec.id], effect = def && def.effect;
    if (!effect || effect.kind !== 'modifier') return;
    if (target === 'player') FB.grantPrivilege(state, spec.id, { scopeId:pid, holderType:'county', holderId:pid,
      sourceType:'demand', grandfathered:true });
    else FB.addModifier(state, effect.id, pid, { silent:true });
  }
  function grantModifier(state, target, spec, pid) {
    if (FBDATA.modifiers && FBDATA.modifiers[spec.id]) FB.addModifier(state, spec.id, pid, { silent:true });
  }
  function grantLaw(state, target, spec) {
    if (target === 'player' && FB.realmPolicyDecree) FB.realmPolicyDecree(state, spec.id, spec.level);
  }
  function grantOffice(state, target, spec, pid, group) {
    var holder = group && (person(state, group.leaderId) || person(state, group.claimantId));
    var def = FBDATA.authorityOffices && FBDATA.authorityOffices[spec.id];
    if (!holder || !def || !FB.authorityAppoint || !FB.political) return;
    var realm = FB.political.realmReference(target);
    FB.authorityAppoint(state, { officeId:spec.id, appointer:realm, institutionId:target,
      holder:{ kind:'character', id:holder.id },
      scope:(def.scopes || []).indexOf('county') >= 0 ? { kind:'county', id:pid } : realm });
  }
  /* Catalogue checks for an outcome's id and level, read from the catalogue
     being validated. Each returns a fault or null. A won county modifier may
     not be one a royal policy level maintains: the royal policy upkeep would
     remove it again. */
  function countyModifier(data, id) {
    var def = typeof id === 'string' && own(data.modifiers, id) && data.modifiers[id];
    return !!def && def.scope === 'county' &&
      !(FB.realmPolicyOwnsModifier && FB.realmPolicyOwnsModifier(data.policies, id));
  }
  function noTarget(data, spec) {
    return spec.id === undefined && spec.level === undefined ? null : 'takes no id or level.';
  }
  function privilegeTarget(data, spec) {
    var def = typeof spec.id === 'string' && own(data.privileges, spec.id) && data.privileges[spec.id];
    var effect = def && def.effect;
    return spec.level === undefined && effect && effect.kind === 'modifier' && countyModifier(data, effect.id) ? null :
      'needs the id of a privilege whose effect is a county modifier no royal policy maintains.';
  }
  function modifierTarget(data, spec) {
    return spec.level === undefined && countyModifier(data, spec.id) ? null :
      'needs the id of a county modifier no royal policy maintains.';
  }
  function lawTarget(data, spec) {
    var level = FB.realmPolicyRoyalLevel && typeof spec.level === 'string' &&
      FB.realmPolicyRoyalLevel(data.policies, spec.id, spec.level);
    return level ? null : 'needs the id of a royal policy and the id of one of its levels.';
  }
  var OFFICE_SCOPES = { county:true, realm:true };
  function officeTarget(data, spec) {
    var def = typeof spec.id === 'string' && own(data.authorityOffices, spec.id) && data.authorityOffices[spec.id];
    return spec.level === undefined && def && Array.isArray(def.scopes) &&
      def.scopes.some(function (scope) { return own(OFFICE_SCOPES, scope); }) ? null :
      'needs the id of an authority office held over a county or a realm.';
  }
  /* Outcomes a kind may demand or win. land outcomes change who holds the
     won counties; grant outcomes leave them with their holder. */
  var OUTCOMES = {
    independence:{ land:true, check:noTarget },
    claimant:{ land:true, claimant:true, check:noTarget },
    privilege:{ grant:grantPrivilege, check:privilegeTarget },
    toleration:{ grant:grantModifier, check:modifierTarget },
    law:{ grant:grantLaw, check:lawTarget },
    office:{ grant:grantOffice, leader:true, check:officeTarget }
  };
  /* Moments a kind may name its own event or news text for. The events
     are the player's commons uprising's; the news is every revolt's. */
  var EVENT_MOMENTS = { warning:true, begins:true, spread:true };
  var NEWS_MOMENTS = { warning:true, ai_settlement:true, muster:true, occupied:true,
    independence:true, installed:true, granted:true, ended:true };
  FB.revoltKindOutcomes = function () { return Object.keys(OUTCOMES); };
  FB.revoltKindSources = function () { return Object.keys(SOURCES); };
  FB.revoltKindMismatches = function () { return Object.keys(MISMATCH); };
  FB.revoltKindEventMoments = function () { return Object.keys(EVENT_MOMENTS); };
  FB.revoltKindNewsMoments = function () { return Object.keys(NEWS_MOMENTS); };

  /* The fields of a revolt kind row and of its parts. */
  var ROW_FIELDS = { name:true, desc:true, grievance:true, eligibility:true, warningDays:true, activeDays:true,
    discoverySupport:true, musterSupport:true, recoverySupport:true, cooldownDays:true, spread:true,
    rebelRealm:true, victory:true, defeat:true, responses:true, events:true, news:true };
  var GRIEVANCE_FIELDS = { support:true, demand:true, mismatch:true, taxBurden:true, exempt:true };
  var SUPPORT_SOURCES = { county:true };
  var ELIGIBILITY_FIELDS = { eras:true, yearMin:true, yearMax:true, cultures:true, faiths:true, governments:true, systems:true };
  var OUTCOME_FIELDS = { kind:true, id:true, level:true };
  var TEMPLATE_FIELDS = { government:true, culture:true, faith:true, color:true, independentColor:true };
  var ANSWERS = { concede:true, negotiate:true, suppress:true };
  var ANSWER_FIELDS = { id:true, cost:true, chance:true };
  /* Bounds of the row's own numbers: [lowest, highest, whole]. */
  var ROW_NUMBERS = { warningDays:[1, 3600, true], activeDays:[1, 3600, true], cooldownDays:[0, 7200, true],
    discoverySupport:[-100, 100], musterSupport:[-100, 100], recoverySupport:[-100, 100] };

  /* Pure check of one revolt kind row against a catalogue: the staged one
     while a mod is validated. Returns faults, each beginning with the
     field's path under the row id. Reads only its arguments and writes
     nothing. */
  FB.revoltKindFaults = function (id, row, data) {
    var faults = [];
    function at(path, message) { faults.push(id + path + ' ' + message); }
    function plain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
    function fields(value, allowed, path) {
      if (!plain(value)) { at(path, 'must be an object.'); return false; }
      Object.keys(value).forEach(function (key) {
        if (!own(allowed, key)) at(path + '.' + key, 'is not a recognized field.');
      });
      return true;
    }
    function number(value, path, bounds) {
      if (value === undefined || value === null) return;
      if (typeof value !== 'number' || !isFinite(value) || value < bounds[0] || value > bounds[1] ||
          bounds[2] && Math.floor(value) !== value) {
        at(path, 'must be a ' + (bounds[2] ? 'whole number' : 'number') + ' from ' + bounds[0] + ' to ' + bounds[1] + '.');
      }
    }
    function ids(value, table, path) {
      if (value === undefined || value === null) return;
      if (!Array.isArray(value) || !value.length) { at(path, 'must be a non-empty list of ids.'); return; }
      value.forEach(function (entry, i) {
        if (typeof entry !== 'string' || !own(table, entry)) at(path + '.' + i, 'names an unknown id.');
      });
    }
    function choice(value, allowed, path) {
      if (value !== undefined && value !== null && !own(allowed, value)) {
        at(path, 'must be one of ' + Object.keys(allowed).join(', ') + '.');
      }
    }
    function outcome(spec, path) {
      if (!fields(spec, OUTCOME_FIELDS, path)) return;
      if (!own(OUTCOMES, spec.kind)) { choice(String(spec.kind), OUTCOMES, path + '.kind'); return; }
      var fault = OUTCOMES[spec.kind].check(data, spec);
      if (fault) at(path, fault);
    }
    function text(value, path, required) {
      if (value === undefined && !required) return;
      if (typeof value !== 'string' || !value.trim()) at(path, 'needs display text.');
    }
    if (!/^[a-z][a-z0-9_]*$/.test(id)) { faults.push(id + ' needs a snake_case id.'); return faults; }
    if (!fields(row, ROW_FIELDS, '')) return faults;
    text(row.name, '.name', true);
    text(row.desc, '.desc', false);
    Object.keys(ROW_NUMBERS).forEach(function (key) { number(row[key], '.' + key, ROW_NUMBERS[key]); });
    var g = row.grievance;
    if (g !== undefined && fields(g, GRIEVANCE_FIELDS, '.grievance')) {
      choice(g.support, SUPPORT_SOURCES, '.grievance.support');
      if (g.demand !== undefined && g.demand !== null) outcome(g.demand, '.grievance.demand');
      choice(g.mismatch, MISMATCH, '.grievance.mismatch');
      if (g.taxBurden !== undefined && typeof g.taxBurden !== 'boolean') at('.grievance.taxBurden', 'must be true or false.');
      ids(g.exempt, data.privileges, '.grievance.exempt');
    }
    var e = row.eligibility;
    if (e !== undefined && fields(e, ELIGIBILITY_FIELDS, '.eligibility')) {
      ids(e.eras, data.eras, '.eligibility.eras');
      number(e.yearMin, '.eligibility.yearMin', [-10000, 10000, true]);
      number(e.yearMax, '.eligibility.yearMax', [-10000, 10000, true]);
      if (typeof e.yearMin === 'number' && typeof e.yearMax === 'number' && e.yearMin > e.yearMax) {
        at('.eligibility.yearMax', 'must not come before yearMin.');
      }
      ids(e.cultures, data.cultures, '.eligibility.cultures');
      ids(e.faiths, data.religions, '.eligibility.faiths');
      ids(e.governments, data.governmentForms, '.eligibility.governments');
      ids(e.systems, data.systems, '.eligibility.systems');
    }
    if (row.spread !== undefined && fields(row.spread, { adjacent:true, support:true }, '.spread')) {
      if (row.spread.adjacent !== undefined && typeof row.spread.adjacent !== 'boolean') at('.spread.adjacent', 'must be true or false.');
      number(row.spread.support, '.spread.support', [-100, 100]);
    }
    var t = row.rebelRealm;
    if (t !== undefined && fields(t, TEMPLATE_FIELDS, '.rebelRealm')) {
      if (t.government !== undefined && t.government !== null &&
          (typeof t.government !== 'string' || !own(data.governmentForms, t.government))) {
        at('.rebelRealm.government', 'names an unknown government form.');
      }
      choice(t.culture, SOURCES, '.rebelRealm.culture');
      choice(t.faith, SOURCES, '.rebelRealm.faith');
      [['.rebelRealm.color', t.color], ['.rebelRealm.independentColor', t.independentColor]].forEach(function (pair) {
        if (pair[1] !== undefined && (typeof pair[1] !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(pair[1]))) {
          at(pair[0], 'must be a colour such as #a94032.');
        }
      });
    }
    if (row.victory !== undefined && row.victory !== null) outcome(row.victory, '.victory');
    if (row.defeat !== undefined && fields(row.defeat, { supportChange:true, cooldownDays:true }, '.defeat')) {
      number(row.defeat.supportChange, '.defeat.supportChange', [-100, 100]);
      number(row.defeat.cooldownDays, '.defeat.cooldownDays', [0, 7200, true]);
    }
    var r = row.responses;
    if (r !== undefined && fields(r, { player:true, ai:true }, '.responses')) {
      if (r.player !== undefined && !Array.isArray(r.player)) at('.responses.player', 'must be a list of answers.');
      else if (r.player !== undefined) {
        var seen = {};
        r.player.forEach(function (option, i) {
          var path = '.responses.player.' + i;
          if (!fields(option, ANSWER_FIELDS, path)) return;
          if (!own(ANSWERS, option.id) || own(seen, option.id)) {
            at(path + '.id', 'must be one of ' + Object.keys(ANSWERS).join(', ') + ', each at most once.');
          } else seen[option.id] = true;
          number(option.cost, path + '.cost', [0, 10]);
          number(option.chance, path + '.chance', [-1, 1]);
        });
      }
      if (r.ai !== undefined && fields(r.ai, ANSWERS, '.responses.ai')) {
        Object.keys(ANSWERS).forEach(function (key) { number(r.ai[key], '.responses.ai.' + key, [0, 100]); });
      }
    }
    if (row.events !== undefined && fields(row.events, EVENT_MOMENTS, '.events')) {
      Object.keys(row.events).forEach(function (moment) {
        var eventId = row.events[moment];
        if (typeof eventId !== 'string' || !(data.events || []).some(function (ev) { return ev && ev.id === eventId; })) {
          at('.events.' + moment, 'names an unknown event.');
        }
      });
    }
    if (row.news !== undefined && fields(row.news, NEWS_MOMENTS, '.news')) {
      Object.keys(row.news).forEach(function (moment) {
        var value = row.news[moment];
        if (!(typeof value === 'string' && value.trim()) && !(plain(value) && plain(value.forms))) {
          at('.news.' + moment, 'needs display text or a forms record.');
        }
      });
    }
    return faults;
  };

  function compileKind(id, row) {
    var g = row.grievance || {}, t = row.rebelRealm || {}, r = row.responses || {}, ai = r.ai || {};
    var e = row.eligibility || {}, spread = row.spread || {}, defeat = row.defeat || {};
    var demand = g.demand && own(OUTCOMES, g.demand.kind) ? g.demand : null;
    var victory = row.victory && own(OUTCOMES, row.victory.kind) ? row.victory : null;
    var listed = Array.isArray(r.player) ? r.player : null;
    var player = { concede:null, negotiate:null, suppress:null };
    Object.keys(player).forEach(function (action) {
      var option = listed ? listed.filter(function (o) { return o && o.id === action; })[0] : {};
      player[action] = option ? { cost:Math.max(0, finite(option.cost, 1)), chance:finite(option.chance, 0) } : null;
    });
    var eligibility = { eras:list(e.eras), yearMin:finite(e.yearMin, null), yearMax:finite(e.yearMax, null),
      cultures:list(e.cultures), faiths:list(e.faiths), governments:list(e.governments), systems:list(e.systems) };
    eligibility.eraSet = toSet(eligibility.eras);
    eligibility.cultureSet = toSet(eligibility.cultures);
    eligibility.faithSet = toSet(eligibility.faiths);
    eligibility.govSet = toSet(eligibility.governments);
    eligibility.holder = !!(eligibility.eras || eligibility.yearMin !== null || eligibility.yearMax !== null ||
      eligibility.governments || eligibility.systems);
    eligibility.county = !!(eligibility.cultures || eligibility.faiths);
    var kind = {
      id:id, row:row, demand:demand, victory:victory,
      demandOutcome:demand ? OUTCOMES[demand.kind] : null,
      victoryOutcome:victory ? OUTCOMES[victory.kind] : OUTCOMES.independence,
      mismatch:own(MISMATCH, g.mismatch) ? MISMATCH[g.mismatch] : null,
      taxBurden:g.taxBurden === true,
      exempt:Array.isArray(g.exempt) ? g.exempt.slice() : [],
      eligibility:eligibility,
      numbers:{ warningDays:finite(row.warningDays, null), activeDays:finite(row.activeDays, null),
        discoverySupport:finite(row.discoverySupport, null), musterSupport:finite(row.musterSupport, null),
        recoverySupport:finite(row.recoverySupport, null), cooldownDays:finite(row.cooldownDays, null) },
      spreadAdjacent:spread.adjacent === true, spreadSupport:finite(spread.support, 0),
      template:{ government:typeof t.government === 'string' ? t.government : null,
        culture:own(SOURCES, t.culture) ? t.culture : null, faith:own(SOURCES, t.faith) ? t.faith : null },
      color:typeof t.color === 'string' ? t.color : '#a94032',
      independentColor:typeof t.independentColor === 'string' ? t.independentColor : '#a96f42',
      defeatSupport:finite(defeat.supportChange, 0), defeatCooldown:finite(defeat.cooldownDays, null),
      player:player,
      ai:{ negotiate:Math.max(0, finite(ai.negotiate, 1)), suppress:Math.max(0, finite(ai.suppress, 1)),
        concede:Math.max(0, finite(ai.concede, 0)) },
      events:row.events && typeof row.events === 'object' ? row.events : {},
      news:{}
    };
    kind.privilege = kind.demandOutcome && kind.demandOutcome.grant === grantPrivilege ? demand.id : null;
    kind.needsClaimant = !!(kind.victoryOutcome.claimant || kind.demandOutcome && kind.demandOutcome.claimant ||
      SOURCES[kind.template.culture] === SOURCES.claimant || SOURCES[kind.template.faith] === SOURCES.claimant);
    kind.needsLeader = !!(kind.victoryOutcome.leader || kind.demandOutcome && kind.demandOutcome.leader);
    // The monthly scan has no claimant or leader to offer, so such a kind
    // starts only through FB.startRevolt.
    kind.scan = !kind.needsClaimant && !kind.needsLeader;
    Object.keys(row.news || {}).forEach(function (moment) {
      var text = row.news[moment], key = 'news.revolt_kind.' + id + '.' + moment;
      if (!own(NEWS_MOMENTS, moment) || typeof text !== 'string' && !(text && text.forms)) return;
      try { FB.registerMessage(key, typeof text === 'string' ? { text:text } : text); } catch (error) { return; }
      kind.news[moment] = key;
    });
    return kind;
  }
  function kindsCompiled() {
    var table = FBDATA.revoltKinds || {};
    if (kindIndex && kindIndex.table === table && kindIndex.revision === kindRevision) return kindIndex;
    var out = { table:table, revision:kindRevision, rows:Object.create(null), scan:[], fallback:null };
    Object.keys(table).sort().forEach(function (id) {
      var row = table[id];
      if (!row || typeof row !== 'object' || Array.isArray(row)) return;
      out.rows[id] = compileKind(id, row);
      if (id !== DEFAULT_KIND && out.rows[id].scan) out.scan.push(out.rows[id]);
    });
    out.fallback = out.rows[DEFAULT_KIND] || compileKind(DEFAULT_KIND, {});
    kindIndex = out;
    return out;
  }
  /* The compiled kind of a kind id, a revolt record or a compiled kind; a
     missing or unknown id is the default kind. */
  function kindOf(value) {
    if (value && value.player && value.numbers) return value;
    var index = kindsCompiled(), id = typeof value === 'string' ? value : value && value.kind;
    return typeof id === 'string' && index.rows[id] || index.fallback;
  }
  function playerUprising(state) {
    return state && state.collectiveDemands && state.collectiveDemands.uprising || null;
  }
  /* A kind's own number, or the revolt balance key for the realm. */
  function kindNumber(state, realmId, kind, field, key, fallback) {
    var value = kind.numbers[field];
    return value === null ? balance(state, realmId, key, fallback) : value;
  }
  function optionCost(option) { return option ? option.cost : 1; }
  function optionChance(option) { return option ? option.chance : 0; }
  /* Eligibility read from the holder (era, year, government form, systems),
     cached per scan, and from the county majority (cultures and faiths with
     their lineage). */
  function holderEligible(state, kind, holder, cache) {
    var e = kind.eligibility;
    if (!e.holder) return true;
    var key = kind.id + '\n' + holder;
    if (cache && key in cache) return cache[key];
    var year = state.date.year, form = e.govSet && FB.governments.forRealm(state, holder);
    var ok = (!e.eraSet || !!e.eraSet[FB.campaignEra(state)]) &&
      (e.yearMin === null || year >= e.yearMin) && (e.yearMax === null || year <= e.yearMax) &&
      (!e.govSet || !!form && !!e.govSet[form.id]) &&
      (!e.systems || e.systems.every(function (id) { return FB.systemAvailable(state, id); }));
    if (cache) cache[key] = ok;
    return ok;
  }
  function countyEligible(state, kind, pid, countyCache) {
    var e = kind.eligibility;
    if (!e.county) return true;
    if (e.cultureSet) {
      var cl = countyCache ? (countyCache.cLineage || (countyCache.cLineage = FB.cultureLineage(FB.countyCulture(state, pid), state)))
        : FB.cultureLineage(FB.countyCulture(state, pid), state);
      if (!overlaps(e.cultureSet, cl)) return false;
    }
    if (e.faithSet) {
      var fl = countyCache ? (countyCache.fLineage || (countyCache.fLineage = FB.faithLineage(FB.countyReligion(state, pid), state)))
        : FB.faithLineage(FB.countyReligion(state, pid), state);
      if (!overlaps(e.faithSet, fl)) return false;
    }
    return true;
  }
  /* Whether a county has this kind's grievance against its holder, apart
     from the support threshold: eligibility, mismatch and exemptions. */
  function grievanceHolds(state, kind, holder, pid, cache, countyCache) {
    if (!holderEligible(state, kind, holder, cache) || !countyEligible(state, kind, pid, countyCache) ||
        kind.mismatch && !kind.mismatch(state, holder, pid)) return false;
    for (var i = 0; i < kind.exempt.length; i++) if (FB.hasPrivilege(state, kind.exempt[i], pid)) return false;
    return true;
  }
  /* The kind's own event for a moment, or the shared one. */
  function kindEvent(kind, moment, fallback) {
    var id = own(EVENT_MOMENTS, moment) && own(kind.events, moment) ? kind.events[moment] : null;
    return typeof id === 'string' && FB.eventById && FB.eventById(id) ? id : fallback;
  }
  /* The AI holder's answer, drawn once from the kind's weights. */
  function aiChoice(kind) {
    var w = kind.ai, total = w.negotiate + w.suppress + w.concede;
    if (!(total > 0)) return null;
    var roll = FB.rng();
    return { negotiate:roll < w.negotiate / total,
      concede:roll >= w.negotiate / total && roll < (w.negotiate + w.concede) / total };
  }
  function grantDemand(state, target, kind, pid, group) {
    if (kind.demandOutcome && kind.demandOutcome.grant) kind.demandOutcome.grant(state, target, kind.demand, pid, group);
  }

  /* Restore: a record without a kind, or naming the default or a kind the
     catalogue no longer has, is a record of the default kind. */
  function normalizeKind(record) {
    if (record && record.kind !== undefined && (typeof record.kind !== 'string' || record.kind === DEFAULT_KIND ||
        !kindsCompiled().rows[record.kind])) delete record.kind;
  }
  FB.normalizeRevoltKind = normalizeKind;

  FB.revoltKindsChanged = function () { kindRevision++; kindIndex = null; kindsCompiled(); };
  FB.revoltKindDefault = function () { return DEFAULT_KIND; };
  FB.revoltKind = function (kindId) { return kindOf(typeof kindId === 'string' ? kindId : null).row; };
  FB.revoltKindOf = function (record) { return kindOf(record || null).id; };
  FB.revoltKindName = function (state, kindId) {
    var kind = kindOf(typeof kindId === 'string' ? kindId : null);
    return FB.dataText(state, null, 'revoltKind', kind.id, kind.row, 'name', {});
  };
  FB.revoltKindEvent = function (record, moment, fallback) { return kindEvent(kindOf(record || null), moment, fallback); };
  FB.revoltKindEligible = function (state, kindId, holder, pid) {
    var kind = kindOf(kindId);
    return grievanceHolds(state, kind, holder, pid, null);
  };
  /* The record's kind's own warning days, or null for the balance key. */
  FB.revoltKindWarningDays = function (record) { return kindOf(record || null).numbers.warningDays; };
  /* The kind a commons petition for a privilege takes against its holder:
     the first other kind in id order that demands the privilege and has
     its grievance in the county, or null for the default kind. */
  FB.revoltKindForDemand = function (state, holder, pid, privilegeId) {
    var kinds = kindsCompiled();
    for (var i = 0; i < kinds.scan.length; i++) {
      if (kinds.scan[i].privilege === privilegeId && grievanceHolds(state, kinds.scan[i], holder, pid, null)) return kinds.scan[i].id;
    }
    return null;
  };

  /* Starts or joins an armed revolt of a kind in the listed counties.
     Each county must have the kind's grievance against its holder and
     support at or below its muster threshold. options: leaderId and
     claimantId (living characters), uprisingId (the dated uprising that
     raised it) and silent (no muster news). Returns the revolt record, or
     null when nothing rose. */
  FB.startRevolt = function (state, kindId, counties, options) {
    var index = kindsCompiled();
    options = options || {};
    if (typeof kindId !== 'string' || !index.rows[kindId] || !Array.isArray(counties)) return null;
    var kind = index.rows[kindId], extra = {};
    if (options.leaderId !== undefined) {
      if (!person(state, options.leaderId)) return null;
      extra.leaderId = options.leaderId;
    }
    if (options.claimantId !== undefined) {
      if (!person(state, options.claimantId)) return null;
      extra.claimantId = options.claimantId;
    }
    if (options.uprisingId !== undefined) {
      if (typeof options.uprisingId !== 'string' || !options.uprisingId) return null;
      extra.uprisingId = options.uprisingId;
    }
    if (kind.needsClaimant && !extra.claimantId || kind.needsLeader && !extra.leaderId && !extra.claimantId) return null;
    extra.silent = options.silent === true;
    var group = null;
    counties.forEach(function (pid) {
      var holder = FB.world.byId[pid] && countyRealm(state, pid);
      if (!holder || !grievanceHolds(state, kind, holder, pid, null)) return;
      var joined = openRevolt(state, pid, kind, extra);
      if (joined && !group) group = joined;
    });
    return group;
  };
  // Register the shipped kinds' own news before a saved entry is shown.
  kindsCompiled();
  /* ===== end revolt kinds ===== */

  /* ===== Revolts and descent: historical uprisings =====
     The yearly pass over FBDATA.historicalUprisings (data/uprisings.js), run
     from FB.stories.year. It starts each uprising through FB.startRevolt and
     saves the ids that fired in state.rebellions.fired, each with the revolt
     it raised. docs/designs/war.md (Historical uprisings) gives the rules. */
  var uprisingIndex = null;
  function hasKey(row, key) { return Object.prototype.hasOwnProperty.call(row, key); }
  /* A saved Chronicle line renders by key, so every row's text registers as
     soon as the row exists: shipped rows here, mod rows when applied. */
  FB.registerUprisingMessages = function (table) {
    Object.keys(table || {}).forEach(function (id) {
      var row = table[id];
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !row || typeof row.name !== 'string' || typeof row.news !== 'string') return;
      FB.registerMessage('news.uprising.' + id, { text:row.news });
      FB.registerMessage('news.uprising_name.' + id, { text:row.name });
    });
  };
  FB.registerUprisingMessages(FBDATA.historicalUprisings);
  /* The counties a row's place ids name in the running world. A title id
     keeps its d_, k_ or e_ prefix; anything this world lacks names nothing. */
  function uprisingCounties(places) {
    var named = {};
    places.forEach(function (place) {
      var rank = { d_:'duchy', k_:'kingdom', e_:'empire' }[place.slice(0, 2)];
      var title = rank && FB.titleIds.resolve(rank, place);
      var list = !rank ? [place]
        : !title ? []
        : rank === 'duchy' ? FB.duchyCounties(title)
        : rank === 'kingdom' ? FB.kingdomCounties(title)
        : FB.empireKingdoms(title).reduce(function (all, kid) { return all.concat(FB.kingdomCounties(kid)); }, []);
      list.forEach(function (pid) {
        var county = FB.world.byId[pid];
        if (county && !county.wasteland) named[pid] = true;
      });
    });
    return Object.keys(named).sort();
  }
  /* The rows of the current bookmark world, listed under each year of their
     windows. Built once per table and world, then read by year. */
  function uprisingRows(state) {
    var table = FBDATA.historicalUprisings, world = FB.campaignBookmark(state);
    if (!table || !world) return [];
    if (!uprisingIndex || uprisingIndex.table !== table || uprisingIndex.world !== world ||
        uprisingIndex.counties !== FB.world.byId) {
      var years = Object.create(null);
      FB.registerUprisingMessages(table);
      Object.keys(table).sort().forEach(function (id) {
        var row = table[id];
        if (!row || !row.window || !row.places || !hasKey(row.places, world.id)) return;
        var entry = { id:id, row:row, counties:uprisingCounties(row.places[world.id]) };
        if (!entry.counties.length) return;
        for (var year = row.window.yearMin; year <= row.window.yearMax; year++)
          (years[year] || (years[year] = [])).push(entry);
      });
      uprisingIndex = { table:table, world:world, counties:FB.world.byId, years:years };
    }
    return uprisingIndex.years[state.date.year] || [];
  }
  function uprisingHolds(state, conditions, pid) {
    var holder = countyRealm(state, pid), target = targetOf(state, pid);
    if (!holder || !state.realms[target] || !state.realms[target].alive || FB.countyInOpenRevolt(state, pid)) return false;
    if (conditions.supportBelow !== undefined &&
        !(FB.countyPopularSupport(state, pid) < conditions.supportBelow)) return false;
    if (conditions.atWar !== undefined && !!FB.isRealmAtWar(state, holder) !== conditions.atWar) return false;
    if (conditions.governments &&
        conditions.governments.indexOf(FB.governments.forRealm(state, holder).id) < 0) return false;
    if (!conditions.holderFaiths && !conditions.holderCultures) return true;
    // A read of the holder's ruler; no court is generated to answer it.
    var realm = state.realms[holder];
    var ruler = holder === 'player' ? state.chars[state.player.charId] : FB.realmRulerCharacterSnapshot(state, holder);
    var faith = ruler ? ruler.religion : realm && realm.religion;
    var culture = ruler ? ruler.culture : realm && realm.ruler && realm.ruler.culture;
    // A listed parent covers its lineage.
    if (conditions.holderFaiths && !conditions.holderFaiths.some(function (id) {
      return faith === id || FB.faithIsA(faith, id, state);
    })) return false;
    return !conditions.holderCultures || conditions.holderCultures.some(function (id) {
      return culture === id || FB.cultureIsA(culture, id, state);
    });
  }
  /* One revolt answers to one ruler: where eligible counties answer to
     several, the ruler of the most rises, ties by realm id. */
  function uprisingTargets(state, row, counties) {
    var byTarget = {};
    counties.forEach(function (pid) {
      if (!uprisingHolds(state, row.conditions || {}, pid)) return;
      var target = targetOf(state, pid);
      (byTarget[target] || (byTarget[target] = [])).push(pid);
    });
    var best = Object.keys(byTarget).sort(function (a, b) {
      return byTarget[b].length - byTarget[a].length || (a < b ? -1 : 1);
    })[0];
    return best ? byTarget[best] : [];
  }
  /* An existing person (a character id or a bookmark actor id) must be alive;
     a generated one is made for this uprising. */
  function uprisingLeader(state, leader) {
    if (leader.characterId) {
      var known = state.chars[leader.characterId] ||
        (FB.bookmarkActor && FB.bookmarkActor(state, leader.characterId));
      return known && !known.dead ? { character:known, made:false } : null;
    }
    var made = leader.generate;
    if (!made || !FBDATA.cultures[made.culture] || !FBDATA.religions[made.faith]) return null;
    return { made:true, character:FB.makeCharacter(state, { sex:made.sex || 'm', culture:made.culture,
      religion:made.faith, born:state.date.year - FB.ri(24, 45) }) };
  }
  FB.historicalUprisingsYear = function (state) {
    var rows = uprisingRows(state);
    // The revolt kind contract supplies FB.startRevolt.
    if (!rows.length || !FB.startRevolt) return;
    rows.forEach(function (entry) {
      var id = entry.id, row = entry.row, fired = state.rebellions && state.rebellions.fired;
      if (fired && hasKey(fired, id)) return;
      // A story this campaign carries scripts that foundation itself.
      if (row.storyFoundation && FB.stories.record(state, row.storyFoundation)) return;
      var counties = uprisingTargets(state, row, entry.counties);
      if (!counties.length || !FB.chance(row.chance)) return;
      var leader = uprisingLeader(state, row.leader);
      if (!leader) return;
      var revolt = FB.startRevolt(state, row.kind, counties,
        { leaderId:leader.character.id, uprisingId:id });
      if (!revolt) {
        // Refused by the kind: nothing fired, so a generated leader goes too.
        if (leader.made) { delete state.chars[leader.character.id]; FB.touchFamily(); }
        return;
      }
      var saved = store(state);
      if (!saved.fired) saved.fired = {};
      saved.fired[id] = revolt.id;
      var names = counties.map(countyName);
      FB.news(state, FB.message('news.uprising.' + id, {
        county:names[0], counties:names.join(', '), leader:leader.character.name,
        realm:FB.realmNameParam(state, state.realms[targetOf(state, counties[0])]),
        uprising:FB.messageParam(FB.message('news.uprising_name.' + id))
      }), { audience:2 }); // realm news, shown by default wherever it rises
    });
  };
  /* ===== end historical uprisings ===== */

  /* The default kind's entry: a commons revolt in one county. */
  FB.startOpenRevolt = function (state, pid) { return openRevolt(state, pid, kindsCompiled().fallback, null); };
  function openRevolt(state, pid, kind, extra) {
    if (!FB.world.byId[pid] || FB.countyPopularSupport(state, pid) >
        kindNumber(state, countyRealm(state, pid), kind, 'musterSupport', 'revoltArmedSupport', -50)) return null;
    var saved = store(state), target = targetOf(state, pid), claimant = extra && extra.claimantId || null;
    if (!state.realms[target] || !state.realms[target].alive || (saved.cooldowns[pid] || 0) > state.turn) return null;
    var group = Object.keys(saved.groups).map(function (id) { return saved.groups[id]; }).filter(function (row) {
      return row.target === target && kindOf(row) === kind && (row.claimantId || null) === claimant;
    })[0];
    if (!group) {
      var id = 'rebellion_' + FB.uid(), faction = 'rebels_' + id;
      group = saved.groups[id] = { id:id, faction:faction, target:target, startedTurn:state.turn, counties:{} };
      if (kind.id !== DEFAULT_KIND) group.kind = kind.id;
      if (extra && extra.leaderId) group.leaderId = extra.leaderId;
      if (claimant) group.claimantId = claimant;
      if (extra && extra.uprisingId) group.uprisingId = extra.uprisingId;
      // Non-sovereign map identity: excluded from diplomacy and seasonal AI.
      state.realms[faction] = { id:faction, alive:false, rebelFaction:true, rank:1,
        name:countyName(pid), capital:pid, color:kind.color,
        religion:templateFaith(state, group, kind, pid) || FB.world.byId[pid].religion,
        ruler:{ name:countyName(pid), mar:0, age:30 }, liege:null };
      var culture = templateCulture(state, group, kind, pid);
      if (culture) state.realms[faction].culture = state.realms[faction].ruler.culture = culture;
    }
    join(state, group, pid, true, extra && extra.silent);
    if (FB.tournaments && FB.systemAvailable(state, 'tournaments')) FB.tournaments.reconcile(state);
    // The commons uprising row follows a revolt of its own kind; only a
    // privilege demand opens one for the player.
    var current = state.collectiveDemands && state.collectiveDemands.uprising;
    var row = current && kindOf(current) === kind ? current : null;
    if (!current && kind.privilege && target === 'player' && FB.station.rulesRealm(state.player, state)) {
      var demands = state.collectiveDemands || (state.collectiveDemands = {});
      row = demands.uprising = { id:'uprising:' + group.id, stage:'active', scopeId:pid,
        privilegeId:kind.privilege, countyIds:[pid], visitedCountyIds:[pid], countyStates:{},
        protagonistId:state.player.charId, liegeId:state.player.liege || null, startedTurn:state.turn };
      if (kind.id !== DEFAULT_KIND) row.kind = kind.id;
      row.countyStates[pid] = { phase:'active', joinedTurn:state.turn,
        dueTurn:state.turn + kindNumber(state, target, kind, 'activeDays', 'revoltActiveDays', 180) };
    }
    if (row && (row.countyIds.indexOf(pid) >= 0 || target === 'player')) {
      row.rebellionId = group.id;
      Object.keys(group.counties).forEach(function (county) {
        if (row.countyIds.indexOf(county) < 0) {
          row.countyIds.push(county);
          row.countyStates[county] = { phase:'active', joinedTurn:state.turn,
            dueTurn:state.turn + kindNumber(state, target, kind, 'activeDays', 'revoltActiveDays', 180) };
          if (row.visitedCountyIds.indexOf(county) < 0) row.visitedCountyIds.push(county);
        }
      });
    }
    FB.invalidateRealmCache();
    if (row && row.rebellionId === group.id && FB.restoreCommonsUprising) FB.restoreCommonsUprising(state);
    if (FB.realmHasRebellion(state, 'player')) FB.raisePlayerHost(state);
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    return group;
  }
  FB.rebellionWarringRealms = function (state, warring) {
    var rows = groups(state);
    for (var id in rows) {
      var row = rows[id];
      warring[row.target] = row.faction;
      for (var pid in row.counties) {
        if (state.holder[pid]) warring[state.holder[pid]] = row.faction;
        if (state.owner[pid]) warring[state.owner[pid]] = row.faction;
      }
    }
  };
  var hostile = FB.armiesHostile;
  FB.armiesHostile = function (state, a, b) {
    var ar = a.rebellionId || (state.realms[a.realm] && state.realms[a.realm].rebelFaction);
    var br = b.rebellionId || (state.realms[b.realm] && state.realms[b.realm].rebelFaction);
    if (ar || br) return a.realm !== b.realm;
    return hostile(state, a, b);
  };
  // Realm-only sharing is valid for ordinary hosts; rebel hosts opt out below.
  FB.armiesHostile.militaryCacheSafe = hostile.militaryCacheSafe;
  var friendly = FB.armyFriendlyProvince;
  FB.armyFriendlyProvince = function (state, army, pid, relations) {
    var group = FB.countyInOpenRevolt(state, pid);
    if (group && group.counties[pid].occupied) return army.realm === group.faction;
    if (army.rebellionId) return false;
    return friendly(state, army, pid, relations);
  };
  var fortBlocks = FB.fortBlocksArmy;
  FB.fortBlocksArmy = function (state, pid, army, relations) {
    var group = FB.countyInOpenRevolt(state, pid);
    if (army.rebellionId && (group && group.id === army.rebellionId || targetOf(state, pid) === (FB.rebellionById(state, army.rebellionId) || {}).target)) return false;
    return fortBlocks(state, pid, army, army.rebellionId ? null : relations);
  };
  var recruitmentBlocked = FB.recruitmentCountyBlocked;
  FB.recruitmentCountyBlocked = function (state, rid, pid, hosts) {
    var group = FB.countyInOpenRevolt(state, pid);
    if (group && group.counties[pid].occupied && rid !== group.faction) return true;
    return recruitmentBlocked(state, rid, pid, hosts);
  };
  var buildingBonusIn = FB.buildingBonusIn;
  FB.buildingBonusIn = function (state, pid, key) {
    var group = (key === 'tax' || key === 'levy') && FB.countyInOpenRevolt(state, pid);
    if (group && group.counties[pid].occupied) return 0;
    return buildingBonusIn(state, pid, key);
  };
  var modBonus = FB.modBonus;
  FB.modBonus = function (state, key, pid, support, records) {
    if (key === 'tax' || key === 'levy') {
      var group = FB.countyInOpenRevolt(state, pid);
      if (group && group.counties[pid].occupied) return -1;
    }
    return modBonus(state, key, pid, support, records);
  };
  FB.modBonus.militaryCacheSafe = !!modBonus.militaryCacheSafe;
  FB.rebelArmyGoal = function (state, army) {
    var group = FB.rebellionById(state, army.rebellionId);
    if (!group) return army.at;
    if (army.broken !== undefined && state.turn - army.broken < FBDATA.balance.armyRoutDays) return FB.armyRetreatGoal(state, army) || army.at;
    if (group.counties[army.at] && !group.counties[army.at].occupied) {
      var status = FB.fortSiegeStatus(state, army.at, group.counties[army.at], state.armies.filter(function (a) { return a.realm === group.faction && a.at === army.at && a.moveLeft <= 0; }));
      if (status.canProgress) return army.at;
    }
    var allies = state.armies.filter(function (a) { return a.realm === group.faction && a.id !== army.id && a.at !== army.at; });
    if (allies.length) {
      allies.sort(function (a, b) { return b.men - a.men || (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0); });
      if (allies[0].men > army.men || (allies[0].men === army.men && String(allies[0].id) < String(army.id))) return allies[0].at;
    }
    var targets = Object.keys(group.counties).filter(function (pid) { return !group.counties[pid].occupied; }).sort(function (a, b) {
      if (a === army.homeCounty) return -1; if (b === army.homeCounty) return 1; return a < b ? -1 : a > b ? 1 : 0;
    });
    for (var i = 0; i < targets.length; i++) if (FB.armyHasRouteTo(state, army, targets[i]) || FB.findArmyPath(state, army, targets[i])) return targets[i];
    return army.at;
  };
  FB.rebellionDefenseGoal = function (state, army) {
    if (!FB.realmHasRebellion(state, army.realm)) return null;
    var targets = (state.armies || []).filter(function (a) {
      var row = a.rebellionId && FB.rebellionById(state, a.rebellionId);
      return row && (row.target === army.realm || Object.keys(row.counties).some(function (pid) { return state.holder[pid] === army.realm || state.owner[pid] === army.realm; }));
    }).sort(function (a, b) { return a.men - b.men || (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0); });
    for (var i = 0; i < targets.length; i++) if (FB.armyHasRouteTo(state, army, targets[i].at) || FB.findArmyPath(state, army, targets[i].at)) return targets[i].at;
    return null;
  };

  /* The realm a claimant already rules, when it can take the won counties:
     a living AI realm other than the one the rebels fought. */
  function claimantRealm(state, group) {
    var claimant = person(state, group.claimantId), rid = claimant && FB.realmIdForRulerCharacter(state, claimant);
    var realm = rid && state.realms[rid];
    return realm && realm.alive && !realm.rebelFaction && rid !== group.target ? rid : null;
  }
  /* A generated ruler of the template's culture, drawn as a generated
     realm's ruler is. */
  function templateRuler(state, culture, religion) {
    var year = state.date && state.date.year, age = FB.ri(20, 55);
    return { name:FB.randomName(culture, 'm', null, state, religion), sex:'m', culture:culture,
      born:year === undefined ? undefined : year - age, age:age, mar:FB.ri(2, 14),
      trait:FB.pick(FBDATA.rulerTraits), generation:1 };
  }
  /* The rebels hold every county they joined. A grant outcome wins the
     kind's victory demand and leaves the counties with their holder. A land
     outcome founds a linked story polity, passes the counties to a claimant
     who rules a realm, or makes them independent under the kind's rebel
     realm template. */
  function independent(state, group) {
    var kind = kindOf(group), outcome = kind.victoryOutcome;
    if (outcome.grant) {
      var won = Object.keys(group.counties);
      won.forEach(function (pid) { settlement(state, pid); outcome.grant(state, group.target, kind.victory, pid, group); });
      notice(state, 'granted', { counties:won.map(countyName).join(', '),
        realm:FB.realmNameParam(state, state.realms[group.target]) }, group);
      finish(state, group, 'concession', true);
      return;
    }
    var claimRealm = outcome.claimant ? claimantRealm(state, group) : null;
    var remaining = Object.keys(group.counties).sort();
    while (remaining.length) {
      var component = [remaining.shift()];
      for (var i = 0; i < component.length; i++) {
        Object.keys(FB.world.adj[component[i]] || {}).sort().forEach(function (pid) {
          var at = remaining.indexOf(pid);
          if (at >= 0) { remaining.splice(at, 1); component.push(pid); }
        });
      }
      var founded = FB.stories && FB.stories.foundRevolt(state, group, component);
      if (founded) {
        notice(state, 'independence', { counties:component.map(countyName).join(', ') }, group);
        continue;
      }
      if (claimRealm) {
        component.forEach(function (pid) { FB.transferProvince(state, pid, claimRealm); });
        notice(state, 'installed', { counties:component.map(countyName).join(', '),
          realm:FB.realmNameParam(state, state.realms[claimRealm]) }, group);
        continue;
      }
      var capital = component[0], id = 'free_' + FB.uid();
      state.realms[id] = { id:id, alive:true, name:countyName(capital), capital:capital,
        rank:component.length > 1 ? balance(state, group.target, 'revoltIndependentMultiCountyRank', 2) :
          balance(state, group.target, 'revoltIndependentRank', 1),
        color:kind.independentColor, aggression:balance(state, group.target, 'revoltIndependentAggression', 0.5),
        religion:templateFaith(state, group, kind, capital) ||
          (FB.countyReligion ? FB.countyReligion(state, capital) : FB.world.byId[capital].religion),
        liege:null, war:null, op:0 };
      // A template culture gives the new ruler that culture; without one the
      // ruler takes the capital's, as before.
      var culture = templateCulture(state, group, kind, capital);
      if (culture) state.realms[id].ruler = templateRuler(state, culture, state.realms[id].religion);
      if (FB.treasuryCreateFromCounties) FB.treasuryCreateFromCounties(state, id, component);
      if (FB.mergeRealmTech) FB.mergeRealmTech(state, id, group.target);
      component.forEach(function (pid) { FB.transferProvince(state, pid, id); });
      if (kind.template.government) {
        FB.invalidateRealmCache();
        FB.authoritySetGovernment(state, id, kind.template.government);
      }
      FB.ensureRealmSuccession(state, id);
      // The new polity uses its capital's proper name and the normal rank label.
      notice(state, 'independence', { counties:component.map(countyName).join(', ') }, group);
    }
    if (FB.station.holdsCounty(state.player, state) && !state.player.provs.length && FB.loseAllLand) FB.loseAllLand(state);
    finish(state, group, 'independence', !!claimRealm);
  }
  FB.rebellionsAfterArmies = function (state) {
    var rows = groups(state);
    Object.keys(rows).forEach(function (id) {
      var group = rows[id];
      var hosts = (state.armies || []).filter(function (a) { return a.rebellionId === id && a.men > 0; });
      if (!hosts.length) { finish(state, group, 'defeat'); return; }
      var byCounty = {};
      hosts.forEach(function (a) {
        if (!byCounty[a.at]) byCounty[a.at] = a;
        else if (a.moveLeft <= 0 && byCounty[a.at].moveLeft <= 0) byCounty[a.at] = FB.mergeHosts(state, byCounty[a.at], a);
      });
      Object.keys(group.counties).forEach(function (pid) {
        var record = group.counties[pid];
        if (targetOf(state, pid) !== group.target) { FB.removeModifier(state, 'commons_uprising', pid, { notice:false }); delete group.counties[pid]; invalidateIndex(); return; }
        var here = state.armies.filter(function (a) { return a.at === pid && a.men > 0 && a.moveLeft <= 0 && (a.broken === undefined || state.turn - a.broken >= FBDATA.balance.armyRoutDays); });
        var rebels = here.filter(function (a) { return a.rebellionId === id; });
        var others = here.filter(function (a) { return a.rebellionId !== id; });
        if (rebels.length && !others.length && !record.occupied) {
          if (record.nextPulse === undefined) record.nextPulse = state.turn + balance(state, group.target, 'revoltSiegePulseDays', 30);
          if (state.turn >= record.nextPulse) {
            var siege = FB.advanceFortSiegePulse(state, pid, record, { hosts:rebels });
            record.nextPulse = state.turn + balance(state, group.target, 'revoltSiegePulseDays', 30);
            if (siege.breached) {
              record.occupied = true;
              FB.invalidateRealmCache();
              var kind = kindOf(group);
              notice(state, 'occupied', { county:countyName(pid) }, kind);
              // The kind's spread rule: neighbours of the same ruler below its
              // support line join unarmed, sharing any faith or culture grievance.
              if (kind.spreadAdjacent) Object.keys(FB.world.adj[pid] || {}).sort().forEach(function (neighbor) {
                if (targetOf(state, neighbor) === group.target && !group.counties[neighbor] &&
                    FB.countyPopularSupport(state, neighbor) < kind.spreadSupport && !FB.hasModifier(state, 'uprising_settlement', neighbor) &&
                    (!kind.mismatch || kind.mismatch(state, countyRealm(state, neighbor), neighbor))) join(state, group, neighbor, false);
              });
            }
          }
        } else if (record.occupied && others.length && !rebels.length) {
          if (!record.recovery) record.recovery = { progress:0,
            nextPulse:state.turn + balance(state, group.target, 'revoltSiegePulseDays', 30) };
          if (state.turn >= record.recovery.nextPulse) {
            var recovered = FB.advanceFortSiegePulse(state, pid, record.recovery, { hosts:others });
            record.recovery.nextPulse = state.turn + balance(state, group.target, 'revoltSiegePulseDays', 30);
            if (recovered.breached) { record.occupied = false; record.progress = 0; delete record.recovery; FB.invalidateRealmCache(); }
          }
        } else { delete record.nextPulse; delete record.recovery; }
      });
      var counties = Object.keys(group.counties);
      if (!counties.length) { finish(state, group, 'defeat'); return; }
      if (!(state.armies || []).some(function (host) { return host.rebellionId === id && host.men > 0; })) { finish(state, group, 'defeat'); return; }
      if (counties.every(function (pid) { return group.counties[pid].occupied; })) independent(state, group);
    });
  };

  FB.countyRevoltStatus = function (state, pid) {
    var group = FB.countyInOpenRevolt(state, pid);
    if (group) {
      var county = group.counties[pid];
      return { phase:county.occupied ? 'occupied' : 'armed',
        progress:county.progress || 0,
        required:FB.fortSiegeStatus(state, pid, county, []).required };
    }
    var warning = state.rebellions && state.rebellions.warnings && state.rebellions.warnings[pid];
    return warning ? { phase:warning.phase, days:Math.max(0, warning.dueTurn - state.turn) } : null;
  };
  FB.ensureRebellions = function (state) {
    var saved = store(state);
    Object.keys(saved.groups).forEach(function (id) {
      var group = saved.groups[id];
      if (!group || group.id !== id || !state.realms[group.faction] || !state.realms[group.target] ||
          !group.counties || typeof group.counties !== 'object' || Array.isArray(group.counties)) { delete saved.groups[id]; return; }
      normalizeKind(group);
      if (group.leaderId !== undefined && typeof group.leaderId !== 'string') delete group.leaderId;
      if (group.claimantId !== undefined && typeof group.claimantId !== 'string') delete group.claimantId;
      if (group.uprisingId !== undefined && typeof group.uprisingId !== 'string') delete group.uprisingId;
      Object.keys(group.counties).forEach(function (pid) {
        var record = group.counties[pid];
        if (!FB.world.byId[pid] || !record || typeof record !== 'object') { delete group.counties[pid]; return; }
        record.progress = Number.isFinite(Number(record.progress)) ? Math.max(0, Number(record.progress)) : 0;
        if (!Number.isFinite(record.joinedTurn)) record.joinedTurn = state.turn;
        if (record.nextPulse !== undefined && !Number.isFinite(record.nextPulse)) delete record.nextPulse;
        if (record.recovery && (!Number.isFinite(record.recovery.progress) || !Number.isFinite(record.recovery.nextPulse))) delete record.recovery;
      });
      if (!Object.keys(group.counties).length) delete saved.groups[id];
    });
    Object.keys(saved.warnings).forEach(function (pid) {
      var row = saved.warnings[pid];
      if (!FB.world.byId[pid] || !row || ['warning', 'active'].indexOf(row.phase) < 0 ||
          !Number.isFinite(row.startedTurn) || !Number.isFinite(row.dueTurn)) delete saved.warnings[pid];
      else normalizeKind(row);
    });
    Object.keys(saved.cooldowns).forEach(function (pid) {
      if (!FB.world.byId[pid] || !Number.isFinite(saved.cooldowns[pid])) delete saved.cooldowns[pid];
    });
    state.armies = (state.armies || []).filter(function (army) { return !army.rebellionId || !!saved.groups[army.rebellionId]; });
    invalidateIndex();
  };
  FB.rebellionsDay = function (state) {
    var saved = store(state), row = state.collectiveDemands && state.collectiveDemands.uprising;
    if (row) (row.countyIds || []).slice().forEach(function (pid) {
      var entry = row.countyStates && row.countyStates[pid], kind = kindOf(row);
      if (entry && entry.phase === 'active' && FB.countyPopularSupport(state, pid) <=
          kindNumber(state, countyRealm(state, pid), kind, 'musterSupport', 'revoltArmedSupport', -50) &&
          !FB.countyInOpenRevolt(state, pid)) openRevolt(state, pid, kind, null);
    });
    // One bounded county discovery pass per month, not per daily army query.
    if (saved.nextScan === undefined || state.turn >= saved.nextScan) {
      saved.nextScan = state.turn + balance(state, null, 'revoltScanDays', 30);
      // Filter world-wide gates once per scan, then cache each holder's eligible
      // kinds and discovery ceiling so quiet counties exit after one support read.
      var kinds = kindsCompiled(), era = FB.campaignEra(state), year = state.date.year;
      var scanList = kinds.fallback.scan ? kinds.scan.concat([kinds.fallback]) : kinds.scan;
      var activeKinds = [], systemOk = Object.create(null);
      for (var k = 0; k < scanList.length; k++) {
        var sk = scanList[k], se = sk.eligibility;
        if ((se.eraSet && !se.eraSet[era]) ||
            (se.yearMin !== null && year < se.yearMin) ||
            (se.yearMax !== null && year > se.yearMax)) continue;
        if (se.systems) {
          var sysPass = true;
          for (var si = 0; si < se.systems.length; si++) {
            var sid = se.systems[si];
            if (!(sid in systemOk)) systemOk[sid] = FB.systemAvailable(state, sid);
            if (!systemOk[sid]) { sysPass = false; break; }
          }
          if (!sysPass) continue;
        }
        activeKinds.push(sk);
      }
      if (activeKinds.length) {
        index(state);
        var openCounties = indexCounties, rowCounties = null;
        if (row && row.countyIds && row.countyIds.length) {
          rowCounties = Object.create(null);
          for (var ri = 0; ri < row.countyIds.length; ri++) rowCounties[row.countyIds[ri]] = true;
        }
        var byHolder = Object.create(null);
        var buildHolder = function (holder) {
          var list = [], maxThreshold = -Infinity, formLoaded = false, formId = null;
          var hasDefaultThreshold = false, defaultThreshold = 0;
          for (var i = 0; i < activeKinds.length; i++) {
            var kind = activeKinds[i], govSet = kind.eligibility.govSet;
            if (govSet) {
              if (!formLoaded) {
                var form = FB.governments.forRealm(state, holder);
                formId = form && form.id || null;
                formLoaded = true;
              }
              if (!formId || !govSet[formId]) continue;
            }
            var t = kind.numbers.discoverySupport;
            if (t === null) {
              if (!hasDefaultThreshold) {
                defaultThreshold = balance(state, holder, 'revoltDiscoverySupport', -20);
                hasDefaultThreshold = true;
              }
              t = defaultThreshold;
            }
            if (t > maxThreshold) maxThreshold = t;
            list.push({ kind:kind, threshold:t });
          }
          return { list:list, maxThreshold:maxThreshold };
        };
        var pids = Object.keys(state.owner).sort();
        for (var pi = 0; pi < pids.length; pi++) {
          var pid = pids[pi], holder = state.holder[pid] || state.owner[pid];
          if ((rowCounties && rowCounties[pid]) || holder === 'player' || !state.realms[holder] || !state.realms[holder].alive ||
              saved.warnings[pid] || openCounties[pid] || (saved.cooldowns[pid] || 0) > state.turn) continue;
          var hEntry = byHolder[holder] || (byHolder[holder] = buildHolder(holder));
          if (!hEntry.list.length || FB.hasModifier(state, 'uprising_settlement', pid)) continue;
          var support = FB.countyPopularSupport(state, pid);
          if (support > hEntry.maxThreshold) continue;
          var kind = null, countyCache = {};
          for (var ki = 0; ki < hEntry.list.length; ki++) {
            var item = hEntry.list[ki];
            if (support > item.threshold) continue;
            var candidate = item.kind;
            if (!countyEligible(state, candidate, pid, countyCache)) continue;
            if (candidate.mismatch && !candidate.mismatch(state, holder, pid)) continue;
            var blocked = false;
            for (var ei = 0; ei < candidate.exempt.length; ei++) {
              if (FB.hasPrivilege(state, candidate.exempt[ei], pid)) { blocked = true; break; }
            }
            if (blocked) continue;
            kind = candidate;
            break;
          }
          if (!kind) continue;
          saved.warnings[pid] = { holder:holder, startedTurn:state.turn,
            dueTurn:state.turn + kindNumber(state, holder, kind, 'warningDays', 'revoltWarningDays', 90), phase:'warning' };
          if (kind.id !== DEFAULT_KIND) saved.warnings[pid].kind = kind.id;
          notice(state, 'warning', { county:countyName(pid) }, kind);
        }
      }
    }
    for (var id in saved.groups) {
      if (!own(saved.groups, id)) continue;
      var group = saved.groups[id], groupKind = kindOf(group);
      for (var gpid in group.counties) {
        if (!own(group.counties, gpid)) continue;
        var county = group.counties[gpid];
        if (!county.mustered && state.turn >= county.joinedTurn + kindNumber(state, group.target, groupKind, 'warningDays', 'revoltWarningDays', 90) &&
            FB.countyPopularSupport(state, gpid) <= kindNumber(state, countyRealm(state, gpid), groupKind, 'musterSupport', 'revoltArmedSupport', -50)) join(state, group, gpid, true);
      }
      if (group.target === 'player' || group.responseAttempted ||
          state.turn < group.startedTurn + balance(state, group.target, 'revoltResponseDelayDays', 30)) continue;
      group.responseAttempted = true;
      // The holder answers once, drawn from the kind's weights: talks,
      // concession or force.
      var counties = Object.keys(group.counties), quote = FB.revoltResponseTerms(state, counties, group.target, groupKind.id);
      var choice = aiChoice(groupKind);
      if (!choice) continue;
      var negotiate = choice.negotiate, concede = choice.concede;
      counties.forEach(function (cpid) { aiExpense(state, cpid, negotiate ? 'negotiate' : concede ? 'concede' : 'suppress'); });
      var success = concede || FB.chance(negotiate ? quote.negotiationChance : quote.suppressionChance);
      if ((negotiate || concede) && success) {
        counties.forEach(function (cpid) { settlement(state, cpid); grantDemand(state, group.target, groupKind, cpid, group); });
        finish(state, group, 'concession');
      } else if (!negotiate && !concede) {
        counties.forEach(function (cpid) {
          FB.adjustCountySupport(state, cpid, success ? balance(state, group.target, 'revoltSuppressionSupport', -20) :
            balance(state, group.target, 'revoltSuppressionFailedSupport', -30));
        });
        if (success) finish(state, group, 'defeat');
      }
    }
    if (saved.nextResponse !== undefined && state.turn < saved.nextResponse) return;
    saved.nextResponse = state.turn + balance(state, null, 'revoltScanDays', 30);
    Object.keys(saved.warnings).sort().forEach(function (pid) {
      var warning = saved.warnings[pid], holder = state.holder[pid] || state.owner[pid], kind = kindOf(warning);
      if (row && row.countyIds && row.countyIds.indexOf(pid) >= 0) { delete saved.warnings[pid]; return; }
      if (!FB.world.byId[pid] || holder === 'player' || !state.realms[holder] || !state.realms[holder].alive) { delete saved.warnings[pid]; return; }
      if (FB.hasModifier(state, 'uprising_settlement', pid) || (warning.phase === 'warning' &&
          FB.countyPopularSupport(state, pid) > kindNumber(state, holder, kind, 'recoverySupport', 'revoltRecoverySupport', -10))) {
        delete saved.warnings[pid]; return;
      }
      if (!warning.attempted && state.turn >= warning.startedTurn + balance(state, holder, 'revoltResponseDelayDays', 30)) {
        warning.attempted = true;
        // Talks before the rising, unless the kind gives them no weight.
        if (kind.ai.negotiate > 0) {
          var quote = FB.revoltResponseTerms(state, [pid], holder, kind.id);
          aiExpense(state, pid, 'negotiate');
          if (FB.chance(quote.negotiationChance)) {
            settlement(state, pid); grantDemand(state, holder, kind, pid, null);
            delete saved.warnings[pid];
            notice(state, 'ai_settlement', { county:countyName(pid) }, kind);
            return;
          }
        }
      }
      var muster = kindNumber(state, holder, kind, 'musterSupport', 'revoltArmedSupport', -50);
      if (warning.phase === 'active' && FB.countyPopularSupport(state, pid) <= muster &&
          !FB.countyInOpenRevolt(state, pid)) openRevolt(state, pid, kind, null);
      if (state.turn < warning.dueTurn) return;
      if (warning.phase === 'warning') {
        warning.phase = 'active'; warning.dueTurn = state.turn + kindNumber(state, holder, kind, 'activeDays', 'revoltActiveDays', 180);
        if (kind.taxBurden) FB.addModifier(state, 'commons_uprising', pid, { silent:true });
        if (FB.countyPopularSupport(state, pid) <= muster) openRevolt(state, pid, kind, null);
      } else if (!FB.countyInOpenRevolt(state, pid)) {
        FB.removeModifier(state, 'commons_uprising', pid, { notice:false });
        saved.cooldowns[pid] = state.turn + kindNumber(state, holder, kind, 'cooldownDays', 'revoltCooldownDays', 720); delete saved.warnings[pid];
      }
    });
  };
})();
