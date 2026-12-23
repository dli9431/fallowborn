/* Fallowborn: regional weather.
   Each county has one weather kind per season (data/climate.js), derived
   from the campaign's world seed, the year and season, and the county's
   seed point. A slow field of weather fronts covers the map: every front
   carries one value and a county takes the value of the nearest front in
   space and season, so neighbouring counties share weather, a front lasts
   about two seasons and the field drifts east from season to season
   (FBDATA.weatherRules holds these sizes). The
   county's climate zone then turns that value into a weather kind by its
   chances for the calendar season. A long climate episode
   (FBDATA.climateEpisodes) adds to or takes from a zone's chances in its
   years only, so the cold after the 536 eruptions makes hard frosts likelier
   in the zones it names and in no other year. Event triggers name weather
   kinds with weatherKinds (js/events.js), read at the event's county.

   Weather is derived and never saved. It draws nothing from any random
   stream: the seed is FB.creationScope (the world seed and bookmark, which
   seed-stability work keeps stable), hashed with FB.hashSeed. One byte per
   county holds a season's kinds; the array is built on the first read
   after a load or a season change and dropped when the campaign, world,
   seed or tables change. The county sheet shows it with next season's
   forecast.

   On top of the season's weather lies the weather of the day, which changes
   every few days (FBDATA.dayWeatherKinds and FBDATA.dayWeather in
   data/climate.js). A season is divided into steps, and a second field of
   smaller and faster fronts, with its own seed from the same source, gives
   every county a kind of day in each step by the days chances of its
   season's weather kind. A front also carries a second value that decides
   whether its rain falls as snow, against the snowShare of the county's
   zone, so snow covers a region. It is derived like the season's weather:
   nothing is saved or drawn, a step is worked out for all counties when it
   is first read, and only the steps around today are kept. The county sheet
   names it (FB.dayWeatherText), a host on the march loses or gains time by
   it day by day (march in js/armies.js), hosts use more supply on days of
   frost and snow (FB.armyProvisionUse in js/logistics.js), and horsemen and
   missile troops fight worse in a battle on a day of rain, snow or storm
   (FB.weatherBattleFactor). Event triggers name kinds of day and what lies
   on the ground with dayWeather (js/events.js).

   Snow lies on the ground after it fell, until a thaw (FB.snowLiesAt). That
   is always worked out from the same number of steps back, so a loaded game
   agrees with one that kept running. FB.weatherExpectedFactor gives the
   average effect of a season with its kinds of day, for plans that must not
   know which day brings what: route quotes, AI route choice, AI campaign
   timing, orders that weigh a fight to come (battlePower in js/armies.js)
   and supply reckoned ahead (FB.armyProvisionUseExpected) read it through
   FB.weatherExpectedAt.

   Weather takes part in war and supply through the existing hooks: a kind
   may set or clear its season's hardship and fairWeather flags
   (FB.seasonHasOn in js/climate.js, so supply loss and tournament dates
   follow), and its marchMult, drainMult and battleFactors multiply the
   terrain factors of march days, daily supply use and battle quality
   (js/armies.js, js/logistics.js). FB.weatherFactor gives the first two and
   FB.weatherBattleFactor the last for today, those of the kind of day and of
   lying snow included.

   Weather also takes part in harvests, food and herds: harvestMult scales
   the output of farming enterprises (FB.enterpriseYield in js/economy.js),
   a lean harvest market shock holds only in a county whose season or the
   one before had a harvestMult below 1 (FB.addMarketShock in
   js/market.js), and siteCapacity scales the renewing water, grazing and
   launching capacity of site resources (js/site_resources.js).

   The forecast is uncertain. FB.weatherForecast names next season's kind
   for a county, right or wrong: the player's stores keeper (the council
   seat with the market decision role, else the household steward) narrows
   it by stewardship, so a skilled keeper is right more often. The numbers
   and the skill stand in FBDATA.weatherRules. Whether a
   forecast is right comes from the same seeded hash as the weather (one
   roll per county and season that does not depend on skill, so a better
   keeper never turns a right forecast wrong), never from a random draw,
   and it reads and writes nothing saved. FB.weatherForecast with
   certain:true is the weather itself, for rules and tests.
   FB.dayWeatherOutlook does the same for the weather of the day in the next
   steps, about five days, each step less certain than the one before. It is
   there for the player to read, on the county sheet and on the card of a
   selected host: no rule and no AI may use it.

   AI rulers plan around it from the same factors: a campaign whose target
   has a costly forecast waits (FB.weatherForecastCost, js/wars.js), and an
   AI host's route search weighs each land leg by this season's supply weight
   (FB.weatherSupplyWeightAt, js/armies.js). */
window.FB = window.FB || {};

