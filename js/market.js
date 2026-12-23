/* Fallowborn — deterministic county commodity markets. */
(function () {
  'use strict';

  const FB = window.FB = window.FB || {};
  const DATA = window.FBDATA = window.FBDATA || {};
  let edgeWorld = null;
  let stableEdges = [];
  let provinceWorld = null;
  let stableProvinceIds = [];
  let reportState = null;
  let reports = {};
  let overlayCache = { key:null, canvas:null };
  let overlayWorld = null;
  let overlayState = null;
  let ensuredState = null;
  let ensuredMarket = null;

  function balance(key, fallback) {
    const value = Number(DATA.balance && DATA.balance[key]);
    return isFinite(value) ? value : fallback;
  }

  /* Selected-date activation and catalogue publication replace window.FBDATA
     with a copy, and mods replace whole tables on it, so market content is
     read from the live object rather than the one captured at load. */
  function content() { return window.FBDATA; }

  /* ---------- Economy as data: market profiles ----------
     The terrain output table, the demand ratios, the coastal, building and
     development production terms, the war shock, the crisis ratio and the
     seasonal price smoothing are balance keys (data/market_profiles.js) read
     through FB.balanceFor with the county's owner as the subject. A season
     context compiles one profile per realm, so the per-county loops read it
     in constant time; a call without a context reads the keys directly.
     FB.marketProfileBalanceFaults checks the keys of a composed balance
     table. FBDATA.marketTerrainOutput rows override the balance table's
     output for the terrains and goods they name. Good roles, demand
     profiles by culture and faith, declared shocks and the endowment tables
     of bookmark worlds follow below; with only the default rows they leave
     every figure as the balance keys give it. */
  function ownRow(table, key) {
    return !!table && Object.prototype.hasOwnProperty.call(table, key);
  }
  function terrainRows(base) {
    const rows = content().marketTerrainOutput;
    const ids = rows ? Object.keys(rows) : [];
    if (!ids.length) return base;
    const out = Object.assign({}, base);
    for (const id of ids) out[id] = Object.assign({}, out[id], rows[id]);
    return out;
  }
  function readMarketProfile(state, rid) {
    function read(key) { return FB.balanceFor(state, rid, key); }
    return {
      terrain:terrainRows(read('marketTerrainBaseOutput')),
      terrainFallback:read('marketTerrainFallback'),
      terrainGoodFallback:read('marketTerrainGoodFallback'),
      ratios:read('marketDemandRatios'),
      luxuryBase:read('marketLuxuryDemandBase'),
      luxuryPerDev:read('marketLuxuryDemandPerDev'),
      luxuryCap:read('marketLuxuryDemandCap'),
      demandFallback:read('marketDemandFallbackRatio'),
      buildingStep:read('marketBuildingOutputStep'),
      techWeight:read('marketTradeTechWeight'),
      coastalProvisions:read('marketCoastalProvisions'),
      coastalTransport:read('marketCoastalTransport'),
      devBase:read('marketDevOutputBase'),
      devStep:read('marketDevOutputStep'),
      crisisRatio:read('marketCrisisRatio'),
      smoothing:read('marketPriceSmoothing')
    };
  }
  function marketProfile(state, pid, context) {
    const owner = state.owner && state.owner[pid] || null;
    if (!context || !context.profiles) return readMarketProfile(state, owner);
    const key = owner === null ? '' : owner;
    return context.profiles[key] || (context.profiles[key] = readMarketProfile(state, owner));
  }
  const PROFILE_RANGES = {
    marketTerrainGoodFallback:{ min:0, max:100 },
    marketLuxuryDemandBase:{ min:0, max:100 },
    marketLuxuryDemandPerDev:{ min:0, max:100 },
    marketLuxuryDemandCap:{ min:0, max:100 },
    marketDemandFallbackRatio:{ min:0, max:100 },
    marketBuildingOutputStep:{ min:0, max:10 },
    marketTradeTechWeight:{ min:0, max:10 },
    marketCoastalProvisions:{ min:-1, max:10 },
    marketCoastalTransport:{ min:-1, max:10 },
    marketDevOutputBase:{ min:0, max:10 },
    marketDevOutputStep:{ min:0, max:10 },
    marketWarShockProduction:{ min:-1, max:10 },
    marketWarShockDemand:{ min:-1, max:10 },
    marketWarShockFlow:{ min:-1, max:10 },
    marketWarShockSeasons:{ min:1, max:40, integer:true },
    marketCrisisRatio:{ min:0, max:100 },
    marketPriceSmoothing:{ min:0, max:1 }
  };
  function shareTableFault(table, goods) {
    if (!table || typeof table !== 'object' || Array.isArray(table)) return true;
    return Object.keys(table).some(function (id) {
      const value = table[id];
      return !Object.prototype.hasOwnProperty.call(goods || {}, id) ||
        typeof value !== 'number' || !isFinite(value) || value < 0;
    });
  }
  FB.marketProfileBalanceFaults = function (table, goods) {
    const out = FB.balanceLayers.rangeFaults(table, PROFILE_RANGES);
    if (!table) return out;
    const terrain = table.marketTerrainBaseOutput;
    if (terrain !== undefined && (!terrain || typeof terrain !== 'object' || Array.isArray(terrain) ||
        Object.keys(terrain).some(function (id) { return shareTableFault(terrain[id], goods); }))) {
      out.push(FB.T('Balance key {key} must map each terrain to known market goods and outputs of zero or more.',
        { key:'marketTerrainBaseOutput' }));
    } else if (terrain !== undefined && table.marketTerrainFallback !== undefined &&
        !Object.prototype.hasOwnProperty.call(terrain, table.marketTerrainFallback)) {
      out.push(FB.T('Balance key {key} must name a terrain of {table}.',
        { key:'marketTerrainFallback', table:'marketTerrainBaseOutput' }));
    }
    if (table.marketDemandRatios !== undefined && shareTableFault(table.marketDemandRatios, goods)) {
      out.push(FB.T('Balance key {key} must map known market goods to shares of zero or more.',
        { key:'marketDemandRatios' }));
    }
    return out;
  };

  /* Good roles. A market good may declare role 'food' (demand and output
     follow population, with spoilage, the coastal food bonus and unrounded
     stock) or 'carriage' (the coastal transport bonus). foodShare scales one
     food good's population demand and output. The first food good in market
     order is the staple that households eat and armies draw on. A goods
     table written before roles keeps provisions as food and transport as
     carriage. */
  const GOOD_ROLES = ['food', 'carriage'];
  function goodRoles() {
    const goods = content().marketGoods || {};
    const ids = goodIds();
    const roles = { food:Object.create(null), carriage:Object.create(null), staple:null };
    let carriage = false;
    for (let i = 0; i < ids.length; i++) {
      const good = goods[ids[i]];
      if (good.role === 'food') {
        roles.food[ids[i]] = typeof good.foodShare === 'number' ? good.foodShare : 1;
        if (roles.staple === null) roles.staple = ids[i];
      } else if (good.role === 'carriage') {
        roles.carriage[ids[i]] = true;
        carriage = true;
      }
    }
    if (roles.staple === null && goods.provisions && goods.provisions.role === undefined) {
      roles.food.provisions = 1;
      roles.staple = 'provisions';
    }
    if (!carriage && goods.transport && goods.transport.role === undefined) {
      roles.carriage.transport = true;
    }
    return roles;
  }
  FB.marketGoodRoles = function () {
    const roles = goodRoles();
    return { food:Object.assign({}, roles.food), carriage:Object.keys(roles.carriage), staple:roles.staple };
  };

  /* Demand profiles (FBDATA.marketDemandProfiles). The rows in force in a
     calendar season are compiled once per campaign, table and season, and
     their multipliers once per culture and faith pair. A county weights the
     pairs by its live community counts each time its demand is read, so a
     change of communities takes effect at the next reading. A community no
     row covers counts as 1, and a table that only multiplies by 1 does
     nothing at all. */
  let demandCache = null;
  function demandCompiler(state, ids) {
    const table = content().marketDemandProfiles;
    if (!table) return null;
    const season = state.date ? state.date.season : 0;
    const goods = ids.join('|');
    if (!demandCache || demandCache.state !== state || demandCache.table !== table ||
        demandCache.season !== season || demandCache.goods !== goods) {
      const rows = Object.keys(table).sort().map(function (id) { return table[id]; }).filter(function (row) {
        return !!row && !!row.goods && (!row.seasons || row.seasons.indexOf(season) >= 0) &&
          ids.some(function (id) { return typeof row.goods[id] === 'number' && row.goods[id] !== 1; });
      });
      demandCache = { state:state, table:table, season:season, goods:goods, ids:ids.slice(),
        rows:rows, pairs:Object.create(null) };
    }
    return demandCache.rows.length ? demandCache : null;
  }

  function pairDemand(compiled, state, culture, faith) {
    const key = culture + '|' + faith;
    let out = compiled.pairs[key];
    if (out !== undefined) return out;
    out = null;
    for (const row of compiled.rows) {
      if (row.cultures && !row.cultures.some(function (id) {
        return culture === id || !!FB.cultureIsA && FB.cultureIsA(culture, id, state);
      })) continue;
      if (row.faiths && !row.faiths.some(function (id) {
        return faith === id || !!FB.faithIsA && FB.faithIsA(faith, id, state);
      })) continue;
      out = out || emptyVector(compiled.ids, 1);
      for (let i = 0; i < compiled.ids.length; i++) {
        const value = row.goods[compiled.ids[i]];
        if (typeof value === 'number' && isFinite(value) && value >= 0) out[i] *= value;
      }
    }
    compiled.pairs[key] = out;
    return out;
  }

  /* A county's demand multipliers in compiled good order, or null when no
     community there is covered. */
  function countyDemandMultipliers(state, pid, compiled) {
    if (!compiled) return null;
    const record = state.population && state.population.counties && state.population.counties[pid];
    const list = record && Array.isArray(record.communities) && record.communities.length ?
      record.communities : FB.countyCommunities ? FB.countyCommunities(state, pid) : [];
    let total = 0;
    for (const community of list) total += Math.max(0, Number(community.count) || 0);
    if (!total) return null;
    let out = null;
    for (const community of list) {
      const weight = Math.max(0, Number(community.count) || 0) / total;
      if (!weight) continue;
      const pair = pairDemand(compiled, state, community.culture, community.religion);
      if (!pair) continue;
      out = out || emptyVector(compiled.ids, 1);
      for (let i = 0; i < out.length; i++) out[i] += weight * (pair[i] - 1);
    }
    if (out) for (let i = 0; i < out.length; i++) out[i] = Math.max(0, out[i]);
    return out;
  }
  FB.marketDemandMultipliers = function (state, pid) {
    const ids = goodIds();
    const values = countyDemandMultipliers(state, pid, demandCompiler(state, ids));
    if (!values) return null;
    const out = {};
    for (let i = 0; i < ids.length; i++) out[ids[i]] = values[i];
    return out;
  };

  /* Declared shocks (FBDATA.marketShocks) are read from the date and the
     county alone and never saved. A row begins in each season that its years
     and calendar seasons admit, lasts duration seasons from there, and covers
     the counties its places and climate zones name, or every county. */
  const SHOCK_KINDS = ['dated', 'seasonal', 'climate'];
  function shockBegins(row, at) {
    const year = Math.floor(at / 4);
    if (typeof row.yearMin === 'number' && year < row.yearMin) return false;
    const last = typeof row.yearMax === 'number' ? row.yearMax :
      row.kind === 'dated' ? row.yearMin : null;
    if (typeof last === 'number' && year > last) return false;
    return !Array.isArray(row.seasons) || row.seasons.indexOf(at - year * 4) >= 0;
  }
  /* Seasons the shock still lasts, counting this one; 0 when not in force. */
  function shockRemaining(row, at) {
    const duration = Math.max(1, Math.floor(Number(row.duration) || 1));
    for (let back = 0; back < duration; back++) {
      if (shockBegins(row, at - back)) return duration - back;
    }
    return 0;
  }
  /* County ids, or d_, k_ and e_ title ids of the running world; a place
     this world lacks names nothing. */
  function placeCounties(places) {
    const out = Object.create(null);
    for (const place of places) {
      const rank = { d_:'duchy', k_:'kingdom', e_:'empire' }[String(place).slice(0, 2)];
      if (!rank) {
        out[place] = true;
        continue;
      }
      const title = FB.titleIds && FB.titleIds.resolve(rank, place);
      if (!title) continue;
      const list = rank === 'duchy' ? FB.duchyCounties(title)
        : rank === 'kingdom' ? FB.kingdomCounties(title)
        : FB.empireKingdoms(title).reduce(function (all, id) { return all.concat(FB.kingdomCounties(id)); }, []);
      for (const pid of list) out[pid] = true;
    }
    return out;
  }
  function declaredShocks(state) {
    const table = content().marketShocks;
    const out = [];
    if (!table || !state.date) return out;
    const at = state.date.year * 4 + state.date.season;
    for (const id of Object.keys(table).sort()) {
      const row = table[id];
      const remaining = row ? shockRemaining(row, at) : 0;
      if (remaining) out.push({ id:id, row:row, remaining:remaining,
        places:Array.isArray(row.places) ? placeCounties(row.places) : null });
    }
    return out;
  }
  function declaredCovers(entry, pid) {
    if (entry.places && !entry.places[pid]) return false;
    const zones = entry.row.climateZones;
    return !Array.isArray(zones) || !!FB.climateZoneOf && zones.indexOf(FB.climateZoneOf(pid)) >= 0;
  }
  /* One record per named good, or a single record for every good. */
  function declaredRecords(entry) {
    const row = entry.row;
    function part(value) { return Math.max(-1, Math.min(2, Number(value) || 0)); }
    return (Array.isArray(row.goods) ? row.goods : [null]).map(function (goodId) {
      return {
        id:'declared:' + entry.id + (goodId ? ':' + goodId : ''), declared:entry.id,
        provinceId:null, goodId:goodId, production:part(row.production), demand:part(row.demand),
        flow:part(row.flow), severe:row.severe === true, remaining:entry.remaining
      };
    });
  }
  FB.declaredMarketShocks = function (state, pid) {
    let out = [];
    for (const entry of declaredShocks(state)) {
      if (declaredCovers(entry, pid)) out = out.concat(declaredRecords(entry));
    }
    return out;
  };
  function addShock(total, shock) {
    total.production += shock.production || 0;
    total.demand += shock.demand || 0;
    total.flow += shock.flow || 0;
    total.severe = total.severe || shock.severe;
    total.records.push(shock);
  }

  /* The endowment table of the campaign's bookmark world, if it has one
     (FBDATA.marketEndowmentWorlds). Its duchy and county entries replace the
     entries of FBDATA.marketEndowments they name. */
  function worldEndowments(state) {
    const worlds = content().marketEndowmentWorlds;
    const id = state && state.start && state.start.id || FB.activeBookmarkId;
    return id && ownRow(worlds, id) ? worlds[id] : null;
  }

  /* Pure checks of the typed market tables against a composed catalogue.
     rows holds the tables to check, so a mod is judged on the rows it
     authors; it defaults to the catalogue's own tables. A place or title a
     world lacks is inert and is not an error. */
  const MARKET_ID = /^[a-z][a-z0-9_]*$/;
  const PROFILE_FIELDS = { cultures:true, faiths:true, seasons:true, goods:true };
  const SHOCK_FIELDS = { name:true, kind:true, yearMin:true, yearMax:true, seasons:true, climateZones:true,
    places:true, goods:true, production:true, demand:true, flow:true, severe:true, duration:true };
  FB.marketContentFaults = function (data, rows) {
    data = data || content();
    rows = rows || data;
    const out = [];
    const goods = data.marketGoods || {};
    function plain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
    function number(value, low, high) { return typeof value === 'number' && isFinite(value) && value >= low && value <= high; }
    function whole(value, low, high) { return number(value, low, high) && Math.floor(value) === value; }
    function fields(value, allowed, path) {
      for (const key of Object.keys(value)) {
        if (!ownRow(allowed, key)) out.push(FB.T('{path}.{field} is not recognized.', { path:path, field:key }));
      }
    }
    function list(value, path, field, test) {
      if (value === undefined) return;
      if (!Array.isArray(value) || !value.length || value.length > 256 || value.some(function (entry, i) {
        return !test(entry) || value.indexOf(entry) !== i;
      })) out.push(FB.T('{path}.{field} must list known values, each once.', { path:path, field:field }));
    }
    function known(table) {
      return function (id) { return typeof id === 'string' && ownRow(table || {}, id); };
    }
    function goodValues(value, path) {
      if (!plain(value) || !Object.keys(value).length || Object.keys(value).some(function (id) {
        return !ownRow(goods, id) || !number(value[id], 0, 100);
      })) out.push(FB.T('{path} must map known market goods to numbers from 0 to 100.', { path:path }));
    }
    function each(name, check) {
      const table = rows[name];
      if (table === undefined) return;
      if (!plain(table) || Object.keys(table).length > 512) {
        out.push(FB.T('{path} must be an object of at most {count} rows keyed by id.', { path:name, count:512 }));
        return;
      }
      for (const id of Object.keys(table)) {
        const path = name + '.' + id;
        if (!MARKET_ID.test(id)) out.push(FB.T('{path} needs a lowercase id.', { path:path }));
        else if (!plain(table[id])) out.push(FB.T('{path} must be an object.', { path:path }));
        else check(table[id], path, id);
      }
    }
    each('marketTerrainOutput', goodValues);
    each('marketDemandProfiles', function (row, path) {
      fields(row, PROFILE_FIELDS, path);
      list(row.cultures, path, 'cultures', known(data.cultures));
      list(row.faiths, path, 'faiths', known(data.religions));
      list(row.seasons, path, 'seasons', function (season) { return whole(season, 0, 3); });
      goodValues(row.goods, path + '.goods');
    });
    each('marketShocks', function (row, path) {
      fields(row, SHOCK_FIELDS, path);
      if (typeof row.name !== 'string' || !row.name.trim() || row.name.length > 120)
        out.push(FB.T('{path}.name needs a name of at most 120 characters.', { path:path }));
      if (SHOCK_KINDS.indexOf(row.kind) < 0) out.push(FB.T('{path}.kind must be dated, seasonal or climate.', { path:path }));
      for (const field of ['yearMin', 'yearMax']) {
        if (row[field] !== undefined && !whole(row[field], -10000, 10000))
          out.push(FB.T('{path}.{field} must be a whole year.', { path:path, field:field }));
      }
      if (row.yearMax < row.yearMin) out.push(FB.T('{path}.yearMax must not precede yearMin.', { path:path }));
      if (row.kind === 'dated' && row.yearMin === undefined ||
          row.kind === 'seasonal' && row.seasons === undefined ||
          row.kind === 'climate' && row.climateZones === undefined) {
        out.push(FB.T('{path} lacks the window its kind needs: yearMin for dated, seasons for seasonal, climateZones for climate.',
          { path:path }));
      }
      list(row.seasons, path, 'seasons', function (season) { return whole(season, 0, 3); });
      list(row.climateZones, path, 'climateZones', known(data.climateZones));
      list(row.places, path, 'places', function (place) { return typeof place === 'string' && MARKET_ID.test(place); });
      list(row.goods, path, 'goods', known(goods));
      for (const field of ['production', 'demand', 'flow']) {
        if (row[field] !== undefined && !number(row[field], -1, 2))
          out.push(FB.T('{path}.{field} must be a number from -1 to 2.', { path:path, field:field }));
      }
      if (row.severe !== undefined && typeof row.severe !== 'boolean')
        out.push(FB.T('{path}.severe must be true or false.', { path:path }));
      if (!row.production && !row.demand && !row.flow && !row.severe)
        out.push(FB.T('{path} needs a production, demand or flow change, or severe.', { path:path }));
      if (!whole(row.duration, 1, 40))
        out.push(FB.T('{path}.duration must be a whole number of seasons from 1 to 40.', { path:path }));
    });
    const types = data.marketEndowmentTypes || {};
    function tags(value, path) {
      if (!Array.isArray(value) || value.some(function (id) { return !ownRow(types, id); }))
        out.push(FB.T('{path} must list known endowments.', { path:path }));
    }
    function places(value, path, check) {
      if (value === undefined) return;
      if (!plain(value)) {
        out.push(FB.T('{path} must be an object.', { path:path }));
        return;
      }
      for (const place of Object.keys(value)) check(value[place], path + '.' + place);
    }
    const worlds = rows.marketEndowmentWorlds;
    if (worlds !== undefined && !plain(worlds)) {
      out.push(FB.T('{path} must be an object.', { path:'marketEndowmentWorlds' }));
    } else for (const id of Object.keys(worlds || {})) {
      const row = worlds[id], path = 'marketEndowmentWorlds.' + id;
      if (!ownRow(data.bookmarks || {}, id)) out.push(FB.T('{path} does not name a bookmark.', { path:path }));
      else if (!plain(row)) out.push(FB.T('{path} must be an object.', { path:path }));
      else {
        fields(row, { duchies:true, counties:true }, path);
        places(row.duchies, path + '.duchies', tags);
        places(row.counties, path + '.counties', function (value, at) {
          if (!plain(value)) {
            out.push(FB.T('{path} must be an object.', { path:at }));
            return;
          }
          fields(value, { add:true, suppress:true }, at);
          if (value.add !== undefined) tags(value.add, at + '.add');
          if (value.suppress !== undefined) tags(value.suppress, at + '.suppress');
        });
      }
    }
    return out;
  };

  function goodIds() {
    const table = content().marketGoods || {};
    const ids = Object.keys(table);
    ids.sort(function (a, b) {
      const ao = Number(table[a].order) || 0;
      const bo = Number(table[b].order) || 0;
      return ao - bo || (a < b ? -1 : a > b ? 1 : 0);
    });
    return ids;
  }

  function stockNumber(value) {
    return Math.max(0, Math.round((Number(value) || 0) * 10) / 10);
  }

  function priceNumber(value) {
    return Math.max(0.01, Math.round((Number(value) || 1) * 100) / 100);
  }

  function emptyVector(ids, value) {
    const out = [];
    for (let i = 0; i < ids.length; i++) out.push(value || 0);
    return out;
  }

  function provinceIds() {
    if (provinceWorld === FB.world) return stableProvinceIds;
    const ids = [];
    const byId = FB.world && FB.world.byId || {};
    for (const id in byId) if (!byId[id].wasteland) ids.push(id);
    ids.sort();
    provinceWorld = FB.world;
    stableProvinceIds = ids;
    return stableProvinceIds;
  }

  function terrainOutput(profile, terrain) {
    return profile.terrain[terrain] || profile.terrain[profile.terrainFallback];
  }

  /* ===== Local life: settlement market weight =====
     Each visible settlement adds its kind's weight to the county's market
     stock: balance settlementMarketWeights when it lists the kind (era,
     government form, bookmark and mod layers tune it there), else the
     kind's own marketWeight in FBDATA.settlementKinds, else
     settlementMarketWeightDefault. The default rows village, town and city
     declare no weight, so their weights stay the balance keys.

     The settlement kinds themselves are read here too, in the first script
     after js/world.js, which extends its settlement functions in place:
     FB.settlementKindRank, FB.siteKindRank, FB.settlementsOf,
     FB.settlementCapacity, FB.settlementVisibleCount,
     FB.settlementDevelopment and FB.settlementName read the kind rows, and
     FB.validateBookmark accepts a layout settlement of any kind row and
     reports faults in the rows. The rows compile once per catalogue,
     active world and mod change, so a settlement read costs a few
     comparisons. A settlement's live kind starts from its site's kind (a
     kind without a row, or outside the world's kinds, counts as the lowest
     kind), climbs every promotion step its slot and development reach,
     then follows every decline step whose conditions hold; a generated
     site whose kind's abandonment conditions hold drops out of sight
     unless something anchors it. Rank stays the 0 to 2 tier the map,
     taxes and lordships read. Founding capacity follows the head site's
     kind. FBDATA.settlementKindWorlds keeps the released 867 and 1066
     worlds on village, town and city, where every result equals the
     built-in rule. Design:
     docs/designs/provinces.md (Local life as data). Read only: nothing
     here writes campaign or catalogue state. */
  function kindOwn(table, key) {
    return !!table && typeof table === 'object' && Object.prototype.hasOwnProperty.call(table, key);
  }
  function kindRecord(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function settlementKindRow(table, kind) {
    return kindOwn(table, kind) && kindRecord(table[kind]) ? table[kind] : null;
  }

  function settlementMarketWeight(kind) {
    const weights = DATA.balance.settlementMarketWeights;
    if (Object.prototype.hasOwnProperty.call(weights, kind)) return weights[kind];
    const row = settlementKindRow(DATA.settlementKinds, kind);
    return row && typeof row.marketWeight === 'number'
      ? row.marketWeight : DATA.balance.settlementMarketWeightDefault;
  }
  FB.settlementMarketWeight = settlementMarketWeight;

  /* The kinds a world may use, or null for every kind: the world
     revision's own list when FBDATA.settlementKindWorlds names one, else
     the bookmark's list. Pure. */
  function worldKindLimit(data, definition) {
    const worlds = data && data.settlementKindWorlds;
    const entry = definition && kindOwn(worlds, definition.id) ? worlds[definition.id] : null;
    if (!kindRecord(entry)) return null;
    if (kindRecord(entry.revisions) && kindOwn(entry.revisions, definition.revision)) {
      const own = entry.revisions[definition.revision];
      return Array.isArray(own) ? own : null;
    }
    return Array.isArray(entry.kinds) ? entry.kinds : null;
  }

  function localRule(eligible, tech) {
    const rule = {
      cultures:eligible && Array.isArray(eligible.cultures) ? eligible.cultures : null,
      faiths:eligible && Array.isArray(eligible.faiths) ? eligible.faiths : null,
      terrain:eligible && Array.isArray(eligible.terrain) ? eligible.terrain : null,
      coastal:eligible && typeof eligible.coastal === 'boolean' ? eligible.coastal : null,
      tech:typeof tech === 'string' ? tech : null
    };
    return rule.cultures || rule.faiths || rule.terrain || rule.coastal !== null || rule.tech
      ? rule : null;
  }

  /* Decline and abandonment conditions: development below a level, a
     devastated county, a war that has lasted some days. Every condition a
     rule gives must hold; a rule that gives none is ignored. */
  function kindConditions(rule) {
    const cond = {
      below:typeof rule.below === 'number' ? rule.below : null,
      devastated:rule.devastated === true,
      warDays:typeof rule.warDays === 'number' ? rule.warDays : null
    };
    return cond.below !== null || cond.devastated || cond.warDays !== null ? cond : null;
  }

  /* Steps whose target is a usable kind of strictly higher (promotion) or
     lower (decline) rank, in their authored order, so every chain ends. */
  function kindSteps(list, byId, rank, direction) {
    const out = [];
    if (!Array.isArray(list)) return out;
    for (let i = 0; i < list.length; i++) {
      const step = list[i];
      const to = kindRecord(step) && typeof step.to === 'string' ? byId[step.to] : null;
      if (!to || !to.reachable || (to.rank - rank) * direction <= 0) continue;
      const cond = direction < 0 ? kindConditions(step) : null;
      if (direction < 0 && !cond) continue;
      out.push({
        to:to, slot:typeof step.slot === 'number' ? step.slot : -1,
        dev:typeof step.dev === 'number' ? step.dev : 0, cond:cond
      });
    }
    return out;
  }

  let kindRevision = 0;
  let kindIndex = null;
  function compileKinds(data, definition) {
    const table = data && data.settlementKinds;
    const out = {
      data:data, table:table, worlds:data && data.settlementKindWorlds, world:definition,
      revision:kindRevision, byId:Object.create(null), lowest:null, thresholds:[],
      abandons:false, allLegacyFounding:true, maxSlot:1
    };
    if (!kindRecord(table)) return out;
    const limit = worldKindLimit(data, definition);
    const era = definition && FB.bookmarkEra ? FB.bookmarkEra(definition) : null;
    const ids = Object.keys(table);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i], row = table[id];
      // Rank is the tier the map marker, settlement taxes and lordships read.
      if (!kindRecord(row) || !wholeIn(row.rank, 0, 2) ||
          (limit && limit.indexOf(id) < 0)) continue;
      const eligible = kindRecord(row.eligible) ? row.eligible : null;
      const founding = Array.isArray(row.founding) ? row.founding : [];
      const legacyFounding = founding.length === 4 && founding[0] === 3 &&
        founding[1] === 5 && founding[2] === 7 && founding[3] === 9;
      if (!legacyFounding) out.allLegacyFounding = false;
      const kind = {
        id:id, row:row, rank:row.rank, promote:[], decline:[],
        founding:founding, legacyFounding:legacyFounding, flatPromote:null,
        abandon:kindRecord(row.abandon) ? kindConditions(row.abandon) : null,
        // An era limit is fixed for the whole world, so it is settled here.
        reachable:!eligible || !Array.isArray(eligible.eras) || eligible.eras.indexOf(era) >= 0,
        local:localRule(eligible, row.requiresTech)
      };
      out.byId[id] = kind;
      if (kind.abandon) out.abandons = true;
      if (!out.lowest || kind.rank < out.lowest.rank) out.lowest = kind;
    }
    const seen = Object.create(null);
    let maxSlot = 1;
    for (const id in out.byId) {
      const kind = out.byId[id];
      kind.promote = kindSteps(kind.row.promote, out.byId, kind.rank, 1);
      kind.decline = kindSteps(kind.row.decline, out.byId, kind.rank, -1);
      for (let i = 0; i < kind.promote.length; i++) {
        if (kind.promote[i].slot > maxSlot) maxSlot = kind.promote[i].slot;
        if (seen[kind.promote[i].dev]) continue;
        seen[kind.promote[i].dev] = true;
        out.thresholds.push(kind.promote[i].dev);
      }
    }
    out.thresholds.sort(function (a, b) { return a - b; });
    out.maxSlot = maxSlot;
    for (const id in out.byId) {
      const root = out.byId[id];
      let hasLocal = false;
      const stack = [root], visited = Object.create(null);
      while (stack.length && !hasLocal) {
        const cur = stack.pop();
        if (visited[cur.id]) continue;
        visited[cur.id] = true;
        for (let i = 0; i < cur.promote.length; i++) {
          const to = cur.promote[i].to;
          if (to.local) { hasLocal = true; break; }
          if (!visited[to.id]) stack.push(to);
        }
      }
      if (hasLocal) continue;
      const tableBySlot = new Array(maxSlot + 2);
      for (let s = 0; s <= maxSlot + 1; s++) {
        const steps = [];
        let prev = root;
        for (let t = 0; t < out.thresholds.length; t++) {
          const dev = out.thresholds[t];
          let cur = root;
          for (let i = 0; i < cur.promote.length; i++) {
            const step = cur.promote[i];
            if ((step.slot < 0 || step.slot === s) && dev >= step.dev) {
              cur = step.to;
              i = -1;
            }
          }
          if (cur !== prev) {
            steps.push({ dev:dev, to:cur });
            prev = cur;
          }
        }
        tableBySlot[s] = steps.length ? steps.reverse() : null;
      }
      root.flatPromote = tableBySlot;
    }
    return out;
  }
  function settlementKinds() {
    const data = window.FBDATA, world = FB.activeBookmark || null, c = kindIndex;
    if (c && c.data === data && c.table === (data && data.settlementKinds) &&
        c.worlds === (data && data.settlementKindWorlds) && c.world === world &&
        c.revision === kindRevision) return c;
    kindIndex = compileKinds(data, world);
    return kindIndex;
  }

  function kindDevelopment(state, pid) {
    const pr = FB.world && FB.world.byId ? FB.world.byId[pid] : null;
    return (state && state.dev && state.dev[pid]) || (pr ? pr.dev0 : 0) || 1;
  }

  /* Where a settlement stands, read only when a step's target limits its
     culture, faith, terrain, coast or technology. */
  function kindPlace(state, pid) {
    const pr = FB.world && FB.world.byId ? FB.world.byId[pid] : null;
    return {
      state:state, pid:pid,
      culture:state && FB.countyCulture ? FB.countyCulture(state, pid) : pr && pr.culture,
      faith:state && FB.countyReligion ? FB.countyReligion(state, pid) : pr && pr.religion,
      terrain:pr ? pr.terrain : null,
      coastal:!!(pr && pr.coastal)
    };
  }
  /* The county owner's sovereign has completed the technology. Reads the
     saved record without normalizing it. */
  function kindTechKnown(state, pid, tech) {
    const owner = state && state.owner ? state.owner[pid] : null;
    if (!owner) return false;
    const rid = FB.techRealmId ? FB.techRealmId(state, owner) : owner;
    const record = state.realmTech && state.realmTech[rid];
    return !!record && Array.isArray(record.completed) && record.completed.indexOf(tech) >= 0;
  }
  function kindFits(kind, place) {
    const rule = kind.local;
    if (rule.cultures && !rule.cultures.some(function (id) {
      return id === place.culture || (!!place.culture && !!FB.cultureIsA &&
        FB.cultureIsA(place.culture, id, place.state));
    })) return false;
    if (rule.faiths && rule.faiths.indexOf(place.faith) < 0) return false;
    if (rule.terrain && rule.terrain.indexOf(place.terrain) < 0) return false;
    if (rule.coastal !== null && rule.coastal !== place.coastal) return false;
    return !rule.tech || kindTechKnown(place.state, place.pid, rule.tech);
  }
  /* A severe market shock in the county: raid devastation or hostile
     armies in it. */
  function countyDevastated(state, pid) {
    const shocks = state && state.market && state.market.shocks;
    if (!Array.isArray(shocks)) return false;
    for (let i = 0; i < shocks.length; i++) {
      if (shocks[i] && shocks[i].provinceId === pid && shocks[i].severe) return true;
    }
    return false;
  }
  /* Days the longest war of the county's holder or any of its lieges has
     lasted. */
  function countyWarDays(state, pid) {
    if (!state || !state.wars || !FB.realmWars) return 0;
    let rid = state.holder && state.holder[pid] || state.owner && state.owner[pid];
    let longest = 0;
    const seen = Object.create(null);
    while (rid && !seen[rid]) {
      seen[rid] = true;
      const wars = FB.realmWars(state, rid);
      for (let i = 0; i < wars.length; i++) {
        if (typeof wars[i].startedTurn === 'number') longest = Math.max(longest, state.turn - wars[i].startedTurn);
      }
      rid = rid === 'player' ? state.player && state.player.liege
        : state.realms && state.realms[rid] && state.realms[rid].liege;
    }
    return longest;
  }
  function conditionsHold(cond, state, pid, dev) {
    return (cond.below === null || dev < cond.below) &&
      (!cond.devastated || countyDevastated(state, pid)) &&
      (cond.warDays === null || countyWarDays(state, pid) >= cond.warDays);
  }

  function liveKind(c, state, pid, slot, baseId, dev, promotionsOnly) {
    let kind = c.byId[baseId] || c.lowest, place = null;
    if (kind.flatPromote) {
      const steps = kind.flatPromote[slot <= c.maxSlot ? slot : c.maxSlot + 1];
      if (steps) {
        for (let i = 0; i < steps.length; i++) {
          if (dev >= steps[i].dev) { kind = steps[i].to; break; }
        }
      }
      if (promotionsOnly || !kind.decline.length) return kind;
    } else {
      for (let i = 0; i < kind.promote.length; i++) {
        const step = kind.promote[i];
        if ((step.slot < 0 || step.slot === slot) && dev >= step.dev &&
            (!step.to.local || kindFits(step.to, place || (place = kindPlace(state, pid))))) {
          kind = step.to;
          i = -1;
        }
      }
      if (promotionsOnly || !kind.decline.length) return kind;
    }
    for (let i = 0; i < kind.decline.length; i++) {
      const step = kind.decline[i];
      if (conditionsHold(step.cond, state, pid, dev) &&
          (!step.to.local || kindFits(step.to, place || (place = kindPlace(state, pid))))) {
        kind = step.to;
        i = -1;
      }
    }
    return kind;
  }

  /* Founding capacity: the built-in count of generated slots plus one per
     founding level of the head site's kind that development has reached,
     never fewer than the authored slots. */
  function foundingCapacity(c, info, dev) {
    const head = info.list[0] && c.byId[info.list[0].kind] || c.lowest;
    let gained = 0;
    for (let i = 0; i < head.founding.length; i++) if (dev >= head.founding[i]) gained++;
    return Math.min(info.list.length, Math.max(info.authored, info.legacyBase + gained));
  }

  /* What FB.settlementVisibleCount keeps visible besides founding: the
     established count, a standing fort, buildings, family enterprises,
     local community projects and the player's home. Read only when the
     head site's kind founds fewer settlements than the built-in rule and
     nothing anchors more than that rule. Abandonment reads the same anchors
     with settlement lordships in place of the established count, which
     records every site a campaign has seen. */
  function settlementAnchors(state, pid, buildingFloor, info, abandoning) {
    let floor = 0;
    if (!abandoning) floor = FB.settlementEstablishedCount ? FB.settlementEstablishedCount(state, pid) : 0;
    else {
      const record = state && state.settlementLordships && state.settlementLordships.counties &&
        state.settlementLordships.counties[pid];
      const held = record && record.lordships ? Object.keys(record.lordships) : [];
      for (let i = 0; i < held.length; i++) {
        const slot = Number(held[i]);
        if (isFinite(slot) && slot >= 0) floor = Math.max(floor, Math.floor(slot) + 1);
      }
    }
    if (state && FB.fortAt && typeof buildingFloor !== 'number') {
      const fort = FB.fortAt(state, pid);
      if (fort && !fort.ruined) floor = Math.max(floor, (fort.s | 0) + 1);
    }
    if (state) {
      if (typeof buildingFloor === 'number') floor = Math.max(floor, buildingFloor);
      else {
        const built = state.buildings && state.buildings[pid] || [];
        for (let i = 0; i < built.length; i++) {
          if (built[i] && typeof built[i] === 'object' && !built[i].ruined) floor = Math.max(floor, (built[i].s | 0) + 1);
        }
      }
      const enterprises = state.player && state.player.enterprises || [];
      for (let i = 0; i < enterprises.length; i++) {
        const e = enterprises[i];
        if (e && e.provinceId === pid) floor = Math.max(floor, (e.settlement | 0) + 1);
      }
      const county = state.population && state.population.counties && state.population.counties[pid];
      const projects = county && county.settlementCommunityProjects;
      if (projects) {
        const slots = Object.keys(projects);
        for (let i = 0; i < slots.length; i++) {
          const slot = Number(slots[i]);
          if (isFinite(slot) && slot >= 0) floor = Math.max(floor, Math.floor(slot) + 1);
        }
      }
      const p = state.player;
      if (p && pid === p.provinceId && typeof p.homeSettlement === 'number') {
        floor = Math.max(floor, (p.homeSettlement | 0) + 1);
      }
    }
    return Math.min(info.list.length, floor);
  }

  function countySites(pid) {
    return FB.world && FB.world.sitesByProv ? FB.world.sitesByProv[pid] || null : null;
  }
  const nativeSettlement = {
    kindRank:FB.settlementKindRank, siteKindRank:FB.siteKindRank,
    settlementsOf:FB.settlementsOf, capacity:FB.settlementCapacity,
    visibleCount:FB.settlementVisibleCount, development:FB.settlementDevelopment,
    name:FB.settlementName, displayName:FB.settlementDisplayName, validate:FB.validateBookmark
  };

  FB.settlementKindRank = function (kind) {
    const c = settlementKinds();
    if (!c.lowest) return nativeSettlement.kindRank.apply(this, arguments);
    return (c.byId[kind] || c.lowest).rank;
  };
  FB.siteKindRank = function (state, site) {
    const c = settlementKinds();
    if (!c.lowest) return nativeSettlement.siteKindRank.apply(this, arguments);
    return liveKind(c, state, site.pid, site.index, site.kind, kindDevelopment(state, site.pid)).rank;
  };
  FB.settlementsOf = function (state, pid) {
    const c = settlementKinds();
    if (!c.lowest) return nativeSettlement.settlementsOf.apply(this, arguments);
    const info = countySites(pid);
    if (!info) return [];
    const dev = kindDevelopment(state, pid);
    const n = FB.settlementVisibleCount === ourVisibleCount
      ? visibleCountWith(c, state, pid, undefined, info)
      : FB.settlementVisibleCount(state, pid);
    const inlineName = FB.settlementDisplayName === nativeSettlement.displayName;
    const names = inlineName && state ? state.settlementNames : null;
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const rec = info.list[i];
      out[i] = {
        site:rec.site,
        name:inlineName
          ? (names && kindOwn(names, rec.site) && typeof names[rec.site] === 'string' ? names[rec.site] : rec.name)
          : FB.settlementDisplayName(state, pid, i),
        kind:liveKind(c, state, pid, rec.index, rec.kind, dev).id,
        x:rec.x,
        y:rec.y,
        authored:rec.authored
      };
    }
    return out;
  };
  FB.settlementCapacity = function (state, pid) {
    const c = settlementKinds();
    if (!c.lowest) return nativeSettlement.capacity.apply(this, arguments);
    const info = countySites(pid);
    return info ? foundingCapacity(c, info, kindDevelopment(state, pid)) : 0;
  };
  /* The built-in count, corrected only where the head site's kind founds a
     different number of settlements than the built-in rule. A chartered
     county with established settlements keeps them as they are. */
  function foundedCount(c, state, pid, buildingFloor, info, visible) {
    const chartered = !!(state && state.settlementLordships &&
      state.settlementLordships.foundingVersion === 1);
    if (chartered && FB.settlementEstablishedCount && FB.settlementEstablishedCount(state, pid) > 0) return visible;
    const at = chartered ? null : state;
    const ours = foundingCapacity(c, info, kindDevelopment(at, pid));
    const theirs = nativeSettlement.capacity(at, pid);
    if (ours === theirs || (ours < theirs && visible > theirs)) return visible;
    if (ours > theirs) return Math.max(ours, visible);
    return Math.max(ours, settlementAnchors(state, pid, buildingFloor, info));
  }
  /* Abandonment: from the last visible site back, a generated site whose
     live kind's abandon conditions hold and that nothing anchors drops out.
     The head site and authored sites never do. */
  function withoutAbandoned(c, state, pid, buildingFloor, info, count) {
    const dev = kindDevelopment(state, pid);
    let floor = -1;
    while (count > 1) {
      const rec = info.list[count - 1];
      if (!rec || rec.authored) break;
      const kind = liveKind(c, state, pid, rec.index, rec.kind, dev);
      if (!kind.abandon || !conditionsHold(kind.abandon, state, pid, dev)) break;
      if (floor < 0) floor = settlementAnchors(state, pid, buildingFloor, info, true);
      if (count <= floor) break;
      count--;
    }
    return count;
  }
  function visibleCountWith(c, state, pid, buildingFloor, info) {
    const visible = nativeSettlement.visibleCount(state, pid, buildingFloor);
    const sites = info || (c.lowest ? countySites(pid) : null);
    if (!sites) return visible;
    if (c.allLegacyFounding && (!c.abandons || !state)) return visible;
    const head = sites.list[0] && c.byId[sites.list[0].kind] || c.lowest;
    const count = head.legacyFounding ? visible : foundedCount(c, state, pid, buildingFloor, sites, visible);
    return c.abandons && state ? withoutAbandoned(c, state, pid, buildingFloor, sites, count) : count;
  }
  const ourVisibleCount = function (state, pid, buildingFloor) {
    return visibleCountWith(settlementKinds(), state, pid, buildingFloor);
  };
  FB.settlementVisibleCount = ourVisibleCount;
  /* A promotion is named by the tier it reaches where the settlement panels
     already describe it (the head to rank 1 or 2, the second site to rank
     1), else by slot and kind id. */
  function promotionChange(slot, kind) {
    // Keys are the site slot and the settlement rank reached.
    const named = { '0:2':'head_city', '0:1':'head_town', '1:1':'second_town' };
    return named[slot + ':' + kind.rank] ||
      (slot === 0 ? 'head_' : slot === 1 ? 'second_' : 'site_' + (slot + 1) + '_') + kind.id;
  }
  /* The next development level that changes something in this county: a
     promotion of a site (head first) or a further founding slot. Decline
     steps are not projected. */
  FB.settlementDevelopment = function (state, pid) {
    const c = settlementKinds();
    const info = c.lowest ? countySites(pid) : null;
    if (!info) return nativeSettlement.development.apply(this, arguments);
    const pr = FB.world.byId[pid];
    if (!pr || pr.wasteland) return null;
    const development = kindDevelopment(state, pid);
    const head = info.list[0] && c.byId[info.list[0].kind] || c.lowest;
    const levels = c.thresholds.concat(head.founding).filter(function (level) {
      return level > development;
    }).sort(function (a, b) { return a - b; });
    let next = null, change = null;
    for (let i = 0; i < levels.length && next === null; i++) {
      const level = levels[i];
      for (let slot = 0; slot < info.list.length && next === null; slot++) {
        const rec = info.list[slot];
        const before = liveKind(c, state, pid, rec.index, rec.kind, level - 1, true);
        const after = liveKind(c, state, pid, rec.index, rec.kind, level, true);
        if (after === before) continue;
        next = level;
        change = promotionChange(slot, after);
      }
      if (next === null && foundingCapacity(c, info, level) > foundingCapacity(c, info, level - 1)) {
        next = level;
        change = 'founding_capacity';
      }
    }
    return {
      development:development,
      bookmark:pr.dev0 || 1,
      next:next,
      change:change,
      remaining:next === null ? 0 : next - development
    };
  };
  /* Generated sites take their names from the name pool of their kind (the
     lowest kind unless one is given), else from their culture's pool. World
     compilation draws again with the next hash while a name is taken, so
     the hash is mixed: every draw can reach every name of the pool, which
     yields at least 16 distinct names. */
  function mixedHash(h) {
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    return (h ^ (h >>> 16)) >>> 0;
  }
  FB.settlementName = function (cultureId, h, kind) {
    const c = settlementKinds();
    const entry = c.lowest ? (kind === undefined ? c.lowest : c.byId[kind]) : null;
    const pools = window.FBDATA && window.FBDATA.settlementNames;
    const pool = entry && typeof entry.row.names === 'string' && kindOwn(pools, entry.row.names)
      ? pools[entry.row.names] : null;
    if (!pool || !textList(pool.pre) || !textList(pool.suf) || distinctNames(pool) < 16) {
      return nativeSettlement.name.apply(this, arguments);
    }
    const m = mixedHash(h);
    return pool.pre[m % pool.pre.length] + pool.suf[Math.floor(m / pool.pre.length) % pool.suf.length];
  };

  /* Pure checks of FBDATA.settlementKinds and FBDATA.settlementKindWorlds,
     against the same catalogue's eras, technologies, name pools, building
     roles and career roles. Field names are object keys here. */
  const KIND_ID = /^[a-z][a-z0-9_]*$/;
  const PLACE_ID = /^[a-z0-9][a-z0-9_]*$/;
  const KIND_FIELDS = { name:1, icon:1, rank:1, promote:1, decline:1, abandon:1, founding:1, marketWeight:1,
    folk:1, buildingRoles:1, eligible:1, names:1, requiresTech:1 };
  const ELIGIBLE_FIELDS = { eras:1, cultures:1, faiths:1, terrain:1, coastal:1 };
  const PROMOTE_FIELDS = { to:1, dev:1, slot:1 };
  const DECLINE_FIELDS = { to:1, below:1, devastated:1, warDays:1 };
  const ABANDON_FIELDS = { below:1, devastated:1, warDays:1 };
  const WORLD_ENTRY_FIELDS = { kinds:1, revisions:1 };
  function wholeIn(value, low, high) {
    return typeof value === 'number' && Math.floor(value) === value && value >= low && value <= high;
  }
  function distinctList(list, test) {
    if (!Array.isArray(list) || !list.length) return false;
    for (let i = 0; i < list.length; i++) {
      if (!test(list[i]) || list.indexOf(list[i]) !== i) return false;
    }
    return true;
  }
  function textList(list) {
    return Array.isArray(list) && list.length > 0 && list.every(function (text) {
      return typeof text === 'string';
    });
  }
  // Distinct names a pool makes, counted up to 16.
  function distinctNames(pool) {
    const seen = Object.create(null);
    let count = 0;
    for (let i = 0; i < pool.pre.length && count < 16; i++) {
      for (let j = 0; j < pool.suf.length && count < 16; j++) {
        const name = pool.pre[i] + pool.suf[j];
        if (!seen[name]) {
          seen[name] = true;
          count++;
        }
      }
    }
    return count;
  }
  function settlementKindFaults(data) {
    const out = [];
    const table = data && data.settlementKinds, worlds = data && data.settlementKindWorlds;
    function fault(text) { out.push(text); }
    function extraFields(row, allowed, at) {
      Object.keys(row).forEach(function (key) {
        if (!kindOwn(allowed, key)) fault(at + '.' + key + ' is not recognized.');
      });
    }
    function conditions(rule, where) {
      if (rule.below === undefined && rule.devastated === undefined && rule.warDays === undefined) {
        fault(where + ' needs at least one of below, devastated or warDays.');
      }
      if (rule.below !== undefined && !wholeIn(rule.below, 1, 100)) fault(where + '.below must be a whole development level from 1 to 100.');
      if (rule.devastated !== undefined && rule.devastated !== true) fault(where + '.devastated must be true.');
      if (rule.warDays !== undefined && !wholeIn(rule.warDays, 1, 36000)) fault(where + '.warDays must be a whole number of days from 1 to 36000.');
    }
    function knownKind(id) {
      return typeof id === 'string' && !!settlementKindRow(table, id);
    }
    if (table === undefined && worlds === undefined) return out;
    if (!kindRecord(table)) {
      fault('settlementKinds must be an object keyed by kind id.');
      return out;
    }
    const roles = Object.create(null);
    const buildings = data.buildings || {};
    Object.keys(buildings).forEach(function (id) {
      if (kindRecord(buildings[id]) && typeof buildings[id].role === 'string') roles[buildings[id].role] = true;
    });
    function careerRole(role) {
      return typeof role === 'string' && kindOwn(FB.CAREER_ROLES, role) && !!(FB.roleCareer && FB.roleCareer(role));
    }
    function steps(list, at, row, direction) {
      if (list === undefined) return;
      if (!Array.isArray(list) || !list.length || list.length > 16) {
        fault(at + ' must be a list of 1 to 16 steps.');
        return;
      }
      list.forEach(function (step, index) {
        const where = at + '[' + index + ']';
        if (!kindRecord(step)) {
          fault(where + ' must be an object.');
          return;
        }
        extraFields(step, direction > 0 ? PROMOTE_FIELDS : DECLINE_FIELDS, where);
        const target = knownKind(step.to) ? table[step.to] : null;
        if (!target) fault(where + '.to must name a settlement kind.');
        else if (wholeIn(row.rank, 0, 2) && wholeIn(target.rank, 0, 2) &&
            (target.rank - row.rank) * direction <= 0) {
          fault(where + '.to must name a kind of ' + (direction > 0 ? 'higher' : 'lower') + ' rank.');
        }
        if (direction > 0) {
          if (!wholeIn(step.dev, 1, 100)) fault(where + '.dev must be a whole development level from 1 to 100.');
          if (step.slot !== undefined && !wholeIn(step.slot, 0, 7)) fault(where + '.slot must be a whole slot number from 0 to 7.');
          return;
        }
        conditions(step, where);
      });
    }
    Object.keys(table).forEach(function (id) {
      const row = table[id], at = 'settlementKinds.' + id;
      if (!KIND_ID.test(id)) fault(at + ' needs a lower-case id: a letter, then letters, digits or underscores.');
      if (!kindRecord(row)) {
        fault(at + ' must be an object.');
        return;
      }
      extraFields(row, KIND_FIELDS, at);
      if (typeof row.name !== 'string' || !row.name.trim()) fault(at + '.name must be non-empty text.');
      if (row.icon !== undefined && !(typeof row.icon === 'string' && row.icon.trim() && row.icon.length <= 8)) {
        fault(at + '.icon must be one symbol of at most 8 characters.');
      }
      if (!wholeIn(row.rank, 0, 2)) fault(at + '.rank must be 0, 1 or 2.');
      if (row.founding !== undefined && !(Array.isArray(row.founding) && row.founding.length <= 8 &&
          row.founding.every(function (level, i) {
            return wholeIn(level, 1, 100) && (i === 0 || level > row.founding[i - 1]);
          }))) fault(at + '.founding must list at most 8 rising whole development levels from 1 to 100.');
      if (row.marketWeight !== undefined && !(typeof row.marketWeight === 'number' &&
          row.marketWeight >= 0 && row.marketWeight <= 100)) fault(at + '.marketWeight must be a number from 0 to 100.');
      if (row.folk !== undefined && !(Array.isArray(row.folk) && row.folk.length && row.folk.every(careerRole))) {
        fault(at + '.folk must be a non-empty list of career roles.');
      }
      if (row.buildingRoles !== undefined && !distinctList(row.buildingRoles, function (role) {
        return typeof role === 'string' && !!roles[role];
      })) fault(at + '.buildingRoles must be a non-empty list of distinct building roles.');
      const pool = typeof row.names === 'string' && kindOwn(data.settlementNames, row.names)
        ? data.settlementNames[row.names] : null;
      if (row.names !== undefined && !(kindRecord(pool) && textList(pool.pre) && textList(pool.suf) &&
          distinctNames(pool) >= 16)) {
        fault(at + '.names must name a settlementNames pool whose pre and suf text lists make at least 16 distinct names.');
      }
      if (row.requiresTech !== undefined && !(typeof row.requiresTech === 'string' &&
          kindOwn(data.tech, row.requiresTech))) fault(at + '.requiresTech must name a technology.');
      if (row.eligible !== undefined) {
        const eligible = row.eligible, where = at + '.eligible';
        if (!kindRecord(eligible) || !Object.keys(eligible).length) fault(where + ' must be an object with at least one limit.');
        else {
          extraFields(eligible, ELIGIBLE_FIELDS, where);
          if (eligible.eras !== undefined && !distinctList(eligible.eras, function (era) {
            return typeof era === 'string' && kindOwn(data.eras, era);
          })) fault(where + '.eras must be a non-empty list of distinct era ids.');
          [[eligible.cultures, '.cultures'], [eligible.faiths, '.faiths'], [eligible.terrain, '.terrain']].forEach(function (pair) {
            if (pair[0] !== undefined && !distinctList(pair[0], function (value) {
              return typeof value === 'string' && PLACE_ID.test(value);
            })) fault(where + pair[1] + ' must be a non-empty list of distinct lower-case ids.');
          });
          if (eligible.coastal !== undefined && typeof eligible.coastal !== 'boolean') fault(where + '.coastal must be true or false.');
        }
      }
      steps(row.promote, at + '.promote', row, 1);
      steps(row.decline, at + '.decline', row, -1);
      if (row.abandon !== undefined) {
        if (!kindRecord(row.abandon)) fault(at + '.abandon must be an object.');
        else {
          extraFields(row.abandon, ABANDON_FIELDS, at + '.abandon');
          conditions(row.abandon, at + '.abandon');
        }
      }
    });
    if (worlds === undefined) return out;
    if (!kindRecord(worlds)) {
      fault('settlementKindWorlds must be an object keyed by bookmark id.');
      return out;
    }
    function kindList(list, at) {
      if (!distinctList(list, knownKind)) fault(at + ' must be a non-empty list of distinct settlement kinds.');
    }
    Object.keys(worlds).forEach(function (id) {
      const entry = worlds[id], at = 'settlementKindWorlds.' + id;
      if (entry === null) return;
      if (!kindRecord(entry)) {
        fault(at + ' must be an object or null.');
        return;
      }
      extraFields(entry, WORLD_ENTRY_FIELDS, at);
      kindList(entry.kinds, at + '.kinds');
      if (entry.revisions === undefined) return;
      if (!kindRecord(entry.revisions)) {
        fault(at + '.revisions must be an object keyed by world revision id.');
        return;
      }
      Object.keys(entry.revisions).forEach(function (revision) {
        if (entry.revisions[revision] !== null) kindList(entry.revisions[revision], at + '.revisions.' + revision);
      });
    });
    return out;
  }
  let kindFaultMemo = null;
  function currentKindFaults(data) {
    const m = kindFaultMemo;
    if (m && m.data === data && m.table === data.settlementKinds && m.worlds === data.settlementKindWorlds &&
        m.names === data.settlementNames && m.tech === data.tech && m.buildings === data.buildings &&
        m.eras === data.eras && m.careers === data.careers && m.revision === kindRevision) return m.faults;
    kindFaultMemo = {
      data:data, table:data.settlementKinds, worlds:data.settlementKindWorlds, names:data.settlementNames,
      tech:data.tech, buildings:data.buildings, eras:data.eras, careers:data.careers, revision:kindRevision,
      faults:settlementKindFaults(data)
    };
    return kindFaultMemo.faults;
  }

  /* World validation accepts a layout settlement of any kind row the world
     uses (FBDATA.settlementKindWorlds), names a kind row the world does not
     use, and adds each fault of the rows themselves once, so a fault makes
     every world unavailable with its reason, as other catalogue faults do. */
  const INVALID_SITE_KIND = / settlement (\d+) has invalid kind ([a-z][a-z0-9_]*)\.$/;
  FB.validateBookmark = function (definition, resolvedRevision, storyContext, worldOnly) {
    const errors = nativeSettlement.validate.apply(this, arguments);
    const data = window.FBDATA;
    const table = data && data.settlementKinds;
    const kept = [];
    for (let i = 0; i < errors.length; i++) {
      const match = typeof errors[i] === 'string' ? INVALID_SITE_KIND.exec(errors[i]) : null;
      if (!match || !settlementKindRow(table, match[2])) {
        kept.push(errors[i]);
        continue;
      }
      const limit = worldKindLimit(data, definition);
      if (limit && limit.indexOf(match[2]) < 0) {
        kept.push(errors[i].replace(INVALID_SITE_KIND, ' settlement ' + match[1] + ' has kind ' +
          match[2] + ', which this world does not use.'));
      }
    }
    const faults = data ? currentKindFaults(data) : [];
    for (let i = 0; i < faults.length; i++) {
      const text = 'Settlement kinds: ' + faults[i];
      if (kept.indexOf(text) < 0) kept.push(text);
    }
    return kept;
  };

  FB.settlementKinds = {
    faults:settlementKindFaults,
    // A mod or test that changes the kind tables in place calls this.
    invalidate:function () {
      kindRevision++;
      kindIndex = null;
      kindFaultMemo = null;
    },
    worldKinds:function (definition) {
      const limit = worldKindLimit(window.FBDATA, definition);
      return limit ? limit.slice() : null;
    },
    name:function (state, kind) {
      const row = settlementKindRow(DATA.settlementKinds, kind);
      const viewer = state && state.player ? state.player.charId : null;
      return row ? FB.dataText(state || null, viewer, 'settlementKind', kind, row, 'name', {}) : '';
    },
    // The kind's own icon, else the village, town or city icon of its rank.
    icon:function (kind) {
      const row = settlementKindRow(DATA.settlementKinds, kind);
      return row && row.icon || ['🏡', '🏘', '🏙'][row ? row.rank : 0];
    },
    // The kind's own profession pool: the balance pool when it lists the
    // kind, else the row's folk, else null for the caller's fallback pool.
    folk:function (kind) {
      const pools = DATA.balance && DATA.balance.localFolkProfessionPools;
      if (kindOwn(pools, kind) && Array.isArray(pools[kind])) return pools[kind].slice();
      const row = settlementKindRow(DATA.settlementKinds, kind);
      return row && Array.isArray(row.folk) ? row.folk.slice() : null;
    },
    buildingRoles:function (kind) {
      const row = settlementKindRow(DATA.settlementKinds, kind);
      return row && Array.isArray(row.buildingRoles) ? row.buildingRoles.slice() : [];
    }
  };
  /* ===== end settlement market weight ===== */

  function countyBase(state, pid) {
    const pr = FB.world.byId[pid];
    const dev = Math.max(1, Number(state.dev && state.dev[pid]) || pr.dev0 || pr.dev || 1);
    const sites = FB.settlementsOf ? FB.settlementsOf(state, pid) : [];
    let settlementWeight = 0;
    for (let i = 0; i < sites.length; i++) {
      settlementWeight += settlementMarketWeight(sites[i].kind);
    }
    const scale = balance('marketStockScale', 12);
    return {
      dev:dev,
      sites:sites,
      amount:(5 + dev * 3 + settlementWeight) * scale
    };
  }

  /* Civilian demand, before shocks and the player household. */
  function baseDemand(state, pid, ids, context) {
    const base = context && context.counties[pid]
      ? context.counties[pid].base : countyBase(state, pid);
    const popFactor = FB.countyPopulationFactor ? FB.countyPopulationFactor(state, pid) : 1.0;
    const minDemandFactor = balance('populationDemandFactorMin', 0.60);
    const maxDemandFactor = balance('populationDemandFactorMax', 1.60);
    const clampedPopFactor = FB.clamp(popFactor, minDemandFactor, maxDemandFactor);
    const profile = marketProfile(state, pid, context);
    const luxury = profile.luxuryBase + Math.min(profile.luxuryCap, base.dev * profile.luxuryPerDev);
    const ratios = Object.assign({}, profile.ratios, { luxuries:luxury });
    const out = [];
    const population = state.population && state.population.counties && state.population.counties[pid];
    const people = population && isFinite(Number(population.count)) ? Math.max(0, Number(population.count)) :
      (FB.countyPopulationBaseline ? FB.countyPopulationBaseline(state, pid) : base.amount * 40);
    const roles = context ? context.roles : goodRoles();
    for (let i = 0; i < ids.length; i++) out.push(roles.food[ids[i]] !== undefined
      ? people / Math.max(1, balance('marketFoodPeoplePerUnit', 40)) * roles.food[ids[i]]
      : base.amount * clampedPopFactor * (ratios[ids[i]] || profile.demandFallback));
    const multipliers = countyDemandMultipliers(state, pid,
      context ? context.demand : demandCompiler(state, ids));
    if (multipliers) for (let i = 0; i < out.length; i++) out[i] *= multipliers[i];
    return out;
  }

  function arrayMap(oldIds, values, ids, fallback) {
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      const at = oldIds.indexOf(ids[i]);
      out.push(at >= 0 && values && isFinite(Number(values[at])) ? Number(values[at]) : fallback(i));
    }
    return out;
  }

  function normalShock(shock, index) {
    if (!shock || typeof shock !== 'object') return null;
    const ids = goodIds();
    const pid = shock.provinceId || shock.pid || null;
    if (pid && (!FB.world.byId[pid] || FB.world.byId[pid].wasteland)) return null;
    if (shock.goodId && ids.indexOf(shock.goodId) < 0) return null;
    const remaining = Math.max(0, Math.floor(Number(shock.remaining === undefined ?
      shock.seasons : shock.remaining) || 0));
    if (!remaining) return null;
    return {
      id:String(shock.id || ('market_shock_' + index)),
      source:String(shock.source || 'market_disruption'),
      provinceId:pid,
      goodId:shock.goodId || null,
      production:Math.max(-1, Math.min(2, Number(shock.production) || 0)),
      demand:Math.max(-1, Math.min(2, Number(shock.demand) || 0)),
      flow:Math.max(-1, Math.min(2, Number(shock.flow) || 0)),
      severe:shock.severe === true,
      remaining:remaining
    };
  }

  FB.marketRaidYield = function (endowments, key, fallback) {
    var amount = fallback || 0;
    endowments.forEach(function (id) {
      var row = FBDATA.marketRaidYields[id];
      if (row && typeof row[key] === 'number') amount = Math.max(amount, row[key]);
    });
    return amount;
  };

  /* A good's role and food share (see Good roles above). */
  function goodRoleFaulty(good) {
    if (good.role !== undefined && GOOD_ROLES.indexOf(good.role) < 0) return true;
    const share = good.foodShare;
    return share !== undefined && !(good.role === 'food' && typeof share === 'number' &&
      share > 0 && share <= 10);
  }

  FB.validateMarketData = function (goods, types, endowments, geography) {
    const faults = [];
    if (!goods || typeof goods !== 'object' || Array.isArray(goods)) {
      faults.push('marketGoods must be an object.');
      goods = {};
    }
    if (!types || typeof types !== 'object' || Array.isArray(types)) {
      faults.push('marketEndowmentTypes must be an object.');
      types = {};
    }
    if (!endowments || typeof endowments !== 'object' || Array.isArray(endowments)) {
      faults.push('marketEndowments must be an object.');
      endowments = {};
    }
    const ids = Object.keys(goods);
    if (!ids.length) faults.push('marketGoods must define at least one basket.');
    for (let i = 0; i < ids.length; i++) {
      const good = goods[ids[i]];
      if (!good || typeof good !== 'object' || Array.isArray(good) || !good.name ||
          (good.order !== undefined &&
           (typeof good.order !== 'number' || !isFinite(good.order)))) {
        faults.push('market good ' + ids[i] + ' is malformed.');
      } else if (goodRoleFaulty(good)) {
        faults.push('market good ' + ids[i] + ' has an invalid role or foodShare.');
      }
    }
    function validateBonuses(typeId, field, bonuses) {
      if (bonuses === undefined) return;
      if (!bonuses || typeof bonuses !== 'object' || Array.isArray(bonuses)) {
        faults.push('market endowment ' + typeId + ' ' + field + ' must be an object.');
        return;
      }
      for (const goodId in bonuses) {
        if (!goods[goodId]) faults.push('market endowment ' + typeId + ' names unknown good ' + goodId + '.');
        const bonus = bonuses[goodId];
        if (typeof bonus !== 'number' || !isFinite(bonus) || bonus < 0 || bonus > 2) {
          faults.push('market endowment ' + typeId + ' has an invalid bonus.');
        }
      }
    }
    for (const typeId in types) {
      const type = types[typeId];
      if (!type || typeof type !== 'object' || !type.name) {
        faults.push('market endowment ' + typeId + ' is malformed.');
        continue;
      }
      validateBonuses(typeId, 'production', type.production);
      validateBonuses(typeId, 'flow', type.flow);
    }
    function validateTags(where, tags) {
      if (!Array.isArray(tags)) {
        faults.push(where + ' must be an array.');
        return;
      }
      for (let i = 0; i < tags.length; i++) {
        if (!types[tags[i]]) faults.push(where + ' names unknown endowment ' + tags[i] + '.');
      }
    }
    let duchies = endowments.duchies || {};
    if (!duchies || typeof duchies !== 'object' || Array.isArray(duchies)) {
      faults.push('market endowment duchies must be an object.');
      duchies = {};
    }
    const knownDuchies = geography && geography.duchies || DATA.duchies;
    for (const id in duchies) {
      if (!knownDuchies || !knownDuchies[id]) faults.push('market endowments name unknown duchy ' + id + '.');
      validateTags('market duchy ' + id, duchies[id]);
    }
    let counties = endowments.counties || {};
    if (!counties || typeof counties !== 'object' || Array.isArray(counties)) {
      faults.push('market endowment counties must be an object.');
      counties = {};
    }
    const provinceTable = geography && geography.provinces || DATA.provinces || [];
    const countyIds = {};
    for (let i = 0; i < provinceTable.length; i++) countyIds[provinceTable[i].id] = 1;
    for (const id in counties) {
      if (!countyIds[id]) faults.push('market endowments name unknown county ' + id + '.');
      const row = counties[id];
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        faults.push('market county ' + id + ' must be an object.');
        continue;
      }
      if (row.add !== undefined) validateTags('market county ' + id + ' add', row.add);
      if (row.suppress !== undefined) validateTags('market county ' + id + ' suppress', row.suppress);
    }
    return faults;
  };

  FB.marketEndowments = function (state, pid) {
    const pr = FB.world && FB.world.byId && FB.world.byId[pid];
    const defs = content().marketEndowments || {};
    const tags = [];
    const world = worldEndowments(state);
    const duchies = world && world.duchies;
    const duchy = pr && (duchies && (duchies[pr.duchy] || duchies['d_' + pr.duchy]) ||
      defs.duchies && defs.duchies[pr.duchy]);
    if (Array.isArray(duchy)) for (let i = 0; i < duchy.length; i++) tags.push(duchy[i]);
    const county = world && world.counties && world.counties[pid] ||
      defs.counties && defs.counties[pid];
    const suppress = county && Array.isArray(county.suppress) ? county.suppress : [];
    for (let i = tags.length - 1; i >= 0; i--) {
      if (suppress.indexOf(tags[i]) >= 0) tags.splice(i, 1);
    }
    if (county && Array.isArray(county.add)) {
      for (let i = 0; i < county.add.length; i++) if (tags.indexOf(county.add[i]) < 0) tags.push(county.add[i]);
    }
    const production = {};
    const flow = {};
    const entries = [];
    const cap = balance('marketProductionBonusCap', 0.4);
    const types = content().marketEndowmentTypes;
    for (let i = 0; i < tags.length; i++) {
      const def = types && types[tags[i]];
      if (!def) continue;
      entries.push({ id:tags[i], name:def.name, icon:def.icon, desc:def.desc });
      for (const id in (def.production || {})) {
        production[id] = Math.min(cap, (production[id] || 0) + Number(def.production[id] || 0));
      }
      for (const id in (def.flow || {})) flow[id] = (flow[id] || 0) + Number(def.flow[id] || 0);
    }
    return { tags:tags, entries:entries, production:production, flow:flow };
  };

  function initialCounty(state, pid, ids) {
    const demand = baseDemand(state, pid, ids);
    const reserve = balance('marketReserveSeasons', 2);
    const stocks = [];
    for (let i = 0; i < ids.length; i++) stocks.push(stockNumber(demand[i] * reserve));
    return [stocks, emptyVector(ids, 1), emptyVector(ids, 0)];
  }

  FB.ensureMarket = function (state) {
    if (!state || !state.player || !FB.world || !FB.world.byId) return null;
    const ids = goodIds();
    if (ensuredState === state && ensuredMarket === state.market &&
        ensuredMarket && Array.isArray(ensuredMarket.goods) &&
        ensuredMarket.goods.join('|') === ids.join('|')) return ensuredMarket;
    const old = state.market && typeof state.market === 'object' ? state.market : {};
    const oldIds = Array.isArray(old.goods) ? old.goods.slice() : ids.slice();
    const counties = {};
    const pids = provinceIds();
    const food = goodRoles().food;
    for (let p = 0; p < pids.length; p++) {
      const pid = pids[p];
      const existing = old.counties && old.counties[pid];
      const fresh = initialCounty(state, pid, ids);
      if (!Array.isArray(existing)) {
        counties[pid] = fresh;
        continue;
      }
      const stock = arrayMap(oldIds, existing[0], ids, function (i) { return fresh[0][i]; });
      const price = arrayMap(oldIds, existing[1], ids, function () { return 1; });
      const flow = arrayMap(oldIds, existing[2], ids, function () { return 0; });
      for (let i = 0; i < ids.length; i++) {
        stock[i] = food[ids[i]] !== undefined ? Math.max(0, Number(stock[i]) || 0) : stockNumber(stock[i]);
        price[i] = priceNumber(price[i]);
        flow[i] = Math.round((Number(flow[i]) || 0) * 10) / 10;
      }
      counties[pid] = [stock, price, flow];
    }
    const shocks = [];
    const source = Array.isArray(old.shocks) ? old.shocks : [];
    for (let i = 0; i < source.length; i++) {
      const shock = normalShock(source[i], i);
      if (shock) shocks.push(shock);
    }
    state.market = {
      goods:ids,
      lastTurn:old.lastTurn !== null && old.lastTurn !== undefined &&
        isFinite(Number(old.lastTurn)) ? Number(old.lastTurn) : null,
      counties:counties,
      shocks:shocks
    };
    ensuredState = state;
    ensuredMarket = state.market;
    return state.market;
  };

  /* The settled province set can change during play (wasteland conversion).
     Drop the cached id list and the ensure shortcut so the next ensureMarket
     rebuilds the county table — preserving every existing county row — and
     seeds the newly settled county. */
  FB.marketWorldDirty = function () {
    provinceWorld = null;
    stableProvinceIds = [];
    ensuredState = null;
    ensuredMarket = null;
  };

  /* A lean harvest takes hold only in a county whose weather gave it a bad
     season (FB.weatherLeanHarvest in js/weather.js), never from a roll
     alone, and the county's building famine protection softens its
     production and flow losses. Returns the shock to apply (other sources
     unchanged), or null when the county's season was not bad. Reads only;
     draws nothing. */
  FB.leanHarvestShock = function (state, shock) {
    if (!shock || typeof shock !== 'object' || shock.source !== 'lean_harvest') return shock;
    const pid = shock.provinceId || shock.pid || null;
    if (!pid || !FB.weatherLeanHarvest || FB.weatherLeanHarvest(state, pid) === null) return null;
    let protection = FB.countyBuildingFamineProtection
      ? Math.max(0, Math.min(1, Number(FB.countyBuildingFamineProtection(state, pid)) || 0)) : 0;
    // What the player did ahead of the season (js/weather.js): provisions laid
    // in, relief and prayers carry a famine modifier that softens the shock too.
    if (FB.modBonus) protection = Math.min(1, protection + Math.max(0, -(Number(FB.modBonus(state, 'famine', pid)) || 0)));
    if (!protection) return shock;
    const out = Object.assign({}, shock);
    if (Number(out.production) < 0) out.production = Number(out.production) * (1 - protection);
    if (Number(out.flow) < 0) out.flow = Number(out.flow) * (1 - protection);
    return out;
  };

  FB.addMarketShock = function (state, shock) {
    const market = FB.ensureMarket(state);
    if (!market) return false;
    shock = FB.leanHarvestShock(state, shock);
    if (!shock) return false;
    const item = normalShock(shock, market.shocks.length);
    if (!item) return false;
    for (let i = 0; i < market.shocks.length; i++) {
      if (market.shocks[i].id !== item.id) continue;
      market.shocks[i] = item;
      return item;
    }
    market.shocks.push(item);
    return item;
  };

  function householdCharacters(state) {
    if (FB.householdMembers) return FB.householdMembers(state);
    const out = [];
    if (!state.player || !state.chars) return out;
    const ids = {};
    const player = state.chars[state.player.charId];
    if (player && !player.dead) { out.push(player); ids[player.id] = 1; }
    const family = state.player.family || [];
    for (let i = 0; i < family.length; i++) {
      const c = state.chars[family[i]];
      if (c && !c.dead && !ids[c.id]) { out.push(c); ids[c.id] = 1; }
    }
    return out;
  }

  FB.marketHouseholdDemand = function (state) {
    const demand = { provisions:0, wares:0, materials:0, transport:0, luxuries:0 };
    if (FB.game && FB.game.observe) return demand;
    const home = state && state.player && state.player.provinceId;
    const people = householdCharacters(state);
    for (let i = 0; i < people.length; i++) {
      const c = people[i];
      if (FB.characterResidence && FB.characterResidence(state, c) !== home) continue;
      const age = FB.ageOf ? FB.ageOf(c, state.date.year) : 20;
      const factor = age < 6 ? 0.45 : age < 13 ? 0.7 : age < 16 ? 0.85 : age >= 60 ? 0.9 : 1;
      demand.provisions += 5.5 * factor;
      demand.wares += 0.9 * factor;
      demand.materials += 0.25 * factor;
    }
    const tier = Math.max(0, Number(state.player.tier) || 0);
    demand.provisions *= 1 + tier * 0.08;
    demand.wares *= 1 + tier * 0.14;
    demand.luxuries += people.length * tier * 0.12;
    const standards = state.player.householdStandards || {};
    for (const id in standards) {
      const level = Math.max(0, Math.floor(Number(standards[id]) || 0));
      if (!level) continue;
      if (FB.householdStandardActive && !FB.householdStandardActive(state, id)) continue;
      const rates = FBDATA.householdStandardDemand[id] || {};
      for (const good of Object.keys(rates)) demand[good] = (demand[good] || 0) + level * rates[good];
    }
    const retainers = state.player.retainers || [];
    demand.provisions += retainers.length * 4;
    demand.wares += retainers.length * 0.65;
    demand.transport += retainers.length * 0.25;
    // The household's food is the staple's, whatever a goods table calls it.
    const staple = goodRoles().staple;
    if (staple && staple !== 'provisions') {
      demand[staple] = (demand[staple] || 0) + demand.provisions;
      demand.provisions = 0;
    }
    return demand;
  };

  FB.marketEnterpriseOutput = function (state, enterprise) {
    const out = { provisions:0, wares:0, materials:0, transport:0, luxuries:0 };
    if (!enterprise || !FB.enterpriseYield) return out;
    const amount = Math.max(0, Number((FB.enterprisePhysicalYield || FB.enterpriseYield)(state, enterprise)) || 0) *
      balance('marketStockScale', 12);
    if (!amount) return out;
    const worker = enterprise.workerId && state.chars[enterprise.workerId];
    const specialization = worker && FB.careerSpecialization ? FB.careerSpecialization(state, worker) : null;
    const career = FB.careerOf && worker ? FB.careerOf(state, worker) : null;
    const specId = specialization && (specialization.id || specialization.key) ||
      career && career.specialization;
    const shares = FB.enterpriseOutputShares(enterprise.type, specId);
    for (const good of Object.keys(shares)) out[good] = amount * shares[good];
    if (FB.productionEconomy) FB.productionEconomy.subtractOutput(state,enterprise,out);
    return out;
  };

  FB.marketEnterpriseDistribution = function (state, enterprise) {
    const out = { local:0, overland:0, water:0 };
    if (!enterprise || !FB.enterpriseYield || FB.enterpriseYield(state,
        enterprise) <= 0) return out;
    const base = FB.enterpriseMechanics(enterprise.type).distribution || {};
    for (const key of Object.keys(base)) out[key] += base[key];
    const worker = enterprise.workerId && state.chars[enterprise.workerId];
    const career = worker && FB.careerOf ? FB.careerOf(state, worker) : null;
    const extra = career && FBDATA.specializationMarketEffects[career.specialization] || {};
    for (const key of Object.keys(extra)) out[key] += extra[key];
    return out;
  };

  function merchantCapacity(state, pid, water) {
    let bonus = 0;
    const list = state.player && state.player.enterprises || [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.provinceId !== pid || !FB.enterpriseYield || FB.enterpriseYield(state, e) <= 0) continue;
      const distribution = FB.marketEnterpriseDistribution(state, e);
      bonus += distribution.local;
      bonus += water ? distribution.water : distribution.overland;
    }
    return bonus;
  }

  function shocksFor(state, pid, goodId) {
    const market = state.market;
    const out = { production:0, demand:0, flow:0, severe:false, records:[] };
    for (let i = 0; i < market.shocks.length; i++) {
      const shock = market.shocks[i];
      if (shock.provinceId && shock.provinceId !== pid) continue;
      if (shock.goodId && shock.goodId !== goodId) continue;
      out.production += shock.production || 0;
      out.demand += shock.demand || 0;
      out.flow += shock.flow || 0;
      out.severe = out.severe || shock.severe;
      out.records.push(shock);
    }
    for (const shock of FB.declaredMarketShocks(state, pid)) {
      if (!shock.goodId || shock.goodId === goodId) addShock(out, shock);
    }
    return out;
  }

  function armyDemand(state, pid) {
    let men = 0;
    const armies = state.armies || [];
    for (let i = 0; i < armies.length; i++) {
      const army = armies[i];
      if ((army.provinceId || army.pid || army.at) !== pid) continue;
      men += Number(army.men || army.size || army.strength) || 0;
    }
    return men / 120;
  }

  function armyDemandIndex(state) {
    const out = Object.create(null);
    const armies = state.armies || [];
    for (let i = 0; i < armies.length; i++) {
      const army = armies[i];
      const pid = army.provinceId || army.pid || army.at;
      if (!pid) continue;
      out[pid] = (out[pid] || 0) +
        (Number(army.men || army.size || army.strength) || 0);
    }
    for (const pid in out) out[pid] /= 120;
    return out;
  }

  // Large concentrations compete for food beyond their camp. This is reserve
  // and trade pressure only: actual food withdrawals remain in logistics.
  FB.marketArmyPressure = function (state) {
    const world = FB.world, out = {}, camps = {};
    if (!world || !world.byId || !world.adj) return out;
    const minimum = Math.max(1, balance('marketArmyPressureMinMen', 2500));
    const regionalMen = Math.max(minimum, balance('marketArmyPressureRegionalMen', 10000));
    const decay = Math.max(0, Math.min(1, balance('marketArmyPressureDecay', 0.80)));
    const menPerUnit = Math.max(1, balance('armyProvisionMenPerUnit', 30));
    for (const army of state.armies || []) {
      const pid = army.at || army.provinceId || army.pid;
      const men = Number(army.men);
      if (!world.byId[pid] || world.byId[pid].wasteland || !isFinite(men) || men <= 0) continue;
      camps[pid] = (camps[pid] || 0) + men;
    }
    for (const origin of Object.keys(camps).sort()) {
      const men = camps[origin];
      if (men < minimum) continue;
      // Above regional scale, grow the affected area roughly with troop count
      // and weaken distance decay. No fixed ring ceiling truncates great hosts.
      const distanceScale = Math.max(1, Math.sqrt(men / regionalMen));
      const radius = Math.floor(men / minimum / distanceScale);
      const seen = {}, queue = [{ pid:origin, distance:0 }];
      seen[origin] = true;
      for (let at = 0; at < queue.length; at++) {
        const row = queue[at];
        out[row.pid] = (out[row.pid] || 0) + men / menPerUnit * Math.pow(decay, row.distance / distanceScale);
        if (row.distance >= radius) continue;
        for (const next of Object.keys(world.adj[row.pid] || {}).sort()) {
          if (seen[next] || !world.byId[next] || world.byId[next].wasteland) continue;
          seen[next] = true;
          queue.push({ pid:next, distance:row.distance + 1 });
        }
      }
    }
    return out;
  };

  let liveArmyPressureCache = null;
  function liveArmyPressure(state) {
    const signature = (state.armies || []).map(function (army) {
      return [army.at || army.provinceId || army.pid, army.men].join(':');
    }).join('|') + ':' + [balance('marketArmyPressureMinMen', 2500),
      balance('marketArmyPressureRegionalMen', 10000), balance('marketArmyPressureDecay', 0.8),
      balance('armyProvisionMenPerUnit', 30)].join(':');
    if (!liveArmyPressureCache || liveArmyPressureCache.state !== state ||
        liveArmyPressureCache.world !== FB.world || liveArmyPressureCache.signature !== signature ||
        liveArmyPressureCache.revision !== FB.militaryInputRevision) {
      liveArmyPressureCache = { state:state, world:FB.world, signature:signature,
        revision:FB.militaryInputRevision, pressure:FB.marketArmyPressure(state) };
    }
    return liveArmyPressureCache;
  }

  function quotedMarketPrice(state, market, pid, at) {
    const row = market.counties[pid];
    const base = row[1][at];
    if (market.goods[at] !== goodRoles().staple) return priceNumber(base);
    const pressure = liveArmyPressure(state).pressure[pid] || 0;
    if (!pressure) return priceNumber(base);
    const demand = baseDemand(state, pid, market.goods)[at];
    const available = Math.max(1, demand, row[0][at] / Math.max(0.01, balance('marketReserveSeasons', 2)));
    // A current concentration bids against civilian supplies now, not only at
    // the next seasonal accounting. Do not compound this with the saved price.
    const floor = Math.min(balance('marketPriceCrisisMax', 2.5), 1 + pressure / available);
    return priceNumber(Math.max(base, floor));
  }

  function modifierBonusIndex(state) {
    const out = Object.create(null);
    if (!FB.ensureModifiers) return out;
    const storage = FB.ensureModifiers(state);
    const county = storage && storage.county || {};
    for (const pid in county) {
      const list = county[pid], row = {
        production:0, provisions:0, flow:0
      };
      for (let i = 0; i < list.length; i++) {
        const record = list[i];
        if (record.endTurn !== undefined && state.turn >= record.endTurn) continue;
        const def = DATA.modifiers && DATA.modifiers[record.id];
        const fx = def && def.scope === 'county' && def.fx;
        if (!fx) continue;
        if (typeof fx.marketProduction === 'number') {
          row.production += fx.marketProduction;
        }
        if (typeof fx.marketProvisions === 'number') {
          row.provisions += fx.marketProvisions;
        }
        if (typeof fx.marketFlow === 'number') row.flow += fx.marketFlow;
      }
      out[pid] = row;
    }
    return out;
  }

  function merchantCapacityIndex(state) {
    const out = Object.create(null);
    const list = state.player && state.player.enterprises || [];
    for (let i = 0; i < list.length; i++) {
      const enterprise = list[i];
      if (!enterprise.provinceId || !FB.enterpriseYield ||
          FB.enterpriseYield(state, enterprise) <= 0) continue;
      const distribution = FB.marketEnterpriseDistribution(state, enterprise);
      const row = out[enterprise.provinceId] || { land:0, water:0 };
      row.land += distribution.local + distribution.overland;
      row.water += distribution.local + distribution.water;
      out[enterprise.provinceId] = row;
    }
    return out;
  }

  function enterpriseOutputIndex(state) {
    const out = Object.create(null);
    const list = state.player && state.player.enterprises || [];
    for (let i = 0; i < list.length; i++) {
      const enterprise = list[i];
      if (!enterprise.provinceId) continue;
      const goods = FB.marketEnterpriseOutput(state, enterprise);
      const row = out[enterprise.provinceId] || [];
      row.push(goods);
      out[enterprise.provinceId] = row;
    }
    return out;
  }

  function edgeKey(from, to) {
    return from < to ? from + '|' + to : to + '|' + from;
  }

  function corridorBonusIndex(state) {
    const out = Object.create(null);
    if (!FB.guildMonopolyActive) return out;
    const slots = ['incoming','outgoing'];
    for (let i = 0; i < slots.length; i++) {
      const record = FB.guildMonopolyActive(state, slots[i]);
      if (!record || record.mode !== 'corridor' || !record.goodId) continue;
      const route = routeWithOrigin(record);
      const byEdge = out[record.goodId] || Object.create(null);
      const seenEdges = Object.create(null);
      for (let r = 1; r < route.length; r++) {
        const key = edgeKey(route[r - 1], route[r]);
        if (seenEdges[key]) continue;
        seenEdges[key] = 1;
        byEdge[key] = (byEdge[key] || 0) +
          balance('marketCorridorCapacityBonus', 0.25);
      }
      out[record.goodId] = byEdge;
    }
    return out;
  }

  function seasonContext(state, ids, pids) {
    const context = {
      counties:Object.create(null),
      profiles:Object.create(null),
      roles:goodRoles(),
      demand:demandCompiler(state, ids),
      modifiers:modifierBonusIndex(state),
      merchant:merchantCapacityIndex(state),
      enterprises:enterpriseOutputIndex(state),
      armies:FB.armyMarketDemand ? FB.armyMarketDemand(state) : armyDemandIndex(state),
      corridors:corridorBonusIndex(state)
    };
    const techByRealm = Object.create(null);
    const shockIndex = Object.create(null);
    for (const pid of pids) {
      const goods = shockIndex[pid] = Object.create(null);
      for (const id of ids) goods[id] = { production:0, demand:0, flow:0, severe:false, records:[] };
    }
    // Distribute in saved order, preserving floating-point sums and report order.
    for (const shock of state.market.shocks) {
      const counties = shock.provinceId ? [shock.provinceId] : pids;
      const goods = shock.goodId ? [shock.goodId] : ids;
      for (const pid of counties) for (const id of goods) {
        const out = shockIndex[pid] && shockIndex[pid][id];
        if (!out) continue;
        out.production += shock.production || 0;
        out.demand += shock.demand || 0;
        out.flow += shock.flow || 0;
        out.severe = out.severe || shock.severe;
        out.records.push(shock);
      }
    }
    for (const entry of declaredShocks(state)) {
      const records = declaredRecords(entry);
      for (const pid of pids) {
        if (!declaredCovers(entry, pid)) continue;
        for (const shock of records) for (const id of shock.goodId ? [shock.goodId] : ids) {
          const out = shockIndex[pid][id];
          if (out) addShock(out, shock);
        }
      }
    }
    for (let p = 0; p < pids.length; p++) {
      const pid = pids[p];
      const owner = state.owner && state.owner[pid];
      const realmId = owner && FB.techRealmId
        ? FB.techRealmId(state, owner) : owner;
      const techKey = realmId || '';
      if (!Object.prototype.hasOwnProperty.call(techByRealm, techKey)) {
        techByRealm[techKey] = FB.techBonus
          ? Math.max(0, Number(FB.techBonus(state, 'trade', realmId)) || 0)
          : 0;
      }
      context.counties[pid] = {
        base:countyBase(state, pid),
        endowments:FB.marketEndowments(state, pid),
        tradeTech:techByRealm[techKey],
        resources:resourceBonus(state, pid),
        shocks:shockIndex[pid]
      };
    }
    return context;
  }

  function syncWarShocks(state) {
    const armies = state.armies || [];
    const affected = {};
    for (let i = 0; i < armies.length; i++) {
      const army = armies[i];
      const pid = army.provinceId || army.pid || army.at;
      if (!pid || !state.owner || !state.owner[pid]) continue;
      let realm = army.realm || army.realmId || army.owner;
      if (realm === 'player' && FB.playerRealmId) realm = FB.playerRealmId(state);
      const sovereign = realm && FB.topRealm ? FB.topRealm(state, realm) : realm;
      if (sovereign && FB.armiesHostile &&
          FB.armiesHostile(state, army, { realm:state.owner[pid] })) affected[pid] = 1;
    }
    for (const pid in affected) {
      const owner = state.owner[pid];
      FB.addMarketShock(state, {
        id:'war:' + pid, source:'war_disruption', provinceId:pid,
        production:FB.balanceFor(state, owner, 'marketWarShockProduction'),
        demand:FB.balanceFor(state, owner, 'marketWarShockDemand'),
        flow:FB.balanceFor(state, owner, 'marketWarShockFlow'), severe:true,
        remaining:FB.balanceFor(state, owner, 'marketWarShockSeasons')
      });
    }
  }

  /* The county's resource production bonus per good (js/county_resources.js),
     read once per county per season; weather scales it there. */
  function resourceBonus(state, pid) {
    return FB.countyResourceMarketBonus ? FB.countyResourceMarketBonus(state, pid) : {};
  }

  function countyProduction(state, pid, ids, demand, report, context) {
    const pr = FB.world.byId[pid];
    const cached = context && context.counties[pid];
    const base = cached ? cached.base : countyBase(state, pid);
    const profile = marketProfile(state, pid, context);
    const terrain = terrainOutput(profile, pr.terrain);
    const endowment = cached
      ? cached.endowments : FB.marketEndowments(state, pid);
    const owner = state.owner && state.owner[pid];
    const tech = cached ? cached.tradeTech :
      (FB.techBonus ? Math.max(0,
        Number(FB.techBonus(state, 'trade', owner)) || 0) : 0);
    const step = profile.buildingStep;
    let building = 0;
    if (FB.standingBuildingCountIn) {
      building = FB.standingBuildingCountIn(state, pid) * step;
    } else {
      const buildings = state.buildings && state.buildings[pid] || [];
      for (let i = 0; i < buildings.length; i++) {
        const entry = buildings[i];
        if (typeof entry === 'string') building += FB.isFortificationBuilding(entry) ? 0 : step;
        else if (entry && !entry.ruined && !FB.isFortificationBuilding(entry.id)) building += step;
      }
    }
    const out = [];
    const roles = context ? context.roles : goodRoles();
    const resources = cached ? cached.resources : resourceBonus(state, pid);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const food = roles.food[id] !== undefined;
      const resource = resources[id] || 0;
      if (report.resources) report.resources[i] = resource;
      let modifier = 1 + (endowment.production[id] || 0) + tech * profile.techWeight + building + resource;
      if (context) {
        modifier += context.modifiers[pid]
          ? context.modifiers[pid].production : 0;
        if (food && context.modifiers[pid]) {
          modifier += context.modifiers[pid].provisions;
        }
      } else if (FB.modBonus) {
        modifier += FB.modBonus(state, 'marketProduction', pid);
        if (food) {
          modifier += FB.modBonus(state, 'marketProvisions', pid);
        }
      }
      if (pr.coastal && food) modifier += profile.coastalProvisions;
      if (pr.coastal && roles.carriage[id]) modifier += profile.coastalTransport;
      const shock = cached ? cached.shocks[id] : shocksFor(state, pid, id);
      modifier *= Math.max(0, 1 + shock.production);
      const terrainAmount = terrain[id] === undefined ? profile.terrainGoodFallback : terrain[id];
      const outputBase = food && FB.countyPopulationBaseline
        ? FB.countyPopulationBaseline(state, pid) / Math.max(1, balance('marketFoodPeoplePerUnit', 40)) *
          roles.food[id]
        : base.amount;
      out.push(Math.max(0, outputBase * terrainAmount *
        (profile.devBase + base.dev * profile.devStep) * modifier));
      report.severe[i] = shock.severe;
    }
    let playerOutput = 0;
    if (context) {
      const enterprises = context.enterprises[pid] || [];
      for (let i = 0; i < enterprises.length; i++) {
        const goods = enterprises[i];
        for (let g = 0; g < ids.length; g++) {
          const amount = Number(goods[ids[g]]) || 0;
          out[g] += amount;
          playerOutput += amount;
          report.enterprise[g] += amount;
        }
      }
    } else {
      const enterprises = state.player && state.player.enterprises || [];
      for (let i = 0; i < enterprises.length; i++) {
        if (enterprises[i].provinceId !== pid) continue;
        const goods = FB.marketEnterpriseOutput(state, enterprises[i]);
        for (let g = 0; g < ids.length; g++) {
          const amount = Number(goods[ids[g]]) || 0;
          out[g] += amount;
          playerOutput += amount;
          report.enterprise[g] += amount;
        }
      }
    }
    report.playerEnterprise = playerOutput;
    return out;
  }

  function stableEdgeList() {
    if (edgeWorld === FB.world) return stableEdges;
    edgeWorld = FB.world;
    stableEdges = [];
    const adj = FB.world && FB.world.adj || {};
    const ids = Object.keys(adj).sort();
    for (let i = 0; i < ids.length; i++) {
      const from = ids[i];
      const neighbors = Object.keys(adj[from] || {}).sort();
      for (let j = 0; j < neighbors.length; j++) {
        const to = neighbors[j];
        if (from < to && FB.world.byId[from] && FB.world.byId[to] &&
            !FB.world.byId[from].wasteland && !FB.world.byId[to].wasteland) {
          const crossing = FB.world.waterAdj && FB.world.waterAdj[from] &&
            FB.world.waterAdj[from][to];
          stableEdges.push({ from:from, to:to, kind:crossing || 'land' });
        }
      }
    }
    return stableEdges;
  }

  function edgeCapacity(state, edge, goodId, context) {
    const development = state.dev || {};
    const a = development[edge.from] || 1;
    const b = development[edge.to] || 1;
    let cap = balance('marketEdgeCapacity', 12) * (0.75 + Math.sqrt((a + b) / 2) * 0.2);
    const from = context && context.counties[edge.from];
    const to = context && context.counties[edge.to];
    const ea = from ? from.endowments : FB.marketEndowments(state, edge.from);
    const eb = to ? to.endowments : FB.marketEndowments(state, edge.to);
    cap *= 1 + ((ea.flow[goodId] || 0) + (eb.flow[goodId] || 0)) / 2;
    const water = edge.kind !== true && edge.kind !== 'land' && edge.kind !== 'border';
    if (context) {
      const ma = context.merchant[edge.from];
      const mb = context.merchant[edge.to];
      cap *= 1 + (ma ? ma[water ? 'water' : 'land'] : 0) +
        (mb ? mb[water ? 'water' : 'land'] : 0);
    } else {
      cap *= 1 + merchantCapacity(state, edge.from, water) +
        merchantCapacity(state, edge.to, water);
    }
    if (context) {
      cap *= 1 + (from.tradeTech + to.tradeTech) / 2;
    } else if (FB.techBonus) {
      cap *= 1 + (Math.max(0, FB.techBonus(state, 'trade',
        state.owner[edge.from])) + Math.max(0, FB.techBonus(state, 'trade',
        state.owner[edge.to]))) / 2;
    }
    if (context) {
      const am = context.modifiers[edge.from];
      const bm = context.modifiers[edge.to];
      cap *= Math.max(0.05, 1 + ((am ? am.flow : 0) +
        (bm ? bm.flow : 0)) / 2);
    } else if (FB.modBonus) {
      cap *= Math.max(0.05, 1 + (FB.modBonus(state, 'marketFlow', edge.from) +
        FB.modBonus(state, 'marketFlow', edge.to)) / 2);
    }
    const sa = from ? from.shocks[goodId] : shocksFor(state, edge.from, goodId);
    const sb = to ? to.shocks[goodId] : shocksFor(state, edge.to, goodId);
    const disruption = Math.min(0, sa.flow, sb.flow);
    const recovery = (Math.max(0, sa.flow) + Math.max(0, sb.flow)) / 2;
    cap *= Math.max(0.05, 1 + disruption + recovery);
    if (context) {
      const corridors = context.corridors[goodId];
      cap *= 1 + (corridors && corridors[edgeKey(edge.from, edge.to)] || 0);
    } else if (FB.marketCorridorCapacityBonus) {
      cap *= 1 + FB.marketCorridorCapacityBonus(state, edge, goodId);
    }
    return Math.max(0, cap);
  }

  FB.productionMarketLink = function(state,from,to,goodId) {
    const edge=stableEdgeList().find(function(e){return e.from===from && e.to===to || e.from===to && e.to===from;});
    if (!edge || FB.isRealmAtWar(state,state.owner[from]) || FB.isRealmAtWar(state,state.owner[to])) return false;
    return edgeCapacity(state,edge,goodId,null)>0;
  };
  function capacityMatrix(state, ids, edges, context) {
    const capacities = [];
    for (let g = 0; g < ids.length; g++) {
      const row = [];
      for (let e = 0; e < edges.length; e++) {
        row.push(edgeCapacity(state, edges[e], ids[g], context));
      }
      capacities.push(row);
    }
    return capacities;
  }

  function flowPass(state, ids, demands, reportByPid, edges, capacities) {
    const market = state.market;
    for (let g = 0; g < ids.length; g++) {
      const proposals = [];
      const outgoing = {};
      for (let e = 0; e < edges.length; e++) {
        const edge = edges[e];
        const ai = market.counties[edge.from][0][g];
        const bi = market.counties[edge.to][0][g];
        const ar = Math.max(0.01, demands[edge.from][g] * balance('marketReserveSeasons', 2));
        const br = Math.max(0.01, demands[edge.to][g] * balance('marketReserveSeasons', 2));
        const aq = ai / ar;
        const bq = bi / br;
        if (Math.abs(aq - bq) < 0.02) continue;
        const from = aq > bq ? edge.from : edge.to;
        const to = aq > bq ? edge.to : edge.from;
        const stock = market.counties[from][0][g];
        const reserve = Math.max(0.01, demands[from][g] * balance('marketReserveSeasons', 2));
        const target = Math.max(0.01, demands[to][g] * balance('marketReserveSeasons', 2));
        const shortage = Math.max(0, target - market.counties[to][0][g]);
        const surplus = Math.max(0, stock - reserve);
        const amount = Math.min(surplus, shortage, capacities[g][e]);
        if (amount <= 0) continue;
        proposals.push({ from:from, to:to, amount:amount });
        outgoing[from] = (outgoing[from] || 0) + amount;
      }
      const scale = {};
      for (const pid in outgoing) {
        const reserve = Math.max(0.01, demands[pid][g] * balance('marketReserveSeasons', 2));
        const surplus = Math.max(0, market.counties[pid][0][g] - reserve);
        scale[pid] = outgoing[pid] > surplus && outgoing[pid] ? surplus / outgoing[pid] : 1;
      }
      const delta = {};
      for (let i = 0; i < proposals.length; i++) {
        const p = proposals[i];
        const amount = p.amount * scale[p.from];
        delta[p.from] = (delta[p.from] || 0) - amount;
        delta[p.to] = (delta[p.to] || 0) + amount;
        reportByPid[p.from].exports[g] += amount;
        reportByPid[p.to].imports[g] += amount;
      }
      for (const pid in delta) market.counties[pid][0][g] += delta[pid];
    }
  }

  FB.marketSeason = function (state) {
    const market = FB.ensureMarket(state);
    if (!market || market.lastTurn === state.turn) return false;
    if (FB.productionEconomy) FB.productionEconomy.harvest(state);
    // Requisition records actual daily damage; paid foreign visitors cause
    // scarcity without an additional blanket war-disruption penalty.
    if (!FB.provisionArmy) syncWarShocks(state);
    const ids = market.goods;
    const pids = provinceIds();
    const context = seasonContext(state, ids, pids);
    const edges = stableEdgeList();
    const capacities = capacityMatrix(state, ids, edges, context);
    const demands = {};
    const production = {};
    const reportByPid = {};
    const armyPressure = FB.marketArmyPressure(state);
    const household = FB.marketHouseholdDemand(state);
    const home = state.player.provinceId;
    const food = context.roles.food;
    const staple = context.roles.staple;
    for (let p = 0; p < pids.length; p++) {
      const pid = pids[p];
      const demand = baseDemand(state, pid, ids, context);
      const civilian = demand.slice();
      const report = {
        production:emptyVector(ids, 0), demand:emptyVector(ids, 0),
        imports:emptyVector(ids, 0), exports:emptyVector(ids, 0),
        enterprise:emptyVector(ids, 0), household:emptyVector(ids, 0),
        spoilage:emptyVector(ids, 0), resources:emptyVector(ids, 0),
        severe:emptyVector(ids, 0), priorPrice:market.counties[pid][1].slice(),
        playerEnterprise:0
      };
      for (let g = 0; g < ids.length; g++) {
        const shock = context.counties[pid].shocks[ids[g]];
        demand[g] *= Math.max(0.05, 1 + shock.demand);
        if (pid === home) {
          const exact = Number(household[ids[g]]) || 0;
          demand[g] += exact;
          report.household[g] = exact;
        }
      }
      demands[pid] = demand;
      production[pid] = countyProduction(state, pid, ids, demand, report, context);
      report.production = production[pid].slice();
      report.demand = demand.slice();
      reportByPid[pid] = report;
      for (let g = 0; g < ids.length; g++) {
        if (food[ids[g]] !== undefined) {
          const stock = market.counties[pid][0][g];
          const normalReserve = civilian[g] * balance('marketReserveSeasons', 2);
          report.spoilage[g] = Math.min(stock, stock * Math.min(1, Math.max(0, balance('marketFoodSpoilage', 0.05))) +
            Math.max(0, stock - normalReserve) * Math.min(1, Math.max(0, balance('marketFoodExcessSpoilage', 0.20))));
          market.counties[pid][0][g] -= report.spoilage[g];
        }
        market.counties[pid][0][g] = Math.max(0,
          market.counties[pid][0][g] + production[pid][g] - demand[g]);
        // Actual withdrawals and anticipated regional competition share one
        // reserve-pressure floor; neither subtracts physical food a second time.
        if (ids[g] === staple) {
          demand[g] += Math.max(context.armies[pid] || 0, armyPressure[pid] || 0);
          report.demand[g] = demand[g];
          report.military = context.armies[pid] || 0;
          report.armyPressure = armyPressure[pid] || 0;
        }
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      flowPass(state, ids, demands, reportByPid, edges, capacities);
    }
    for (let p = 0; p < pids.length; p++) {
      const pid = pids[p];
      const record = market.counties[pid];
      const profile = marketProfile(state, pid, context);
      for (let g = 0; g < ids.length; g++) {
        const stock = Math.max(0, record[0][g]);
        const reserve = Math.max(0.01, demands[pid][g] * balance('marketReserveSeasons', 2));
        const ratio = stock / reserve;
        const crisis = ratio < profile.crisisRatio || reportByPid[pid].severe[g];
        const low = crisis ? balance('marketPriceCrisisMin', 0.5) : balance('marketPriceNormalMin', 0.75);
        const high = crisis ? balance('marketPriceCrisisMax', 2.5) : balance('marketPriceNormalMax', 1.5);
        const desired = Math.max(low, Math.min(high, 1 / Math.sqrt(Math.max(0.01, ratio))));
        const prior = Math.max(0.01, record[1][g] || 1);
        const smoothed = prior + (desired - prior) * profile.smoothing;
        const move = balance('marketPriceSeasonMove', 0.2);
        record[0][g] = stockNumber(stock);
        record[1][g] = priceNumber(Math.max(prior * (1 - move), Math.min(prior * (1 + move), smoothed)));
        record[2][g] = Math.round((reportByPid[pid].imports[g] - reportByPid[pid].exports[g]) * 10) / 10;
      }
    }
    const remaining = [];
    for (let i = 0; i < market.shocks.length; i++) {
      market.shocks[i].remaining--;
      if (market.shocks[i].remaining > 0) remaining.push(market.shocks[i]);
    }
    market.shocks = remaining;
    market.lastTurn = state.turn;
    if (FB.industryLaws) FB.industryLaws.recordSeason(state);
    reportState = state;
    reports = reportByPid;
    if (FB.armyProvisionSeason) FB.armyProvisionSeason(state);
    if (FB.armyProducerSnapshot) FB.armyProducerSnapshot(state, reportByPid);
    return true;
  };

  let provisionState = null, provisionMarket = null, provisionWorld = null;
  let provisionTurn = null, provisionDemand = {};
  FB.marketProvisionSource = function (state, pid) {
    const market = FB.ensureMarket(state);
    const at = market && market.goods.indexOf(goodRoles().staple);
    const row = market && market.counties[pid];
    if (!row || at < 0) return null;
    if (provisionState !== state || provisionMarket !== market ||
        provisionWorld !== FB.world || provisionTurn !== market.lastTurn) {
      provisionState = state; provisionMarket = market; provisionWorld = FB.world;
      provisionTurn = market.lastTurn; provisionDemand = {};
    }
    if (provisionDemand[pid] === undefined) {
      provisionDemand[pid] = baseDemand(state, pid, market.goods)[at];
    }
    const demand = provisionDemand[pid];
    return { stock:row[0][at], price:quotedMarketPrice(state, market, pid, at), demand:demand,
      reserve:demand * balance('marketReserveSeasons', 2) };
  };
  /* Political review must not initialize or repair the market. */
  FB.marketProvisionSnapshot = function (state, pid) {
    const market = state && state.market, at = market && market.goods.indexOf(goodRoles().staple);
    const row = market && market.counties[pid];
    return row && at >= 0 ? {stock:row[0][at],price:quotedMarketPrice(state,market,pid,at)} : null;
  };
  FB.marketWithdrawProvisions = function (state, pid, amount) {
    const market = FB.ensureMarket(state), at = market.goods.indexOf(goodRoles().staple);
    const row = market.counties[pid];
    if (!row || at < 0 || amount < 0 || row[0][at] < amount) return false;
    row[0][at] = Math.max(0, row[0][at] - amount);
    return true;
  };

  FB.marketPrice = function (state, pid, goodId) {
    const market = FB.ensureMarket(state);
    if (!market || !market.counties[pid]) return 1;
    const at = market.goods.indexOf(goodId);
    return at < 0 ? 1 : quotedMarketPrice(state, market, pid, at);
  };

  FB.marketCostQuote = function (state, base, basket, pid, rounding) {
    const value = Math.max(0, Number(base) || 0);
    if (!basket || typeof basket !== 'object') return value;
    let total = 0;
    let weight = 0;
    const table = content().marketGoods;
    for (const id in basket) {
      if (!table || !table[id]) continue;
      const part = Math.max(0, Number(basket[id]) || 0);
      if (!part) continue;
      total += part * FB.marketPrice(state, pid || state.player.provinceId, id);
      weight += part;
    }
    if (!weight) return value;
    const quote = value * total / weight;
    return rounding === 'up' || rounding === true ? Math.ceil(quote) : quote;
  };

  FB.marketCounty = function (state, pid) {
    const market = FB.ensureMarket(state);
    const record = market && market.counties[pid];
    if (!record) return null;
    const ids = market.goods;
    const report = reportState === state && reports[pid] ? reports[pid] : null;
    const goods = {};
    const food = goodRoles().food;
    for (let i = 0; i < ids.length; i++) {
      goods[ids[i]] = {
        stock:record[0][i], price:quotedMarketPrice(state, market, pid, i),
        civilianFood:food[ids[i]] !== undefined ? baseDemand(state, pid, ids)[i] : null,
        spoilage:food[ids[i]] !== undefined && report ? report.spoilage[i] : null,
        trend:report ? record[1][i] - report.priorPrice[i] : 0,
        netFlow:record[2][i],
        production:report ? report.production[i] : null,
        demand:report ? report.demand[i] : null,
        imports:report ? report.imports[i] : null,
        exports:report ? report.exports[i] : null,
        household:report ? report.household[i] : null,
        enterprise:report ? report.enterprise[i] : null,
        resources:report && report.resources ? report.resources[i] : null
      };
    }
    const shocks = [];
    for (let i = 0; i < market.shocks.length; i++) {
      if (!market.shocks[i].provinceId || market.shocks[i].provinceId === pid) shocks.push(market.shocks[i]);
    }
    // Declared shocks join the view under their authored name.
    for (const shock of FB.declaredMarketShocks(state, pid)) {
      shock.source = FB.dataText(state, null, 'marketShock', shock.declared,
        content().marketShocks[shock.declared], 'name', {});
      shocks.push(shock);
    }
    return { pid:pid, goods:goods, endowments:FB.marketEndowments(state, pid), shocks:shocks };
  };

  FB.marketTakeStock = function (state, pid, goodId, quantity) {
    const market = FB.ensureMarket(state);
    const at = market && market.goods.indexOf(goodId);
    const record = market && market.counties[pid];
    const amount = Math.max(0, Number(quantity) || 0);
    if (at < 0 || !record || record[0][at] + 0.0001 < amount) return false;
    record[0][at] = stockNumber(record[0][at] - amount);
    return true;
  };

  FB.marketDeliverStock = function (state, pid, goodId, quantity) {
    const market = FB.ensureMarket(state);
    const at = market && market.goods.indexOf(goodId);
    const record = market && market.counties[pid];
    if (at < 0 || !record) return false;
    record[0][at] = stockNumber(record[0][at] + Math.max(0, Number(quantity) || 0));
    return true;
  };

  function routeWithOrigin(record) {
    const route = Array.isArray(record.route) ? record.route.slice() : [];
    if (record.originId && route[0] !== record.originId) route.unshift(record.originId);
    if (record.destinationId && route[route.length - 1] !== record.destinationId) route.push(record.destinationId);
    return route;
  }

  function sameRoute(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  FB.marketCorridorCapacityBonus = function (state, edge, goodId) {
    let bonus = 0;
    if (!FB.guildMonopolyActive) return bonus;
    const slots = ['incoming','outgoing'];
    for (let i = 0; i < slots.length; i++) {
      const record = FB.guildMonopolyActive(state, slots[i]);
      if (!record || record.mode !== 'corridor' || record.goodId !== goodId) continue;
      const route = routeWithOrigin(record);
      for (let r = 1; r < route.length; r++) {
        if ((route[r - 1] === edge.from && route[r] === edge.to) ||
            (route[r - 1] === edge.to && route[r] === edge.from)) {
          bonus += balance('marketCorridorCapacityBonus', 0.25);
          break;
        }
      }
    }
    return bonus;
  };

  FB.marketCharterReturnBonus = function (state, goodId, originId, destinationId, route) {
    if (!FB.guildMonopolyActive) return 0;
    const full = routeWithOrigin({ originId:originId, destinationId:destinationId, route:route });
    let bonus = 0;
    const slots = ['incoming','outgoing'];
    for (let i = 0; i < slots.length; i++) {
      const record = FB.guildMonopolyActive(state, slots[i]);
      if (!record || record.mode !== 'corridor' || record.goodId !== goodId) continue;
      if (record.originId === originId && record.destinationId === destinationId &&
          sameRoute(routeWithOrigin(record), full)) bonus += balance('marketCorridorReturnBonus', 0.1);
    }
    return bonus;
  };

  FB.marketRouteLines = function (state) {
    const lines = [];
    const ventures = FB.activeTradeVentures ? FB.activeTradeVentures(state) : [];
    for (let i = 0; i < ventures.length; i++) {
      const venture = ventures[i];
      if (venture && venture.goodId && Array.isArray(venture.route)) {
        lines.push({
          kind:'venture', goodId:venture.goodId, route:routeWithOrigin(venture)
        });
      }
    }
    if (FB.guildMonopolyActive) {
      const slots = ['incoming','outgoing'];
      for (let i = 0; i < slots.length; i++) {
        const record = FB.guildMonopolyActive(state, slots[i]);
        if (record && record.mode === 'corridor' && Array.isArray(record.route)) {
          lines.push({ kind:'charter', goodId:record.goodId, route:routeWithOrigin(record) });
        }
      }
    }
    return lines.slice(0, 4);
  };

  function marketPriceBand(price) {
    return price >= 1.08 ? 'dear' : price <= 0.95 ? 'cheap' : 'steady';
  }

  function marketPriceSymbol(price) {
    const band = marketPriceBand(price);
    return band === 'dear' ? '▲' : band === 'cheap' ? '▼' : '●';
  }

  function marketPriceColor(price) {
    const band = marketPriceBand(price);
    return band === 'dear' ? '#ff9676' :
      band === 'cheap' ? '#6ee5d3' : '#f0d170';
  }

  function marketOverlayColor(price) {
    if (price >= 1.25) return [179,49,56,194];
    if (price >= 1.08) return [205,92,60,178];
    if (price <= 0.82) return [32,105,159,194];
    if (price <= 0.95) return [37,139,143,178];
    return [171,139,54,158];
  }

  function marketOverlayKey(state, market, goodId) {
    return String(market.lastTurn) + ':' + goodId + ':' +
      FB.world.W + 'x' + FB.world.H + ':' + state.turn + ':' +
      (goodId === goodRoles().staple ? liveArmyPressure(state).signature + ':' +
        FB.militaryInputRevision + ':' +
        Object.keys(market.counties).map(function (pid) { return market.counties[pid][0][market.goods.indexOf(goodId)]; }).join(',') : '');
  }
  /* The overlay color of every county (by province index), [r, g, b, a]. */
  function marketCountyColors(state, market, goodId) {
    const at = market.goods.indexOf(goodId);
    const countyColors = [];
    for (let i = 0; i < FB.world.provs.length; i++) {
      const pr = FB.world.provs[i];
      if (pr.wasteland || !market.counties[pr.id]) {
        countyColors.push([0,0,0,0]);
        continue;
      }
      const price = quotedMarketPrice(state, market, pr.id, at);
      countyColors.push(marketOverlayColor(price));
    }
    return countyColors;
  }
  /* The same colors as CSS colors, null where a county has none, for a map
     that fills each county along its drawn edges (js/mapview.js with map
     tiles on). Kept while the overlay's inputs stay the same. */
  let overlayColorCache = { key:null, world:null, state:null, colors:null };
  FB.marketOverlayColors = function (goodId) {
    const state = FB.state;
    const market = state && FB.ensureMarket(state);
    if (!market || market.goods.indexOf(goodId) < 0) return null;
    const key = marketOverlayKey(state, market, goodId);
    const cached = overlayColorCache;
    if (cached.world === FB.world && cached.state === state && cached.key === key) return cached.colors;
    const colors = marketCountyColors(state, market, goodId).map(function (c) {
      return c[3] ? 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (c[3] / 255) + ')' : null;
    });
    overlayColorCache = { key:key, world:FB.world, state:state, colors:colors };
    return colors;
  };

  function marketOverlay(goodId) {
    const state = FB.state;
    const market = state && FB.ensureMarket(state);
    if (!market || market.goods.indexOf(goodId) < 0) return null;
    const key = marketOverlayKey(state, market, goodId);
    if (overlayWorld === FB.world && overlayState === state &&
        overlayCache.key === key &&
        overlayCache.canvas) return overlayCache.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = FB.world.W;
    canvas.height = FB.world.H;
    const context = canvas.getContext('2d');
    const image = context.createImageData(canvas.width, canvas.height);
    const data = image.data;
    const countyColors = marketCountyColors(state, market, goodId);
    for (let i = 0; i < FB.world.grid.length; i++) {
      const provinceIndex = FB.world.grid[i];
      if (!provinceIndex) continue;
      const color = countyColors[provinceIndex - 1];
      const offset = i * 4;
      data[offset] = color[0];
      data[offset + 1] = color[1];
      data[offset + 2] = color[2];
      data[offset + 3] = color[3];
    }
    context.putImageData(image, 0, 0);
    overlayWorld = FB.world;
    overlayState = state;
    overlayCache = { key:key, canvas:canvas };
    return canvas;
  }

  FB.renderMarketOverlay = function (ctx, goodId, sx, sy, zoom) {
    const overlay = marketOverlay(goodId);
    if (!overlay) return;
    ctx.save();
    ctx.imageSmoothingEnabled = zoom < 2;
    ctx.scale(zoom, zoom);
    ctx.translate(-sx, -sy);
    ctx.drawImage(overlay, 0, 0);
    ctx.restore();
  };

  FB.renderMarketRoutes = function (ctx, goodId, toScreen, zoom, dpr) {
    const state = FB.state;
    if (!state) return;
    const lines = FB.marketRouteLines(state);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.goodId !== goodId || line.route.length < 2) continue;
      ctx.beginPath();
      for (let r = 0; r < line.route.length; r++) {
        const pr = FB.world.byId[line.route[r]];
        if (!pr) continue;
        const point = toScreen(pr.cx, pr.cy);
        if (r === 0) ctx.moveTo(point[0], point[1]);
        else ctx.lineTo(point[0], point[1]);
      }
      ctx.setLineDash(line.kind === 'charter'
        ? [8 * dpr, 4 * dpr, 2 * dpr, 4 * dpr]
        : [5 * dpr, 5 * dpr]);
      ctx.strokeStyle = line.kind === 'charter' ? '#ffe28a' : '#f5f0e4';
      ctx.lineWidth = (line.kind === 'charter' ? 3 : 2) * dpr;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    if (zoom >= 1.1) {
      const market = FB.ensureMarket(state);
      const at = market.goods.indexOf(goodId);
      if (at < 0) { ctx.restore(); return; }
      ctx.textAlign = 'center';
      ctx.font = 'bold ' + Math.round(14 * dpr * FB.map.labelScale()) + 'px Georgia';
      for (let i = 0; i < FB.world.provs.length; i++) {
        const pr = FB.world.provs[i];
        if (pr.wasteland || !market.counties[pr.id]) continue;
        const point = toScreen(pr.cx, pr.cy);
        const price = quotedMarketPrice(state, market, pr.id, at);
        const symbol = marketPriceSymbol(price);
        ctx.lineWidth = 4 * dpr;
        ctx.strokeStyle = 'rgba(8,9,10,.92)';
        ctx.fillStyle = marketPriceColor(price);
        ctx.strokeText(symbol, point[0], point[1] + 15 * dpr);
        ctx.fillText(symbol, point[0], point[1] + 15 * dpr);
      }
    }
    ctx.restore();
  };

  FB.marketMortalityPressure = function (state) {
    const hardship = state && state.player && state.player.marketHardship;
    const seasons = Math.max(0, Math.floor(Number(hardship && hardship.provisionSeasons) || 0));
    return Math.min(balance('marketHardshipMortalityCap', 0.02),
      seasons * balance('marketHardshipMortalityStep', 0.005));
  };

  FB.marketSettleHouseholdNecessities = function (state) {
    if (!state || !state.player || !FB.householdUpkeepParts) return 0;
    const p = state.player;
    const parts = FB.householdUpkeepParts(state);
    const due = Math.max(0, Number(parts.total) || 0);
    const paid = Math.min(Math.max(0, Number(p.gold) || 0), due);
    p.gold -= paid;
    const funded = due <= 0 || paid + 0.0001 >= due;
    const provisionsDue = Math.max(0, Number(parts.provisionsDue) || 0);
    const provisionsFunded = provisionsDue <= 0 ||
      paid + 0.0001 >= provisionsDue;
    const prior = p.marketHardship && typeof p.marketHardship === 'object' ?
      p.marketHardship : { provisionSeasons:0, unpaidShare:0, active:false };
    if (funded) {
      if (prior.active) {
        FB.news(state, FB.msg('news.market.hardship_recovered',
          '🍞 The household table is fully supplied again; the season of want has ended.', {}));
      }
      p.marketHardship = {
        provisionSeasons:0, unpaidShare:0, active:false, lastTurn:state.turn
      };
      return paid;
    }
    const seasons = provisionsFunded ? 0 :
      Math.max(0, Math.floor(Number(prior.provisionSeasons) || 0)) + 1;
    const share = due ? Math.max(0, Math.min(1, 1 - paid / due)) : 0;
    p.marketHardship = {
      provisionSeasons:seasons, unpaidShare:share,
      active:true, lastTurn:state.turn
    };
    if (!prior.active) {
      FB.news(state, FB.msg('news.market.hardship_started',
        '🥣 The household cannot fully fund its necessities; rationing and makeshift economies begin.', {}));
      if (FB.ui && FB.ui.maybeTip) {
        FB.ui.maybeTip('hardship',
          '💡 Coin runs short. A steadier livelihood (Deeds tab) or a loan from the Coin & credit ledger can bridge a lean season.',
          '#sidetabs .tab[data-tab="actions"]');
      }
    } else if (!provisionsFunded && (seasons === 2 || seasons === 4)) {
      FB.news(state, FB.msg('news.market.hardship_escalated',
        '⚠ Household scarcity deepens after {seasons} short seasons; resident health is now at greater risk.', {
          seasons:seasons
        }));
    }
    return paid;
  };
})();
