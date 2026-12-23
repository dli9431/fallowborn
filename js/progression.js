/* Data-driven station recognition. Quotes read current careers and authority;
   a recognition never manufactures an office, host or private estate. */
(function () {
  'use strict';
  function ruleFor(s, c) { return FB.station.promotion(FB.station.subject(c, s), s, 'standing'); }
  FB.standingProgression = function (s, c) {
    c = c || s.chars[s.player.charId];
    return !!c && FB.station.usesStanding(FB.station.subject(c, s), s);
  };
  function patronStanding(s, c, rid, patron) {
    if (!patron) return 0;
    if (c.id === s.player.charId) return FB.standingOf(s, { kind:'realm', id:patron });
    if (rid && s.realms[rid].liege === patron) return Number(s.realms[rid].favor) || 0;
    /* A resident's civic standing belongs to that person. Unrecorded patron
       relationships start neutral, never at the player's reputation. */
    var rows = s.localInstitutions || {}, key = 'character:' + c.id, best = null;
    for (var id in rows) {
      var def = FB.localInstitutionDefinitions(s)[id];
      if (def && def.provinceId && rows[id] && rows[id].standing &&
          FB.settlementCountyHolder(s, def.provinceId) === patron &&
          Object.prototype.hasOwnProperty.call(rows[id].standing, key)) {
        var value = Number(rows[id].standing[key]) || 0;
        best = best === null ? value : Math.max(best, value);
      }
    }
    return best === null ? 0 : best;
  }
  FB.patronStanding = patronStanding;
  function facts(s, c) {
    var isPlayer = c.id === s.player.charId, subject = FB.station.subject(c, s);
    var rid = isPlayer && s.realms.player && s.realms.player.alive ? 'player' :
      FB.realmIdForRulerCharacter(s, c.id);
    var patron = isPlayer ? s.player.liege || s.holder[s.player.provinceId] || s.owner[s.player.provinceId] :
      rid && s.realms[rid].liege || s.holder[c.homeProvinceId] || s.owner[c.homeProvinceId];
    if (patron === rid) patron = s.realms[rid] && s.realms[rid].liege || null;
    if (patron && !FB.political.actor(s, { kind:'realm', id:patron })) patron = null;
    var ref = { kind:'character', id:c.id }, career = c.career || {};
    var offices = FB.political.offices(s, ref).filter(function (o) { return o.status === 'active'; });
    var recognitions = FB.political.legitimacy(s, ref);
    return { charId:c.id, tier:subject.tier, context:FB.station.context(subject, s),
      age:FB.ageOf(c, s.date.year), dead:!!c.dead,
      gold:Number(isPlayer ? s.player.gold : rid ? FB.treasuryAvailable(s, rid) : c.gold) || 0,
      prestige:Number(isPlayer ? s.player.prestige : rid ? s.realms[rid].stationPrestige : c.prestige) || 0,
      piety:Number(isPlayer ? s.player.piety : c.piety) || 0,
      travel:isPlayer && !!s.player.travel,
      profession:career.profession || null, years:Number(career.experience) || 0,
      offices:offices.map(function (o) { return o.ref.appointmentId || o.ref.officeId; }).sort(),
      sources:recognitions.map(function (r) { return r.source; }).sort(),
      recognitionIds:recognitions.map(function (r) { return r.id; }).sort(),
      counties:rid ? FB.realmHeldCounties(s, rid).slice().sort() : [],
      sovereign:!!rid && (isPlayer ? FB.isPlayerSovereign(s) : !s.realms[rid].liege),
      patron:patron || null,
      standing:patronStanding(s, c, rid, patron),
      patronGeneration:patron ? FB.realmRulerGeneration(s, patron) : null };
  }
  function meets(f, path) {
    return (path.wealth === undefined || f.gold >= path.wealth) &&
      (path.prestige === undefined || f.prestige >= path.prestige) &&
      (path.years === undefined || f.years >= path.years) &&
      (!path.roles || FB.professionHasRole(f.profession, path.roles)) &&
      (!path.office || f.offices.length > 0) &&
      (!path.source || f.sources.indexOf(path.source) >= 0) &&
      (path.counties === undefined || f.counties.length >= path.counties) &&
      (!path.sovereign || f.sovereign) &&
      (path.standing === undefined || !!f.patron && f.standing >= path.standing || f.sovereign);
  }
  /* One row for each ladder requirement in a path. term holds only that
     requirement, so meets() can check it alone. */
  function pathRows(path) {
    var rows = [];
    function add(term, text) { rows.push({ term:term, text:text }); }
    if (path.wealth !== undefined) add({ wealth:path.wealth }, FB.T('Savings of {money:amount}', { amount:path.wealth }));
    if (path.prestige !== undefined) add({ prestige:path.prestige }, FB.T('{amount} prestige', { amount:path.prestige }));
    if (path.years !== undefined) add({ years:path.years }, FB.T('{years} completed years in qualifying work', { years:path.years }));
    if (path.roles) add({ roles:path.roles }, FB.T('Qualifying work: {roles}', { roles:path.roles.map(function (role) {
      var names = { civic:FB.T('civic service'), arms:FB.T('military service'), clergy:FB.T('clerical service'),
        labor:FB.T('agriculture'), craft:FB.T('craft'), trading:FB.T('trade'), cloister:FB.T('monastic service'),
        learned:FB.T('learned work'), noble:FB.T('estate service') };
      return names[role];
    }).join(', ') }));
    if (path.office) add({ office:true }, FB.T('An effective personal appointment'));
    if (path.source) {
      var sources = { army_acclamation:FB.T('Live army acclamation'), imperial_commission:FB.T('Live imperial commission'),
        civic_acceptance:FB.T('Live civic acceptance'), church_support:FB.T('Live church support'), dynastic_succession:FB.T('Dynastic recognition') };
      add({ source:path.source }, sources[path.source]);
    }
    if (path.counties !== undefined) add({ counties:path.counties }, FB.T('{amount} directly held counties', { amount:path.counties }));
    if (path.sovereign) add({ sovereign:true }, FB.T('Sovereignty'));
    if (path.standing !== undefined) add({ standing:path.standing }, FB.T('{amount} Standing with a living patron, or sovereignty', { amount:path.standing }));
    return rows;
  }
  function textOf(rows) { return rows.map(function (row) { return row.text; }).join(' · '); }
  function pathText(path) { return textOf(pathRows(path)); }

  /* ---------- rise path routes (js/rise_paths.js) ---------- */

  /* Local people whose Standing a path route may ask for. */
  FB.risePatrons = { lord:true, priest:true, steward:true };
  function nameField(c, row) { return c.sex === 'f' && row.name_f ? 'name_f' : 'name'; }
  /* A religious rank counts while the person keeps its faith and calling. */
  function religiousRankMet(s, c, f, pathId, rankId) {
    var def = FBDATA.religiousPaths[pathId], flags = s.player.flags || {};
    if (!def || !FB.systemContentEnabled(s, def, { character:c }) ||
        def.faiths && !def.faiths.some(function (id) { return FB.faithIsA(c.religion, id, s); }) ||
        def.professions && def.professions.indexOf(f.profession) < 0) return false;
    var have = Number((c.religiousRanks || {})[pathId]) || 0, need = -1;
    def.ranks.forEach(function (row, i) {
      if (row.flag && flags[row.flag]) have = Math.max(have, i);
      if (row.id === rankId) need = i;
    });
    return need >= 0 && have >= need;
  }
  /* What only a path route may ask for, read without creating a person, a
     career or a land record. */
  function riseFacts(s, c) {
    var p = s.player, sites = {}, plots = 0, patrons = {};
    (p.landPlots || []).forEach(function (plot) {
      var key = plot.provinceId + ':' + plot.settlement;
      sites[key] = (sites[key] || 0) + 1;
      plots = Math.max(plots, sites[key]);
    });
    Object.keys(FB.risePatrons).forEach(function (role) {
      var person = FB.getRole(s, role, false);
      patrons[role] = person ? { id:person.id,
        standing:Math.round(FB.standingOf(s, { kind:'character', id:person.id })) } : { id:null, standing:0 };
    });
    return { plots:plots, patrons:patrons, battles:FB.risePaths.battlesWon(s, c), lea:FB.skillOf(c, 'lea'), mar:FB.skillOf(c, 'mar'), sex:c.sex,
      religion:c.religion, ranks:Object.assign({}, c.religiousRanks), followers:FB.riseFollowers.tally(s),
      herds:FB.riseHerds.tally(s),
      later:FB.station.isGentle(p, s) ? FB.gentryEstablished(s) : FB.freeholderEstablished(s),
      ventures:(p.enterprises || []).map(function (row) { return row.type; }) };
  }
  /* Every condition of one route as { id, met, text }, in display order. */
  function riseChecks(s, c, f, r, row) {
    var need = row.def.requires || {}, wanted = row.def.ruler || {}, checks = [];
    function add(id, met, text) { checks.push({ id:id, met:!!met, text:text }); }
    if (wanted.faiths) add('rulerFaith', row.faith, FB.T('A ruler who follows: {faiths}', {
      faiths:wanted.faiths.map(function (id) { return FB.faithDataText(s, c.id, id, 'name', {}); }).join(', ') }));
    if (wanted.governments) add('rulerForm', row.government, FB.T('A ruler whose government recognizes this route'));
    if (!row.reward) add('reward', false, row.def.rule
      ? FB.T('A government that gives settlements to new lords')
      : FB.T('A government that recognizes the lordship this route gives'));
    if (row.def.rule) return checks;
    if (need.sex) add('sex', r.sex === need.sex, need.sex === 'f'
      ? FB.T('A woman as head of the household') : FB.T('A man as head of the household'));
    if (need.laterGeneration) add('generation', r.later, FB.T('An heir of a later generation holding this rank'));
    if (need.plots) add('plots', r.plots >= need.plots, FB.T('{plots} plots in one settlement (most now: {current})', {
      plots:need.plots, current:r.plots }));
    if (need.enterprises) {
      var types = need.enterprises.types, owned = r.ventures.filter(function (type) {
        return !types || types.indexOf(type) >= 0;
      }).length;
      add('ownedEnterprises', owned >= need.enterprises.count, types
        ? FB.T('Enterprises owned: {needed} (now {current}). Any of: {kinds}', { needed:need.enterprises.count,
          current:owned, kinds:types.map(function (type) { return FB.enterpriseTypeName(s, type); }).join(', ') })
        : FB.T('Enterprises owned: {needed} (now {current})', { needed:need.enterprises.count, current:owned }));
    }
    if (need.learning) add('skill', r.lea >= need.learning, FB.T('{skill} {needed} or more (now {current})', {
      skill:FB.skillName('lea'), needed:need.learning, current:Math.floor(r.lea) }));
    if (need.martial) add('martial', r.mar >= need.martial, FB.T('{skill} {needed} or more (now {current})', {
      skill:FB.skillName('mar'), needed:need.martial, current:Math.floor(r.mar) }));
    if (need.religiousRank) add('religiousRank', Object.keys(need.religiousRank).some(function (id) {
      return religiousRankMet(s, c, f, id, need.religiousRank[id]);
    }), FB.T('Religious rank: {ranks}', { ranks:Object.keys(need.religiousRank).map(function (id) {
      var rank = ((FBDATA.religiousPaths[id] || {}).ranks || []).filter(function (item) {
        return item.id === need.religiousRank[id];
      })[0];
      return rank ? FB.dataText(s, c.id, 'religiousPath', id + '.ranks.' + rank.id, rank, nameField(c, rank), {}) : id;
    }).join(', ') }));
    if (need.battles) add('battles', r.battles >= need.battles, FB.T('Battles won in service: {needed} (now {current})', {
      needed:need.battles, current:r.battles }));
    if (need.followers) {
      var band = r.followers, wantedLoyalty = need.followers.loyalty || 0;
      add('followers', band.count >= need.followers.count && band.loyalty >= wantedLoyalty, wantedLoyalty
        ? FB.T('Followers: {needed} (now {current}), with loyalty {loyalty} or more (now {currentLoyalty})', {
          needed:need.followers.count, current:band.count, loyalty:wantedLoyalty, currentLoyalty:band.loyalty })
        : FB.T('Followers: {needed} (now {current})', { needed:need.followers.count, current:band.count }));
    }
    if (need.herds) {
      var kind = need.herds.kind, animals = kind ? r.herds.kinds[kind] || 0 : r.herds.total;
      add('herds', animals >= need.herds.count, kind
        ? FB.T('{animal} in your herds: {needed} (now {current})', {
          animal:FB.riseHerds.name(kind), needed:need.herds.count, current:animals })
        : FB.T('Animals in your herds: {needed} (now {current})', { needed:need.herds.count, current:animals }));
    }
    if (need.patron) {
      var patron = r.patrons[need.patron.role], params = { needed:need.patron.standing, current:patron.standing };
      add('patron', patron.id && patron.standing >= need.patron.standing, {
        lord:FB.T('{needed} Standing with your lord (now {current})', params),
        priest:FB.T('{needed} Standing with your local cleric (now {current})', params),
        steward:FB.T('{needed} Standing with your lord’s steward (now {current})', params)
      }[need.patron.role]);
    }
    pathRows(need).forEach(function (item) { add(Object.keys(item.term)[0], meets(f, item.term), item.text); });
    return checks;
  }
  function routeRow(f, row, checks, cost) {
    var missing = checks.filter(function (check) { return !check.met; })[0];
    return { id:row.id, kind:row.kind, open:row.open, cost:cost, checks:checks,
      missing:missing ? missing.text : '', paid:!cost || f.gold >= cost.gold && f.prestige >= cost.prestige &&
        f.piety >= cost.piety };
  }
  /* The routes of a path step, or of a ladder with recognition routes, with
     each condition checked. The climb view lists them (js/rise_paths.js). */
  FB.riseRouteRows = function (s, rows) {
    var c = s.chars[s.player.charId], f = facts(s, c), r = riseFacts(s, c);
    return rows.map(function (row) { return routeRow(f, row, riseChecks(s, c, f, r, row), row.def.cost || null); });
  };
  FB.ladderRouteRows = function (s, rule) {
    var f = facts(s, s.chars[s.player.charId]);
    return rule.paths.map(function (path, i) {
      return routeRow(f, { id:'ladder_' + (i + 1), kind:'standing', open:true }, pathRows(path).map(function (item) {
        return { id:Object.keys(item.term)[0], met:!!meets(f, item.term), text:item.text };
      }), rule.cost);
    });
  };
  /* The recognition quote of a household on a rise path. Each route has its
     own requirements and cost. The asked route is quoted, else the first one
     ready, else the first qualified, else the first open. */
  function riseStatus(s, c, rule, prospectiveOffice, routeId) {
    var f = facts(s, c), r = riseFacts(s, c), home = s.player.provinceId, site = null, grant = null;
    if (prospectiveOffice) f.offices.push('prospective');
    if (rule.reward === 'settlement') {
      site = FB.baronyPetitionSite(s);
      grant = site && FB.settlementGrantQuote(s, home, site.settlement, c.id, FB.settlementCountyHolder(s, home));
    }
    var routes = rule.routes.map(function (row) {
      return routeRow(f, row, riseChecks(s, c, f, r, row), row.def.cost || null);
    });
    var open = routes.filter(function (row) { return row.open && row.kind === 'standing'; });
    var qualified = open.filter(function (row) { return !row.missing; });
    var chosen = open.filter(function (row) { return row.id === routeId; })[0] ||
      qualified.filter(function (row) { return row.paid; })[0] || qualified[0] || open[0];
    var reason = f.dead ? FB.T('A living candidate is required.') :
      f.age < 16 ? FB.T('Come of age before seeking recognition.') :
      f.travel ? FB.T('Return home before seeking recognition at a new rank.') :
      chosen.missing ? FB.T('Still needed: {requirement}', { requirement:chosen.missing }) :
      rule.reward === 'settlement' && !grant ?
        FB.T('Your count has no eligible settlement to grant. The county seat is protected.') : '';
    var eligible = !reason;
    if (!reason && !chosen.paid) reason = FB.T('You cannot yet pay the displayed recognition cost.');
    return { visible:true, eligible:eligible, ready:eligible && !reason, reason:reason,
      route:'standing', riseRoute:chosen.id, pathId:rule.pathId, reward:rule.reward, routes:routes,
      fromTier:f.tier, targetTier:rule.next, region:null, formId:f.context.formId,
      titleData:FB.rankTitleSnapshot(s, rule.next, grant ? FB.world.byId[home].name : null), cost:chosen.cost,
      site:grant ? { provinceId:home, settlement:site.settlement } : null, settlementGrant:grant,
      grantorId:null, liegeId:s.player.liege || null,
      requirements:open.map(function (row) { return textOf(row.checks); }),
      stamp:JSON.stringify({ candidate:f, rise:r, rule:rule, chosen:chosen.id, grant:grant }) };
  }
  /* A rule with officeHolder is open only to a person with a Roman office: an
     appointment they hold or still claim, or the rule of a court whose
     throne is itself an office. */
  function lacksRomanOffice(s, c, rule) {
    if (!rule || !rule.officeHolder) return false;
    var form = FBDATA.governmentForms[FB.station.context(FB.station.subject(c, s), s).formId];
    return !(form && form.succession === 'office') &&
      !FB.political.offices(s, { kind:'character', id:c.id }).some(function (o) {
        return o.ref.source === 'authority.appointments' && !(o.terms && o.terms.publicTerms) &&
          (o.status === 'active' || o.status === 'contested');
      });
  }
  /* Why recognition can never raise this household as things stand, or ''. */
  FB.standingElevationBar = function (s) {
    var c = s.chars[s.player.charId];
    return c && lacksRomanOffice(s, c, ruleFor(s, c))
      ? FB.T('No rank above king is open to you by recognition.') : '';
  };
  FB.standingElevationStatus = function (s, c, countyId, prospectiveOffice, routeId) {
    c = c || s.chars[s.player.charId];
    var rule = c && ruleFor(s, c);
    if (!rule || rule.route !== 'standing') return null;
    if (rule.routes) return riseStatus(s, c, rule, prospectiveOffice, routeId);
    var f = facts(s, c);
    /* An appointment review can preview its promised office without creating
       it. This stamp cannot confirm until a fresh real-office quote exists. */
    if (prospectiveOffice) f.offices.push('prospective');
    var isPlayer = c.id === s.player.charId, candidates = rule.countyGrant && isPlayer ? FB.countyGrantCandidates(s) : [];
    var site = candidates.filter(function (q) {
      return (!countyId || q.provinceId === countyId) && !!FB.political.actor(s, { kind:'realm', id:q.grantorId });
    })[0] || null;
    var qualified = rule.paths.some(function (path) { return meets(f, path); });
    var reason = f.dead ? FB.T('A living candidate is required.') :
      f.age < 16 ? FB.T('Come of age before seeking recognition.') :
      f.travel ? FB.T('Return home before seeking recognition at a new rank.') :
      lacksRomanOffice(s, c, rule) ? FB.T('No rank above king is open to you by recognition.') :
      !qualified ? FB.T('Meet every requirement in at least one recognition route.') :
      rule.countyGrant && !site ? FB.T('A living ruler must have an eligible county to invest. Their seat and last county remain protected.') : '';
    var cost = rule.cost, eligible = !reason;
    if (!reason && (f.gold < cost.gold || f.prestige < cost.prestige || f.piety < cost.piety))
      reason = FB.T('You cannot yet pay the displayed recognition cost.');
    var title = FB.rankTitleSnapshot(s, rule.next, site && FB.world.byId[site.provinceId].name || null);
    var quoteFacts = { candidate:f, rule:rule, site:site,
      siteHolder:site && FB.settlementCountyHolder(s, site.provinceId),
      grantorGeneration:site && FB.realmRulerGeneration(s, site.grantorId) };
    return { visible:true, eligible:eligible, ready:eligible && !reason, reason:reason,
      route:'standing', fromTier:f.tier, targetTier:rule.next, region:null,
      formId:f.context.formId,
      titleData:title, cost:cost,
      site:site && { provinceId:site.provinceId, settlement:0 },
      grantorId:site && site.grantorId || null, liegeId:isPlayer ? s.player.liege || null : f.patron,
      requirements:rule.paths.map(pathText), stamp:JSON.stringify(quoteFacts) };
  };
  /* Non-player candidates use the identical rules and personal resources.
     Territorial acquisition remains with ordinary grants, war and succession. */
  FB.advanceNPCStanding = function (s, c) {
    if (!c || c.id === s.player.charId) return false;
    var q = FB.standingElevationStatus(s, c);
    if (!q || !q.ready || ruleFor(s, c).countyGrant || FB.realmIdForRulerCharacter(s, c.id)) return false;
    c.gold = (Number(c.gold) || 0) - q.cost.gold;
    c.prestige = (Number(c.prestige) || 0) - q.cost.prestige;
    c.piety = (Number(c.piety) || 0) - q.cost.piety;
    c.station = FB.station.socialClass({ tier:q.targetTier, formId:FB.station.context(c, s).formId }, s);
    return true;
  };
  /* AI rulers earn the same rank prestige as the household and spend their
     own treasury. One bounded yearly pass, never an automatic de jure award. */
  FB.realmStandingYearly = function (s) {
    Object.keys(s.realms).sort().forEach(function (rid) {
      var r = s.realms[rid];
      if (rid === 'player' || !r.alive || r.stationStandingYear === s.date.year) return;
      var subject = { tier:FB.realmRank.tier(r, s), formId:FB.station.context(r, s).formId };
      if (!FB.station.usesStanding(subject, s)) return;
      r.stationStandingYear = s.date.year;
      r.stationPrestige = Math.max(0, Number(r.stationPrestige) || 0) +
        (Number(FBDATA.rankPrestigeYearly.ruling[subject.tier]) || 0);
      var c = FB.realmRulerCharacterSnapshot(s, rid);
      if (!c) return;
      var q = FB.standingElevationStatus(s, c);
      if (!q || !q.ready || ruleFor(s, c).countyGrant || !FB.treasurySpend(s, rid, q.cost.gold)) return;
      r.stationPrestige -= q.cost.prestige;
      if (q.cost.piety) c.piety -= q.cost.piety;
      r.rank = FB.station.realmRank({ tier:q.targetTier, formId:subject.formId }, s);
      /* A newly recognized period office has no invented de jure title. */
      delete r.titleKind;
      delete r.titleId;
      if (FB.noteLifeAccession) FB.noteLifeAccession(s, c, FB.realmRulerTitleSnapshot(s, r, c));
      FB.invalidateRealmCache();
      FB.news(s, FB.msg('news.realm.station_recognized',
        '🏛 {ruler} receives recognition at a higher station in {realm}.',
        { ruler:c.name, realm:FB.realmNameParam(s, r) }));
    });
  };
})();
