/* Scheduled games: pure quotes, reserved accounts and exact-participant mutations. */
window.FB = window.FB || {};
(function () {
  'use strict';
  var T = FB.tournaments = {}, D = FBDATA.tournaments;
  function rules() { return FBDATA.tournamentRules; }
  function trackRule(id) { return rules().tracks[id] || {}; }
  function scaleRule(id) { return rules().scales[id] || {}; }
  function programmeRule(id) { return rules().programmes[id] || {}; }
  function tacticRule(id) { return rules().tactics[id] || {}; }
  T.trackPolicy = trackRule;
  T.defaultTactic = function () { return rules().defaultTactic; };
  /* ===== Court life as data: gathering constants =====
     Numbers this file formerly fixed now come from FBDATA.tournamentRules
     (data/tournaments.js) with unchanged values. The prize accounts remain
     the four retained escrow accounts, and funding.prizeAccounts may
     declare more; eight entrants, three rounds every two days and the elite
     entry gates stay fixed because translated player text states them. */
  var PRIZE_ACCOUNTS = ['headline','archery','wrestling','perform'];
  function specShare() { return { type:'number', min:0, max:1 }; }
  function specRange(min, max) { return { type:'number', min:min, max:max }; }
  function specPositive(max) { return { type:'number', exclusiveMin:0, max:max }; }
  function specDay() { return { type:'integer', min:0, max:360 }; }
  var CONSTANT_SPEC = { type:'object', additional:true, fields:{
    aiHosting:{ type:'object', fields:{ chance:specShare(), reserveMinimum:specRange(0, 1000000),
      reserveIncome:specRange(0, 100), reserveMargin:specRange(0, 1000000) } },
    funding:{ type:'object', fields:{ prizeShare:specShare(), servicesShare:specShare(),
      prizeAccounts:{ type:'object', values:specShare(), test:function (v) {
        var keys = Object.keys(v);
        return keys.length <= 8 && PRIZE_ACCOUNTS.every(function (id) { return own(v, id); }) &&
          keys.every(function (id) { return /^[a-z][a-z0-9_]*$/.test(id); }) &&
          keys.reduce(function (sum, id) { return sum + v[id]; }, 0) <= 1;
      } } }, test:function (v) { return v.prizeShare + v.servicesShare <= 1; } },
    staff:{ type:'object', fields:{ wageUnit:specPositive(1000), dailyShare:specShare(), days:specPositive(360) } },
    power:{ type:'object', fields:{ healthPivot:specRange(0, 10), entrantHealth:specRange(-10, 10),
      characterHealth:specRange(-10, 10), fatigue:specRange(0, 10), gearMax:specRange(0, 20),
      gearBattle:specRange(0, 1000), gearSponsored:specRange(0, 20) } },
    odds:{ type:'object', fields:{ base:specShare(), spread:specPositive(1000), min:specShare(), max:specShare(),
      injuryMax:specShare(), injuryFatigue:specPositive(1000) }, test:function (v) { return v.min <= v.max; } },
    fees:{ type:'object', fields:{ min:{ type:'integer', min:0, max:100000 }, max:{ type:'integer', min:0, max:100000 },
      fundingDivisor:specPositive(1000000) }, test:function (v) { return v.min <= v.max; } },
    incidentDays:{ type:'object', fields:{ field:specDay(), security:specDay(),
      preparation:specDay(), result:specDay(), offer:specDay(), celebration:specDay() } }
  } };
  /* The constant groups of tournamentRules; a runtime mod merges each field by field. */
  T.constantGroups = function () { return Object.keys(CONSTANT_SPEC.fields); };
  function pairChance(a, b) {
    var o = rules().odds;
    return FB.clamp(o.base + (a - b) / o.spread, o.min, o.max);
  }
  function injuryRisk(track, tactic, fatigue) {
    var o = rules().odds;
    return Math.min(o.injuryMax, track.injury * tactic.risk * (1 + fatigue / o.injuryFatigue));
  }
  /* ===== end court life gathering constants ===== */
  /* ===== Court life as data: gatherings =====
     The gathering contract (docs/MODDING.md, Court life as data:
     gatherings). A contest track resolves by duel, team or score as before,
     or by ranking (the purse split among the top places) or wager (the purse
     is a bank for entrants' stakes). A programme with no contests declares
     resolution none and offers only jobs, trading and spectating. Prize
     accounts are the keys of funding.prizeAccounts. Programme rules may
     declare closing outcomes, an incident schedule and real AI competitors;
     tournamentRules.hostingProfiles sets AI hosting terms by government
     form or culture (js/agency.js, AI gatherings). A programme without these
     fields behaves exactly as before, with the same seeded draws. */
  var CONTEST_RESOLUTIONS = ['duel','team','score','ranking','wager'];
  function resolutionOf(track) { return trackRule(track).resolution; }
  function scoredResolution(kind) { return kind === 'score' || kind === 'ranking' || kind === 'wager'; }
  T.resolutions = function () { return CONTEST_RESOLUTIONS.concat(['none']); };
  /* False for a programme of jobs and spectating only. */
  T.competitive = function (programme) { return programmeRule(programme).resolution !== 'none'; };
  function prizeAccountIds(policies) {
    var accounts = policies && policies.funding && policies.funding.prizeAccounts;
    return accounts && typeof accounts === 'object' ? Object.keys(accounts) : PRIZE_ACCOUNTS;
  }
  /* The day and event id of one incident kind (a key of incidentDays) in a
     programme's schedule; null when the programme skips that incident. A
     null event means the default event of the kind. */
  function incidentAt(programme, kind) {
    var plan = programmeRule(programme).incidents, row = plan && own(plan, kind) ? plan[kind] : undefined;
    if (row === null) return null;
    return { day:row && row.day !== undefined ? row.day : rules().incidentDays[kind], event:row && row.event || null };
  }
  T.incidentSchedule = function (programme) {
    var out = {};
    Object.keys(rules().incidentDays).forEach(function (kind) { out[kind] = incidentAt(programme, kind); });
    return out;
  };
  /* A programme's closing outcomes with every field present, for engine and review. */
  T.outcomes = function (programme) {
    var out = programmeRule(programme).outcomes || {}, opinion = out.opinion || {};
    return { opinion:{ host:num(opinion.host), guests:num(opinion.guests) },
      countyModifiers:(out.countyModifiers || []).slice(),
      factions:Object.keys(out.factions || {}).sort().map(function (id) { return { id:id, change:out.factions[id] }; }),
      tradeGood:out.tradeGood || null };
  };
  /* The player household's standing with a gathering faction, or null for an unknown faction. */
  T.factionStanding = function (s, id) {
    var faction = FBDATA.gatheringFactions && FBDATA.gatheringFactions[id];
    if (!faction) return null;
    var saved = s.tournaments && s.tournaments.factions;
    return saved && own(saved, id) ? num(saved[id]) : faction.standing.start;
  };
  /* Factions whose standing the household has changed, in id order. */
  T.factionStandings = function (s) {
    var saved = s.tournaments && s.tournaments.factions || {};
    return Object.keys(saved).sort().filter(function (id) {
      return FBDATA.gatheringFactions && own(FBDATA.gatheringFactions, id);
    }).map(function (id) { return { id:id, standing:T.factionStanding(s, id) }; });
  };
  function adjustFaction(s, id, change) {
    var faction = FBDATA.gatheringFactions && FBDATA.gatheringFactions[id];
    if (!faction) return;
    var r = T.ensure(s);
    if (!r.factions) r.factions = {};
    r.factions[id] = FB.clamp(T.factionStanding(s, id) + change, faction.standing.min, faction.standing.max);
  }
  /* Completed editions apply their programme's outcomes once: the venue
     county takes its modifiers, and a player host or a player who attended
     (present on at least one festival day) gains the declared Standing and
     faction standing. */
  function applyOutcomes(s, e, attended) {
    if (!programmeRule(e.programme).outcomes) return;
    var out = T.outcomes(e.programme), hosted = player(s, e.hostId);
    out.countyModifiers.forEach(function (id) { FB.addModifier(s, id, e.provinceId); });
    if (!hosted && !attended) return;
    if (attended && !hosted && out.opinion.host) FB.adjustStanding(s, { kind:'character', id:e.hostId }, out.opinion.host);
    if (hosted && out.opinion.guests) (e.guests || []).forEach(function (id) {
      if (T.eligibility(s, id, e).ok) FB.adjustStanding(s, { kind:'character', id:id }, out.opinion.guests);
    });
    out.factions.forEach(function (row) { adjustFaction(s, row.id, row.change); });
  }
  /* The first presentation variant naming this edition, or -1. */
  T.programmeVariant = function (s, programme, hostId) {
    var list = D.programmes[programme] && D.programmes[programme].variants || [];
    var host = character(s, hostId), religion = host && FB.religionOf(host.religion, s), culture = host && FBDATA.cultures[host.culture];
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (v.faithTraditions && !(religion && v.faithTraditions.indexOf(religion.tournamentTradition) >= 0)) continue;
      if (v.cultureTraditions && !(culture && v.cultureTraditions.indexOf(culture.tradition) >= 0)) continue;
      if (v.whileUnavailable && FB.contentPeriodEnabled(s, D.programmes[v.whileUnavailable])) continue;
      return i;
    }
    return -1;
  };
  /* A venue can hold a programme now: its period, the venue sovereign's
     technology and the venue's kind and culture. */
  T.programmeOpen = function (s, programme, venue) {
    return !!D.programmes[programme] && FB.contentPeriodEnabled(s, D.programmes[programme]) &&
      tech(s, venue, programmeRule(programme).capability) && T.venueSupports(s, programme, venue);
  };
  /* A real AI character may take a place in a contest: a living adult of
     the track's sex and health, of rank and Martial for an elite contest,
     outside the player's household and able to attend this edition. */
  T.competitorReady = function (s, e, track, id) {
    var c = character(s, id), d = D.tracks[track];
    if (!c || c.dead || player(s, id) || !d || !d.contest) return false;
    if (FB.isHouseholdCharacter && FB.isHouseholdCharacter(s, id)) return false;
    if (d.male && c.sex !== 'm') return false;
    if (c.health < (d.elite ? 5 : 3)) return false;
    if (d.elite && (tier(s, id) < 2 || FB.skillSnapshot(s, c, 'mar') < 5)) return false;
    return T.eligibility(s, id, e).ok;
  };
  function competing(s, c) {
    return !!c && !c.dead && c.health > 0 && !(FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(s, c.id)) &&
      !(FB.justiceCustodyOf && FB.justiceCustodyOf(s, c.id));
  }
  function competitorRow(e, track, id) {
    var f = e.contests[track], row = f && f.entrants.filter(function (r) { return r.id === id; })[0];
    return row && row.competitor ? row : null;
  }
  /* ===== end court life gatherings ===== */
  T.validateData = function (data, policies) {
    var errors = [], groups = ['scales','programmes','tracks','tactics'];
    function object(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
    function fields(value, allowed, path) {
      if (!object(value)) { errors.push(path + ' must be an object.'); return false; }
      Object.keys(value).forEach(function (key) { if (allowed.indexOf(key) < 0) errors.push(path + '.' + key + ' is unsupported.'); });
      return true;
    }
    function number(value, min, max, path) {
      if (typeof value !== 'number' || !isFinite(value) || value < min || value > max) errors.push(path + ' is outside its numeric bounds.');
    }
    function ids(value, known, max, path, empty) {
      if (!Array.isArray(value) || !empty && !value.length || value.length > max || value.some(function (id, i) {
        return typeof id !== 'string' || value.indexOf(id) !== i || known && !own(known, id);
      })) { errors.push(path + ' contains invalid or repeated references.'); return false; }
      return true;
    }
    function integer(value, min, max, path) {
      if (!Number.isInteger(value) || value < min || value > max) errors.push(path + ' must be an integer from ' + min + ' to ' + max + '.');
    }
    if (!object(data)) return ['tournaments must be an object.'];
    if (!fields(policies, groups.concat(['legacyProgrammeCapability','defaultTactic','unattendedTactic','defaultScale','spectatorTrack','hostingProfiles'], T.constantGroups()), 'tournamentRules')) return errors;
    if (!own(FBDATA.capabilities, policies.legacyProgrammeCapability)) errors.push('tournamentRules.legacyProgrammeCapability is unknown.');
    var constantFaults = FB.schema.faults(policies, CONSTANT_SPEC, 'tournamentRules');
    errors.push.apply(errors, constantFaults);
    // An invalid constant group reports once; tracks are then checked against the retained accounts.
    var accounts = constantFaults.length ? PRIZE_ACCOUNTS : prizeAccountIds(policies);
    var incidentKinds = !constantFaults.length && object(policies.incidentDays) ? Object.keys(policies.incidentDays) : [];
    var eventIds = null;
    function knownEvent(id) {
      if (!eventIds) {
        eventIds = {};
        (Array.isArray(FBDATA.events) ? FBDATA.events : []).forEach(function (ev) { if (ev && typeof ev.id === 'string') eventIds[ev.id] = true; });
      }
      return typeof id === 'string' && own(eventIds, id);
    }
    var factions = FBDATA.gatheringFactions;
    if (factions !== undefined && !object(factions)) errors.push('gatheringFactions must be a table.');
    else Object.keys(factions || {}).forEach(function (id) {
      var f = factions[id], path = 'gatheringFactions.' + id;
      if (!/^[a-z][a-z0-9_]*$/.test(id) || !fields(f, ['name','desc','standing'], path)) { errors.push(path + ' is malformed.'); return; }
      if (typeof f.name !== 'string' || !f.name.length) errors.push(path + ' needs a name.');
      if (f.desc !== undefined && typeof f.desc !== 'string') errors.push(path + '.desc must be text.');
      if (!fields(f.standing, ['min','max','start'], path + '.standing')) return;
      integer(f.standing.min, -1000, 1000, path + '.standing.min'); integer(f.standing.max, -1000, 1000, path + '.standing.max');
      integer(f.standing.start, -1000, 1000, path + '.standing.start');
      if (!(f.standing.min <= f.standing.start && f.standing.start <= f.standing.max)) errors.push(path + '.standing needs min <= start <= max.');
    });
    if (Object.keys(factions || {}).length > 64) errors.push('gatheringFactions exceeds 64 records.');
    function outcomes(out, path) {
      if (!fields(out, ['opinion','countyModifiers','factions','tradeGood'], path)) return;
      if (out.opinion !== undefined && fields(out.opinion, ['host','guests'], path + '.opinion')) {
        if (out.opinion.host !== undefined) integer(out.opinion.host, -100, 100, path + '.opinion.host');
        if (out.opinion.guests !== undefined) integer(out.opinion.guests, -100, 100, path + '.opinion.guests');
      }
      if (out.countyModifiers !== undefined && ids(out.countyModifiers, null, 8, path + '.countyModifiers')) out.countyModifiers.forEach(function (id) {
        if (!FBDATA.modifiers || !own(FBDATA.modifiers, id) || FBDATA.modifiers[id].scope !== 'county') errors.push(path + '.countyModifiers needs county modifiers: ' + id + '.');
      });
      if (out.factions !== undefined && fields(out.factions, Object.keys(factions || {}), path + '.factions')) Object.keys(out.factions).forEach(function (id) {
        integer(out.factions[id], -100, 100, path + '.factions.' + id);
      });
      if (out.tradeGood !== undefined && !(FBDATA.marketGoods && own(FBDATA.marketGoods, out.tradeGood))) errors.push(path + '.tradeGood is not a market good.');
    }
    function incidents(plan, path) {
      if (!fields(plan, incidentKinds, path)) return;
      Object.keys(plan).forEach(function (kind) {
        var row = plan[kind];
        if (row === null) return;
        if (!fields(row, ['day','event'], path + '.' + kind)) return;
        if (row.day !== undefined) integer(row.day, 0, 360, path + '.' + kind + '.day');
        if (row.event !== undefined && !knownEvent(row.event)) errors.push(path + '.' + kind + '.event is not a known event.');
      });
    }
    if (policies.hostingProfiles !== undefined) {
      if (!object(policies.hostingProfiles)) errors.push('tournamentRules.hostingProfiles must be a table.');
      else {
        if (Object.keys(policies.hostingProfiles).length > 64) errors.push('tournamentRules.hostingProfiles exceeds 64 records.');
        Object.keys(policies.hostingProfiles).forEach(function (id) {
          var p = policies.hostingProfiles[id], path = 'tournamentRules.hostingProfiles.' + id;
          if (!/^[a-z][a-z0-9_]*$/.test(id)) errors.push(path + ' is malformed.');
          if (!fields(p, ['governmentForms','cultures','chance','reserveMinimum','reserveIncome','reserveMargin','priority','programmes'], path)) return;
          if (p.governmentForms === undefined && p.cultures === undefined) errors.push(path + ' needs governmentForms or cultures.');
          if (p.governmentForms !== undefined) ids(p.governmentForms, FBDATA.governmentForms, 32, path + '.governmentForms');
          if (p.cultures !== undefined) ids(p.cultures, FBDATA.cultures, 32, path + '.cultures');
          if (p.chance !== undefined) number(p.chance, 0, 1, path + '.chance');
          if (p.reserveMinimum !== undefined) number(p.reserveMinimum, 0, 1000000, path + '.reserveMinimum');
          if (p.reserveIncome !== undefined) number(p.reserveIncome, 0, 100, path + '.reserveIncome');
          if (p.reserveMargin !== undefined) number(p.reserveMargin, 0, 1000000, path + '.reserveMargin');
          if (p.priority !== undefined) number(p.priority, 0, 1000, path + '.priority');
          if (p.programmes !== undefined && fields(p.programmes, Object.keys(data.programmes || {}), path + '.programmes')) {
            var weights = Object.keys(p.programmes);
            weights.forEach(function (programme) { number(p.programmes[programme], 0, 1000, path + '.programmes.' + programme); });
            if (!weights.some(function (programme) { return p.programmes[programme] > 0; })) errors.push(path + '.programmes needs a positive weight.');
          }
        });
      }
    }
    groups.forEach(function (group) {
      if (!object(data[group]) || !object(policies[group])) { errors.push('tournamentRules.' + group + ' must be a table.'); return; }
      if (Object.keys(data[group]).length > 64) errors.push('tournaments.' + group + ' exceeds 64 records.');
      Object.keys(policies[group]).forEach(function (id) { if (!own(data[group], id)) errors.push('tournamentRules.' + group + '.' + id + ' has no content record.'); });
      Object.keys(data[group]).forEach(function (id) {
        var d = data[group][id], r = policies[group][id], path = 'tournamentRules.' + group + '.' + id;
        if (!/^[a-z][a-z0-9_]*$/.test(id) || !object(d) || typeof d.name !== 'string' || !d.name.length) errors.push('tournaments.' + group + '.' + id + ' is malformed.');
        if (!object(d) || !object(r)) { errors.push(path + ' needs a behaviour record.'); return; }
        if (group === 'tracks') {
          fields(d, ['name','contest','elite','male','skill','injury','severe','career','wage'], 'tournaments.tracks.' + id);
          fields(r, ['resolution','prize','capability','loseForfeit','serf','openVictory','averageSkills','stake','equipment','places','wager'], path);
          if (['mar','dip','int','ste','lea'].indexOf(d.skill) < 0) errors.push(path + ' needs a known skill.');
          ['contest','elite','male'].forEach(function (key) { if (d[key] !== undefined && typeof d[key] !== 'boolean') errors.push(path + '.' + key + ' must be boolean.'); });
          ['loseForfeit','serf','openVictory','equipment'].forEach(function (key) { if (r[key] !== undefined && typeof r[key] !== 'boolean') errors.push(path + '.' + key + ' must be boolean.'); });
          if (r.equipment !== undefined && !d.elite) errors.push(path + '.equipment applies only to an elite contest.');
          if (d.contest) {
            if (CONTEST_RESOLUTIONS.indexOf(r.resolution) < 0 || accounts.indexOf(r.prize) < 0) errors.push(path + ' needs a resolution policy and prize account.');
            number(d.injury, 0, 1, path + '.injury'); number(d.severe, 0, d.injury, path + '.severe');
          } else if (r.resolution || r.prize || r.loseForfeit || r.openVictory || r.places || r.wager) errors.push(path + ' has contest rules on a non-contest.');
          if (r.loseForfeit && r.resolution !== 'duel') errors.push(path + '.loseForfeit requires paired elimination.');
          if (r.resolution === 'ranking') {
            if (!Array.isArray(r.places) || !r.places.length || r.places.length > 8 ||
                r.places.some(function (share) { return typeof share !== 'number' || !isFinite(share) || share < 0 || share > 1; }) ||
                r.places.reduce(function (sum, share) { return sum + share; }, 0) > 1.000001) errors.push(path + '.places needs one to eight prize shares totalling at most 1.');
          } else if (r.places !== undefined) errors.push(path + '.places applies only to a ranking.');
          if (r.resolution === 'wager') {
            if (fields(r.wager, ['stake','payout'], path + '.wager')) {
              integer(r.wager.stake, 1, 1000, path + '.wager.stake'); number(r.wager.payout, 0, 100, path + '.wager.payout');
            }
          } else if (r.wager !== undefined) errors.push(path + '.wager applies only to a wager.');
          if (r.averageSkills) ids(r.averageSkills, { mar:1,dip:1,int:1,ste:1,lea:1 }, 5, path + '.averageSkills');
          if (r.stake !== undefined) { number(r.stake, 1, 1000, path + '.stake'); if (d.contest || d.wage) errors.push(path + ' cannot combine a trade stake with a contest or wage.'); }
          if (d.wage !== undefined) number(d.wage, 0.01, 1000, path + '.wage');
          if (d.career !== undefined && !own(FBDATA.careers, d.career)) errors.push(path + '.career is unknown.');
        } else if (group === 'programmes') {
          fields(d, ['name','headline','eras','yearMin','yearMax','requiresTech','variants'], 'tournaments.programmes.' + id);
          var periodFault = FB.contentPeriodFault(d);
          if (periodFault) errors.push(path + ' ' + periodFault);
          if (d.variants !== undefined) {
            if (!Array.isArray(d.variants) || d.variants.length > 8) errors.push('tournaments.programmes.' + id + '.variants must be a list of at most 8.');
            else d.variants.forEach(function (v, i) {
              var vpath = 'tournaments.programmes.' + id + '.variants.' + i;
              if (!fields(v, ['name','faithTraditions','cultureTraditions','whileUnavailable'], vpath)) return;
              if (typeof v.name !== 'string' || !v.name.length) errors.push(vpath + ' needs a name.');
              if (v.faithTraditions !== undefined) ids(v.faithTraditions, null, 16, vpath + '.faithTraditions');
              if (v.cultureTraditions !== undefined) ids(v.cultureTraditions, FBDATA.cultureTraditions, 16, vpath + '.cultureTraditions');
              if (v.whileUnavailable !== undefined && (v.whileUnavailable === id || !own(data.programmes, v.whileUnavailable))) errors.push(vpath + '.whileUnavailable must name another programme.');
              if (v.faithTraditions === undefined && v.cultureTraditions === undefined && v.whileUnavailable === undefined) errors.push(vpath + ' needs a condition.');
            });
          }
          fields(r, ['contests','priority','capability','faithTraditions','cultureTraditions','venueKinds','venueCultures','resolution','outcomes','incidents','competitors'], path);
          number(r.priority, 0, 1000, path + '.priority');
          if (r.outcomes !== undefined) outcomes(r.outcomes, path + '.outcomes');
          if (r.incidents !== undefined) incidents(r.incidents, path + '.incidents');
          if (r.competitors !== undefined && fields(r.competitors, ['host','invited','places','purse'], path + '.competitors')) {
            if (r.competitors.purse !== undefined && typeof r.competitors.purse !== 'boolean') errors.push(path + '.competitors.purse must be boolean.');
            number(r.competitors.host === undefined ? 0 : r.competitors.host, 0, 100, path + '.competitors.host');
            number(r.competitors.invited === undefined ? 0 : r.competitors.invited, 0, 100, path + '.competitors.invited');
            integer(r.competitors.places, 1, 7, path + '.competitors.places');
            if (!(num(r.competitors.host) + num(r.competitors.invited) > 0)) errors.push(path + '.competitors needs a positive host or invited weight.');
            if (r.resolution === 'none') errors.push(path + '.competitors needs contests.');
          }
          var prizes = {};
          if (r.resolution !== undefined) {
            if (r.resolution !== 'none' || !Array.isArray(r.contests) || r.contests.length) errors.push(path + '.resolution none needs an empty contest list.');
          } else if (ids(r.contests, data.tracks, 4, path + '.contests')) r.contests.forEach(function (track) {
            var policy = policies.tracks && policies.tracks[track];
            if (!data.tracks[track].contest || !policy || prizes[policy.prize]) errors.push(path + ' needs contests with distinct prize accounts.');
            if (policy) prizes[policy.prize] = true;
          });
          if (r.cultureTraditions) ids(r.cultureTraditions, FBDATA.cultureTraditions, 16, path + '.cultureTraditions');
          if (r.faithTraditions) ids(r.faithTraditions, null, 16, path + '.faithTraditions');
          if (r.venueKinds !== undefined) ids(r.venueKinds, { village:1,town:1,city:1 }, 3, path + '.venueKinds');
          if (r.venueCultures !== undefined) ids(r.venueCultures, FBDATA.cultures, 32, path + '.venueCultures');
        } else if (group === 'scales') {
          fields(d, ['name','tier','minimum','multiplier','difficulty','prestige'], 'tournaments.scales.' + id);
          fields(r, ['capacityBand','venueKinds','serviceCommission','aiPriority'], path);
          number(r.capacityBand, 0, 2, path + '.capacityBand');
          if (Math.floor(r.capacityBand) !== r.capacityBand) errors.push(path + '.capacityBand must be an integer.');
          number(r.serviceCommission, 0, 12, path + '.serviceCommission'); number(r.aiPriority, 0, 1000, path + '.aiPriority');
          ids(r.venueKinds, { village:1,town:1,city:1 }, 3, path + '.venueKinds', true);
          number(d.tier, 0, 7, path + '.tier'); number(d.minimum, 1, 1000000, path + '.minimum');
          number(d.multiplier, 0, 100, path + '.multiplier'); number(d.difficulty, 0, 50, path + '.difficulty'); number(d.prestige, 0, 1000, path + '.prestige');
        } else {
          fields(d, ['name','power','fatigue','risk'], 'tournaments.tactics.' + id);
          fields(r, ['resolutions','teamPower'], path);
          if (r.resolutions) ids(r.resolutions, { duel:1,team:1,score:1,ranking:1,wager:1 }, 5, path + '.resolutions');
          if (r.teamPower !== undefined) number(r.teamPower, -10, 10, path + '.teamPower');
          number(d.power, -10, 10, path + '.power'); number(d.fatigue, 0, 10, path + '.fatigue'); number(d.risk, 0, 5, path + '.risk');
        }
        if (r.capability !== undefined && !own(FBDATA.capabilities, r.capability)) errors.push(path + '.capability is unknown.');
      });
    });
    ['defaultTactic','unattendedTactic'].forEach(function (key) {
      if (!own(data.tactics, policies[key]) || !own(policies.tactics, policies[key]) || policies.tactics[policies[key]].resolutions) errors.push('tournamentRules.' + key + ' must name an unrestricted tactic.');
    });
    if (!own(data.scales, policies.defaultScale)) errors.push('tournamentRules.defaultScale is unknown.');
    if (!own(data.tracks, policies.spectatorTrack) || data.tracks[policies.spectatorTrack].contest) errors.push('tournamentRules.spectatorTrack must name a non-contest.');
    return errors;
  };
  var notices = {
    announced:FB.msg('news.tournament.announced','Games are announced at {venue}; {money:funding} is committed.',{}),
    victory:FB.msg('news.tournament.victory','Won a competition at the games in {venue}.',{}),
    injury:FB.msg('news.tournament.injury','An injury at the games in {venue} requires care.',{}),
    cancelled:FB.msg('news.tournament.cancelled','The games at {venue} are cancelled. Unspent funds return to the host.',{}),
    closed:FB.msg('news.tournament.closed','The games at {venue} close. Unspent funds return to the host.',{}),
    annual_skipped:FB.msg('news.tournament.annual_skipped','This year’s games are skipped without a charge.',{}),
    departed:FB.msg('news.tournament.departed','Set out for the games at {venue}; the return journey is funded.',{}),
    returning:FB.msg('news.tournament.returning','The traveller begins the funded return home from the games.',{})
  };
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function root(s) { return FB.systemAvailable(s, 'tournaments') && s.tournaments || { events:[], annual:[], samples:{}, starts:{}, summaries:[] }; }
  function live(e) { return e && (e.status === 'announced' || e.status === 'running'); }
  function character(s, id) { return id && s.chars[id]; }
  function player(s, id) { return id === s.player.charId; }
  function tier(s, id) {
    if (player(s,id)) return s.player.tier;
    var c = character(s,id), rid = c && FB.realmIdForRulerCharacter(s,c);
    // Character station is a social class (0-4); realm rank is count-emperor (1-4).
    return rid ? FB.realmRank.tier(s.realms[rid], s) : c ? Math.min(3,FB.stationOf(c)) : -1;
  }
  function stationSubject(s, id) {
    if (player(s, id)) return s.player;
    var context = FB.station.context(character(s, id), s);
    context.tier = tier(s, id);
    return context;
  }
  function home(s, id) { return player(s, id) ? s.player.provinceId : FB.characterResidence(s, character(s, id)); }
  function realm(s, id) {
    if (!player(s,id)) return FB.realmIdForRulerCharacter(s,character(s,id));
    return s.realms.player && s.realms.player.alive ? 'player' : s.player.liege || holder(s,s.player.provinceId);
  }
  function holder(s, pid) { return s.holder && s.holder[pid] || s.owner && s.owner[pid]; }
  // reads: what the caller's settlement context has found out (FB.settlementReads).
  function actor(s, id, reads) { return FB.settlementActor(s, { kind:'character', id:id }, reads); }
  function account(s, id) {
    if (player(s, id)) return s.player;
    var a = actor(s, id);
    if (a.kind === 'realm') return s.realms[a.id] && s.realms[a.id].treasury;
    return s.settlementLordships && s.settlementLordships.accounts && s.settlementLordships.accounts[id];
  }
  function available(s, id) {
    var a = account(s, id);
    return a && !a.retired ? Math.max(0, num(a.gold) - num(a.militaryAccrued)) : 0;
  }
  function pay(s, id, amount) {
    if (amount === 0) return true;
    var a = account(s, id);
    if (!a || a.retired || !isFinite(amount) || (amount < 0 && available(s, id) < -amount)) return false;
    a.gold = num(a.gold) + amount;
    return true;
  }
  function refundHost(s,e,amount) {
    // Refund the funding account even when its previous protagonist has died.
    var source = e.fundingAccount || actor(s,e.hostId), a;
    if (source.kind === 'realm' && source.id === 'player') a = s.player;
    else if (source.kind === 'realm') a = s.realms[source.id] && s.realms[source.id].treasury;
    else a = account(s,source.id);
    if (a && !a.retired) a.gold = num(a.gold) + amount;
  }
  function notify(s, key, fallback, params) { FB.news(s, FB.message(notices[key].key, params || {})); }
  function status(ok, reason) { return { ok:ok, reason:reason || '' }; }
  function settlement(e) {
    var sites = FB.world.sitesByProv[e.provinceId];
    return sites && sites.list[e.settlement];
  }
  T.get = function (s, id) {
    var list = root(s).events;
    for (var i = 0; i < list.length; i++) if (list[i].id === id && eventEnabled(s, list[i])) return list[i];
    return null;
  };
  function eventEnabled(s, e) {
    return FB.systemEnabled(s, 'tournaments', { character:e.hostId, realm:e.hostRealm });
  }
  T.active = function (s) { return root(s).events.filter(function (e) { return live(e) && eventEnabled(s, e); }); };
  T.available = function (s, id) { return available(s, id); };
  T.venueName = function (s, e) {
    var name = FB.settlementDisplayName(s, e.provinceId, e.settlement), county = FB.world.byId[e.provinceId];
    return name || county && county.name || e.provinceId;
  };
  function venueKind(s, venue) {
    var site = settlement(venue), presentation = site && FB.settlementsOf(s, venue.provinceId)[venue.settlement];
    return presentation && presentation.kind || site && site.kind;
  }
  /* A programme may need a kind of settlement, and a county whose main culture
     is one of its listed cultures or descends from one. */
  T.venueSupports = function (s, programme, venue) {
    var policy = programmeRule(programme);
    if (policy.venueKinds && policy.venueKinds.indexOf(venueKind(s, venue)) < 0) return false;
    return !policy.venueCultures || FB.cultureLineage(FB.countyCulture(s, venue.provinceId), s).some(function (id) {
      return policy.venueCultures.indexOf(id) >= 0;
    });
  };
  /* A whole sentence or title the lexicon replaces by period, else the ordinary text. */
  T.periodText = function (s, id, ordinary) {
    return FB.lexicon.label(s, s.player.charId, 'tournament_text', id, 'name') || ordinary;
  };
  T.defaultProgramme = function (s, id, venue) {
    var c = character(s,id), religion = c && FB.religionOf(c.religion, s), culture = c && FBDATA.cultures[c.culture];
    var keys = Object.keys(D.programmes), entries = [];
    for (var i = 0; i < keys.length; i++) {
      var pid = keys[i], policy = programmeRule(pid);
      if (typeof policy.priority !== 'number' || !isFinite(policy.priority)) continue;
      if ((policy.faithTraditions || policy.cultureTraditions) &&
          !(religion && policy.faithTraditions && policy.faithTraditions.indexOf(religion.tournamentTradition) >= 0) &&
          !(culture && policy.cultureTraditions && policy.cultureTraditions.indexOf(culture.tradition) >= 0)) continue;
      entries.push({ id:pid, priority:policy.priority, index:i });
    }
    entries.sort(function (a, b) { return (b.priority - a.priority) || (a.index - b.index); });
    for (var j = 0; j < entries.length; j++) {
      if (T.programmeOpen(s, entries[j].id, venue)) return entries[j].id;
    }
    return null;
  };
  T.ensure = function (s) {
    if (!FB.systemAvailable(s, 'tournaments')) return null;
    if (!s.tournaments) s.tournaments = { version:1, nextId:1, events:[], annual:[], samples:{}, starts:{}, summaries:[], cursors:{} };
    var r = s.tournaments;
    r.nextId = Math.max(1, num(r.nextId));
    ['events','annual','summaries'].forEach(function (key) { if (!Array.isArray(r[key])) r[key] = []; });
    ['samples','starts','cursors'].forEach(function (key) { if (!r[key]) r[key] = {}; });
    // Gathering faction standing is created by the first outcome that moves it.
    if (r.factions !== undefined && (!r.factions || typeof r.factions !== 'object' || Array.isArray(r.factions))) delete r.factions;
    if (!s.player.circuit || s.player.circuit.charId !== s.player.charId) {
      s.player.circuit = { charId:s.player.charId, victories:0, openWins:0, earnings:0, reputation:0, contacts:[] };
    }
    s.player.circuit.contacts = (s.player.circuit.contacts || []).slice(-D.contactCap);
    Object.keys(r.samples).forEach(function (id) { r.samples[id] = r.samples[id].slice(-4); });
    return r;
  };
  function kingdom(pid) {
    var pr = FB.world.byId[pid], duchy = pr && FBDATA.duchies[pr.duchy];
    return duchy && FBDATA.kingdoms[duchy.kingdom] ? duchy.kingdom : null;
  }
  var capWorld = null, capDuchies = null, capKingdoms = null, capCounts = null;
  function kingdomProvinceCount(k) {
    if (!k) return 0;
    if (capWorld !== FB.world.byId || capDuchies !== FBDATA.duchies || capKingdoms !== FBDATA.kingdoms) {
      capWorld = FB.world.byId;
      capDuchies = FBDATA.duchies;
      capKingdoms = FBDATA.kingdoms;
      capCounts = Object.create(null);
      for (var id in capWorld) {
        var p = capWorld[id];
        if (p && !p.wasteland && p.culture && p.religion) {
          var pk = kingdom(id);
          if (pk) capCounts[pk] = (capCounts[pk] || 0) + 1;
        }
      }
    }
    return capCounts[k] || 0;
  }
  T.capacity = function (s, pid, scale, activeEvents) {
    var k = kingdom(pid), count = kingdomProvinceCount(k), events = activeEvents || T.active(s), occupants = [], county = [];
    var limits = k ? [Math.max(1, Math.floor(count / 5)), Math.max(1, Math.floor(count / 10)), Math.max(1, Math.floor(count / 15))] : [2, 0, 0];
    var used = [0, 0, 0];
    events.forEach(function (e) {
      if (e.provinceId === pid) county.push(e.id);
      if (kingdom(e.provinceId) !== k) return;
      occupants.push({ id:e.id, closeTurn:e.closeTurn, provinceId:e.provinceId, settlement:e.settlement });
      used[0]++;
      if (scaleRule(e.scale).capacityBand > 0) used[1]++;
      if (scaleRule(e.scale).capacityBand === 2) used[2]++;
    });
    return { kingdom:k, counties:count, limits:limits, used:used, occupants:occupants,
      ok:events.length < D.worldCap && county.length === 0 && used[0] < limits[0] &&
        (scaleRule(scale).capacityBand === 0 || used[1] < limits[1]) && (scaleRule(scale).capacityBand !== 2 || used[2] < limits[2]),
      county:county, world:events.length };
  };
  function chainWar(s, rid, rebels) {
    if (!rid) return null;
    var seen = {};
    if (!rebels) {
      rebels = {};
      if (FB.rebellionWarringRealms) FB.rebellionWarringRealms(s, rebels);
    }
    while (rid && !seen[rid]) {
      seen[rid] = true;
      var ordinary = s.wars && FB.realmWars ? FB.realmWars(s,rid).length > 0 :
        !!(s.realms[rid] && s.realms[rid].war && s.realms[rid].war.enemy) ||
        Object.keys(s.realms).some(function (id) { return s.realms[id].war && s.realms[id].war.enemy === rid; });
      var holy = s.greatHolyWar && s.greatHolyWar.phase === 'active' && FB.greatHolyWarCamp(s,rid);
      if (ordinary || holy || rebels[rid]) return rid;
      rid = rid === 'player' ? s.player.liege : s.realms[rid] && s.realms[rid].liege;
    }
    return null;
  }
  function venueConflict(s, pid) {
    if (FB.countyInOpenRevolt && FB.countyInOpenRevolt(s, pid)) return true;
    var wars = Object.keys(s.wars || {}).map(function (id) { return s.wars[id]; });
    if (s.greatHolyWar && s.greatHolyWar.phase === 'active') wars.push(s.greatHolyWar);
    return wars.some(function (w) {
      var o = w.occupations && w.occupations[pid];
      return (w.status === 'active' || w.phase === 'active') && o && (o.occupied || o.progress > 0);
    });
  }
  T.eligibility = function (s, id, e) {
    if (!FB.systemEnabled(s, 'tournaments', { character:id })) return status(false, FB.T('Games are not available.'));
    var c = character(s, id);
    if (!c || c.dead || c.health <= 0 || (player(s, id) && s.player.dead)) return status(false, FB.T('The participant is no longer living.'));
    if (FB.ageOf(c, s.date.year) < 16) return status(false, FB.T('Games are open to adults.'));
    if ((player(s, id) && s.player.flags.in_prison) || (FB.intrigueCaptivityOf && FB.intrigueCaptivityOf(s, id)) ||
        (FB.justiceCustodyOf && FB.justiceCustodyOf(s, id))) return status(false, FB.T('A prisoner cannot attend games.'));
    if (player(s, id) && ((FB.realmWars && FB.realmWars(s,'player').length) ||
        (s.greatHolyWar && s.greatHolyWar.phase === 'active' && FB.playerGreatHolyWarActive(s)) ||
        (FB.activeMilitaryCommand && FB.activeMilitaryCommand(s)) || s.player.flags.on_campaign || s.player.flags.with_liege_host ||
        s.player.militaryService || (s.player.travel && s.player.travel.contract))) {
      return status(false, FB.T('War or military service prevents festival attendance.'));
    }
    var rebels = {};
    if (FB.rebellionWarringRealms) FB.rebellionWarringRealms(s, rebels);
    if (chainWar(s, realm(s, id), rebels) || chainWar(s, holder(s, home(s, id)), rebels)) {
      return status(false, FB.T('Your home realm or ruling chain is at war.'));
    }
    if (e) {
      if (e.hostId !== id) {
        var hostEligibility = T.eligibility(s,e.hostId);
        if (!hostEligibility.ok) return status(false,FB.T('The host cannot hold games: {reason}',{reason:hostEligibility.reason}));
      }
      if (e.scale && (!FB.station.reaches(stationSubject(s,e.hostId), D.scales[e.scale].tier, s) ||
          !FB.settlementConstructionAuthority(s,e.provinceId,e.settlement,actor(s,e.hostId)).direct)) {
        return status(false,FB.T('The host no longer qualifies or directly owns the venue.'));
      }
      if (chainWar(s, realm(s, e.hostId), rebels)) return status(false, FB.T('The host’s ruling chain is at war.'));
      if (chainWar(s, holder(s, e.provinceId), rebels)) return status(false, FB.T('The venue’s governing chain is at war.'));
      if (venueConflict(s, e.provinceId)) return status(false, FB.T('The venue is besieged or occupied.'));
    }
    return status(true);
  };
  /* The large ledgers the household budget only reads. Every other part of the
     campaign can be repaired while the budget reads it, news included, so it is
     copied. Add a name here only when no reader below playerCivilianBudget or
     fiscalAssignedIncome writes to that ledger. */
  var READ_IN_PLACE = ['authority', 'localInstitutions', 'governmentSupport', 'settlementLordships', 'tournaments'];
  function budgetState(s) {
    var rest = {}, out;
    Object.keys(s).forEach(function (key) { if (READ_IN_PLACE.indexOf(key) < 0) rest[key] = s[key]; });
    out = copy(rest);
    READ_IN_PLACE.forEach(function (key) { if (own(s, key)) out[key] = s[key]; });
    return out;
  }
  // context: the settlement reads the caller's fiscal snapshot was made with.
  T.projection = function (s, id, fiscal, context) {
    // These established economic readers normalize old records. Work on a detached
    // snapshot at the quote boundary so browsing cannot rewrite an old save.
    var a = actor(s, id, context && context.reads), shadow;
    if (player(s, id)) {
      shadow = budgetState(s);
      var b = FB.playerCivilianBudget(shadow, undefined, false, { excludeFocus:true });
      return b.surplus - (FB.fiscalAssignedIncome ? FB.fiscalAssignedIncome(shadow, b.surplus) : 0);
    }
    if (a.kind === 'realm') {
      var row = fiscal && fiscal.rows[a.id] || FB.treasurySnapshot(copy(s)).rows[a.id];
      return row ? num(row.income) + num(row.duesIn) - num(row.duesOut) - num(row.upkeep) - num(row.government) : 0;
    }
    var local = FB.settlementActorFiscal(s, a, context);
    return num(local.tax) + num(local.tolls) + num(local.duesIn) - num(local.duesOut) - num(local.upkeep);
  };
  T.income = function (s, id, fiscal) {
    var projection = T.projection(s, id, fiscal), samples = (root(s).samples[id] || []).slice(-4);
    var mean = samples.length ? samples.reduce(function (n, row) { return n + num(row.net); }, 0) / samples.length : projection;
    return { projection:projection, average:mean, samples:copy(samples), reference:Math.max(0, projection, mean) };
  };
  T.funding = function (scale, reference) {
    var d = D.scales[scale];
    if (!d) return null;
    var total = Math.ceil(Math.max(d.minimum, d.multiplier * Math.max(0, num(reference))) / 25) * 25;
    var split = rules().funding, accounts = split.prizeAccounts;
    var prize = Math.floor(total * split.prizeShare), services = Math.floor(total * split.servicesShare);
    var prizes = {}, sum = 0;
    Object.keys(accounts).forEach(function (account) {
      prizes[account] = Math.floor(prize * accounts[account]);
      sum += prizes[account];
    });
    return { total:total, prizes:prizes, services:services, preparation:total - sum - services };
  };
  /* Games open only in a fair-weather season of the venue's climate
     (spring or summer in temperate zones), unless that season's weather
     there clears it (storms, a hard frost) or sets it (FB.seasonHasOn). */
  function fairWeather(s, turn, provinceId) {
    var d = T.date(s, turn);
    return FB.seasonHasOn(s, provinceId, d.year, d.season, 'fairWeather');
  }
  T.date = function (s, turn) {
    var offset = s.date.season * 90 + s.date.day - 1 + turn - s.turn;
    var day = ((offset % 360) + 360) % 360;
    return { year:s.date.year + Math.floor(offset / 360), season:Math.floor(day / 90), day:day % 90 + 1 };
  };
  T.dates = function (s, id, provinceId) {
    var out = [], last = root(s).starts[id];
    var minTurn = last === undefined ? -Infinity : last + D.spacing;
    var base = s.date.season * 90 + s.date.day - 1;
    var seasonOk = {};
    for (var d = D.noticeMin; d <= D.noticeMax; d++) {
      var turn = s.turn + d;
      if (turn < minTurn) continue;
      var offset = base + d, seasonIdx = Math.floor((((offset % 360) + 360) % 360) / 90);
      var year = s.date.year + Math.floor(offset / 360), key = year * 4 + seasonIdx;
      var ok = seasonOk[key];
      if (ok === undefined) ok = seasonOk[key] = FB.seasonHasOn(s, provinceId, year, seasonIdx, 'fairWeather');
      if (ok) out.push(turn);
    }
    return out;
  };
  T.quote = function (s, spec, fiscal) {
    var id = spec.hostId || s.player.charId, e = { hostId:id, provinceId:spec.provinceId, settlement:spec.settlement };
    var reasons = [], eligibility = T.eligibility(s, id, e), scale = D.scales[spec.scale], prog = D.programmes[spec.programme];
    var site = settlement(e), income = T.income(s, id, fiscal), funding = T.funding(spec.scale, income.reference);
    var authority = FB.settlementConstructionAuthority(s, e.provinceId, e.settlement, actor(s, id));
    if (!eligibility.ok) reasons.push(eligibility.reason);
    if (!scale || !FB.station.reaches(stationSubject(s, id), scale.tier, s)) reasons.push(FB.T('Your rank does not permit this scale.'));
    if (!site || !authority.direct) reasons.push(FB.T('The host must directly own this established settlement.'));
    var kind = venueKind(s, e);
    if (scale && scaleRule(spec.scale).venueKinds.length && scaleRule(spec.scale).venueKinds.indexOf(kind) < 0) reasons.push(FB.T('This scale requires a suitable settlement: {kinds}.', { kinds:scaleRule(spec.scale).venueKinds.join(', ') }));
    if (!prog) reasons.push(FB.T('Choose a programme.'));
    if (prog && !FB.contentPeriodEnabled(s, prog)) reasons.push(FB.T('This programme is unavailable in the current period.'));
    if (prog && !T.venueSupports(s, spec.programme, e)) reasons.push(FB.T('This settlement cannot hold the chosen programme.'));
    if (prog && !tech(s, e, programmeRule(spec.programme).capability)) reasons.push(FB.T('The venue sovereign must complete {name}.', { name:capabilityLabel(programmeRule(spec.programme).capability) }));
    var start = spec.startTurn, last = root(s).starts[id];
    if (!Number.isInteger(start) || start - s.turn < D.noticeMin || start - s.turn > D.noticeMax || !fairWeather(s, start, e.provinceId)) reasons.push(FB.T('Choose a spring or summer date with 60 to 180 days’ notice.'));
    if (last !== undefined && start - last < D.spacing) reasons.push(FB.T('A host’s editions must start at least 360 days apart.'));
    if (T.active(s).some(function (row) { return row.hostId === id; })) reasons.push(FB.T('This host already funds an edition.'));
    var cap = T.capacity(s, e.provinceId, spec.scale);
    if (!cap.ok) reasons.push(FB.T('Regional, county or world capacity is occupied.'));
    if (funding && available(s, id) < funding.total) reasons.push(FB.T('The host cannot fund the promised budget.'));
    var ceiling = Math.floor(num(spec.ceiling));
    if (spec.annual && (!funding || ceiling < funding.total)) reasons.push(FB.T('The annual spending ceiling is below this edition’s cost.'));
    var q = { hostId:id, provinceId:e.provinceId, settlement:e.settlement, scale:spec.scale, programme:spec.programme,
      startTurn:start, closeTurn:start + D.duration, annual:!!spec.annual, ceiling:ceiling,
      income:income, funding:funding, capacity:cap, available:available(s, id), treasury:num(account(s,id) && account(s,id).gold), reasons:reasons, ok:!reasons.length };
    q.signature = JSON.stringify([q.hostId,q.provinceId,q.settlement,q.scale,q.programme,start,q.annual,ceiling,income,funding,q.available,q.treasury,cap]);
    return q;
  };
  function strength(e) {
    return D.scales[e.scale].difficulty + Math.min(6, Math.log(1 + e.funding.total / 500) / Math.LN2) + Math.min(3, e.hostPrestige / 100);
  }
  function entrant(s, e, track, i, used) {
    var c = character(s, e.hostId), culture = FBDATA.cultures[c.culture];
    var names = culture && (culture.male || culture.namesM);
    if (!Array.isArray(names) || !names.length) names = [FB.fullName(c)];
    var known = s.player.circuit && s.player.circuit.contacts.filter(function (r) { return r.culture === c.culture && r.ability && !used[r.id]; }) || [];
    if (known.length) return {id:known[0].id,name:known[0].name,ability:known[0].ability,health:8,culture:c.culture};
    return { id:e.id + ':' + track + ':entrant:' + i, name:FB.pick(names), ability:Math.max(2, strength(e) + FB.ri(-2, 5)), health:FB.ri(7, 10), culture:c.culture };
  }
  function field(s, e) {
    var policy = programmeRule(e.programme), tracks = policy.contests, used = {};
    // Real AI competitors take the last places; generated entrants fill the rest.
    var real = policy.competitors && FB.gatheringCompetitors ? FB.gatheringCompetitors(s, e, policy) : null;
    tracks.forEach(function (track) {
      var entrants = [], named = real && real[track] || [];
      for (var i = 0; i < 8 - named.length; i++) {
        var row = entrant(s,e,track,i,used); entrants.push(row); used[row.id] = true;
      }
      named.forEach(function (id) {
        entrants.push({ id:id, charId:id, name:FB.fullName(character(s, id)), competitor:true });
      });
      e.contests[track] = { entrants:entrants, active:entrants.map(function (c) { return c.id; }), round:0, scores:{}, results:[], winner:null };
    });
  }
  T.book = function (s, reviewed, fiscal) {
    var q = T.quote(s, reviewed, fiscal);
    if (!q.ok || q.signature !== reviewed.signature) return false;
    var r = T.ensure(s);
    if (!pay(s, q.hostId, -q.funding.total)) return false;
    var e = { id:'games_' + r.nextId++, hostId:q.hostId, hostRealm:realm(s, q.hostId), fundingAccount:copy(actor(s,q.hostId)), provinceId:q.provinceId,
      settlement:q.settlement, scale:q.scale, programme:q.programme, startTurn:q.startTurn, closeTurn:q.closeTurn,
      announcedTurn:s.turn, status:'announced', funding:copy(q.funding), remaining:copy(q.funding.prizes), services:q.funding.services,
      hostPrestige:player(s, q.hostId) ? num(s.player.prestige) : num(character(s, q.hostId).prestige),
      participants:[], contests:{}, paid:{}, incidents:{}, refunded:0, serviceCommitted:0, quality:0 };
    r.events.push(e); r.starts[q.hostId] = q.startTurn;
    field(s, e);
    e.guests = Object.keys(s.chars).sort().filter(function (id) {
      return id !== e.hostId && home(s,id) === e.provinceId && T.eligibility(s,id,e).ok;
    }).slice(0,3);
    // Reserve anonymous workforce contracts as a whole; unused capacity remains refundable.
    var staff = rules().staff;
    e.staffCount = Math.floor(q.funding.services / staff.wageUnit);
    e.staffDaily = Math.floor(q.funding.services * staff.dailyShare / staff.days);
    if (q.annual) {
      r.annual = r.annual.filter(function (row) { return row.hostId !== q.hostId; });
      r.annual.push({ hostId:q.hostId, household:player(s,q.hostId), provinceId:q.provinceId, settlement:q.settlement,
        scale:q.scale, programme:q.programme, nextTurn:q.startTurn + 360, ceiling:q.ceiling });
    }
    if (player(s, e.hostId)) {
      notify(s, 'announced', 'Games are announced at {venue}; {money:funding} is committed.', { venue:T.venueName(s, e), funding:e.funding.total });
      e.incidents.pending = 1;
      FB.queueEvent(s, 'scheduled_games_preparation', context(s, e, e.hostId, 'host', 1, 'host'));
    }
    return e;
  };
  T.stopAnnual = function (s, id) {
    if (!FB.systemEnabled(s, 'tournaments', { character:id })) return false;
    var r = T.ensure(s), before = r.annual.length;
    r.annual = r.annual.filter(function (a) { return a.hostId !== id; });
    return r.annual.length !== before;
  };
  T.participant = function (e, id) {
    return e && e.participants.filter(function (p) { return p.charId === id; })[0] || null;
  };
  function present(s, id, e) {
    if (!player(s, id)) return home(s, id) === e.provinceId;
    var t = s.player.travel;
    return (!t || t.phase === 'arrived') && (t ? t.currentId : s.player.provinceId) === e.provinceId;
  }
  T.attendance = function (s,id,e) {
    var q = T.eligibility(s,id,e);
    if (!q.ok) return q;
    if (!live(e) || s.turn >= e.closeTurn) return status(false,FB.T('This edition has closed.'));
    if (!present(s,id,e)) return status(false,FB.T('Reach the venue first.'));
    if (s.turn < e.startTurn) return status(false,FB.T('Festivities begin on the opening date.'));
    return status(true);
  };
  function trainedRank(career) {
    return !!career && ['journeyman','master'].indexOf(career.rank) >= 0;
  }
  /* Trained for work naming a career: the current career if it does that
     work, otherwise a past career that did. */
  function trained(c, named) {
    if (!c) return false;
    if (c.career && FB.professionDoesWork(c.career.profession, named)) return trainedRank(c.career);
    var history = c.careerHistory || {};
    for (var profession in history) {
      if (Object.prototype.hasOwnProperty.call(history, profession) &&
          FB.professionDoesWork(profession, named) && trainedRank(history[profession])) return true;
    }
    return false;
  }
  /* Trained in any career of a role: the current career if it has the role,
     otherwise a past career that did. */
  function trainedInRole(c, role) {
    if (!c) return false;
    if (c.career && FB.professionHasRole(c.career.profession, role)) return trainedRank(c.career);
    var history = c.careerHistory || {};
    for (var profession in history) {
      if (Object.prototype.hasOwnProperty.call(history, profession) &&
          FB.professionHasRole(profession, role) && trainedRank(history[profession])) return true;
    }
    return false;
  }
  function sponsorship(s, id, e) {
    var c = character(s, id), circuit = player(s, id) && s.player.circuit;
    var standing = player(s, id) ? FB.standingOf(s, { kind:'character', id:e.hostId }) : 0;
    return tier(s, id) === 1 && c.sex === 'm' && trainedInRole(c, 'arms') && FB.skillSnapshot(s,c, 'mar') >= 8 && ((circuit && circuit.openWins > 0) || standing >= 40);
  }
  function capabilityLabel(capability) {
    return Object.keys(FBDATA.tech).filter(function (id) {
      return (FBDATA.tech[id].capabilities || []).indexOf(capability) >= 0;
    }).map(function (id) { return FB.T(FBDATA.tech[id].name); }).join(' / ') || FB.T('the required technology');
  }
  function tech(s, e, capability) {
    if (!capability) return true;
    var sovereign = FB.topRealm(s, holder(s, e.provinceId));
    var record = s.realmTech && s.realmTech[sovereign];
    // The existing technology reader handles bookmark knowledge on an isolated copy.
    return record ? FB.techListCapabilityLevel(record.completed, capability) > 0
      : FB.hasCapability(copy(s), capability, sovereign);
  }
  T.entry = function (s, eventId, id, track) {
    var e = T.get(s, eventId), c = character(s, id), d = D.tracks[track], reasons = [], terms = { fee:0, forfeit:0, contract:0, stake:0 };
    if (!live(e)) return { ok:false, reasons:[FB.T('This edition has closed.')], terms:terms };
    var el = T.eligibility(s, id, e), old = T.participant(e, id);
    if (!el.ok) reasons.push(el.reason);
    if (!d) reasons.push(FB.T('Choose an activity.'));
    if (old) reasons.push(FB.T('One primary activity is allowed per edition.'));
    if (e.participants.length >= D.participantCap) reasons.push(FB.T('This edition has no participant places left.'));
    if (tier(s, id) === 0 && home(s, id) !== e.provinceId) reasons.push(FB.T('{Term:serf.other} may attend only in their home county.'));
    if (tier(s,id) === 0 && !trackRule(track).serf) {
      reasons.push(FB.T('This activity is not open to {term:serf.other}.'));
    }
    if (d && d.male && c && c.sex !== 'm') reasons.push(FB.T('This contest or specialist work is open to adult men.'));
    if (d && d.contest && c && c.health < 3) reasons.push(FB.T('Recover to Health 3 before entering a competition.'));
    if (d && d.elite) {
      if (tier(s, id) < 2 && !sponsorship(s, id, e)) reasons.push(T.periodText(s, 'elite_entry', FB.T('Elite entry requires Gentry rank, or Soldiering training, Martial 8 and an open victory or 40 Standing with this host.')));
      if (!c || FB.skillSnapshot(s,c, 'mar') < 5 || c.health < 5) reasons.push(FB.T('Elite contests require Martial 5 and Health 5.'));
      if (c && trackRule(track).equipment !== false && !sponsorship(s, id, e) && FB.itemBonusReadOnly(s, 'battle', id) <= 0) reasons.push(FB.T('Wear battle equipment before elite entry.'));
      var fees = rules().fees;
      terms.fee = Math.min(fees.max, Math.max(fees.min, Math.floor(e.funding.total / fees.fundingDivisor)));
      terms.forfeit = terms.fee;
    }
    if (d && d.career) {
      var careerDef = FBDATA.careers[d.career];
      if (!trained(c,d.career)) reasons.push(FB.T('Complete training in the required career first.'));
      if (careerDef && (!FB.station.reaches(stationSubject(s,id), num(careerDef.tierMin), s) || careerDef.maleOnly && c && c.sex !== 'm')) {
        reasons.push(FB.T('The existing career rank and sex requirements still apply.'));
      }
    }
    if (!tech(s, e, trackRule(track).capability)) reasons.push(FB.T('The venue sovereign must complete {name}.', { name:capabilityLabel(trackRule(track).capability) }));
    if (d && d.contest && !e.contests[track]) reasons.push(FB.T('This competition is outside the programme.'));
    if (d && d.contest && (s.turn >= e.startTurn + 1 || (e.contests[track] && e.contests[track].round > 0))) reasons.push(FB.T('This competition has already begun.'));
    if (d && d.contest && e.participants.some(function (p) { return p.track === track && p.status === 'active'; })) reasons.push(FB.T('The named competition field is already complete.'));
    if (d && d.wage) {
      var career = c && c.career, wageDef = career && FBDATA.careers[career.profession];
      var wage = wageDef ? (career.rank === 'master' ? wageDef.masterWage : wageDef.wage) : d.wage;
      var commission = d.career ? scaleRule(e.scale).serviceCommission : 0;
      terms.contract = Math.max(1, Math.min(12, Math.ceil(num(wage) * 7 / 90 * D.servicePremium) + commission));
      if (e.services - e.serviceCommitted < terms.contract) reasons.push(FB.T('All remaining service funds are contracted.'));
    }
    terms.stake = trackRule(track).stake || 0;
    if (d && d.contest && resolutionOf(track) === 'wager') {
      // A wager contest escrows each real entrant's stake; faiths that abstain from gambling stay out.
      terms.wager = trackRule(track).wager.stake;
      var abstains = c && FB.faithValue(s, c.religion, 'abstentions').value;
      if (Array.isArray(abstains) && abstains.indexOf('gambling') >= 0) reasons.push(FB.T('Your faith forbids wagering on games.'));
      if (available(s, id) < terms.fee + terms.forfeit + terms.wager) reasons.push(FB.T('You cannot cover the entry, forfeit reserve and wager.'));
    } else if (available(s, id) < terms.fee + terms.forfeit + terms.stake) reasons.push(FB.T('You cannot cover the entry, forfeit reserve and trade stake.'));
    return { ok:!reasons.length, reasons:reasons, terms:terms, sponsored:d && d.elite && sponsorship(s, id, e),
      present:present(s, id, e), eventId:eventId, charId:id, track:track,
      signature:JSON.stringify([eventId,id,track,terms,!!(d && d.elite && sponsorship(s, id, e)),s.turn]) };
  };
  T.enter = function (s, reviewed) {
    var q = T.entry(s, reviewed.eventId, reviewed.charId, reviewed.track);
    if (!q.ok || q.signature !== reviewed.signature) return false;
    var e = T.get(s, q.eventId), d = D.tracks[q.track];
    if (!pay(s, q.charId, -(q.terms.fee + q.terms.forfeit + q.terms.stake + (q.terms.wager || 0)))) return false;
    T.ensure(s);
    var p = { charId:q.charId, household:player(s,q.charId), track:q.track, status:'active', joinedTurn:s.turn,
      terms:copy(q.terms), feeUnused:q.terms.fee, forfeit:q.terms.forfeit, tradeStake:q.terms.stake,
      sponsored:q.sponsored, techAccepted:!!trackRule(q.track).capability, round:0, fatigue:0, preparation:0, prepared:false,
      score:0, paid:0, workDays:0, lastWork:null, social:{}, incident:null, skillAwarded:false };
    if (q.terms.wager) p.wager = q.terms.wager;
    e.participants.push(p);
    if (d.wage) e.serviceCommitted += p.terms.contract;
    if (d.contest) {
      var f = e.contests[q.track], prior = f.entrants[0].id;
      f.entrants[0] = { id:q.charId, charId:q.charId, name:FB.fullName(character(s, q.charId)) };
      f.active[f.active.indexOf(prior)] = q.charId;
      if (player(s,q.charId)) {
        var contacts = s.player.circuit.contacts.slice();
        f.entrants.slice(1).forEach(function (r) {
          contacts = contacts.filter(function (old) { return old.id !== r.id; });
          contacts.push({ id:r.id,name:r.name,ability:r.ability,culture:r.culture,lastTurn:s.turn });
        });
        s.player.circuit.contacts = contacts.slice(-D.contactCap);
      }
    }
    return p;
  };
  function credit(s, e, key, id, bucket, amount) {
    if (own(e.paid, key)) return false;
    // Prize promises are whole gold; completed slices of a work contract may
    // be fractional, like ordinary daily wages. The last slice closes exactly.
    amount = Math.max(0, num(amount));
    var left = bucket === 'services' ? e.services : e.remaining[bucket];
    if (amount > left + 0.00000001) return false;
    amount = Math.min(left,amount);
    e.paid[key] = amount;
    if (bucket === 'services') e.services -= amount;
    else e.remaining[bucket] -= amount;
    if (id) pay(s, id, amount);
    if (player(s, id)) { T.ensure(s); s.player.circuit.earnings += amount; }
    return true;
  }
  function bucket(track) { return trackRule(track).prize; }
  function power(s, e, track, entrantId) {
    var f = e.contests[track], row = f.entrants.filter(function (r) { return r.id === entrantId; })[0];
    if (!row) return 0;
    var weights = rules().power;
    if (!row.charId) return row.ability + (row.health - weights.healthPivot) * weights.entrantHealth -
      num(row.fatigue) * weights.fatigue;
    // A real AI competitor has no participant record: no preparation or sponsorship, fatigue on its row.
    var c = character(s, row.charId), p = row.competitor ? null : T.participant(e, row.charId);
    if (row.competitor ? !competing(s, c) : !c || c.dead || !p || p.status !== 'active' || p.missed) return -100;
    var skill = FB.skillSnapshot(s,c, D.tracks[track].skill);
    if (trackRule(track).averageSkills) skill = trackRule(track).averageSkills.reduce(function (total, id) { return total + FB.skillSnapshot(s,c,id); }, 0) / trackRule(track).averageSkills.length;
    var traits = FB.traitMechanic(c, 'tournamentPower');
    if (D.tracks[track].elite) traits -= FB.traitMechanic(c, 'tournamentElitePenalty');
    var gear = D.tracks[track].elite && trackRule(track).equipment !== false ? Math.min(weights.gearMax,
      FB.itemBonusReadOnly(s, 'battle', c.id) * weights.gearBattle + (p && p.sponsored ? weights.gearSponsored : 0)) : 0;
    return skill + traits + gear + (c.health - weights.healthPivot) * weights.characterHealth + (p ? p.preparation : 0) -
      (p ? p.fatigue : num(row.fatigue)) * weights.fatigue;
  }
  T.roundPreview = function (s, eventId, id, tactic) {
    var e = T.get(s, eventId), p = T.participant(e, id), t = D.tactics[tactic];
    if (!live(e) || !p || !t || p.status !== 'active' || !e.contests[p.track]) return null;
    if (tacticRule(tactic).resolutions && tacticRule(tactic).resolutions.indexOf(trackRule(p.track).resolution) < 0) return null;
    var f = e.contests[p.track], d = D.tracks[p.track], el = T.eligibility(s, id, e);
    var index = f.active.indexOf(id), opponent = f.active[index % 2 ? index - 1 : index + 1];
    var a = power(s, e, p.track, id) + t.power;
    var b = opponent ? power(s, e, p.track, opponent) : strength(e);
    if (trackRule(p.track).resolution === 'team') a += tacticRule(tactic).teamPower || 0;
    if (trackRule(p.track).resolution === 'team') {
      a = 0; b = 0;
      f.active.forEach(function (other, i) {
        var value = power(s, e, p.track, other) + (other === id ? t.power + (tacticRule(tactic).teamPower || 0) : 0);
        if ((i < 4) === (index < 4)) a += value / 4; else b += value / 4;
      });
    }
    var chance = pairChance(a, b);
    var injury = injuryRisk(d, t, p.fatigue);
    var due = e.startTurn + 1 + f.round * 2;
    var ok = el.ok && present(s, id, e) && !p.missed && f.round < 3 && p.round === f.round &&
      s.turn >= due && s.turn < e.closeTurn && index >= 0;
    return { ok:ok, reason:!el.ok ? el.reason : !present(s, id, e) ? FB.T('Reach the venue first.') : !ok ? FB.T('The next round is not ready.') : '',
      eventId:eventId, charId:id, track:p.track, round:f.round, tactic:tactic, power:a, chance:chance, scored:scoredResolution(resolutionOf(p.track)),
      opponent:opponent, injury:injury, severe:d.severe * t.risk, fatigue:t.fatigue, dueTurn:due,
      signature:JSON.stringify([eventId,id,p.track,f.round,tactic,a,b,chance,injury,p.fatigue,p.preparation,s.turn]) };
  };
  T.prepare = function (s, eventId, id, mode) {
    var e = T.get(s, eventId), p = T.participant(e, id);
    if (!live(e) || !p || p.status !== 'active' || p.prepared || p.eliminated || p.round >= 3 ||
        !e.contests[p.track] || !T.attendance(s,id,e).ok || ['practice','rest'].indexOf(mode) < 0) return false;
    p.prepared = true;
    if (mode === 'rest') p.fatigue = Math.max(0, p.fatigue - 3);
    else { p.preparation += 1; p.fatigue++; }
    return true;
  };
  /* An active, present participant who can still collect a result. */
  function collecting(s, e, id) {
    var candidate = T.participant(e, id);
    return candidate && candidate.status === 'active' && !candidate.missed && character(s,id) && !character(s,id).dead && character(s,id).health > 0 ? candidate : null;
  }
  /* A participant's prize goes to them. A generated entrant's leaves the
     edition, and so does a real AI competitor's unless the programme's
     competitors rule routes purses to a competitor's own account. */
  function payeeOf(s, e, track, p, id) {
    if (p) return p.charId;
    var rule = programmeRule(e.programme).competitors, a = competitorRow(e, track, id) && rule && rule.purse && account(s, id);
    return a && !a.retired ? id : null;
  }
  function win(s, e, track, id, amount) {
    var f = e.contests[track], p = collecting(s, e, id), payee = payeeOf(s, e, track, p, id);
    f.winner = id;
    var purse = amount === undefined ? e.remaining[bucket(track)] : amount;
    if (trackRule(track).resolution === 'team' && payee) {
      var share = Math.floor(purse / 4);
      if (credit(s,e,'prize:' + track,payee,bucket(track),share) && p) p.prizePaid = share;
      credit(s,e,'prize:' + track + ':teammates',null,bucket(track),purse-share);
    } else if (credit(s, e, 'prize:' + track, payee, bucket(track), purse) && p) p.prizePaid = purse;
    if (p) {
      p.won = true;
      if (player(s, id)) {
        s.player.circuit.victories++; s.player.circuit.reputation += 4;
        if (trackRule(track).openVictory) s.player.circuit.openWins++;
        s.player.prestige += D.scales[e.scale].prestige;
        notify(s, 'victory', 'Won a competition at the games in {venue}.', { venue:T.venueName(s, e) });
        if (FB.noteLifeEvent) FB.noteLifeEvent(s, id, 'tournament', { venue:T.venueName(s, e) });
      }
    }
  }
  function resolveField(s, e, track, selection) {
    var f = e.contests[track], old = f.active.slice(), round = f.round, scores = {}, bases = {}, next = [], d = D.tracks[track];
    // One mutation owns all eight entrants and every pair in this round.
    old.forEach(function (id) {
      if (!live(e) || e.awaitingSuccessor) return;
      var p = T.participant(e, id), tactic = selection && selection.charId === id ? selection.tactic : rules().defaultTactic;
      var attending = p && p.status === 'active' && !p.missed && present(s,id,e) && T.eligibility(s,id,e).ok;
      if (p && p.status === 'active' && !attending && !p.missed) {
        // Missing the opening round forfeits the field, not the unspent escrow.
        // The visitor may still arrive for the remaining social festivities.
        p.missed = true; p.eliminated = true;
        pay(s,p.household ? s.player.charId : id,p.feeUnused + p.forfeit + (p.wager || 0));
        p.feeUnused = 0; p.forfeit = 0;
        if (p.wager) p.wager = 0;
      }
      var t = D.tactics[tactic], base = power(s, e, track, id) + t.power;
      if (p && !attending) base = -100;
      if (trackRule(track).resolution === 'team') base += tacticRule(tactic).teamPower || 0;
      bases[id] = base;
      scores[id] = base + FB.ri(0, 12);
      if (attending) {
        if (p.feeUnused) { pay(s, e.hostId, p.feeUnused); p.feeUnused = 0; }
        p.round = round + 1; p.prepared = false; p.preparation = 0;
        var risk = injuryRisk(d, t, p.fatigue), roll = FB.rng();
        p.fatigue += t.fatigue;
        if (roll < risk && player(s, id)) {
          FB.applyEffects(s, { health:roll < d.severe * t.risk ? -6 : -1 }, {}, null);
          notify(s, 'injury', 'An injury at the games in {venue} requires care.', { venue:T.venueName(s, e) });
          if (live(e) && p.status === 'active' && !p.incident) queueIncident(s, e, p, 'injury');
        }
      } else if (!p) {
        var npc = f.entrants.filter(function (r) { return r.id === id; })[0];
        npc.fatigue = num(npc.fatigue) + t.fatigue;
      }
    });
    if (!live(e) || e.awaitingSuccessor) return;
    if (trackRule(track).resolution === 'duel') {
      for (var i = 0; i < old.length; i += 2) {
        var chance = bases[old[i]] <= -100 ? 0 : bases[old[i + 1]] <= -100 ? 1 :
          pairChance(bases[old[i]], bases[old[i + 1]]);
        var winner = FB.rng() < chance ? old[i] : old[i + 1];
        var loser = winner === old[i] ? old[i + 1] : old[i];
        next.push(winner);
        var lost = T.participant(e, loser);
        if (lost) {
          lost.eliminated = true;
          if (trackRule(track).loseForfeit && lost.forfeit) { pay(s, e.hostId, lost.forfeit); lost.forfeit = 0; }
        }
      }
      f.active = next;
    } else if (trackRule(track).resolution === 'team') {
      var left = 0, right = 0;
      old.forEach(function (id, i) { if (i < 4) left += bases[id] / 4; else right += bases[id] / 4; });
      var leftWon = FB.rng() < pairChance(left, right);
      old.forEach(function (id, i) { f.scores[id] = num(f.scores[id]) + ((i < 4) === leftWon ? 10 : 0); });
    } else old.forEach(function (id) { f.scores[id] = num(f.scores[id]) + Math.max(0, scores[id]); });
    f.results.push({ round:round, scores:scores, survivors:f.active.slice() }); f.round++;
    if (f.round === 3) {
      var finalIds = f.active.slice().sort(function (a, b) { return num(f.scores[b]) - num(f.scores[a]) || (a < b ? -1 : 1); });
      if (finalIds.length) {
        var kind = trackRule(track).resolution;
        if (kind === 'team') {
          var team = f.active.indexOf(finalIds[0]) < 4 ? f.active.slice(0, 4) : f.active.slice(4);
          var member = team.filter(function (id) { var p = T.participant(e,id); return p && p.status === 'active' && !p.missed; })[0];
          win(s, e, track, member || finalIds[0]);
        } else if (kind === 'ranking') rank(s, e, track, finalIds);
        else if (kind === 'wager') settleWagers(s, e, track, finalIds[0]);
        else win(s, e, track, finalIds[0]);
      }
    }
  }
  /* Ranking: the purse divides among the top places by the track's shares. */
  function rank(s, e, track, order) {
    var shares = trackRule(track).places, purse = e.remaining[bucket(track)];
    var amounts = shares.map(function (share) { return Math.floor(purse * share); });
    win(s, e, track, order[0], amounts[0]);
    for (var i = 1; i < shares.length && i < order.length; i++) {
      var p = collecting(s, e, order[i]), payee = payeeOf(s, e, track, p, order[i]);
      if (credit(s, e, 'prize:' + track + ':place' + (i + 1), payee, bucket(track), amounts[i]) && p) p.prizePaid = num(p.prizePaid) + amounts[i];
    }
  }
  /* Wager: no purse is awarded. A winning participant's stake returns with
     stake times payout from the contest's account as bank; other stakes go
     to the host. Unclaimed bank money returns to the host at closing. */
  function settleWagers(s, e, track, winnerId) {
    var terms = trackRule(track).wager, winner = collecting(s, e, winnerId);
    win(s, e, track, winnerId, 0);
    e.participants.forEach(function (p) {
      if (p.track !== track || !p.wager) return;
      var stake = p.wager, payee = p.household ? s.player.charId : p.charId;
      p.wager = 0;
      if (p !== winner) { pay(s, e.hostId, stake); return; }
      pay(s, payee, stake);
      var won = Math.min(stake * terms.payout, e.remaining[bucket(track)]);
      if (credit(s, e, 'wager:' + track, payee, bucket(track), Math.floor(won))) p.prizePaid = num(p.prizePaid) + Math.floor(won);
    });
  }
  T.resolveRound = function (s, reviewed) {
    if (!reviewed) return false;
    var q = T.roundPreview(s, reviewed.eventId, reviewed.charId, reviewed.tactic);
    if (!q || !q.ok || q.signature !== reviewed.signature) return false;
    resolveField(s, T.get(s, q.eventId), q.track, q);
    return true;
  };
  function clearContexts(s, eventId, id) {
    s.eventQueue = (s.eventQueue || []).filter(function (q) {
      return !q.ctx || q.ctx.tournamentId !== eventId || (id && q.ctx.tournamentCharId !== id);
    });
  }
  T.withdraw = function (s, eventId, id, forced) {
    var e = T.get(s, eventId), p = T.participant(e, id);
    if (!p || p.status !== 'active') return false;
    p.status = forced ? 'interrupted' : 'withdrawn'; p.incident = null;
    clearContexts(s, eventId, id);
    pay(s, p.household ? s.player.charId : id, p.feeUnused + p.forfeit + p.tradeStake + (p.wager || 0));
    p.feeUnused = 0; p.forfeit = 0; p.tradeStake = 0;
    if (p.wager) p.wager = 0;
    e.serviceCommitted = Math.max(0, e.serviceCommitted - Math.max(0, p.terms.contract - p.paid));
    if (player(s, id) && !forced) s.player.circuit.reputation = Math.max(0, s.player.circuit.reputation - 1);
    if (player(s, id) && s.player.travel && s.player.travel.tournamentId === eventId && forced === true) T.returnHome(s, true);
    return true;
  };
  function close(s, e, cancelled) {
    if (!live(e)) return false;
    e.status = cancelled ? 'cancelled' : 'completed'; e.finishedTurn = s.turn;
    clearContexts(s, e.id);
    // Attended: still entered at closing and present on at least one festival day.
    var attendee = T.participant(e, s.player.charId), attended = !!attendee && attendee.status === 'active' && attendee.lastWork !== null && attendee.lastWork !== undefined;
    e.participants.forEach(function (p) {
      if (p.status === 'active') {
        if (!cancelled && (p.round === 3 || p.workDays === 7) && !p.skillAwarded && player(s, p.charId)) {
          p.skillAwarded = true;
          var skills = {}; skills[D.tracks[p.track].skill] = 1;
          FB.applyEffects(s, { skills:skills }, {}, null);
        }
        T.withdraw(s, e.id, p.charId, cancelled ? true : 'completed');
        p.status = cancelled ? 'interrupted' : 'completed';
      }
    });
    var refund = e.services;
    Object.keys(e.remaining).forEach(function (key) { refund += e.remaining[key]; e.remaining[key] = 0; });
    e.services = 0; e.refunded = refund;
    refundHost(s, e, refund);
    if (!cancelled) {
      var reward = Math.max(0,D.scales[e.scale].prestige + e.quality), host = character(s,e.hostId);
      if (player(s,e.hostId)) s.player.prestige += reward;
      else if (host) host.prestige = num(host.prestige) + reward;
      if (FB.adjustCountySupport) FB.adjustCountySupport(s, e.provinceId, 3);
      if (player(s,e.hostId)) (e.guests || []).forEach(function (id) {
        if (T.eligibility(s,id,e).ok) FB.adjustStanding(s,{kind:'character',id:id},FB.clamp(2 + e.quality,1,8));
      });
      if (FB.noteLifeEvent) FB.noteLifeEvent(s, e.hostId, 'games_hosted', { venue:T.venueName(s, e) });
      applyOutcomes(s, e, attended);
    }
    if (player(s, e.hostId) || T.participant(e, s.player.charId)) notify(s, cancelled ? 'cancelled' : 'closed',
      cancelled ? 'The games at {venue} are cancelled. Unspent funds return to the host.' : 'The games at {venue} close. Unspent funds return to the host.', { venue:T.venueName(s, e) });
    var r = T.ensure(s);
    r.summaries.push({ id:e.id, hostId:e.hostId, provinceId:e.provinceId, settlement:e.settlement,
      startTurn:e.startTurn, status:e.status, funding:e.funding.total, refunded:refund });
    r.summaries = r.summaries.slice(-D.summaryCap);
    return true;
  }
  T.cancel = function (s, eventId, hostId) {
    var e = T.get(s, eventId);
    return e && e.hostId === hostId ? close(s, e, true) : false;
  };
  T.referencesCharacter = function (s, id) {
    return T.active(s).some(function (e) {
      return e.hostId === id || (e.guests || []).indexOf(id) >= 0 || e.participants.some(function (p) { return p.charId === id && p.status === 'active'; }) ||
        Object.keys(e.contests).some(function (track) { return !!competitorRow(e, track, id); });
    });
  };
  T.reconcile = function (s) {
    if (!FB.systemAvailable(s, 'tournaments')) return;
    if (!s.tournaments) return;
    T.ensure(s);
    T.active(s).forEach(function (e) {
      var c = character(s, e.hostId), authority = FB.settlementConstructionAuthority(s, e.provinceId, e.settlement, actor(s, e.hostId));
      // The succession chooser pauses the world. Keep the funded household
      // commitment until its actual successor, ownership and age are known.
      if (player(s,e.hostId) && c && (c.dead || c.health <= 0 || s.player.dead) && FB.heirsOf(s).length &&
          !chainWar(s,realm(s,e.hostId)) && !chainWar(s,holder(s,e.provinceId)) && !venueConflict(s,e.provinceId)) {
        e.awaitingSuccessor = true; clearContexts(s,e.id);
        T.withdraw(s,e.id,e.hostId,'interrupted'); return;
      }
      delete e.awaitingSuccessor;
      if (!c || c.dead || !authority.direct) {
        var h = FB.settlementHolder(s, e.provinceId, e.settlement), successor = h && (h.kind === 'character' ? character(s, h.id) : h.id === 'player' ? character(s, s.player.charId) : FB.realmRulerCharacterSnapshot(s, h.id));
        var inheritedHouse = (e.hostRealm === 'player' || e.fundingAccount && e.fundingAccount.kind === 'realm' && e.fundingAccount.id === 'player') &&
          successor && successor.id === s.player.charId && e.hostId !== s.player.charId;
        var successorEvent = Object.assign({}, e, {hostId:successor && successor.id});
        if ((!c || c.dead || inheritedHouse) && successor && FB.station.reaches(stationSubject(s, successor.id), D.scales[e.scale].tier, s) && T.eligibility(s, successor.id, successorEvent).ok) {
          var oldId = e.hostId; e.hostId = successor.id; e.hostRealm = realm(s, successor.id);
          e.fundingAccount = copy(actor(s,successor.id));
          clearContexts(s,e.id,oldId); e.incidents.pending = null;
          root(s).starts[e.hostId] = Math.max(num(root(s).starts[e.hostId]), e.startTurn);
          root(s).annual.forEach(function (a) { if (a.hostId === oldId) a.hostId = e.hostId; });
        } else {
          if ((!c || c.dead) && successor) e.fundingAccount = copy(actor(s,successor.id));
          close(s, e, true); return;
        }
      }
      if (!FB.station.reaches(stationSubject(s, e.hostId), D.scales[e.scale].tier, s) || !T.eligibility(s, e.hostId, e).ok) { close(s, e, true); return; }
      e.participants.forEach(function (p) {
        if (p.status === 'active' && ((p.household && p.charId !== s.player.charId) || !T.eligibility(s, p.charId, e).ok ||
            (FB.station.isSerf(stationSubject(s, p.charId), s) && home(s, p.charId) !== e.provinceId))) T.withdraw(s, e.id, p.charId, true);
      });
      e.guests = (e.guests || []).filter(function (id) { return T.eligibility(s,id,e).ok; });
    });
    root(s).annual = root(s).annual.filter(function (a) {
      if (a.household && a.hostId !== s.player.charId) {
        if (!FB.station.reaches(stationSubject(s,s.player.charId), D.scales[a.scale].tier, s) ||
            !FB.settlementConstructionAuthority(s,a.provinceId,a.settlement,'player').direct) return false;
        a.hostId = s.player.charId;
      }
      var c = character(s,a.hostId);
      if (c && !c.dead) return true;
      var h = FB.settlementHolder(s,a.provinceId,a.settlement);
      var heir = h && (h.kind === 'character' ? character(s,h.id) : h.id === 'player' ? character(s,s.player.charId) : FB.realmRulerCharacterSnapshot(s,h.id));
      if (!heir || !FB.station.reaches(stationSubject(s,heir.id), D.scales[a.scale].tier, s)) return false;
      a.hostId = heir.id; return true;
    });
    var t = s.player.travel;
    if (t && FB.travelPurposeKind(t.purpose) === 'tournament' && t.phase !== 'return') {
      var e = T.get(s, t.tournamentId);
      if (!live(e) && (!e || e.status === 'cancelled') || !T.eligibility(s, s.player.charId, e).ok) T.returnHome(s, true);
    }
  };
  T.samplePlayer = function (s) {
    if (!FB.systemEnabled(s, 'tournaments')) return;
    var r = T.ensure(s), id = s.player.charId, period = Math.floor(s.turn / 90), rows = r.samples[id] || [];
    if (rows.length && rows[rows.length - 1].season === period) return;
    rows.push({ season:period, net:T.projection(s, id) });
    r.samples[id] = rows.slice(-4);
  };
  /* With work, an empty object the caller keeps, one call does one piece and
     work.open stays true until the last. Nothing may act in between. */
  T.season = function (s, work) {
    FB.dayPhases.piece(work, function (whole) { return hostingSeason(s, whole); });
  };
  // Each yield is a place where the season may wait for the next frame.
  function* hostingSeason(s, whole) {
    if (!FB.systemAvailable(s, 'tournaments')) return;
    var r = T.ensure(s), period = Math.floor(s.turn / 90);
    if (r.lastSeason === period) return;
    r.lastSeason = period;
    // Games read neither the levies nor the office budget of a realm. The shared
    // context ends with the list of hosts below; nothing it reads is written before.
    var shared = { accountsOnly:true, skipOffices:true };
    var fiscal = yield* FB.dayPhases.inPieces(whole, function (work) { return FB.treasurySnapshot(s, shared, work); });
    yield;
    var ids = [s.player.charId], seen = Object.create(null);
    seen[s.player.charId] = true;
    Object.keys(s.realms).sort().forEach(function (rid) {
      var c = FB.realmRulerCharacterSnapshot(s, rid);
      if (c && !seen[c.id]) { seen[c.id] = true; ids.push(c.id); }
    });
    Object.keys(s.settlementLordships && s.settlementLordships.accounts || {}).sort().forEach(function (id) {
      if (character(s, id) && !character(s, id).dead && !seen[id]) { seen[id] = true; ids.push(id); }
    });
    var enabled = Object.create(null);
    ids = ids.filter(function (id) {
      if (!FB.systemEnabled(s, 'tournaments', { character:id })) return false;
      enabled[id] = true;
      return true;
    });
    var nets = {};
    for (const id of ids) {
      yield;
      const rows = r.samples[id] || (r.samples[id] = []), sampled = rows.length && rows[rows.length - 1].season === period;
      // The player is never picked as a host below, so a season T.samplePlayer has recorded is settled.
      if (!sampled || id !== s.player.charId) nets[id] = T.projection(s, id, fiscal, shared);
      if (!sampled) rows.push({ season:period, net:nets[id] });
      r.samples[id] = rows.slice(-4);
    }
    yield;
    Object.keys(r.samples).forEach(function (id) { if (!enabled[id] && !T.referencesCharacter(s, id)) { delete r.samples[id]; delete r.starts[id]; } });
    Object.keys(r.starts).forEach(function (id) { if (!enabled[id] && !T.referencesCharacter(s,id)) delete r.starts[id]; });
    var groups = {};
    ids.filter(function (id) { return id !== s.player.charId && tier(s, id) >= 3; }).sort().forEach(function (id) {
      var sites = FB.directSettlements(s, actor(s, id, shared.reads), undefined, shared.reads);
      if (!sites.length) return;
      var site = sites[0], key = kingdom(site.provinceId) || 'frontier';
      (groups[key] || (groups[key] = [])).push({ id:id, site:site });
    });
    var activeEvents = T.active(s), activeHosts = Object.create(null);
    activeEvents.forEach(function (e) { activeHosts[e.hostId] = true; });
    var defaultPriority = scaleRule(rules().defaultScale).aiPriority;
    var higherScales = Object.keys(D.scales).filter(function (id) { return scaleRule(id).aiPriority > defaultPriority; })
      .sort(function (a, b) { return scaleRule(b).aiPriority - scaleRule(a).aiPriority; });
    for (const key of Object.keys(groups).sort()) {
      const list = groups[key], start = num(r.cursors[key]) % list.length;
      r.cursors[key] = (start + 1) % list.length;
      for (let i = 0; i < list.length; i++) {
        const candidate = list[(start + i) % list.length], id = candidate.id;
        if (activeHosts[id]) continue;
        yield;
        var dates = T.dates(s, id, candidate.site.provinceId);
        if (!dates.length || !T.eligibility(s, id).ok) continue;
        // A hosting profile for the host's government form or culture replaces the default terms.
        var hosting = FB.gatheringHostingTerms ? FB.gatheringHostingTerms(s, id) : rules().aiHosting;
        var reserve = Math.max(hosting.reserveMinimum, Math.max(0, nets[id]) * hosting.reserveIncome,
          num(account(s, id) && account(s, id).reserveTarget));
        if (available(s, id) < reserve + hosting.reserveMargin) continue;
        var spec = { hostId:id, provinceId:candidate.site.provinceId, settlement:candidate.site.settlement,
          scale:rules().defaultScale, programme:null, startTurn:dates[0] };
        spec.programme = T.defaultProgramme(s,id,spec);
        if (!T.capacity(s, spec.provinceId, spec.scale, activeEvents).ok) continue;
        if (FB.rng() >= hosting.chance) continue;
        if (hosting.programmes && FB.gatheringAiProgramme) spec.programme = FB.gatheringAiProgramme(s, spec, hosting.programmes) || spec.programme;
        spec.startTurn = dates[FB.ri(0, dates.length - 1)];
        var q = T.quote(s, spec, fiscal);
        higherScales.some(function (scale) {
          var larger = T.quote(s,Object.assign({},spec,{scale:scale}),fiscal);
          if (!larger.ok || larger.available - larger.funding.total < reserve) return false;
          q = larger; return true;
        });
        if (q.ok && q.available - q.funding.total >= reserve && T.book(s, q, fiscal)) {
          activeEvents = T.active(s);
          activeHosts[id] = true;
        }
      }
    }
  }
  T.tick = function (s) {
    if (!FB.systemAvailable(s, 'tournaments')) return;
    var r = T.ensure(s);
    T.reconcile(s);
    r.annual.slice().forEach(function (a) {
      if (!FB.systemEnabled(s, 'tournaments', { character:a.hostId })) return;
      if (s.turn < a.nextTurn - 60) return;
      var next = a.nextTurn; a.nextTurn += 360;
      var q = T.quote(s, { hostId:a.hostId, provinceId:a.provinceId, settlement:a.settlement,
        scale:a.scale, programme:a.programme, startTurn:next });
      if (q.ok && q.funding.total <= a.ceiling) T.book(s, q);
      else if (player(s, a.hostId)) notify(s, 'annual_skipped', 'This year’s games are skipped without a charge.', {});
    });
    T.active(s).forEach(function (e) {
      if (e.awaitingSuccessor) return;
      if (s.turn < e.startTurn) return;
      e.status = 'running';
      if (s.turn >= e.closeTurn) { close(s, e, false); return; }
      var day = s.turn - e.startTurn, fieldIncident = incidentToday(e, 'field', day), hostIncident = fieldIncident || incidentToday(e, 'security', day);
      if (player(s, e.hostId) && !e.incidents.pending && hostIncident) {
        e.incidents.pending = day + 2;
        FB.queueEvent(s, hostIncident.event || (fieldIncident ? 'scheduled_games_field' : 'scheduled_games_security'),
          context(s, e, e.hostId, 'host', e.incidents.pending, 'host'));
      }
      credit(s, e, 'staff:' + day, null, 'services', Math.min(e.staffDaily, Math.max(0, e.services - e.serviceCommitted)));
      e.participants.forEach(function (p) { if (p.status === 'active') attendanceDay(s, e, p); });
      Object.keys(e.contests).forEach(function (track) {
        if (!live(e)) return;
        var f = e.contests[track], due = e.startTurn + 1 + f.round * 2;
        if (f.round >= 3 || s.turn < due) return;
        var p = T.participant(e, s.player.charId);
        if (p && p.status === 'active' && !p.missed && p.track === track && f.active.indexOf(p.charId) >= 0 && present(s, p.charId, e) && !(FB.game && FB.game.observe)) {
          if (s.turn === due) queueRound(s, e, p, f.round);
          else if (s.turn > due) resolveField(s, e, track, { charId:p.charId, tactic:rules().unattendedTactic });
        } else resolveField(s, e, track, null);
      });
    });
    var travel = s.player.travel;
    if (travel && FB.travelPurposeKind(travel.purpose) === 'tournament' && travel.phase === 'arrived') {
      var edition = T.get(s, travel.tournamentId);
      var onward = T.active(s).some(function (other) {
        var p = T.participant(other,s.player.charId);
        return other.id !== travel.tournamentId && p && p.status === 'active' && T.travelQuote(s,other.id).ok;
      });
      if (!onward && (!edition || s.turn >= edition.closeTurn + 3)) T.returnHome(s, false);
    }
    r.events = r.events.filter(function (e) { return !eventEnabled(s, e) || live(e) || s.turn < e.closeTurn + 4 || (s.player.travel && s.player.travel.tournamentId === e.id); });
    if (!(FB.game && FB.game.observe) && s.turn % 90 === 1) {
      var invitation = T.list(s, 'upcoming').filter(function (e) {
        return e.hostId !== s.player.charId && e.invited !== s.player.charId && T.eligibility(s, s.player.charId, e).ok;
      })[0];
      if (invitation) {
        invitation.invited = s.player.charId;
        FB.queueEvent(s, 'scheduled_games_invitation', context(s, invitation, s.player.charId, rules().spectatorTrack, 0, 'invitation'));
      }
    }
  };
  T.travelQuote = function (s, eventId) {
    var e = T.get(s, eventId), id = s.player.charId, t = s.player.travel;
    var out = { eventId:eventId, ok:false, reasons:[], cost:0, returnReserve:0, arrivalTurn:s.turn, route:[] };
    if (!live(e)) { out.reasons.push(FB.T('This edition has closed.')); return out; }
    var el = T.eligibility(s, id, e), origin = t ? t.currentId : s.player.provinceId;
    if (!el.ok) out.reasons.push(el.reason);
    if (!FB.station.isFree(s.player, s)) out.reasons.push(FB.T('{Term:serf.other} cannot take to the road.'));
    if (t && (FB.travelPurposeKind(t.purpose) !== 'tournament' || t.phase !== 'arrived')) out.reasons.push(FB.T('Finish the current journey before booking this road.'));
    var p = t && T.participant(T.get(s, t.tournamentId), id);
    if (p && p.status === 'active' && t.tournamentId !== eventId) out.reasons.push(FB.T('Withdraw from the current activity before travelling onward.'));
    if (FB.justiceExileBlocks && (FB.justiceExileBlocks(s, id, e.provinceId) || FB.justiceExileBlocks(s, id, s.player.provinceId))) out.reasons.push(FB.T('Exile prevents this journey or its return home.'));
    var route = FB.travelRoute(origin, e.provinceId), back = FB.travelRoute(e.provinceId, s.player.provinceId);
    if (!route || !back) out.reasons.push(FB.T('No route connects the venue and household home.'));
    else {
      out.route = route; out.returnRoute = back;
      if (FB.justiceExileBlocks && route.concat(back).some(function (pid) { return FB.justiceExileBlocks(s,id,pid); })) {
        out.reasons.push(FB.T('Exile blocks a county on the outward or return route.'));
      }
      var shadow = copy(s); shadow.player.provinceId = origin;
      out.legDays = FB.travelLegDaysSnapshot(shadow);
      out.outbound = origin === e.provinceId ? 0 : FB.travelCostSnapshot(FB.travelDefault('tournament'), FB.travelRouteUnits(origin,route) / 2, shadow);
      shadow.player.provinceId = e.provinceId;
      out.returnReserve = e.provinceId === s.player.provinceId ? 0 : FB.travelCostSnapshot(FB.travelDefault('tournament'), FB.travelRouteUnits(e.provinceId,back) / 2, shadow);
      out.oldReserve = t ? num(t.returnReserve) : 0;
      out.cost = out.outbound + out.returnReserve - out.oldReserve;
      out.arrivalTurn = s.turn + FB.travelRouteUnits(origin,route) * out.legDays;
      if (out.arrivalTurn >= e.closeTurn) out.reasons.push(FB.T('The games would close before your arrival.'));
      if (s.player.gold < out.cost) out.reasons.push(FB.T('You cannot fund the journey and return allowance.'));
    }
    out.originId = origin; out.homeId = s.player.provinceId;
    out.local = origin === e.provinceId;
    out.ok = !out.reasons.length;
    out.signature = JSON.stringify([eventId,id,origin,out.homeId,out.route,out.returnRoute,out.legDays,out.cost,out.oldReserve,out.returnReserve,s.turn]);
    return out;
  };
  T.depart = function (s, reviewed) {
    var q = T.travelQuote(s, reviewed.eventId);
    if (!q.ok || q.signature !== reviewed.signature) return false;
    // Merely attending in the current county never changes another journey.
    if (q.local) return true;
    if (!pay(s, s.player.charId, -q.cost)) return false;
    var old = s.player.travel;
    var t = s.player.travel = { purpose:FB.travelDefault('tournament'), tournamentId:q.eventId, charId:s.player.charId,
      homeId:q.homeId, currentId:q.originId, destinationId:T.get(s, q.eventId).provinceId,
      phase:'outbound', remainingRoute:q.route.slice(), outboundRoute:q.route.slice(),
      visited:old ? (old.visited || [q.homeId]).slice() : [q.homeId],
      returnRoute:q.returnRoute.slice(), returnReserve:q.returnReserve, cost:q.outbound,
      legDays:q.legDays, legDaysLeft:q.legDays * FB.landRouteUnits(q.originId,q.route[0]), startTurn:s.turn,
      encounters:{ culture:0, road:0 }, seenCultures:{}, seenEvents:{}, completed:false };
    t.seenCultures[character(s, s.player.charId).culture] = 1;
    if (FB.map) FB.map.request();
    notify(s, 'departed', 'Set out for the games at {venue}; the return journey is funded.', { venue:T.venueName(s, T.get(s, q.eventId)) });
    return true;
  };
  T.returnHome = function (s, forced) {
    var t = s.player.travel;
    if (!t || FB.travelPurposeKind(t.purpose) !== 'tournament' || t.phase === 'return') return false;
    var c = character(s, s.player.charId);
    if (!c || c.dead || c.health <= 0 || s.player.dead || s.player.flags.in_prison || t.charId !== s.player.charId) return false;
    var current = T.get(s,t.tournamentId), participant = T.participant(current,s.player.charId);
    if (participant && participant.status === 'active') T.withdraw(s,t.tournamentId,s.player.charId,forced ? 'interrupted' : false);
    var route = FB.travelRoute(t.currentId, t.homeId);
    if (!route) route = (t.visited || []).slice(0, -1).reverse();
    if (t.currentId !== t.homeId && (!route.length || route[route.length - 1] !== t.homeId)) return false;
    t.phase = 'return'; t.forcedReturn = !!forced; t.returnReserve = 0;
    t.remainingRoute = route; t.legDaysLeft = FB.travelNextLegDays(t);
    s.eventQueue = (s.eventQueue || []).filter(function (q) { return !q.travel && !(q.ctx && q.ctx.tournamentId === t.tournamentId); });
    notify(s, 'returning', 'The traveller begins the funded return home from the games.', {});
    return true;
  };
  T.list = function (s, filter) {
    if (!FB.systemEnabled(s, 'tournaments')) return [];
    return T.active(s).filter(function (e) {
      if (filter === 'local') return e.provinceId === s.player.provinceId;
      if (filter === 'bookings') return e.hostId === s.player.charId || !!T.participant(e, s.player.charId) || (s.player.travel && s.player.travel.tournamentId === e.id);
      if (filter === 'reachable') return T.travelQuote(s, e.id).ok || (present(s, s.player.charId, e) && T.eligibility(s, s.player.charId, e).ok);
      return true;
    }).sort(function (a, b) { return a.startTurn - b.startTurn || (a.id < b.id ? -1 : 1); });
  };
  function touchContact(s, e) {
    T.ensure(s);
    var list = s.player.circuit.contacts.filter(function (c) { return c.id !== e.hostId; });
    list.push({ id:e.hostId, name:FB.fullName(character(s, e.hostId)), lastTurn:s.turn });
    s.player.circuit.contacts = list.slice(-D.contactCap);
  }
  T.social = function (s, eventId, kind) {
    var e = T.get(s, eventId), id = s.player.charId, p = T.participant(e, id);
    if (!live(e) || !p || p.status !== 'active' || p.social[kind] || !present(s, id, e) || !T.eligibility(s, id, e).ok || s.turn < e.startTurn || s.turn >= e.closeTurn) return false;
    if (['introductions','gift'].indexOf(kind) < 0 || (kind === 'gift' && available(s, id) < 5)) return false;
    p.social[kind] = true;
    if (kind === 'gift') { pay(s, id, -5); pay(s, e.hostId, 5); s.player.prestige += 2; }
    if (e.hostId !== id) FB.adjustStanding(s, { kind:'character', id:e.hostId }, kind === 'gift' ? 6 : 3);
    touchContact(s, e);
    return true;
  };
  function attendanceDay(s, e, p) {
    if (!present(s, p.charId, e) || !T.eligibility(s, p.charId, e).ok) return;
    if (p.lastWork === s.turn) return;
    p.lastWork = s.turn;
    var d = D.tracks[p.track];
    if (d.wage) {
      p.workDays++;
      var due = p.terms.contract * Math.min(7, p.workDays) / 7 - p.paid;
      if (due > 0 && credit(s, e, 'work:' + p.charId + ':' + p.workDays, p.charId, 'services', due)) {
        p.paid += due; e.serviceCommitted = Math.max(0, e.serviceCommitted - due);
      }
    }
    if (trackRule(p.track).stake && p.tradeStake > 0 && s.turn >= e.closeTurn - 1) {
      // Existing merchant skill/chance and the local commodity stock are authoritative.
      // A programme may name the good its fair trades; otherwise the first market good.
      var named = T.outcomes(e.programme).tradeGood, goods = Object.keys(FBDATA.marketGoods || {}).sort();
      var good = named && own(FBDATA.marketGoods, named) ? named : goods[0];
      if (good) {
        var price = FB.marketPrice(s, e.provinceId, good), quantity = p.tradeStake / price;
        if (FB.marketTakeStock(s, e.provinceId, good, quantity)) {
          var chance = FB.namedChance(s, 'travel_trade'), multiplier = FB.rng() < chance ? 1.25 : 0.65;
          var proceeds = Math.floor(p.tradeStake * multiplier);
          p.tradeProfit = proceeds - p.terms.stake;
          p.tradeStake = 0; p.tradeSettled = true;
          FB.marketDeliverStock(s, e.provinceId, good, quantity);
          pay(s, p.charId, proceeds);
          if (player(s, p.charId)) s.player.circuit.earnings += proceeds - p.terms.stake;
        }
      }
    }
    if (player(s, p.charId) && !p.introduced) {
      p.introduced = true;
      queueIncident(s, e, p, 'rival');
    } else if (player(s, p.charId) && !p.incident) {
      var day = s.turn - e.startTurn, now;
      if ((now = incidentToday(e, 'preparation', day))) queueIncident(s, e, p, d.elite ? 'equipment' : 'recruitment', now.event);
      if (d.contest && (now = incidentToday(e, 'result', day))) queueIncident(s, e, p, 'result', now.event);
      if ((now = incidentToday(e, 'offer', day))) queueIncident(s, e, p, d.wage ? 'commission' : 'patron', now.event);
      if ((now = incidentToday(e, 'celebration', day))) queueIncident(s, e, p, 'celebration', now.event);
    }
  }
  /* The programme's incident of this kind when it falls on this festival day. */
  function incidentToday(e, kind, day) {
    var row = incidentAt(e.programme, kind);
    return row && row.day === day ? row : null;
  }
  function context(s, e, id, track, round, kind) {
    return { tournamentId:e.id, tournamentCharId:id, tournamentTrack:track, tournamentRound:round, locationId:e.provinceId,
      tournamentKind:kind, venue:T.venueName(s, e), tournamentHost:FB.fullName(character(s, e.hostId)) };
  }
  function queueRound(s, e, p, round) {
    var q = T.roundPreview(s, e.id, p.charId, rules().defaultTactic);
    var ctx = context(s, e, p.charId, p.track, round, 'round');
    ctx.injuryRisk = Math.round(q.injury * 100); ctx.severeRisk = Math.round(q.severe * 1000) / 10;
    ctx.roundNumber = round + 1;
    FB.queueEvent(s, 'scheduled_games_round', ctx);
  }
  function queueIncident(s, e, p, kind, event) {
    if (p.incident) return;
    p.incident = { kind:kind, serial:(p.incidentSerial || 0) + 1 };
    p.incidentSerial = p.incident.serial;
    FB.queueEvent(s, event || 'scheduled_games_' + kind, context(s, e, p.charId, p.track, p.incident.serial, kind));
  }
  T.contextValid = function (s, ctx) {
    var e = T.get(s, ctx.tournamentId), id = ctx.tournamentCharId, p = T.participant(e, id);
    if (!live(e) || id !== s.player.charId || !T.eligibility(s, id, e).ok) return false;
    if (ctx.tournamentKind === 'invitation') return s.turn < e.closeTurn;
    if (ctx.tournamentKind === 'host') return e.hostId === id && e.incidents.pending === ctx.tournamentRound;
    if (!p || p.status !== 'active' || p.track !== ctx.tournamentTrack || !present(s, id, e)) return false;
    if (ctx.tournamentKind === 'round') {
      var q = T.roundPreview(s, e.id, id, rules().defaultTactic);
      return !!q && q.ok && q.round === ctx.tournamentRound;
    }
    return !!p.incident && p.incident.kind === ctx.tournamentKind && p.incident.serial === ctx.tournamentRound;
  };
  T.incident = function (s, ctx, choice) {
    if (!T.contextValid(s, ctx) || ['care','firm','leave'].indexOf(choice) < 0) return false;
    if (ctx.tournamentKind === 'round' || ctx.tournamentKind === 'invitation') return false;
    var e = T.get(s, ctx.tournamentId), p = T.participant(e, ctx.tournamentCharId);
    if (ctx.tournamentKind === 'host') {
      e.incidents.pending = null;
      e.quality += choice === 'care' ? 2 : choice === 'firm' ? -1 : 0;
      if (choice !== 'leave') FB.adjustCountySupport(s, e.provinceId, choice === 'care' ? 2 : -2);
    } else {
      p.incident = null;
      if (choice === 'care') { p.fatigue = Math.max(0, p.fatigue - 2); touchContact(s, e); }
      if (choice === 'firm') { p.preparation++; p.fatigue++; }
      if (choice === 'care' && ctx.tournamentKind === 'commission') s.player.circuit.reputation += 2;
      if (choice === 'care' && ['patron','recruitment','celebration'].indexOf(ctx.tournamentKind) >= 0 && e.hostId !== s.player.charId) {
        FB.adjustStanding(s,{kind:'character',id:e.hostId},ctx.tournamentKind === 'celebration' ? 1 : 3);
      }
    }
    return true;
  };
  FB.fns = FB.fns || {};
  FB.fns.scheduled_games_valid = T.contextValid;
  FB.fns.scheduled_games_team = function (s, ctx) { return T.contextValid(s, ctx) && trackRule(ctx.tournamentTrack).resolution === 'team'; };
  ['conservative','balanced','aggressive','assist','withdraw'].forEach(function (tactic) {
    var key = 'scheduled_games_' + tactic;
    FB.fns[key] = function (s, ctx) {
      if (!T.contextValid(s, ctx)) return false;
      if (tactic === 'withdraw') return T.withdraw(s, ctx.tournamentId, ctx.tournamentCharId, false);
      return T.resolveRound(s, T.roundPreview(s, ctx.tournamentId, ctx.tournamentCharId, tactic));
    };
  });
  ['care','firm','leave'].forEach(function (choice) {
    FB.fns['scheduled_games_' + choice] = function (s, ctx) { return T.incident(s, ctx, choice); };
  });
  FB.fns.scheduled_games_open = function (s, ctx) {
    if (T.contextValid(s, ctx) && FB.ui.showTournament) FB.ui.showTournament(ctx.tournamentId);
  };
  FB.eventImpactAdapters = FB.eventImpactAdapters || {};
  function captured(s,ctx) {
    var p = T.participant(T.get(s,ctx.tournamentId),ctx.tournamentCharId);
    return p ? { fatigue:p.fatigue,preparation:p.preparation,reputation:s.player.circuit.reputation } : null;
  }
  ['conservative','balanced','aggressive','assist','withdraw','care','firm','leave','open'].forEach(function (kind) {
    FB.eventImpactAdapters['scheduled_games_' + kind] = {
      preview:function (s, ctx) {
        if (!T.contextValid(s, ctx)) return [];
        if (ctx.tournamentKind === 'round' && D.tactics[kind]) {
          var q = T.roundPreview(s,ctx.tournamentId,ctx.tournamentCharId,kind);
          return q && q.ok ? [{type:'system',system:'tournament',field:'round',scored:q.scored,power:q.power,
            chance:q.chance,injury:q.injury,severe:q.severe,fatigue:q.fatigue}] : [];
        }
        if (ctx.tournamentKind === 'host' && kind !== 'leave') return [{ type:'commonVoice', amount:kind === 'care' ? 2 : -2, provinceId:T.get(s, ctx.tournamentId).provinceId }];
        if (kind === 'withdraw') {
          var p = T.participant(T.get(s, ctx.tournamentId), ctx.tournamentCharId);
          return [{type:'gold',amount:p.feeUnused + p.forfeit + p.tradeStake + (p.wager || 0)}];
        }
        if (kind === 'care') {
          var resting = T.participant(T.get(s,ctx.tournamentId),ctx.tournamentCharId);
          var care = resting ? [{type:'system',system:'tournament',field:'fatigue',amount:-Math.min(2,resting.fatigue)}] : [];
          if (ctx.tournamentKind === 'commission') care.push({type:'system',system:'tournament',field:'reputation',amount:2});
          if (['patron','recruitment','celebration'].indexOf(ctx.tournamentKind) >= 0 && T.get(s,ctx.tournamentId).hostId !== s.player.charId) {
            care.push({type:'standing',targetKind:'character',targetId:T.get(s,ctx.tournamentId).hostId,amount:ctx.tournamentKind === 'celebration' ? 1 : 3});
          }
          return care;
        }
        if (kind === 'firm') return [{type:'system',system:'tournament',field:'preparation',amount:1},{type:'system',system:'tournament',field:'fatigue',amount:1}];
        return [];
      },
      capture:captured,
      report:function (s,before,ctx) {
        // The ordinary effect ledger already records money, prestige, health and support.
        var after = captured(s,ctx), out = [];
        if (before && after) ['fatigue','preparation','reputation'].forEach(function (key) {
          var delta = after[key] - before[key];
          if (delta) out.push({type:'system',system:'tournament',field:key,amount:delta,resolved:true});
        });
        return out;
      }
    };
  });
})();
