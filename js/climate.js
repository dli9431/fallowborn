/* Fallowborn: climate zones and local seasons.
   The calendar season (state.date.season, 0 Spring to 3 Winter) is global;
   what it means in a county depends on that county's climate zone. The
   active geography base assigns zones (geography.climate: a zone for every
   county plus per-county exceptions), each zone maps the four calendar
   seasons to season kinds (data/climate.js), and engine rules read a kind's
   properties (hardship, fairWeather) rather than the calendar index or a
   kind id. A season's weather (js/weather.js) may set or clear those
   flags. Everything here is derived from data; nothing is saved. */
window.FB = window.FB || {};

(function () {
  'use strict';

  function own(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }
  function plain(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function calendarIndex(season) {
    const n = Math.floor(Number(season)) || 0;
    return ((n % 4) + 4) % 4;
  }

  FB.seasonKind = function (id) {
    const kinds = FBDATA.seasonKinds || {};
    return typeof id === 'string' && own(kinds, id) && plain(kinds[id]) ? kinds[id] : null;
  };

  FB.climateZone = function (id) {
    const zones = FBDATA.climateZones || {};
    return typeof id === 'string' && own(zones, id) && plain(zones[id]) ? zones[id] : null;
  };

  /* Bookmark climate assignments precede those of the shared physical base.
     Each layer uses its county exception, then its zone; the final fallback
     is FBDATA.defaultClimateZone. No shared geography record is mutated. */
  FB.climateZoneOf = function (provinceId, definition) {
    const bookmark = definition || FB.activeBookmark;
    const local = bookmark && plain(bookmark.climate) ? bookmark.climate : null;
    const overrides = local && plain(local.provinces) ? local.provinces : null;
    if (overrides && typeof provinceId === 'string' && own(overrides, provinceId) &&
        FB.climateZone(overrides[provinceId])) return overrides[provinceId];
    if (local && FB.climateZone(local.zone)) return local.zone;
    const geography = definition ? FB.geography(FB.bookmarkGeography(definition)) : FB.activeGeography;
    const climate = geography && plain(geography.climate) ? geography.climate : null;
    const assigned = climate && plain(climate.provinces) ? climate.provinces : null;
    if (assigned && typeof provinceId === 'string' && own(assigned, provinceId) &&
        FB.climateZone(assigned[provinceId])) return assigned[provinceId];
    if (climate && FB.climateZone(climate.zone)) return climate.zone;
    return FB.climateZone(FBDATA.defaultClimateZone) ? FBDATA.defaultClimateZone : null;
  };

  /* The season kind a county has in a calendar season (0 to 3). */
  FB.seasonKindAt = function (provinceId, calendarSeason, definition) {
    const zone = FB.climateZone(FB.climateZoneOf(provinceId, definition));
    const kind = zone && Array.isArray(zone.seasons)
      ? zone.seasons[calendarIndex(calendarSeason)] : null;
    return FB.seasonKind(kind) ? kind : null;
  };

  /* The season kind a county has today. */
  FB.localSeason = function (state, provinceId) {
    return FB.seasonKindAt(provinceId, state && state.date ? state.date.season : 0);
  };

  /* Whether a county's season kind in a calendar season carries a property
     such as hardship or fairWeather, without weather. */
  FB.seasonKindHasAt = function (provinceId, calendarSeason, property) {
    const kind = FB.seasonKind(FB.seasonKindAt(provinceId, calendarSeason));
    return !!(kind && kind[property] === true);
  };
  /* The same in a given year and calendar season of a campaign, with that
     season's weather (js/weather.js): a weather kind that names hardship or
     fairWeather sets or clears the flag; otherwise the season kind's holds.
     Supply loss reads it for today and scheduled games for their date. */
  FB.seasonHasOn = function (state, provinceId, year, calendarSeason, property) {
    if (own(KIND_FLAGS, property) && state && FB.weatherFlagAt) {
      const weather = FB.weatherFlagAt(state, provinceId, year, calendarSeason, property);
      if (weather !== null) return weather;
    }
    return FB.seasonKindHasAt(provinceId, calendarSeason, property);
  };
  /* Whether a county's season carries a property today. */
  FB.localSeasonHas = function (state, provinceId, property) {
    if (!state || !state.date) return FB.seasonKindHasAt(provinceId, 0, property);
    return FB.seasonHasOn(state, provinceId, state.date.year, state.date.season, property);
  };

  /* Display names. A kind or zone without a record falls back to the
     calendar name or the id. */
  FB.seasonKindName = function (state, id) {
    const def = FB.seasonKind(id);
    return def ? FB.dataText(state, null, 'seasonKind', id, def, 'name', {}) : String(id || '');
  };
  FB.climateZoneName = function (state, id) {
    const def = FB.climateZone(id);
    return def ? FB.dataText(state, null, 'climateZone', id, def, 'name', {}) : String(id || '');
  };
  FB.localSeasonName = function (state, provinceId) {
    const kind = FB.localSeason(state, provinceId);
    return kind ? FB.seasonKindName(state, kind)
      : FB.seasonName(state && state.date ? state.date.season : 0);
  };

  /* A province sheet's local season row: the kind with its climate zone. */
  FB.localSeasonText = function (state, provinceId) {
    const zone = FB.climateZoneOf(provinceId);
    const season = FB.localSeasonName(state, provinceId);
    return zone ? FB.T('{season} ({climate})', {
      season:season, climate:FB.climateZoneName(state, zone)
    }) : season;
  };

  const KIND_FLAGS ={ hardship:true, fairWeather:true };

  const WEATHER_FIELDS = {
    name:true, hardship:true, fairWeather:true, harvestMult:true, marchMult:true,
    drainMult:true, battleFactors:true, siteCapacity:true, seaRisk:true, tint:true,
    days:true
  };
  const WEATHER_MULTS = ['harvestMult', 'marchMult', 'drainMult'];
  const SITE_UNITS = { water:true, grazing:true, launching:true };
  function finiteIn(value, min, max, open) {
    return typeof value === 'number' && isFinite(value) &&
      (open ? value > min : value >= min) && value <= max;
  }

  /* The schema gate for weather kinds and the zones' weather chances
     (data/climate.js), with the ranges of their effect fields. A kind's days
     are checked by FB.dayWeatherFaults. Returns a list of faults; empty when
     valid. */
  FB.weatherDataFaults = function (weatherKinds, zones, episodes) {
    const errors = [];
    weatherKinds = weatherKinds === undefined ? FBDATA.weatherKinds : weatherKinds;
    zones = zones === undefined ? FBDATA.climateZones : zones;
    if (weatherKinds !== undefined && !plain(weatherKinds)) {
      return ['weatherKinds must be an object keyed by id.'];
    }
    const kinds = weatherKinds || {};
    const ids = Object.keys(kinds);
    if (ids.length > 250) errors.push('weatherKinds may hold at most 250 kinds.');
    ids.forEach(function (id) {
      const kind = kinds[id], label = 'weather kind ' + id;
      if (!/^[a-z][a-z0-9_]*$/.test(id)) errors.push(label + ' needs a snake_case id.');
      if (!plain(kind) || typeof kind.name !== 'string' || !kind.name) {
        errors.push(label + ' needs a name.');
        return;
      }
      Object.keys(kind).forEach(function (field) {
        if (!own(WEATHER_FIELDS, field)) errors.push(label + ' has unknown field ' + field + '.');
      });
      Object.keys(KIND_FLAGS).forEach(function (flag) {
        if (kind[flag] !== undefined && typeof kind[flag] !== 'boolean') {
          errors.push(label + ' ' + flag + ' must be true or false.');
        }
      });
      WEATHER_MULTS.forEach(function (field) {
        if (kind[field] !== undefined && !finiteIn(kind[field], 0, 4, true)) {
          errors.push(label + ' ' + field + ' must be a number above 0 and at most 4.');
        }
      });
      if (kind.seaRisk !== undefined && !finiteIn(kind.seaRisk, 0, 1)) {
        errors.push(label + ' seaRisk must be a number from 0 to 1.');
      }
      if (kind.tint !== undefined &&
          (typeof kind.tint !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(kind.tint))) {
        errors.push(label + ' tint must be a #rrggbb colour.');
      }
      if (kind.battleFactors !== undefined && (!plain(kind.battleFactors) ||
          Object.keys(kind.battleFactors).some(function (unit) {
            return !/^[a-z][a-z0-9_]*$/.test(unit) || !finiteIn(kind.battleFactors[unit], 0, 4, true);
          }))) {
        errors.push(label + ' battleFactors must map battle classes to numbers above 0 and at most 4.');
      }
      if (kind.siteCapacity !== undefined && (!plain(kind.siteCapacity) ||
          Object.keys(kind.siteCapacity).some(function (unit) {
            return !own(SITE_UNITS, unit) || !finiteIn(kind.siteCapacity[unit], 0, 4);
          }))) {
        errors.push(label + ' siteCapacity must map water, grazing or launching to numbers from 0 to 4.');
      }
    });
    if (!plain(zones)) return errors;
    Object.keys(zones).forEach(function (id) {
      const zone = zones[id];
      if (!plain(zone) || zone.weather === undefined) return;
      const label = 'climate zone ' + id + ' weather';
      if (!Array.isArray(zone.weather) || zone.weather.length !== 4) {
        errors.push(label + ' needs four seasons of chances, Spring to Winter.');
        return;
      }
      zone.weather.forEach(function (chances, season) {
        if (!plain(chances)) {
          errors.push(label + ' season ' + season + ' must map weather kinds to chances.');
          return;
        }
        let total = 0;
        Object.keys(chances).forEach(function (kind) {
          if (!own(kinds, kind) || !plain(kinds[kind])) {
            errors.push(label + ' season ' + season + ' names unknown weather kind ' + kind + '.');
          } else if (!finiteIn(chances[kind], 0, 1000000)) {
            errors.push(label + ' season ' + season + ' chance of ' + kind + ' must be a number from 0 to 1000000.');
          } else total += chances[kind];
        });
        if (!(total > 0)) errors.push(label + ' season ' + season + ' needs a chance above 0.');
      });
    });
    return errors.concat(episodeFaults(episodes, kinds, zones));
  };

  /* Specs (js/schema.js) of the weather of the day: the timing, the kinds of
     day, a weather kind's chances of them and a zone's snowShare. */
  const ID = { type:'string', pattern:'^[a-z][a-z0-9_]*$' };
  const DAY_KIND = { type:'string', ref:{ table:'dayWeatherKinds' } };
  const SHARE = { type:'number', min:0, max:1 };
  const OPTIONAL_SHARE = { type:'number', min:0, max:1, optional:true };
  const OPTIONAL_MULT = { type:'number', exclusiveMin:0, max:4, optional:true };
  const DAY_BATTLE = { type:'object', optional:true, keys:ID,
    values:{ type:'number', exclusiveMin:0, max:4 } };
  const DAY_TIMING = { type:'object', fields:{
    steps:{ type:'integer', min:1, max:90 },
    frontDegrees:{ type:'number', min:0.5, max:90 },
    frontSteps:{ type:'number', min:0.5, max:90 },
    driftDegrees:{ type:'number', min:-90, max:90 },
    snowLiesSteps:{ type:'integer', min:1, max:36 }
  } };
  const DAY_KINDS = { type:'object', minProperties:1, maxProperties:250, keys:ID, values:{
    type:'object',
    fields:{
      name:{ type:'string', nonblank:true },
      icon:{ type:'string', pattern:ID.pattern, optional:true },
      asSnow:{ type:'string', ref:DAY_KIND.ref, optional:true,
        // the kind it becomes is another one, and becomes nothing else itself
        test:function (id, c) {
          const other = c.data.dayWeatherKinds[id];
          return other !== c.parent && plain(other) && other.asSnow === undefined;
        } },
      lying:{ type:'object', optional:true, fields:{ land:SHARE, sea:SHARE,
        marchMult:OPTIONAL_MULT, drainMult:OPTIONAL_MULT, battleFactors:DAY_BATTLE } },
      thaw:{ type:'object', optional:true, fields:{
        steps:{ type:'integer', min:1, max:36 }, belowSnowShare:OPTIONAL_SHARE } },
      wash:{ type:'string', pattern:'^#[0-9a-fA-F]{6}$', optional:true },
      land:OPTIONAL_SHARE, sea:OPTIONAL_SHARE,
      marchMult:OPTIONAL_MULT, drainMult:OPTIONAL_MULT, battleFactors:DAY_BATTLE
    },
    // a strength without a color would lay nothing over the map
    test:function (kind) {
      return kind.wash !== undefined ||
        (kind.land === undefined && kind.sea === undefined && kind.lying === undefined);
    } } };
  const DAY_CHANCES = { type:'object', optional:true, keys:DAY_KIND,
    values:{ type:'number', min:0, max:1000000 },
    test:function (days) {
      return Object.keys(days).some(function (id) { return days[id] > 0; });
    } };
  const SNOW_SHARES = { type:'array', optional:true, minItems:4, maxItems:4, items:SHARE };

  /* The schema gate for the weather of the day (data/climate.js): its kinds
     and timing, the days of the weather kinds and the snowShare of the
     climate zones. Every fault names the path of the bad value. A weather
     kind without days and a zone without snowShare are valid. Returns a list
     of faults; empty when valid. */
  FB.dayWeatherFaults = function (dayKinds, timing, weatherKinds, zones) {
    dayKinds = dayKinds === undefined ? FBDATA.dayWeatherKinds : dayKinds;
    timing = timing === undefined ? FBDATA.dayWeather : timing;
    weatherKinds = weatherKinds === undefined ? FBDATA.weatherKinds : weatherKinds;
    zones = zones === undefined ? FBDATA.climateZones : zones;
    const context = { data:{ dayWeatherKinds:dayKinds } };
    let errors = FB.schema.faults(timing, DAY_TIMING, 'dayWeather')
      .concat(FB.schema.faults(dayKinds, DAY_KINDS, 'dayWeatherKinds', context));
    function rows(table, name, field, spec) {
      if (!plain(table)) return; // the older checks report the table itself
      Object.keys(table).forEach(function (id) {
        if (!plain(table[id])) return;
        errors = errors.concat(FB.schema.faults(table[id][field], spec,
          name + '.' + id + '.' + field, context));
      });
    }
    rows(weatherKinds, 'weatherKinds', 'days', DAY_CHANCES);
    rows(zones, 'climateZones', 'snowShare', SNOW_SHARES);
    return errors;
  };

  /* The schema gate for the numbers of the season's weather and its forecast
     (FBDATA.weatherRules). Returns a list of faults; empty when valid. */
  const RULES = { type:'object', fields:{
    frontDegrees:{ type:'number', min:0.5, max:90 },
    frontSeasons:{ type:'number', min:0.5, max:90 },
    driftDegrees:{ type:'number', min:-90, max:90 },
    forecastBase:SHARE, forecastPerSkill:SHARE, forecastMax:SHARE,
    forecastSkill:{ type:'string', test:function (id) { return FB.SKILLS.indexOf(id) >= 0; } },
    outlookStepMult:SHARE
  } };
  FB.weatherRulesFaults = function (rules) {
    return FB.schema.faults(rules === undefined ? FBDATA.weatherRules : rules, RULES, 'weatherRules');
  };

  /* Faults of the long climate episodes (FBDATA.climateEpisodes): each has a
     years [first, last] (whole years, first not after last, at most
     2000 apart) and zones, a map from a known climate zone to four objects,
     Spring to Winter, of weather kind to a number from -1000000 to 1000000
     added to that zone's chance of the kind. */
  function episodeFaults(episodes, kinds, zones) {
    const errors = [];
    if (episodes === undefined) return errors;
    if (!plain(episodes)) return ['climateEpisodes must be an object keyed by id.'];
    const ids = Object.keys(episodes);
    if (ids.length > 250) errors.push('climateEpisodes may hold at most 250 episodes.');
    ids.forEach(function (id) {
      const row = episodes[id], label = 'climate episode ' + id;
      if (!/^[a-z][a-z0-9_]*$/.test(id)) errors.push(label + ' needs a snake_case id.');
      if (!plain(row)) {
        errors.push(label + ' must be an object.');
        return;
      }
      Object.keys(row).forEach(function (field) {
        if (field !== 'years' && field !== 'zones') {
          errors.push(label + ' has unknown field ' + field + '.');
        }
      });
      const years = row.years;
      if (!Array.isArray(years) || years.length !== 2 || !Number.isInteger(years[0]) ||
          !Number.isInteger(years[1]) || years[0] > years[1] || years[1] - years[0] > 2000) {
        errors.push(label + ' years must be two whole years, first not after last, at most 2000 apart.');
      }
      if (!plain(row.zones) || !Object.keys(row.zones).length) {
        errors.push(label + ' needs zones, a map from climate zone ids to four seasons of chance changes.');
        return;
      }
      Object.keys(row.zones).forEach(function (zoneId) {
        const seasons = row.zones[zoneId], where = label + ' zone ' + zoneId;
        if (!plain(zones) || !own(zones, zoneId)) {
          errors.push(where + ' is not a known climate zone.');
          return;
        }
        if (!Array.isArray(seasons) || seasons.length !== 4) {
          errors.push(where + ' needs four seasons of chance changes, Spring to Winter.');
          return;
        }
        seasons.forEach(function (shift, season) {
          if (!plain(shift)) {
            errors.push(where + ' season ' + season + ' must map weather kinds to numbers.');
            return;
          }
          Object.keys(shift).forEach(function (kind) {
            if (!own(kinds, kind) || !plain(kinds[kind])) {
              errors.push(where + ' season ' + season + ' names unknown weather kind ' + kind + '.');
            } else if (!finiteIn(shift[kind], -1000000, 1000000)) {
              errors.push(where + ' season ' + season + ' change of ' + kind +
                ' must be a number from -1000000 to 1000000.');
            }
          });
        });
      });
    });
    return errors;
  }

  /* The schema gate for the season-kind and zone tables, with the zones'
     weather chances, the weather of the day, the episodes and the weather
     rules. Tables without a parameter come from FBDATA, which holds the
     composed tables while a mod is checked. Returns a list of faults; empty
     when valid. */
  FB.validateClimateData = function (kinds, zones, defaultZone, weatherKinds) {
    const errors = [];
    kinds = kinds === undefined ? FBDATA.seasonKinds : kinds;
    zones = zones === undefined ? FBDATA.climateZones : zones;
    defaultZone = defaultZone === undefined ? FBDATA.defaultClimateZone : defaultZone;
    if (!plain(kinds) || !Object.keys(kinds).length) {
      return ['seasonKinds must be a non-empty object keyed by id.'];
    }
    if (!plain(zones) || !Object.keys(zones).length) {
      return ['climateZones must be a non-empty object keyed by id.'];
    }
    Object.keys(kinds).forEach(function (id) {
      const kind = kinds[id];
      if (!/^[a-z][a-z0-9_]*$/.test(id)) errors.push('season kind ' + id + ' needs a snake_case id.');
      if (!plain(kind) || typeof kind.name !== 'string' || !kind.name) {
        errors.push('season kind ' + id + ' needs a name.');
        return;
      }
      Object.keys(KIND_FLAGS).forEach(function (flag) {
        if (kind[flag] !== undefined && typeof kind[flag] !== 'boolean') {
          errors.push('season kind ' + id + ' ' + flag + ' must be true or false.');
        }
      });
    });
    Object.keys(zones).forEach(function (id) {
      const zone = zones[id];
      if (!/^[a-z][a-z0-9_]*$/.test(id)) errors.push('climate zone ' + id + ' needs a snake_case id.');
      if (!plain(zone) || typeof zone.name !== 'string' || !zone.name) {
        errors.push('climate zone ' + id + ' needs a name.');
        return;
      }
      if (!Array.isArray(zone.seasons) || zone.seasons.length !== 4 ||
          zone.seasons.some(function (kind) {
            return typeof kind !== 'string' || !own(kinds, kind);
          })) {
        errors.push('climate zone ' + id + ' needs four known season kinds, Spring to Winter.');
      }
    });
    if (typeof defaultZone !== 'string' || !own(zones, defaultZone)) {
      errors.push('defaultClimateZone must name a climate zone.');
    }
    return errors.concat(FB.weatherDataFaults(weatherKinds, zones, FBDATA.climateEpisodes),
      FB.dayWeatherFaults(undefined, undefined, weatherKinds, zones), FB.weatherRulesFaults());
  };

  /* Faults of a geography base's climate assignment. seedIds, when given
     and non-empty, holds the base's county ids. */
  FB.climateAssignmentFaults = function (climate, seedIds) {
    const errors = [], zones = FBDATA.climateZones || {};
    if (!plain(climate)) return ['climate must be an object with a zone and provinces.'];
    if (climate.zone !== undefined && (typeof climate.zone !== 'string' || !own(zones, climate.zone))) {
      errors.push('climate names unknown zone ' + climate.zone + '.');
    }
    if (climate.provinces !== undefined && !plain(climate.provinces)) {
      errors.push('climate provinces must map county ids to zones.');
      return errors;
    }
    const assigned = climate.provinces || {};
    const checkSeeds = plain(seedIds) && Object.keys(seedIds).length > 0;
    Object.keys(assigned).forEach(function (pid) {
      if (typeof assigned[pid] !== 'string' || !own(zones, assigned[pid])) {
        errors.push('climate gives county ' + pid + ' unknown zone ' + assigned[pid] + '.');
      }
      if (checkSeeds && !own(seedIds, pid)) {
        errors.push('climate names unknown county ' + pid + '.');
      }
    });
    return errors;
  };

  /* The fault of one event's seasonKinds trigger, or null. kinds defaults
     to FBDATA.seasonKinds; a mod passes its composed table. */
  FB.seasonKindTriggerFault = function (trigger, kinds) {
    if (!plain(trigger) || trigger.seasonKinds === undefined) return null;
    kinds = kinds || FBDATA.seasonKinds || {};
    const list = trigger.seasonKinds;
    if (!Array.isArray(list) || !list.length) return 'seasonKinds must be a non-empty array.';
    for (let i = 0; i < list.length; i++) {
      if (typeof list[i] !== 'string' || !own(kinds, list[i])) {
        return 'seasonKinds names unknown season kind ' + list[i] + '.';
      }
    }
    return null;
  };
})();
