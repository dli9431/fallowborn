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

  const CELL = 4;              // seed-grid degrees between front centres
  const SEASONS_PER_CELL = 2;  // seasons a front lasts
  const DRIFT = 1.5;           // degrees a front moves east each season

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

  /* The front value at a seed-grid point (degrees) in season t (year * 4 +
     season). Every front's value is uniform and independent of where the
     front lies, so a zone's chances hold exactly on average. */
  function frontValue(seed, X, Y, t) {
    const x = (X - DRIFT * t) / CELL, y = Y / CELL, z = t / SEASONS_PER_CELL;
    const ci = Math.floor(x), cj = Math.floor(y), ck = Math.floor(z);
    let best = Infinity, value = 0;
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (let dk = -1; dk <= 1; dk++) {
          const i = ci + di, j = cj + dj, k = ck + dk;
          const fx = i + hash(seed, i, j, k, 0) - x;
          const fy = j + hash(seed, i, j, k, 1) - y;
          const fz = k + hash(seed, i, j, k, 2) - z;
          const d = fx * fx + fy * fy + fz * fz;
          if (d < best) { best = d; value = hash(seed, i, j, k, 3); }
        }
      }
    }
    return value;
  }

  /* The weather kind a front value gives in a zone's chances for one
     calendar season, or null for a zone without weather. Kinds are taken
     in FBDATA.weatherKinds order. */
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
    const startId = state.start ? state.start.id : undefined;
    if (cache && cache.state === state && cache.seedText === state.seed &&
        cache.startId === startId && cache.world === world && cache.kinds === kinds &&
        cache.zones === zones && cache.episodes === episodes &&
        cache.bookmark === FB.activeBookmark) return cache;
    const scope = FB.creationScope(state, 'weather');
    if (!cache || cache.world !== world || cache.scope !== scope ||
        cache.kinds !== kinds || cache.zones !== zones || cache.episodes !== episodes ||
        cache.bookmark !== FB.activeBookmark) {
      cache = { world:world, scope:scope, kinds:kinds, zones:zones, episodes:episodes,
        bookmark:FB.activeBookmark, seed:FB.hashSeed(scope) | 0,
        ids:plain(kinds) ? Object.keys(kinds) : [], seasons:{} };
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
      const u = frontValue(c.seed, pr.sx / scale, pr.sy / scale, t);
      out[n] = kindFor(c.ids, chances, u) + 1;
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
     nothing gives an empty list. */
  FB.weatherEffectParts = function (state, id) {
    const kind = FB.weatherKind(id);
    const out = [];
    if (!kind) return out;
    if (changed(kind.marchMult)) out.push(FB.T('march {change}', { change:changeText(kind.marchMult) }));
    if (changed(kind.harvestMult)) out.push(FB.T('harvest {change}', { change:changeText(kind.harvestMult) }));
    if (changed(kind.drainMult)) out.push(FB.T('supply use {change}', { change:changeText(kind.drainMult) }));
    if (plain(kind.battleFactors)) {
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
})();
