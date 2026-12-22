/* Fallowborn: regional weather.
   Each county has one weather kind per season (data/climate.js), derived
   from the campaign's world seed, the year and season, and the county's
   seed point. A slow field of weather fronts covers the map: every front
   carries one value and a county takes the value of the nearest front in
   space and season, so neighbouring counties share weather, a front lasts
   about two seasons and the field drifts east from season to season. The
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
   is first read, and only the steps around today are kept. No rule reads it
   yet.

   Weather takes part in war and supply through the existing hooks: a kind
   may set or clear its season's hardship and fairWeather flags
   (FB.seasonHasOn in js/climate.js, so supply loss and tournament dates
   follow), and its marchMult, drainMult and battleFactors multiply the
   terrain factors of march days, daily supply use and battle quality
   (js/armies.js, js/logistics.js).

   Weather also takes part in harvests, food and herds: harvestMult scales
   the output of farming enterprises (FB.enterpriseYield in js/economy.js),
   a lean harvest market shock holds only in a county whose season or the
   one before had a harvestMult below 1 (FB.addMarketShock in
   js/market.js), and siteCapacity scales the renewing water, grazing and
   launching capacity of site resources (js/site_resources.js).

   The forecast is uncertain. FB.weatherForecast names next season's kind
   for a county, right or wrong: the player's stores keeper (the council
   seat with the market decision role, else the household steward) narrows
   it by stewardship, so a skilled keeper is right more often. Whether a
   forecast is right comes from the same seeded hash as the weather (one
   roll per county and season that does not depend on skill, so a better
   keeper never turns a right forecast wrong), never from a random draw,
   and it reads and writes nothing saved. FB.weatherForecast with
   certain:true is the weather itself, for rules and tests.

   AI rulers plan around it from the same factors: a campaign whose target
   has a costly forecast waits (FB.weatherForecastCost, js/wars.js), and an
   AI host's route search weighs each land leg by today's supply weight
   (FB.weatherSupplyWeightAt, js/armies.js). */
window.FB = window.FB || {};

