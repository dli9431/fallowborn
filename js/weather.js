/* Fallowborn: regional weather.
   Each county has one weather kind per season (data/climate.js), derived
   from the campaign's world seed, the year and season, and the county's
   seed point. A slow field of weather fronts covers the map: every front
   carries one value and a county takes the value of the nearest front in
   space and season, so neighbouring counties share weather, a front lasts
   about two seasons and the field drifts east from season to season. The
   county's climate zone then turns that value into a weather kind by its
   chances for the calendar season.

   Weather is derived and never saved. It draws nothing from any random
   stream: the seed is FB.creationScope (the world seed and bookmark, which
   seed-stability work keeps stable), hashed with FB.hashSeed. One byte per
   county holds a season's kinds; the array is built on the first read
   after a load or a season change and dropped when the campaign, world,
   seed or tables change. No rule reads weather yet; the county sheet
   shows it with next season's forecast. */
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

  function cacheFor(state) {
    const world = FB.world;
    if (!state || !world || !Array.isArray(world.provs)) return null;
    const scope = FB.creationScope(state, 'weather');
    const kinds = FBDATA.weatherKinds, zones = FBDATA.climateZones;
    if (!cache || cache.state !== state || cache.world !== world || cache.scope !== scope ||
        cache.kinds !== kinds || cache.zones !== zones || cache.bookmark !== FB.activeBookmark) {
      cache = { state:state, world:world, scope:scope, kinds:kinds, zones:zones,
        bookmark:FB.activeBookmark, seed:FB.hashSeed(scope) | 0,
        ids:plain(kinds) ? Object.keys(kinds) : [], seasons:{} };
    }
    return cache;
  }

  /* Build one season's byte array: 0 for no weather, else 1 + the kind's
     index in FBDATA.weatherKinds. */
  function buildSeason(c, t) {
    const provs = c.world.provs, scale = FB.proj && FB.proj.scale > 0 ? FB.proj.scale : 1;
    const calendar = ((t % 4) + 4) % 4;
    const out = new Uint8Array(provs.length);
    const zoneCache = {};
    for (let n = 0; n < provs.length; n++) {
      const pr = provs[n];
      const zoneId = FB.climateZoneOf(pr.id);
      if (!zoneId) continue;
      if (!own(zoneCache, zoneId)) {
        const zone = FB.climateZone(zoneId);
        zoneCache[zoneId] = zone && Array.isArray(zone.weather) ? zone.weather[calendar] : null;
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
      // Keep only the neighbouring seasons: today and the forecast.
      Object.keys(c.seasons).forEach(function (key) {
        if (Math.abs(Number(key) - t) > 1) delete c.seasons[key];
      });
      c.seasons[t] = buildSeason(c, t);
    }
    return c.seasons[t];
  }

  FB.weatherKind = function (id) {
    const kinds = FBDATA.weatherKinds || {};
    return typeof id === 'string' && own(kinds, id) && plain(kinds[id]) ? kinds[id] : null;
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

  /* Next season's weather in a county: { kind, year, season } with the
     calendar season, or null. The forecast is certain for now. */
  FB.weatherForecast = function (state, countyId) {
    if (!state || !state.date) return null;
    const t = seasonIndex(state.date.year, state.date.season) + 1;
    const year = Math.floor(t / 4), season = t - year * 4;
    const kind = FB.weatherKindAt(state, countyId, year, season);
    return kind ? { kind:kind, year:year, season:season } : null;
  };

  /* Drop the derived arrays, for a table change made in place. */
  FB.weatherReset = function () { cache = null; };

  FB.weatherKindName = function (state, id) {
    const def = FB.weatherKind(id);
    return def ? FB.dataText(state, null, 'weatherKind', id, def, 'name', {}) : String(id || '');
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
