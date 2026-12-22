/* Automatic field provisioning: finite county goods, paid trade and requisition. */
(function () {
  'use strict';
  function B(key, fallback) {
    const value = FBDATA.balance[key];
    return value === undefined ? fallback : Math.max(0, Number(value) || 0);
  }
  function number(value) { return isFinite(Number(value)) ? Math.max(0, Number(value) || 0) : 0; }
  function emptyCounty() { return { bought:0, taken:0, paid:0, dues:0, used:0, day:null }; }
  function ensure(state) {
    function record(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; }
    const data = state.armyLogistics = record(state.armyLogistics);
    if (!(state.treasuryAccounting && state.treasuryAccounting.mode === 'active')) data.purses = record(data.purses);
    data.counties = record(data.counties);
    data.last = record(data.last);
    return data;
  }
  /* ---------- Economy as data: supply traditions ----------
     The reserve targets, the regional depth, the dues split, the requisition
     consequences and the resupply search limit are balance keys
     (data/supply_traditions.js) read through FB.balanceFor with the host's
     realm as the subject. FB.supplyBalanceFaults checks the keys of a
     composed balance table. Supply traditions resolved per host, depots and
     supply trains extend this region. */
  function rule(state, rid, key) { return FB.balanceFor(state, rid, key); }
  const SUPPLY_RANGES = {
    supplyAITarget:{ min:0, max:100 },
    supplyPlayerTargetFallback:{ min:0, max:100 },
    supplyTargetMin:{ min:0, max:100 },
    supplyTargetMax:{ min:0, max:100 },
    supplyRegionalDepth:{ min:0, max:6, integer:true },
    supplyDuesHolderShare:{ min:0, max:1 },
    supplyDuesSovereignShare:{ min:0, max:1 },
    supplyRequisitionBurdenCap:{ min:0, max:1 },
    supplyRequisitionSevereBurden:{ min:0, max:1 },
    supplyRequisitionShockSeasons:{ min:1, max:40, integer:true },
    supplyRequisitionLossFactor:{ min:0, max:1000 },
    supplyRequisitionLossCap:{ min:0, max:100 },
    supplyForcedStandingCeiling:{ min:-100, max:100 },
    supplyResupplySearchLimit:{ min:1, max:1000, integer:true },
    supplyDevastationDevLoss:{ min:0, max:10, integer:true },
    supplyDevastationProductionShock:{ min:-1, max:0 },
    supplyDevastationDemandShock:{ min:0, max:2 },
    supplyDevastationFlowShock:{ min:-1, max:0 },
    supplyDevastationShockSeasons:{ min:1, max:40, integer:true }
  };
  FB.supplyBalanceFaults = function (table) {
    const out = FB.balanceLayers.rangeFaults(table, SUPPLY_RANGES);
    if (table && typeof table.supplyTargetMin === 'number' &&
        typeof table.supplyTargetMax === 'number' && table.supplyTargetMin > table.supplyTargetMax) {
      out.push(FB.T('Balance key {key} must not exceed {other}.',
        { key:'supplyTargetMin', other:'supplyTargetMax' }));
    }
    return out;
  };
  /* Supply traditions, depots and supply trains (data/supply_traditions.js,
     docs/MODDING.md Economy as data). The tables compile once per catalogue:
     traditions in priority order, depots with their building ids, and the
     supply train classes. A host's tradition is resolved when it musters
     (a new host has no cache), changes owner or, where a row selects by unit
     role, changes its leading role, and again each season, which is when a
     changed culture, faith or government form is read; the result is cached
     on the host as a property no save or hash sees. The daily pass reads the
     cached row and its compiled terrain and season table in constant time.
     With only the default row, no depot and no train class, every path below
     returns at once and supply plays exactly as before. */
  const SUPPLY_DEFAULT = 'customary_supply';
  const TRADITION_FIELDS = { cultures:1, faiths:1, governmentForms:1, unitRoles:1, priority:1,
    forage:1, pasture:1, raidForage:1, drainMultiplier:1, requisition:1 };
  const SELECTOR_TABLES = { cultures:'cultures', faiths:'religions', governmentForms:'governmentForms' };
  const DEPOT_FIELDS = { buildingRole:1, capacity:1, range:1 };
  let supplyCompiled = null, supplyRevision = 0;
  function own(object, key) { return !!object && Object.prototype.hasOwnProperty.call(object, key); }
  function idSet(list) {
    if (!Array.isArray(list)) return null;
    const out = Object.create(null);
    list.forEach(function (id) { out[id] = true; });
    return out;
  }
  function compileTradition(id, row) {
    row = row || {};
    const req = row.requisition || {};
    const out = { id:id, priority:Number(row.priority) || 0,
      cultures:idSet(row.cultures), faiths:idSet(row.faiths), forms:idSet(row.governmentForms),
      roles:idSet(row.unitRoles),
      drain:typeof row.drainMultiplier === 'number' ? row.drainMultiplier : 1,
      forage:null, pasture:null, raid:null,
      requisition:{ standing:typeof req.standing === 'number' ? req.standing : 1,
        support:typeof req.support === 'number' ? req.support : 1,
        devastation:typeof req.devastation === 'number' ? req.devastation : 0 } };
    if (row.forage) {
      out.forage = Object.create(null);
      Object.keys(row.forage).forEach(function (terrain) {
        const seasons = row.forage[terrain] || {}, cell = Object.create(null);
        Object.keys(seasons).forEach(function (kind) { cell[kind] = Number(seasons[kind]) || 0; });
        out.forage[terrain] = cell;
      });
    }
    if (row.pasture) out.pasture = { terrains:idSet(row.pasture.terrains) || {},
      share:Number(row.pasture.mountedShare) || 0 };
    if (row.raidForage) out.raid = { share:Number(row.raidForage.share) || 0,
      chance:Number(row.raidForage.devastationChance) || 0 };
    out.plain = out.drain === 1 && !out.forage && !out.pasture && !out.raid;
    return out;
  }
  function compiledSupply() {
    const traditions = FBDATA.supplyTraditions || {}, depots = FBDATA.supplyDepots || {};
    const classes = FBDATA.unitClasses || {}, buildings = FBDATA.buildings || {};
    const c = supplyCompiled;
    if (c && c.traditions === traditions && c.depotTable === depots && c.classes === classes &&
        c.buildings === buildings) return c;
    const rows = Object.keys(traditions).sort().filter(function (id) {
      return id !== SUPPLY_DEFAULT;
    }).map(function (id) { return compileTradition(id, traditions[id]); });
    rows.sort(function (a, b) { return b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    const trains = Object.create(null);
    let anyTrain = false;
    Object.keys(classes).forEach(function (id) {
      const def = classes[id];
      const role = def && FB.unitClassRole(id);
      if (role && FB.UNIT_ROLES[role].train && number(def.supplyDays) > 0) {
        trains[id] = number(def.supplyDays); anyTrain = true;
      }
    });
    const depotRows = Object.keys(depots).sort().map(function (id) {
      const row = depots[id] || {};
      return { id:id, capacity:number(row.capacity), range:Math.floor(number(row.range)),
        buildings:Object.keys(buildings).filter(function (bid) {
          return FB.buildingRole(bid) === row.buildingRole;
        }).sort() };
    }).filter(function (row) { return row.capacity > 0 && row.buildings.length; });
    supplyCompiled = { traditions:traditions, depotTable:depots, classes:classes, buildings:buildings,
      revision:++supplyRevision, rows:rows,
      fallback:compileTradition(SUPPLY_DEFAULT, traditions[SUPPLY_DEFAULT]),
      roles:rows.some(function (row) { return !!row.roles; }),
      trains:trains, anyTrain:anyTrain, depots:depotRows, depotDay:null };
    return supplyCompiled;
  }
  /* Call after changing the tradition, depot, unit class or building tables
     in place; replacing a table refreshes the compiled form by itself. */
  FB.invalidateSupplyTraditions = function () { supplyCompiled = null; };
  /* Faults of the supply tradition and depot tables of a catalogue (an
     empty list when valid). Pure: it reads data and changes nothing. */
  FB.supplyTraditionFaults = function (data) {
    data = data || FBDATA;
    const out = [];
    function plain(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
    function inRange(value, low, high) { return typeof value === 'number' && isFinite(value) && value >= low && value <= high; }
    function slug(id) { return typeof id === 'string' && /^[a-z][a-z0-9_]*$/.test(id); }
    function fields(value, allowed, path) {
      Object.keys(value).forEach(function (key) {
        if (!own(allowed, key)) out.push(FB.T('{path}.{field} is not recognized.', { path:path, field:key }));
      });
    }
    function idList(value, known, path, field) {
      if (!Array.isArray(value) || !value.length || value.length > 64 || value.some(function (id, i) {
        return typeof id !== 'string' || !own(known, id) || value.indexOf(id) !== i;
      })) out.push(FB.T('{path}.{field} must list known ids, each once.', { path:path, field:field }));
    }
    function table(value, path, limit) {
      if (value === undefined) return [];
      if (plain(value) && Object.keys(value).length <= limit) return Object.keys(value);
      out.push(FB.T('{path} must be an object of at most {count} rows keyed by id.', { path:path, count:limit }));
      return [];
    }
    const traditions = data.supplyTraditions, seasons = data.seasonKinds || {};
    if (!plain(traditions) || !plain(traditions[SUPPLY_DEFAULT]))
      out.push(FB.T('supplyTraditions needs the default row {id}.', { id:SUPPLY_DEFAULT }));
    for (const id of table(traditions, 'supplyTraditions', 256)) {
      const row = traditions[id], path = 'supplyTraditions.' + id;
      if (!slug(id)) out.push(FB.T('{path} needs a lowercase id.', { path:path }));
      if (!plain(row)) { out.push(FB.T('{path} must be an object.', { path:path })); continue; }
      fields(row, TRADITION_FIELDS, path);
      Object.keys(SELECTOR_TABLES).forEach(function (key) {
        if (row[key] !== undefined) idList(row[key], data[SELECTOR_TABLES[key]] || {}, path, key);
      });
      if (row.unitRoles !== undefined) idList(row.unitRoles, FB.UNIT_ROLES || {}, path, 'unitRoles');
      if (id === SUPPLY_DEFAULT && ['cultures', 'faiths', 'governmentForms', 'unitRoles', 'priority'].some(function (key) {
        return row[key] !== undefined;
      })) out.push(FB.T('{path} covers every host and takes no selector or priority.', { path:path }));
      if (row.priority !== undefined && !(Number.isInteger(row.priority) && row.priority >= -1000 && row.priority <= 1000))
        out.push(FB.T('{path}.priority must be a whole number from -1000 to 1000.', { path:path }));
      if (row.drainMultiplier !== undefined && !inRange(row.drainMultiplier, 0.1, 5))
        out.push(FB.T('{path}.drainMultiplier must be a number from 0.1 to 5.', { path:path }));
      if (row.forage !== undefined) {
        if (!plain(row.forage) || !Object.keys(row.forage).length || Object.keys(row.forage).length > 32) {
          out.push(FB.T('{path}.forage must map up to 32 terrains to season shares.', { path:path }));
        } else Object.keys(row.forage).forEach(function (terrain) {
          const cell = row.forage[terrain];
          if (!slug(terrain) || !plain(cell) || !Object.keys(cell).length || Object.keys(cell).some(function (kind) {
            return (kind !== 'any' && !own(seasons, kind)) || !inRange(cell[kind], 0, 0.9);
          })) out.push(FB.T('{path}.forage.{terrain} must map season kinds or any to shares from 0 to 0.9.',
            { path:path, terrain:String(terrain) }));
        });
      }
      if (row.pasture !== undefined) {
        const pasture = row.pasture;
        if (!plain(pasture) || !Array.isArray(pasture.terrains) || !pasture.terrains.length ||
            pasture.terrains.length > 32 || pasture.terrains.some(function (t, i) {
              return !slug(t) || pasture.terrains.indexOf(t) !== i;
            }) || !inRange(pasture.mountedShare, 0, 1)) {
          out.push(FB.T('{path}.pasture needs distinct terrains and a mountedShare from 0 to 1.', { path:path }));
        } else fields(pasture, { terrains:1, mountedShare:1 }, path + '.pasture');
      }
      if (row.raidForage !== undefined) {
        const raid = row.raidForage;
        if (!plain(raid) || !inRange(raid.share, 0, 1) || !inRange(raid.devastationChance, 0, 1)) {
          out.push(FB.T('{path}.raidForage needs a share and a devastationChance from 0 to 1.', { path:path }));
        } else fields(raid, { share:1, devastationChance:1 }, path + '.raidForage');
      }
      if (row.requisition !== undefined) {
        const req = row.requisition;
        if (!plain(req) || !Object.keys(req).length) {
          out.push(FB.T('{path}.requisition must be an object.', { path:path }));
        } else {
          fields(req, { standing:1, support:1, devastation:1 }, path + '.requisition');
          ['standing', 'support'].forEach(function (key) {
            if (req[key] !== undefined && !inRange(req[key], 0, 10))
              out.push(FB.T('{path}.requisition.{field} must be a multiplier from 0 to 10.', { path:path, field:key }));
          });
          if (req.devastation !== undefined && !inRange(req.devastation, 0, 1))
            out.push(FB.T('{path}.requisition.devastation must be a chance from 0 to 1.', { path:path }));
        }
      }
    }
    const depots = data.supplyDepots, roles = FB.BUILDING_ROLES || {};
    if (depots !== undefined && !plain(depots)) out.push(FB.T('supplyDepots must be an object keyed by id.'));
    for (const id of plain(depots) ? table(depots, 'supplyDepots', 64) : []) {
      const row = depots[id], path = 'supplyDepots.' + id;
      if (!slug(id)) out.push(FB.T('{path} needs a lowercase id.', { path:path }));
      if (!plain(row)) { out.push(FB.T('{path} must be an object.', { path:path })); continue; }
      fields(row, DEPOT_FIELDS, path);
      if (typeof row.buildingRole !== 'string' || !own(roles, row.buildingRole))
        out.push(FB.T('{path}.buildingRole must be a known building role.', { path:path }));
      if (!inRange(row.capacity, 0.1, 100))
        out.push(FB.T('{path}.capacity must be a number from 0.1 to 100 supply points a day.', { path:path }));
      if (!(Number.isInteger(row.range) && row.range >= 0 && row.range <= 6))
        out.push(FB.T('{path}.range must be a whole number from 0 to 6.', { path:path }));
    }
    return out;
  };
  function leadingRole(army) {
    const units = army.units || {}, men = Object.create(null);
    let best = null;
    for (const id in units) {
      if (id === 'total') continue;
      const role = FB.unitClassRole(id);
      if (!role) continue;
      men[role] = (men[role] || 0) + number(units[id]);
      if (!best || men[role] > men[best]) best = role;
    }
    return best || '';
  }
  function hostCulture(state, rid) {
    const culture = FB.realmCultureId ? FB.realmCultureId(state, rid) : null;
    if (culture || rid !== 'player') return culture;
    const me = state.chars && state.player && state.chars[state.player.charId];
    return me ? me.culture || null : null;
  }
  function traditionMatches(row, culture, faith, form, role) {
    return (!row.cultures || (!!culture && row.cultures[culture] === true)) &&
      (!row.faiths || (!!faith && row.faiths[faith] === true)) &&
      (!row.forms || (!!form && row.forms[form] === true)) &&
      (!row.roles || (!!role && row.roles[role] === true));
  }
  /* The compiled tradition row of a host. */
  function hostTradition(state, army, c) {
    if (!c.rows.length || !army || !state) return c.fallback;
    const season = Math.floor((Number(state.turn) || 0) / 90);
    const role = c.roles ? leadingRole(army) : '';
    const cached = army.supplyTraditionCache;
    if (cached && cached.revision === c.revision && cached.realm === army.realm &&
        cached.season === season && cached.role === role && cached.state === state) return cached.row;
    const rid = army.realm;
    const culture = hostCulture(state, rid);
    const faith = FB.realmReligionId ? FB.realmReligionId(state, rid) : null;
    const government = FB.governments && FB.governments.forRealm ? FB.governments.forRealm(state, rid) : null;
    const form = government ? government.id : null;
    let row = c.fallback;
    for (let i = 0; i < c.rows.length; i++) {
      if (traditionMatches(c.rows[i], culture, faith, form, role)) { row = c.rows[i]; break; }
    }
    const value = { revision:c.revision, realm:army.realm, season:season, role:role, state:state, row:row };
    if (own(army, 'supplyTraditionCache')) army.supplyTraditionCache = value;
    else Object.defineProperty(army, 'supplyTraditionCache', { value:value, writable:true,
      configurable:true, enumerable:false });
    return row;
  }
  /* The tradition id a host provisions under. */
  FB.armySupplyTradition = function (state, army) {
    return hostTradition(state, army, compiledSupply()).id;
  };
  /* Mounted men and the days of supply its trains carry. */
  function hostComposition(army, c) {
    const units = army.units || {};
    let mounted = 0, carried = 0;
    for (const id in units) {
      if (id === 'total') continue;
      const men = number(units[id]);
      if (c.trains[id]) carried += men * c.trains[id];
      else if (FB.unitClassMounted(id)) mounted += men;
    }
    const total = number(army.men);
    return { mounted:mounted, mouths:total + mounted, days:carried / Math.max(100, total) };
  }
  /* The county's horses ease mounted men's provisions (riders share of
     its resources, js/county_resources.js), read live. */
  function riderRelief(state, pid) {
    return FB.countyResourceRiderRelief && pid ? FB.countyResourceRiderRelief(state, pid) : 0;
  }
  /* The tradition's share of today's use: drain multiplier, forage by
     terrain and local season, pasture for mounted men, the county's horses
     for mounted men, then the days its supply trains carry. */
  function traditionUse(state, army, pid, use, c) {
    const row = hostTradition(state, army, c);
    const horses = riderRelief(state, pid);
    if (row.plain && !c.anyTrain && !horses) return use;
    let factor = row.drain;
    const pr = FB.world.byId[pid] || {};
    const forage = row.forage && row.forage[pr.terrain];
    if (forage) {
      const kind = FB.localSeason ? FB.localSeason(state, pid) : null;
      const share = kind && forage[kind] !== undefined ? forage[kind] : forage.any;
      if (share) factor *= 1 - share;
    }
    const parts = (row.pasture && row.pasture.terrains[pr.terrain]) || c.anyTrain || horses ? hostComposition(army, c) : null;
    if (row.pasture && row.pasture.terrains[pr.terrain] && parts.mouths > 0)
      factor *= 1 - row.pasture.share * parts.mounted / parts.mouths;
    if (horses && parts.mouths > 0) factor *= 1 - horses * parts.mounted / parts.mouths;
    let out = use * Math.max(0, factor);
    if (parts && parts.days > 0) out = out * 100 / (100 + parts.days * out);
    return out;
  }
  /* Devastation by raid foraging or requisition. */
  function devastate(state, pid, rid) {
    const loss = rule(state, rid, 'supplyDevastationDevLoss');
    if (loss > 0 && state.dev && state.dev[pid] > 1) {
      state.dev[pid] = Math.max(1, state.dev[pid] - loss);
      if (FB.reconcileSettlementCommunities) FB.reconcileSettlementCommunities(state, pid);
    }
    FB.addMarketShock(state, { id:'supply_devastation:' + pid, source:'army_devastation', provinceId:pid,
      production:rule(state, rid, 'supplyDevastationProductionShock'),
      demand:rule(state, rid, 'supplyDevastationDemandShock'),
      flow:rule(state, rid, 'supplyDevastationFlowShock'),
      remaining:rule(state, rid, 'supplyDevastationShockSeasons'), severe:true });
  }
  /* Raid foraging: a host on hostile ground also strips a share of its use
     from the county's stock beyond the loading limit (fort protection still
     guards the reserve), with a chance of devastating the county. */
  function raidForage(state, army, q, row, data) {
    const pid = army.at, source = FB.marketProvisionSource(state, pid), perPoint = unitsPerPoint(army);
    if (!source || !perPoint) return;
    const available = Math.max(0, source.stock - source.reserve * q.protection);
    const units = Math.min(row.raid.share * q.use * perPoint, available);
    if (units > 0 && FB.marketWithdrawProvisions(state, pid, units)) {
      const county = data.counties[pid] = data.counties[pid] || emptyCounty();
      if (county.day !== state.turn) { county.day = state.turn; county.used = 0; }
      county.taken += units;
      q.units += units; q.points = q.units / perPoint; q.net = q.points - q.use; q.raided = units;
    }
    if (row.raid.chance > 0 && FB.rng() < row.raid.chance) { devastate(state, pid, army.realm); q.devastated = pid; }
  }
  /* The nearest depot county within a row's range of a county, held by the
     host's sovereign and neither occupied nor besieged; overland steps only.
     Answers are kept for the day. */
  function depotFor(state, army, c) {
    const sovereign = army.realm === 'player' ? FB.playerRealmId(state) || 'player' : FB.topRealm(state, army.realm);
    if (!c.depotDay || c.depotDay.turn !== state.turn || c.depotDay.state !== state)
      c.depotDay = { turn:state.turn, state:state, answers:Object.create(null) };
    const key = army.at + '|' + sovereign;
    if (own(c.depotDay.answers, key)) return c.depotDay.answers[key];
    function holds(pid, depot) {
      const holder = (state.holder || {})[pid] || (state.owner || {})[pid];
      const top = holder === 'player' ? FB.playerRealmId(state) || 'player' : holder && FB.topRealm(state, holder);
      if (!top || top !== sovereign) return false;
      if (FB.countyOccupiedOrBesieged && FB.countyOccupiedOrBesieged(state, pid)) return false;
      return depot.buildings.some(function (bid) { return FB.hasBuildingIn(state, pid, bid); });
    }
    let found = null;
    for (const depot of c.depots) {
      const queue = [{ pid:army.at, depth:0 }], seen = {};
      seen[army.at] = true;
      for (let i = 0; i < queue.length && !found; i++) {
        const current = queue[i], pr = FB.world.byId[current.pid];
        if (!pr || pr.wasteland) continue;
        if (holds(current.pid, depot)) { found = { pid:current.pid, depot:depot }; break; }
        if (current.depth >= depot.range) continue;
        Object.keys(FB.world.adj[current.pid] || {}).sort().forEach(function (next) {
          if (seen[next] || FB.waterCrossing(current.pid, next)) return;
          seen[next] = true;
          queue.push({ pid:next, depth:current.depth + 1 });
        });
      }
      if (found) break;
    }
    c.depotDay.answers[key] = found;
    return found;
  }
  /* A depot in range refills a host towards its reserve target by up to the
     depot's capacity in supply points a day, from the depot county's stock
     and without coin. */
  function depotResupply(state, army, c) {
    if (!c.depots.length || !army.men || army.rebellionId || army.mobileFollowing) return null;
    const target = FB.armyProvisionTarget(army, state), need = target - number(army.supply);
    if (need <= 0) return null;
    const found = depotFor(state, army, c);
    if (!found) return null;
    const source = FB.marketProvisionSource(state, found.pid), perPoint = unitsPerPoint(army);
    if (!source || !perPoint) return null;
    const units = Math.min(Math.min(need, found.depot.capacity) * perPoint, number(source.stock));
    if (!(units > 0) || !FB.marketWithdrawProvisions(state, found.pid, units)) return null;
    const points = units / perPoint;
    army.supply = FB.clamp(number(army.supply) + points, 0, 100);
    return { id:found.depot.id, pid:found.pid, units:units, points:points };
  }
  /* The reserve a host refills towards. state defaults to the running
     campaign for callers that pass only the host. */
  FB.armyProvisionTarget = function (army, state) {
    state = state || FB.state;
    const auto = FB.game.auto || {};
    const value = army.realm === 'player' ? Number(auto.supplyTarget) : rule(state, army.realm, 'supplyAITarget');
    return FB.clamp(isFinite(value) ? value : rule(state, army.realm, 'supplyPlayerTargetFallback'),
      rule(state, army.realm, 'supplyTargetMin'), rule(state, army.realm, 'supplyTargetMax'));
  };
  function forced(army) {
    return army.realm === 'player' && FB.game.auto && FB.game.auto.forceSupplies === true;
  }
  function purchases(army) {
    return army.realm !== 'player' || !FB.game.auto || FB.game.auto.buySupplies !== false;
  }
  function budget(state, rid) {
    return B('armyProvisionAIBudgetBase', 10) +
      Math.max(0, FB.realmStrength(state, rid)) * B('armyProvisionAIBudgetStrength', 2);
  }
  function purseView(state, rid) {
    if (rid === 'player' && FB.treasuryPreserved(state,rid)) return {gold:FB.treasuryAvailable(state,rid)};
    if (rid === 'player') return { gold:number(state.player.gold) };
    if (state.treasuryAccounting && state.treasuryAccounting.mode === 'active') {
      return { gold:FB.treasuryAvailable(state, rid) };
    }
    const data = state.armyLogistics;
    const saved = data && data.purses && data.purses[rid];
    const season = Math.floor(state.turn / 90);
    if (saved && saved.season === season) return saved;
    const allowance = budget(state, rid);
    const periods = saved ? FB.clamp(season - number(saved.season), 0, 2) : 1;
    return { gold:Math.min(allowance * 2, number(saved && saved.gold) + allowance * periods),
      season:season, allowance:allowance };
  }
  function pay(state, rid, amount) {
    if (rid === 'player' && FB.treasuryPreserved(state,rid)) FB.treasurySpend(state,rid,amount);
    else if (rid === 'player') state.player.gold = Math.max(0, state.player.gold - amount);
    else if (state.treasuryAccounting && state.treasuryAccounting.mode === 'active') FB.treasurySpend(state, rid, amount);
    else {
      const purse = Object.assign({}, purseView(state, rid));
      purse.gold = Math.max(0, purse.gold - amount);
      ensure(state).purses[rid] = purse;
    }
  }
  function credit(state, rid, amount) {
    if (!rid || amount <= 0) return;
    if (rid === 'player' && FB.treasuryPreserved(state,rid)) FB.treasuryCredit(state,rid,amount);
    else if (rid === 'player') state.player.gold += amount;
    else if (state.treasuryAccounting && state.treasuryAccounting.mode === 'active') FB.treasuryCredit(state, rid, amount);
    else if (state.realms[rid] && state.realms[rid].alive) {
      const purse = Object.assign({}, purseView(state, rid));
      purse.gold = Math.min(purse.allowance * 2, purse.gold + amount);
      ensure(state).purses[rid] = purse;
    }
  }
  function control(state, army, pid) {
    const owner = (state.holder || {})[pid] || (state.owner || {})[pid];
    const hostile = !!(owner && FB.armiesHostile(state, army, { realm:owner }));
    const fort = hostile ? FB.fortAt(state, pid) : null;
    const defended = hostile && fort && !fort.ruined && FB.fortBlocksArmy(state, pid, army);
    const protection = defended ? Math.min(0.8, number(fort.level) * B('armyProvisionFortProtection', 0.2)) : 0;
    return { owner:owner, hostile:hostile, protection:protection };
  }
  // Mounted roles (and, for a legacy class without a role, a pack-heavy
  // basket) consume more of the provisions basket.
  function unitsPerPoint(army) {
    let mouths = number(army.men);
    const units = army.units || {};
    Object.keys(units).forEach(function (id) {
      const def = FBDATA.unitClasses[id];
      if (!def) return;
      const mounted = def.role !== undefined
        ? FB.unitClassMounted(id)
        : !!(def.basket && number(def.basket.transport) >= 0.4);
      if (mounted) mouths += number(units[id]);
    });
    return mouths / Math.max(1, B('armyProvisionMenPerUnit', 30)) / 90 /
      Math.max(0.01, B('supplyDrainBase', 1.2));
  }
  /* Typed physical provisions enter the ordinary carried-food owner. No market
     stock is created here; the caller must commit its exact finite input. */
  FB.armyProvisionLoadQuote = function (state, hostId, units) {
    const army=(state.armies || []).find(function(a){return a.id===hostId;});
    const q={allowed:false,hostId:hostId,realmId:army && army.realm,kind:'ordinary',units:units,
      before:0,after:0,capacity:100,perPoint:0};
    if(!army || !(army.men>0) || army.rebellionId || !Number.isFinite(units) || units<=0) return q;
    if(army.mobileFollowing) {
      const facts=FB.mobile.hostSupplySnapshot(state,army),row=FB.mobile.row(state,army.realm);
      if(!facts || !row || row.status!=='active' ||
        (row.command ? !FB.mobile.commandValid(state,army.realm) : !FB.mobile.active(state,army.realm) || !FB.mobile.leader(state,army.realm)) ||
        (row.columns ? !FB.mobile.columnSnapshot(state,army.realm).entries.some(function(c){return c.hostId===army.id && c.effective;}) : FB.mobile.host(state,army.realm)!==army))return q;
      q.kind='mobile';q.before=army.mobileFood;q.capacity=facts.capacity;q.perPoint=1;
    } else {q.before=army.supply;q.perPoint=unitsPerPoint(army);}
    if(!Number.isFinite(q.before) || q.before<0 || !(q.perPoint>0))return q;
    q.after=q.before+units/q.perPoint;
    q.allowed=Number.isFinite(q.after) && q.after<=q.capacity;return q;
  };
  FB.armyProvisionLoad = function (state, review) {
    if(!review || !review.allowed)return false;
    const q=FB.armyProvisionLoadQuote(state,review.hostId,review.units);
    if(!q.allowed || JSON.stringify(q)!==JSON.stringify(review))return false;
    const army=state.armies.find(function(a){return a.id===q.hostId;});
    if(q.kind==='mobile') {army.mobileFood=q.after;army.supply=FB.clamp(q.after/q.capacity*100,0,100);}
    else army.supply=q.after;
    return true;
  };
  FB.armyProvisionLoadRecordValid = function (q,hostId,realmId,units) {
    const fields=['allowed','hostId','realmId','kind','units','before','after','capacity','perPoint'];
    return !!q && typeof q==='object' && !Array.isArray(q) && Object.keys(q).length===fields.length &&
      Object.keys(q).every(function(k){return fields.indexOf(k)>=0;}) && q.allowed===true && q.hostId===hostId &&
      q.realmId===realmId && q.units===units && ['ordinary','mobile'].indexOf(q.kind)>=0 &&
      Number.isFinite(q.before) && q.before>=0 && Number.isFinite(q.capacity) && q.capacity>0 && q.capacity<=1000000000000 &&
      Number.isFinite(q.perPoint) && q.perPoint>0 && q.perPoint<=1000000 && q.after===q.before+units/q.perPoint &&
      q.after<=q.capacity && (q.kind==='ordinary'?q.capacity===100:q.perPoint===1);
  };
  // One day's use in a county, with the weather's factor on the terrain's drain.
  function provisionUse(state, army, pid, supplyTech, weather) {
    const pr = FB.world.byId[pid] || {};
    const terrain = FBDATA.balance.supplyDrainTerrain || {};
    // a season of hardship in the county the host draws on (winter in temperate
    // zones, or hardship weather such as a hard frost)
    const winter = FB.localSeasonHas(state, pid, 'hardship')
      ? B('supplyWinterDrainMult', 1.4) : 1;
    const campaign = army.realm === 'player' && army.warId === 'holy' && FB.campaignHostModBonus
      ? Math.max(0.1, 1 + FB.campaignHostModBonus(state, 'supplyUse')) : 1;
    const use = B('supplyDrainBase', 1.2) * (terrain[pr.terrain] || 1) * weather * winter *
      Math.max(0.1, 1 - (supplyTech === undefined ? FB.techBonus(state, 'supply', army.realm) : supplyTech)) * campaign;
    return traditionUse(state, army, pid, use, compiledSupply());
  }
  // What a host uses today, in the weather of the day (data/climate.js).
  FB.armyProvisionUse = function (state, army, pid, supplyTech) {
    const at = pid || army.at;
    return provisionUse(state, army, at, supplyTech,
      FB.weatherFactor ? FB.weatherFactor(state, at, 'drainMult') : 1);
  };
  /* What it uses on an average day of this season there. Whatever reckons
     further than today reads this, so an estimate is the same on every day of
     the season and tells nothing of the days to come. */
  FB.armyProvisionUseExpected = function (state, army, pid, supplyTech) {
    const at = pid || army.at, date = state.date;
    return provisionUse(state, army, at, supplyTech, date && FB.weatherExpectedAt
      ? FB.weatherExpectedAt(state, at, date.year, date.season, 'drainMult') : 1);
  };
  FB.armyProvisionCommitment = function (state, army, seasons) {
    return unitsPerPoint(army) * (FB.armyProvisionUseExpected(state, army) * 90 * seasons +
      Math.max(0, FB.armyProvisionTarget(army, state) - number(army.supply))) *
      B('armyProvisionPrice', 0.1125) * FB.marketPrice(state, army.at, 'provisions');
  };
  FB.playerProvisionEstimate = function (state) {
    let cost = 0;
    (state.armies || []).forEach(function (army) {
      if (army.realm !== 'player' || forced(army) || !purchases(army) || control(state, army, army.at).hostile) return;
      cost += unitsPerPoint(army) * FB.armyProvisionUseExpected(state, army) * 90 *
        B('armyProvisionPrice', 0.1125) * FB.marketPrice(state, army.at, 'provisions');
    });
    return cost;
  };
  // Only safe overland connections inside the same sovereign realm carry food.
  function regionalSources(state, army, pid, atRest) {
    const realm = army.realm === 'player' ? FB.playerRealmId(state) : FB.topRealm(state, army.realm);
    function safe(id) {
      const pr = FB.world.byId[id], rights = control(state, army, id);
      const owner = rights.owner === 'player' ? FB.playerRealmId(state) : FB.topRealm(state, rights.owner);
      return pr && !pr.wasteland && realm && owner === realm && !rights.hostile &&
        !(FB.countyOccupiedOrBesieged && FB.countyOccupiedOrBesieged(state, id)) &&
        !Object.keys(state.wars || {}).some(function (wid) {
          const war = state.wars[wid], occupation = war && war.occupations && war.occupations[id];
          return war && war.status !== 'ended' && occupation && (occupation.occupied || occupation.progress > 0);
        }) &&
        !(state.armies || []).some(function (other) {
          return other.at === id && other.men > 0 && FB.armiesHostile(state, army, other);
        });
    }
    if (!atRest || !safe(pid)) return [pid];
    const queue = [{ pid:pid, depth:0 }], seen = {};
    seen[pid] = true;
    const depth = rule(state, army.realm, 'supplyRegionalDepth');
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      if (current.depth >= depth) continue;
      Object.keys(FB.world.adj[current.pid] || {}).sort().forEach(function (next) {
        if (seen[next] || FB.waterCrossing(current.pid, next) || !safe(next)) return;
        seen[next] = true;
        queue.push({ pid:next, depth:current.depth + 1 });
      });
    }
    return queue.map(function (item) { return item.pid; });
  }
  FB.armyProvisionQuote = function (state, army, pid, supplyTech, atRest) {
    pid = pid || army.at;
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing && timing.repeat) {
      timing.repeat('Provision quotes: host and county', JSON.stringify([army.id, army.realm, pid]), state.turn);
      timing.repeat('Provision quotes: realm and county', JSON.stringify([army.realm, pid]), state.turn);
    }
    const market = FB.marketProvisionSource(state, pid);
    const tech = supplyTech === undefined ? FB.techBonus(state, 'supply', army.realm) : supplyTech;
    // atRest true asks what a stop there would bring (FB.armySupplyGoal): a plan
    const use = atRest === true ? FB.armyProvisionUseExpected(state, army, pid, tech)
      : FB.armyProvisionUse(state, army, pid, tech);
    const target = FB.armyProvisionTarget(army, state);
    const result = { mode:'none', units:0, cost:0, points:0, use:use, target:target,
      protection:0, available:0, net:-use, reason:'empty' };
    if (!market || !army.men || army.rebellionId) return result;
    const rights = control(state, army, pid);
    result.forced = forced(army);
    const seizure = rights.hostile || result.forced;
    result.mode = seizure ? 'requisition' : 'purchase';
    result.protection = rights.protection;
    if (!seizure && !purchases(army)) { result.reason = 'disabled'; return result; }
    const perPoint = unitsPerPoint(army);
    if (!perPoint) return result;
    const loading = B('supplyRecoverRate', 3) * (1 + tech);
    const desiredPoints = Math.min(use + loading, Math.max(0, target - number(army.supply) + use));
    const sources = seizure ? [pid] : regionalSources(state, army, pid,
      atRest === true || (!(army.path && army.path.length) && !(army.moveLeft > 0)));
    result.regional = sources.length > 1;
    result.sources = [];
    result.stockAvailable = 0; result.loadingAvailable = 0; result.affordable = 0;
    let funds = seizure ? Infinity : purseView(state, army.realm).gold;
    sources.forEach(function (sourcePid) {
      const source = sourcePid === pid ? market : FB.marketProvisionSource(state, sourcePid);
      if (!source) return;
      const data = state.armyLogistics;
      const today = data && data.counties && data.counties[sourcePid];
      const used = today && today.day === state.turn ? number(today.used) : 0;
      const available = Math.max(0, source.stock - source.reserve * rights.protection);
      const room = Math.max(0, source.demand / 90 * B('armyProvisionMarketDays', 2) * (1 - rights.protection) - used);
      const price = B('armyProvisionPrice', 0.1125) * source.price;
      const affordable = seizure || !price ? Infinity : funds / price;
      const units = Math.max(0, Math.min(desiredPoints * perPoint - result.units, available, room, affordable));
      const cost = seizure ? 0 : Math.min(funds, units * price);
      result.stockAvailable += available; result.loadingAvailable += room;
      result.affordable += affordable; result.available += Math.min(available, room);
      if (units > 0) result.sources.push({ pid:sourcePid, units:units, cost:cost });
      result.units += units; result.cost += cost; funds -= cost;
    });
    result.points = result.units / perPoint;
    result.net = result.points - use;
    result.reason = result.units > 0 ? null : !desiredPoints ? 'reserve' : !result.affordable ? 'coin'
      : !result.stockAvailable ? (rights.protection && market.stock > 0 ? 'fort' : 'stock') : 'loading';
    return result;
  };
  FB.provisionArmy = function (state, army) {
    const timing = FB.game._fastForwardTiming;
    if (!timing) return provisionArmy(state, army);
    const entry = timing.enter('Army operation: local provisioning');
    try { return provisionArmy(state, army); }
    finally { timing.leave(entry); }
  };
  function provisionArmy(state, army) {
    if (army.rebellionId) return null;
    const q = FB.armyProvisionQuote(state, army);
    const data = ensure(state);
    const supply = compiledSupply(), tradition = hostTradition(state, army, supply);
    const requisition = tradition.requisition;
    (q.sources || []).forEach(function (purchase) {
      const row = data.counties[purchase.pid] = data.counties[purchase.pid] || emptyCounty();
      if (row.day !== state.turn) { row.day = state.turn; row.used = 0; }
      if (purchase.units > 0) {
        // No tenths rounding here: small daily purchases must remove real stock.
        if (!FB.marketWithdrawProvisions(state, purchase.pid, purchase.units)) {
          q.units -= purchase.units; q.cost -= purchase.cost;
          q.points = q.units / unitsPerPoint(army); q.net = q.points - q.use;
          return;
        }
        row.used += purchase.units;
        if (q.mode === 'purchase') {
          pay(state, army.realm, purchase.cost);
          const dues = purchase.cost * B('armyProvisionDues', 0.1);
          const holder = (state.holder || {})[purchase.pid] || (state.owner || {})[purchase.pid];
          const sovereign = holder === 'player' ? FB.playerRealmId(state) || 'player' : FB.topRealm(state, holder);
          credit(state, holder, holder === sovereign ? dues :
            dues * rule(state, army.realm, 'supplyDuesHolderShare'));
          if (holder !== sovereign) credit(state, sovereign, dues * rule(state, army.realm, 'supplyDuesSovereignShare'));
          row.bought += purchase.units; row.paid += purchase.cost; row.dues += dues;
        } else {
          row.taken += purchase.units;
          const source = FB.marketProvisionSource(state, purchase.pid);
          const burden = Math.min(rule(state, army.realm, 'supplyRequisitionBurdenCap'),
            row.taken / Math.max(1, source.demand));
          const id = 'requisition:' + purchase.pid;
          const old = state.market.shocks.filter(function (s) { return s.id === id; })[0];
          FB.addMarketShock(state, { id:id, source:'army_requisition', provinceId:purchase.pid,
            goodId:'provisions', production:-Math.max(burden, old ? -old.production : 0),
            flow:-Math.max(burden, old ? -old.flow : 0),
            remaining:rule(state, army.realm, 'supplyRequisitionShockSeasons'),
            severe:burden >= rule(state, army.realm, 'supplyRequisitionSevereBurden') });
          const lossCap = rule(state, army.realm, 'supplyRequisitionLossCap');
          const lossFactor = rule(state, army.realm, 'supplyRequisitionLossFactor');
          /* The host's tradition scales the support and Standing losses
             (1 for the default row) and may devastate the county. */
          if (FB.adjustCountySupport) FB.adjustCountySupport(state, purchase.pid,
            -Math.min(lossCap, purchase.units / Math.max(1, source.demand) * lossFactor) * requisition.support);
          if (q.forced) {
            const holder = (state.holder || {})[purchase.pid] || (state.owner || {})[purchase.pid];
            if (holder && holder !== army.realm && FB.adjustStanding) {
              const target = { kind:'realm', id:holder };
              const standing = FB.standingOf(state, target);
              const loss = Math.min(lossCap, purchase.units / Math.max(1, source.demand) * lossFactor) *
                requisition.standing;
              FB.adjustStanding(state, target, Math.min(rule(state, army.realm, 'supplyForcedStandingCeiling'),
                standing - loss) - standing, 'army:forced_provisions');
            }
          }
          if (requisition.devastation > 0 && FB.rng() < requisition.devastation) {
            devastate(state, purchase.pid, army.realm);
            q.devastated = purchase.pid;
          }
        }
      }
    });
    if (tradition.raid && q.mode === 'requisition' && control(state, army, army.at).hostile && q.use > 0 &&
        FB.marketProvisionSource(state, army.at)) raidForage(state, army, q, tradition, data);
    army.supply = FB.clamp(number(army.supply) - q.use + q.points, 0, 100);
    const depot = depotResupply(state, army, supply);
    army.provisioning = { turn:state.turn, pid:army.at, mode:q.mode, cost:q.cost,
      units:q.units, net:q.net, protection:q.protection, reason:q.reason };
    if (q.raided) army.provisioning.raided = q.raided;
    if (q.devastated) army.provisioning.devastated = q.devastated;
    if (depot) army.provisioning.depot = depot;
    const timing = FB.game._fastForwardTiming;
    if (timing) {
      timing.count('Provisioning hosts');
      timing.count(q.mode === 'purchase' ? 'Provisions purchased' : 'Provisions requisitioned', q.units);
      timing.count('Provisioning coin spent', q.cost);
      if (q.reason) timing.count('Provisioning reason: ' + q.reason);
      if (q.net < 0) timing.count('Provisioning shortfall host-days');
    }
    return q;
  }
  FB.armyMarketDemand = function (state) {
    const counties = state.armyLogistics && state.armyLogistics.counties || {}, out = {};
    Object.keys(counties).forEach(function (pid) {
      out[pid] = number(counties[pid].bought) + number(counties[pid].taken);
    });
    return out;
  };
  function producerAdjustment(producer, counties) {
    const row = counties[producer.pid] || emptyCounty(), start = producer.start;
    const bought = Math.max(0, number(row.bought) - start.bought);
    const taken = Math.max(0, number(row.taken) - start.taken);
    const receipts = Math.max(0, number(row.paid) - number(row.dues) - start.receipts);
    const share = producer.output / producer.countyOutput;
    const scale = Math.min(1, producer.countyOutput / Math.max(0.000001, bought + taken));
    const allocatedBought = bought * share * scale, allocatedTaken = taken * share * scale;
    const earned = receipts * share * scale;
    return { gain:Math.min(producer.income * 0.25, earned,
      Math.max(0, earned - producer.income * allocatedBought / producer.output)),
      loss:Math.min(producer.income * 0.5, producer.income * allocatedTaken / producer.output) };
  }
  FB.armyProducerCloseMissing = function (state, present) {
    const data = state.armyLogistics;
    if (!data || !data.producers) return;
    const remaining = [];
    for (const row of data.producers.rows) {
      if (present[row.uid]) { remaining.push(row); continue; }
      const adjustment = producerAdjustment(row, data.counties || {});
      state.player.gold += adjustment.gain - adjustment.loss;
    }
    data.producers.rows = remaining;
  };
  FB.armyProvisionSeason = function (state) {
    if (!state.armyLogistics) return;
    const data = ensure(state);
    if (data.producers) {
      let gain = 0, loss = 0;
      for (const producer of data.producers.rows) {
        const adjustment = producerAdjustment(producer, data.counties);
        gain += adjustment.gain; loss += adjustment.loss;
      }
      data.producerPending = (isFinite(data.producerPending) ? Number(data.producerPending) : 0) + gain - loss;
      data.producerLast = { gain:gain, loss:loss, period:data.producers.period };
      delete data.producers;
    }
    data.last = data.counties;
    data.counties = {};
    Object.keys(data.purses || {}).forEach(function (rid) {
      if (!state.realms[rid] || !state.realms[rid].alive) delete data.purses[rid];
    });
  };
  FB.armyProducerSnapshot = function (state, reports) {
    if (!state.treasuryAccounting || state.treasuryAccounting.mode !== 'active') return;
    const data = ensure(state), period = Math.floor(state.turn / 90);
    if (data.producers && data.producers.period === period) return;
    const rows = [], totals = {};
    for (const enterprise of FB.enterpriseList(state)) {
      const allOutput = FB.marketEnterpriseOutput(state, enterprise);
      const output = number(allOutput.provisions);
      if (!output) continue;
      const pid = enterprise.provinceId, current = data.counties[pid] || emptyCounty();
      const income = Math.max(0, number(FB.enterprisePhysicalYield(state, enterprise)) -
        (FB.productionEconomy ? FB.productionEconomy.incomeDiverted(state, enterprise) : 0));
      let totalOutput = 0;
      for (const good in allOutput) totalOutput += number(allOutput[good]);
      rows.push({ uid:enterprise.uid, pid:pid, output:output,
        income:income * output / Math.max(output, totalOutput),
        start:{ bought:number(current.bought), taken:number(current.taken),
          receipts:number(current.paid) - number(current.dues) } });
      totals[pid] = (totals[pid] || 0) + output;
    }
    const good = state.market.goods.indexOf('provisions');
    for (const row of rows) {
      const report = reports && reports[row.pid];
      const market = !report && FB.marketProvisionSource(state, row.pid);
      const source = report ? number(report.production[good]) : number(market && market.demand);
      row.countyOutput = Math.max(row.output, totals[row.pid], source);
    }
    data.producers = { period:period, rows:rows };
  };
  FB.armyProducerSettle = function (state) {
    const data = state.armyLogistics;
    if (!data || !isFinite(data.producerPending)) return;
    state.player.gold += data.producerPending;
    data.producerPending = 0;
  };
  FB.armyProvisionCounty = function (state, pid) {
    const data = state.armyLogistics;
    return data && { current:(data.counties || {})[pid] || emptyCounty(), last:(data.last || {})[pid] || emptyCounty() };
  };
  FB.armyProvisionText = function (state, army) {
    const q = FB.armyProvisionQuote(state, army);
    if (q.forced && q.units > 0) return FB.T('Forcing supplies without payment. County Popular support falls; its direct ruler becomes hostile toward you (Standing at most {standing}) and loses more Standing with further seizures. Stocks and loading limits still apply.',
      { standing:rule(state, army.realm, 'supplyForcedStandingCeiling') });
    if (q.reason === 'reserve') return FB.T('Using carried supplies toward the {percent}% reserve target.', { percent:q.target });
    if (q.reason === 'disabled') return FB.T('Supply purchases off; carried reserves feed the host.');
    if (q.reason === 'coin') return FB.T('No coin for provisions; carried reserves feed the host.');
    if (q.reason === 'fort') return FB.T('Enemy fort protects remaining supplies.');
    if (q.regional && q.reason === 'stock') return FB.T('Local and nearby markets have no food left. Coin alone cannot refill this host here.');
    if (q.regional && q.reason === 'loading') return FB.T('Local and nearby markets have reached their daily food-loading limits.');
    if (q.regional && q.net < 0) return FB.T('Local and nearby markets deliver {loaded} of {needed} supply points needed today. Carried reserves cover the shortfall.', {
      loaded:Math.round(q.points * 10) / 10, needed:Math.round(q.use * 10) / 10 });
    if (q.sources && q.sources.some(function (source) { return source.pid !== army.at; })) return FB.T('Buying food locally and from nearby markets: up to {money:cost} today. Reserve target {percent}%. Deliveries travel up to two counties through safe land in your realm.',
      { cost:q.cost, percent:q.target });
    if (q.reason === 'stock' || q.reason === 'empty') return FB.T('Local food stocks are exhausted. Coin alone cannot refill this host here.');
    if (q.reason === 'loading') return FB.T('This county has reached its daily food-loading limit. More can be loaded tomorrow if stocks remain.');
    if (q.net < 0) return FB.T('Local food covers {loaded} of {needed} supply points needed today. Carried reserves cover the shortfall; county stocks and daily loading limit purchases.', {
      loaded:Math.round(q.points * 10) / 10, needed:Math.round(q.use * 10) / 10 });
    if (q.mode === 'requisition') return FB.T('Requisitioning food; fort protection {percent}%. County stocks and Popular support fall.',
      { percent:Math.round(q.protection * 100) });
    return FB.T('Automatic provisions: up to {money:cost} today. Reserve target {percent}%.',
      { cost:q.cost, percent:q.target });
  };
  // The search visits only reachable counties, with a bounded local probe.
  // It never overwrites hand-issued player or patron-host orders.
  FB.armySupplyGoal = function (state, army) {
    const auto = FB.game.auto || {};
    if (army.realm === 'player' && (auto.hostResupply === false || (auto.buySupplies === false && !forced(army)))) {
      delete army.autoResupply; delete army.supplyStop; delete army.supplyRetreat; delete army.supplySearchTurn; return null;
    }
    const offensive = army.realm === 'player' && auto.hosts === 'off';
    function realmCounty(pid) {
      const rights = control(state, army, pid);
      const owner = rights.owner === 'player' ? FB.playerRealmId(state) : FB.topRealm(state, rights.owner);
      return owner === FB.playerRealmId(state) && !rights.hostile &&
        FB.armyFriendlyProvince(state, army, pid) &&
        !(FB.countyOccupiedOrBesieged && FB.countyOccupiedOrBesieged(state, pid)) &&
        !(state.armies || []).some(function (other) {
          return other.at === pid && other.men > 0 && FB.armiesHostile(state, army, other);
        });
    }
    const supply = FB.hostSupply(army);
    const target = FB.armyProvisionTarget(army, state);
    if (supply >= target - 1) {
      delete army.autoResupply; delete army.supplyStop; delete army.supplyRetreat; delete army.supplySearchTurn; return null;
    }
    if (!army.autoResupply && supply > 15) return null;
    // No purchases or movement occur inside this synchronous search.
    const quotes = Object.create(null), tech = FB.techBonus(state, 'supply', army.realm);
    function quote(pid) {
      if (!quotes[pid]) quotes[pid] = FB.armyProvisionQuote(state, army, pid, tech, true);
      return quotes[pid];
    }
    const local = quote(army.at);
    if (!army.autoResupply && local.net >= 0 && !forced(army)) return null;
    army.autoResupply = 1;
    const funds = purseView(state, army.realm).gold;
    const canRefill = function (pid) {
      if (offensive && !realmCounty(pid)) return false;
      // This goal seeks purchases only. With no coin a positive-price market
      // cannot refill; free markets still need the full quote. Local seizure
      // and the ordinary retreat fallback remain independent of this shortcut.
      if (!quotes[pid] && funds <= 0 && !forced(army)) {
        const market = FB.marketProvisionSource(state, pid);
        if (!market || B('armyProvisionPrice', 0.1125) * market.price > 0) {
          const timing = FB.game && FB.game._fastForwardTiming;
          if (timing) timing.count('Supply search: unaffordable quotes skipped');
          return false;
        }
      }
      const q = quote(pid);
      return (q.mode === 'purchase' || q.forced) && q.net > 0.05 && FB.armyCanPursue(state, army, pid);
    };
    if (canRefill(army.at)) { army.supplyStop = army.at; delete army.supplyRetreat; return army.at; }
    const prior = army.supplyStop;
    if (prior && prior !== army.at && canRefill(prior)) {
      const route = FB.armyHasRouteTo(state, army, prior) || FB.findArmyPath(state, army, prior);
      if (route && !route.blockedByFort) return prior;
    }
    delete army.supplyStop;
    if (army.supplySearchTurn !== undefined && state.turn - army.supplySearchTurn < 7) {
      const retreat = army.supplyRetreat;
      if (retreat && (!offensive || realmCounty(retreat)) && FB.armyFriendlyProvince(state, army, retreat) &&
          FB.armyCanPursue(state, army, retreat)) {
        const route = FB.armyHasRouteTo(state, army, retreat) || FB.findArmyPath(state, army, retreat);
        if (route && !route.blockedByFort) return retreat;
      }
      delete army.supplyRetreat;
      return army.at;
    }
    army.supplySearchTurn = state.turn;
    const queue = [army.at], seen = {};
    seen[army.at] = true;
    const searchLimit = rule(state, army.realm, 'supplyResupplySearchLimit');
    for (let i = 0; i < queue.length && i < searchLimit; i++) {
      const pid = queue[i];
      if (pid !== army.at && canRefill(pid)) {
        const path = FB.findArmyPath(state, army, pid);
        if (path && !path.blockedByFort) { army.supplyStop = pid; delete army.supplyRetreat; return pid; }
      }
      Object.keys(FB.world.adj[pid] || {}).sort().forEach(function (next) {
        if (!seen[next]) { seen[next] = true; queue.push(next); }
      });
    }
    const retreat = FB.armyRetreatGoal(state, army, offensive ? realmCounty : null) || army.at;
    army.supplyRetreat = retreat;
    return retreat;
  };
}());