(function () {
  'use strict';

  const SEASON_DAYS = 90;
  const STEPS_AHEAD = 2;       // steps kept after today's, those of the outlook

  function own(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }
  function plain(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  /* An integer hash of the seed, a front cell and a salt, as a fraction
     in [0, 1). */
  function hash(seed, i, j, k, salt) {
    let h = (seed ^ Math.imul(salt + 1, 0x27d4eb2d)) | 0;
    h = Math.imul(h ^ i, 0x9e3779b1); h ^= h >>> 16;
    h = Math.imul(h ^ j, 0x85ebca77); h ^= h >>> 13;
    h = Math.imul(h ^ k, 0xc2b2ae3d); h ^= h >>> 16;
    h = Math.imul(h, 0x27d4eb2d); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }

  /* The front nearest to a seed-grid point (degrees) at time t: the season
     number (year * 4 + season) or the step number. fronts holds the degrees
     between front centres, the life of a front and the degrees it drifts
     east, both counted in the unit of t (FBDATA.weatherRules for seasons,
     FBDATA.dayWeather for steps). Returns one shared record, valid until the
     next call. */
  const nearest = { i:0, j:0, k:0 };
  function nearestFront(seed, X, Y, t, fronts) {
    const x = (X - fronts.drift * t) / fronts.degrees, y = Y / fronts.degrees, z = t / fronts.life;
    const ci = Math.floor(x), cj = Math.floor(y), ck = Math.floor(z);
    let best = Infinity, bi = ci, bj = cj, bk = ck;
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (let dk = -1; dk <= 1; dk++) {
          const i = ci + di, j = cj + dj, k = ck + dk;
          const fx = i + hash(seed, i, j, k, 0) - x;
          const fy = j + hash(seed, i, j, k, 1) - y;
          const fz = k + hash(seed, i, j, k, 2) - z;
          const d = fx * fx + fy * fy + fz * fz;
          if (d < best) { best = d; bi = i; bj = j; bk = k; }
        }
      }
    }
    nearest.i = bi; nearest.j = bj; nearest.k = bk;
    return nearest;
  }

  /* The values a front carries. Each is uniform and independent of the other
     and of where the front lies, so chances hold exactly on average. */
  function kindValue(seed, front) { return hash(seed, front.i, front.j, front.k, 3); }
  function snowValue(seed, front) { return hash(seed, front.i, front.j, front.k, 4); }

  /* The index in ids of the kind a front value gives by a table of chances,
     or -1 for no table or no chance above 0. Kinds are taken in the order of
     ids, which is that of their data table. */
  function kindFor(ids, chances, u) {
    if (!plain(chances)) return -1;
    let total = 0;
    for (let i = 0; i < ids.length; i++) {
      const w = chances[ids[i]];
      if (typeof w === 'number' && w > 0) total += w;
    }
    if (!(total > 0)) return -1;
    let at = u * total, last = -1;
    for (let i = 0; i < ids.length; i++) {
      const w = chances[ids[i]];
      if (!(typeof w === 'number' && w > 0)) continue;
      last = i;
      if (at < w) return i;
      at -= w;
    }
    return last;
  }

  function seasonIndex(year, season) {
    return (Math.floor(Number(year)) || 0) * 4 + (Math.floor(Number(season)) || 0);
  }

  let cache = null;

  /* The derived arrays belong to a seed scope, not to one state object, so
     a scratch copy of the state shares them. The last state read is
     remembered so the march and supply hooks, which ask once per route edge
     or host, skip rebuilding the scope string. */
  function cacheFor(state) {
    const world = FB.world;
    if (!state || !world || !Array.isArray(world.provs)) return null;
    const kinds = FBDATA.weatherKinds, zones = FBDATA.climateZones;
    const episodes = FBDATA.climateEpisodes;
    const dayKinds = FBDATA.dayWeatherKinds, timing = FBDATA.dayWeather;
    const rules = FBDATA.weatherRules;
    const startId = state.start ? state.start.id : undefined;
    if (cache && cache.state === state && cache.seedText === state.seed &&
        cache.startId === startId && cache.world === world && cache.kinds === kinds &&
        cache.zones === zones && cache.episodes === episodes &&
        cache.dayKinds === dayKinds && cache.timing === timing && cache.rules === rules &&
        cache.bookmark === FB.activeBookmark) return cache;
    const scope = FB.creationScope(state, 'weather');
    if (!cache || cache.world !== world || cache.scope !== scope ||
        cache.kinds !== kinds || cache.zones !== zones || cache.episodes !== episodes ||
        cache.dayKinds !== dayKinds || cache.timing !== timing || cache.rules !== rules ||
        cache.bookmark !== FB.activeBookmark) {
      cache = { world:world, scope:scope, kinds:kinds, zones:zones, episodes:episodes,
        dayKinds:dayKinds, timing:timing, rules:rules,
        bookmark:FB.activeBookmark, seed:FB.hashSeed(scope) | 0,
        daySeed:FB.hashSeed(FB.creationScope(state, 'dayWeather')) | 0,
        ids:plain(kinds) ? Object.keys(kinds) : [],
        dayIds:plain(dayKinds) ? Object.keys(dayKinds) : [], seasons:{}, steps:{}, lying:{} };
    }
    cache.state = state;
    cache.seedText = state.seed;
    cache.startId = startId;
    return cache;
  }

  /* Long climate episodes (FBDATA.climateEpisodes): the rows whose years
     cover a year, in table order. */
  function episodesIn(year) {
    const table = FBDATA.climateEpisodes, out = [];
    if (!plain(table)) return out;
    Object.keys(table).forEach(function (id) {
      const row = table[id];
      if (plain(row) && Array.isArray(row.years) && year >= row.years[0] && year <= row.years[1]) {
        out.push({ id:id, row:row });
      }
    });
    return out;
  }

  /* A zone's chances for one calendar season in a year, with the shifts of
     the episodes that name the zone in that year added to its own. A chance
     never falls below 0; when the shifts leave nothing above 0 the zone's own
     chances stand. Returns the zone's own table when no episode applies. */
  function chancesFor(ids, zone, year, calendar, episodes) {
    const base = zone && Array.isArray(zone.weather) ? zone.weather[calendar] : null;
    if (!plain(base)) return base || null;
    let shifted = null;
    episodes.forEach(function (episode) {
      const rows = plain(episode.row.zones) ? episode.row.zones[zone.id] : null;
      const shift = Array.isArray(rows) ? rows[calendar] : null;
      if (!plain(shift)) return;
      if (!shifted) shifted = {};
      Object.keys(shift).forEach(function (kind) {
        if (typeof shift[kind] === 'number' && isFinite(shift[kind])) {
          shifted[kind] = (shifted[kind] || 0) + shift[kind];
        }
      });
    });
    if (!shifted) return base;
    const out = {};
    let total = 0;
    ids.forEach(function (kind) {
      const usual = typeof base[kind] === 'number' && base[kind] > 0 ? base[kind] : 0;
      const w = Math.max(0, usual + (shifted[kind] || 0));
      if (w > 0) { out[kind] = w; total += w; }
    });
    return total > 0 ? out : base;
  }

  /* Build one season's byte array: 0 for no weather, else 1 + the kind's
     index in FBDATA.weatherKinds. */
  function buildSeason(c, t) {
    const provs = c.world.provs, scale = FB.proj && FB.proj.scale > 0 ? FB.proj.scale : 1;
    const calendar = ((t % 4) + 4) % 4;
    const year = Math.floor(t / 4);
    const episodes = episodesIn(year);
    const fronts = { degrees:c.rules.frontDegrees, life:c.rules.frontSeasons, drift:c.rules.driftDegrees };
    const out = new Uint8Array(provs.length);
    const zoneCache = {};
    for (let n = 0; n < provs.length; n++) {
      const pr = provs[n];
      const zoneId = FB.climateZoneOf(pr.id);
      if (!zoneId) continue;
      if (!own(zoneCache, zoneId)) {
        const zone = FB.climateZone(zoneId);
        zoneCache[zoneId] = zone ? chancesFor(c.ids, { id:zoneId, weather:zone.weather }, year, calendar, episodes) : null;
      }
      const chances = zoneCache[zoneId];
      if (!chances) continue;
      const front = nearestFront(c.seed, pr.sx / scale, pr.sy / scale, t, fronts);
      out[n] = kindFor(c.ids, chances, kindValue(c.seed, front)) + 1;
    }
    return out;
  }

  function seasonTable(state, t) {
    const c = cacheFor(state);
    if (!c) return null;
    if (!c.seasons[t]) {
      /* Keep the seasons rules read: last season to three ahead of today,
         which covers the forecast and the tournament notice window. */
      const now = state.date ? seasonIndex(state.date.year, state.date.season) : t;
      Object.keys(c.seasons).forEach(function (key) {
        const k = Number(key);
        if (k < now - 1 || k > now + 3) delete c.seasons[key];
      });
      c.seasons[t] = buildSeason(c, t);
    }
    return c.seasons[t];
  }

  /* The share of rain that falls as snow in a zone, 0 to 1, for a calendar
     season; 0 in a zone without snowShare. */
  function zoneSnowShare(zoneId, calendar) {
    const zone = FB.climateZone(zoneId);
    const share = zone && Array.isArray(zone.snowShare) ? Number(zone.snowShare[calendar]) : 0;
    return share > 0 ? share : 0;
  }

  /* For each kind of day in ids, the index of the kind it becomes as snow,
     or -1. */
  function snowForms(dayKinds, ids) {
    return ids.map(function (id) { return ids.indexOf(dayKinds[id].asSnow); });
  }

  /* How often each kind of day in ids comes up by a season's chances, with
     the snow share of a kind moved to the kind it becomes as snow. Returns
     { odds, total }, the odds in the order of ids. */
  function dayOdds(ids, days, asSnow, share) {
    const odds = ids.map(function () { return 0; });
    let total = 0;
    ids.forEach(function (id, i) {
      const w = days[id];
      if (!(typeof w === 'number' && w > 0)) return;
      const snow = asSnow[i] >= 0 ? share : 0;
      total += w;
      odds[i] += w * (1 - snow);
      if (snow > 0) odds[asSnow[i]] += w * snow;
    });
    return { odds:odds, total:total };
  }

  /* Build one step's byte array: 0 for no weather of the day, else 1 + the
     kind's index in FBDATA.dayWeatherKinds. The season's table gives each
     county the chances, so a county without weather has none here. */
  function buildStep(state, c, step) {
    const provs = c.world.provs, scale = FB.proj && FB.proj.scale > 0 ? FB.proj.scale : 1;
    const t = Math.floor(step / c.timing.steps), calendar = ((t % 4) + 4) % 4;
    const seasons = seasonTable(state, t);
    const fronts = { degrees:c.timing.frontDegrees, life:c.timing.frontSteps, drift:c.timing.driftDegrees };
    // by the season byte: the chances of the kinds of day
    const chances = [null].concat(c.ids.map(function (id) {
      return plain(c.kinds[id]) && plain(c.kinds[id].days) ? c.kinds[id].days : null;
    }));
    const asSnow = snowForms(c.dayKinds, c.dayIds);
    const out = new Uint8Array(provs.length);
    for (let n = 0; n < provs.length; n++) {
      const days = chances[seasons[n]];
      if (!days) continue;
      const pr = provs[n];
      const front = nearestFront(c.daySeed, pr.sx / scale, pr.sy / scale, step, fronts);
      let kind = kindFor(c.dayIds, days, kindValue(c.daySeed, front));
      if (kind >= 0 && asSnow[kind] >= 0 &&
          snowValue(c.daySeed, front) < zoneSnowShare(FB.climateZoneOf(pr.id), calendar)) kind = asSnow[kind];
      out[n] = kind + 1;
    }
    return out;
  }

  /* Drop the tables of steps no rule reads any more: those before the steps
     a fall of snow is remembered for and those after the next few. */
  function dropSteps(state, c, tables, step) {
    const now = state.date ? FB.dayWeatherStep(state.date) : step;
    Object.keys(tables).forEach(function (key) {
      const k = Number(key);
      if (k < now - c.timing.snowLiesSteps || k > now + STEPS_AHEAD) delete tables[key];
    });
  }

  function stepTable(state, step) {
    const c = cacheFor(state);
    if (!c || !plain(c.timing) || !c.dayIds.length) return null;
    if (!c.steps[step]) {
      dropSteps(state, c, c.steps, step);
      c.steps[step] = buildStep(state, c, step);
    }
    return c.steps[step];
  }

  /* What lies on the ground after a row of steps, oldest first: 0 for
     nothing, else the value in the row of the kind that fell. A kind with
     lying covers the ground; a kind with thaw clears it after enough steps in
     a row, where the snow share of the last of them is below its limit. row
     holds 0 or 1 + the index of a kind of day for each step, records holds
     the kinds under those values, and shares the snow share of each step. */
  function lyingAfter(records, row, shares) {
    let lies = 0, last = 0, run = 0;
    for (let i = 0; i < row.length; i++) {
      const value = row[i], kind = records[value];
      run = value === last ? run + 1 : 1;
      last = value;
      if (!kind) continue;
      if (plain(kind.lying)) lies = value;
      else if (lies && plain(kind.thaw) && run >= kind.thaw.steps &&
          (kind.thaw.belowSnowShare === undefined || shares[i] < kind.thaw.belowSnowShare)) lies = 0;
    }
    return lies;
  }

  /* The records of the kinds of day by the value their tables hold. */
  function dayRecords(dayKinds, ids) {
    return [null].concat(ids.map(function (id) { return plain(dayKinds[id]) ? dayKinds[id] : null; }));
  }
  function anyLies(records) {
    return records.some(function (kind) { return !!kind && plain(kind.lying); });
  }

  /* Build the byte array of what lies on the ground in one step, with the
     values of buildStep. The last snowLiesSteps steps and the step itself are
     always read in full, whatever was worked out before. */
  function buildLying(state, c, step) {
    const provs = c.world.provs, length = c.timing.snowLiesSteps + 1;
    const records = dayRecords(c.dayKinds, c.dayIds), out = new Uint8Array(provs.length);
    if (!anyLies(records)) return out;
    const tables = [], calendars = [], row = new Uint8Array(length), zoneShares = {};
    for (let i = 0; i < length; i++) {
      const at = step - length + 1 + i;
      tables.push(stepTable(state, at));
      calendars.push(((Math.floor(at / c.timing.steps) % 4) + 4) % 4);
    }
    for (let n = 0; n < provs.length; n++) {
      let fell = false;
      for (let i = 0; i < length; i++) {
        row[i] = tables[i][n];
        if (row[i] && records[row[i]] && records[row[i]].lying) fell = true;
      }
      if (!fell) continue;
      const zoneId = FB.climateZoneOf(provs[n].id);
      if (!own(zoneShares, zoneId)) {
        zoneShares[zoneId] = calendars.map(function (calendar) { return zoneSnowShare(zoneId, calendar); });
      }
      out[n] = lyingAfter(records, row, zoneShares[zoneId]);
    }
    return out;
  }

  function lyingTable(state, step) {
    const c = cacheFor(state);
    if (!c || !plain(c.timing) || !c.dayIds.length) return null;
    if (!c.lying[step]) {
      dropSteps(state, c, c.lying, step);
      c.lying[step] = buildLying(state, c, step);
    }
    return c.lying[step];
  }

  FB.weatherKind = function (id) {
    const kinds = FBDATA.weatherKinds || {};
    return typeof id === 'string' && own(kinds, id) && plain(kinds[id]) ? kinds[id] : null;
  };

  /* Ids of the long climate episodes that cover a year and name a zone
     (every episode covering the year when no zone is given). */
  FB.climateEpisodesAt = function (year, zoneId) {
    return episodesIn(Math.floor(Number(year))).filter(function (episode) {
      return zoneId === undefined ||
        (plain(episode.row.zones) && own(episode.row.zones, zoneId));
    }).map(function (episode) { return episode.id; });
  };

  /* A zone's weather chances in a year and calendar season with the
     episodes of that year applied (a copy; kinds with no chance are left
     out), or null for a zone without weather. */
  FB.weatherChancesAt = function (zoneId, year, season) {
    const zone = FB.climateZone(zoneId), ids = plain(FBDATA.weatherKinds) ? Object.keys(FBDATA.weatherKinds) : [];
    if (!zone || !Array.isArray(zone.weather)) return null;
    const calendar = ((Math.floor(Number(season)) || 0) % 4 + 4) % 4, y = Math.floor(Number(year));
    const chances = chancesFor(ids, { id:zoneId, weather:zone.weather }, y, calendar, episodesIn(y));
    return plain(chances) ? Object.assign({}, chances) : null;
  };

  /* A county's weather kind in a given year and calendar season, or null
     when its zone has no weather. */
  FB.weatherKindAt = function (state, countyId, year, season) {
    const c = cacheFor(state);
    const pr = c && c.world.byId ? c.world.byId[countyId] : null;
    if (!pr) return null;
    const table = seasonTable(state, seasonIndex(year, season));
    const value = table ? table[pr.idx] : 0;
    return value ? c.ids[value - 1] : null;
  };

  /* Today's weather in a county. */
  FB.weatherAt = function (state, countyId) {
    if (!state || !state.date) return null;
    return FB.weatherKindAt(state, countyId, state.date.year, state.date.season);
  };

  /* The number of the step a date (year, season, day 1 to 90) falls in,
     counted through all seasons; a season's first day always starts a step.
     Null without a timing table. */
  FB.dayWeatherStep = function (date) {
    const timing = FBDATA.dayWeather;
    if (!date || !plain(timing) || !(timing.steps > 0)) return null;
    const day = FB.clamp(Math.floor(Number(date.day)) || 1, 1, SEASON_DAYS);
    return seasonIndex(date.year, date.season) * timing.steps +
      Math.floor((day - 1) * timing.steps / SEASON_DAYS);
  };

  /* A county's kind of day (an id in FBDATA.dayWeatherKinds) in a step
     (FB.dayWeatherStep), or null when it has none: its zone has no weather
     or its season's weather kind names no days. */
  FB.dayWeatherKindAt = function (state, countyId, step) {
    const c = cacheFor(state);
    const pr = c && c.world.byId ? c.world.byId[countyId] : null;
    if (!pr || typeof step !== 'number' || !isFinite(step)) return null;
    const table = stepTable(state, Math.floor(step));
    const value = table ? table[pr.idx] : 0;
    return value ? c.dayIds[value - 1] : null;
  };

  /* Today's weather of the day in a county. */
  FB.dayWeatherAt = function (state, countyId) {
    if (!state || !state.date) return null;
    return FB.dayWeatherKindAt(state, countyId, FB.dayWeatherStep(state.date));
  };

  /* The kind of day that lies on the ground in a county (an id in
     FBDATA.dayWeatherKinds, shipped only snow), or null when nothing does. It
     lies from the step it falls in until a thaw, or until it fell more than
     snowLiesSteps steps ago. step is today's when left out. */
  FB.snowLiesAt = function (state, countyId, step) {
    const at = step === undefined && state && state.date ? FB.dayWeatherStep(state.date) : step;
    const c = cacheFor(state);
    const pr = c && c.world.byId ? c.world.byId[countyId] : null;
    if (!pr || typeof at !== 'number' || !isFinite(at)) return null;
    const table = lyingTable(state, Math.floor(at));
    const value = table ? table[pr.idx] : 0;
    return value ? c.dayIds[value - 1] : null;
  };

  /* Forecast reliability: right with probability forecastBase +
     forecastPerSkill * the keeper's skill, capped at forecastMax
     (FBDATA.weatherRules). A county whose zone has only one kind that season
     is always right. */
  FB.weatherForecastAccuracy = function (skill) {
    const value = Number(skill), rules = FBDATA.weatherRules;
    const points = isFinite(value) && value > 0 ? value : 0;
    return Math.min(rules.forecastMax, rules.forecastBase + rules.forecastPerSkill * points);
  };

  function aliveChar(state, id) {
    const c = id !== undefined && id !== null && state.chars ? state.chars[id] : null;
    return c && !c.dead ? c : null;
  }

  /* Who keeps the player's stores: { source, charId, skill }. In a realm
     with a formed council the seat holding the market decision role (the
     treasurer) keeps them; otherwise the household steward, a paid retainer
     or a family member in the office. skill is that person's forecastSkill
     (FBDATA.weatherRules, shipped stewardship). source is 'council',
     'household' or 'none'. Pure reads. */
  FB.weatherKeeper = function (state) {
    const none = { source:'none', charId:null, skill:0 };
    if (!state || !state.player) return none;
    let char = null, source = 'none';
    const seat = FB.councilDecisionSeat ? FB.councilDecisionSeat(state, 'market') : null;
    if (seat && seat.holderId && FB.realmRulerCharacterSnapshot) {
      char = aliveChar(state, (FB.realmRulerCharacterSnapshot(state, seat.holderId) || {}).id);
      if (char) source = 'council';
    }
    if (!char) {
      const retainers = Array.isArray(state.player.retainers) ? state.player.retainers : [];
      for (let i = 0; i < retainers.length && !char; i++) {
        if (retainers[i] && retainers[i].office === 'steward') {
          char = aliveChar(state, retainers[i].charId);
        }
      }
      const family = state.player.familyOffices;
      if (!char && plain(family) && own(family, 'steward')) char = aliveChar(state, family.steward);
      if (char) source = 'household';
    }
    if (!char) return none;
    const counts = FBDATA.weatherRules.forecastSkill;
    const skill = FB.skillSnapshot ? FB.skillSnapshot(state, char, counts) : FB.skillOf(char, counts);
    return { source:source, charId:char.id, skill:skill };
  };

  /* Next season's forecast in a county: { kind, year, season, accuracy }
     with the calendar season, or null. accuracy is the chance the kind is
     right (1 when the zone has no other kind that season). options.skill
     replaces the keeper's skill; options.certain returns the
     weather itself. */
  FB.weatherForecast = function (state, countyId, options) {
    if (!state || !state.date) return null;
    const t = seasonIndex(state.date.year, state.date.season) + 1;
    const year = Math.floor(t / 4), season = t - year * 4;
    const truth = FB.weatherKindAt(state, countyId, year, season);
    if (!truth) return null;
    const opts = options || {};
    const sure = { kind:truth, year:year, season:season, accuracy:1 };
    const c = opts.certain ? null : cacheFor(state);
    const pr = c && c.world.byId ? c.world.byId[countyId] : null;
    if (!pr) return sure;
    const zone = FB.climateZone(FB.climateZoneOf(countyId));
    const chances = zone && Array.isArray(zone.weather) ? zone.weather[season] : null;
    const others = [];
    let total = 0;
    for (let i = 0; plain(chances) && i < c.ids.length; i++) {
      const w = chances[c.ids[i]];
      if (c.ids[i] !== truth && typeof w === 'number' && w > 0) { others.push(i); total += w; }
    }
    if (!others.length) return sure;
    const accuracy = FB.weatherForecastAccuracy(
      opts.skill !== undefined ? opts.skill : FB.weatherKeeper(state).skill);
    const out = { kind:truth, year:year, season:season, accuracy:accuracy };
    if (hash(c.seed, pr.idx, t, 0, 4) < accuracy) return out;
    let at = hash(c.seed, pr.idx, t, 0, 5) * total;
    out.kind = c.ids[others[others.length - 1]];
    for (let i = 0; i < others.length; i++) {
      const w = chances[c.ids[others[i]]];
      if (at < w) { out.kind = c.ids[others[i]]; break; }
      at -= w;
    }
    return out;
  };

  /* The outlook on the weather of the day in a county: a list of
     { kind, step, accuracy } for the next STEPS_AHEAD steps, nearest first.
     kind is a kind of day, right or wrong, step its number
     (FB.dayWeatherStep) and accuracy the chance that it is right: that of the
     season's forecast by the keeper's skill for the nearest step, and
     FBDATA.weatherRules.outlookStepMult times the one before for each later
     step; 1 when no other kind can come up. A wrong kind is another one of
     that season, by its odds. The roll belongs to the county and the step, so
     a better keeper never turns a right outlook wrong, and one that was right
     stays right as its day comes nearer. A step without weather of the day is
     left out. options.skill replaces the keeper's skill.
     Only the player sees it: no rule and no AI may read it. */
  FB.dayWeatherOutlook = function (state, countyId, options) {
    const out = [], c = cacheFor(state);
    const pr = c && c.world.byId ? c.world.byId[countyId] : null;
    const today = pr && state.date ? FB.dayWeatherStep(state.date) : null;
    if (today === null) return out;
    const zoneId = FB.climateZoneOf(countyId), asSnow = snowForms(c.dayKinds || {}, c.dayIds);
    let accuracy = FB.weatherForecastAccuracy(
      options && options.skill !== undefined ? options.skill : FB.weatherKeeper(state).skill);
    for (let step = today + 1; step <= today + STEPS_AHEAD; step++) {
      if (step > today + 1) accuracy *= c.rules.outlookStepMult;
      const truth = FB.dayWeatherKindAt(state, countyId, step);
      if (!truth) continue;
      const t = Math.floor(step / c.timing.steps), year = Math.floor(t / 4), season = t - year * 4;
      const days = FB.weatherKind(FB.weatherKindAt(state, countyId, year, season)).days;
      const odds = dayOdds(c.dayIds, days, asSnow, zoneSnowShare(zoneId, season)).odds, others = {};
      c.dayIds.forEach(function (id, i) { if (id !== truth) others[id] = odds[i]; });
      const other = kindFor(c.dayIds, others, hash(c.daySeed, pr.idx, step, 0, 6));
      const right = other < 0 || hash(c.daySeed, pr.idx, step, 0, 5) < accuracy;
      out.push({ kind:right ? truth : c.dayIds[other], step:step, accuracy:other < 0 ? 1 : accuracy });
    }
    return out;
  };

  /* The weather kind record a county has today, or null. */
  function todayKind(state, countyId) {
    return state && state.date ? FB.weatherKind(FB.weatherAt(state, countyId)) : null;
  }

  /* A multiplier field of a record; 1 when there is no record or it leaves
     the field out. */
  function factorOf(record, field) {
    const value = record ? Number(record[field]) : NaN;
    return isFinite(value) && value > 0 ? value : 1;
  }

  /* What the weather of the day does to one effect in a county today, read
     from a record with effectOf: that of the kind of day, and while another
     kind lies on the ground that of its lying record too. 1 without a kind of
     day. What lies is worked out only if a lying record changes the effect. */
  function dayEffect(state, countyId, effectOf) {
    const today = FB.dayWeatherAt(state, countyId);
    if (!today) return 1;
    const kinds = FBDATA.dayWeatherKinds;
    const lies = Object.keys(kinds).some(function (id) {
      return plain(kinds[id].lying) && effectOf(kinds[id].lying) !== 1;
    }) ? FB.snowLiesAt(state, countyId) : null;
    return effectOf(kinds[today]) * (lies && lies !== today ? effectOf(kinds[lies].lying) : 1);
  }

  /* The multiplier fields a kind of day may have; harvests follow the season
     alone. */
  const DAY_FIELDS = { marchMult:true, drainMult:true };

  /* A multiplier field of today's weather in a county (harvestMult,
     marchMult or drainMult): that of the season's weather kind times that of
     the weather of the day. 1 when the county has no weather or its kinds
     leave the field out. FB.weatherExpectedAt is its average over a season. */
  FB.weatherFactor = function (state, countyId, field) {
    const season = factorOf(todayKind(state, countyId), field);
    if (!own(DAY_FIELDS, field)) return season;
    return season * dayEffect(state, countyId, function (record) { return factorOf(record, field); });
  };

  /* The battle quality multiplier a record gives a unit class: its
     battleFactors entry for the class id, else for the class's role
     (data/units.js), else 1. */
  function battleFactorOf(kind, classId) {
    const factors = kind && plain(kind.battleFactors) ? kind.battleFactors : null;
    if (!factors) return 1;
    let value = own(factors, classId) ? Number(factors[classId]) : NaN;
    if (!isFinite(value)) {
      const classes = FBDATA.unitClasses || {};
      const def = own(classes, classId) ? classes[classId] : null;
      const role = def && typeof def.role === 'string' ? def.role : null;
      value = role && own(factors, role) ? Number(factors[role]) : NaN;
    }
    return isFinite(value) && value > 0 ? value : 1;
  }

  /* The battle quality multiplier today's weather in a county gives a unit
     class: that of the season's weather kind times that of the weather of the
     day. FB.weatherExpectedAt with battleFactors is its average over a season. */
  FB.weatherBattleFactor = function (state, countyId, classId) {
    function effectOf(record) { return battleFactorOf(record, classId); }
    return effectOf(todayKind(state, countyId)) * dayEffect(state, countyId, effectOf);
  };

  /* Averages over the kinds of day come from the tables, not from a campaign;
     like the arrays above they are dropped with the world, in case a table was
     changed in place while it was made. How often snow lies has no short
     formula, because a front lasts longer than a step. It is counted on a
     fixed sample instead: SAMPLE_ROWS places far apart, each with the front
     values of one row of steps, from a seed of its own, so every campaign gets
     the same numbers. */
  const SAMPLE_SEED = 476867;
  const SAMPLE_ROWS = 1500;
  let averages = null;

  function averagesNow() {
    const a = averages;
    if (!a || a.world !== FB.world || a.kinds !== FBDATA.weatherKinds ||
        a.zones !== FBDATA.climateZones || a.dayKinds !== FBDATA.dayWeatherKinds ||
        a.timing !== FBDATA.dayWeather || a.classes !== FBDATA.unitClasses) {
      averages = { world:FB.world, kinds:FBDATA.weatherKinds, zones:FBDATA.climateZones,
        dayKinds:FBDATA.dayWeatherKinds, timing:FBDATA.dayWeather, classes:FBDATA.unitClasses,
        sample:null, lying:{}, values:{} };
    }
    return averages;
  }

  function sampleFronts(timing) {
    const length = timing.snowLiesSteps + 1;
    const kinds = new Float64Array(SAMPLE_ROWS * length), snow = new Float64Array(SAMPLE_ROWS * length);
    const fronts = { degrees:timing.frontDegrees, life:timing.frontSteps, drift:timing.driftDegrees };
    for (let n = 0; n < SAMPLE_ROWS; n++) {
      // more than five fronts from the row before, at another place in the grid
      const X = n * 5.37 * timing.frontDegrees, Y = n * 3.71 * timing.frontDegrees;
      for (let i = 0; i < length; i++) {
        const front = nearestFront(SAMPLE_SEED, X, Y, n + i, fronts);
        kinds[n * length + i] = kindValue(SAMPLE_SEED, front);
        snow[n * length + i] = snowValue(SAMPLE_SEED, front);
      }
    }
    return { length:length, kinds:kinds, snow:snow };
  }

  /* For each kind of day, the share of its days on which each other kind
     lies on the ground, as [day][lying], in a long season with these chances
     and this snow share. */
  function lyingShares(a, ids, days, asSnow, share) {
    if (!a.sample) a.sample = sampleFronts(a.timing);
    const sample = a.sample, length = sample.length;
    const records = dayRecords(a.dayKinds, ids);
    const row = new Uint8Array(length), shares = [], seen = ids.map(function () { return 0; });
    const out = ids.map(function () { return ids.map(function () { return 0; }); });
    for (let i = 0; i < length; i++) shares.push(share);
    for (let n = 0; n < SAMPLE_ROWS; n++) {
      for (let i = 0; i < length; i++) {
        let kind = kindFor(ids, days, sample.kinds[n * length + i]);
        if (kind >= 0 && asSnow[kind] >= 0 && sample.snow[n * length + i] < share) kind = asSnow[kind];
        row[i] = kind + 1;
      }
      const day = row[length - 1] - 1, lies = lyingAfter(records, row, shares) - 1;
      seen[day]++;
      if (lies >= 0 && lies !== day) out[day][lies]++;
    }
    return out.map(function (counts, day) {
      return counts.map(function (count) { return seen[day] ? count / seen[day] : 0; });
    });
  }

  /* The average over a season's days of what its kinds of day do to one
     effect, read from a record with effectOf. The kinds count by their odds;
     on a day when another kind lies on the ground, the effect of its lying
     record multiplies the day's own. Exactly 1 when no kind that can come up
     changes the effect. */
  function dayAverage(a, kindId, zoneId, calendar, effectOf) {
    const kind = FB.weatherKind(kindId), days = kind ? kind.days : null;
    if (!plain(days) || !plain(a.dayKinds) || !plain(a.timing)) return 1;
    const ids = Object.keys(a.dayKinds), share = zoneSnowShare(zoneId, calendar);
    const asSnow = snowForms(a.dayKinds, ids);
    const counted = dayOdds(ids, days, asSnow, share), odds = counted.odds, total = counted.total;
    if (!(total > 0)) return 1;
    const falling = ids.map(function (id) { return effectOf(a.dayKinds[id]); });
    const lying = ids.map(function (id) {
      return plain(a.dayKinds[id].lying) ? effectOf(a.dayKinds[id].lying) : 1;
    });
    function acts(value, i) { return odds[i] > 0 && value !== 1; }
    const lies = lying.some(acts);
    if (!lies && !falling.some(acts)) return 1;
    let shares = null;
    if (lies) {
      const key = kindId + '|' + zoneId + '|' + calendar;
      shares = a.lying[key] || (a.lying[key] = lyingShares(a, ids, days, asSnow, share));
    }
    let sum = 0;
    for (let i = 0; i < ids.length; i++) {
      if (!(odds[i] > 0)) continue;
      let ground = 1;
      for (let j = 0; shares && j < ids.length; j++) ground += shares[i][j] * (lying[j] - 1);
      sum += odds[i] * falling[i] * ground;
    }
    return sum / total;
  }

  /* The factor to expect over a season in a climate zone: the weather kind's
     own times the average of its kinds of day. field is marchMult, drainMult,
     harvestMult, or battleFactors with a unit class. It names no day and no
     campaign, so a plan that reads it gives nothing away. Worked out once and
     kept until a table changes. */
  FB.weatherExpectedFactor = function (kindId, zoneId, season, field, classId) {
    const kind = FB.weatherKind(kindId);
    if (!kind) return 1;
    const calendar = ((Math.floor(Number(season)) || 0) % 4 + 4) % 4;
    const a = averagesNow();
    const key = kindId + '|' + zoneId + '|' + calendar + '|' + field + '|' + (classId || '');
    if (!own(a.values, key)) {
      const effectOf = field === 'battleFactors'
        ? function (record) { return battleFactorOf(record, classId); }
        : function (record) { return factorOf(record, field); };
      a.values[key] = effectOf(kind) * dayAverage(a, kindId, zoneId, calendar, effectOf);
    }
    return a.values[key];
  };

  /* The factor to expect in a county over a year's calendar season, from its
     weather kind then and its climate zone; 1 when it has no weather. Route
     quotes and AI planning read this, never the weather of a day. */
  FB.weatherExpectedAt = function (state, countyId, year, season, field, classId) {
    const kind = FB.weatherKindAt(state, countyId, year, season);
    return kind ? FB.weatherExpectedFactor(kind, FB.climateZoneOf(countyId), season, field, classId) : 1;
  };

  /* Whether a county's weather in a year and calendar season sets (true)
     or clears (false) a season flag such as hardship or fairWeather; null
     when the weather leaves the season kind's flag alone. */
  FB.weatherFlagAt = function (state, countyId, year, season, property) {
    const kind = FB.weatherKind(FB.weatherKindAt(state, countyId, year, season));
    return kind && typeof kind[property] === 'boolean' ? kind[property] : null;
  };

  /* The harvestMult of a county's weather in a year and calendar season;
     1 when the county has no weather or the kind leaves it out. */
  function harvestMultAt(state, countyId, year, season) {
    const kind = FB.weatherKind(FB.weatherKindAt(state, countyId, year, season));
    const value = kind ? Number(kind.harvestMult) : NaN;
    return isFinite(value) && value > 0 ? value : 1;
  }

  /* Whether a county had a bad harvest season: the lower harvestMult of
     today's season and the season before, when it is below 1; else null.
     A lean harvest market shock holds only there, never from a roll. */
  FB.weatherLeanHarvest = function (state, countyId) {
    if (!state || !state.date || !countyId) return null;
    const t = seasonIndex(state.date.year, state.date.season);
    let low = 1;
    for (let back = 0; back <= 1; back++) {
      const at = t - back, year = Math.floor(at / 4);
      low = Math.min(low, harvestMultAt(state, countyId, year, at - year * 4));
    }
    return low < 1 ? low : null;
  };

  /* The siteCapacity multiplier of a county's weather for one site unit
     (water, grazing or launching) in a year and calendar season; 1 when
     the county has no weather or the kind leaves the unit out. */
  FB.weatherSiteCapacity = function (state, countyId, unit, year, season) {
    const kind = FB.weatherKind(FB.weatherKindAt(state, countyId, year, season));
    const table = kind && plain(kind.siteCapacity) ? kind.siteCapacity : null;
    const value = table && own(table, unit) ? Number(table[unit]) : NaN;
    return isFinite(value) && value >= 0 ? value : 1;
  };

  /* The supply weight of a county's season: the drainMult to expect of its
     weather times balance.supplyWinterDrainMult when the season carries
     hardship there (season kind or weather), the two factors daily supply
     use reads (js/armies.js, js/logistics.js). 1 for a mild season. AI route
     choice reads it for this season and campaign timing for the next. */
  FB.weatherSupplyWeightAt = function (state, countyId, year, season) {
    const hard = FB.seasonHasOn
      ? FB.seasonHasOn(state, countyId, year, season, 'hardship') : false;
    const winter = Number(FBDATA.balance && FBDATA.balance.supplyWinterDrainMult);
    return FB.weatherExpectedAt(state, countyId, year, season, 'drainMult') *
      (hard ? (isFinite(winter) && winter > 0 ? winter : 1.4) : 1);
  };

  /* Next season's campaign cost in a county: the forecast's supply weight
     times the march factor to expect, so a hard winter or a muddy season
     costs a host more days and more supply. 1 for a mild season. */
  FB.weatherForecastCost = function (state, countyId) {
    if (!state || !state.date) return 1;
    const t = seasonIndex(state.date.year, state.date.season) + 1;
    const year = Math.floor(t / 4), season = t - year * 4;
    return FB.weatherSupplyWeightAt(state, countyId, year, season) *
      FB.weatherExpectedAt(state, countyId, year, season, 'marchMult');
  };

  /* Drop the derived arrays, for a table change made in place. */
  FB.weatherReset = function () { cache = null; averages = null; };

  FB.weatherKindName = function (state, id) {
    const def = FB.weatherKind(id);
    return def ? FB.dataText(state, null, 'weatherKind', id, def, 'name', {}) : String(id || '');
  };

  function changeText(mult) {
    const percent = Math.round((Number(mult) - 1) * 100);
    return (percent > 0 ? '+' : '') + percent + '%';
  }
  function changed(mult) {
    return typeof mult === 'number' && isFinite(mult) && mult > 0 &&
      Math.round((mult - 1) * 100) !== 0;
  }

  /* The march speed a factor of march days leaves: half the speed for twice
     the days. The player reads speed, like the march speed of modifiers, so a
     minus is always the slower march. */
  function marchSpeed(march) { return 1 / march; }

  /* Phrases for the effects on hosts and harvests, in a fixed order: march
     speed, harvest, supply use, then battle quality by unit class, classes
     with the same change together. march is a factor of march days. battleOf
     gives a class's multiplier; null leaves battles out. */
  function changeParts(state, march, harvest, supply, battleOf) {
    const out = [], speed = marchSpeed(march);
    if (changed(speed)) out.push(FB.T('march speed {change}', { change:changeText(speed) }));
    if (changed(harvest)) out.push(FB.T('harvest {change}', { change:changeText(harvest) }));
    if (changed(supply)) out.push(FB.T('supply use {change}', { change:changeText(supply) }));
    if (!battleOf) return out;
    const classes = FBDATA.unitClasses || {}, groups = [], byChange = {};
    Object.keys(classes).forEach(function (classId) {
      const value = battleOf(classId);
      if (!changed(value)) return;
      const text = changeText(value);
      if (!own(byChange, text)) { byChange[text] = { change:text, names:[] }; groups.push(byChange[text]); }
      byChange[text].names.push(FB.dataText(state, null, 'unitClass', classId, classes[classId], 'name', {}));
    });
    groups.forEach(function (group) {
      out.push(FB.T('{units} in battle {change}', { units:group.names.join(', '), change:group.change }));
    });
    return out;
  }

  /* The kinds of day bring every season a few percent of everything. An
     average they move by less than this many percent is not worth a phrase. */
  const USUAL_LEAST = 5;

  /* What a usual season of a weather kind costs in one field: the average with
     its kinds of day (FB.weatherExpectedFactor), or the kind's own factor when
     the days hardly move it. place may name a climate zone and a calendar
     season; without them the average is that of a land without snow. */
  function usualFactor(kindId, place, field, classId) {
    const kind = FB.weatherKind(kindId);
    const base = field === 'battleFactors' ? battleFactorOf(kind, classId) : factorOf(kind, field);
    const value = FB.weatherExpectedFactor(kindId, place && place.zone, place && place.season, field, classId);
    return Math.abs(Math.round((value / base - 1) * 100)) >= USUAL_LEAST ? value : base;
  }

  /* What a usual season of a weather kind does, as short phrases in a fixed
     order: march speed, harvest, supply use, battle quality by unit class,
     site capacity, then the hardship and tournament flags. March, supply and
     battles are averages with the kinds of day of such a season. A kind that
     changes nothing gives an empty list. options.zone and options.season (a
     climate zone and a calendar season) say where and when; options.battle
     false leaves out battle quality, for a short list. */
  FB.weatherEffectParts = function (state, id, options) {
    const kind = FB.weatherKind(id);
    if (!kind) return [];
    const out = changeParts(state, usualFactor(id, options, 'marchMult'), kind.harvestMult,
      usualFactor(id, options, 'drainMult'), options && options.battle === false ? null : function (classId) {
        return usualFactor(id, options, 'battleFactors', classId);
      });
    if (plain(kind.siteCapacity)) {
      if (changed(kind.siteCapacity.water)) {
        out.push(FB.T('water {change}', { change:changeText(kind.siteCapacity.water) }));
      }
      if (changed(kind.siteCapacity.grazing)) {
        out.push(FB.T('grazing {change}', { change:changeText(kind.siteCapacity.grazing) }));
      }
      if (changed(kind.siteCapacity.launching)) {
        out.push(FB.T('launching {change}', { change:changeText(kind.siteCapacity.launching) }));
      }
    }
    if (kind.hardship === true) out.push(FB.T('hard season for hosts'));
    if (kind.fairWeather === false) out.push(FB.T('no tournaments'));
    return out;
  };
  /* The same phrases on one line, for example "march speed -22%, harvest -15%". */
  FB.weatherEffectsText = function (state, id, options) {
    return FB.weatherEffectParts(state, id, options).join(', ');
  };
  /* Whether those phrases hold an average that the kinds of day moved, so the
     single days differ from it. */
  FB.weatherEffectsVary = function (id, options) {
    const kind = FB.weatherKind(id);
    if (!kind) return false;
    return usualFactor(id, options, 'marchMult') !== factorOf(kind, 'marchMult') ||
      usualFactor(id, options, 'drainMult') !== factorOf(kind, 'drainMult') ||
      Object.keys(FBDATA.unitClasses || {}).some(function (classId) {
        return usualFactor(id, options, 'battleFactors', classId) !== battleFactorOf(kind, classId);
      });
  };

  FB.dayWeatherKindName = function (state, id) {
    const kinds = plain(FBDATA.dayWeatherKinds) ? FBDATA.dayWeatherKinds : {};
    const def = own(kinds, id) && plain(kinds[id]) ? kinds[id] : null;
    return def ? FB.dataText(state, null, 'dayWeatherKind', id, def, 'name', {}) : String(id || '');
  };

  /* The county sheet's value for today: the kind of day and what lies on the
     ground from an earlier one, for example "Frost · Snow on the ground", or
     '' for a county without weather of the day. */
  FB.dayWeatherText = function (state, countyId) {
    const kind = FB.dayWeatherAt(state, countyId);
    if (!kind) return '';
    const lies = FB.snowLiesAt(state, countyId), weather = FB.dayWeatherKindName(state, kind);
    return lies && lies !== kind ? FB.T('{weather} · {lying} on the ground', {
      weather:weather, lying:FB.dayWeatherKindName(state, lies)
    }) : weather;
  };

  /* What today's weather does in a county to a march into it, the supply of a
     host there and a battle there, on one line; '' when it changes nothing.
     These are the numbers of today, the season's own factors included. */
  FB.dayWeatherEffectsText = function (state, countyId) {
    return changeParts(state, FB.weatherFactor(state, countyId, 'marchMult'), 1,
      FB.weatherFactor(state, countyId, 'drainMult'), function (classId) {
        return FB.weatherBattleFactor(state, countyId, classId);
      }).join(', ');
  };

  /* One line of the outlook, an entry of FB.dayWeatherOutlook: the days of its
     step as the calendar counts them and the kind of day, for example "Spring
     11 to 13: Rain". It holds for as long as the outlook does, until the next
     step begins. */
  FB.dayWeatherOutlookText = function (state, entry) {
    const steps = FBDATA.dayWeather.steps, season = Math.floor(entry.step / steps);
    const nth = entry.step - season * steps, weather = FB.dayWeatherKindName(state, entry.kind);
    const name = FB.seasonName(((season % 4) + 4) % 4);
    // the days FB.dayWeatherStep counts to the step
    const from = Math.ceil(nth * SEASON_DAYS / steps) + 1, to = Math.ceil((nth + 1) * SEASON_DAYS / steps);
    return from === to ? FB.T('{season} {day}: {weather}', { season:name, day:from, weather:weather })
      : FB.T('{season} {from} to {to}: {weather}', { season:name, from:from, to:to, weather:weather });
  };

  /* What a kind of day does by itself to a march, to supply and to a battle, on
     one line; '' when it changes nothing. It leaves out the season's own
     factors and what lies on the ground, which an outlook does not know. */
  FB.dayWeatherKindEffectsText = function (state, id) {
    const kind = own(FBDATA.dayWeatherKinds, id) ? FBDATA.dayWeatherKinds[id] : null;
    return changeParts(state, factorOf(kind, 'marchMult'), 1, factorOf(kind, 'drainMult'), function (classId) {
      return battleFactorOf(kind, classId);
    }).join(', ');
  };

  /* What the kind that lies on the ground in a county today adds to the days
     that follow, for the outlook, whose figures leave it out: "Snow on the
     ground: march speed -20% on top, until more falls or it thaws."; '' when
     nothing lies or it changes nothing. */
  FB.lyingWeatherText = function (state, countyId) {
    const id = FB.snowLiesAt(state, countyId);
    const lying = id ? FBDATA.dayWeatherKinds[id].lying : null;
    const effects = lying ? changeParts(state, factorOf(lying, 'marchMult'), 1, factorOf(lying, 'drainMult'),
      function (classId) { return battleFactorOf(lying, classId); }).join(', ') : '';
    return effects ? FB.T('{lying} on the ground: {effects} on top, until more falls or it thaws.', {
      lying:FB.dayWeatherKindName(state, id), effects:effects
    }) : '';
  };

  /* The weather that makes a march into a county longer (marchMult) or a host
     there use more supply (drainMult) today, with its cost, for example "Rain
     in Kent: march speed -29%"; '' when today's weather costs nothing there.
     It names the kind of day, the season's weather when only that costs, or
     the day with what lies on the ground when it is the ground that costs. */
  FB.weatherBurdenText = function (state, countyId, field) {
    const total = FB.weatherFactor(state, countyId, field);
    if (!changed(total) || total < 1) return '';
    const day = FB.dayWeatherAt(state, countyId), season = FB.weatherAt(state, countyId);
    const costs = day && factorOf(FBDATA.dayWeatherKinds[day], field) > 1;
    const text = {
      weather:costs ? FB.dayWeatherKindName(state, day)
        : factorOf(FB.weatherKind(season), field) > 1 ? FB.weatherKindName(state, season)
          : FB.dayWeatherText(state, countyId),
      place:countyName(countyId), change:changeText(field === 'marchMult' ? marchSpeed(total) : total)
    };
    return field === 'marchMult' ? FB.T('{weather} in {place}: march speed {change}', text)
      : FB.T('{weather} in {place}: supply use {change}', text);
  };

  /* The county sheet's values for the season's weather and the Forecast, or
     '' when the county's zone has no weather. */
  FB.weatherText = function (state, countyId) {
    const kind = FB.weatherAt(state, countyId);
    return kind ? FB.weatherKindName(state, kind) : '';
  };
  FB.weatherForecastText = function (state, countyId) {
    const forecast = FB.weatherForecast(state, countyId);
    if (!forecast) return '';
    const local = FB.seasonKindAt(countyId, forecast.season);
    return FB.T('{season}: {weather}', {
      season:local ? FB.seasonKindName(state, local) : FB.seasonName(forecast.season),
      weather:FB.weatherKindName(state, forecast.kind)
    });
  };

  /* What the player can do about the weather. Four deeds (data/actions.js)
     run the one deed operation weather_action (js/actions.js), each with a
     typed weatherAction record in its deedRoutines row: lay in provisions
     through the local market, give relief or ask a lord for it through the
     public distribution (js/treasury.js), and look to the granaries, the
     buildings with famine protection. A prayer for rain is a religious
     activity whose weather field names the forecast it answers
     (data/religious_activities.js). Each answers the forecast the player
     sees, so the stores keeper's skill decides how often it is right. They
     save only county modifiers and the ordinary purse, market stock and
     treasury, and draw nothing at random. */
  const ACTION_KINDS = ['provisions', 'relief_give', 'relief_ask', 'granary'];
  const ACTION_FIELDS = {
    provisions:['kind', 'forecastKinds', 'units', 'unitCost', 'modifier'],
    relief_give:['kind', 'forecastKinds', 'multiple', 'modifier'],
    relief_ask:['kind', 'forecastKinds', 'modifier'],
    granary:['kind', 'forecastKinds', 'buildingRole']
  };
  function ident(value) { return typeof value === 'string' && /^[a-z][a-z0-9_]{0,79}$/.test(value); }

  /* Whether a weather kind is a bad season for the people: its harvest is
     below 1 or it is a hardship for hosts. */
  FB.weatherBadKind = function (id) {
    const kind = FB.weatherKind(id);
    return !!kind && (kind.hardship === true || Number(kind.harvestMult) < 1);
  };

  /* Next season's forecast in a county when it names one of the kinds (any
     bad season when the list is empty or missing); else null. */
  FB.weatherForecastMatches = function (state, countyId, kinds) {
    const forecast = state && state.date && countyId ? FB.weatherForecast(state, countyId) : null;
    if (!forecast) return null;
    const named = Array.isArray(kinds) && kinds.length;
    return (named ? kinds.indexOf(forecast.kind) >= 0 : FB.weatherBadKind(forecast.kind)) ? forecast : null;
  };

  /* Faults of a routine's weatherAction record (js/actions.js), as text.
     refs.modifiers names the county modifiers a mod may use. */
  FB.weatherActionFaults = function (spec, refs, path) {
    const errors = [];
    if (!plain(spec)) return [path + ' must be a record.'];
    if (ACTION_KINDS.indexOf(spec.kind) < 0) return [path + '.kind is unknown.'];
    Object.keys(spec).forEach(function (key) {
      if (ACTION_FIELDS[spec.kind].indexOf(key) < 0) errors.push(path + '.' + key + ' is unsupported.');
    });
    if (spec.forecastKinds !== undefined && (!Array.isArray(spec.forecastKinds) || spec.forecastKinds.length > 8 ||
        !spec.forecastKinds.every(ident))) errors.push(path + '.forecastKinds needs at most eight weather kind ids.');
    if (spec.kind === 'provisions') {
      if (!Number.isInteger(spec.units) || spec.units < 1 || spec.units > 500) errors.push(path + '.units is out of bounds.');
      if (typeof spec.unitCost !== 'number' || !isFinite(spec.unitCost) || spec.unitCost <= 0 || spec.unitCost > 100) errors.push(path + '.unitCost is out of bounds.');
    }
    if (spec.kind === 'relief_give' && spec.multiple !== undefined &&
        (typeof spec.multiple !== 'number' || !isFinite(spec.multiple) || spec.multiple < 1 || spec.multiple > 4)) errors.push(path + '.multiple is out of bounds.');
    if (spec.kind === 'granary' && spec.buildingRole !== undefined && !ident(spec.buildingRole)) errors.push(path + '.buildingRole is unsupported.');
    if (spec.modifier !== undefined) {
      const table = (refs && refs.modifiers) || FBDATA.modifiers || {};
      if (!ident(spec.modifier) || !own(table, spec.modifier) || !plain(table[spec.modifier]) || table[spec.modifier].scope !== 'county') {
        errors.push(path + '.modifier needs a county modifier.');
      }
    }
    return errors;
  };

  /* The counties the player answers for: the held counties of a landed
     household, else its home county. */
  function actionCounties(state) {
    const p = state.player || {};
    const landed = FB.station && FB.station.isLanded && FB.station.isLanded(p, state) && Array.isArray(p.provs) && p.provs.length;
    return landed ? p.provs.slice() : (p.provinceId ? [p.provinceId] : []);
  }
  function countyName(id) { return FB.world && FB.world.byId[id] ? FB.world.byId[id].name : String(id); }
  function addActionModifier(state, spec, id) {
    if (spec.modifier && FB.addModifier) FB.addModifier(state, spec.modifier, id, { silent:true });
  }
  function builtIds(state, pid, role) {
    return (FB.builtIn ? FB.builtIn(state, pid) : []).filter(function (b) {
      const def = b && !b.ruined ? FBDATA.buildings && FBDATA.buildings[b.id] : null;
      return def && def.role === role;
    }).map(function (b) { return b.id; });
  }
  function protectionOf(id) {
    const def = FBDATA.buildings && FBDATA.buildings[id];
    return def ? Number(def.populationFamineProtection) || 0 : 0;
  }
  function percent(value) { return Math.round(value * 100); }
  /* The granary to point at in a county: the best one standing there, else
     the best of that role the county could still raise. */
  function granaryFor(state, spec, pid) {
    const role = spec.buildingRole || 'food_store';
    const built = builtIds(state, pid, role).sort(function (a, b) { return protectionOf(b) - protectionOf(a) || (a < b ? -1 : 1); });
    if (built.length) return { stands:true, id:built[0], protection:protectionOf(built[0]) };
    const defs = FBDATA.buildings || {};
    const options = Object.keys(defs).filter(function (id) {
      return defs[id] && defs[id].role === role && protectionOf(id) > 0;
    }).sort(function (a, b) { return protectionOf(b) - protectionOf(a) || (a < b ? -1 : 1); });
    return options.length ? { stands:false, id:options[0], protection:protectionOf(options[0]) } : null;
  }

  /* A lord's distribution quote reads every treasury, so it is kept for the
     day and campaign it was made for. */
  let quoteCache = null;
  function lordQuote(state, lord) {
    if (!FB.publicDistributionQuote) return null;
    const gold = FB.treasuryAvailable ? FB.treasuryAvailable(state, lord) : 0;
    if (!quoteCache || quoteCache.state !== state || quoteCache.turn !== state.turn || quoteCache.lord !== lord ||
        quoteCache.gold !== gold) {
      quoteCache = { state:state, turn:state.turn, lord:lord, gold:gold, quote:FB.publicDistributionQuote(state, lord) };
    }
    return quoteCache.quote;
  }

  /* A ruler, the head of a church state and the leader of a following look
     after their own people. The holder of the county they stand in is not
     their lord, so they petition nobody. */
  function answersForOthers(state) {
    if (FB.station.rulesRealm(state.player, state) || FB.isPlayerSovereign(state) ||
        FB.mobile.headedFollowing(state)) return true;
    const rid = FB.realmIdForRulerCharacter(state, state.player.charId);
    return !!rid && rid !== 'player';
  }

  /* The status of one action: { visible, reason, cost, ... }. visible is
     whether the deed is offered at all (the forecast calls for it);
     reason is the first blocker or null. Pure reads. */
  FB.weatherActionStatus = function (state, spec) {
    const out = { visible:false, reason:null, notes:[], counties:[] };
    if (!state || !state.player || !state.date || !plain(spec)) return out;
    if (spec.kind === 'provisions') {
      const pid = state.player.provinceId;
      const roles = FB.marketGoodRoles ? FB.marketGoodRoles() : null;
      const forecast = FB.weatherForecastMatches(state, pid, spec.forecastKinds);
      if (!forecast || !roles || !roles.staple) return out;
      const snap = FB.marketProvisionSnapshot ? FB.marketProvisionSnapshot(state, pid) : null;
      out.visible = true; out.counties = [pid]; out.good = roles.staple; out.forecast = forecast;
      out.cost = snap ? Math.ceil(spec.units * spec.unitCost * snap.price) : 0;
      out.notes.push(FB.T('Buys {units} measures of provisions from the local market for {money:cost}, so local prices rise.',
        { units:spec.units, cost:out.cost }));
      if (!snap || snap.stock + 0.0001 < spec.units) out.reason = FB.T('The local market holds too few provisions to sell.');
      else if (state.player.gold < out.cost) out.reason = FB.T('You need {money:cost} to lay in provisions.', { cost:out.cost });
      else if (spec.modifier && FB.hasModifier && FB.hasModifier(state, spec.modifier, pid)) out.reason = FB.T('Provisions are already laid in here.');
      return out;
    }
    if (spec.kind === 'relief_give') {
      out.counties = actionCounties(state).filter(function (id) { return FB.weatherForecastMatches(state, id, spec.forecastKinds); });
      const quote = out.counties.length && FB.publicDistributionQuote ? FB.publicDistributionQuote(state, 'player') : null;
      if (!quote || !quote.eligible) return out;
      out.visible = true; out.amount = Math.ceil(quote.minimum * (spec.multiple || 1));
      out.notes.push(FB.T('Gives {money:amount} from the treasury as a public distribution to every county you hold, and eases the hard season in {count} of them.',
        { amount:out.amount, count:out.counties.length }));
      if (!quote.ready) out.reason = FB.T('A public distribution was made too recently.');
      else if (quote.available < out.amount) out.reason = FB.T('The treasury holds less than {money:amount}.', { amount:out.amount });
      return out;
    }
    if (spec.kind === 'relief_ask') {
      const pid = state.player.provinceId;
      const lord = pid ? ((state.holder || {})[pid] || (state.owner || {})[pid]) : null;
      if (!lord || lord === 'player' || !state.realms || !state.realms[lord] || answersForOthers(state) ||
          !FB.weatherForecastMatches(state, pid, spec.forecastKinds)) return out;
      const quote = lordQuote(state, lord);
      out.visible = true; out.counties = [pid]; out.lord = lord;
      out.amount = quote ? Math.ceil(quote.minimum) : 0;
      out.notes.push(FB.T('{realm} may make its public distribution early, from its own treasury, to every county it holds.',
        { realm:state.realms[lord].name }));
      if (!quote || !quote.eligible || !quote.ready || quote.available < out.amount) {
        out.reason = FB.T('{realm} cannot spare relief now.', { realm:state.realms[lord].name });
      }
      return out;
    }
    if (spec.kind === 'granary') {
      out.counties = actionCounties(state).filter(function (id) { return FB.weatherForecastMatches(state, id, spec.forecastKinds); });
      if (!out.counties.length) return out;
      out.visible = true; out.granaries = [];
      out.counties.slice(0, 4).forEach(function (id) {
        const pick = granaryFor(state, spec, id);
        out.granaries.push({ county:id, pick:pick });
        const name = pick ? FB.dataText(state, null, 'building', pick.id, FBDATA.buildings[pick.id], 'name', {}) : '';
        out.notes.push(!pick ? FB.T('{county}: no building of this kind exists to raise.', { county:countyName(id) })
          : pick.stands ? FB.T('{county}: {building} stands ready ({percent}% famine protection).',
            { county:countyName(id), building:name, percent:percent(pick.protection) })
          : FB.T('{county}: no granary yet. {building} would give {percent}% famine protection; raise it from Build.',
            { county:countyName(id), building:name, percent:percent(pick.protection) }));
      });
      return out;
    }
    return out;
  };

  /* Do an action; false when it cannot be done now. */
  FB.weatherActionRun = function (state, spec) {
    quoteCache = null;
    const status = FB.weatherActionStatus(state, spec);
    if (!status.visible || status.reason) return false;
    if (spec.kind === 'provisions') {
      const pid = status.counties[0];
      if (!FB.marketTakeStock(state, pid, status.good, spec.units)) return false;
      state.player.gold -= status.cost;
      addActionModifier(state, spec, pid);
      FB.news(state, FB.msg('news.weather.provisions',
        '🌾 {units} measures of provisions are laid in at {county} for {money:cost}.',
        { units:spec.units, county:countyName(pid), cost:status.cost }));
      return true;
    }
    if (spec.kind === 'relief_give') {
      if (!FB.publicDistribution(state, 'player', status.amount)) return false;
      status.counties.forEach(function (id) { addActionModifier(state, spec, id); });
      FB.news(state, FB.msg('news.weather.relief_given',
        '🍞 You give relief ahead of a hard season at {count} of your counties.', { count:status.counties.length }));
      return true;
    }
    if (spec.kind === 'relief_ask') {
      if (!FB.publicDistribution(state, status.lord, status.amount)) return false;
      addActionModifier(state, spec, status.counties[0]);
      FB.news(state, FB.msg('news.weather.relief_asked',
        '🍞 {realm} grants relief to its counties on your plea, ahead of the hard season at {county}.',
        { realm:state.realms[status.lord].name, county:countyName(status.counties[0]) }));
      return true;
    }
    status.granaries.forEach(function (row) {
      if (!row.pick) return;
      FB.news(state, row.pick.stands
        ? FB.msg('news.weather.granary_stands',
          '🌾 {building} at {county} stands ready against the hard season ({percent}% famine protection).',
          { building:FB.dataParam('building', row.pick.id), county:countyName(row.county), percent:percent(row.pick.protection) })
        : FB.msg('news.weather.granary_needed',
          '🌾 {county} has no granary against the hard season. {building} would give {percent}% famine protection.',
          { building:FB.dataParam('building', row.pick.id), county:countyName(row.county), percent:percent(row.pick.protection) }));
    });
    return true;
  };
})();
