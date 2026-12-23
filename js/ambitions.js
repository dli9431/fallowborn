/* Historical ambitions: pure previews, once-only transactions, seasonal AI. */
window.FB = window.FB || {};
(function () {
  'use strict';
  FB.registerAmbitionMessages = function () {
    definitions().forEach(function (d) { FB.registerMessage('news.ambition.' + d.id, { text:d.news }); });
  };
  FB.validateHistoricalAmbitions = function (rows) {
    const errors = [], seen = {}, titles = { duchies:{}, kingdoms:{}, empires:{} }, provinces = {};
    if (!Array.isArray(rows) || rows.length > 128) return ['historicalAmbitions must contain at most 128 records.'];
    Object.keys(FBDATA.bookmarks || {}).forEach(function (id) {
      FB.bookmarkRevisions(id).forEach(function (bm) {
        Object.assign(titles.duchies, bm.duchies); Object.assign(titles.kingdoms, bm.kingdoms);
        Object.assign(titles.empires, bm.empires);
        Object.keys(bm.provinces || {}).forEach(function (key) { const row = bm.provinces[key]; provinces[row.id || key] = true; });
      });
    });
    Object.assign(titles.duchies, FBDATA.duchies); Object.assign(titles.kingdoms, FBDATA.kingdoms);
    Object.assign(titles.empires, FBDATA.empires);
    (FBDATA.provinces || []).forEach(function (p) { provinces[p.id] = true; });
    /* Each tier names its region in its own catalogue: a county id, or a
       duchy, kingdom or empire title id. */
    const regions = { 4:provinces, 5:titles['duchies'], 6:titles['kingdoms'], 7:titles.empires };
    rows.forEach(function (d) {
      if (!d || typeof d !== 'object' || Array.isArray(d)) { errors.push('historicalAmbitions requires records.'); return; }
      const path = 'historicalAmbitions.' + d.id;
      if (typeof d.id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(d.id) || seen[d.id] || RESERVED_IDS.indexOf(d.id) >= 0) errors.push(path + ' needs a unique stable id.');
      seen[d.id] = true;
      Object.keys(d).forEach(function (key) {
        if (['id','name','desc','news','region','tier','culture','capital','share','prestige','bonus','amount','days','foundedYear','established','island','mainland','requirements','rewards','ai'].indexOf(key) < 0) errors.push(path + '.' + key + ' is unsupported.');
      });
      ['name','desc','news'].forEach(function (key) { if (typeof d[key] !== 'string' || !d[key] || d[key].length > 2000) errors.push(path + '.' + key + ' needs bounded text.'); });
      if (!Number.isInteger(d.tier) || !Object.prototype.hasOwnProperty.call(regions, d.tier) ||
          !Object.prototype.hasOwnProperty.call(regions[d.tier], d.region)) errors.push(path + '.region needs a title of the declared tier.');
      if (d.culture !== undefined && !FBDATA.cultures[d.culture]) errors.push(path + '.culture is unknown.');
      if (d.capital !== undefined && !provinces[d.capital]) errors.push(path + '.capital is unknown.');
      if (typeof d.share !== 'number' || !isFinite(d.share) || d.share <= 0 || d.share > 1) errors.push(path + '.share must be in (0,1].');
      if (!Number.isInteger(d.prestige) || d.prestige < 0 || d.prestige > 10000 || ['tax','levy'].indexOf(d.bonus) < 0 || typeof d.amount !== 'number' || !isFinite(d.amount) || d.amount < 0 || d.amount > 1 || !Number.isInteger(d.days) || d.days < 1 || d.days > 36000) errors.push(path + ' has invalid reward terms.');
      if (d.foundedYear !== undefined && (!Number.isInteger(d.foundedYear) || d.foundedYear < 1 || d.foundedYear > 10000)) errors.push(path + '.foundedYear is out of bounds.');
      if (d.established !== undefined && (!Array.isArray(d.established) || d.established.length > 128 || d.established.some(function (id, i) { return !FBDATA.bookmarks[id] || d.established.indexOf(id) !== i; }))) errors.push(path + '.established needs unique bookmark ids.');
      if (d.island !== undefined || d.mainland !== undefined) {
        if (!titles.duchies[d.island] || !Array.isArray(d.mainland) || !d.mainland.length || d.mainland.length > 32 || d.mainland.some(function (id, i) { return !titles.duchies[id] || d.mainland.indexOf(id) !== i; })) errors.push(path + ' needs an island duchy and unique mainland duchies.');
      }
      errors.push.apply(errors, FB.historicalAmbitionContractFaults(d, path));
    });
    return errors;
  };
  const rewardMessages = {
    tax:FB.msg('news.ambition.tax_reward',
      'The foundation grants {prestige} prestige and +{percent}% county tax income in controlled {region} counties for {days} days. Recognition costs {money:gold}, {paidPrestige} prestige, and {piety} piety.'),
    levy:FB.msg('news.ambition.levy_reward',
      'The foundation grants {prestige} prestige and +{percent}% county levy capacity in controlled {region} counties for {days} days. Recognition costs {money:gold}, {paidPrestige} prestige, and {piety} piety.')
  };
  /* A row whose amount is zero grants no timed county bonus. */
  const prestigeMessage = FB.msg('news.ambition.prestige_reward',
    'The foundation grants {prestige} prestige. Recognition costs {money:gold}, {paidPrestige} prestige, and {piety} piety.');
  /* Row ids share the news.ambition namespace with the reward messages. */
  const RESERVED_IDS = ['tax_reward','levy_reward','prestige_reward','modifier_reward',
    'legitimacy_reward','technology_reward','tradition_reward'];
  function definitions() { return FBDATA.historicalAmbitions || []; }
  function definition(id) {
    const list = definitions();
    for (let i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
  }
  function regionCounties(d) {
    if (FB.station.isCount(d)) {
      const county = FB.world.byId[d.region];
      return county && !county.wasteland ? [d.region] : [];
    }
    if (FB.station.isDuke(d)) return FB.duchyCounties(d.region);
    if (FB.station.isKing(d)) return FB.kingdomCounties(d.region);
    return FB.empireKingdoms(d.region).reduce(function (all, kid) {
      return all.concat(FB.kingdomCounties(kid));
    }, []);
  }
  function inRegion(state, d, pid) {
    if (FB.station.isCount(d, state)) return pid === d.region;
    const jure = FB.dejureOf(pid);
    return (FB.station.isDuke(d, state) ? jure.duchy :
      FB.station.isKing(d, state) ? jure.kingdom : jure.empire) === d.region;
  }
  function regionName(state, d) {
    if (FB.station.isCount(d, state)) return countyName(d.region);
    const table = FB.station.isDuke(d, state) ? FBDATA.duchies :
      FB.station.isKing(d, state) ? FBDATA.kingdoms : FBDATA.empires;
    return table[d.region].name;
  }
  function countyName(pid) {
    return FB.world.byId[pid] && FB.world.byId[pid].name || pid;
  }
  function holds(state, rid, pid) {
    let holder = state.holder && state.holder[pid] || state.owner[pid];
    const seen = {};
    while (holder && !seen[holder]) {
      if (holder === rid) return true;
      seen[holder] = true;
      holder = holder === 'player' ? state.player.liege :
        state.realms[holder] && state.realms[holder].liege;
    }
    return false;
  }
  function record(state, d) {
    const saved = state.historicalAmbitions && state.historicalAmbitions[d.id];
    if (saved) return saved;
    const start = state.start || { id:'867', year:867 };
    /* An explicitly authored legacy list overrides the date, even when empty. */
    const bookmark = start.year === undefined && FB.bookmark(start.id);
    const startYear = start.year === undefined ? bookmark && bookmark.date.year : start.year;
    const established = Array.isArray(d.established)
      ? d.established.indexOf(String(start.id)) >= 0
      : d.foundedYear !== undefined && startYear >= d.foundedYear;
    return established ? { established:true } : null;
  }
  FB.ensureHistoricalAmbitions = function (state) {
    if (!state.historicalAmbitions || typeof state.historicalAmbitions !== 'object' ||
        Array.isArray(state.historicalAmbitions)) state.historicalAmbitions = {};
    definitions().forEach(function (d) {
      const existing = record(state, d);
      if (existing && !state.historicalAmbitions[d.id]) state.historicalAmbitions[d.id] = existing;
    });
  };
  function culture(state, rid) {
    if (rid === 'player') {
      const c = state.chars[state.player.charId];
      return c && c.culture;
    }
    const r = state.realms[rid];
    return r && r.ruler && r.ruler.culture || r && r.culture;
  }
  function faith(state, rid) {
    if (rid === 'player') {
      const c = state.chars[state.player.charId];
      return c && c.religion;
    }
    const r = state.realms[rid];
    return r && r.ruler && r.ruler.religion || r && r.religion;
  }
  function atWar(state, rid) {
    return FB.isRealmAtWar(state, rid) || FB.isRealmAtWar(state, FB.topRealm(state, rid));
  }
  function descends(line, wanted) {
    return wanted.some(function (id) { return line.indexOf(id) >= 0; });
  }
  function cultureFits(state, req, rid) {
    return !req.cultures || descends(FB.cultureLineage(culture(state, rid), state), req.cultures);
  }
  function faithFits(state, req, rid) {
    return !req.faiths || descends(FB.faithLineage(faith(state, rid), state), req.faiths);
  }
  function eraFits(state, req) {
    return !req.eras || req.eras.indexOf(FB.campaignEra(state)) >= 0;
  }
  /* The player owns a role in the demesne; an AI realm through a standing
     building in a county it holds itself. */
  function ownsRole(state, rid, role) {
    if (rid === 'player') return FB.hasBuildingRole(state, role);
    const ids = Object.keys(FBDATA.buildings).filter(function (id) { return FB.buildingRole(id) === role; });
    return FB.realmHeldCounties(state, rid).some(function (pid) {
      return ids.some(function (id) { return FB.buildingCountIn(state, pid, id) > 0; });
    });
  }
  function holySite(id) {
    return (FBDATA.travelSites || []).filter(function (site) { return site.id === id; })[0] || null;
  }
  function roleName(role) {
    const names = {
      fortification:FB.T('a fortification'), milling:FB.T('a mill'),
      food_store:FB.T('a food store'), crossing:FB.T('a river crossing'),
      marketplace:FB.T('a market place'), worship:FB.T('a house of prayer'),
      port:FB.T('a harbor'), shipyard:FB.T('a shipbuilding yard'),
      scholarship:FB.T('a place of learning'), stronghold:FB.T('a fortified seat'),
      garrison:FB.T('a garrison quarter'), training:FB.T('a drill ground'),
      civic:FB.T('a public work'), industry:FB.T('a productive work'),
      care:FB.T('a house of healing'), banking:FB.T('a banking house')
    };
    return names[role] || role;
  }
  /* The translated names of data ids, for one requirement or reward line. */
  function dataNames(state, kind, table, ids) {
    return ids.map(function (id) {
      const def = table[id];
      return def ? FB.dataText(state, null, kind, id, def, 'name', {}) : id;
    }).join(', ');
  }
  function cultureNames(state, ids) {
    return dataNames(state, 'culture', FBDATA.cultures, ids);
  }
  function faithNames(state, ids) {
    return ids.map(function (id) {
      const def = FB.religionOf(id, state);
      return def ? FB.dataText(state, null, 'religion', id, def, 'name', {}) : id;
    }).join(', ');
  }
  /* The declared requirements beyond today's checks, in a fixed order. */
  function requirementChecks(state, d, rid, check) {
    const req = d.requirements;
    if (!req) return;
    if (req.cultures) check(FB.T('Ruler of culture: {cultures}',
      { cultures:cultureNames(state, req.cultures) }), cultureFits(state, req, rid));
    if (req.faiths) check(FB.T('Ruler of faith: {faiths}',
      { faiths:faithNames(state, req.faiths) }), faithFits(state, req, rid));
    if (req.eras) check(FB.T('Historical era: {eras}', { eras:req.eras.map(function (id) {
      return FB.T('{from} to {to}', { from:FBDATA.eras[id].from, to:FBDATA.eras[id].to });
    }).join(', ') }), eraFits(state, req));
    if (req.yearMin !== undefined) check(FB.T('The year {year} or later', { year:req.yearMin }),
      state.date.year >= req.yearMin);
    if (req.yearMax !== undefined) check(FB.T('The year {year} or earlier', { year:req.yearMax }),
      state.date.year <= req.yearMax);
    if (req.governmentForms) {
      const form = FB.governments.forRealm(state, rid);
      check(FB.dataText(state, null, 'ambition', d.id, d, 'requirements.governmentLabel', {}),
        !!form && req.governmentForms.indexOf(form.id) >= 0);
    }
    if (req.holySite) {
      const site = holySite(req.holySite), pid = site && site.provinceId;
      check(FB.T('Control the holy site in {county}', { county:countyName(pid) }),
        !!FB.world.byId[pid] && holds(state, rid, pid));
    }
    if (req.landmark) {
      const def = FBDATA.buildings[req.landmark], pid = def && def.landmark && def.landmark.county;
      check(FB.T('Hold the completed {building} in {county}', {
        building:dataNames(state, 'building', FBDATA.buildings, [req.landmark]), county:countyName(pid)
      }), !!FB.world.byId[pid] && holds(state, rid, pid) &&
        FB.buildingCountIn(state, pid, req.landmark) > 0);
    }
    if (req.buildingRole) check(FB.T('Own a building that serves as {role}',
      { role:roleName(req.buildingRole) }), ownsRole(state, rid, req.buildingRole));
    if (req.vassals !== undefined) {
      const have = FB.realmDirectVassals(state, rid).filter(function (id) {
        return state.realms[id] && state.realms[id].alive;
      }).length;
      check(FB.T('Direct {term:vassal.other}: {have}/{need}', { have:have, need:req.vassals }),
        have >= req.vassals, true);
    }
    if (req.treasury !== undefined) check(FB.T('Treasury of at least {money:gold}', { gold:req.treasury }),
      FB.treasuryAvailable(state, rid) >= req.treasury);
  }
  /* The county of a capital reward: the declared capital, else the founder's
     seat, else the first county of the region the founder holds. */
  function rewardCounty(state, d, rid) {
    const seat = rid === 'player' ? state.player.provinceId :
      state.realms[rid] && state.realms[rid].capital;
    return [d.capital, seat].concat(regionCounties(d)).filter(function (pid) {
      return !!FB.world.byId[pid] && holds(state, rid, pid);
    })[0] || null;
  }
  /* Player-facing lines for the rewards beyond prestige and the bonus. */
  function rewardLines(state, d, rid) {
    const rewards = d.rewards || {}, lines = [];
    (rewards.modifiers || []).forEach(function (row) {
      const name = dataNames(state, 'modifier', FBDATA.modifiers, [row.id]);
      if (row.on === 'capital') lines.push(FB.T('{modifier} in {county}',
        { modifier:name, county:countyName(rewardCounty(state, d, rid) || d.capital || d.region) }));
      else if (row.on === 'region') lines.push(FB.T('{modifier} in each county you hold in {region}',
        { modifier:name, region:regionName(state, d) }));
      else lines.push(FB.T('{modifier} in every county of your realm', { modifier:name }));
    });
    if (rewards.legitimacy) lines.push(FB.T('Recognition as {source}',
      { source:FB.legitimacySourceName(state, rewards.legitimacy) }));
    if (rewards.technology) lines.push(FB.T('Knowledge of {technology}',
      { technology:dataNames(state, 'tech', FBDATA.tech, [rewards.technology]) }));
    if (rewards.tradition) lines.push(FB.T('The {tradition} learning tradition',
      { tradition:dataNames(state, 'techTradition', FBDATA.techTraditions, [rewards.tradition]) }));
    return lines;
  }
  /* Recognition, knowledge and county modifiers go through their ordinary
     owners, so saves, expiry and readers need no ambition records of their own. */
  function grantRewards(state, d, rid) {
    const rewards = d.rewards, player = rid === 'player';
    if (!rewards) return;
    if (rewards.legitimacy) {
      const source = FBDATA.legitimacySources[rewards.legitimacy];
      const county = rewardCounty(state, d, rid);
      const liege = player ? state.player.liege : state.realms[rid].liege;
      const issuer = county && source.issuerKinds.indexOf('county') >= 0 ? { kind:'county', id:county } :
        FB.political.realmReference(liege && state.realms[liege] && state.realms[liege].alive ? liege : rid);
      if (FB.authorityRecognize(state, { source:rewards.legitimacy, issuer:issuer,
        subject:FB.political.realmReference(rid) }) && player) {
        FB.news(state, FB.msg('news.ambition.legitimacy_reward',
          'The foundation wins formal recognition for your realm.'));
      }
    }
    if (rewards.technology) {
      const record = FB.realmTechRecord(state, rid), id = rewards.technology;
      if (record.completed.indexOf(id) < 0) {
        record.completed.push(id);
        if (record.exposed.indexOf(id) < 0) record.exposed.push(id);
        const active = record.active.indexOf(id);
        if (active >= 0) record.active.splice(active, 1);
        delete record.progress[id];
        delete record.priorities[id];
        FB.invalidateTechBonuses();
        if (player) FB.news(state, FB.msg('news.ambition.technology_reward',
          'The foundation brings knowledge of {technology}.', { technology:FB.dataParam('tech', id) }));
      }
    }
    if (rewards.tradition) {
      const sovereign = FB.techRealmId(state, rid), holder = state.realms[sovereign];
      const known = FB.techTraditionsForRealm(state, sovereign);
      if (holder && known.indexOf(rewards.tradition) < 0) {
        holder.techTraditions = known.concat([rewards.tradition]);
        FB.invalidateTechBonuses();
        if (player) FB.news(state, FB.msg('news.ambition.tradition_reward',
          'The foundation opens the {tradition} learning tradition.',
          { tradition:FB.dataParam('techTradition', rewards.tradition) }));
      }
    }
    (rewards.modifiers || []).forEach(function (row) {
      let counties;
      if (row.on === 'capital') {
        const seat = rewardCounty(state, d, rid);
        counties = seat ? [seat] : [];
      } else {
        counties = (row.on === 'region' ? regionCounties(d) : Object.keys(FB.world.byId))
          .filter(function (pid) { return !!FB.world.byId[pid] && holds(state, rid, pid); });
      }
      /* One county keeps the ordinary gain notice; a wider grant reports once. */
      const single = player && counties.length === 1;
      counties.forEach(function (pid) {
        FB.addModifier(state, row.id, pid, { silent:!single });
      });
      if (player && counties.length > 1) {
        FB.news(state, FB.msg('news.ambition.modifier_reward',
          '◈ {modifier} takes hold in {count} counties.',
          { modifier:FB.dataParam('modifier', row.id), count:counties.length }));
      }
    });
  }
  FB.historicalAmbitionRelevant = function (state, id, rid) {
    rid = rid || 'player';
    const d = definition(id), r = state.realms[rid];
    const tier = rid === 'player' ? state.player.tier : r && FB.realmRank.tier(r, state);
    if (!d || !FB.station.rulesRealm({ tier:tier, realmId:rid }, state) || !tier) return false;
    const done = record(state, d);
    if (done && done.realmId === rid) return true;
    if (d.culture && culture(state, rid) !== d.culture) return false;
    const req = d.requirements;
    if (req && (!cultureFits(state, req, rid) || !faithFits(state, req, rid) || !eraFits(state, req) ||
        req.yearMax !== undefined && state.date.year > req.yearMax)) return false;
    return regionCounties(d).some(function (pid) { return holds(state, rid, pid); });
  };
  FB.historicalAmbitionStatus = function (state, id, rid) {
    rid = rid || 'player';
    const d = definition(id);
    if (!d) return null;
    const player = rid === 'player', p = state.player, r = state.realms[rid];
    const tier = player ? p.tier : r && FB.realmRank.tier(r, state) || 0;
    const liegeId = player ? p.liege : r && r.liege;
    const counties = regionCounties(d);
    const have = counties.filter(function (pid) { return holds(state, rid, pid); }).length;
    const need = Math.max(FB.station.isDuke(d, state) ? 2 : 1, Math.ceil(counties.length * d.share));
    const checks = [];
    function check(label, met, progress) { checks.push({ label:label, met:!!met, progress:!!progress }); }
    check(FB.T('Count rank or higher'), FB.station.rulesRealm({ tier:tier, realmId:rid }, state));
    if (d.culture) check(FB.T('{culture} ruler', { culture:cultureNames(state, [d.culture]) }), culture(state, rid) === d.culture);
    check(FB.T('Regional counties: {have}/{need}', { have:have, need:need }),
      counties.length > 0 && have >= need, true);
    if (d.capital) check(FB.T('Control {county}', { county:countyName(d.capital) }), holds(state, rid, d.capital));
    if (d.island) {
      const island = FB.duchyCounties(d.island);
      const islandHave = island.filter(function (pid) { return holds(state, rid, pid); }).length;
      const islandNeed = Math.max(1, Math.ceil(island.length / 2));
      check(FB.T('Island counties: {have}/{need}', { have:islandHave, need:islandNeed }),
        islandHave >= islandNeed, true);
      check(FB.T('Control a county in: {regions}', { regions:d.mainland.map(function (id) { return FBDATA.duchies[id] && FBDATA.duchies[id].name || id; }).join(', ') }), d.mainland.some(function (did) {
        return FB.duchyCounties(did).some(function (pid) { return holds(state, rid, pid); });
      }));
    }
    check(FB.T('At peace'), !atWar(state, rid));
    if (FB.station.isKing(d, state) || FB.station.isEmperor(d, state)) check(FB.T('Independent ruler'), !liegeId);
    if (FB.station.isDuke(d, state)) check(FB.T('Independent or sworn to a {term:king} or {term:emperor}'),
      !liegeId || state.realms[liegeId] && state.realms[liegeId].alive && FB.realmRank.isRoyal(state.realms[liegeId], state));
    requirementChecks(state, d, rid, check);
    let elevation = null, claim = null, cost = { gold:0, prestige:0, piety:0 };
    if (player) {
      const c = state.chars[p.charId];
      check(FB.T('Adult ruler, alive and at home'), c && !c.dead && !p.dead &&
        FB.ageOf(c, state.date.year) >= 16 && !p.travel);
      check(FB.T('Free from captivity'), !(p.flags && p.flags.in_prison) && !p.captive && !(c && c.captive));
      if (FB.station.above(d, tier, state)) {
        /* An imperial crown follows the ordinary emperor recognition; lower
           titles are claimed for this region. */
        const emperor = FB.station.isEmperor(d, state), terms = { route:'higher' };
        if (!emperor) terms.region = d.region;
        claim = elevation = FB.rankElevationStatus(state, d.tier, terms);
        /* The shown title names this region's empire; the claim keeps the
           reviewed quote. */
        if (emperor && claim.titleData && restyles(d) && FB.titleLevels.has('empire', d.region)) {
          elevation = Object.assign({}, claim, {
            titleData:FB.rankTitleSnapshot(state, d.tier, regionName(state, d)) });
        }
        cost = claim.cost;
        check(claim.ready ? FB.T('Title recognition requirements met') :
          claim.reason || FB.T('Title recognition requirements unmet'), claim.ready);
      }
    } else {
      check(FB.T('Living ruler'), r && r.alive);
      const pursuit = d.ai && r && FB.agencyAmbitionTerms(state, d, rid);
      if (pursuit && pursuit.cost > 0) {
        cost = { gold:pursuit.cost, prestige:0, piety:0 };
        check(FB.T('Treasury of at least {money:gold}', { gold:pursuit.cost }),
          FB.treasuryAvailable(state, rid) >= pursuit.cost);
      }
    }
    const completed = record(state, d);
    const ready = !completed && checks.every(function (c) { return c.met; });
    const rewards = player && d.rewards ? rewardLines(state, d, rid) : [];
    /* The shared card lists these beside the prerequisites before completion. */
    rewards.forEach(function (line) { check(FB.T('Also grants {reward}', { reward:line }), true, true); });
    return { definition:d, realmId:rid, checks:checks, cost:cost, elevation:elevation, claim:claim,
      rewards:rewards, completed:completed, ready:ready, have:have, need:need };
  };
  FB.completeHistoricalAmbition = function (state, id, rid) {
    rid = rid || 'player';
    const status = FB.historicalAmbitionStatus(state, id, rid);
    if (!status || !status.ready || !rewardMessages[status.definition.bonus]) return null;
    const d = status.definition, player = rid === 'player';
    if (player && status.claim && !FB.claimRankElevation(state,
        FB.rankElevationContext(state, status.claim), { combinedResult:true })) return null;
    FB.ensureHistoricalAmbitions(state);
    if (player && (!state.realms.player || !state.realms.player.alive)) FB.foundPlayerRealm(state);
    const r = state.realms[rid];
    if (!r) return null;
    /* A declared AI cost is paid from the realm treasury before anything changes. */
    if (!player && status.cost.gold > 0 &&
        !FB.treasurySpendOptional(state, rid, status.cost.gold, 0)) return null;
    if (!player && FB.realmRank.above(FB.station.realmRank(d, state), r, state)) r.rank = FB.station.realmRank(d, state);
    if (restyles(d) && (player ? state.player.tier : FB.realmRank.tier(r, state)) === d.tier) {
      /* A county foundation takes the plain realm name style, for its county. */
      if (FB.station.isCount(d, state)) FB.setRealmTitle(state, r,
        FB.political.realmReference(rid).kind, null, countyName(d.region));
      else {
        r.ambitionTitleRegion = d.region;
        FB.setRealmTitle(state, r, FB.station.isDuke(d, state) ? 'duchy' :
          FB.station.isKing(d, state) ? 'kingdom' : 'empire', d.region);
      }
    }
    const result = { realmId:rid, turn:state.turn, endTurn:state.turn + d.days,
      cost:status.cost, prestige:player ? d.prestige : 0 };
    state.historicalAmbitions[id] = result;
    if (FB.noteLifeEvent) {
      const founderId = FB.lifeHistoryRulerId(state, rid);
      if (founderId) FB.noteLifeEvent(state, founderId, 'foundation', {
        foundation:FB.dataParam('ambition', id, 'name')
      });
    }
    if (player) state.player.prestige += d.prestige;
    FB.invalidateRealmCache();
    grantRewards(state, d, rid);
    if (player && FB.notePlayerStatus) FB.notePlayerStatus(state);
    // Keep the legacy parameter name so saved messages and catalogs remain compatible.
    // Snapshot the founder, rather than looking up a later ruler when rendering history.
    const founder = player ? FB.fullName(state.chars[state.player.charId]) : r.ruler.name;
    const params = { realm:founder };
    FB.news(state, FB.message('news.ambition.' + id, params));
    if (player) {
      const rewardParams = { prestige:d.prestige, gold:status.cost.gold,
        paidPrestige:status.cost.prestige, piety:status.cost.piety,
        percent:Math.round(d.amount * 100), days:d.days,
        region:regionName(state, d) };
      FB.news(state, FB.message((d.amount > 0 ? rewardMessages[d.bonus] : prestigeMessage).key, rewardParams));
    }
    if (FB.ui && FB.ui.mapDirty) FB.ui.mapDirty();
    if (player && FB.ui && FB.ui.refresh) FB.ui.refresh();
    return result;
  };
  /* ===== Court life as data: historical ambitions =====
     The historical ambition contract (docs/MODDING.md, Court life as data)
     is implemented above: requirement and reward vocabularies, tiers 4 to 7
     and AI pursuit terms per row or government form (js/agency.js). A row
     without them, including the four defaults, behaves as before: the first
     eligible realm in sorted order founds it free. */
  function restyles(d) {
    return !d.rewards || d.rewards.title !== false;
  }
  /* ===== end court life historical ambitions ===== */
  FB.historicalAmbitionBonus = function (state, pid, key) {
    const records = state && state.historicalAmbitions;
    if (!records) return 0;
    let sum = 0;
    for (const id in records) {
      const rec = records[id];
      if (!rec || rec.established || !(state.turn < rec.endTurn)) continue;
      const r = state.realms[rec.realmId];
      if (!r || !r.alive) continue;
      const d = definition(id);
      if (!d || d.bonus !== key || !inRegion(state, d, pid) || !holds(state, rec.realmId, pid)) continue;
      sum += d.amount;
    }
    return sum;
  };
  FB.historicalAmbitionRealmEnded = function (state, rid) {
    const records = state.historicalAmbitions || {};
    Object.keys(records).forEach(function (id) {
      if (records[id] && records[id].realmId === rid) {
        records[id].endTurn = Math.min(records[id].endTurn, state.turn);
      }
    });
  };
  FB.historicalAmbitionRealmInherited = function (state, from, to) {
    const records = state.historicalAmbitions || {};
    Object.keys(records).forEach(function (id) {
      if (records[id] && records[id].realmId === from) records[id].realmId = to;
    });
  };
  function countyHolds(countyHolders, pid, rid) {
    const list = countyHolders[pid];
    return !!list && list.indexOf(rid) >= 0;
  }
  function seasonDuchyHolds(countyHolders, did, rid) {
    const counties = FB.duchyCounties(did);
    for (let i = 0; i < counties.length; i++) {
      if (countyHolds(countyHolders, counties[i], rid)) return true;
    }
    return false;
  }
  function aiSeasonReady(state, d, rid, info, countyHolders) {
    const r = info.realm;
    if (d.culture && info.culture !== d.culture) return false;
    const req = d.requirements;
    if (req) {
      if (req.cultures) {
        if (!info.cultureLineage) info.cultureLineage = FB.cultureLineage(info.culture, state);
        if (!descends(info.cultureLineage, req.cultures)) return false;
      }
      if (req.faiths) {
        if (!info.faithLineage) info.faithLineage = FB.faithLineage(info.faith, state);
        if (!descends(info.faithLineage, req.faiths)) return false;
      }
      if (req.governmentForms) {
        if (info.form === undefined) info.form = FB.governments.forRealm(state, rid);
        if (!info.form || req.governmentForms.indexOf(info.form.id) < 0) return false;
      }
    }
    if (d.capital && !countyHolds(countyHolders, d.capital, rid)) return false;
    if (d.island) {
      const island = FB.duchyCounties(d.island);
      let islandHave = 0;
      for (let i = 0; i < island.length; i++) {
        if (countyHolds(countyHolders, island[i], rid)) islandHave++;
      }
      if (islandHave < Math.max(1, Math.ceil(island.length / 2))) return false;
      let mainlandOk = false;
      for (let i = 0; i < d.mainland.length; i++) {
        if (seasonDuchyHolds(countyHolders, d.mainland[i], rid)) { mainlandOk = true; break; }
      }
      if (!mainlandOk) return false;
    }
    const liegeId = r.liege;
    if ((FB.station.isKing(d, state) || FB.station.isEmperor(d, state)) && liegeId) return false;
    if (FB.station.isDuke(d, state) && liegeId &&
        !(state.realms[liegeId] && state.realms[liegeId].alive &&
          FB.realmRank.isRoyal(state.realms[liegeId], state))) return false;
    if (req) {
      if (req.holySite) {
        const site = holySite(req.holySite), pid = site && site.provinceId;
        if (!pid || !FB.world.byId[pid] || !countyHolds(countyHolders, pid, rid)) return false;
      }
      if (req.landmark) {
        const bdef = FBDATA.buildings[req.landmark], lpid = bdef && bdef.landmark && bdef.landmark.county;
        if (!lpid || !FB.world.byId[lpid] || !countyHolds(countyHolders, lpid, rid)) return false;
      }
      if (req.vassals !== undefined) {
        const vassals = FB.realmDirectVassals(state, rid);
        let have = 0;
        for (let i = 0; i < vassals.length; i++) {
          if (state.realms[vassals[i]] && state.realms[vassals[i]].alive) have++;
        }
        if (have < req.vassals) return false;
      }
      if (req.treasury !== undefined) {
        if (info.available === undefined) info.available = FB.treasuryAvailable(state, rid);
        if (info.available < req.treasury) return false;
      }
    }
    if (atWar(state, rid)) return false;
    if (req && req.buildingRole && !ownsRole(state, rid, req.buildingRole)) return false;
    return true;
  }
  FB.historicalAmbitionsSeason = function (state) {
    FB.ensureHistoricalAmbitions(state);
    const season = Math.floor((state.date.year * 360 + state.date.season * 90 + state.date.day - 1) / 90);
    if (state.historicalAmbitionSeason === season) return;
    state.historicalAmbitionSeason = season;
    const defs = definitions(), open = [];
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      if (record(state, d)) continue;
      const req = d.requirements;
      if (req) {
        if (!eraFits(state, req)) continue;
        if (req.yearMax !== undefined && state.date.year > req.yearMax) continue;
        if (req.yearMin !== undefined && state.date.year < req.yearMin) continue;
        if (req.holySite) {
          const site = holySite(req.holySite);
          if (!site || !FB.world.byId[site.provinceId]) continue;
        }
        if (req.landmark) {
          const bdef = FBDATA.buildings[req.landmark], lpid = bdef && bdef.landmark && bdef.landmark.county;
          if (!lpid || !FB.world.byId[lpid] || FB.buildingCountIn(state, lpid, req.landmark) <= 0) continue;
        }
      }
      if (d.capital && !FB.world.byId[d.capital]) continue;
      const counties = regionCounties(d);
      if (!counties.length) continue;
      if (d.island && !FB.duchyCounties(d.island).length) continue;
      open.push({ d:d, counties:counties });
    }
    if (!open.length) return;
    const realms = Object.keys(state.realms).sort();
    const eligible = Object.create(null);
    for (let i = 0; i < realms.length; i++) {
      const rid = realms[i], r = state.realms[rid];
      if (rid === 'player' || !r || !r.alive) continue;
      const tier = FB.realmRank.tier(r, state);
      if (!tier || !FB.station.rulesRealm({ tier:tier, realmId:rid }, state)) continue;
      eligible[rid] = { index:i, realm:r, culture:culture(state, rid), faith:faith(state, rid),
        cultureLineage:null, faithLineage:null, form:undefined, available:undefined };
    }
    const countyHolders = Object.create(null), byId = FB.world.byId;
    for (const pid in byId) {
      let holder = (state.holder && state.holder[pid]) || state.owner[pid];
      const seen = {};
      let list = null;
      while (holder && !seen[holder]) {
        seen[holder] = true;
        if (eligible[holder]) {
          if (!list) list = [];
          list.push(holder);
        }
        holder = holder === 'player' ? state.player.liege :
          state.realms[holder] && state.realms[holder].liege;
      }
      if (list) countyHolders[pid] = list;
    }
    for (let oi = 0; oi < open.length; oi++) {
      const d = open[oi].d, counties = open[oi].counties;
      const counts = Object.create(null);
      for (let ci = 0; ci < counties.length; ci++) {
        const list = countyHolders[counties[ci]];
        if (!list) continue;
        for (let li = 0; li < list.length; li++) {
          const rid = list[li];
          counts[rid] = (counts[rid] || 0) + 1;
        }
      }
      const need = Math.max(FB.station.isDuke(d, state) ? 2 : 1, Math.ceil(counties.length * d.share));
      const candidates = [];
      for (const rid in counts) {
        if (counts[rid] >= need) candidates.push(rid);
      }
      if (!candidates.length) continue;
      if (candidates.length > 1) candidates.sort(function (a, b) { return eligible[a].index - eligible[b].index; });
      for (let ci = 0; ci < candidates.length; ci++) {
        const rid = candidates[ci], info = eligible[rid];
        if (!aiSeasonReady(state, d, rid, info, countyHolders)) continue;
        /* Declared terms roll a chance for each realm that could complete it
           now; without them no chance is drawn. */
        const terms = d.ai ? FB.agencyAmbitionTerms(state, d, rid) : null;
        if (terms) {
          if (terms.cost > 0) {
            if (info.available === undefined) info.available = FB.treasuryAvailable(state, rid);
            if (info.available < terms.cost) continue;
          }
          if (!FB.agencyAmbitionPursues(terms)) continue;
        }
        if (FB.completeHistoricalAmbition(state, d.id, rid)) { info.available = undefined; break; }
      }
    }
  };
  FB.registerAmbitionMessages();
})();
