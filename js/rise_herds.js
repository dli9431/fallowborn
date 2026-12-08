/* Fallowborn: family herds.
   A rise path (js/rise_paths.js) may let its households keep herds in place of
   land plots. Animals are family property: they need no settlement, move with
   the household and pass to every heir. FBDATA.herdKinds and
   FBDATA.herdPerils (data/economy.js) hold the numbers. Prices and income
   follow the market of the home county, and the county's local season decides
   which bad seasons can come.

   Saved only while the family has animals:
   player.riseHerds { stock:{ kindId:number }, young:{ kindId:fraction } }
   young  the part of the next birth already earned */
window.FB = window.FB || {};

(function () {
  'use strict';
  var H = FB.riseHerds = {};
  var MOST = 1000, LORD = 3;
  var CAUSES = ['cold', 'dry'];
  /* The bundled animal names. They are listed here so the translation
     extractor reads them; a kind's name is shown with FB.L. */
  H.bundledNames = ['Sheep and goats', 'Cattle', 'Horses', 'Camels'];

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function kinds() { return FBDATA.herdKinds || {}; }
  function kindOf(id) { return own(kinds(), id) ? kinds()[id] : null; }
  function head(state) { return state.chars[state.player.charId]; }

  H.name = function (id) {
    var def = kindOf(id);
    return def ? FB.L(def.name) : id;
  };

  /* ---------- what the family keeps ---------- */

  /* The herd terms of this person's path, or null. A bound household cannot
     buy or breed. */
  H.terms = function (state, person) {
    if (!state || !state.player || !state.chars || FB.station.isSerf(state.player, state)) return null;
    var id = FB.risePaths.idFor(state, person || head(state));
    return id && FBDATA.risePaths[id].herds || null;
  };
  function saved(state) {
    var record = state && state.player && state.player.riseHerds;
    return plain(record) && plain(record.stock) ? record : null;
  }
  H.count = function (state, id) {
    var record = saved(state), number = record && own(record.stock, id) && kindOf(id) ? record.stock[id] : 0;
    return Number.isInteger(number) && number > 0 ? number : 0;
  };
  /* The animals now owned, in the order of the catalogue. */
  H.stock = function (state) {
    if (!saved(state)) return [];
    return Object.keys(kinds()).filter(function (id) { return H.count(state, id) > 0; }).map(function (id) {
      return { id:id, def:kinds()[id], count:H.count(state, id) };
    });
  };
  H.total = function (state) {
    return H.stock(state).reduce(function (sum, row) { return sum + row.count; }, 0);
  };
  H.tally = function (state) {
    var out = { total:0, kinds:{} };
    H.stock(state).forEach(function (row) { out.kinds[row.id] = row.count; out.total += row.count; });
    return out;
  };

  function set(state, id, number) {
    var p = state.player, record = saved(state);
    if (!record) record = p.riseHerds = { stock:{}, young:{} };
    if (number > 0) record.stock[id] = number;
    else {
      delete record.stock[id];
      if (record.young) delete record.young[id];
    }
    if (!Object.keys(record.stock).length) delete p.riseHerds;
  }
  /* Give the family animals. Used by purchase and by anything that grants. */
  H.add = function (state, id, number) {
    if (kindOf(id) && number > 0) set(state, id, Math.min(MOST, H.count(state, id) + Math.floor(number)));
  };

  /* Whether the path puts herds in place of land plots. Plots already owned
     stay, and plots stay on sale while the next rank is won by a manor. */
  H.replacesPlots = function (state) {
    var terms = H.terms(state);
    return !!terms && !terms.landPlots && !FB.station.above(state.player, LORD, state) &&
      !FB.risePaths.nextNeedsPlots(state);
  };

  /* ---------- prices and income ---------- */

  function quote(state, value, def, rounding) {
    return FB.marketCostQuote(state, value, def.marketBasket, state.player.provinceId, rounding);
  }
  H.cost = function (state, id, number) { return quote(state, kindOf(id).price * number, kindOf(id), 'up'); };
  H.value = function (state, id, number) {
    return Math.floor(quote(state, kindOf(id).price * number * (Number(FBDATA.balance.herdSaleShare) || 0), kindOf(id)));
  };
  H.incomeOf = function (state, id, number) { return quote(state, kindOf(id).yield * number, kindOf(id)); };
  /* One season of milk, wool, hides and young stock sent to market. */
  H.income = function (state) {
    return H.stock(state).reduce(function (sum, row) { return sum + H.incomeOf(state, row.id, row.count); }, 0);
  };

  /* ---------- trade ---------- */

  function tradeReason(state) {
    if (state.player.travel) return FB.T('Return home before you trade animals.');
    if (FB.ageOf(head(state), state.date.year) < 16) return FB.T('The head of the household must be an adult to trade.');
    return '';
  }
  H.buyStatus = function (state, id, number) {
    var terms = H.terms(state), def = kindOf(id), out = { ok:false, reason:'', cost:def ? H.cost(state, id, number) : 0 };
    out.reason = !def || !terms || terms.kinds.indexOf(id) < 0
      ? FB.T('Your household does not keep these animals.')
      : tradeReason(state) ||
        (H.total(state) + number > terms.cap ? FB.T('Your household can keep {cap} animals.', { cap:terms.cap }) : '') ||
        (state.player.gold < out.cost ? FB.T('You cannot pay for these animals.') : '');
    out.ok = !out.reason;
    return out;
  };
  H.sellStatus = function (state, id, number) {
    var def = kindOf(id), out = { ok:false, reason:'', value:def ? H.value(state, id, number) : 0 };
    out.reason = !def || H.count(state, id) < number ? FB.T('You do not have that many.') : tradeReason(state);
    out.ok = !out.reason;
    return out;
  };
  H.buy = function (state, id, number) {
    var status = H.buyStatus(state, id, number);
    if (!status.ok) return false;
    state.player.gold -= status.cost;
    H.add(state, id, number);
    FB.news(state, FB.msg('news.herds.bought', '🐑 Animals bought for the family herds: {count}, for {money:cost}.',
      { count:number, cost:status.cost }));
    return true;
  };
  H.sell = function (state, id, number) {
    var status = H.sellStatus(state, id, number);
    if (!status.ok) return false;
    state.player.gold += status.value;
    set(state, id, H.count(state, id) - number);
    FB.news(state, FB.msg('news.herds.sold', '🐑 Animals sold from the family herds: {count}, for {money:price}.',
      { count:number, price:status.value }));
    return true;
  };

  /* ---------- losses ---------- */

  /* The share of a kind that one bad season of this sort kills. */
  H.lossShare = function (def, perilId) { return own(def.losses, perilId) ? def.losses[perilId] : 0; };
  /* Animals lost from a herd of this size, rounded up. */
  H.lossOf = function (number, share) { return Math.min(number, Math.max(0, Math.ceil(number * share - 1e-9))); };
  function lose(state, shareOf) {
    return H.stock(state).reduce(function (sum, row) {
      var gone = H.lossOf(row.count, shareOf(row.def));
      if (gone) set(state, row.id, row.count - gone);
      return sum + gone;
    }, 0);
  }

  /* Raiders drive animals off. Returns how many. */
  H.raid = function (state) {
    var gone = lose(state, function (def) { return def.raidLoss; });
    if (gone) FB.news(state, FB.msg('news.herds.raided', '🐑 Raiders drive off animals from your herds: {count}.',
      { count:gone }));
    return gone;
  };
  function homeRaids(state) {
    return (state.market && state.market.shocks || []).filter(function (shock) {
      return shock.source === 'raid_devastation' && shock.provinceId === state.player.provinceId;
    });
  }
  /* Run a world raid and take animals if it struck the home county. */
  H.duringRaid = function (state, run) {
    if (!H.total(state)) return run();
    FB.ensureMarket(state);
    var before = homeRaids(state), result = run();
    if (homeRaids(state).some(function (shock) { return before.indexOf(shock) < 0; })) H.raid(state);
    return result;
  };
  /* The seasonal burning of a commoner's home also reaches the herds. */
  H.devastation = function (state) {
    var flags = state.player.flags, before = !!(flags && flags.home_burned);
    FB.devastationSeason(state);
    // Each burning turns this mark on or off. It fades only without raiders.
    if (H.total(state) && !!(flags && flags.home_burned) !== before && FB.hostileHostAtHome(state)) H.raid(state);
  };

  /* What a bailiff would take against this much debt: animals of the cheapest
     kind, at their ordinary price. Pure. */
  H.seizure = function (state, due) {
    var rows = H.stock(state);
    if (!rows.length) return null;
    var row = rows.reduce(function (best, item) { return item.def.price < best.def.price ? item : best; });
    var number = Math.min(row.count, Math.max(1, Math.ceil(due / row.def.price)));
    return { id:row.id, number:number, value:number * row.def.price };
  };
  H.seize = function (state, due) {
    var taken = H.seizure(state, due);
    if (!taken) return 0;
    set(state, taken.id, H.count(state, taken.id) - taken.number);
    FB.news(state, FB.msg('news.herds.seized', '⚖ The bailiffs drive off animals against the debt: {count}.',
      { count:taken.number }));
    return taken.value;
  };

  /* ---------- bad seasons and births ---------- */

  H.chanceAt = function (peril, county) {
    var zone = FB.climateZoneOf(county);
    return own(peril.zones, zone) ? peril.zones[zone] : peril.chance;
  };
  /* The bad seasons that can come to the home county. Pure. */
  H.perils = function (state) {
    var county = state.player.provinceId, table = FBDATA.herdPerils || {};
    var local = [0, 1, 2, 3].map(function (season) { return FB.seasonKindAt(county, season); });
    return Object.keys(table).filter(function (id) {
      return table[id].seasonKinds.some(function (kind) { return local.indexOf(kind) >= 0; });
    }).map(function (id) {
      return { id:id, cold:table[id].cause === CAUSES[0], chance:H.chanceAt(table[id], county),
        seasonKinds:table[id].seasonKinds.filter(function (kind) { return local.indexOf(kind) >= 0; }) };
    });
  };
  /* The young a birth season would bring now. A herd of one has none, and the
     path's limit holds. seasonKind narrows it to the kinds born then. Pure. */
  H.births = function (state, seasonKind) {
    var terms = H.terms(state), record = saved(state), room = terms ? terms.cap - H.total(state) : 0;
    if (!terms) return [];
    return H.stock(state).filter(function (row) {
      return row.count > 1 && (!seasonKind || row.def.breedSeasons.indexOf(seasonKind) >= 0);
    }).map(function (row) {
      var due = row.count * row.def.breed + (record.young && Number(record.young[row.id]) || 0);
      var born = Math.floor(due + 1e-9), kept = Math.max(0, Math.min(born, room));
      room -= kept;
      return { id:row.id, count:kept, young:Math.max(0, due - born) };
    });
  };

  /* Runs as each season ends: the herds pay for the season lived, then a bad
     season may kill, then young are born. */
  H.season = function (state) {
    var p = state.player;
    if (p.riseHerds === undefined) return;
    if (!saved(state) || !Object.keys(p.riseHerds.stock).length) { delete p.riseHerds; return; }
    if (!H.total(state)) return;
    p.gold += H.income(state);
    var county = p.provinceId, ended = FB.seasonKindAt(county, (state.date.season + 3) % 4);
    var table = FBDATA.herdPerils || {};
    Object.keys(table).forEach(function (id) {
      var peril = table[id];
      if (peril.seasonKinds.indexOf(ended) < 0 ||
          !H.stock(state).some(function (row) { return H.lossShare(row.def, id) > 0; }) ||
          !FB.chance(H.chanceAt(peril, county))) return;
      var params = { count:lose(state, function (def) { return H.lossShare(def, id); }) };
      FB.news(state, peril.cause === CAUSES[0]
        ? FB.msg('news.herds.cold', '❄ A hard winter kills animals in your herds: {count}.', params)
        : FB.msg('news.herds.dry', '☀ A drought kills animals in your herds: {count}.', params));
    });
    var born = 0;
    H.births(state, ended).forEach(function (row) {
      if (row.count) set(state, row.id, H.count(state, row.id) + row.count);
      var record = saved(state);
      record.young = plain(record.young) ? record.young : {};
      record.young[row.id] = row.young;
      born += row.count;
    });
    if (born) FB.news(state, FB.msg('news.herds.born', '🐑 Young animals join your herds: {count}.', { count:born }));
  };

  /* ---------- definitions ---------- */

  var ID = '^[a-z][a-z0-9_]{0,79}$';
  function share(optional) {
    var spec = { type:'number', min:0, max:1 };
    if (optional) spec.optional = 'absent';
    return spec;
  }
  function refs(table) {
    return { type:'array', minItems:1, maxItems:32, unique:true, items:{ type:'string', ref:{ table:table } } };
  }
  /* Shares keyed by the ids of another table. */
  function shares(table) {
    return { type:'object', optional:'absent', values:share(), test:function (row, c) {
      var known = (c.data || FBDATA)[table];
      return Object.keys(row).every(function (id) { return own(known, id); });
    } };
  }

  /* The optional herds field of a rise path. landPlots keeps plots on sale
     beside the herds. */
  H.pathSpec = function () {
    return { type:'object', optional:'absent', fields:{
      kinds:refs('herdKinds'), cap:{ type:'integer', min:1, max:MOST },
      landPlots:{ type:'boolean', value:true, optional:'absent' }
    } };
  };
  /* What a route of a path may ask for. */
  H.requirementSpec = function () {
    return { type:'object', optional:'absent', fields:{
      count:{ type:'integer', min:1, max:MOST },
      kind:{ type:'string', ref:{ table:'herdKinds' }, optional:'absent' }
    } };
  };
  /* A route may ask only for animals the same path lets a house keep, and a
     path without plots may not ask for them. */
  H.routesFit = function (path) {
    var steps = path.steps || {}, herds = path.herds;
    return Object.keys(steps).every(function (rank) {
      return Object.keys(steps[rank].routes).every(function (id) {
        var requires = steps[rank].routes[id].requires || {}, need = requires.herds;
        if (herds && !herds.landPlots && requires.plots) return false;
        return !need || !!herds && need.count <= herds.cap && (!need.kind || herds.kinds.indexOf(need.kind) >= 0);
      });
    });
  };

  /* Data faults of both herd tables. */
  H.catalogFaults = function (data) {
    var keys = { type:'string', pattern:ID };
    var kind = { type:'object', maxProperties:32, keys:keys, values:{ type:'object', fields:{
      name:{ type:'string', nonblank:true, maxLength:80 }, icon:{ type:'string', nonblank:true, maxLength:8 },
      price:{ type:'number', min:1, max:100000 }, yield:{ type:'number', min:0, max:10000 },
      breed:share(), breedSeasons:refs('seasonKinds'), raidLoss:share(), losses:shares('herdPerils'),
      marketBasket:{ type:'object', minProperties:1, values:{ type:'number', min:0, max:1 }, test:function (row, c) {
        var goods = (c.data || FBDATA).marketGoods;
        return Object.keys(row).every(function (id) { return own(goods, id); });
      } }
    } } };
    var peril = { type:'object', maxProperties:32, keys:keys, values:{ type:'object', fields:{
      cause:{ enum:CAUSES }, seasonKinds:refs('seasonKinds'), chance:share(), zones:shares('climateZones')
    } } };
    return FB.schema.faults(data.herdKinds || {}, kind, 'herdKinds', { data:data }).concat(
      FB.schema.faults(data.herdPerils || {}, peril, 'herdPerils', { data:data }));
  };
})();