(function () {
  'use strict';

  /* The fronts of the season's weather: seed-grid degrees between front
     centres, seasons a front lasts, degrees it moves east each season. The
     fronts of the day have the same three fields, counted in steps
     (FBDATA.dayWeather). */
  const SEASON_FRONTS = { degrees:4, life:2, drift:1.5 };
  const SEASON_DAYS = 90;
  const STEPS_AHEAD = 2;       // steps kept after today's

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
     number (year * 4 + season) or the step number. Returns one shared
     record, valid until the next call. */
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
    const startId = state.start ? state.start.id : undefined;
    if (cache && cache.state === state && cache.seedText === state.seed &&
        cache.startId === startId && cache.world === world && cache.kinds === kinds &&
        cache.zones === zones && cache.episodes === episodes &&
        cache.dayKinds === dayKinds && cache.timing === timing &&
        cache.bookmark === FB.activeBookmark) return cache;
    const scope = FB.creationScope(state, 'weather');
    if (!cache || cache.world !== world || cache.scope !== scope ||
        cache.kinds !== kinds || cache.zones !== zones || cache.episodes !== episodes ||
        cache.dayKinds !== dayKinds || cache.timing !== timing ||
        cache.bookmark !== FB.activeBookmark) {
      cache = { world:world, scope:scope, kinds:kinds, zones:zones, episodes:episodes,
        dayKinds:dayKinds, timing:timing,
        bookmark:FB.activeBookmark, seed:FB.hashSeed(scope) | 0,
        daySeed:FB.hashSeed(FB.creationScope(state, 'dayWeather')) | 0,
        ids:plain(kinds) ? Object.keys(kinds) : [],
        dayIds:plain(dayKinds) ? Object.keys(dayKinds) : [], seasons:{}, steps:{} };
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
      const front = nearestFront(c.seed, pr.sx / scale, pr.sy / scale, t, SEASON_FRONTS);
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

  /* The share of rain that falls as snow in a county, 0 to 1, for a calendar
     season; 0 in a zone without snowShare. */
  function snowShareOf(countyId, calendar) {
    const zone = FB.climateZone(FB.climateZoneOf(countyId));
    const share = zone && Array.isArray(zone.snowShare) ? Number(zone.snowShare[calendar]) : 0;
    return share > 0 ? share : 0;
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
    // by the kind of day: the index of the kind it becomes as snow, or -1
    const asSnow = c.dayIds.map(function (id) { return c.dayIds.indexOf(c.dayKinds[id].asSnow); });
    const out = new Uint8Array(provs.length);
    for (let n = 0; n < provs.length; n++) {
      const days = chances[seasons[n]];
      if (!days) continue;
      const pr = provs[n];
      const front = nearestFront(c.daySeed, pr.sx / scale, pr.sy / scale, step, fronts);
      let kind = kindFor(c.dayIds, days, kindValue(c.daySeed, front));
      if (kind >= 0 && asSnow[kind] >= 0 &&
          snowValue(c.daySeed, front) < snowShareOf(pr.id, calendar)) kind = asSnow[kind];
      out[n] = kind + 1;
    }
    return out;
  }

  function stepTable(state, step) {
    const c = cacheFor(state);
    if (!c || !plain(c.timing) || !c.dayIds.length) return null;
    if (!c.steps[step]) {
      /* Keep the steps a fall of snow is remembered for and the next few. */
      const now = state.date ? FB.dayWeatherStep(state.date) : step;
      Object.keys(c.steps).forEach(function (key) {
        const k = Number(key);
        if (k < now - c.timing.snowLiesSteps || k > now + STEPS_AHEAD) delete c.steps[key];
      });
      c.steps[step] = buildStep(state, c, step);
    }
    return c.steps[step];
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

  /* Forecast reliability: right with probability base + perSkill * the
     keeper's stewardship, capped. A county whose zone has only one kind
     that season is always right. */
  const FORECAST_BASE = 0.6;
  const FORECAST_PER_SKILL = 0.03;
  const FORECAST_MAX = 0.95;
  const FORECAST_SKILL = 'ste';

  FB.weatherForecastAccuracy = function (skill) {
    const value = Number(skill);
    const points = isFinite(value) && value > 0 ? value : 0;
    return Math.min(FORECAST_MAX, FORECAST_BASE + FORECAST_PER_SKILL * points);
  };

  function aliveChar(state, id) {
    const c = id !== undefined && id !== null && state.chars ? state.chars[id] : null;
    return c && !c.dead ? c : null;
  }

  /* Who keeps the player's stores: { source, charId, skill }. In a realm
     with a formed council the seat holding the market decision role (the
     treasurer) keeps them and the holder's stewardship counts; otherwise
     the household steward, a paid retainer or a family member in the
     office. source is 'council', 'household' or 'none'. Pure reads. */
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
    const skill = FB.skillSnapshot ? FB.skillSnapshot(state, char, FORECAST_SKILL)
      : FB.skillOf(char, FORECAST_SKILL);
    return { source:source, charId:char.id, skill:skill };
  };

  /* Next season's forecast in a county: { kind, year, season, accuracy }
     with the calendar season, or null. accuracy is the chance the kind is
     right (1 when the zone has no other kind that season). options.skill
     replaces the keeper's stewardship; options.certain returns the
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

  /* The weather kind record a county has today, or null. */
  function todayKind(state, countyId) {
    return state && state.date ? FB.weatherKind(FB.weatherAt(state, countyId)) : null;
  }

  /* A multiplier field of today's weather in a county (harvestMult,
     marchMult or drainMult); 1 when the county has no weather or the kind
     leaves the field out. */
  FB.weatherFactor = function (state, countyId, field) {
    const kind = todayKind(state, countyId);
    const value = kind ? Number(kind[field]) : NaN;
    return isFinite(value) && value > 0 ? value : 1;
  };

  /* The battle quality multiplier today's weather in a county gives a unit
     class: the kind's battleFactors entry for the class id, else for the
     class's role (data/units.js), else 1. */
  FB.weatherBattleFactor = function (state, countyId, classId) {
    const kind = todayKind(state, countyId);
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

  /* The supply weight of a county's season: the weather's drainMult times
     balance.supplyWinterDrainMult when the season carries hardship there
     (season kind or weather), the two factors daily supply use reads
     (js/armies.js, js/logistics.js). 1 for a mild season. AI route choice
     reads it for today and campaign timing for next season. */
  FB.weatherSupplyWeightAt = function (state, countyId, year, season) {
    const kind = FB.weatherKind(FB.weatherKindAt(state, countyId, year, season));
    const drain = kind ? Number(kind.drainMult) : NaN;
    const hard = FB.seasonHasOn
      ? FB.seasonHasOn(state, countyId, year, season, 'hardship') : false;
    const winter = Number(FBDATA.balance && FBDATA.balance.supplyWinterDrainMult);
    return (isFinite(drain) && drain > 0 ? drain : 1) *
      (hard ? (isFinite(winter) && winter > 0 ? winter : 1.4) : 1);
  };

  /* Next season's campaign cost in a county: the forecast's supply weight
     times its march factor, so a hard winter or a muddy season costs a
     host more days and more supply. 1 for a mild season. */
  FB.weatherForecastCost = function (state, countyId) {
    if (!state || !state.date) return 1;
    const t = seasonIndex(state.date.year, state.date.season) + 1;
    const year = Math.floor(t / 4), season = t - year * 4;
    const kind = FB.weatherKind(FB.weatherKindAt(state, countyId, year, season));
    const march = kind ? Number(kind.marchMult) : NaN;
    return FB.weatherSupplyWeightAt(state, countyId, year, season) *
      (isFinite(march) && march > 0 ? march : 1);
  };

  /* Drop the derived arrays, for a table change made in place. */
  FB.weatherReset = function () { cache = null; };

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

  /* What a weather kind does, as short phrases in a fixed order: march
     days, harvest, supply use, battle quality by unit class, site
     capacity, then the hardship and tournament flags. A kind that changes
     nothing gives an empty list. options.battle false leaves out battle
     quality, for a short list. */
  FB.weatherEffectParts = function (state, id, options) {
    const kind = FB.weatherKind(id);
    const out = [];
    if (!kind) return out;
    if (changed(kind.marchMult)) out.push(FB.T('march {change}', { change:changeText(kind.marchMult) }));
    if (changed(kind.harvestMult)) out.push(FB.T('harvest {change}', { change:changeText(kind.harvestMult) }));
    if (changed(kind.drainMult)) out.push(FB.T('supply use {change}', { change:changeText(kind.drainMult) }));
    if (plain(kind.battleFactors) && !(options && options.battle === false)) {
      const classes = FBDATA.unitClasses || {};
      const factors = kind.battleFactors;
      const groups = [], byChange = {};
      Object.keys(classes).forEach(function (classId) {
        const def = classes[classId];
        let value = own(factors, classId) ? Number(factors[classId]) : NaN;
        if (!isFinite(value) && def && typeof def.role === 'string' && own(factors, def.role)) {
          value = Number(factors[def.role]);
        }
        if (!changed(value)) return;
        const text = changeText(value);
        if (!own(byChange, text)) { byChange[text] = { change:text, names:[] }; groups.push(byChange[text]); }
        byChange[text].names.push(FB.dataText(state, null, 'unitClass', classId, def, 'name', {}));
      });
      groups.forEach(function (group) {
        out.push(FB.T('{units} in battle {change}', { units:group.names.join(', '), change:group.change }));
      });
    }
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
  /* The same phrases on one line, for example "march +35%, harvest -15%". */
  FB.weatherEffectsText = function (state, id) {
    return FB.weatherEffectParts(state, id).join(', ');
  };

  /* The county sheet's Weather and Forecast values, or '' when the
     county's zone has no weather. */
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
      if (!lord || lord === 'player' || !state.realms || !state.realms[lord] ||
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
