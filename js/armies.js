/* Fallowborn — field armies: mustered hosts that march the map and fight
   when they meet. A sovereign realm fields one main host while a war lasts
   and may split off detachments (levies with hired companies folded in).
   The player's
   host musters the moment war begins (FB.warFooting) and is ordered by
   tapping the map — or by the automated stances (G.auto.hosts: defensive /
   offensive), which steer only an idle host and always yield to a
   hand-tapped route. AI hosts hunt enemy hosts and otherwise march on the
   enemy's seat. Hosts resting on their sovereign's own land slowly refill
   toward their mustered strength. See docs/designs/war.md. */
window.FB = window.FB || {};

(function () {
  'use strict';

  /* ---------- state ----------
     state.armies: [{ id, realm ('player' or a sovereign realm id), men, size,
       units, at, from, moveLeft, path[], goal, broken, huntPrey, manual,
       holdManual }]
       A realm may field several hosts: the largest is the primary host
       (FB.hostOf) that rearm, muster, and de-muster rules key on; the rest
       are detachments (FB.hostsOf lists them all). Detachments are ordinary
       records here — no save-format change.
       `at` is the province the host stands in; `from` the one it left. While
       moveLeft > 0 the host is on the road toward path[0] and `at` advances
       only when the leg completes; the map marker stays on `at`. moveLeft
       counts days of ordinary weather: a day of bad weather takes off less
       than one, so it may hold a fraction (to the thousandth). size is the
       mustered strength a resting host refills toward. huntPrey (player host
       only) is a realm id whose host is tracked and re-pathed onto each day.
       manual / holdManual (player-realm or commanded patron host) mark a
       hand-tapped route still
       playing out and a hand-given halt — the automated stances never touch
       either. automatedOrder / eventOrder distinguish routes created without
       a map tap, and autoResupply holds an automated host in friendly land
       until its supply is fit for campaigning again.
       units: { <classId>: men } — the host's composition, keyed by
       FBDATA.unitClasses (data/units.js); men is always the total. Each class
       fights at its own table attack/defense values (falling back to
       quality), battle casualties fall in the table's casualtyOrder (levy
       first, the heaviest professionals last), and a resting host refills
       with fresh levy plus any drilled cohort replacements — slain
       professionals rejoin only through the replacement ledger
       (state.armyCohorts below). Culture- and technology-gated classes
       (FB.unitClassUnlocked) convert a share of the mustered levy.
     state.armyDown: { realmId: turn } — a destroyed PRIMARY host may muster
       again only after balance.armyRearmDays.
     state.armyDetachmentDown: { realmId: turn } — a destroyed detachment
       (any host but the primary) re-forms after the shorter
       balance.detachmentRearmDays.
     state.armyDownSurvival: { realmId: { turn, frac } } — a costly raid's
       surviving strength fraction; rearmScale ramps from it (keyed to the
       down-turn) instead of the 0.15 shattered-host floor.
     state.player.war.musterPool: { <classId>: men } — the men a
       voluntary de-muster sent home; the war's next muster is capped at
       them, so a beaten player cannot re-raise a full levy.
     state.armyCohorts: { <realmId|'player'>: { <classId>: { batches:
       [{ n, readyTurn }], ready } } } — the professional replacement ledger
       (docs/designs/war.md). Battle, siege, starvation, and desertion losses
       of `professional` unit classes are owned by the realm, not the host:
       each loss queues a batch that finishes drilling at loss turn +
       replaceDays (per class, else balance.cohortReplaceDays), deterministically
       and without RNG. While a batch is pending the realm pays the
       reinforcement premium (its upkeepPer100 × balance.reinforcementPremiumMult,
       player only — the AI economy is abstract); once drilled, the ready men
       join a host resting on home land or the realm's next fresh muster, and
       the premium ends exactly when the last pending batch completes. The
       ledger survives host dismissal, de-muster, and peace untouched. */
  FB.scenarioHostStanding = function (state, host) {
    const realm = host && state.realms[host.realm];
    return !!(host && host.scenarioStanding && state.turn < host.scenarioEndTurn &&
      realm && realm.alive);
  };
  FB.armiesEnsure = function (state) {
    if (!state.armies) state.armies = [];
    if (!state.armyDown) state.armyDown = {};
    if (!state.armyDetachmentDown) state.armyDetachmentDown = {};
    /* drop orphaned or invalid host records: a realm that no longer exists,
       a host with no men left, or one standing on ground the world data
       does not know (additive repair, no save-version bump) */
    const byId = FB.world && FB.world.byId;
    const validHost = function (a) {
      if (!a || !a.realm) return false;
      if (a.realm !== 'player' &&
          !(state.realms && state.realms[a.realm])) return false;
      if (!isFinite(Number(a.men)) || a.men <= 0) return false;
      if (byId && !byId[a.at]) return false;
      return true;
    };
    let needsRepair = false;
    for (let i = 0; i < state.armies.length; i++) {
      if (!validHost(state.armies[i])) { needsRepair = true; break; }
    }
    /* Preserve the array identity on ordinary war days. Besides avoiding an
       allocation, this lets the pan renderer retain its layout until a host
       actually raises, moves, splits, or disappears. */
    if (needsRepair) state.armies = state.armies.filter(validHost);
    /* hosts from before supply lines carry no supply field: repair in place
       (additive, no save-version bump) */
    for (const a of state.armies) FB.hostSupply(a);
    /* the replacement-cohort ledger is additive: old saves have none, a dead
       realm's ledger is dropped, and malformed entries coerce to whole men */
    if (!state.armyCohorts || typeof state.armyCohorts !== 'object') {
      state.armyCohorts = {};
    }
    for (const cohortRealm in state.armyCohorts) {
      if (cohortRealm !== 'player' &&
          !(state.realms && state.realms[cohortRealm])) {
        delete state.armyCohorts[cohortRealm];
        continue;
      }
      const ledger = state.armyCohorts[cohortRealm];
      if (!ledger || typeof ledger !== 'object') {
        delete state.armyCohorts[cohortRealm];
        continue;
      }
      for (const classId in ledger) {
        const record = ledger[classId];
        if (!record || typeof record !== 'object') {
          delete ledger[classId];
          continue;
        }
        if (!Array.isArray(record.batches)) record.batches = [];
        record.batches = record.batches.filter(function (batch) {
          return batch && isFinite(Number(batch.n)) && Number(batch.n) > 0 &&
            isFinite(Number(batch.readyTurn));
        });
        for (const batch of record.batches) {
          batch.n = Math.max(1, Math.round(Number(batch.n)));
        }
        record.ready = Math.max(0, Math.round(Number(record.ready) || 0));
        if (!record.ready && !record.batches.length) delete ledger[classId];
      }
    }
  };

  /* ---------- the unit-class table ----------
     FBDATA.unitClasses (data/units.js) is the single source of truth for
     composition keys, battle quality, upkeep, casualty order, counters, and
     culture/technology gating. The five baseline classes remain the migration
     baseline: any class missing from a saved units record defaults to 0. */

  function unitClassTable() {
    return (typeof FBDATA !== 'undefined' && FBDATA.unitClasses) || {};
  }

  FB.unitClassIds = function () {
    return Object.keys(unitClassTable());
  };

  function unitClassDef(key) {
    const table = unitClassTable();
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null;
  }

  /* Unit roles. A class says what it is; engine rules ask for the role,
     never a class id, so a period or regional class is data. Role names
     deliberately differ from class ids. `core` roles must each have a class
     (the five migration-baseline arms); `mounted` roles eat as horsemen on
     campaign; the mercenary role is exactly the hired companies. The first
     class declared with a role is that role's default class: the levy pool
     every muster fills, the household retinue, the hired companies, and the
     class that receives role-named manpower from buildings, technology and
     events. */
  FB.UNIT_ROLES = {
    levy_infantry:{ core:true },
    missile:{ core:true },
    polearm:{},
    heavy_infantry:{},
    household:{ core:true },
    cavalry:{ core:true, mounted:true },
    horse_archer:{ mounted:true },
    heavy_cavalry:{ mounted:true },
    mercenary:{ core:true, hired:true },
    /* Economy as data: a supply train carries supplyDays of provisions for
       its host (js/logistics.js). No shipped class has this role. */
    supply_train:{ train:true }
  };

  function knownUnitRole(role) {
    return typeof role === 'string' &&
      Object.prototype.hasOwnProperty.call(FB.UNIT_ROLES, role);
  }

  function definitionRole(def) {
    if (!def) return null;
    if (knownUnitRole(def.role)) return def.role;
    /* a legacy runtime-mod class without a role: hired companies are
       mercenaries, anything else has no role */
    return def.hired ? 'mercenary' : null;
  }

  FB.unitClassRole = function (classId) {
    return definitionRole(unitClassDef(classId));
  };

  FB.unitClassHasRole = function (classId, role) {
    return !!role && FB.unitClassRole(classId) === role;
  };

  FB.unitRoleClass = function (role) {
    for (const id of FB.unitClassIds()) {
      if (FB.unitClassRole(id) === role) return id;
    }
    return null;
  };

  FB.unitRoleClassIds = function (role) {
    return FB.unitClassIds().filter(function (id) {
      return FB.unitClassRole(id) === role;
    });
  };

  /* men of every class with the role in a units record */
  FB.unitRoleMen = function (units, role) {
    let men = 0;
    for (const key in (units || {})) {
      if (key !== 'total' && FB.unitClassRole(key) === role) {
        men += Math.max(0, Number(units[key]) || 0);
      }
    }
    return men;
  };

  FB.unitClassMounted = function (classId) {
    const role = FB.unitClassRole(classId);
    return !!(role && FB.UNIT_ROLES[role].mounted);
  };

  /* A legacy `unit:*` target or alias names a class id or a role; a role
     resolves to its default class. */
  FB.unitClassForTarget = function (target) {
    const aliases = (typeof FBDATA !== 'undefined' && FBDATA.unitClassAliases) || {};
    const named = Object.prototype.hasOwnProperty.call(aliases, target)
      ? aliases[target] : target;
    if (unitClassDef(named)) return named;
    return knownUnitRole(named) ? FB.unitRoleClass(named) : null;
  };

  /* Validation errors for a unit-class table (an empty list when valid).
     requireRole: shipped data must declare every role explicitly. */
  FB.validateUnitClassRoles = function (table, requireRole) {
    const errors = [];
    const roles = {};
    table = table || {};
    for (const id in table) {
      if (!Object.prototype.hasOwnProperty.call(table, id)) continue;
      const def = table[id];
      if (!def || typeof def !== 'object' || Array.isArray(def)) continue;
      if (def.role !== undefined && !knownUnitRole(def.role)) {
        errors.push('Unit class ' + id + ' has unknown role ' + def.role + '.');
        continue;
      }
      if (def.role === undefined && requireRole) {
        errors.push('Unit class ' + id + ' needs a role.');
      }
      if (knownUnitRole(id)) {
        errors.push('Unit class ' + id + ' must not share its id with a unit role.');
      }
      const role = definitionRole(def);
      const periodFault = FB.contentPeriodFault({ eras:def.eras });
      if (periodFault) errors.push('Unit class ' + id + ': ' + periodFault + '.');
      if (def.role !== undefined && !!def.hired !== !!FB.UNIT_ROLES[role].hired) {
        errors.push('Unit class ' + id + ' must set hired exactly when its role is mercenary.');
      }
      if (def.supplyDays !== undefined && !(role && FB.UNIT_ROLES[role].train &&
          typeof def.supplyDays === 'number' && isFinite(def.supplyDays) &&
          def.supplyDays > 0 && def.supplyDays <= 365)) {
        errors.push('Unit class ' + id + ' may set supplyDays, from above 0 to 365, only with the supply_train role.');
      }
      if (role && !roles[role]) roles[role] = id;
    }
    for (const role in FB.UNIT_ROLES) {
      if (FB.UNIT_ROLES[role].core && !roles[role]) {
        errors.push('Unit class table needs a class with the ' + role + ' role.');
      }
      const baseline = roles[role] && table[roles[role]];
      if (FB.UNIT_ROLES[role].core && baseline && Array.isArray(baseline.eras) &&
          Object.keys(FBDATA.eras).some(function (era) { return baseline.eras.indexOf(era) < 0; })) {
        errors.push('The core unit class ' + roles[role] + ' must be available in every era.');
      }
    }
    return errors;
  };

  function unitClassQuality(key) {
    const def = unitClassDef(key);
    const value = def && Number(def.quality);
    return isFinite(value) && value > 0 ? value : 1;
  }

  /* attack/defense split (docs/designs/war.md): a class may declare separate
     per-man power for the attacking and defending side of a field battle;
     both fall back to quality, so legacy entries and mods keep working */
  function unitClassAttack(key) {
    const def = unitClassDef(key);
    const value = def && Number(def.attack);
    return isFinite(value) && value > 0 ? value : unitClassQuality(key);
  }

  function unitClassDefense(key) {
    const def = unitClassDef(key);
    const value = def && Number(def.defense);
    return isFinite(value) && value > 0 ? value : unitClassQuality(key);
  }

  /* classes a muster can field: everything but hired companies (mercs join
     by contract, never from the levy rolls) */
  function musteredClassIds() {
    const ids = [];
    for (const id of FB.unitClassIds()) {
      const def = unitClassDef(id);
      if (!def || !def.hired) ids.push(id);
    }
    return ids;
  }

  /* which classes a realm (undefined realmId = the player, keyed on the
     player character's own culture) may field: culture gates, then the
     technology requirement against the effective sovereign's knowledge */
  function realmUnitCulture(state, realmId) {
    if (realmId === undefined || realmId === null || realmId === 'player') {
      const me = state && state.player && state.chars &&
        state.chars[state.player.charId];
      return me ? me.culture : null;
    }
    const realm = state.realms && state.realms[realmId];
    if (realm && realm.ruler && realm.ruler.culture) return realm.ruler.culture;
    const capital = realm && FB.world && FB.world.byId &&
      FB.world.byId[realm.capital];
    return capital ? capital.culture : null;
  }

  /* Authored cultures begin with an established territorial tradition.
     Campaign-created branches do not: their special companies grow only as
     county or settlement communities adopt that exact branch. */
  FB.unitClassTerritorialShare = function (state, classId, realmId) {
    const def = unitClassDef(classId);
    if (!def || !def.cultureDoctrine) return 1;
    const culture = realmUnitCulture(state, realmId);
    const generated = state && state.cultures &&
      Object.prototype.hasOwnProperty.call(state.cultures, culture);
    if (!generated) return 1;
    return FB.identityTerritoryShare
      ? FB.identityTerritoryShare(
        state, 'culture', culture, realmId === undefined ? 'player' : realmId)
      : 0;
  };

  /* The campaign era's military slot (data/eras.js), or null. An era is
     stamped at creation, so its restrictions hold for the whole campaign. */
  FB.eraMilitary = function (state) {
    const eraId = FB.campaignEra ? FB.campaignEra(state) : null;
    const eras = (typeof FBDATA !== 'undefined' && FBDATA.eras) || {};
    const era = eraId && Object.prototype.hasOwnProperty.call(eras, eraId)
      ? eras[eraId] : null;
    return era && era.military && typeof era.military === 'object'
      ? era.military : null;
  };

  /* Fresh recruitment follows class membership and the era's role set. */
  FB.unitClassEraAllowed = function (state, classId) {
    const def = unitClassDef(classId);
    if (def && def.eras && def.eras.indexOf(FB.campaignEra(state)) < 0) return false;
    const military = FB.eraMilitary(state);
    const excluded = military && Array.isArray(military.excludeRoles)
      ? military.excludeRoles : null;
    if (!excluded || !excluded.length) return true;
    const role = FB.unitClassRole(classId);
    return !role || excluded.indexOf(role) < 0;
  };

  /* An era's military slot: excluded roles must be known and not core (a
     core role is part of every host), and an equipment window names whole
     years, from first. */
  FB.validateEraMilitary = function (eraId, era) {
    const errors = [];
    const military = era && era.military;
    if (military === undefined || military === null) return errors;
    if (typeof military !== 'object' || Array.isArray(military)) {
      return ['Era ' + eraId + ': military must be an object.'];
    }
    if (military.excludeRoles !== undefined) {
      if (!Array.isArray(military.excludeRoles)) {
        errors.push('Era ' + eraId + ': excludeRoles must be a list of unit roles.');
      } else {
        for (const role of military.excludeRoles) {
          if (!knownUnitRole(role)) {
            errors.push('Era ' + eraId + ' excludes unknown unit role ' + role + '.');
          } else if (FB.UNIT_ROLES[role].core) {
            errors.push('Era ' + eraId + ' cannot exclude the core unit role ' + role + '.');
          }
        }
      }
    }
    const equipment = military.equipment;
    if (equipment !== undefined && equipment !== null &&
        !(typeof equipment === 'object' && Number.isInteger(equipment.from) &&
          Number.isInteger(equipment.to) && equipment.from <= equipment.to)) {
      errors.push('Era ' + eraId + ': equipment must name whole years from and to, from first.');
    }
    return errors;
  };

  FB.unitClassUnlocked = function (state, classId, realmId) {
    const def = unitClassDef(classId);
    if (!def) return false;
    if (!FB.unitClassEraAllowed(state, classId)) return false;
    const culture = realmUnitCulture(state, realmId);
    if (def.cultureDoctrine && FB.cultureValue &&
        FB.cultureValue(state, culture, 'doctrines.military').value !==
          def.cultureDoctrine) return false;
    if (def.cultureDoctrine &&
        FB.unitClassTerritorialShare(state, classId, realmId) <= 0) {
      return false;
    }
    if (def.cultures || def.notCultures) {
      if (def.cultures && def.cultures.indexOf(culture) < 0) return false;
      if (def.notCultures && def.notCultures.indexOf(culture) >= 0) return false;
    }
    if (def.requiresTech) {
      if (!FB.techRequirementMet) return false;
      if (!FB.techRequirementMet(state, def.requiresTech, realmId)) return false;
    }
    return true;
  };

  /* Active unit special buildings (FB.buildingSpecialUnits) add their men to
     the household's composition after every ordinary source, named by the
     building, so percentages and levy conversions never scale them. */
  const compositionBreakdownBase = FB.playerCompositionBreakdown;
  FB.playerCompositionBreakdown = function (state, baseline) {
    const out = compositionBreakdownBase(state, baseline);
    if (!FB.buildingSpecialUnits) return out;
    for (const row of FB.buildingSpecialUnits(state, 'player')) {
      if (!Object.prototype.hasOwnProperty.call(out.units, row.unitClass)) continue;
      out.units[row.unitClass] += row.men;
      out.total += row.men;
      out.entries.push({ unit:row.unitClass, kind:'building', amount:row.men, buildingId:row.buildingId, count:1 });
    }
    return out;
  };

  /* a host's composition, migrating hosts from before levy tiers (their men
     were all levy but the hired companies); classes a save predates or a mod
     removed default to 0 */
  FB.hostUnits = function (army) {
    if (!army.units) {
      const mercs = army.mercs || 0;
      army.units = { levy: Math.max(0, army.men - mercs), mercs: mercs };
    }
    for (const key of FB.unitClassIds()) {
      if (!isFinite(Number(army.units[key])) || Number(army.units[key]) < 0) {
        army.units[key] = 0;
      }
    }
    return army.units;
  };

  /* a host's carried supply, 0–100; hosts from older saves and hand-built
     hosts default to a full 100 (see FB.armiesEnsure) */
  FB.hostSupply = function (army) {
    if (!army || army.rebellionId) return 100;
    if (!isFinite(Number(army.supply))) army.supply = 100;
    army.supply = FB.clamp(Number(army.supply), 0, 100);
    return army.supply;
  };

  function emptyUnitCounts() {
    const out = {};
    for (const key of FB.unitClassIds()) out[key] = 0;
    return out;
  }

  function copyUnitCounts(units) {
    const out = emptyUnitCounts();
    units = units || {};
    for (const key of FB.unitClassIds()) {
      out[key] = Math.max(0, Math.round(Number(units[key]) || 0));
    }
    return out;
  }

  function unitCountTotal(units) {
    let total = 0;
    units = units || {};
    for (const key in units) {
      if (key === 'total') continue; // applyHostLosses results carry one
      total += Math.max(0, Number(units[key]) || 0);
    }
    return total;
  }

  /* One casualty allocator owns battle and event losses. The number to lose
     may be seeded elsewhere, but class allocation is always deterministic:
     the table's casualtyOrder (levy first, the heaviest professionals last),
     ties broken by class id. */
  function casualtyOrderIds() {
    return FB.unitClassIds().sort(function (a, b) {
      const da = unitClassDef(a), db = unitClassDef(b);
      const oa = da && isFinite(Number(da.casualtyOrder))
        ? Number(da.casualtyOrder) : 100;
      const ob = db && isFinite(Number(db.casualtyOrder))
        ? Number(db.casualtyOrder) : 100;
      return oa - ob || (a < b ? -1 : a > b ? 1 : 0);
    });
  }

  FB.applyHostLosses = function (army, lost, state) {
    const result = emptyUnitCounts();
    result.total = 0;
    if (!army || army.men <= 0) return result;
    const units = FB.hostUnits(army);
    let remaining = Math.min(army.men,
      Math.max(0, Math.round(Number(lost) || 0)));
    const actual = remaining;
    for (const key of casualtyOrderIds()) {
      if (remaining <= 0) break;
      const amount = Math.min(units[key] || 0, remaining);
      units[key] -= amount;
      result[key] += amount;
      remaining -= amount;
    }
    /* a saved class the current table no longer defines (a removed mod)
       stands outside the casualty order: its men fall last, in id order, so
       the headcount and the units record never drift apart */
    if (remaining > 0) {
      const unknown = [];
      for (const key in units) {
        if (key === 'total' || unitClassDef(key)) continue;
        if (Math.max(0, Number(units[key]) || 0) > 0) unknown.push(key);
      }
      unknown.sort();
      for (const key of unknown) {
        if (remaining <= 0) break;
        const amount = Math.min(units[key], remaining);
        units[key] -= amount;
        result[key] = (result[key] || 0) + amount;
        remaining -= amount;
      }
    }
    army.men = Math.max(0, army.men - actual);
    result.total = actual;
    if (FB.mobileHostLosses) FB.mobileHostLosses(state || FB.state, army, actual);
    return result;
  };

  /* weighted battle quality of a composition: the average punch of one man */
  FB.compQuality = function (units, men) {
    if (!units || !men) return 1;
    let sum = 0;
    for (const key in units) {
      sum += Math.max(0, Number(units[key]) || 0) * unitClassQuality(key);
    }
    return sum / men;
  };

  /* the composition readout shared by the Land tab host card and the war
     ledger: one "{count} {class}" part per present class. The five baseline
     classes keep their long-standing plural-form lines; unlocked classes
     render their icon and table name; a saved class the table no longer
     defines (a removed mod) renders its raw id, in id order after the known
     classes. */
  FB.unitClassParts = function (state, units) {
    const legacyForms = {
      levy:['fx.warstate.comp_levy', { one:'{count} levyman', other:'{count} levy' }],
      arch:['fx.warstate.comp_archers', { one:'{count} archer', other:'{count} archers' }],
      cav:['fx.warstate.comp_cavalry', { one:'{count} cavalryman', other:'{count} cavalry' }],
      ret:['fx.warstate.comp_retinue', { one:'{count} man-at-arms', other:'{count} men-at-arms' }],
      mercs:['fx.warstate.comp_mercs', { one:'{count} mercenary', other:'{count} mercenaries' }]
    };
    const parts = [];
    for (const key of FB.unitClassIds()) {
      const count = Math.max(0, Math.round(Number(units && units[key]) || 0));
      if (!count) continue;
      const legacy = legacyForms[key];
      if (legacy) {
        parts.push(FB.renderKey(legacy[0], {
          forms:{ select:'plural', param:'count', cases:legacy[1] }
        }, { count:count }));
      } else {
        const def = unitClassDef(key);
        const name = def
          ? FB.dataText(state, null, 'unitClass', key, def, 'name', {}) : key;
        parts.push(FB.T('{count} {unit}', {
          count:count, unit:(def && def.icon ? def.icon + ' ' : '') + name
        }));
      }
    }
    const unknown = [];
    for (const key in (units || {})) {
      if (key === 'total' || unitClassDef(key)) continue;
      if (Math.max(0, Math.round(Number(units[key]) || 0)) > 0) unknown.push(key);
    }
    unknown.sort();
    for (const key of unknown) {
      parts.push(FB.T('{count} {unit}', {
        count:Math.round(Number(units[key]) || 0), unit:key
      }));
    }
    return parts;
  };

  /* one class's display stats for the host view: attack/defense (with the
     quality fallback applied), per-100 upkeep, and its counter edges */
  FB.unitClassBattleStats = function (classId) {
    const def = unitClassDef(classId);
    const counters = [];
    if (def && def.counters) {
      for (const enemyId of FB.unitClassIds()) {
        const role = FB.unitClassRole(enemyId);
        const mult = Number(Object.prototype.hasOwnProperty.call(def.counters, enemyId)
          ? def.counters[enemyId] : role && def.counters[role]);
        if (isFinite(mult) && mult > 1) counters.push({ id:enemyId, mult:mult });
      }
    }
    return {
      attack:unitClassAttack(classId),
      defense:unitClassDefense(classId),
      upkeepPer100:standingUnitUpkeep(def),
      professional:!!(def && def.professional),
      counters:counters
    };
  };

  /* ---------- terrain (docs/designs/war.md) ----------
     A province's terrain multiplies each unit class's battle quality
     (balance.terrainBattleFactors) and the day cost of marching into it
     (balance.terrainMarchMult). Unknown terrain and unknown classes read
     as 1, so modded or legacy data never breaks the quote. */

  function terrainOf(pid) {
    const pr = pid && FB.world && FB.world.byId ? FB.world.byId[pid] : null;
    return pr && typeof pr.terrain === 'string' ? pr.terrain : null;
  }

  function balanceTable(name) {
    const table = B()[name];
    return table && typeof table === 'object' ? table : {};
  }

  function terrainBattleFactor(terrain, key) {
    /* a class's own terrainFactors row wins over the shared balance table */
    const def = unitClassDef(key);
    const own = def && def.terrainFactors;
    if (own) {
      const ownValue = Number(own[terrain]);
      if (isFinite(ownValue)) return ownValue;
    }
    const row = balanceTable('terrainBattleFactors')[terrain];
    const value = row && Number(row[key]);
    return isFinite(value) ? value : 1;
  }

  function terrainMarchFactor(terrain) {
    const value = Number(balanceTable('terrainMarchMult')[terrain]);
    return isFinite(value) && value > 0 ? value : 1;
  }

  function terrainDrainFactor(terrain) {
    const value = Number(balanceTable('supplyDrainTerrain')[terrain]);
    return isFinite(value) && value > 0 ? value : 1;
  }

  /* Weather in the county multiplies each terrain factor (js/weather.js,
     data/climate.js): marchMult the march days into it, drainMult the daily
     supply use there and battleFactors each class's battle quality. A quote
     of march days takes the factor to expect of this season's weather, so
     it does not hang on the day it is made, and so does an order that weighs
     a fight still to come (planned); the march itself, supply use and
     battles take today's. A county without weather reads 1. */
  function expectedMarchFactor(state, pid) {
    const date = state && state.date;
    return date && pid && FB.weatherExpectedAt
      ? FB.weatherExpectedAt(state, pid, date.year, date.season, 'marchMult') : 1;
  }
  function weatherDrainFactor(state, pid) {
    return state && pid && FB.weatherFactor ? FB.weatherFactor(state, pid, 'drainMult') : 1;
  }
  function weatherBattle(state, pid, planned) {
    if (!state || !pid) return null;
    if (!planned) {
      return FB.weatherBattleFactor
        ? function (key) { return FB.weatherBattleFactor(state, pid, key); } : null;
    }
    const date = state.date;
    return date && FB.weatherExpectedAt
      ? function (key) {
        return FB.weatherExpectedAt(state, pid, date.year, date.season, 'battleFactors', key);
      } : null;
  }

  /* weighted battle quality of a composition fighting on the given terrain;
     the terrain-neutral FB.compQuality remains the fallback for callers
     without a location. weather, when given, maps a class id to its
     weather multiplier at the battle. */
  FB.compTerrainQuality = function (units, men, terrain, weather) {
    if (!units || !men) return 1;
    if (!terrain) return FB.compQuality(units, men);
    let sum = 0;
    for (const key in units) {
      sum += Math.max(0, Number(units[key]) || 0) * unitClassQuality(key) *
        terrainBattleFactor(terrain, key) * (weather ? weather(key) : 1);
    }
    return sum / men;
  };

  /* Weighted per-man power of a composition fighting one side of a field
     battle: 'defense' reads the classes' defense values, anything else reads
     their attack values, and both fall back to quality per class (so a class
     with attack === defense === quality reproduces the pre-split numbers
     exactly). Terrain and the optional weather multiply both roles alike. */
  FB.compRoleQuality = function (units, men, terrain, role, weather) {
    if (!units || !men) return 1;
    const classPower = role === 'defense' ? unitClassDefense : unitClassAttack;
    let sum = 0;
    for (const key in units) {
      const factor = (terrain ? terrainBattleFactor(terrain, key) : 1) *
        (weather ? weather(key) : 1);
      sum += Math.max(0, Number(units[key]) || 0) * classPower(key) * factor;
    }
    return sum / men;
  };

  /* the standing host's home-ground edge on defensive terrain */
  function terrainDefenseBonus(terrain) {
    const value = Number(balanceTable('terrainDefenseBonus')[terrain]);
    return isFinite(value) && value > 0 ? value : 0;
  }

  /* AI realms keep no buildings: their baseline professional core is joined
     by nation-specific military technology and by the culture/technology
     classes the realm qualifies for (keyed on capital culture and completed
     techs). Returns { classId: fraction of the muster }; levy is the
     remainder. */
  function aiFracs(state, rid) {
    const bal = B();
    const tech = FB.techAIUnits ? FB.techAIUnits(state, rid) : {};
    const fracs = {};
    const household = FB.unitRoleClass('household');
    const missile = FB.unitRoleClass('missile');
    const levy = FB.unitRoleClass('levy_infantry');
    if (household) fracs[household] = (bal.aiRetinueFrac || 0) + (tech[household] || 0);
    if (missile) fracs[missile] = (bal.aiArcherFrac || 0) + (tech[missile] || 0);
    for (const id of musteredClassIds()) {
      if (id === levy) continue;
      if (tech[id]) fracs[id] = (fracs[id] || 0) + tech[id];
      const def = unitClassDef(id);
      const share = def && Number(def.share);
      if (share > 0 && !(fracs[id] > 0) &&
          FB.unitClassUnlocked(state, id, rid)) {
        fracs[id] = share * FB.unitClassTerritorialShare(state, id, rid);
      }
    }
    let professional = 0;
    for (const id in fracs) professional += fracs[id];
    if (professional > 0.9) {
      const scale = 0.9 / professional;
      for (const id in fracs) fracs[id] *= scale;
    }
    return fracs;
  }
  FB.aiHostQuality = function (state, rid) {
    const f = aiFracs(state, rid);
    let levyFrac = 1, sum = 0;
    for (const id in f) {
      levyFrac -= f[id];
      sum += f[id] * unitClassQuality(id);
    }
    return Math.max(0, levyFrac) *
      unitClassQuality(FB.unitRoleClass('levy_infantry')) + sum;
  };

  function B() { return FBDATA.balance; }
  FB.hostAutomationManual = function () {
    return !FB.game || !FB.game.auto ||
      (FB.game.auto.hosts || 'manual') === 'manual';
  };
  let armyRenderRevision = 0;
  function requestMap() {
    armyRenderRevision++;
    if (FB.map) FB.map.request();
  }
  const REINFORCEMENT_MAP_INTERVAL_DAYS = 5;

  function provName(pid) {
    const pr = FB.world.byId[pid];
    return pr ? pr.name : '?';
  }

  /* every live host of a realm, in stable army order */
  FB.hostsOf = function (state, rid) {
    FB.armiesEnsure(state);
    const out = [];
    for (const a of state.armies) if (a.realm === rid) out.push(a);
    return out;
  };

  /* The primary host is a realm's largest — the main body that rearm,
     muster, de-muster, and single-host legacy callers key on. A realm with
     no host in the field still reads null. */
  FB.hostOf = function (state, rid) {
    FB.armiesEnsure(state);
    return primaryHost(state, rid);
  };
  function primaryHost(state, rid) {
    let best = null;
    for (const a of state.armies || []) {
      if (a.realm === rid && (!best || a.men > best.men)) best = a;
    }
    return best;
  }
  FB.playerHost = function (state) { return FB.hostOf(state, 'player'); };

  /* A newly gentle founder may earn one extraordinary personal elevation by
     commanding the local count-or-greater patron's contingent in the live
     sovereign host. The saved record contains only stable ids and the start
     turn; readiness and continued validity are always derived from the live
     hierarchy, war, host, and protagonist. */
  function militaryCommandPatron(state) {
    const p = state && state.player;
    if (!p) return null;
    const rid = (state.holder && state.holder[p.provinceId]) ||
      (state.owner && state.owner[p.provinceId]);
    const realm = rid && state.realms && state.realms[rid];
    if (!realm || !realm.alive || rid === 'player' || !FB.realmRank.isTerritorial(realm, state)) return null;
    const sovereignId = FB.topRealm(state, rid);
    const sovereign = sovereignId && state.realms[sovereignId];
    if (!sovereign || !sovereign.alive || sovereignId === 'player') return null;
    return { patronRealmId:rid, sovereignRealmId:sovereignId };
  }

  FB.activeMilitaryCommand = function (state) {
    const p = state && state.player;
    const record = p && p.militaryCommand;
    if (!record || record.charId !== p.charId || !FB.station.isGentry(p, state)) return null;
    const patron = record.patronRealmId && state.realms[record.patronRealmId];
    if (!patron || !patron.alive || !FB.realmRank.isTerritorial(patron, state) ||
        FB.topRealm(state, record.patronRealmId) !== record.sovereignRealmId ||
        !FB.isRealmAtWar(state, record.sovereignRealmId)) return null;
    let host = null;
    if (record.hostId) {
      for (const army of state.armies || []) {
        if (army.id === record.hostId &&
            army.realm === record.sovereignRealmId) {
          host = army;
          break;
        }
      }
    } else {
      /* Commands saved before hostId was recorded remain attached to the
         realm's primary banner until the next command begins. */
      host = FB.hostOf(state, record.sovereignRealmId);
    }
    if (!host) return null;
    return record;
  };

  /* Asked for every host several times a day. Another realm's host can answer
     to the protagonist only through a record that names them or their realm, a
     public office of the host's own realm, or the elective crown. Without any
     of these every layer of the power check refuses, so it need not run. */
  function mayCommandHost(state, host) {
    if (protagonistNamed(state)) return true;
    const authority = state.authority || {};
    const government = authority.governments && authority.governments[host.realm];
    const polities = state.governmentSupport && state.governmentSupport.polities;
    return !!(government && government.civic) || !!(polities && polities[host.realm]) ||
      FB.electiveCrown(state, 'player');
  }
  /* Whether any record names the protagonist or their realm. The answer is the
     same for every host, and choosing orders changes no such record, so the
     orders phase reads the records once. Any other caller reads them afresh. */
  function protagonistNamed(state) {
    const queries = orderQueries && orderQueries.state === state ? orderQueries : null;
    if (!queries) return protagonistNamedUncached(state);
    if (queries.protagonistNamed === undefined) queries.protagonistNamed = protagonistNamedUncached(state);
    return queries.protagonistNamed;
  }
  function protagonistNamedUncached(state) {
    const authority = state.authority || {}, me = state.player.charId;
    if (state.player.militaryCommand) return true;
    const offices = authority.appointments || [], contracts = authority.contracts || [], rights = authority.rights || [];
    for (let i = 0; i < offices.length; i++) {
      const holder = offices[i].holder;
      if (holder && (holder.id === me || holder.id === 'player')) return true;
    }
    for (let i = 0; i < contracts.length; i++) if (contracts[i].patronRealmId === 'player') return true;
    for (let i = 0; i < rights.length; i++) {
      const holder = rights[i].power === 'ban' && rights[i].beneficiary;
      if (holder && (holder.id === me || holder.id === 'player')) return true;
    }
    return false;
  }

  /* A field-command host still belongs to its sovereign realm, but map
     interaction belongs to the protagonist for as long as that command is
     valid. Keep ownership and control separate: economy, muster, losses,
     diplomacy, and peace continue to key on the host's real realm. */
  FB.playerControlsHost = function (state, host) {
    if (!host) return false;
    if (host.realm === 'player') return true;
    if (!state.player.militaryCommand &&
        !(state.authority && state.authority.appointments &&
          state.authority.appointments.length) &&
        !(state.authority && state.authority.contracts &&
          state.authority.contracts.length)) return false;
    if (!mayCommandHost(state, host)) return false;
    const context = { hostId:host.id };
    return FB.political.permission(state,
      { kind:'character', id:state.player.charId }, 'command_host', context).allowed ||
      !!(state.realms.player && state.realms.player.alive &&
        FB.political.permission(state, { kind:'realm', id:'player' },
          'command_host', context).allowed);
  };

  FB.militaryCommandStatus = function (state) {
    const p = state.player;
    const me = state.chars[p.charId];
    const active = FB.activeMilitaryCommand(state);
    const firstHead = p.houseFounderId
      ? p.charId === p.houseFounderId : state.generation === 1;
    const newlyGentle = FB.station.isGentry(p, state) && p.gentryGeneration !== undefined &&
      p.gentryGeneration !== null && FB.gentryEstablished &&
      !FB.gentryEstablished(state);
    const battlefieldRise = !!(p.flags && p.flags.seen_battle &&
      p.flags.lords_favor);
    const visible = firstHead && newlyGentle && battlefieldRise && !FB.station.usesStanding(p, state);
    const patron = militaryCommandPatron(state);
    const martial = me ? FB.skillOf(me, 'mar') : 0;
    const martialNeeded = B().militaryBaronyMartial === undefined
      ? 12 : B().militaryBaronyMartial;
    const prestigeNeeded = B().militaryBaronyPrestige === undefined
      ? 120 : B().militaryBaronyPrestige;
    let reason = '';
    if (active) {
      reason = FB.T('You are leading your ruler’s contingent in the field. Win a battle before the host disperses.');
    } else if (!visible) {
      reason = FB.T('Only the first head of a newly gentle house who has fought in battle and saved the lord may seek this command.');
    } else if (martial < martialNeeded) {
      reason = FB.T('You need Martial {needed} to be entrusted with an army (now {current}).', {
        needed:martialNeeded, current:Math.floor(martial)
      });
    } else if (p.prestige < prestigeNeeded) {
      reason = FB.T('You need at least {needed} prestige to be entrusted with an army (now {current}).', {
        needed:prestigeNeeded, current:Math.floor(p.prestige)
      });
    } else if (!patron) {
      reason = FB.T('Only a count or greater ruler can entrust you with a field command.');
    } else if (!FB.baronyPetitionSite(state)) {
      reason = FB.T('Your count has no eligible settlement to offer as a reward.');
    } else if (!FB.isRealmAtWar(state, patron.sovereignRealmId)) {
      reason = FB.T('Your ruler is not at war.');
    } else if (!FB.hostOf(state, patron.sovereignRealmId)) {
      reason = FB.T('Your ruler has no host in the field.');
    }
    return {
      visible:visible,
      active:!!active,
      ready:visible && !active && !reason,
      reason:reason,
      patronRealmId:patron && patron.patronRealmId,
      sovereignRealmId:patron && patron.sovereignRealmId,
      martial:martial,
      martialNeeded:martialNeeded,
      prestigeNeeded:prestigeNeeded
    };
  };

  FB.beginMilitaryCommand = function (state) {
    const status = FB.militaryCommandStatus(state);
    if (!status.ready) return false;
    const p = state.player;
    const host = FB.hostOf(state, status.sovereignRealmId);
    if (!host) return false;
    p.militaryCommand = {
      charId:p.charId,
      patronRealmId:status.patronRealmId,
      sovereignRealmId:status.sovereignRealmId,
      hostId:host.id,
      startedTurn:state.turn
    };
    /* Taking command is a real handoff. Do not let an AI route chosen on
       the preceding day carry the host away before the player can issue
       the first manual order. */
    host.path = [];
    host.goal = null;
    host.moveLeft = 0;
    host.huntPrey = null;
    host.manual = 0;
    host.holdManual = 1;
    requestMap();
    if (p.focus !== 'lead_host') {
      p.focusBack = p.focus;
      p.focus = 'lead_host';
    }
    const patron = state.realms[status.patronRealmId];
    FB.news(state, FB.msg('news.action.military_command_begins',
      '🚩 {ruler} entrusts you with a contingent of the field host. One true victory could win a banner of your own.', {
        ruler:patron.ruler && patron.ruler.name || FB.realmNameParam(state, patron)
      }));
    return true;
  };

  FB.endMilitaryCommand = function (state) {
    if (!state.player.militaryCommand) return false;
    delete state.player.militaryCommand;
    if (FB.validateFocus) FB.validateFocus(state);
    FB.news(state, FB.msg('news.war.military_command_ends',
      '🏳 The field command ends without the victory that might have won you a barony.', {}));
    return true;
  };

  FB.noteMilitaryCommandVictory = function (state, winner, loser, pid) {
    const record = FB.activeMilitaryCommand(state);
    if (!record || !winner || !loser ||
        winner.realm !== record.sovereignRealmId ||
        !FB.armiesHostile(state, winner, loser)) return false;
    delete state.player.militaryCommand;
    if (FB.validateFocus) FB.validateFocus(state);
    const site = FB.station.usesStanding(state.player, state) ? null : FB.baronyPetitionSite(state);
    const grant = site && FB.settlementGrantQuote(state, site.provinceId, site.settlement,
      state.player.charId, record.patronRealmId);
    if (!grant) {
      FB.queueEvent(state, 'military_victory_purse', { pid:pid, realmId:record.patronRealmId });
      return true;
    }
    FB.queueEvent(state, 'military_barony_victory', {
      protagonistId:state.player.charId, settlementGrant:grant,
      grantSettlement:FB.settlementsOf(state, site.provinceId)[site.settlement].name,
      grantRevenue:grant.revenue, grantUpkeep:grant.upkeep, grantDues:grant.dues,
      grantNet:grant.net, grantTaxShare:Math.round(grant.taxShare * 100),
      grantLevyShare:Math.round(grant.levyShare * 100),
      pid:pid,
      realmId:record.patronRealmId,
      sovereignRealmId:record.sovereignRealmId,
      enemyId:loser && loser.realm || null
    });
    return true;
  };

  function standingUnitUpkeep(def) {
    let cost = def && isFinite(Number(def.upkeepPer100)) ? Number(def.upkeepPer100) : 0;
    if (FB.provisionArmy && def && def.basket) {
      let weight = 0;
      for (const good in def.basket) weight += Math.max(0, Number(def.basket[good]) || 0);
      if (weight) cost *= 1 - (def.basket.provisions || 0) / weight;
    }
    return cost * (B().fieldNonFoodCostMultiplier === undefined ? 1 : B().fieldNonFoodCostMultiplier);
  }
  /* the legacy per-arm summary reads each core role's default class */
  function roleEntry(byClass, role) {
    const id = FB.unitRoleClass(role);
    return id && byClass[id] || 0;
  }
  function hostUpkeepParts(units, mercenaryCompanies) {
    const bal = B();
    const base = (bal.hostLogisticsBase === undefined ? 2 : bal.hostLogisticsBase) *
      (FB.provisionArmy ? 0.45 : 1) *
      (bal.fieldNonFoodCostMultiplier === undefined ? 1 : bal.fieldNonFoodCostMultiplier); // provisions are purchased daily
    const byClass = {};
    let soldiers = 0;
    for (const key of FB.unitClassIds()) {
      const def = unitClassDef(key);
      const per100 = standingUnitUpkeep(def);
      byClass[key] = Math.max(0, Number(units[key]) || 0) / 100 * per100;
      soldiers += byClass[key];
    }
    const mercenaries = Math.max(0, Number(mercenaryCompanies) || 0) *
      (bal.hostLogisticsMercenaryCompany === undefined
        ? 4 : bal.hostLogisticsMercenaryCompany);
    return {
      base:base, levy:roleEntry(byClass, 'levy_infantry'),
      archers:roleEntry(byClass, 'missile'),
      cavalry:roleEntry(byClass, 'cavalry'), retinue:roleEntry(byClass, 'household'),
      mercenaries:mercenaries, byClass:byClass,
      total:base + soldiers + mercenaries
    };
  }

  FB.hostStandingUpkeepParts = hostUpkeepParts;

  /* Current seasonal cost of the live player hosts. A missing (disbanded or
     shattered) host has no base logistics and therefore costs nothing; each
     fielded host — the main body and every detachment — pays its own camp
     base, while hired companies are contracted once for the whole war. The
     reinforcement premium is charged while replacement cohorts drill, host
     or no host — the drilling does not pause when the banners come down. */
  FB.playerReinforcementUpkeepParts = function (state) {
    const parts = reinforcementParts(state), hosts = FB.hostsOf(state, 'player');
    const all = hosts.reduce(function (n, h) { return n + h.men; }, 0);
    const holy = hosts.reduce(function (n, h) { return n + (h.warId === 'holy' ? h.men : 0); }, 0);
    const rate = FB.campaignHostModBonus ? FB.campaignHostModBonus(state, 'supplyUse') * holy / Math.max(1, all) : 0;
    parts.campaignModifier = parts.total * Math.max(-1, rate);
    return parts;
  };
  FB.playerHostUpkeepParts = function (state) {
    const reinforcement = FB.playerReinforcementUpkeepParts(state);
    const out = { base:0, byClass:{}, mercenaries:0, campaignModifier:reinforcement.campaignModifier,
      reinforcement:reinforcement.total, reinforceByClass:reinforcement.byClass, total:0 };
    const hosts = FB.hostsOf(state, 'player');
    const batch = { prices:Object.create(null), baskets:Object.create(null) };
    let mercs = 0;
    for (const host of hosts) {
      const parts = FB.hostFieldUpkeepParts(state, host, batch);
      out.base += parts.base;
      out.campaignModifier += parts.campaignModifier;
      mercs += FB.unitRoleMen(FB.hostUnits(host), 'mercenary');
      for (const key in parts.byClass) out.byClass[key] = (out.byClass[key] || 0) + parts.byClass[key];
    }
    if (hosts.length) {
      const contracted = state.military && state.military.player && state.military.player.mercCos;
      out.mercenaries = (contracted || Math.ceil(mercs / (B().mercCompanySize || 150))) * B().hostLogisticsMercenaryCompany;
    }
    out.levy = roleEntry(out.byClass, 'levy_infantry');
    out.archers = roleEntry(out.byClass, 'missile');
    out.cavalry = roleEntry(out.byClass, 'cavalry');
    out.retinue = roleEntry(out.byClass, 'household');
    out.total = out.base + out.mercenaries + out.reinforcement + out.campaignModifier;
    for (const key in out.byClass) out.total += out.byClass[key];
    return out;
  };

  /* ---------- ordinary campaign feedback ----------
     The war object owns only compact, JSON-safe facts. UI text is derived,
     and old active wars acquire empty ledgers without a save-version bump. */
  FB.ensurePlayerWarFeedback = function (state) {
    const war = state && state.player && state.player.war;
    if (!war) return null;
    if (!Array.isArray(war.battles)) war.battles = [];
    if (!Array.isArray(war.effects)) war.effects = [];
    if (!war.lossesByClass || typeof war.lossesByClass !== 'object') {
      war.lossesByClass = emptyUnitCounts();
    } else {
      war.lossesByClass = copyUnitCounts(war.lossesByClass);
    }
    const host = FB.warPlayerHost(state);
    if (!war.initialUnits && host) {
      war.initialUnits = copyUnitCounts(FB.hostUnits(host));
      war.initialMen = host.men;
    }
    return war;
  };

  FB.ensurePlayerWarHistory = function (state) {
    const war = state && state.player && state.player.war;
    if (!war || !FB.recordHostileEvent) return null;
    let report = war.hostileReportId && FB.hostileReport
      ? FB.hostileReport(state, war.hostileReportId) : null;
    if (report) return report;
    report = FB.recordHostileEvent(state, {
      kind:'war', status:'active', startedTurn:state.turn,
      enemyId:war.enemy || null, targetPid:war.target || null,
      defending:!!war.defending,
      causeType:war.casus && war.casus.type || null,
      causeTarget:war.casus && war.casus.target || null,
      titleKind:war.casus && war.casus.titleKind || null,
      titleId:war.casus && war.casus.titleId || null,
      wins:war.wins || 0, losses:war.losses || 0, seasons:war.seasons || 0
    });
    if (report) war.hostileReportId = report.id;
    return report;
  };

  FB.finishPlayerWarHistory = function (state, result) {
    const war = state && state.player && state.player.war;
    if (!war) return null;
    const report = FB.ensurePlayerWarHistory(state);
    if (!report || !FB.updateHostileEvent) return report;
    const need = FBDATA.balance.warWinsToTakeProvince || 3;
    let resolved = result;
    if (!resolved) {
      const playerRealm = FB.playerRealmId ? FB.playerRealmId(state) : 'player';
      const targetOwner = state.owner && state.owner[war.target];
      const targetHolder = state.holder && state.holder[war.target];
      if (!war.defending && war.target &&
          (targetOwner === 'player' || targetHolder === 'player' ||
            targetOwner === playerRealm)) {
        resolved = 'victory';
      } else if ((war.losses || 0) >= need) {
        resolved = 'defeat';
      } else if ((war.wins || 0) >= need ||
          (war.wins || 0) > (war.losses || 0)) {
        resolved = war.defending ? 'victory' : 'favorable_peace';
      } else if ((war.losses || 0) > (war.wins || 0)) {
        resolved = 'unfavorable_peace';
      } else {
        resolved = 'peace';
      }
    }
    return FB.updateHostileEvent(state, report.id, {
      status:'concluded', result:resolved, endedTurn:state.turn,
      endedY:state.date.year, endedS:state.date.season, endedD:state.date.day,
      wins:war.wins || 0, losses:war.losses || 0, seasons:war.seasons || 0,
      finalTargetPid:war.target || null
    });
  };

  FB.notePlayerWarTroopLosses = function (state, losses) {
    const war = FB.ensurePlayerWarFeedback(state);
    if (!war || !losses) return;
    for (const key of FB.unitClassIds()) {
      war.lossesByClass[key] += Math.max(0,
        Math.round(Number(losses[key]) || 0));
    }
  };

  FB.recordPlayerBattle = function (state, record) {
    const war = FB.ensurePlayerWarFeedback(state);
    if (!war || !record) return null;
    const saved = {
      turn:record.turn === undefined ? state.turn : record.turn,
      outcome:record.outcome === 'win' ? 'win' : 'loss',
      mode:record.mode === 'field' ? 'field' : 'abstract',
      primaryHostInvolved:record.primaryHostInvolved !== false,
      pid:record.pid || null,
      playerBefore:Math.max(0, Math.round(Number(record.playerBefore) || 0)),
      playerAfter:Math.max(0, Math.round(Number(record.playerAfter) || 0)),
      enemyBefore:Math.max(0, Math.round(Number(record.enemyBefore) || 0)),
      enemyAfter:Math.max(0, Math.round(Number(record.enemyAfter) || 0)),
      playerLosses:copyUnitCounts(record.playerLosses),
      enemyLosses:copyUnitCounts(record.enemyLosses)
    };
    const warReport = FB.ensurePlayerWarHistory(state);
    if (FB.recordHostileEvent) {
      const hostile = FB.recordHostileEvent(state, {
        kind:'battle', warReportId:warReport && warReport.id || null,
        enemyId:war.enemy || null, targetPid:war.target || null,
        defending:!!war.defending, turn:saved.turn,
        outcome:saved.outcome, mode:saved.mode, pid:saved.pid,
        primaryHostInvolved:saved.primaryHostInvolved,
        playerBefore:saved.playerBefore, playerAfter:saved.playerAfter,
        enemyBefore:saved.enemyBefore, enemyAfter:saved.enemyAfter,
        playerLosses:saved.playerLosses, enemyLosses:saved.enemyLosses
      });
      if (hostile) saved.hostileReportId = hostile.id;
    }
    war.battles.push(saved);
    if (war.battles.length > 8) war.battles.splice(0, war.battles.length - 8);
    FB.notePlayerWarTroopLosses(state, saved.playerLosses);
    if (saved.outcome === 'loss') war.lastDefeatTurn = saved.turn;
    if (saved.primaryHostInvolved) FB.riseFollowers.fallen(state, saved.playerBefore, saved.playerAfter);
    FB.riseFollowers.fight(state, saved.outcome !== 'loss');
    return saved;
  };

  FB.recordWarEffect = function (state, spec) {
    const war = FB.ensurePlayerWarFeedback(state);
    if (!war || !spec) return null;
    const losses = copyUnitCounts(spec.troopLosses);
    const troopTotal = unitCountTotal(losses);
    const strengthDelta = Number(spec.strengthDelta) || 0;
    const target = spec.provisionsDelta ? 'provisions' : strengthDelta && troopTotal ? 'both'
      : (troopTotal ? 'troops' : 'strength');
    const record = {
      turn:state.turn,
      source:spec.source || 'campaign',
      condition:spec.condition || 'campaign',
      target:target,
      strengthDelta:strengthDelta,
      troopLosses:losses,
      troopTotal:troopTotal
    };
    if (spec.rate !== undefined) record.rate = Number(spec.rate) || 0;
    if (spec.provisionsDelta) {
      record.provisionsDelta = spec.provisionsDelta;
      record.hostId = spec.hostId;
    }
    war.effects.push(record);
    if (war.effects.length > 10) war.effects.splice(0, war.effects.length - 10);
    return record;
  };

  FB.adjustWarStrength = function (state, delta, spec) {
    const war = FB.ensurePlayerWarFeedback(state);
    if (!war) return 0;
    const before = war.strength || 1;
    const min = spec && spec.min !== undefined ? spec.min : 0.5;
    const max = spec && spec.max !== undefined ? spec.max : 1.1;
    war.strength = FB.clamp(before + delta, min, max);
    const actual = war.strength - before;
    spec = spec || {};
    spec.strengthDelta = actual;
    if (actual || unitCountTotal(spec.troopLosses)) {
      FB.recordWarEffect(state, spec);
    }
    return actual;
  };

  // Event rewards go to this campaign's largest surviving player host only.
  // Read without repairing armies, spending RNG, or assigning other wars' hosts.
  FB.warPlayerHost = function (state, ctx) {
    let war = state.player.war;
    if (ctx && (ctx.warId !== undefined || ctx.warEventId !== undefined)) {
      war = FB.realmWars(state, 'player').filter(function (entry) {
        return (ctx.warId !== undefined ? entry.id === ctx.warId : entry.eventId === ctx.warEventId) &&
          (ctx.warEnemyId === undefined || entry.enemy === ctx.warEnemyId);
      })[0];
    }
    let host = null;
    let legacyAllowed = !war || !war.id;
    if (war && war.id && (state.armies || []).some(function (a) {
      return a.realm === 'player' && !a.warId;
    })) {
      const campaigns = FB.realmWars(state, 'player');
      legacyAllowed = campaigns.length === 1 && campaigns[0].id === war.id;
    }
    if (war && war.status !== 'ended') {
      for (const candidate of state.armies || []) {
        if (candidate.realm !== 'player' || candidate.men <= 0 ||
            (candidate.warId ? candidate.warId !== war.id : !legacyAllowed)) continue;
        if (!host || candidate.men > host.men) host = candidate;
      }
    }
    return host;
  };
  FB.warProvisionQuote = function (state, ctx) {
    const host = FB.warPlayerHost(state, ctx);
    const before = host ? FB.hostSupply(host) : 0;
    const reward = B().warEventProvisions === undefined ? 10 : Math.max(0, Number(B().warEventProvisions) || 0);
    return { hostId:host && host.id, pid:host && host.at, before:before,
      amount:host ? Math.min(reward, Math.max(0, 100 - before)) : 0 };
  };

  FB.refillWarProvisions = function (state, ctx, source) {
    const quote = FB.warProvisionQuote(state, ctx);
    if (!quote.hostId || !quote.amount) return 0;
    const host = (state.armies || []).filter(function (a) { return a.id === quote.hostId; })[0];
    host.supply = quote.before + quote.amount;
    FB.recordWarEffect(state, { source:source, condition:'provisions',
      provisionsDelta:quote.amount, hostId:host.id });
    requestMap();
    return quote.amount;
  };

  FB.playerWarHostLoss = function (state, lost, spec) {
    const host = FB.warPlayerHost(state);
    if (!host) return null;
    const losses = FB.applyHostLosses(host, lost, state);
    FB.noteCohortLosses(state, host.realm, losses);
    FB.notePlayerWarTroopLosses(state, losses);
    spec = spec || {};
    spec.troopLosses = losses;
    FB.recordWarEffect(state, spec);
    requestMap();
    return losses;
  };

  FB.warBattleStreak = function (state) {
    const war = state && state.player && state.player.war;
    const battles = war && Array.isArray(war.battles) ? war.battles : [];
    if (!battles.length) return { outcome:null, count:0 };
    const outcome = battles[battles.length - 1].outcome;
    let count = 0;
    for (let i = battles.length - 1; i >= 0; i--) {
      if (battles[i].outcome !== outcome) break;
      count++;
    }
    return { outcome:outcome, count:count };
  };

  FB.warFeedback = function (state) {
    const war = state && state.player && state.player.war;
    if (!war) return null;
    const host = FB.warPlayerHost(state);
    const losses = copyUnitCounts(war.lossesByClass);
    return {
      battles:Array.isArray(war.battles) ? war.battles.slice() : [],
      streak:FB.warBattleStreak(state),
      losses:losses,
      lossTotal:unitCountTotal(losses),
      effects:Array.isArray(war.effects) ? war.effects.slice() : [],
      upkeep:FB.playerHostUpkeepParts(state),
      host:host,
      units:host ? copyUnitCounts(FB.hostUnits(host)) : emptyUnitCounts(),
      strength:war.strength || 1
    };
  };

  FB.warDeserterPayment = function (state) {
    const bal = B();
    const upkeep = FB.playerHostUpkeepParts(state).total;
    const seasons = bal.warDeserterPayUpkeepSeasons === undefined
      ? 2 : bal.warDeserterPayUpkeepSeasons;
    const minimum = bal.warDeserterPayMin === undefined
      ? 6 : bal.warDeserterPayMin;
    return Math.max(minimum, Math.ceil(upkeep * seasons));
  };

  FB.warDeserterStatus = function (state) {
    const war = state && state.player && state.player.war;
    const host = war && FB.warPlayerHost(state);
    const payment = FB.warDeserterPayment(state);
    const result = {
      eligible:false, payment:payment, hostMen:host ? host.men : 0,
      lossTotal:0, threshold:0, recentDefeat:false, intervalReady:false
    };
    if (!war || !host || host.men < (B().armyMinMen || 40)) return result;
    const losses = copyUnitCounts(war.lossesByClass);
    result.lossTotal = unitCountTotal(losses);
    if (!result.lossTotal && host.size !== undefined) {
      result.lossTotal = Math.max(0, host.size - host.men);
    }
    const initial = Math.max(1, Number(war.initialMen) || Number(host.size) || host.men);
    const minimumLosses = B().warDeserterMinCasualties === undefined
      ? 60 : B().warDeserterMinCasualties;
    const minimumRate = B().warDeserterMinCasualtyRate === undefined
      ? 0.08 : B().warDeserterMinCasualtyRate;
    result.threshold = Math.max(minimumLosses,
      Math.round(initial * minimumRate));
    const streak = FB.warBattleStreak(state);
    const windowDays = B().warDeserterDefeatWindowDays === undefined
      ? 180 : B().warDeserterDefeatWindowDays;
    result.recentDefeat = war.lastDefeatTurn !== undefined &&
      state.turn - war.lastDefeatTurn <= windowDays;
    if (!result.recentDefeat && streak.outcome === 'loss' && streak.count >= 2) {
      result.recentDefeat = true;
    }
    const interval = B().warDeserterIntervalDays === undefined
      ? 180 : B().warDeserterIntervalDays;
    result.intervalReady = war.lastDeserterTurn === undefined ||
      state.turn - war.lastDeserterTurn >= interval;
    result.eligible = result.recentDefeat && result.intervalReady &&
      result.lossTotal >= result.threshold;
    return result;
  };

  /* ---------- professional replacement cohorts (docs/designs/war.md) ----------
     Slain professionals (classes flagged `professional` in the unit table)
     are not gone for the war: their realm drills replacements. The cohort is
     owned by the realm (state.armyCohorts), not by any host, so it survives
     host dismissal, de-muster, save/load, and peace. Each loss queues a
     batch that completes at loss turn + the class's replaceDays — a fixed
     date, no RNG — and while any batch is pending the realm pays the
     reinforcement premium. Drilled men wait in `ready` and join a host
     resting on home land or the realm's next fresh muster (never a
     de-muster-capped one: those veterans already returned in the pool). */

  function cohortReplaceDays(classId) {
    const def = unitClassDef(classId);
    const own = def && Number(def.replaceDays);
    if (isFinite(own) && own > 0) return Math.max(1, Math.round(own));
    const shared = Number(B().cohortReplaceDays);
    return isFinite(shared) && shared > 0 ? Math.max(1, Math.round(shared)) : 120;
  }

  function cohortLedger(state, realmId) {
    if (!state.armyCohorts) state.armyCohorts = {};
    let ledger = state.armyCohorts[realmId];
    if (!ledger) ledger = state.armyCohorts[realmId] = {};
    return ledger;
  }

  function cohortPending(record) {
    let pending = 0;
    for (const batch of record.batches) pending += batch.n;
    return pending;
  }

  /* record slain professionals of one realm's hosts; every live loss path
     (battle, siege, starvation, desertion, campaign events) funnels here */
  FB.noteCohortLosses = function (state, realmId, losses) {
    if (!state || !realmId || !losses) return;
    if (FB.mobile && FB.mobile.active(state, realmId)) return;
    const cap = Number(B().cohortMaxPerClass);
    const capPerClass = isFinite(cap) && cap > 0 ? Math.round(cap) : 600;
    const ledger = cohortLedger(state, realmId);
    for (const key in losses) {
      if (key === 'total') continue;
      const def = unitClassDef(key);
      if (!def || !def.professional) continue;
      const lost = Math.max(0, Math.round(Number(losses[key]) || 0));
      if (!lost) continue;
      const record = ledger[key] || (ledger[key] = { batches:[], ready:0 });
      const room = Math.max(0, capPerClass - record.ready - cohortPending(record));
      if (!room) continue;
      record.batches.push({
        n:Math.min(lost, room),
        readyTurn:state.turn + cohortReplaceDays(key),
        funded:!(state.treasuryAccounting && state.treasuryAccounting.mode === 'active' &&
          realmId !== 'player' && state.realms[realmId] && state.realms[realmId].treasury)
      });
    }
  };

  /* mature due batches into ready; the player hears once per class whose
     drilling finishes today */
  function cohortTick(state) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return cohortTickUntimed(state);
    const entry = timing.enter('Army operation: cohort replacements');
    try { return cohortTickUntimed(state); }
    finally { timing.leave(entry); }
  }
  function cohortTickUntimed(state) {
    const ledgers = state.armyCohorts;
    if (!ledgers) return;
    let fundingPolicy;
    for (const realmId in ledgers) {
      const ledger = ledgers[realmId];
      if (!ledger) continue;
      for (const classId in ledger) {
        const record = ledger[classId];
        if (!record) continue;
        let drilled = 0;
        const pendingBatches = [];
        for (const batch of record.batches) {
          if (batch.funded === false) {
            if (FB.treasuryRetryReady(state, realmId, 'replacement')) {
              if (fundingPolicy === undefined) fundingPolicy = FB.treasuryMilitaryPolicy(state, true);
              if (FB.treasuryFundReplacement(state, realmId, classId, batch.n, fundingPolicy)) {
                batch.funded = true;
                batch.readyTurn = state.turn + cohortReplaceDays(classId);
              }
            }
            pendingBatches.push(batch);
            continue;
          }
          if (batch.readyTurn <= state.turn) drilled += batch.n;
          else pendingBatches.push(batch);
        }
        if (!drilled) continue;
        record.batches = pendingBatches;
        record.ready += drilled;
        if (realmId === 'player' && !pendingBatches.length) {
          const def = unitClassDef(classId);
          FB.news(state, FB.msg('news.army.cohort_replaced',
            '🛡 The replacement {unit} finish their drilling — {men} stand ready for the next muster.', {
              unit:def
                ? FB.dataText(state, null, 'unitClass', classId, def, 'name', {})
                : classId,
              men:record.ready
            }));
        }
      }
    }
  }

  /* the replacement ledger as the host view and the upkeep quote read it:
     per professional class the pending men, the exact turn the last batch
     completes, and the drilled men waiting */
  FB.cohortStatus = function (state, realmId) {
    const out = { classes:{}, pendingTotal:0, readyTotal:0 };
    const ledger = state && state.armyCohorts &&
      state.armyCohorts[realmId === undefined ? 'player' : realmId];
    if (!ledger) return out;
    for (const classId of FB.unitClassIds()) {
      const record = ledger[classId];
      if (!record) continue;
      const pending = cohortPending(record);
      const ready = Math.max(0, Number(record.ready) || 0);
      if (!pending && !ready) continue;
      let lastReadyTurn = null;
      for (const batch of record.batches) {
        if (lastReadyTurn === null || batch.readyTurn > lastReadyTurn) {
          lastReadyTurn = batch.readyTurn;
        }
      }
      out.classes[classId] = {
        pending:pending,
        ready:ready,
        daysLeft:lastReadyTurn === null
          ? 0 : Math.max(0, lastReadyTurn - state.turn)
      };
      out.pendingTotal += pending;
      out.readyTotal += ready;
    }
    return out;
  };

  /* the seasonal reinforcement premium: professionals still drilling cost
     their class upkeepPer100 × balance.reinforcementPremiumMult on top of the
     host's ordinary logistics, quoted against each class's market basket at
     the host's (or home) county. Charged while pending, gone the day the
     last batch completes. */
  function reinforcementParts(state) {
    const out = { byClass:{}, total:0 };
    const status = FB.cohortStatus(state, 'player');
    const mult = Number(B().reinforcementPremiumMult);
    const rate = isFinite(mult) && mult > 0 ? mult : 1;
    const host = FB.playerHost(state);
    const pid = (host && host.at) || state.player.provinceId;
    for (const classId in status.classes) {
      const pending = status.classes[classId].pending;
      if (!pending) continue;
      const def = unitClassDef(classId);
      const per100 = def && isFinite(Number(def.upkeepPer100))
        ? Number(def.upkeepPer100) : 0;
      if (!per100) continue;
      let amount = pending / 100 * per100 * rate;
      const basket = def && def.basket;
      if (basket && FB.marketCostQuote) {
        amount = FB.marketCostQuote(state, amount, basket, pid);
      }
      out.byClass[classId] = amount;
      out.total += amount;
    }
    return out;
  }

  /* pull drilled replacements into a host resting on home land, up to its
     mustered size; returns the men joined (runs before the levy refill, so
     professionals claim the room first) */
  function cohortJoinHost(state, host, room) {
    const ledger = state.armyCohorts && state.armyCohorts[host.realm];
    if (!ledger || room <= 0) return 0;
    let joined = 0;
    const units = FB.hostUnits(host);
    for (const classId of FB.unitClassIds()) {
      if (joined >= room) break;
      const record = ledger[classId];
      if (!record || !record.ready) continue;
      const take = Math.min(record.ready, room - joined);
      record.ready -= take;
      units[classId] = (units[classId] || 0) + take;
      host.men += take;
      joined += take;
      if (!record.ready && !record.batches.length) delete ledger[classId];
    }
    return joined;
  }

  /* Ready professionals replace levy within the eligible muster capacity.
     Return only the amounts that the successful muster may consume. */
  function cohortMusterAdditions(state, realmId, room) {
    const out = {};
    const status = FB.cohortStatus(state, realmId);
    room = Math.max(0, Number(room) || 0);
    for (const classId in status.classes) {
      if (status.classes[classId].ready > 0) {
        out[classId] = Math.min(room, status.classes[classId].ready);
        room -= out[classId];
      }
    }
    return out;
  }

  function cohortConsumeReady(state, realmId, used) {
    const ledger = state.armyCohorts && state.armyCohorts[realmId];
    if (!ledger) return;
    for (const classId in used) {
      const record = ledger[classId];
      if (!record) continue;
      record.ready = Math.max(0, record.ready - used[classId]);
      if (!record.ready && !record.batches.length) delete ledger[classId];
    }
  }

  /* Declaration preview: the present peacetime composition at an ordinary
     muster, before a great levy, mercenaries, or defensive allies join it. */
  FB.playerMusterUpkeepParts = function (state) {
    const comp = FB.playerComposition(state);
    const units = emptyUnitCounts();
    let men = 0;
    for (const key of musteredClassIds()) {
      units[key] = Math.max(0, Number(comp[key]) || 0);
      men += units[key];
    }
    const territory = FB.recruitmentTerritory(state, 'player');
    if (!territory.rally) return hostUpkeepParts(emptyUnitCounts(), 0);
    const floor = B().armyMinMen || 40;
    if (!territory.blocked.length && men < floor) units.levy += floor - men;
    return hostUpkeepParts(units, 0);
  };

  FB.armiesAt = function (state, pid) {
    FB.armiesEnsure(state);
    return state.armies.filter(function (a) { return a.at === pid; });
  };

  /* are two armies from warring camps? (armies belong to sovereigns, so a
     plain realm-id comparison against the war objects is enough). Reads the
     live war objects, so it stays correct even mid-tick when a battle ends
     a war — the per-tick `warring` map below is only for the hot loops. */
  FB.armiesHostile = function (state, a, b) {
    if (a.realm === b.realm) return false;
    if (FB.greatHolyWarCamp) {
      const greatCampA = FB.greatHolyWarCamp(state, a.realm);
      const greatCampB = FB.greatHolyWarCamp(state, b.realm);
      if (greatCampA && greatCampB) return greatCampA !== greatCampB;
    }
    function opposed(owner, war) {
      const pair = FB.ordinaryWarParticipants(state, owner, war);
      return pair.length === 2 && pair.indexOf(a.realm) >= 0 && pair.indexOf(b.realm) >= 0;
    }
    if (opposed('player', state.player.war)) return true;
    const ra = state.realms[a.realm], rb = state.realms[b.realm];
    if (ra && opposed(a.realm, ra.war)) return true;
    if (rb && opposed(b.realm, rb.war)) return true;
    return false;
  };

  FB.armiesHostile.militaryCacheSafe = true;

  /* Vassals can own campaigns too. Retain living realm order until a death
     or hierarchy mutation advances the shared revision; muster order must
     stay independent of campaign registration order. */
  let sovereignIndexState = null;
  let sovereignIndexRevision = -1;
  let sovereignIndexOrder = Object.create(null);
  function realmMusterOrder(state) {
    const revision = FB.realmStateRevision
      ? FB.realmStateRevision() : state.turn;
    if (sovereignIndexState === state &&
        sovereignIndexRevision === revision) return sovereignIndexOrder;
    const order = Object.create(null);
    let next = 0;
    for (const id in state.realms) {
      const realm = state.realms[id];
      if (id !== 'player' && realm && realm.alive) order[id] = next++;
    }
    sovereignIndexState = state;
    sovereignIndexRevision = revision;
    sovereignIndexOrder = order;
    return order;
  }
  function activeRealmIds(warring, order) {
    return Object.keys(warring).filter(function (id) {
      return order[id] !== undefined;
    }).sort(function (a, b) { return order[a] - order[b]; });
  }

  /* Who fights whom, built once per tick from the active campaign index.
     Legacy declaration precedence uses constant-time compatibility reads;
     it must not scan/sort the campaign registry once per generated vassal. */
  function warringMap(state, order) {
    const m = {};
    if (FB.ordinaryWars) {
      for (const war of FB.ordinaryWars(state)) {
        for (const rid of [war.attacker, war.defender]) {
          if (rid !== 'player' && (!state.realms[rid] || !state.realms[rid].alive)) continue;
          if (!m[rid]) m[rid] = war.attacker === rid ? war.defender : war.attacker;
        }
      }
    }
    const pw = state.player.war;
    if (pw && pw.enemy) { m['player'] = pw.enemy; m[pw.enemy] = 'player'; }
    // Compatibility declarations belong to active campaign endpoints. Quiet
    // counts and dukes do not need their war getters polled every day.
    const sovereignIds = FB.ordinaryWars ? activeRealmIds(m, order) : Object.keys(order);
    for (let sovereignIndex = 0; sovereignIndex < sovereignIds.length;
        sovereignIndex++) {
      const id = sovereignIds[sovereignIndex];
      const r = state.realms[id];
      if (!r.alive || !r.war) continue;
      const e = state.realms[r.war.enemy];
      if (!e || !e.alive) continue;
      m[id] = r.war.enemy; // a realm's own declaration wins
      if (!m[r.war.enemy]) m[r.war.enemy] = id;
    }
    if (state.greatHolyWar && state.greatHolyWar.phase === 'active' &&
        FB.greatHolyWarEnemies) {
      /* every participant of a camp shares the same first enemy — compute it
         once per camp instead of a full validated enemy list per realm */
      const firstEnemy = {};
      const enemyOf = function (camp) {
        if (!camp) return null;
        if (firstEnemy[camp] === undefined) {
          firstEnemy[camp] = FB.greatHolyWarFirstEnemy
            ? FB.greatHolyWarFirstEnemy(state, camp) : null;
        }
        return firstEnemy[camp];
      };
      for (const campName of ['attackers', 'defenders']) {
        const participants = state.greatHolyWar.participants[campName] || [];
        for (const participant of participants) {
          if (!participant.sovereign) continue;
          const currentCamp = FB.greatHolyWarCamp(state, participant.realm);
          if (!currentCamp) continue;
          const enemy = enemyOf(currentCamp);
          m[participant.realm] = enemy || '__great_holy_war__';
        }
      }
      if (FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(state)) {
        const playerEnemy = enemyOf(FB.greatHolyWarCamp(state, 'player'));
        m.player = playerEnemy || '__great_holy_war__';
      }
    }
    return m;
  }

  /* how far a shattered side has re-formed: 1 while unbloodied, ramping from
     a floor back to 1 across the rearm window. The war council's abstract
     battle reads this so a just-broken army fields only a remnant. */
  FB.rearmScale = function (state, rid) {
    FB.armiesEnsure(state);
    const down = state.armyDown[rid];
    if (down === undefined) return 1;
    /* a host depleted but intact (a costly raid) re-arms from its surviving
       strength; only a shattered army starts from the 0.15 floor. The
       survival record is keyed to the down-turn so a later shattering never
       inherits a stale floor. */
    const survival = (state.armyDownSurvival && state.armyDownSurvival[rid]) || null;
    const floor = (survival && survival.turn === down) ? Math.max(0.15, survival.frac) : 0.15;
    return FB.clamp((state.turn - down) / B().armyRearmDays, floor, 1);
  };

  function playerHome(state) {
    const p = state.player;
    return (state.realms.player && state.realms.player.alive && state.realms.player.capital) ||
      (p.provs && p.provs[0]) || p.provinceId;
  }

  /* Read-only military eligibility; abandoned works do not close the rolls. */
  FB.recruitmentCountyBlocked = function (state, realm, pid, countyHosts) {
    const campaign = state.greatHolyWar;
    const occupied = campaign && campaign.phase === 'active' &&
      campaign.occupations && campaign.occupations[pid];
    if (occupied && occupied.occupied && FB.greatHolyWarCamp &&
        FB.greatHolyWarCamp(state, realm) === 'defenders') return true;
    // A county challenge starts inside the incumbent's county. Their field
    // banner does not itself occupy the challenger's separately held barony.
    // Both hosts must be able to take the field before county combat resolves.
    const challenge = realm === 'player' && FB.realmWars && FB.realmWars(state, realm).find(function (war) {
      return war.status === 'active' && war.countyChallenge &&
        war.countyChallenge.provinceId === pid;
    });
    const baronRally = challenge && FB.station.isBaron(state.player, state) &&
      FB.settlementCountyHolder(state, pid) === challenge.countyChallenge.countId &&
      FB.holdsSettlementInCounty(state, realm, pid);
    const probe = { realm:realm }, forces = {};
    const hosts = countyHosts || state.armies || [];
    for (const host of hosts) {
      if (host.at !== pid || host.men <= 0 || host.moveLeft > 0 ||
          (host.path && host.path.length)) continue;
      if (baronRally && (!FB.armiesHostile(state, probe, host) ||
          host.realm === challenge.countyChallenge.countId ||
          host.realm === challenge.countyChallenge.superior)) continue;
      if (FB.armiesHostile(state, probe, host) ||
          FB.armiesHostile(state, { realm:(state.holder || {})[pid] }, host) ||
          FB.armiesHostile(state, { realm:(state.owner || {})[pid] }, host)) {
        (forces[host.realm] || (forces[host.realm] = [])).push(host);
      }
    }
    for (const enemy in forces) {
      const opposition = hosts.some(function (host) {
        return host.at === pid && host.men > 0 &&
          FB.armiesHostile(state, { realm:enemy }, host);
      });
      if (!opposition && FB.fortSiegeStatus(state, pid, {}, forces[enemy]).canProgress) return true;
    }
    return false;
  };

  FB.recruitmentTerritory = function (state, realm, countyHostIndex) {
    const p = state.player;
    let counties = FB.realmTerritory(state, realm).slice();
    const included = Object.create(null), hostsByCounty = countyHostIndex || Object.create(null);
    for (const pid of counties) included[pid] = true;
    // Only a county outside the territory can add anything: look at no other.
    for (const site of FB.directSettlements(state, realm, function (pid) { return !included[pid]; })) {
      if (!included[site.provinceId]) { counties.push(site.provinceId); included[site.provinceId] = true; }
    }
    if (realm === 'player') {
      for (const pid of p.provs || []) if (!included[pid]) {
        counties.push(pid); included[pid] = true;
      }
      if (!counties.length && FB.station.isLanded(p, state)) counties.push(p.provinceId);
    }
    // This projection is synchronous: index once, discard before armies can move.
    for (const host of countyHostIndex ? [] : state.armies || []) {
      (hostsByCounty[host.at] || (hostsByCounty[host.at] = [])).push(host);
    }
    const eligible = [], blocked = [];
    let development = 0;
    for (const pid of counties) {
      if (FB.recruitmentCountyBlocked(state, realm, pid, hostsByCounty[pid] || [])) blocked.push(pid);
      else { eligible.push(pid); development += state.dev[pid] || 1; }
    }
    eligible.sort(function (a, b) {
      return (state.dev[b] || 1) - (state.dev[a] || 1) || (a < b ? -1 : a > b ? 1 : 0);
    });
    const home = realm === 'player' ? playerHome(state) : (state.realms[realm] || {}).capital;
    return { counties:counties, eligible:eligible, blocked:blocked, development:development,
      rally:eligible.indexOf(home) >= 0 ? home : eligible[0] || null };
  };

  /* ---------- raising & disbanding ---------- */

  /* One calculation feeds both the Deeds estimate and the actual host. A
     voluntary de-muster is a hard ceiling on the returning own troops: levy
     modifiers are applied before that ceiling, while hired companies and
     defensive allies still answer independently. The ordinary minimum muster
     may seed a fresh war, but never manufactures replacements after a
     voluntary de-muster. */
  function fullPlayerMusterPlan(state, planning) {
    const p = state.player, w = p.war;
    const military = state.military && state.military.player || w;
    const greatHost = FB.playerGreatHolyWarHostActive &&
      FB.playerGreatHolyWarHostActive(state);
    if (!planning && !w && !greatHost && !(FB.realmHasRebellion && FB.realmHasRebellion(state, 'player'))) return null;
    const territory = FB.recruitmentTerritory(state, 'player');
    if (!territory.rally) return {
      territory:territory, units:emptyUnitCounts(), allied:{ ally:null, men:0 },
      men:0, floor:B().armyMinMen || 40, limited:!!(military && military.musterPool),
      greatHost:greatHost, cohort:null
    };
    const cs = B().mercCompanySize || 150;
    const comp = FB.playerComposition(state);
    const units = emptyUnitCounts();
    for (const key of musteredClassIds()) {
      units[key] = Math.max(0, Math.round(Number(comp[key]) || 0));
    }
    units.mercs = (military && military.mercCos || 0) * cs;
    if (military && military.mass) units.levy = Math.round(units.levy * (B().massLevyMult || 1.35)); // the great levy
    /* a voluntary de-muster sent only part of the standing host home: the
       war's next muster fields no more of each own class than returned
       after campaign levy modifiers; hired companies and allied
       reinforcements are raised fresh unless that ally already withdrew */
    const limited = !!(military && military.musterPool);
    if (limited) {
      const pool = military.musterPool;
      for (const key of musteredClassIds()) {
        units[key] = Math.min(units[key], Math.max(0, Number(pool[key]) || 0));
      }
    }
    /* drilled replacement cohorts answer a fresh muster at no surcharge; a
       de-muster-capped muster leaves them waiting — those veterans already
       returned in the pool */
    const cohort = limited || !territory.rally ? null : cohortMusterAdditions(state, 'player', units.levy);
    if (cohort) {
      for (const key in cohort) {
        units[key] = (units[key] || 0) + cohort[key];
        units.levy -= cohort[key];
      }
    }
    const allied = w && w.defending && !w.alliedWithdrew && FB.alliedReinforcement
      ? FB.alliedReinforcement(state, 'player') : { ally: null, men: 0 };
    if (allied.men) units.levy += allied.men;
    let men = unitCountTotal(units);
    const floor = B().armyMinMen || 40;
    if (!limited && !territory.blocked.length && territory.rally && men < floor) { units.levy += floor - men; men = floor; }
    return {
      territory:territory, units:units, allied:allied, men:territory.rally ? men : 0, floor:floor,
      limited:limited, greatHost:greatHost, cohort:cohort
    };
  }

  // Apportion the existing realm rolls; choosing a smaller call never adds troops.
  function musterShare(units, count) {
    const total = unitCountTotal(units), out = emptyUnitCounts(), fractions = [];
    let assigned = 0;
    Object.keys(units).sort().forEach(function (key) {
      const exact = total ? units[key] * count / total : 0;
      out[key] = Math.floor(exact); assigned += out[key];
      fractions.push({ key:key, remainder:exact - out[key] });
    });
    fractions.sort(function (a, b) { return b.remainder - a.remainder || (a.key < b.key ? -1 : 1); });
    for (let i = 0; assigned < count && i < fractions.length; i++) {
      const key = fractions[i].key;
      if (out[key] < units[key]) { out[key]++; assigned++; }
    }
    return out;
  }
  function countyMusterRows(state, plan) {
    const remaining = copyUnitCounts(plan.units);
    remaining.mercs = 0;
    remaining.levy = Math.max(0, remaining.levy - plan.allied.men);
    let men = unitCountTotal(remaining);
    const rows = plan.territory.eligible.map(function (pid) {
      return { pid:pid, weight:Math.max(1, (state.dev[pid] || 1) *
        (FB.countyPopulationFactor ? FB.countyPopulationFactor(state, pid) : 1) *
        (FB.countySupportFactor ? FB.countySupportFactor(state, pid) : 1)) };
    });
    let weight = rows.reduce(function (sum, row) { return sum + row.weight; }, 0);
    rows.forEach(function (row, i) {
      row.maximum = i === rows.length - 1 ? men : Math.min(men, Math.floor(men * row.weight / weight));
      row.units = musterShare(remaining, row.maximum);
      Object.keys(remaining).forEach(function (key) { remaining[key] -= row.units[key] || 0; });
      men -= row.maximum; weight -= row.weight;
    });
    return rows;
  }
  function selectedMusterPlan(state, plan, selection, rally) {
    if (!plan) return null;
    if (rally === undefined) rally = state.player.musterRally;
    if (plan.territory.eligible.indexOf(rally) >= 0) plan.territory.rally = rally;
    const rows = countyMusterRows(state, plan);
    if (selection === undefined) selection = state.player.musterSelection;
    const units = emptyUnitCounts();
    units.mercs = plan.units.mercs || 0;
    units.levy = plan.allied.men;
    rows.forEach(function (row) {
      const value = selection ? Number(selection[row.pid]) : row.maximum;
      row.selected = selection ? FB.clamp(isFinite(value) ? Math.floor(value) : 0, 0, row.maximum) : row.maximum;
      const part = musterShare(row.units, row.selected);
      row.calledUnits = part;
      Object.keys(part).forEach(function (key) { units[key] = (units[key] || 0) + part[key]; });
    });
    plan.rows = rows; plan.units = units; plan.men = unitCountTotal(units);
    if (plan.cohort) Object.keys(plan.cohort).forEach(function (key) {
      plan.cohort[key] = Math.min(plan.cohort[key], units[key] || 0);
    });
    return plan;
  }
  function playerMusterPlan(state) {
    return selectedMusterPlan(state, fullPlayerMusterPlan(state));
  }
  // A call is a total deployment target, not a fresh copy of the rolls.
  // Reserve existing hosts' missing ranks too: casualties recover through
  // reinforcement, never through repeated fresh musters.
  function remainingMusterPlan(state, plan) {
    if (!plan) return null;
    const serving = emptyUnitCounts();
    let reserved = 0, alliedServing = 0;
    (state.armies || []).forEach(function (host) {
      if (host.realm !== 'player' || host.rebellionId) return;
      const units = host.units || { levy:Math.max(0, host.men - (host.mercs || 0)), mercs:host.mercs || 0 };
      Object.keys(serving).forEach(function (key) { serving[key] += units[key] || 0; });
      reserved += Math.max(host.men, host.size === undefined ? host.men : host.size);
      alliedServing += host.allied && host.allied.men || 0;
    });
    const room = Math.max(0, plan.men - reserved);
    Object.keys(plan.units).forEach(function (key) {
      plan.units[key] = Math.max(0, plan.units[key] - (serving[key] || 0));
    });
    if (unitCountTotal(plan.units) > room) plan.units = musterShare(plan.units, room);
    plan.men = unitCountTotal(plan.units);
    plan.allied = Object.assign({}, plan.allied, {
      men:Math.min(plan.units.levy, Math.max(0, plan.allied.men - alliedServing))
    });
    const remaining = copyUnitCounts(plan.units);
    remaining.mercs = 0; remaining.levy -= plan.allied.men;
    const targets = emptyUnitCounts();
    plan.rows.forEach(function (row) {
      Object.keys(targets).forEach(function (key) { targets[key] += row.calledUnits[key] || 0; });
    });
    plan.rows.forEach(function (row) {
      Object.keys(targets).forEach(function (key) {
        const target = row.calledUnits[key] || 0;
        const take = targets[key] ? Math.min(remaining[key], Math.floor(remaining[key] * target / targets[key])) : 0;
        row.calledUnits[key] = take;
        targets[key] -= target; remaining[key] -= take;
      });
      row.additional = unitCountTotal(row.calledUnits);
    });
    if (plan.cohort) Object.keys(plan.cohort).forEach(function (key) {
      plan.cohort[key] = Math.min(plan.cohort[key], plan.units[key] || 0);
    });
    return plan;
  }
  function musterHosts(state, plan, formation) {
    if (formation === undefined) formation = state.player.musterFormation;
    const warId = state.player.war ? state.player.war.id : (plan.greatHost ? 'holy' : null);
    function host(pid, units) {
      return { realm:'player', at:pid, from:pid, units:copyUnitCounts(units),
        men:unitCountTotal(units), size:unitCountTotal(units), supply:100,
        warId:warId, moveLeft:0, path:[], goal:null };
    }
    if (formation !== 'county') return plan.men ? [host(plan.territory.rally, plan.units)] : [];
    const hosts = plan.rows.map(function (row) { return host(row.pid, row.calledUnits); });
    const rally = hosts.filter(function (entry) { return entry.at === plan.territory.rally; })[0];
    if (rally) {
      rally.units.mercs = plan.units.mercs || 0;
      rally.units.levy += plan.allied.men;
      rally.men = rally.size = unitCountTotal(rally.units);
    }
    return hosts.filter(function (entry) { return entry.men > 0; });
  }
  FB.playerMusterSelectionQuote = function (state, selection, formation, rally) {
    if (!FB.station.mayCommand(state.player, state)) return null;
    const plan = remainingMusterPlan(state, selectedMusterPlan(state, fullPlayerMusterPlan(state, true), selection, rally));
    if (!plan) return null;
    const hosts = musterHosts(state, plan, formation);
    // Price the planned banners at their starting counties, including the
    // provisions pressure they create, without changing the live army list.
    const pricedState = Object.assign({}, state, {
      armies:(state.armies || []).concat(hosts)
    });
    let standing = 0, food = 0;
    const estimates = {}, batch = { prices:Object.create(null), baskets:Object.create(null) };
    hosts.forEach(function (host) {
      const upkeep = FB.hostFieldUpkeepParts ? FB.hostFieldUpkeepParts(pricedState, host, batch).total : FB.hostStandingUpkeepParts(host.units, 0).total;
      const provisions = host.at && FB.armyProvisionCommitment ? FB.armyProvisionCommitment(pricedState, host, 1) : 0;
      standing += upkeep; food += provisions;
      estimates[host.at] = { standing:upkeep, food:provisions };
    });
    const auto = FB.game.auto || {}, force = auto.forceSupplies === true;
    const valid = hosts.length > 0 && hosts.every(function (host) { return host.men >= plan.floor; });
    return { rows:plan.rows, men:plan.men, units:plan.units, rally:plan.territory.rally,
      minimum:plan.floor, days:FB.musterDelay(state, 'player'), valid:valid,
      canRaise:!!fullPlayerMusterPlan(state) && valid && !FB.musterDelay(state, 'player') && FB.governments.call(state, 'player', 'levy', 'mayCall', {}),
      standing:standing, food:food, total:standing + (force || auto.buySupplies === false ? 0 : food),
      forced:force, purchases:auto.buySupplies !== false, fixed:(plan.units.mercs || 0) + plan.allied.men,
      hosts:hosts.length, estimates:estimates, formation:(formation === undefined ? state.player.musterFormation : formation) === 'county' ? 'county' : 'gather' };
  };
  FB.savePlayerMusterSelection = function (state, selection, formation, rally) {
    const quote = FB.playerMusterSelectionQuote(state, selection, formation, rally);
    if (!quote) return false;
    const saved = {};
    quote.rows.forEach(function (row) { saved[row.pid] = row.selected; });
    state.player.musterSelection = saved;
    state.player.musterFormation = quote.formation;
    state.player.musterRally = quote.rally;
    return true;
  };

  FB.musterDelay = function (state, realm, detachment) {
    const down = ((detachment ? state.armyDetachmentDown : state.armyDown) || {})[realm];
    const days = detachment ? (B().detachmentRearmDays || 25) : (B().armyRearmDays || 60);
    return down === undefined ? 0 : Math.max(0, days - (state.turn - down));
  };

  FB.playerMusterPreview = function (state) {
    const plan = remainingMusterPlan(state, playerMusterPlan(state));
    if (!plan) return null;
    return {
      men:plan.men, minimum:plan.floor,
      canRaise:plan.men >= plan.floor && musterHosts(state, plan).every(function (host) { return host.men >= plan.floor; }) && !FB.musterDelay(state, 'player') && FB.governments.call(state, 'player', 'levy', 'mayCall', {}), limited:plan.limited,
      days:FB.musterDelay(state, 'player'), territory:plan.territory,
      units:copyUnitCounts(plan.units)
    };
  };

  FB.raisePlayerHost = function (state) {
    if (!FB.governments.call(state, 'player', 'levy', 'mayCall', {})) return null;
    if (!FB.station.mayCommand(state.player, state) &&
        !(FB.activeMilitaryCommand && FB.activeMilitaryCommand(state))) return null;
    FB.armiesEnsure(state);
    const p = state.player, w = p.war;
    const down = state.armyDown['player'];
    if (down !== undefined && state.turn - down < B().armyRearmDays) return null;
    const plan = remainingMusterPlan(state, playerMusterPlan(state));
    if (!plan || plan.men < plan.floor) return null;
    const raised = musterHosts(state, plan);
    if (!raised.length || raised.some(function (host) { return host.men < plan.floor; })) return null;
    // Keep returned-veteran ceilings for subsequent partial calls as well.
    if (plan.cohort) cohortConsumeReady(state, 'player', plan.cohort);
    const allied = plan.allied;
    const home = plan.territory.rally;
    const host = raised.filter(function (entry) { return entry.at === home; })[0] || raised[0];
    if (allied.men) host.allied = allied;
    raised.forEach(function (entry) { entry.id = FB.uid(); state.armies.push(entry); });
    if (w && FB.ensurePlayerWarFeedback) FB.ensurePlayerWarFeedback(state);
    if (host.warId === 'holy' && plan.greatHost && FB.greatHolyWarMarkMuster) {
      FB.greatHolyWarMarkMuster(state, 'player');
    }
    raised.forEach(function (entry) {
      FB.news(state, FB.msg('news.army.player_musters',
        '🚩 The host musters at {province} — {men} men take the field.',
        { province: provName(entry.at), men: entry.men }));
    });
    if (!p.flags.hostHintShown) {
      p.flags.hostHintShown = 1; // once per save: the host waits for hand-tapped orders
      if (FB.ui) FB.ui.toast('🚩 Your host has mustered — tap it on the map, then tap a province to march.');
    }
    requestMap();
    return host;
  };

  /* project works out the realm's muster. It is asked only once the realm may
     call its levy at all. */
  function raiseAIHost(state, rid, project) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return raiseAIHostUntimed(state, rid, project);
    const entry = timing.enter('Muster: raise host');
    try { return raiseAIHostUntimed(state, rid, project); }
    finally { timing.leave(entry); }
  }
  function raiseAIHostUntimed(state, rid, project) {
    if (!FB.governments.call(state, rid, 'levy', 'mayCall', {})) return null;
    const r = state.realms[rid];
    if (!r || !r.alive) return null;
    const projection = project ? project() : null;
    const territory = projection ? projection.territory : FB.recruitmentTerritory(state, rid);
    if (!territory.rally) {
      if (FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Muster raise rejected: no rally county');
      return null;
    }
    let men = projection ? projection.capacity : FB.aiBaseHost(state, rid, territory);
    let defending = !!(state.player.war && !state.player.war.defending && state.player.war.enemy === rid);
    if (projection && projection.defending !== undefined) defending = projection.defending;
    else if (!defending) {
      for (const id in state.realms) {
        const attacker = state.realms[id];
        if (attacker && attacker.alive && attacker.war && attacker.war.enemy === rid) {
          defending = true; break;
        }
      }
    }
    const allied = !FB.greatHolyWarCamp(state, rid) && defending && FB.alliedReinforcement
      ? FB.alliedReinforcement(state, rid) : { ally: null, men: 0 };
    men += allied.men;
    if (men < (B().armyMinMen || 40)) {
      if (FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Muster raise rejected: too few men');
      return null;
    }
    const f = aiFracs(state, rid);
    const base = men - allied.men;
    const units = emptyUnitCounts();
    let professional = 0;
    for (const id in f) {
      units[id] = Math.round(base * f[id]);
      professional += units[id];
    }
    units.levy = base - professional + allied.men;
    /* drilled replacement cohorts answer the fresh muster too */
    const cohort = cohortMusterAdditions(state, rid, Math.max(0, units.levy - allied.men));
    let cohortMen = 0;
    for (const classId in cohort) {
      units[classId] = (units[classId] || 0) + cohort[classId];
      cohortMen += cohort[classId];
    }
    if (cohortMen) units.levy -= cohortMen;
    // Active unit special buildings send their few men on top of the levy.
    for (const row of FB.buildingSpecialUnits ? FB.buildingSpecialUnits(state, rid) : []) {
      if (!Object.prototype.hasOwnProperty.call(units, row.unitClass)) continue;
      units[row.unitClass] += row.men;
      men += row.men;
    }
    const policy = projection && (projection.getPolicy ? projection.getPolicy() : projection.policy);
    const candidate = { id:'muster:' + rid, realm:rid, at:territory.rally, men:men, units:units, supply:100 };
    let fallback = false;
    if (FB.treasuryApproveHost && !FB.treasuryApproveHost(state, candidate, policy, false, 'muster')) {
      if (!defending && FB.greatHolyWarCamp(state, rid) !== 'defenders') return null;
      // Bounded halving finds a supportable levy defense without consuming
      // drilled professionals, issuing free coin, or changing rearm delays.
      candidate.units = emptyUnitCounts(); fallback = true;
      let accepted = false;
      for (let attempt = 0; attempt < 12; attempt++) {
        candidate.men = attempt === 11 ? (B().armyMinMen || 40) :
          Math.max(B().armyMinMen || 40, Math.floor(candidate.men / 2));
        candidate.units.levy = candidate.men;
        if (FB.treasuryApproveHost(state, candidate, policy, true, 'muster')) { accepted = true; break; }
        if (candidate.men === (B().armyMinMen || 40)) break;
      }
      if (!accepted) return null;
      men = candidate.men;
      for (const key in units) units[key] = candidate.units[key] || 0;
      if (FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Muster affordable levy defenses');
    }
    if (cohortMen && !fallback) cohortConsumeReady(state, rid, cohort);
    const host = { id: FB.uid(), realm: rid, men: men, size: men, units: units,
      warId:FB.realmWars(state, rid).length ? FB.realmWars(state, rid)[0].id :
        (FB.greatHolyWarCamp(state, rid) ? 'holy' : null),
      at: territory.rally, from: territory.rally, moveLeft: 0, path: [], goal: null };
    if (allied.men && !fallback) host.allied = allied;
    state.armies.push(host);
    if (host.warId === 'holy' && FB.greatHolyWarMarkMuster) {
      FB.greatHolyWarMarkMuster(state, rid);
    }
    if (state.player.war && state.player.war.enemy === rid) {
      FB.news(state, FB.msg('news.army.enemy_musters',
        '🚩 {realm} takes the field — some {men} spears against you.',
        { realm: FB.realmNameParam(state, r), men: men }));
    }
    requestMap();
    return host;
  }

  function disband(state, army) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return disbandUntimed(state, army);
    const entry = timing.enter('Muster: disband host');
    try { return disbandUntimed(state, army); }
    finally { timing.leave(entry); }
  }
  function disbandUntimed(state, army) {
    if (state.armies.indexOf(army) >= 0 && FB.mobileHostDisband) FB.mobileHostDisband(state, army);
    const i = state.armies.indexOf(army);
    if (i >= 0) state.armies.splice(i, 1);
    if (selId === army.id) selId = null;
    requestMap();
  }
  FB.disbandArmy = function (state, army) { disband(state, army); };

  /* ---------- voluntary de-muster ----------
     The player may send a standing host home mid-war. Only part of it
     returns to the muster rolls, by where it stands: everything on the
     player's own county, a share elsewhere in the player's sovereign
     realm, nothing on foreign soil (balance.armyDemusterKeepOwn/Realm/
     Other). The returned men are kept on the war as musterPool and cap
     the war's next muster (see FB.raisePlayerHost), and the de-muster
     starts the same rearm wait as a shattering — so a beaten player
     cannot de-muster and immediately re-raise a full levy. Great-holy-
     war hosts are vow-bound: the deed never offers this for them. */

  /* the kept share and a location label at the host's current province */
  function demusterTerms(state, host) {
    const p = state.player, bal = B(), at = host.at;
    const own = (p.provs && p.provs.indexOf(at) >= 0) ||
      (state.holder && state.holder[at] === 'player');
    if (own) {
      return { where: 'own',
        frac: bal.armyDemusterKeepOwn === undefined ? 1 : bal.armyDemusterKeepOwn };
    }
    const rid = FB.playerRealmId(state);
    if (rid && state.owner[at] === rid) {
      return { where: 'realm',
        frac: bal.armyDemusterKeepRealm === undefined ? 0.5 : bal.armyDemusterKeepRealm };
    }
    return { where: 'other',
      frac: bal.armyDemusterKeepOther === undefined ? 0 : bal.armyDemusterKeepOther };
  }

  /* the composition that would return home: own classes scaled by the
     kept share — allied spears and hired companies are not preserved */
  function demusterPool(host, frac) {
    const u = FB.hostUnits(host);
    const allied = (host.allied && host.allied.men) || 0;
    const pool = {};
    const levy = FB.unitRoleClass('levy_infantry');
    for (const key of musteredClassIds()) {
      pool[key] = Math.max(0, Math.round(
        (key === levy ? u[key] - allied : u[key]) * frac));
    }
    return pool;
  }

  /* preview for the deed description: { where, frac, men } at the host's
     current location — null while no ordinary-war host stands */
  FB.demusterPreview = function (state) {
    if (!state.player.war) return null;
    const host = FB.playerHost(state);
    if (!host) return null;
    const t = demusterTerms(state, host);
    const pool = demusterPool(host, t.frac);
    return { where: t.where, frac: t.frac, men: unitCountTotal(pool) };
  };

  FB.demusterPlayerHost = function (state) {
    const w = state.player.war;
    const host = FB.playerHost(state);
    if (!w || !host) return false;
    const t = demusterTerms(state, host);
    const pool = demusterPool(host, t.frac);
    w.musterPool = pool;
    state.armyDown['player'] = state.turn; // the same rearm wait as a shattering
    const at = host.at;
    disband(state, host);
    FB.news(state, FB.msg('news.army.demusters',
      '🏳 The host de-musters at {province} — {men} men return to the muster rolls.',
      { province: provName(at), men: unitCountTotal(pool) }));
    return true;
  };

  /* ---------- splitting & merging (docs/designs/war.md) ----------
     A host standing still may divide: the detachment takes a men-share of
     every class (largest-remainder, deterministic) and of the carried
     supply, and stands beside the main body under its own orders. Two
     friendly hosts of one realm sharing a province may merge back into one.
     Splitting conserves men: nothing is mustered or sent home. */

  /* carve targetMen out of the host as a new detachment record; the caller
     checks the minimum-men rule first */
  function splitOffHost(state, host, targetMen) {
    const units = FB.hostUnits(host);
    const beforeMen = host.men;
    const beforeSize = host.size === undefined ? beforeMen : host.size;
    const ratio = targetMen / beforeMen;
    const part = emptyUnitCounts();
    let taken = 0;
    const remainders = [];
    for (const key of FB.unitClassIds()) {
      const exact = (units[key] || 0) * ratio;
      const base = Math.min(units[key] || 0, Math.floor(exact));
      part[key] = base;
      taken += base;
      remainders.push({ key:key, frac:exact - base });
    }
    remainders.sort(function (x, y) {
      return y.frac - x.frac || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0);
    });
    let changed = true;
    while (taken < targetMen && changed) {
      changed = false;
      for (const entry of remainders) {
        if (taken >= targetMen) break;
        if (part[entry.key] < (units[entry.key] || 0)) {
          part[entry.key]++;
          taken++;
          changed = true;
        }
      }
    }
    for (const key of FB.unitClassIds()) units[key] -= part[key];
    const detachmentSize = Math.max(targetMen, Math.round(beforeSize * ratio));
    const detachmentSupply = Math.round(FB.hostSupply(host) * ratio);
    host.men = beforeMen - targetMen;
    host.size = Math.max(host.men, beforeSize - detachmentSize);
    host.supply = FB.clamp(FB.hostSupply(host) - detachmentSupply, 0, 100);
    const detachment = {
      id: FB.uid(), realm: host.realm, men: targetMen, size: detachmentSize,
      warId:host.warId || null,
      units: part, at: host.at, from: host.at, moveLeft: 0, path: [],
      goal: null, supply: detachmentSupply
    };
    /* allied spears and the enemy of a hunt stay with the main body */
    state.armies.push(detachment);
    requestMap();
    return detachment;
  }

  FB.splitHostStatus = function (state, host) {
    const min = B().armyMinMen || 40;
    const none = { ok:false, targetMen:0, reason:'' };
    if (!host || host.realm !== 'player') return none;
    if (host.moveLeft > 0 || (host.path && host.path.length)) {
      none.reason = FB.T('A host on the march must halt before it divides.');
      return none;
    }
    if (host.men < min * 2) {
      none.reason = FB.T('The host is too small to divide — each part must field at least {men} men.', {
        men: min
      });
      return none;
    }
    return { ok:true, targetMen:Math.round(host.men / 2), reason:'' };
  };

  /* the player order on the selected host card: split off half the host */
  FB.splitHost = function (state, host) {
    const status = FB.splitHostStatus(state, host);
    if (!status.ok) return null;
    const detachment = splitOffHost(state, host, status.targetMen);
    /* a fresh detachment stands until ordered — the automated stances never
       claim a host the player has not steered */
    detachment.holdManual = 1;
    FB.news(state, FB.msg('news.army.host_splits',
      '⚔ The host divides at {province} — {men} men under a second banner.',
      { province: provName(host.at), men: detachment.men }));
    return detachment;
  };

  /* the largest other host of the same realm standing with this one (both
     halted) — the merge partner the host card offers */
  FB.mergeableHost = function (state, host) {
    if (!host) return null;
    let best = null;
    for (const a of state.armies || []) {
      if (a === host || a.realm !== host.realm || a.at !== host.at) continue;
      if (a.moveLeft > 0 || (a.path && a.path.length)) continue;
      if (!best || a.men > best.men) best = a;
    }
    return best;
  };

  FB.mergeHosts = function (state, host, other) {
    if (!host || !other || host === other ||
        host.realm !== other.realm || host.at !== other.at) return null;
    const survivor = other.men > host.men ? other : host;
    const gone = survivor === host ? other : host;
    const survivorMen = survivor.men, goneMen = gone.men;
    const units = FB.hostUnits(survivor);
    const goneUnits = FB.hostUnits(gone);
    for (const key of FB.unitClassIds()) {
      units[key] = (units[key] || 0) + (goneUnits[key] || 0);
    }
    survivor.men = survivorMen + goneMen;
    survivor.size = Math.max(survivor.men,
      (survivor.size === undefined ? survivorMen : survivor.size) +
      (gone.size === undefined ? goneMen : gone.size));
    /* the carried supply stocks pool */
    survivor.supply = FB.clamp(Math.round(
      (FB.hostSupply(survivor) * survivorMen +
        FB.hostSupply(gone) * goneMen) / Math.max(1, survivor.men)), 0, 100);
    if (gone.allied && gone.allied.men) {
      if (survivor.allied && survivor.allied.ally === gone.allied.ally) {
        survivor.allied.men += gone.allied.men;
      } else if (!survivor.allied) {
        survivor.allied = gone.allied;
      }
    }
    disband(state, gone);
    if (selId === gone.id) selId = survivor.id;
    if (survivor.realm === 'player') {
      FB.news(state, FB.msg('news.army.hosts_merge',
        '⚔ The banners join at {province} — one host of {men} men.',
        { province: provName(survivor.at), men: survivor.men }));
    }
    requestMap();
    return survivor;
  };

  /* ---------- pathing (BFS over province adjacency) ----------
     Returns the route excluding the start, including the goal; null when
     unreachable. */
  FB.findPath = function (fromPid, toPid) {
    if (fromPid === toPid) return [];
    const adj = FB.world.adj;
    const prev = {}; prev[fromPid] = fromPid;
    const q = [fromPid];
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi];
      for (const nb in (adj[cur] || {})) {
        if (prev[nb] !== undefined) continue;
        prev[nb] = cur;
        if (nb === toPid) {
          const path = [toPid];
          let c = toPid;
          while (c !== fromPid) { c = prev[c]; if (c !== fromPid) path.unshift(c); }
          return path;
        }
        q.push(nb);
      }
    }
    return null;
  };

  function campaignMarchSpeed(state, realmId, army) {
    return realmId === 'player' && (!army || army.warId === 'holy') && FB.campaignHostModBonus
      ? FB.campaignHostModBonus(state, 'marchSpeed') : 0;
  }

  FB.armyMarchDays = function (state, realmId, army) {
    const base = FB.techArmyMarchDays
      ? FB.techArmyMarchDays(state, realmId) : B().armyMarchDays;
    const speed = campaignMarchSpeed(state, realmId, army);
    return Math.max(1, Math.round(base / Math.max(0.05, 1 + speed)));
  };

  /* Future fleets can replace this seam without changing route or leg
     consumers. For now, national technology supplies transport capacity. */
  FB.armySeaTransportCapacity = function (state, realmId, fromPid, toPid) {
    return FB.techSeaTransportCapacity
      ? FB.techSeaTransportCapacity(state, realmId)
      : Math.max(1, Math.round(Number(B().armySeaTransportBase) || 250));
  };

  /* Leg-quote constants that stay fixed for a whole route search: march
     days, transport capacity and the sea/campaign speeds depend only on the
     realm's technology and modifiers, and the host's headcount cannot change
     mid-search either. A pathfind quotes thousands of edges, so these are
     computed once per search instead of once per edge (the fromPid/toPid
     seam of FB.armySeaTransportCapacity stays national — constant per
     route — until future fleets need it otherwise). */
  /* An AI host weighs a land leg's days by this season's supply weight where
     it leads (FB.weatherSupplyWeightAt), so of two routes it takes the one
     through milder weather. balance.aiWeatherRouteWeight scales the weight;
     the player's hosts and hosts the player commands route by days alone. */
  function aiRouteWeight(state, army) {
    if (!army || army.realm === 'player' || !FB.weatherSupplyWeightAt) return 0;
    const weight = Number(FB.balanceFor
      ? FB.balanceFor(state, army.realm, 'aiWeatherRouteWeight') : B().aiWeatherRouteWeight);
    if (!(isFinite(weight) && weight > 0)) return 0;
    return FB.playerControlsHost && FB.playerControlsHost(state, army) ? 0 : weight;
  }

  function legQuoteMemo(state, army) {
    return {
      state: state,
      routeWeight: aiRouteWeight(state, army),
      crossings: B().armySeaCrossings || {},
      hostMen: Math.max(0, Math.round(Number(army && army.men) || 0)),
      landDays: FB.armyMarchDays(state, army.realm, army),
      nationalCapacity: Math.max(1, Math.round(Number(
        FB.armySeaTransportCapacity(state, army.realm, null, null)) || 1)),
      seaSpeed: FB.techBonus ? FB.techBonus(state, 'seaMovement', army.realm) : 0,
      campaignSpeed: campaignMarchSpeed(state, army.realm, army)
    };
  }

  /* This season's expected weather in a county as a route search reads it:
     [march factor, supply weight]. Several legs lead into one county, and
     all hosts ask during the orders phase, in which no day passes, so that
     phase shares one table; any other search keeps its own. */
  function legWeather(memo, pid) {
    const shared = orderQueries && orderQueries.state === memo.state ? orderQueries : memo;
    const table = shared.legWeather || (shared.legWeather = Object.create(null));
    const date = memo.state && memo.state.date;
    return table[pid] || (table[pid] = [expectedMarchFactor(memo.state, pid),
      date && FB.weatherSupplyWeightAt ? FB.weatherSupplyWeightAt(memo.state, pid, date.year, date.season) : 1]);
  }

  function quoteFromMemo(memo, fromPid, toPid) {
    const timing = FB.game && FB.game._fastForwardTiming;
    const crossingClass = FB.waterCrossing
      ? FB.waterCrossing(fromPid, toPid) : null;
    if (!crossingClass) {
      const land = memo.landQuotes || (memo.landQuotes = Object.create(null));
      const routeKey = fromPid + '|' + toPid;
      if (land[routeKey]) {
        if (timing) timing.count('Paths: land quote cache hits');
        return land[routeKey];
      }
      if (timing) timing.count('Paths: land quotes built');
      /* land legs pay the destination's terrain and its expected weather:
         the day-weighted route search then detours around mountains, mires
         and mud on its own. Sea legs keep their crossing-class clock.
         totalDays is what to expect; clockDays is the same leg in ordinary
         weather, the clock a host starts it with (march). */
      const weather = legWeather(memo, toPid);
      const terrain = terrainMarchFactor(terrainOf(toPid));
      const units = FB.landRouteUnits(fromPid,toPid);
      const landDays = Math.max(1, Math.round(memo.landDays * terrain * weather[0] * units));
      const clockDays = Math.max(1, Math.round(memo.landDays * terrain * units));
      /* The search orders routes by cost in hundredths of a day; an AI
         host's land leg adds its weather's supply weight there. */
      let cost = landDays * 100;
      if (memo.routeWeight > 0 && memo.state && memo.state.date) {
        cost = Math.max(1, Math.round(cost * Math.max(0.1, 1 + memo.routeWeight * (weather[1] - 1))));
      }
      return land[routeKey] = {
        cost:cost,
        water:false,
        crossingClass:null,
        hostMen:memo.hostMen,
        nationalCapacity:null,
        effectiveCapacity:null,
        cycles:1,
        cycleDays:landDays,
        clockDays:clockDays,
        totalDays:landDays
      };
    }
    if (timing) timing.count('Paths: water quotes built');
    const crossing = memo.crossings[crossingClass] || memo.crossings.narrow ||
      { cycleDays:2, capacityMult:2 };
    const effectiveCapacity = Math.max(1, Math.round(memo.nationalCapacity *
      Math.max(0.01, Number(crossing.capacityMult) || 1)));
    const cycles = Math.max(1, Math.ceil(memo.hostMen / effectiveCapacity));
    const cycleDays = Math.max(1, Math.round(
      Math.max(1, Number(crossing.cycleDays) || 1) *
      Math.max(0.05, 1 - memo.seaSpeed) /
      Math.max(0.05, 1 + memo.campaignSpeed)));
    return {
      cost:cycles * cycleDays * 100,
      water:true,
      crossingClass:crossingClass,
      hostMen:memo.hostMen,
      nationalCapacity:memo.nationalCapacity,
      effectiveCapacity:effectiveCapacity,
      cycles:cycles,
      cycleDays:cycleDays,
      clockDays:cycles * cycleDays,
      totalDays:cycles * cycleDays
    };
  }

  FB.armyLegQuote = function (state, army, fromPid, toPid) {
    return quoteFromMemo(legQuoteMemo(state, army), fromPid, toPid);
  };

  /* The days this season's expected weather adds to a route, counted leg by
     leg against the same leg in ordinary weather (the same rounding); a sea
     leg adds none. 0 on a route through counties without weather, and below
     0 where clear days are expected to save time. */
  function routeWeatherDays(memo, fromPid, path) {
    let extra = 0, from = fromPid;
    for (let i = 0; i < path.length; i++) {
      const quote = quoteFromMemo(memo, from, path[i]);
      extra += quote.totalDays - quote.clockDays;
      from = path[i];
    }
    return extra;
  }

  function pathCompare(a, b) {
    const length = Math.min(a.length, b.length);
    for (let i = 0; i < length; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return a.length - b.length;
  }

  function routePath(node) {
    if (node.path) return node.path;
    const path = new Array(node.legs);
    let current = node;
    for (let i = path.length - 1; i >= 0; i--) {
      path[i] = current.pid;
      current = current.parent;
    }
    node.path = path;
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing) timing.count('Paths: path arrays materialized');
    return path;
  }

  function routeTieCompare(a, b) {
    // Walk equal-depth predecessors backwards; the earliest difference wins.
    // Shared ancestors terminate the walk without copying either route.
    let order = 0;
    while (a !== b && a.legs) {
      if (!a.parent || !b.parent) {
        return pathCompare(routePath(a), routePath(b)) || order;
      }
      if (a.pid < b.pid) order = -1;
      else if (a.pid > b.pid) order = 1;
      a = a.parent; b = b.parent;
    }
    return order;
  }

  /* A route search node's cost: hundredths of a day weighted for an AI
     host's weather (quoteFromMemo), or plain days in a search without it. */
  function routeCost(node) {
    return node.cost === undefined ? node.totalDays : node.cost;
  }

  function routeCompare(a, b) {
    const order = routeCost(a) - routeCost(b) || a.legs - b.legs;
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing) timing.count('Paths: route comparisons');
    if (order) return order;
    if (!timing) return routeTieCompare(a, b);
    timing.count('Paths: tie comparisons');
    timing.count('Paths: tie chain legs', a.legs + b.legs);
    return routeTieCompare(a, b);
  }

  function frontierPush(frontier, item) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing) timing.count('Paths: heap pushes');
    let index = frontier.length;
    frontier.push(item);
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (routeCompare(frontier[parent], item) <= 0) break;
      frontier[index] = frontier[parent];
      index = parent;
    }
    frontier[index] = item;
  }

  function frontierPop(frontier) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing) timing.count('Paths: heap pops');
    if (!frontier.length) return null;
    const first = frontier[0];
    const last = frontier.pop();
    if (!frontier.length) return first;
    let index = 0;
    while (true) {
      const left = index * 2 + 1, right = left + 1;
      if (left >= frontier.length) break;
      let child = left;
      if (right < frontier.length &&
          routeCompare(frontier[right], frontier[left]) < 0) child = right;
      if (routeCompare(last, frontier[child]) <= 0) break;
      frontier[index] = frontier[child];
      index = child;
    }
    frontier[index] = last;
    return first;
  }

  /* Per-world path caches: the adjacency graph never changes after world
     build, so the sorted neighbor lists the search walks and the
     reachability components that short-circuit impossible routes are built
     once and keyed on the world object itself (a new game replaces
     FB.world, which rebuilds both). */
  let pathCacheWorld = null;
  const pathCacheSorted = {};
  let pathCacheComp = null;
  function sortedNeighbors(adj, pid) {
    let list = pathCacheSorted[pid];
    if (!list) {
      list = Object.keys(adj[pid] || {}).sort();
      pathCacheSorted[pid] = list;
    }
    return list;
  }
  function pathComponents() {
    if (pathCacheWorld === FB.world && pathCacheComp) return pathCacheComp;
    pathCacheWorld = FB.world;
    for (const pid in pathCacheSorted) delete pathCacheSorted[pid];
    const adj = (FB.world && FB.world.adj) || {};
    /* Components over the symmetrized graph: no leg is ever blocked, so
       provinces in different components can never reach each other and the
       search below can be skipped outright (a same-component pair still
       runs the full search — the component map only ever vetoes). */
    const undirected = {};
    for (const pid in adj) {
      for (const nb in adj[pid]) {
        (undirected[pid] = undirected[pid] || {})[nb] = 1;
        (undirected[nb] = undirected[nb] || {})[pid] = 1;
      }
    }
    const comp = {};
    let label = 0;
    for (const pid in undirected) {
      if (comp[pid] !== undefined) continue;
      const stack = [pid];
      comp[pid] = label;
      while (stack.length) {
        const cur = stack.pop();
        for (const nb in undirected[cur]) {
          if (comp[nb] !== undefined) continue;
          comp[nb] = label;
          stack.push(nb);
        }
      }
      label++;
    }
    pathCacheComp = comp;
    return comp;
  }

  function findArmyPathFrom(state, army, fromPid, toPid, memo) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing) timing.count('Paths: requests');
    const queries = orderQueries && orderQueries.state === state ? orderQueries : null;
    if (!queries) return searchArmyPathFrom(state, army, fromPid, toPid, memo);
    let routes = queries.routes.get(army);
    if (!routes) { routes = Object.create(null); queries.routes.set(army, routes); }
    const key = JSON.stringify([fromPid, toPid, army.from, army.realm, army.warId, army.men]);
    if (!Object.prototype.hasOwnProperty.call(routes, key)) {
      routes[key] = searchArmyPathFrom(state, army, fromPid, toPid, memo);
    } else if (timing) timing.count('Paths: order cache hits');
    return routes[key];
  }

  function searchArmyPathFrom(state, army, fromPid, toPid, memo) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return searchArmyPathFromUntimed(state, army, fromPid, toPid, memo);
    const entry = timing.enter('Army operation: path search');
    if (timing.repeat) timing.repeat('Paths: endpoint pair', JSON.stringify([fromPid, toPid]), state.turn);
    try {
      const result = searchArmyPathFromUntimed(state, army, fromPid, toPid, memo);
      timing.count(result ? 'Paths: found' : 'Paths: failed');
      if (result) timing.count('Paths: returned legs', result.path.length);
      return result;
    }
    finally { timing.leave(entry); }
  }
  function searchArmyPathFromUntimed(state, army, fromPid, toPid, memo) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!FB.world || !FB.world.adj || !FB.world.adj[fromPid] ||
        !FB.world.adj[toPid]) return null;
    if (fromPid === toPid) return { path:[], totalDays:0, waterLegs:0 };
    const comp = pathComponents();
    if (comp[fromPid] !== comp[toPid]) return null;
    memo = memo || legQuoteMemo(state, army);
    // Fort control is constant during a synchronous search, including fallback.
    let blockedForts = Object.create(null);
    let fortRelations = { friendly:Object.create(null), hostile:Object.create(null) };
    if (orderQueries && orderQueries.state === state) {
      let hostForts = orderQueries.forts.get(army);
      if (!hostForts) { hostForts = Object.create(null); orderQueries.forts.set(army, hostForts); }
      const fortKey = JSON.stringify([army.realm, army.warId, army.from, army.at, army.men, army.rebellionId]);
      blockedForts = hostForts[fortKey] || (hostForts[fortKey] = Object.create(null));
      // Controller relations depend on realm, not the host's route or strength.
      // The orders phase ends before movement, combat or occupation changes.
      fortRelations = orderQueries.fortRelations[army.realm] ||
        (orderQueries.fortRelations[army.realm] = fortRelations);
    }
    function fortBlocks(pid) {
      if (blockedForts[pid] === undefined) {
        blockedForts[pid] = !!(FB.fortBlocksArmy && FB.fortBlocksArmy(state, pid, army, fortRelations));
      } else if (timing) timing.count('Paths: fort cache hits');
      return blockedForts[pid];
    }
    const adj = FB.world.adj;
    const start = {
      pid:fromPid, path:[], totalDays:0, cost:0, legs:0, waterLegs:0
    };
    const frontier = [], best = {}, blocked = [], settled = Object.create(null);
    best[fromPid] = start;
    frontierPush(frontier, start);
    while (frontier.length) {
      const current = frontierPop(frontier);
      if (timing) timing.count('Paths: frontier pops');
      if (best[current.pid] !== current) { if (timing) timing.count('Paths: primary stale pops'); continue; }
      settled[current.pid] = true;
      if (current.pid === toPid) {
        const around = [];
        for (let blockedIndex = 0; blockedIndex < blocked.length; blockedIndex++) {
          const blockedPid = blocked[blockedIndex].blockedByFort;
          if (around.indexOf(blockedPid) < 0) around.push(blockedPid);
        }
        const reached = {
          path:routePath(current),
          totalDays:current.totalDays,
          waterLegs:current.waterLegs
        };
        if (fortBlocks(toPid)) {
          reached.blockedByFort = toPid;
        } else if (around.length) {
          reached.routedAroundForts = around;
        }
        return reached;
      }
      const neighbors = sortedNeighbors(adj, current.pid);
      if (timing) timing.count('Paths: neighbor edges', neighbors.length);
      for (let i = 0; i < neighbors.length; i++) {
        const neighbor = neighbors[i];
        // Every leg costs at least one day. A settled route cannot improve
        // through a later popped node, including its leg and county tie-breaks.
        if (settled[neighbor]) {
          if (timing) timing.count('Paths: settled edges skipped');
          continue;
        }
        /* Wastelands are impassable scenery: never a route leg. The flag is
           read live so a county converted to real land during play (wasteland
           materialization) becomes passable without rebuilding the per-world
           path caches. */
        const neighborPr = FB.world.byId[neighbor];
        if (neighborPr && neighborPr.wasteland) continue;
        /* A host already pinned inside a hostile fortified county may leave
           only by its arrival edge or directly into friendly-controlled
           ground. Once clear, ordinary routing resumes. */
        if (current.pid === fromPid && fortBlocks(fromPid) &&
            neighbor !== army.from &&
            !(FB.armyFriendlyProvince &&
              FB.armyFriendlyProvince(state, army, neighbor))) continue;
        const quote = quoteFromMemo(memo, current.pid, neighbor);
        const totalDays = current.totalDays + quote.totalDays, legs = current.legs + 1;
        const cost = current.cost + quote.cost;
        const blockedNeighbor = neighbor !== toPid && fortBlocks(neighbor);
        const previous = best[neighbor];
        // Strictly worse costs cannot win the lexicographic path tie-break.
        // Fort candidates still enter the original fallback bookkeeping.
        if (!blockedNeighbor && previous && (cost > previous.cost ||
            (cost === previous.cost && legs > previous.legs))) {
          if (timing) timing.count('Paths: dominated allocations skipped');
          continue;
        }
        const candidate = {
          pid:neighbor,
          parent:current, path:null,
          totalDays:totalDays,
          cost:cost,
          legs:legs,
          waterLegs:current.waterLegs + (quote.water ? 1 : 0)
        };
        /* A hostile fort is a legal destination but never an intermediate
           node. Remember the best encountered obstacle so a route with no
           bypass ends at the fort instead of pretending no march is
           possible. */
        if (blockedNeighbor) {
          candidate.blockedByFort = neighbor;
          blocked.push(candidate);
          continue;
        }
        if (!best[neighbor] || routeCompare(candidate, best[neighbor]) < 0) {
          best[neighbor] = candidate;
          frontierPush(frontier, candidate);
        }
      }
    }
    /* No legal bypass reached the requested province. Walk the unrestricted
       graph once to find the first fort on the shortest route to that actual
       destination; choosing the nearest encountered dead-end fort could send
       an order away from its intended road. The returned route still ends at
       the first strongpoint and never carries the host through it. */
    if (blocked.length) {
      const fallbackEntry = timing && timing.enter('Paths: fort fallback');
      try {
      const virtualStart = {
        pid:fromPid, path:[], totalDays:0, cost:0, legs:0, waterLegs:0,
        firstFort:null, firstFortLength:0, firstFortDays:0,
        firstFortWaterLegs:0
      };
      const virtualFrontier = [], virtualBest = {}, virtualSettled = Object.create(null);
      virtualBest[fromPid] = virtualStart;
      frontierPush(virtualFrontier, virtualStart);
      while (virtualFrontier.length) {
        const current = frontierPop(virtualFrontier);
        if (timing) timing.count('Paths: fallback frontier pops');
        if (virtualBest[current.pid] !== current) { if (timing) timing.count('Paths: fallback stale pops'); continue; }
        virtualSettled[current.pid] = true;
        if (current.pid === toPid) {
          if (!current.firstFort) return null;
          return {
            path:routePath(current).slice(0, current.firstFortLength),
            totalDays:current.firstFortDays,
            waterLegs:current.firstFortWaterLegs,
            blockedByFort:current.firstFort
          };
        }
        const neighbors = sortedNeighbors(adj, current.pid);
        if (timing) timing.count('Paths: fallback neighbor edges', neighbors.length);
        for (let i = 0; i < neighbors.length; i++) {
          const neighbor = neighbors[i];
          if (virtualSettled[neighbor]) {
            if (timing) timing.count('Paths: fallback settled edges skipped');
            continue;
          }
          if (current.pid === fromPid && fortBlocks(fromPid) &&
              neighbor !== army.from &&
              !(FB.armyFriendlyProvince &&
                FB.armyFriendlyProvince(state, army, neighbor))) continue;
          const quote = quoteFromMemo(memo, current.pid, neighbor);
          const totalDays = current.totalDays + quote.totalDays, legs = current.legs + 1;
          const cost = current.cost + quote.cost;
          const previous = virtualBest[neighbor];
          if (previous && (cost > previous.cost ||
              (cost === previous.cost && legs > previous.legs))) {
            if (timing) timing.count('Paths: fallback dominated allocations skipped');
            continue;
          }
          const candidate = {
            pid:neighbor,
            parent:current, path:null,
            totalDays:totalDays,
            cost:cost,
            legs:legs,
            waterLegs:current.waterLegs + (quote.water ? 1 : 0),
            firstFort:current.firstFort,
            firstFortLength:current.firstFortLength,
            firstFortDays:current.firstFortDays,
            firstFortWaterLegs:current.firstFortWaterLegs
          };
          if (!candidate.firstFort && fortBlocks(neighbor)) {
            candidate.firstFort = neighbor;
            candidate.firstFortLength = candidate.legs;
            candidate.firstFortDays = candidate.totalDays;
            candidate.firstFortWaterLegs = candidate.waterLegs;
          }
          if (!virtualBest[neighbor] ||
              routeCompare(candidate, virtualBest[neighbor]) < 0) {
            virtualBest[neighbor] = candidate;
            frontierPush(virtualFrontier, candidate);
          }
        }
      }
      } finally { if (timing) timing.leave(fallbackEntry); }
    }
    return null;
  }

  /* Reachability checks can reuse a march already in progress. Validate every
     live edge and fort; this proves access only, never replaces a new route quote. */
  FB.armyHasRouteTo = function (state, army, pid) {
    const path = army && army.path, world = FB.world;
    if (!world || !world.adj || !path || !path.length ||
        army.goal !== pid || path[path.length - 1] !== pid) return false;
    let from = army.at;
    for (let i = 0; i < path.length; i++) {
      const next = path[i], province = world.byId[next];
      if (!world.adj[from] || !world.adj[from][next] || !province || province.wasteland ||
          (FB.fortBlocksArmy && FB.fortBlocksArmy(state, next, army))) return false;
      if (i === 0 && FB.fortBlocksArmy && FB.fortBlocksArmy(state, from, army) &&
          next !== army.from && !FB.armyFriendlyProvince(state, army, next)) return false;
      from = next;
    }
    return true;
  };

  FB.findArmyPath = function (state, army, toPid) {
    if (!army || !army.at || !toPid) return null;
    return findArmyPathFrom(state, army, army.at, toPid);
  };

  function routeCrossings(state, army, fromPid, path, memo) {
    const out = [];
    memo = memo || legQuoteMemo(state, army);
    let from = fromPid;
    for (let i = 0; i < path.length; i++) {
      const quote = quoteFromMemo(memo, from, path[i]);
      if (quote.water) {
        out.push({ from:from, to:path[i], routeIndex:i, quote:quote });
      }
      from = path[i];
    }
    return out;
  }

  function armyOrderPlan(state, army, destPid) {
    const rejected = { ok:false, active:false, path:[], requested:destPid,
      stop:army.at, reason:'unreachable' };
    if (!destPid || !FB.world.byId[destPid] || FB.world.byId[destPid].wasteland) {
      rejected.reason = 'invalid';
      return rejected;
    }
    if (destPid === army.at) {
      return {
        ok:true, halt:true, active:false, path:[], totalDays:0,
        waterLegs:0, crossings:[], requested:destPid, stop:army.at
      };
    }
    /* one quote memo for the whole plan: the search, the fallback plan and
       the crossing report all describe the same unchanging host */
    const memo = legQuoteMemo(state, army);
    const route = findArmyPathFrom(state, army, army.at, destPid, memo);
    if (!route) {
      if (FB.fortBlocksArmy && FB.fortBlocksArmy(state, army.at, army)) {
        rejected.reason = 'pinned';
        rejected.blockedByFort = army.at;
      }
      return rejected;
    }

    return {
      ok:true,
      halt:false,
      active:false,
      path:route.path,
      goal:destPid,
      requested:destPid,
      stop:route.path.length ? route.path[route.path.length - 1] : army.at,
      totalDays:route.totalDays,
      weatherDays:routeWeatherDays(memo, army.at, route.path),
      waterLegs:route.waterLegs,
      blockedByFort:route.blockedByFort || null,
      routedAroundForts:route.routedAroundForts || [],
      crossings:routeCrossings(state, army, army.at, route.path, memo)
    };
  }
  FB.armyOrderPlan = armyOrderPlan;

  function beginArmyLeg(state, army) {
    if (!army.path || !army.path.length) return;
    army.from = army.at;
    /* the days in ordinary weather, not the quoted ones: each day's own
       weather is counted as it comes (march), so the first does not decide
       the whole leg and none counts twice */
    army.moveLeft = FB.armyLegQuote(
      state, army, army.at, army.path[0]).clockDays;
  }

  /* The county a host's present leg leads into over land, or null at sea,
     where the weather changes nothing, and for a host without a road. */
  function landLegTarget(army) {
    const to = army.path && army.path.length ? army.path[0] : null;
    return to && !(FB.waterCrossing && FB.waterCrossing(army.at, to)) ? to : null;
  }
  function legClock(days) { return Math.round(days * 1000) / 1000; }

  /* The days a host's present leg should still take: its clock, which counts
     days of ordinary weather, by the weather to expect of the season. */
  FB.armyLegDaysLeft = function (state, army) {
    if (!army || !(army.moveLeft > 0)) return 0;
    return Math.max(1, Math.round(army.moveLeft * expectedMarchFactor(state, landLegTarget(army))));
  };

  /* What today's weather costs a host: the march into the county it is
     entering and the supply it uses where it stands, the two readings the day
     itself takes (march, FB.armyProvisionUse). '' when it costs nothing. */
  FB.armyWeatherText = function (state, army) {
    if (!army || !FB.weatherBurdenText) return '';
    const to = army.moveLeft > 0 ? landLegTarget(army) : null;
    return [to ? FB.weatherBurdenText(state, to, 'marchMult') : '',
      FB.weatherBurdenText(state, army.at, 'drainMult')].filter(Boolean).join('; ');
  };

  /* Make a host's present leg take days longer than quoted, in the weather to
     expect. */
  FB.delayArmyLeg = function (state, army, days) {
    army.moveLeft = legClock(army.moveLeft + days / expectedMarchFactor(state, landLegTarget(army)));
  };

  /* A new movement order immediately overrides any previous destination and
     routes directly from the host's current position to the new goal. */
  FB.orderArmy = function (state, army, destPid, preparedPlan) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (timing) {
      timing.count(destPid === army.goal ? 'Orders: same destination' : 'Orders: changed destination');
      if (army.moveLeft > 0 || (army.path && army.path.length)) timing.count('Orders: while marching');
      if (preparedPlan) timing.count('Orders: prepared plan');
    }
    const plan = preparedPlan || armyOrderPlan(state, army, destPid);
    if (timing) timing.count(plan.halt ? 'Orders: halt' : plan.ok ? 'Orders: accepted' : 'Orders: rejected');
    if (plan.halt) {
      if (army.goal === null && army.moveLeft === 0 && army.path && !army.path.length) {
        if (timing) timing.count('Orders: idle halt skipped');
        return true;
      }
      army.path = []; army.goal = null; army.moveLeft = 0;
      requestMap();
      return true;
    }
    if (!plan.ok) {
      return false;
    }
    // Reissuing the same legal march must not restart its current leg.
    if (army.goal === destPid && army.path && army.path.length === plan.path.length &&
        army.path.every(function (pid, i) { return pid === plan.path[i]; })) return true;
    army.path = plan.path.slice();
    army.goal = plan.goal;
    army.moveLeft = 0;
    beginArmyLeg(state, army);
    requestMap();
    return true;
  };

  /* ---------- the daily tick (called from G.passDay) ---------- */

  /* A day on the road takes off 1 divided by today's march factor in the
     county being entered, so hosts that set out together stay together. A leg
     ends on the day nearest to its true end: what is left once less than half
     a day's march remains is dropped, as a quote rounds its days. In ordinary
     weather that is one off each day until none is left. */
  function march(state, army) {
    if (army.moveLeft > 0) {
      const to = landLegTarget(army);
      const share = to && FB.weatherFactor ? 1 / FB.weatherFactor(state, to, 'marchMult') : 1;
      const left = legClock(army.moveLeft - share);
      army.moveLeft = left * 2 < share ? 0 : left;
      if (army.moveLeft <= 0 && army.path && army.path.length) {
        // the leg completes: the host steps into the next province
        army.from = army.at;
        army.at = army.path.shift();
        if (FB.relayServices) FB.relayServices.arrive(state, army, army.from, army.at);
        if (FB.fortBlocksArmy && FB.fortBlocksArmy(state, army.at, army)) {
          /* Arrival is the moment the obstacle pins the host. A route saved
             before construction, conquest, or occupation cannot carry it
             through the strongpoint. */
          army.path = [];
          army.goal = null;
          army.moveLeft = 0;
        } else if (army.path.length) {
          beginArmyLeg(state, army);
        }
        requestMap();
      }
      return;
    }
    // standing with a route but no clock (old save): begin the next leg
    if (army.path && army.path.length) {
      beginArmyLeg(state, army);
    }
  }

  /* ---------- encirclement & retreat (docs/designs/war.md) ----------
     A host is cut off when no road home exists: every neighboring land
     county is hostile-held, enemy-occupied, or barred by a hostile
     unbreached fort, and every water crossing lies beyond one ferry cycle
     of the host's sea transport. A host shattered while cut off is
     destroyed outright and its leader stands a graver chance of capture
     (balance.captureChanceEncircled); a merely beaten one has nowhere to
     run and stands its ground. */

  function realmHostileTo(state, army, ownerId) {
    if (!ownerId) return false;
    const controller = ownerId === 'player' ? 'player'
      : (FB.topRealm ? FB.topRealm(state, ownerId) : ownerId);
    if (!controller || controller === army.realm) return false;
    return FB.armiesHostile(state, army, { realm: controller });
  }

  function enemyOccupied(state, army, pid) {
    const campaign = state.greatHolyWar;
    if (!campaign || campaign.phase !== 'active' ||
        !campaign.occupations || !FB.greatHolyWarCamp) return false;
    const occupation = campaign.occupations[pid];
    if (!occupation || !(occupation.progress || occupation.occupied)) return false;
    const camp = FB.greatHolyWarCamp(state, army.realm);
    const holdingCamp = occupation.occupied ? 'attackers' : occupation.progressCamp;
    return !!(camp && holdingCamp && camp !== holdingCamp);
  }

  FB.hostCutOff = function (state, army) {
    if (!army || !FB.world || !FB.world.adj) return false;
    // Local rebels live off their uprising's counties before taking the forts.
    const uprising = army.rebellionId && FB.rebellionById &&
      FB.rebellionById(state, army.rebellionId);
    if (uprising && uprising.faction === army.realm &&
        uprising.counties && uprising.counties[army.at]) return false;
    const adj = FB.world.adj[army.at];
    if (!adj) return false;
    let sawNeighbor = false;
    let memo = null;
    for (const nb in adj) {
      sawNeighbor = true;
      if (FB.waterCrossing && FB.waterCrossing(army.at, nb)) {
        /* the sea is a road out only when one ferry cycle can carry the host */
        memo = memo || legQuoteMemo(state, army);
        const quote = quoteFromMemo(memo, army.at, nb);
        if (quote.effectiveCapacity >= Math.max(1, army.men)) return false;
        continue;
      }
      if (FB.armyFriendlyProvince &&
          FB.armyFriendlyProvince(state, army, nb)) return false;
      if (FB.fortBlocksArmy && FB.fortBlocksArmy(state, nb, army)) continue;
      if (realmHostileTo(state, army, state.owner && state.owner[nb])) continue;
      if (enemyOccupied(state, army, nb)) continue;
      return false; // neutral or unclaimed ground remains a road out
    }
    return sawNeighbor;
  };

  /* where a beaten host can actually run: home while the road is clear,
     else the nearest friendly county a legal march can reach (no hostile
     unbreached fort on the road), else null — it stands its ground */
  FB.armyRetreatGoal = function (state, army, nearestCounty) {
    const home = army.realm === 'player' ? playerHome(state)
      : (state.realms[army.realm] ? state.realms[army.realm].capital : null);
    // Supply recovery may request nearest suitable land without preferring home.
    if (nearestCounty && nearestCounty(army.at)) return army.at;
    if (!nearestCounty && home === army.at) return army.at; // beaten on home ground: it stands
    if (!nearestCounty && home) {
      const direct = findArmyPathFrom(state, army, army.at, home);
      if (direct && !direct.blockedByFort) return home;
    }
    const adj = (FB.world && FB.world.adj) || {};
    if (!adj[army.at]) return null;
    // Retreat priority is graph distance, then the existing sorted frontier
    // order. Reachability needs no travel-time ranking: every legal leg has
    // a positive, finite cost. Search legal exits once instead of routing to
    // every candidate separately.
    pathComponents();
    const reachable = Object.create(null), pending = [army.at];
    reachable[army.at] = true;
    const pinned = FB.fortBlocksArmy && FB.fortBlocksArmy(state, army.at, army);
    for (let i = 0; i < pending.length; i++) {
      const from = pending[i];
      for (const pid of sortedNeighbors(adj, from)) {
        if (reachable[pid]) continue;
        const province = FB.world.byId[pid];
        if (province && province.wasteland) continue;
        if (FB.fortBlocksArmy && FB.fortBlocksArmy(state, pid, army)) continue;
        if (from === army.at && pinned && pid !== army.from &&
            !FB.armyFriendlyProvince(state, army, pid)) continue;
        reachable[pid] = true;
        pending.push(pid);
      }
    }
    const visited = {}; visited[army.at] = true;
    const queued = {}; queued[army.at] = true;
    let frontier = sortedNeighbors(adj, army.at).slice();
    for (const pid of frontier) queued[pid] = true;
    while (frontier.length) {
      for (const pid of frontier) {
        if (visited[pid]) continue;
        visited[pid] = true;
        if (!(FB.armyFriendlyProvince &&
              FB.armyFriendlyProvince(state, army, pid))) continue;
        if (FB.fortBlocksArmy && FB.fortBlocksArmy(state, pid, army)) continue;
        if (reachable[pid] && (!nearestCounty || nearestCounty(pid))) return pid;
      }
      const next = [];
      for (const pid of frontier) {
        for (const nb of sortedNeighbors(adj, pid)) {
          if (!queued[nb]) { queued[nb] = true; next.push(nb); }
        }
      }
      frontier = next;
    }
    return null;
  };

  /* a host destroyed in the field: the primary host costs the realm its
     full rearm wait; a lost detachment re-forms after the shorter
     balance.detachmentRearmDays (tracked in state.armyDetachmentDown) */
  function noteHostDestroyed(state, host, wasPrimary) {
    /* Callers snapshot primary status before applying the fatal losses.
       FB.hostOf() repairs state.armies and therefore drops a zero-strength
       host; asking it afterwards would misclassify a wiped primary as a
       detachment and let the realm muster again on the following day. */
    if (wasPrimary) {
      state.armyDown[host.realm] = state.turn;
    } else {
      state.armyDetachmentDown = state.armyDetachmentDown || {};
      state.armyDetachmentDown[host.realm] = state.turn;
    }
  }

  /* what an AI host wants: run home when broken, hunt the nearest enemy
     host, else march on the war's saved objective (falling back to the enemy
     seat for legacy wars). A detachment (any host but the realm's primary)
     leaves the hunting to the main body and makes for that territorial or
     holy-war goal — screening and besieging while the main host fights. */
  // Orders read fixed positions and strength. Discard before marching or fighting.
  let orderQueries = null;
  function tacticalProjection(state, realmId) {
    function project() {
      return FB.aiDecisions.report(FB.aiDecisions.resolve(state,realmId,'tactics'),[],FB.aiDecisions.inputs(state,realmId));
    }
    if (!orderQueries || orderQueries.state !== state) return project();
    const policies = orderQueries.tactical || (orderQueries.tactical = Object.create(null));
    return policies[realmId] || (policies[realmId] = project());
  }
  function tacticalParameters(state, realmId) {
    return tacticalProjection(state,realmId).parameters;
  }
  function tacticalTargets(state, army, targets, objective) {
    if (army.realm === 'player' || FB.aiDecisions.resolve(state,army.realm,'tactics').definition.mode === 'first') return targets;
    const at = FB.world.byId[army.at];
    const ids = FB.aiDecisions.orderCandidates(state,army.realm,'tactics',targets.map(function (pid) {
      const p = FB.world.byId[pid], dx = p && at ? p.cx-at.cx : 0, dy = p && at ? p.cy-at.cy : 0;
      let defense = 0;
      for (const enemy of orderEnemies(state,army)) if (enemy.at === pid && orderHostile(state,army,enemy))
        defense += battlePower(state,enemy,pid,'defense',true);
      return {id:pid,eligible:true,facts:{distance:dx*dx+dy*dy,objective:objective(pid) ? 1 : 0,
        attackPower:battlePower(state,army,pid,'attack',true),defensePower:defense}};
    }));
    return ids;
  }
  function orderHostile(state, army, other) {
    if (!orderQueries || orderQueries.state !== state) return FB.armiesHostile(state, army, other);
    // Campaign selection may depend on warId; whether realms are hostile
    // does not. This table lives only until today's orders are complete.
    const row = orderQueries.hostility[army.realm] ||
      (orderQueries.hostility[army.realm] = Object.create(null));
    if (!Object.prototype.hasOwnProperty.call(row, other.realm)) {
      row[other.realm] = FB.armiesHostile(state, army, other);
    }
    return row[other.realm];
  }
  function orderEnemies(state, army) {
    if (!orderQueries || orderQueries.state !== state) return state.armies || [];
    const key = JSON.stringify([army.realm, army.warId || null]);
    if (!orderQueries.enemies[key]) {
      orderQueries.enemies[key] = (state.armies || []).filter(function (other) {
        return orderHostile(state, army, other);
      });
    }
    return orderQueries.enemies[key];
  }

  function aiGoal(state, army, warring, primaryByRealm) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return aiGoalUntimed(state, army, warring, primaryByRealm);
    const entry = timing.enter('Army operation: AI goal selection');
    try {
      const goal = aiGoalUntimed(state, army, warring, primaryByRealm);
      timing.count(goal === army.goal ? 'Goals: unchanged' : 'Goals: changed');
      if (army.moveLeft > 0 || (army.path && army.path.length)) timing.count('Goals: evaluated while marching');
      if (goal === army.at) timing.count('Goals: current county');
      return goal;
    }
    finally { timing.leave(entry); }
  }
  function holyWarGoal(state, army) {
    const queries = orderQueries && orderQueries.state === state ? orderQueries : null;
    if (!queries) return FB.greatHolyWarArmyGoal(state, army.realm, army.at);
    const key = JSON.stringify([army.realm, army.at]);
    if (!Object.prototype.hasOwnProperty.call(queries.holyGoals, key)) {
      queries.holyGoals[key] = FB.greatHolyWarArmyGoal(state, army.realm, army.at);
    } else {
      const timing = FB.game && FB.game._fastForwardTiming;
      if (timing) timing.count('Goals: holy objective cache hits');
    }
    return queries.holyGoals[key];
  }
  function aiGoalUntimed(state, army, warring, primaryByRealm) {
    const r = state.realms[army.realm];
    if (!r) return army.at;
    if (army.broken !== undefined && state.turn - army.broken < 40) {
      return FB.armyRetreatGoal(state, army) || army.at;
    }
    if (FB.treasuryRetrenching && FB.treasuryRetrenching(state, army.realm)) {
      return FB.armyRegroupGoal(state, army) || army.at;
    }
    if (FB.rebellionDefenseGoal) {
      const defense = FB.rebellionDefenseGoal(state, army);
      if (defense) return defense;
    }
    const campaign = state.greatHolyWar;
    const greatCamp = army.warId === 'holy' && campaign && campaign.phase === 'active' &&
      FB.greatHolyWarCamp(state, army.realm);
    const supplyGoal = FB.armySupplyGoal && FB.armySupplyGoal(state, army);
    if (supplyGoal) return supplyGoal;
    if (FB.fortPinnedStatus && FB.fortPinnedStatus(state, army)) {
      return army.at;
    }
    /* Prioritize the campaign route over distant enemy banners. */
    if (greatCamp) {
      return holyWarGoal(state, army) || army.at;
    }
    const detachment = (primaryByRealm
      ? primaryByRealm[army.realm]
      : FB.hostOf(state, army.realm)) !== army;
    if (tacticalParameters(state,army.realm).objectiveFirst && FB.ordinaryWarById(state,army.warId)) {
      const objective = FB.armyCampaignAdvanceGoal(state,army);
      if (objective) return objective;
    }
    if (!detachment) {
      const pursuit = FB.armyPursuitGoal(state, army);
      if (pursuit) return pursuit;
    }
    if (army.warId === 'holy' && FB.greatHolyWarCamp && FB.greatHolyWarCamp(state, army.realm) &&
        FB.greatHolyWarArmyGoal) {
      return holyWarGoal(state, army) || army.at;
    }
    const ordinary = FB.ordinaryWarById(state, army.warId);
    if (ordinary) return FB.armyCampaignAdvanceGoal(state, army) ||
      FB.armyRegroupGoal(state, army) || army.at;
    const campaignGoal = FB.campaignArmyGoal && FB.campaignArmyGoal(state, army);
    if (campaignGoal) return campaignGoal;
    const en = warring[army.realm];
    if (en === 'player') {
      const playerWar = state.player && state.player.war;
      if (playerWar && playerWar.defending &&
          playerWar.enemy === army.realm && playerWar.target &&
          state.owner[playerWar.target] === 'player') return playerWar.target;
      return playerHome(state);
    }
    if (r.war && r.war.enemy === en && r.war.target &&
        state.owner[r.war.target] === en) return r.war.target;
    const er = en && state.realms[en];
    return er ? er.capital : army.at;
  }

  FB.armyPursuitGoal = function (state, army) {
    let candidates = [];
    const pa = FB.world.byId[army.at];
    for (const o of orderEnemies(state, army)) {
      if (o === army || (!orderQueries && !FB.armiesHostile(state, army, o))) continue;
      const pb = FB.world.byId[o.at];
      if (!pa || !pb) continue;
      const d = (pa.cx - pb.cx) * (pa.cx - pb.cx) + (pa.cy - pb.cy) * (pa.cy - pb.cy);
      candidates.push({ host:o, distance:d, order:candidates.length });
    }
    candidates.sort(function (a, b) { return a.distance - b.distance || a.order - b.order; });
    if (army.realm !== 'player' && FB.aiDecisions.resolve(state,army.realm,'tactics').definition.mode !== 'first') {
      const counties = [];
      candidates.forEach(function (c) { if (counties.indexOf(c.host.at) < 0) counties.push(c.host.at); });
      const ranked = tacticalTargets(state,army,counties,function () { return false; });
      candidates = candidates.filter(function (c) { return ranked.indexOf(c.host.at) >= 0; });
      candidates.sort(function (a,b) { return ranked.indexOf(a.host.at)-ranked.indexOf(b.host.at) || a.order-b.order; });
    }
    for (const candidate of candidates) {
      const pid = candidate.host.at;
      if (!FB.armyCanPursue(state, army, pid)) continue;
      const route = FB.armyHasRouteTo(state, army, pid) || FB.findArmyPath(state, army, pid);
      if (route && (!route.blockedByFort || route.blockedByFort === pid)) return pid;
    }
    return null;
  };

  /* Hostile forts on the route receive transit occupation pulses too. */
  FB.armyCampaignAdvanceGoal = function (state, army) {
    const war = FB.ordinaryWarById(state, army.warId);
    if (!war) return null;
    const attacking = army.realm === war.attacker;
    if (!attacking && army.realm !== war.defender) return null;
    const pending = (war.objectives || []).filter(function (o) {
      const occupied = war.occupations && war.occupations[o.target] && war.occupations[o.target].occupied;
      return attacking ? !occupied : !!occupied;
    });
    const ranked = tacticalTargets(state,army,pending.map(function (o) { return o.target; }),function () { return true; });
    for (const target of ranked) {
      const objective = pending.filter(function (o) { return o.target === target; })[0];
      const route = FB.armyHasRouteTo(state, army, objective.target) ||
        FB.findArmyPath(state, army, objective.target);
      if (!route) continue;
      const stop = route.blockedByFort || objective.target;
      if (!FB.armyCanPursue(state, army, stop)) continue;
      const siege = war.occupations && war.occupations[stop];
      if (FB.fortSiegeStatus && !FB.fortSiegeStatus(state, stop, siege, army).canProgress) continue;
      return stop;
    }
    return null;
  };

  /* Derived daily orders: gather same-campaign detachments without merging
     records, then take one shared leg at the slowest host's pace. */
  FB.armyOffensiveCoordination = function (state, autoMode) {
    const buckets = {}, goals = {}, marches = [];
    for (const a of state.armies || []) {
      if (FB.expeditionPrograms && FB.expeditionPrograms.ownsOrders(state, a)) continue;
      const war = FB.ordinaryWarById(state, a.warId);
      const holy = a.warId === 'holy' && state.greatHolyWar && state.greatHolyWar.phase === 'active';
      if (!war && !holy) continue;
      if (a.realm === 'player' ? autoMode !== 'off' :
          FB.playerControlsHost(state, a) ||
          (war ? war.attacker !== a.realm : FB.greatHolyWarCamp(state, a.realm) !== 'attackers')) continue;
      if (!(a.men > 0) || a.rebellionId || a.manual || a.holdManual || a.autoResupply ||
          a.supplyRetreat || (a.broken !== undefined && state.turn - a.broken < 40) ||
          FB.hostSupply(a) <= (B().supplyLowThreshold === undefined ? 30 : B().supplyLowThreshold)) continue;
      if (a.realm !== 'player' && FB.treasuryRetrenching && FB.treasuryRetrenching(state, a.realm)) continue;
      const key = a.realm + ':' + a.warId;
      (buckets[key] || (buckets[key] = [])).push(a);
    }
    Object.keys(buckets).sort().forEach(function (key) {
      const group = buckets[key].sort(function (a, b) { return b.men - a.men || String(a.id).localeCompare(String(b.id)); });
      if (group.length < 2) return;
      const lead = group[0], war = FB.ordinaryWarById(state, lead.warId);
      const enemies = (state.armies || []).filter(function (a) { return a.men > 0 && FB.armiesHostile(state, lead, a); });
      const together = group.every(function (a) { return a.at === lead.at; });
      if (!together) {
        // Gather on uncontested ground; never send a lone reinforcement into
        // a battle on the strength of hosts that have not arrived yet.
        const anchor = group.filter(function (a) { return !enemies.some(function (e) { return e.at === a.at; }); })[0];
        if (!anchor) return;
        if (!group.every(function (a) {
          if (a.at === anchor.at) return true;
          const route = FB.findArmyPath(state, a, anchor.at);
          return route && route.path && route.path.every(function (pid) {
            return !enemies.some(function (e) { return e.at === pid; });
          });
        })) return;
        group.forEach(function (a) { goals[a.id] = anchor.at; });
        return;
      }
      const inFlight = group.filter(function (a) { return a.moveLeft > 0 && a.path && a.path.length; });
      if (inFlight.length && group.every(function (a) { return !a.path || !a.path.length || a.path[0] === inFlight[0].path[0]; })) {
        group.forEach(function (a) { goals[a.id] = inFlight[0].path[0]; });
        marches.push(group); return;
      }
      let targets;
      if (war) targets = (war.objectives || []).filter(function (o) {
        const occupied = war.occupations[o.target] && war.occupations[o.target].occupied;
        return lead.realm === war.attacker ? !occupied : !!occupied;
      }).map(function (o) { return o.target; });
      else targets = [FB.greatHolyWarArmyGoal(state, lead.realm, lead.at)].filter(Boolean);
      enemies.forEach(function (a) { if (targets.indexOf(a.at) < 0) targets.push(a.at); });
      const edge = lead.realm === 'player' && FB.game.auto && FB.game.auto.style === 'bold' ? 0.85 :
        lead.realm === 'player' && FB.game.auto && FB.game.auto.style === 'safe' ? 1.3 :
        lead.realm === 'player' ? 1.1 : tacticalParameters(state,lead.realm).engagementMargin;
      targets = tacticalTargets(state,lead,targets,function (pid) {
        return war ? war.objectives.some(function (o) { return o.target === pid; }) :
          (state.greatHolyWar.objectiveCounties || []).indexOf(pid) >= 0;
      });
      let goal = lead.at;
      for (const pid of targets) {
        const defense = enemies.filter(function (a) { return a.at === pid; }).reduce(function (n, a) { return n + battlePower(state, a, pid, 'defense', true); }, 0);
        const attack = group.reduce(function (n, a) { return n + battlePower(state, a, pid, 'attack', true); }, 0);
        if (defense && attack < defense * edge) continue;
        const objective = war && war.objectives.some(function (o) { return o.target === pid; });
        const occupation = objective ? war.occupations[pid] : !war && (state.greatHolyWar.occupations || {})[pid];
        if ((objective || (!war && (state.greatHolyWar.objectiveCounties || []).indexOf(pid) >= 0)) &&
            !FB.fortSiegeStatus(state, pid, occupation, group).canProgress) continue;
        if (pid === lead.at) { goal = pid; break; }
        const route = FB.findArmyPath(state, lead, pid);
        if (!route || !route.path || !route.path.length) continue;
        if (route.blockedByFort && !FB.fortSiegeStatus(state, route.blockedByFort,
            war ? war.occupations[route.blockedByFort] : state.greatHolyWar.occupations[route.blockedByFort], group).canProgress) continue;
        const next = route.path[0];
        const onRoad = enemies.filter(function (a) { return a.at === next; }).reduce(function (n, a) { return n + battlePower(state, a, next, 'defense', true); }, 0);
        if (onRoad && group.reduce(function (n, a) { return n + battlePower(state, a, next, 'attack', true); }, 0) < onRoad * edge) continue;
        if (!group.every(function (a) { return FB.findArmyPath(state, a, next); })) continue;
        goal = next; break;
      }
      group.forEach(function (a) { goals[a.id] = goal; });
      if (goal !== lead.at) marches.push(group);
    });
    return { goals:goals, marches:marches };
  };

  /* Manual host control is a hard boundary. It preserves a route issued by
     a map tap and a forced battlefield rout, but cancels council-event and
     automated routes, including unmarked routes saved by older versions.
     Canceling an automatic route is not a hand-issued hold: leaving
     automation free to command the now-idle host again is what lets a later
     defensive/offensive selection take effect, including during a skip. */
  FB.enforceManualHostControl = function (state) {
    if (!state || !FB.hostAutomationManual()) return;
    for (const host of state.armies || []) {
      if (host.realm !== 'player') continue;
      const forcedRetreat = host.broken !== undefined &&
        state.turn - host.broken < 40;
      const routeActive = host.moveLeft > 0 ||
        !!(host.path && host.path.length);
      const nonmanualRoute = host.eventOrder || host.automatedOrder ||
        (routeActive && !host.manual && !host.holdManual);
      host.huntPrey = null;
      delete host.autoResupply; delete host.supplyStop; delete host.supplyRetreat; delete host.supplySearchTurn;
      if (nonmanualRoute && !forcedRetreat) {
        host.path = [];
        host.goal = null;
        host.moveLeft = 0;
        requestMap();
      }
      delete host.eventOrder;
      delete host.automatedOrder;
    }
  };

  function automatedResupplyGoal(state, host) {
    if (FB.armySupplyGoal) return FB.armySupplyGoal(state, host);
    const auto = FB.game && FB.game.auto;
    if (!auto || auto.hostResupply === false) {
      delete host.autoResupply; delete host.supplyStop; delete host.supplyRetreat; delete host.supplySearchTurn;
      return null;
    }
    const status = FB.hostSupplyStatus(state, host);
    const low = B().supplyLowThreshold === undefined
      ? 30 : B().supplyLowThreshold;
    if (host.autoResupply) {
      if (status.friendly) {
        if (status.supply >= low) {
          delete host.autoResupply; delete host.supplyStop; delete host.supplyRetreat; delete host.supplySearchTurn;
          return null;
        }
        return host.at;
      }
      return FB.armyRetreatGoal(state, host) || host.at;
    }
    const weekLeft = status.daysToAttrition !== null &&
      status.daysToAttrition <= 7;
    if (!status.friendly && (status.supply <= 0 || weekLeft)) {
      host.autoResupply = 1;
      return FB.armyRetreatGoal(state, host) || host.at;
    }
    return null;
  }

  /* what an automated player host wants (G.auto.hosts, the ⚙ stances):
     limp home when broken; a defensive host stands at home unless an
     invader stands in the player's lands (the same ground the enemy-advance
     clock reads); an offensive host hunts the enemy host when it fancies
     the odds (the Prudent/Bold style sets how much of an edge it demands),
     marches on the war target when no host is fielded against it, and
     otherwise refits at home */
  function playerGoal(state, host, mode) {
    const p = state.player, w = FB.ordinaryWarById(state, host.warId);
    const home = playerHome(state);
    if (host.broken !== undefined && state.turn - host.broken < 40) {
      return FB.armyRetreatGoal(state, host) || host.at;
    }
    const resupplyGoal = automatedResupplyGoal(state, host);
    if (resupplyGoal) return resupplyGoal;
    if (FB.fortPinnedStatus && FB.fortPinnedStatus(state, host)) return host.at;
    if (host.warId === 'holy' && FB.playerGreatHolyWarHostActive &&
        FB.playerGreatHolyWarHostActive(state) && FB.greatHolyWarArmyGoal) {
      return FB.greatHolyWarArmyGoal(state, 'player', host.at) || home;
    }
    if (!w) return FB.rebellionDefenseGoal && FB.rebellionDefenseGoal(state, host) || host.at;
    const prey = FB.hostOf(state, w.enemy);
    if (mode === 'def') {
      if (prey && (prey.at === p.provinceId || (p.provs && p.provs.indexOf(prey.at) >= 0) ||
        (state.holder && state.holder[prey.at] === 'player'))) return prey.at;
      return home;
    }
    /* standing on the prize? Stay — the enemy comes to the siege, and
       leaving to chase him would stall the works (war_can_siege reads the
       ground the host stands on when the council meets) */
    if (!w.defending && w.target && state.owner[w.target] === w.enemy && host.at === w.target) {
      return w.target;
    }
    if (prey) {
      const style = FB.game.auto && FB.game.auto.style;
      const edge = style === 'bold' ? 0.85 : (style === 'safe' ? 1.3 : 1.1);
      return battlePower(state, host) >= battlePower(state, prey) * edge ? prey.at : home;
    }
    const objective = FB.campaignArmyGoal(state, host);
    if (objective) return objective;
    return home;
  }

  /* Use the battle's location and roles, including every hostile banner, and
     the season's average weather there. */
  FB.armyCanPursue = function (state, army, pid, recovery) {
    // Survival and financial recovery retain the selected policy's base margin.
    // Supply's canonical owner sets autoResupply before testing refill counties.
    recovery = !!(recovery || army.autoResupply || army.supplyRetreat ||
      (army.broken !== undefined && state.turn - army.broken < 40) ||
      (FB.treasuryRetrenching && FB.treasuryRetrenching(state, army.realm)));
    const queries = orderQueries && orderQueries.state === state ? orderQueries : null;
    let cached = queries && queries.pursuit.get(army);
    const key = JSON.stringify([pid,recovery]);
    if (cached && Object.prototype.hasOwnProperty.call(cached, key)) return cached[key];
    let defending = 0;
    const hosts = queries ? (queries.byCounty[pid] || []) : (state.armies || []);
    for (const other of hosts) {
      if (other.at === pid && other.men > 0 && orderHostile(state, army, other)) {
        defending += battlePower(state, other, pid, 'defense', true);
      }
    }
    const projection = army.realm !== 'player' && tacticalProjection(state,army.realm);
    const margin = projection ? (recovery ? projection.tactics.neutralMargin : projection.parameters.engagementMargin) : 1.1;
    const result = !defending || battlePower(state, army, pid, 'attack', true) >= defending * margin;
    if (queries) {
      if (!cached) { cached = Object.create(null); queries.pursuit.set(army, cached); }
      cached[key] = result;
    }
    return result;
  };

  FB.armyRegroupGoal = function (state, army) {
    const home = army.realm === 'player' ? playerHome(state) :
      (state.realms[army.realm] || {}).capital;
    function safe(pid) {
      return FB.armyFriendlyProvince(state, army, pid) &&
        FB.armyCanPursue(state, army, pid, true);
    }
    // Home has priority even when another safe county is nearer.
    if (home && safe(home)) {
      if (FB.armyHasRouteTo(state, army, home)) return home;
      const homeRoute = findArmyPathFrom(state, army, army.at, home);
      if (homeRoute && !homeRoute.blockedByFort) return home;
    }
    const world = FB.world, adj = world && world.adj;
    if (!adj || !adj[army.at]) return null;
    if (world.byId[army.at] && safe(army.at)) return army.at;
    pathComponents(); // reset shared neighbor lists when the world changes
    const memo = legQuoteMemo(state, army), blocked = Object.create(null);
    function fortBlocks(pid) {
      if (blocked[pid] === undefined) {
        blocked[pid] = !!(FB.fortBlocksArmy && FB.fortBlocksArmy(state, pid, army));
      }
      return blocked[pid];
    }
    // One weighted search replaces a complete route search per friendly county.
    // Equal travel times still choose the lexically first county, independently
    // of the route's leg count or the heap's order among equal-cost routes.
    const start = { pid:army.at, path:[], totalDays:0, legs:0 };
    const frontier = [], best = Object.create(null);
    best[army.at] = start;
    frontierPush(frontier, start);
    let goal = null;
    while (frontier.length) {
      const current = frontierPop(frontier);
      if (best[current.pid] !== current) continue;
      if (goal && current.totalDays > goal.totalDays) break;
      if (world.byId[current.pid] && safe(current.pid)) {
        if (!goal || current.pid < goal.pid) goal = current;
        continue; // positive leg costs cannot improve this nearest safe goal
      }
      for (const neighbor of sortedNeighbors(adj, current.pid)) {
        if (world.byId[neighbor] && world.byId[neighbor].wasteland) continue;
        if (current.pid === army.at && fortBlocks(army.at) &&
            neighbor !== army.from && !FB.armyFriendlyProvince(state, army, neighbor)) continue;
        if (fortBlocks(neighbor)) continue; // regrouping cannot stop at a hostile fort
        const candidate = { pid:neighbor, path:current.path.concat([neighbor]),
          totalDays:current.totalDays + quoteFromMemo(memo, current.pid, neighbor).totalDays,
          legs:current.legs + 1 };
        if (!best[neighbor] || routeCompare(candidate, best[neighbor]) < 0) {
          best[neighbor] = candidate;
          frontierPush(frontier, candidate);
        }
      }
    }
    return goal ? goal.pid : null;
  };

  /* Lead the host's field benefit. Each day a commander leads a host in an
     ordinary war adds to that war's led days; up to 90 of them give the host
     a tenth more battle power, and the next battle spends them. The player's
     realm hosts gain it from Lead the host (war_win/war_loss spend it). The
     hosts of a following the player heads gain it from a command focus, on
     the following's own wars, and their next field battle spends it. */
  const LED_FULL_DAYS = 90, LED_BONUS = 0.1;
  function ledBattleFactor(war) {
    return 1 + Math.min(LED_FULL_DAYS, war.led || 0) / LED_FULL_DAYS * LED_BONUS;
  }
  function headedFollowing(state) {
    return FB.mobile && FB.mobile.headedFollowing ? FB.mobile.headedFollowing(state) : null;
  }
  // The following's own active wars; the player's realm keeps Lead the host.
  function followingWars(state, rid) {
    return rid && rid !== 'player' && state.wars ? FB.realmWars(state, rid) : [];
  }
  function followingHosts(state, rid) {
    return (state.armies || []).filter(function (a) {
      return a.realm === rid && a.mobileFollowing && a.men > 0;
    });
  }
  /* Pure read of a following's host readiness: its hosts, its wars, the
     most days led in any of them and the battle power that gives. */
  FB.followingHostReadiness = function (state, rid) {
    const wars = followingWars(state, rid);
    let days = 0;
    for (const w of wars) days = Math.max(days, Math.min(LED_FULL_DAYS, w.led || 0));
    return { hosts:rid ? followingHosts(state, rid).length : 0, wars:wars.length, days:days,
      bonus:days / LED_FULL_DAYS * LED_BONUS, fullDays:LED_FULL_DAYS, fullBonus:LED_BONUS };
  };
  /* Whether a following has a host for its head to lead: a host while the
     following is at war, or a host in the field, one sent to a war. Pure. */
  FB.followingInField = function (state, rid) {
    const hosts = rid ? followingHosts(state, rid) : [];
    return hosts.length > 0 && (followingWars(state, rid).length > 0 ||
      hosts.some(function (a) { return !!a.warId; }));
  };
  /* One day of leading a following's hosts: a led day on each of its wars,
     while it has a host. Lead the host's own counter is never touched. */
  FB.steadyFollowingHosts = function (state, rid) {
    if (!followingHosts(state, rid).length) return 0;
    const wars = followingWars(state, rid);
    for (const w of wars) w.led = (w.led || 0) + 1;
    return wars.length;
  };
  function followingReadinessFactor(state, army) {
    if (!army.mobileFollowing || !army.warId) return 1;
    const war = FB.ordinaryWarById(state, army.warId);
    return war && war.led && headedFollowing(state) === army.realm ? ledBattleFactor(war) : 1;
  }
  // A field battle spends the readiness of the headed following's wars it fought in.
  function spendFollowingReadiness(state, hosts) {
    const rid = headedFollowing(state);
    if (!rid) return;
    for (const h of hosts) {
      const war = h.realm === rid && h.mobileFollowing && h.warId && FB.ordinaryWarById(state, h.warId);
      if (war && war.led) war.led = 0;
    }
  }

  /* role: 'defense' for the camp holding the ground, 'attack' otherwise
     (the default for neutral previews such as the automation odds check).
     planned: for an order that weighs a fight still to come, the weather to
     expect of the season instead of today's */
  function battlePower(state, army, pid, role, planned) {
    const queries = orderQueries && orderQueries.state === state;
    if (!queries) return battlePowerUncached(state, army, pid, role, planned);
    let cache = orderQueries.power.get(army);
    if (!cache) { cache = Object.create(null); orderQueries.power.set(army, cache); }
    const key = JSON.stringify([pid || null, role || null, !!planned]);
    if (!Object.prototype.hasOwnProperty.call(cache, key)) cache[key] = battlePowerUncached(state, army, pid, role, planned);
    else if (FB.game._fastForwardTiming) FB.game._fastForwardTiming.count('Army order battle power cache hits');
    return cache[key];
  }
  /* What an AI realm's technology and its ruler's affinity buildings add to
     every host of the realm, wherever it fights. Orders change neither, so the
     orders phase works them out once a realm; battles read them afresh. */
  function realmBattleBonuses(state, realmId) {
    const queries = orderQueries && orderQueries.state === state ? orderQueries : null;
    const shared = queries && (queries.realmBonuses || (queries.realmBonuses = Object.create(null)));
    if (shared && shared[realmId]) return shared[realmId];
    const r = state.realms[realmId];
    const bonuses = {
      tech:FB.techBonus ? FB.techBonus(state, 'battle', realmId) : 0,
      // The ruler's personal bonus from matching affinity buildings it holds.
      buildings:r && r.alive && FB.buildingRulerBonuses ? FB.buildingRulerBonuses(state, realmId).battle : 0
    };
    if (shared) shared[realmId] = bonuses;
    return bonuses;
  }
  function battlePowerUncached(state, army, pid, role, planned) {
    let pw;
    const bal = B();
    /* where the battle is joined, terrain multiplies each class
       (balance.terrainBattleFactors); callers without a location keep the
       terrain-neutral composition average. The weather there multiplies
       each class as well (battleFactors in data/climate.js): today's, or the
       season's average for a planned fight. */
    const terrain = pid ? terrainOf(pid) : null;
    const weather = weatherBattle(state, pid, planned);
    const q = role
      ? FB.compRoleQuality(army.units, army.men, terrain, role, weather)
      : (terrain
        ? FB.compTerrainQuality(army.units, army.men, terrain, weather)
        : FB.compQuality(army.units, army.men)); // 1 for hosts from before levy tiers
    if (army.realm === 'player') {
      const me = state.chars[state.player.charId];
      pw = army.men * q * (1 + (me ? FB.skillOf(me, 'mar') : 5) / (B().battleMarPlayer || 14));
      // the standing edges — tech, holdings, items, the war blessing — carry onto the field
      pw *= 1 + FB.techBonus(state, 'battle') + FB.holdingBonus(state, 'battle') +
        FB.itemBonus(state, 'battle') +
        (FB.householdStandardEffect
          ? FB.householdStandardEffect(state, 'battle') : 0) +
        (state.player.flags.blessed_war ? 0.06 : 0);
      /* …and so does the campaign itself: condition (war.strength, fed by the
         wartime supply/discipline events), days spent leading the host, and a
         refit all tilt the real fight, matching the war card's estimate
         (namedChance 'war_battle'). war_win/war_loss spend led/rested. */
      const war = FB.ordinaryWarById(state, army.warId);
      if (war) {
        pw *= war.strength || 1;
        pw *= ledBattleFactor(war);
        if (war.rested) pw *= 1.05;
      }
      if (army.warId === 'holy' && FB.campaignHostModBonus) {
        pw *= Math.max(0, 1 + FB.campaignHostModBonus(state, 'battleOdds'));
      }
    } else {
      const r = state.realms[army.realm];
      let martial = r && r.ruler ? r.ruler.mar : 5;
      if (FB.playerControlsHost(state, army)) {
        const commander = state.chars[state.player.charId];
        martial = Math.max(martial, commander ? FB.skillOf(commander, 'mar') : 0);
      }
      pw = army.men * q * (1 + martial / (B().battleMarAI || 22));
      const bonuses = realmBattleBonuses(state, army.realm);
      pw *= 1 + bonuses.tech + bonuses.buildings;
      pw *= followingReadinessFactor(state, army);
    }
    if (pid && FB.fortBattleBonus) {
      pw *= 1 + FB.fortBattleBonus(state, pid, army);
    }
    /* a hungry host fights at a fraction of its strength */
    const supply = FB.hostSupply(army);
    const supplyLow = bal.supplyLowThreshold === undefined
      ? 30 : bal.supplyLowThreshold;
    if (supply <= 0) {
      pw *= bal.supplyStarvedPowerMult === undefined
        ? 0.75 : bal.supplyStarvedPowerMult;
    } else if (supply < supplyLow) {
      pw *= bal.supplyLowPowerMult === undefined
        ? 0.9 : bal.supplyLowPowerMult;
    }
    return pw;
  }

  /* Counter mechanics (docs/designs/war.md): each class's `counters` table
     fights it above its quality against the named enemy classes. A side's
     counter edge is the composition-weighted average of those multipliers
     against the enemy's composition shares, capped by
     balance.battleCounterMaxSwing so counters swing battles without
     overwhelming numbers and martial. */
  function battleCounterMultiplier(units, enemyUnits) {
    units = units || {};
    enemyUnits = enemyUnits || {};
    const swing = B().battleCounterMaxSwing === undefined
      ? 0.2 : B().battleCounterMaxSwing;
    let enemyTotal = 0;
    for (const key in enemyUnits) {
      enemyTotal += Math.max(0, Number(enemyUnits[key]) || 0);
    }
    if (enemyTotal <= 0) return 1;
    let bonus = 0, ownTotal = 0;
    for (const key in units) {
      const count = Math.max(0, Number(units[key]) || 0);
      if (!count) continue;
      ownTotal += count;
      const counters = (unitClassDef(key) || {}).counters || {};
      let per = 0;
      for (const enemyKey in counters) {
        const mult = Number(counters[enemyKey]);
        if (!isFinite(mult)) continue;
        per += (mult - 1) *
          (Math.max(0, Number(enemyUnits[enemyKey]) || 0) / enemyTotal);
      }
      /* a role key covers every enemy class of that role without an entry
         of its own (role names never equal class ids) */
      for (const roleKey in counters) {
        if (unitClassDef(roleKey) || !knownUnitRole(roleKey)) continue;
        const mult = Number(counters[roleKey]);
        if (!isFinite(mult)) continue;
        for (const enemyKey in enemyUnits) {
          if (Object.prototype.hasOwnProperty.call(counters, enemyKey) ||
              FB.unitClassRole(enemyKey) !== roleKey) continue;
          per += (mult - 1) *
            (Math.max(0, Number(enemyUnits[enemyKey]) || 0) / enemyTotal);
        }
      }
      bonus += count * per;
    }
    if (ownTotal <= 0 || !bonus) return 1;
    return 1 + FB.clamp(bonus / ownTotal, -Math.abs(swing), Math.abs(swing));
  }

  /* public surface for tests, tooling, and UI previews */
  FB.armyBattleCounterMultiplier = function (units, enemyUnits) {
    return battleCounterMultiplier(units, enemyUnits);
  };

  /* public surface for tests, tooling, and UI previews; role is 'defense'
     for the camp holding the ground, 'attack' (or omitted) otherwise;
     planned gives the strength orders reckon with, by the season's average
     weather instead of today's */
  FB.armyBattlePower = function (state, army, pid, role, planned) {
    return battlePower(state, army, pid, role, planned);
  };

  /* a field win/loss in an AI-vs-AI war tilts that war's yearly resolution */
  function trackAIWar(state, winnerSov, loserSov) {
    const rw = state.realms[winnerSov];
    if (rw && rw.war && rw.war.enemy === loserSov) { rw.war.fw = (rw.war.fw || 0) + 1; return; }
    const rl = state.realms[loserSov];
    if (rl && rl.war && rl.war.enemy === winnerSov) rl.war.fl = (rl.war.fl || 0) + 1;
  }

  /* the largest host of a side speaks for it (realm attribution, command
     hooks, news names); ties break on id so the pick never depends on scan
     order beyond the deterministic army list */
  function leadHost(side) {
    let lead = side[0];
    for (let i = 1; i < side.length; i++) {
      if (side[i].men > lead.men) lead = side[i];
    }
    return lead;
  }

  function sideMen(side) {
    let men = 0;
    for (const host of side) men += host.men;
    return men;
  }

  function sideUnits(side) {
    const pooled = emptyUnitCounts();
    for (const host of side) {
      const units = FB.hostUnits(host);
      for (const key of FB.unitClassIds()) {
        pooled[key] += Math.max(0, Number(units[key]) || 0);
      }
    }
    return pooled;
  }

  function sideHasRealm(side, rid) {
    for (const host of side) if (host.realm === rid) return true;
    return false;
  }

  /* spread a side's casualties across its hosts in proportion to their men;
     the lead host absorbs the rounding drift. Returns the pooled per-class
     losses (with .total) for the war ledger. Slain professionals enter each
     host realm's replacement cohort. */
  function spreadLosses(state, side, total) {
    const aggregate = emptyUnitCounts();
    aggregate.total = 0;
    const men = sideMen(side);
    if (!men || total <= 0) return aggregate;
    let assigned = 0;
    for (let i = 0; i < side.length; i++) {
      const host = side[i];
      const share = i === side.length - 1
        ? total - assigned
        : Math.round(total * host.men / men);
      assigned += Math.max(0, share);
      const losses = FB.applyHostLosses(host, Math.max(0, share), state);
      FB.noteCohortLosses(state, host.realm, losses);
      for (const key of FB.unitClassIds()) aggregate[key] += losses[key] || 0;
      aggregate.total += losses.total;
    }
    return aggregate;
  }

  /* One clash per province per day between two camps (docs/designs/war.md):
     every unbroken host of each camp fights — side power is the sum of its
     hosts' terrain-aware battle power, counter edges read the pooled
     compositions, and losses spread across the side. The loser side's hosts
     rout singly toward a reachable friendly county; a host ground below
     balance.armyMinMen shatters, and one shattered while cut off
     (FB.hostCutOff) is destroyed outright. */
  function lifeBattleParticipants(state, side, primary) {
    const rows = Object.create(null);
    const command = FB.activeMilitaryCommand(state);
    for (const host of side) {
      const id = FB.lifeHistoryRulerId(state, host.realm);
      if (id) {
        if (!rows[id]) rows[id] = { id:id, men:0, hosts:0, personal:false };
        rows[id].men += host.men; rows[id].hosts++;
        if (host === primary && state.player.focus === 'lead_host' &&
            !state.player.travel && !(state.player.flags && state.player.flags.in_prison)) rows[id].personal = true;
      }
      if (command && host.id === command.hostId && command.charId !== id) {
        rows[command.charId] = { id:command.charId, men:host.men, hosts:1, personal:true };
      }
    }
    return Object.keys(rows).map(function (id) { return rows[id]; });
  }
  function recordLifeBattle(state, rows, pid, won, enemyMen) {
    const place = FB.world.byId[pid];
    if (!place) return;
    for (const row of rows) {
      const personal = row.personal && row.hosts === 1;
      FB.noteLifeEvent(state, row.id, personal ? (won ? 'command' : 'command_defeat') :
        (won ? 'battle' : 'defeat'), { place:place.name, men:row.men, enemyMen:enemyMen });
      if (row.id === state.player.charId) FB.riseFollowers.fight(state, won);
    }
  }
  function resolveBattle(state, pid, sideA, sideB) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return resolveBattleUntimed(state, pid, sideA, sideB);
    const entry = timing.enter('Army operation: battle resolution');
    try { return resolveBattleUntimed(state, pid, sideA, sideB); }
    finally { timing.leave(entry); }
  }
  function resolveBattleUntimed(state, pid, sideA, sideB) {
    let campaign = null;
    for (let i = 0; i < sideA.length && !campaign; i++) {
      for (let j = 0; j < sideB.length && !campaign; j++) {
        campaign = FB.battleOrdinaryWar && FB.battleOrdinaryWar(state, sideA[i], sideB[j]);
      }
    }
    return FB.withOrdinaryWar(state, campaign ? campaign.id : null, function () {
      return resolveCampaignBattle(state, pid, sideA, sideB, campaign);
    });
  }
  function resolveCampaignBattle(state, pid, sideA, sideB, campaign) {
    /* Personal consequences follow the main banner, not every detachment.
       Snapshot it before casualties can change which surviving host is the
       realm's largest. */
    const primaryPlayerHost = FB.playerHost ? FB.playerHost(state) : null;
    /* the camp holding the ground — every host standing, no march in
       progress — defends it and gains the terrain's home-ground bonus
       (balance.terrainDefenseBonus); when both stand or both march, the
       saved coin picks the defender */
    const defense = terrainDefenseBonus(terrainOf(pid));
    let defender = null;
    if (defense > 0) {
      const aStanding = sideA.every(function (h) {
        return !(h.moveLeft > 0) && !(h.path && h.path.length);
      });
      const bStanding = sideB.every(function (h) {
        return !(h.moveLeft > 0) && !(h.path && h.path.length);
      });
      defender = aStanding !== bStanding ? (aStanding ? sideA : sideB)
        : (FB.rng() < 0.5 ? sideA : sideB);
    }
    const unitsA = sideUnits(sideA), unitsB = sideUnits(sideB);
    let powerA = 0, powerB = 0;
    /* the defender's classes read their defense values, the attacker's their
       attack values; a meeting engagement on open ground (no home-ground
       terrain bonus, no defender) reads attack for both camps */
    const roleA = defender === sideA ? 'defense' : 'attack';
    const roleB = defender === sideB ? 'defense' : 'attack';
    for (const h of sideA) powerA += battlePower(state, h, pid, roleA);
    for (const h of sideB) powerB += battlePower(state, h, pid, roleB);
    const sa = powerA * battleCounterMultiplier(unitsA, unitsB) *
      (defender === sideA ? 1 + defense : 1) * FB.rf(0.75, 1.25);
    const sb = powerB * battleCounterMultiplier(unitsB, unitsA) *
      (defender === sideB ? 1 + defense : 1) * FB.rf(0.75, 1.25);
    const winnerSide = sa >= sb ? sideA : sideB;
    const loserSide = sa >= sb ? sideB : sideA;
    /* Fatal losses may reduce a banner to zero, at which point hostOf()
       removes it during repair. Preserve each losing realm's primary before
       casualties so destruction starts the correct rearm clock. */
    const primaryBeforeLosses = {};
    for (const host of loserSide) {
      if (!Object.prototype.hasOwnProperty.call(primaryBeforeLosses,
          host.realm)) {
        primaryBeforeLosses[host.realm] = FB.hostOf(state, host.realm);
      }
    }
    const winner = leadHost(winnerSide), loser = leadHost(loserSide);
    const winnerBefore = sideMen(winnerSide), loserBefore = sideMen(loserSide);
    const winnerLives = lifeBattleParticipants(state, winnerSide, primaryPlayerHost);
    const loserLives = lifeBattleParticipants(state, loserSide, primaryPlayerHost);
    const sw = Math.max(sa, sb), sl = Math.min(sa, sb);
    const powerRatio = sw / Math.max(1, sl);
    const numRatio = winnerBefore / Math.max(1, loserBefore);
    const isStackWipe = powerRatio >= 2.0 || numRatio >= 2.5;

    let loserLoss;
    let winnerLoss;

    if (isStackWipe) {
      // Overrun / Stack Wipe
      loserLoss = loserBefore;
      const winRatio = Math.min(1, sl / sw);
      winnerLoss = Math.min(
        Math.round(winnerBefore * (B().battleWinLoss || 0.28) * Math.pow(winRatio, 2)),
        Math.max(1, Math.round(loserBefore * 0.12))
      );
    } else {
      const ratio = FB.clamp(sl / sw, 0.2, 1);
      const baseLoseLoss = B().battleLoseLoss || 0.62;
      const loserLossRate = FB.clamp(
        baseLoseLoss + 0.36 * Math.max(0, (powerRatio - 1.2) / 0.8),
        baseLoseLoss, 0.98
      );
      loserLoss = Math.round(loserBefore * loserLossRate);
      const rawWinnerLoss = Math.round(winnerBefore * (B().battleWinLoss || 0.28) * ratio);
      winnerLoss = Math.min(rawWinnerLoss, Math.max(1, Math.round(loserBefore * 0.45 * ratio)));
    }

    if (FB.mobile) {
      FB.mobile.cohesionBattle(state,winnerSide,true);
      FB.mobile.cohesionBattle(state,loserSide,false);
      spendFollowingReadiness(state, winnerSide.concat(loserSide));
    }
    const winnerLosses = spreadLosses(state, winnerSide, winnerLoss);
    for (const h of winnerSide) if (h.men < 1) h.men = 1;
    const loserLosses = spreadLosses(state, loserSide, loserLoss);
    recordLifeBattle(state, winnerLives, pid, true, loserBefore);
    recordLifeBattle(state, loserLives, pid, false, winnerBefore);
    const pInvolved = sideHasRealm(winnerSide, 'player') ||
      sideHasRealm(loserSide, 'player');
    const playerWon = pInvolved && sideHasRealm(winnerSide, 'player');
    const playerSide = pInvolved ? (playerWon ? winnerSide : loserSide) : null;
    const enemySide = pInvolved ? (playerWon ? loserSide : winnerSide) : null;
    /* the war blessing's edge applied through battlePower above — a real
       battle roll spends it, as the event battle rolls always did */
    if (pInvolved && state.player.flags && state.player.flags.blessed_war) {
      delete state.player.flags.blessed_war;
    }
    const primaryHostInvolved = !!(primaryPlayerHost && playerSide &&
      playerSide.indexOf(primaryPlayerHost) >= 0);
    // the beaten camp routs for home — or disperses entirely
    const minMen = B().armyMinMen || 40;
    let primaryPlayerShatteredCutOff = false;
    for (const host of loserSide.slice()) {
      if (isStackWipe || host.men < minMen) {
        const cutOff = FB.hostCutOff(state, host);
        if (host === primaryPlayerHost && cutOff) {
          primaryPlayerShatteredCutOff = true;
        }
        const name = host.realm === 'player'
          ? null
          : (state.realms[host.realm] ? FB.realmNameParam(state, state.realms[host.realm]) : '');
        if (isStackWipe) {
          if (host.realm === 'player' ||
              (state.player.war && state.player.war.enemy === host.realm)) {
            FB.news(state, host.realm === 'player'
              ? FB.msg('news.army.host_wiped_out',
                '⚔ Overwhelmed and overrun — the host at {province} is shattered and destroyed completely.',
                { province: provName(host.at) })
              : FB.msg('news.army.enemy_wiped_out',
                '⚔ Overwhelmed and overrun — the host of {realm} at {province} is shattered and destroyed completely.',
                { realm: name, province: provName(host.at) }));
          }
        } else if (cutOff && (host.realm === 'player' ||
            (state.player.war && state.player.war.enemy === host.realm))) {
          FB.news(state, host.realm === 'player'
            ? FB.msg('news.army.host_destroyed_encircled',
              '⚔ Cut off with no road home — the host at {province} is destroyed to a man.',
              { province: provName(host.at) })
            : FB.msg('news.army.enemy_destroyed_encircled',
              '⚔ Cut off with no road home — the host of {realm} at {province} is destroyed to a man.',
              { realm: name, province: provName(host.at) }));
        }
        noteHostDestroyed(state, host,
          primaryBeforeLosses[host.realm] === host);
        disband(state, host);
      } else {
        // Rout attrition: panicked retreat loses baggage and supplies
        host.supply = Math.max(0, (FB.hostSupply(host) || 100) - 50);
        host.broken = state.turn;
        const retreat = FB.armyRetreatGoal(state, host);
        if (retreat && retreat !== host.at) {
          FB.orderArmy(state, host, retreat);
        } else {
          // Nowhere to retreat: cornered and unable to flee
          const cutOff = FB.hostCutOff(state, host);
          if (cutOff) {
            if (host === primaryPlayerHost) primaryPlayerShatteredCutOff = true;
            const name = host.realm === 'player'
              ? null
              : (state.realms[host.realm] ? FB.realmNameParam(state, state.realms[host.realm]) : '');
            FB.news(state, host.realm === 'player'
              ? FB.msg('news.army.host_destroyed_cornered',
                '⚔ Cornered with nowhere to retreat — the host at {province} is destroyed.',
                { province: provName(host.at) })
              : FB.msg('news.army.enemy_destroyed_cornered',
                '⚔ Cornered with nowhere to retreat — the host of {realm} at {province} is destroyed.',
                { realm: name, province: provName(host.at) }));
            noteHostDestroyed(state, host,
              primaryBeforeLosses[host.realm] === host);
            disband(state, host);
          } else {
            host.path = []; host.goal = null; host.moveLeft = 0;
          }
        }
      }
    }
    const rebelBattle = winnerSide.concat(loserSide).some(function (a) { return !!a.rebellionId; });
    if (!rebelBattle && winner.realm !== 'player') {
      FB.noteMilitaryCommandVictory(state, winner, loser, pid);
    }
    const greatBattle = !rebelBattle && !campaign && FB.greatHolyWarBattle &&
      FB.greatHolyWarBattle(state, pid, winner, loser,
        winnerLosses.total, loserLosses.total, {
          playerInvolved:pInvolved,
          primaryHostInvolved:primaryHostInvolved,
          won:playerWon,
          enemyId:enemySide ? leadHost(enemySide).realm : null
        });
    if (rebelBattle) {
      FB.news(state, FB.msg('news.rebellion.battle', 'A battle against the rebels at {county} ends with {winner} holding the field.', {
        county:provName(pid), winner:state.realms[winner.realm]
          ? FB.realmNameParam(state, state.realms[winner.realm]) : provName(pid) }));
    } else if (greatBattle) {
      /* Coalition resolve and contribution are owned by holywar.js. An
         ordinary bilateral war (if malformed legacy state supplied one)
         must not also resolve this battle. */
    } else if (pInvolved) {
      const steel = FB.unitRoleMen(sideUnits(playerSide), 'household') > 0;
      /* Only the main banner produces a blocking, protagonist-facing report.
         Detached actions still score the war and enter the campaign ledger
         through war_win/war_loss below. */
      const enemyId = state.player.war && state.player.war.enemy ||
        leadHost(enemySide).realm;
      if (primaryHostInvolved) {
        /* The outcome handler may end the war immediately. Freeze the opposing
           realm on the historical report before that state disappears. */
        FB.queueEvent(state,
          (playerWon ? 'field_battle_won' : 'field_battle_lost') + (steel ? '_steel' : ''),
          { pid:pid, enemyId:enemyId });
      }
      const battleContext = { battleRecord:{
        turn:state.turn, outcome:playerWon ? 'win' : 'loss', mode:'field', pid:pid,
        primaryHostInvolved:primaryHostInvolved,
        playerBefore:playerWon ? winnerBefore : loserBefore,
        playerAfter:sideMen(playerSide),
        enemyBefore:playerWon ? loserBefore : winnerBefore,
        enemyAfter:sideMen(enemySide),
        playerLosses:playerWon ? winnerLosses : loserLosses,
        enemyLosses:playerWon ? loserLosses : winnerLosses,
        encircled:primaryPlayerShatteredCutOff
      }};
      if (playerWon) FB.fns.war_win(state, battleContext);
      else FB.fns.war_loss(state, battleContext);
    } else {
      trackAIWar(state, winner.realm, loser.realm);
      const p = state.player;
      const wname = FB.realmNameParam(state, winner.realm);
      const lname = FB.realmNameParam(state, loser.realm);
      if (FB.game.observe || pid === p.provinceId || (FB.world.adj[p.provinceId] || {})[pid]) {
        FB.news(state, FB.msg('news.army.ai_battle',
          '⚔ Battle at {province} — {winner} breaks the host of {loser}.',
          { province: provName(pid), winner: wname, loser: lname }));
      }
    }
    requestMap();
  }

  /* ---------- supply lines (docs/designs/war.md) ----------
     Every host carries 0–100 supply. On friendly ground — its own, its
     sovereign's, or allied land (FB.armyFriendlyProvince) — it refills at
     balance.supplyRecoverRate, faster beside a friendly fort and slower on
     a war-worn county. Abroad it drains at balance.supplyDrainBase scaled by
     the terrain crossed, winter, and the depth of the march past the
     friendly frontier (one reverse-BFS distance map per host realm, retained
     until its friendly origins change). At 0 supply the host starves:
     balance.supplyAttritionPerDay of
     its men melt away daily and it fights at balance.supplyStarvedPowerMult.
     A besieging host pinned on hostile ground simply drains at the foreign
     rate — the siege's own seasonal attrition is unchanged, never doubled.
     AI hosts follow the same rules through this one path. */

  /* Friendly supply origins change only with territorial/hierarchy mutations
     or alliances. Retain their reverse-BFS maps across ordinary days instead
     of rebuilding the same world-wide distance field for every host realm on
     every day of a fast-forward. */
  let supplyCacheState = null;
  let supplyCacheControlSignature = null;
  let supplyCacheWorld = null;
  let supplyCacheAllianceSignature = '';
  let supplyCacheMaps = {};
  let supplySourceGroups = [];
  let supplyAllies = Object.create(null);
  let supplyControllers = Object.create(null);
  let supplyDiplomacy = "";
  let supplySourceRevision = 0;
  let supplyCacheAdj = null;

  function supplyAllianceSignature(state) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return supplyAllianceSignatureUntimed(state);
    const entry = timing.enter('Supply: alliance/campaign signature');
    try { return supplyAllianceSignatureUntimed(state); }
    finally { timing.leave(entry); }
  }
  function supplyAllianceSignatureUntimed(state) {
    if (FB.repairAlliances) FB.repairAlliances(state);
    const alliances = state && Array.isArray(state.alliances)
      ? state.alliances : [];
    const parts = [];
    const campaign = state.greatHolyWar;
    if (campaign && campaign.phase === 'active') {
      parts.push(campaign.id);
      for (const camp of ['attackers', 'defenders']) {
        parts.push(camp);
        for (const part of campaign.participants[camp] || []) parts.push(part.realm);
      }
    }
    for (let i = 0; i < alliances.length; i++) {
      const alliance = alliances[i];
      if (!alliance) continue;
      parts.push([
        alliance.a || '', alliance.b || '', alliance.aGen || 0,
        alliance.bGen || 0
      ].join(':'));
    }
    for (const war of (FB.ordinaryWars ? FB.ordinaryWars(state) : [])) {
      parts.push(war.id, war.attacker, war.defender);
      for (const pid of Object.keys(war.occupations || {}).sort()) {
        parts.push(pid, war.occupations[pid].occupied ? '1' : '0');
      }
    }
    if (FB.federateSupplyContracts) for (const service of FB.federateSupplyContracts(state))
      parts.push('federate', service.join(':'));
    return parts.join('|');
  }

  function retainedSupplyDistanceMaps(state) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return retainedSupplyDistanceMapsUntimed(state);
    const entry = timing.enter('Army operation: supply cache validation');
    try { return retainedSupplyDistanceMapsUntimed(state); }
    finally { timing.leave(entry); }
  }
  function retainedSupplyDistanceMapsUntimed(state) {
    const controlSignature = { ownership:[], hierarchy:[], player:[], rebels:[] };
    const owners = controlSignature.ownership, hierarchy = controlSignature.hierarchy;
    for (const pid in state.owner) owners.push(pid, state.owner[pid], (state.holder || {})[pid]);
    for (const rid in state.realms) {
      const realm = state.realms[rid];
      hierarchy.push(rid, realm.liege, realm.alive, realm.rebelFaction);
    }
    const player = state.player;
    controlSignature.player.push(player.liege, player.provinceId, player.tier);
    for (const pid of player.provs || []) controlSignature.player.push(pid);
    const groups = state.rebellions && state.rebellions.groups || {};
    for (const id in groups) {
      const group = groups[id];
      for (const pid in group.counties) controlSignature.rebels.push(id, group.faction, pid, group.counties[pid].occupied);
    }
    const timing = FB.game && FB.game._fastForwardTiming;
    let controlChanged = supplyCacheState !== state;
    for (const key in controlSignature) {
      const before = supplyCacheControlSignature && supplyCacheControlSignature[key], after = controlSignature[key];
      let changed = !before || before.length !== after.length;
      if (!changed) for (let i = 0; i < after.length; i++) {
        if (before[i] !== after[i]) { changed = true; break; }
      }
      if (changed) {
        controlChanged = true;
        if (timing && supplyCacheState === state) timing.count('Supply control change: ' + key);
      }
    }
    const allianceSignature = supplyAllianceSignature(state);
    if (supplyCacheState !== state ||
        supplyCacheWorld !== FB.world || supplyCacheAdj !== FB.world.adj ||
        controlChanged ||
        supplyCacheAllianceSignature !== allianceSignature) {
      if (timing) {
        timing.count('Supply cache invalidations');
        if (supplyCacheState !== state || supplyCacheWorld !== FB.world || supplyCacheAdj !== FB.world.adj) {
          timing.count('Supply maps discarded', Object.keys(supplyCacheMaps).length);
        }
        if (supplyCacheState !== state) timing.count('Supply invalidation: state');
        if (supplyCacheWorld !== FB.world) timing.count('Supply invalidation: world');
        if (controlChanged) timing.count('Supply invalidation: control');
        if (supplyCacheAllianceSignature !== allianceSignature) timing.count('Supply invalidation: alliances/campaigns');
      }
      if (supplyCacheState !== state || supplyCacheWorld !== FB.world || supplyCacheAdj !== FB.world.adj) supplyCacheMaps = {};
      const activeMaps = Object.create(null);
      for (const host of state.armies || []) activeMaps[supplyDistanceKey(state, host)] = true;
      for (const key in supplyCacheMaps) if (!activeMaps[key]) delete supplyCacheMaps[key];
      supplyCacheAdj = FB.world.adj;
      supplySourceRevision++;
      supplyAllies = Object.create(null);
      for (const alliance of state.alliances || []) {
        supplyAllies[alliance.a] = alliance.b;
        supplyAllies[alliance.b] = alliance.a;
      }
      supplyControllers = Object.create(null);
      function controllerSignature(rid) {
        if (Object.prototype.hasOwnProperty.call(supplyControllers, rid)) return supplyControllers[rid];
        const parts = [], seen = Object.create(null);
        let cur = rid;
        while (cur && !seen[cur]) {
          seen[cur] = true;
          const realm = state.realms[cur];
          parts.push(cur, realm && realm.liege, realm && realm.alive, realm && realm.rebelFaction);
          cur = realm && realm.liege;
        }
        if (rid === 'player') {
          const homeOwner = state.owner[player.provinceId];
          parts.push(player.liege, player.tier, player.provinceId, homeOwner,
            player.liege && player.liege !== 'player' ? controllerSignature(player.liege) : null,
            homeOwner && homeOwner !== 'player' ? controllerSignature(homeOwner) : null);
        }
        return (supplyControllers[rid] = JSON.stringify(parts));
      }
      for (const rid in state.realms) controllerSignature(rid);
      controllerSignature('player'); controllerSignature(undefined);
      const diplomaticParts = [supplyAllies];
      if (FB.federateSupplyContracts) diplomaticParts.push(FB.federateSupplyContracts(state));
      for (const war of (FB.ordinaryWars ? FB.ordinaryWars(state) : [])) diplomaticParts.push([war.id, war.attacker, war.defender]);
      const holy = state.greatHolyWar;
      if (holy && holy.phase === 'active') diplomaticParts.push([holy.id, holy.participants]);
      supplyDiplomacy = JSON.stringify(diplomaticParts);
      const special = Object.create(null), grouped = Object.create(null);
      for (const pid of state.player.provs || []) special[pid] = true;
      for (const war of (FB.ordinaryWars ? FB.ordinaryWars(state) : [])) {
        for (const pid in war.occupations || {}) special[pid] = true;
      }
      for (const id in groups) for (const pid in groups[id].counties) special[pid] = true;
      for (const pid in FB.world.adj) {
        // Exceptional control remains county-specific; ordinary counties with
        // the same holder/owner share precisely the same friendliness rules.
        const key = special[pid] ? JSON.stringify(['county', pid]) :
          JSON.stringify(['controllers', state.holder && state.holder[pid], state.owner && state.owner[pid]]);
        if (!grouped[key]) grouped[key] = { key:key, counties:[], special:!!special[pid],
          controllers:JSON.stringify([controllerSignature(state.holder && state.holder[pid]),
            controllerSignature(state.owner && state.owner[pid])]) };
        grouped[key].counties.push(pid);
      }
      supplySourceGroups = Object.keys(grouped).map(function (key) { return grouped[key]; });
      supplyCacheState = state;
      supplyCacheWorld = FB.world;
      supplyCacheControlSignature = controlSignature;
      supplyCacheAllianceSignature = allianceSignature;
    }
    return supplyCacheMaps;
  }

  /* Campaign occupation can distinguish two hosts of the same realm.
     Relationship lookups are shared only during this map's construction. */
  function supplyDistanceMap(state, army, distCache) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return supplyDistanceMapUntimed(state, army, distCache);
    const entry = timing.enter('Army operation: supply distance lookup/build');
    try { return supplyDistanceMapUntimed(state, army, distCache); }
    finally { timing.leave(entry); }
  }
  function supplyDistanceKey(state, army) {
    const parts = [army.realm, army.warId || null];
    const serviceHost = FB.federateSupplyHostKey && FB.federateSupplyHostKey(state, army);
    if (serviceHost) parts.push(serviceHost);
    return JSON.stringify(parts);
  }
  function supplyDistanceMapUntimed(state, army, distCache) {
    const adj = (FB.world && FB.world.adj) || {};
    const key = supplyDistanceKey(state, army);
    const retained = distCache === supplyCacheMaps && supplyCacheState === state;
    let entry = distCache[key];
    const timing = FB.game && FB.game._fastForwardTiming;
    if (entry && retained && entry.revision === supplySourceRevision) {
      if (timing) timing.count('Supply distance cache hits');
      return entry.map;
    }
    const relations = { friendly:Object.create(null), hostile:Object.create(null),
      allies:retained ? supplyAllies : null };
    const frontier = [];
    const groups = retained ? supplySourceGroups : Object.keys(adj).map(function (pid) { return { counties:[pid], special:true }; });
    const answers = Object.create(null), previousAnswers = entry && entry.answers || {};
    const realmSignature = retained ? JSON.stringify([supplyControllers[army.realm], supplyControllers.player]) : null;
    const reuseControllers = entry && entry.realmSignature === realmSignature && entry.diplomacy === supplyDiplomacy;
    let step = timing && timing.enter('Supply build: friendly source scan');
    try {
      for (const group of groups) {
        const previous = reuseControllers && !group.special && previousAnswers[group.key];
        const signature = group.controllers;
        let friendly;
        if (previous && previous.signature === signature) {
          friendly = previous.friendly;
          if (timing) timing.count('Supply controller answers reused');
        } else {
          friendly = !!(FB.armyFriendlyProvince && FB.armyFriendlyProvince(state, army, group.counties[0], relations));
          if (timing) timing.count('Supply controller answers evaluated');
        }
        if (!group.special) answers[group.key] = { signature:signature, friendly:friendly };
        if (friendly) for (const pid of group.counties) frontier.push(pid);
      }
    } finally { if (timing) timing.leave(step); }
    const sources = frontier.slice().sort().join('|');
    if (timing) {
      timing.count('Supply source groups checked', groups.length);
      timing.count('Supply friendly sources', frontier.length);
    }
    if (entry && entry.sources === sources) {
      entry.revision = supplySourceRevision;
      entry.answers = answers;
      entry.realmSignature = realmSignature; entry.diplomacy = supplyDiplomacy;
      if (timing) { timing.count('Supply distance cache hits'); timing.count('Supply maps retained after control change'); }
      return entry.map;
    }
    const map = {};
    for (const pid of frontier) map[pid] = 0;
    if (timing) {
      timing.count('Supply distance maps built');
      timing.count('Supply rebuild for ' + key);
      step = timing.enter('Supply build: distance propagation');
    }
    try {
      for (let i = 0; i < frontier.length; i++) {
        const cur = frontier[i], next = map[cur] + 1;
        for (const nb in (adj[cur] || {})) {
          if (map[nb] === undefined) { map[nb] = next; frontier.push(nb); }
        }
      }
    } finally { if (timing) timing.leave(step); }
    distCache[key] = { map:map, sources:sources, revision:supplySourceRevision, answers:answers, realmSignature:realmSignature, diplomacy:supplyDiplomacy };
    return map;
  }

  function supplyDistance(state, army, distCache) {
    const adj = (FB.world && FB.world.adj) || {};
    if (!adj[army.at]) return 0;
    const d = supplyDistanceMap(state, army, distCache || {})[army.at];
    return d === undefined ? 0 : d;
  }

  /* the day's drain on neutral or hostile ground (0 on friendly land) */
  function supplyDrainPerDay(state, army, distCache) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return supplyDrainPerDayUntimed(state, army, distCache);
    const entry = timing.enter('Supply: drain calculation');
    try { return supplyDrainPerDayUntimed(state, army, distCache); }
    finally { timing.leave(entry); }
  }
  function supplyDrainPerDayUntimed(state, army, distCache) {
    if (FB.armyProvisionUse) return FB.armyProvisionUse(state, army);
    if (FB.armyFriendlyProvince && FB.armyFriendlyProvince(state, army, army.at)) {
      return 0;
    }
    const bal = B();
    const base = bal.supplyDrainBase === undefined ? 1.2 : bal.supplyDrainBase;
    // a season of hardship where the host stands (winter in temperate zones,
    // or hardship weather); the weather's drainMult multiplies the terrain
    const winter = !!state.date && FB.localSeasonHas(state, army.at, 'hardship');
    const winterMult = winter
      ? (bal.supplyWinterDrainMult === undefined ? 1.4 : bal.supplyWinterDrainMult)
      : 1;
    const depth = bal.supplyDistanceDepth === undefined
      ? 0.25 : bal.supplyDistanceDepth;
    const tech = FB.techBonus ? FB.techBonus(state, 'supply', army.realm) : 0;
    return Math.max(0, base * terrainDrainFactor(terrainOf(army.at)) *
      weatherDrainFactor(state, army.at) * winterMult * (1 + depth * supplyDistance(state, army, distCache)) *
      (1 - tech));
  }

  /* the day's refill on friendly ground */
  function supplyRecoverPerDay(state, army) {
    const timing = FB.game && FB.game._fastForwardTiming;
    if (!timing) return supplyRecoverPerDayUntimed(state, army);
    const entry = timing.enter('Supply: recovery calculation');
    try { return supplyRecoverPerDayUntimed(state, army); }
    finally { timing.leave(entry); }
  }
  function supplyRecoverPerDayUntimed(state, army) {
    const bal = B();
    let rate = bal.supplyRecoverRate === undefined ? 3 : bal.supplyRecoverRate;
    if (FB.fortAt && FB.fortAt(state, army.at)) {
      rate *= bal.supplyFortRecoverMult === undefined
        ? 1.5 : bal.supplyFortRecoverMult;
    }
    /* a war-worn county (development beaten below its bookmark baseline)
       resupplies poorly, floored at supplyDevastatedRecoverFloor */
    const pr = FB.world && FB.world.byId ? FB.world.byId[army.at] : null;
    if (pr && pr.dev0 && state.dev && state.dev[army.at] !== undefined) {
      rate *= FB.clamp(state.dev[army.at] / pr.dev0,
        bal.supplyDevastatedRecoverFloor === undefined
          ? 0.4 : bal.supplyDevastatedRecoverFloor,
        1);
    }
    rate *= 1 + (FB.techBonus ? FB.techBonus(state, 'supply', army.realm) : 0);
    return rate;
  }

  /* ---------- Economy as data: supply traditions ----------
     Field provisioning (js/logistics.js, FB.provisionArmy) owns the daily
     drain, purchases and requisition and reads its keys through
     FB.balanceFor. The distance drain and friendly-ground recovery above are
     the fallback for a build without js/logistics.js. Supply traditions
     resolved per host extend this region. */

  /* One host's daily consumption and local provisioning. The player hears
     the starvation news once, on the day the well runs dry. */
  function supplyTickHost(state, army, distCache) {
    const bal = B();
    const wasStarving = FB.hostSupply(army) <= 0;
    const drain = FB.provisionArmy ? 0 : supplyDrainPerDay(state, army, distCache);
    if (FB.provisionArmy) {
      FB.provisionArmy(state, army);
      if (army.supply >= (bal.supplyLowThreshold === undefined ? 30 : bal.supplyLowThreshold)) delete army.lowSupplyWarned;
    } else if (drain <= 0) {
      if (army.supply < 100) army.supply = Math.min(100, army.supply + supplyRecoverPerDay(state, army));
      if (army.supply >= (bal.supplyLowThreshold === undefined ? 30 : bal.supplyLowThreshold)) delete army.lowSupplyWarned;
      return;
    } else {
      army.supply = Math.max(0, army.supply - drain);
    }
    if (army.supply < (bal.supplyLowThreshold === undefined ? 30 : bal.supplyLowThreshold) &&
        !army.lowSupplyWarned) {
      army.lowSupplyWarned = true;
      if (army.realm === 'player') FB.news(state, FB.msg('news.army.low_supply',
        'The host at {province} is low on supplies. Reach a stocked market before starvation.',
        { province:provName(army.at) }));
    }
    if (army.supply > 0) return;
    if (army.men > 0) {
      const wasPrimary = primaryHost(state, army.realm) === army;
      const rate = bal.supplyAttritionPerDay === undefined
        ? 0.0025 : bal.supplyAttritionPerDay;
      const losses = FB.applyHostLosses(army,
        Math.max(1, Math.round(army.men * Math.max(0, rate))), state);
      FB.noteCohortLosses(state, army.realm, losses);
      if (army.realm === 'player' && FB.notePlayerWarTroopLosses) {
        FB.notePlayerWarTroopLosses(state, losses);
      }
      requestMap();
      /* hunger finishes what battle would: a host ground below the minimum
         disperses — a shattered primary waits out the full rearm clock, a
         lost detachment the shorter detachmentRearmDays */
      if (army.men < (bal.armyMinMen || 40)) {
        noteHostDestroyed(state, army, wasPrimary);
        if (army.realm === 'player') {
          FB.news(state, FB.msg('news.army.host_scatters',
            '🥀 Hunger scatters the starving host at {province} — the survivors slip home.',
            { province: provName(army.at) }));
        }
        disband(state, army);
        return;
      }
    }
    if (army.realm === 'player' && !wasStarving) {
      FB.news(state, FB.msg('news.army.host_starving',
        '🥀 The host at {province} has exhausted its supplies — hunger thins its ranks daily until it reaches friendly land.',
        { province: provName(army.at) }));
    }
  }

  /* the Land tab / war status readout */
  FB.hostSupplyStatus = function (state, army) {
    if (!army) return null;
    const bal = B();
    const supply = FB.hostSupply(army);
    const low = bal.supplyLowThreshold === undefined ? 30 : bal.supplyLowThreshold;
    const friendly = !!(FB.armyFriendlyProvince &&
      FB.armyFriendlyProvince(state, army, army.at));
    let daysToAttrition = null;
    const provision = !army.rebellionId && FB.armyProvisionQuote ? FB.armyProvisionQuote(state, army) : null;
    if (!army.rebellionId && supply > 0) {
      const drain = provision ? (provision.reason === 'reserve' ? 0 : Math.max(0, -provision.net))
        : friendly ? 0 : supplyDrainPerDay(state, army, {});
      if (drain > 0) daysToAttrition = Math.ceil(supply / drain);
    }
    return {
      supply: supply,
      status: supply <= 0 ? 'starving' : (supply < low ? 'low' : 'good'),
      friendly: friendly,
      daysToAttrition: daysToAttrition,
      provisioning:provision
    };
  };

  FB.armyTick = function (state) {
    const timing = FB.game && FB.game._fastForwardTiming;
    let phase = timing && timing.enter('Army phase: campaign setup');
    let musterStep = null;
    try {
      if (FB.ensureWars) FB.ensureWars(state);
      if (FB.campaignDaily) FB.campaignDaily(state);
      if (FB.assignCampaignHosts) FB.assignCampaignHosts(state);
      FB.armiesEnsure(state);
      if (FB.siegeSupport) {
        FB.siegeSupport.tick(state);
        FB.siegeSupport.runAI(state, state.armies);
      }
      const p = state.player;
      if (p.militaryCommand && !FB.activeMilitaryCommand(state)) {
        FB.endMilitaryCommand(state);
      }
      if (timing) { timing.leave(phase); phase = timing.enter('Army phase: muster and disband'); }
      if (timing) { if (musterStep) timing.leave(musterStep); musterStep = timing.enter('Muster: war/realm lookup'); }
      const musterOrder = realmMusterOrder(state);
      const warring = warringMap(state, musterOrder);
      if (FB.rebellionWarringRealms) FB.rebellionWarringRealms(state, warring);
      const sovereignIds = activeRealmIds(warring, musterOrder);
      /* read once per tick: nothing in the raise/disband/order steps below
         mutates the pledge, the campaign, or the player's sovereignty */
      const playerGhwHost = !!(FB.playerGreatHolyWarHostActive &&
        FB.playerGreatHolyWarHostActive(state));
      let anyWar = false;
      for (const warringRealm in warring) {
        if (warring[warringRealm]) { anyWar = true; break; }
      }
      /* In peacetime there is no host to raise, order, supply, reinforce, or
         match for battle. Replacement cohorts still mature on their exact day,
         but the rest of the field-army pipeline is pure no-op work. */
      if (!state.armies.length && !anyWar && !playerGhwHost) {
        cohortTick(state);
        return;
      }
      // Share projections only within this muster phase. Orders, movement,
      // battles and the next day always observe fresh recruitment inputs.
      const musterProjections = Object.create(null), defendingRealms = Object.create(null);
      const musterCountyInputs = Object.create(null), musterCountyHosts = Object.create(null), musterContext = {};
      let fiscalPolicy;
      function militaryPolicy() {
        if (fiscalPolicy === undefined) fiscalPolicy = FB.treasuryMilitaryPolicy ? FB.treasuryMilitaryPolicy(state, true) : null;
        return fiscalPolicy;
      }
      for (const host of state.armies) {
        (musterCountyHosts[host.at] || (musterCountyHosts[host.at] = [])).push(host);
      }
      if (p.war && !p.war.defending) defendingRealms[p.war.enemy] = true;
      if (FB.ordinaryWars) {
        for (const war of FB.ordinaryWars(state)) {
          const attacker = state.realms[war.attacker];
          if (attacker && attacker.alive) defendingRealms[war.defender] = true;
        }
      } else {
        for (const rid in state.realms) {
          const attacker = state.realms[rid];
          if (attacker && attacker.alive && attacker.war && attacker.war.enemy) defendingRealms[attacker.war.enemy] = true;
        }
      }
      function musterProjection(rid, reason) {
        if (timing) timing.count('Muster projection requests: ' + reason);
        if (!musterProjections[rid]) {
          if (timing) timing.count('Muster projections built for ' + rid);
          const territory = FB.recruitmentTerritory(state, rid, musterCountyHosts);
          musterProjections[rid] = { territory:territory, defending:!!defendingRealms[rid],
            capacity:territory.rally ? FB.aiBaseHost(state, rid, territory, musterCountyInputs, musterContext) : 0 };
        } else if (timing) timing.count('Muster projection cache hits');
        return musterProjections[rid];
      }
      if (timing) { if (musterStep) timing.leave(musterStep); musterStep = timing.enter('Muster: allied troop refresh'); }
      const hostsByRealm = {};
      for (const a of state.armies) {
        (hostsByRealm[a.realm] = hostsByRealm[a.realm] || []).push(a);
        if (a.allied && a.allied.men) {
          const current = FB.alliedReinforcement
            ? FB.alliedReinforcement(state, a.realm, function (rid) {
              return rid === 'player' ? FB.playerLevy(state) : musterProjection(rid, 'allied refresh').capacity;
            }) : { ally: null, men: 0 };
          if (current.ally !== a.allied.ally || !current.men) {
            FB.hostUnits(a);
            const gone = Math.min(a.allied.men, a.units.levy || 0, a.men);
            a.units.levy -= gone;
            a.men -= gone;
            a.size = Math.max(a.men, (a.size || a.men) - gone);
            a.allied = null;
            for (const projected in musterProjections) delete musterProjections[projected];
            requestMap();
          }
        }
      }

      if (timing) { if (musterStep) timing.leave(musterStep); musterStep = timing.enter('Muster: new-host checks'); }
      // sovereigns at war raise their host (the player musters by deed/event)
      for (let sovereignIndex = 0; sovereignIndex < sovereignIds.length;
          sovereignIndex++) {
        const id = sovereignIds[sovereignIndex];
        const r = state.realms[id];
        if (!warring[id] || (hostsByRealm[id] && hostsByRealm[id].length)) continue;
        const down = state.armyDown[id];
        if (down !== undefined && state.turn - down < B().armyRearmDays) continue;
        if (FB.treasuryRetrenching && FB.treasuryRetrenching(state, id)) continue;
        if (FB.treasuryRetryReady && !FB.treasuryRetryReady(state, id, 'muster')) continue;
        const raised = raiseAIHost(state, id, function () {
          const projection = musterProjection(id, 'new host');
          projection.getPolicy = militaryPolicy;
          return projection;
        });
        if (timing) timing.count(raised ? 'Muster new hosts raised' : 'Muster raise attempts failed');
        if (raised) {
          hostsByRealm[id] = [raised];
          (musterCountyHosts[raised.at] || (musterCountyHosts[raised.at] = [])).push(raised);
          // A newly raised defender can lift a blockade for a later realm.
          for (const projected in musterProjections) delete musterProjections[projected];
        }
      }

      /* strong aggressors divide their strength: a realm whose muster clears
         balance.aiMultiHostStrength splits off a detachment (capped by
         balance.aiMaxHosts) while it prosecutes an offensive war — the main
         host hunts, the second banner screens and besieges. A destroyed
         detachment re-forms only after balance.detachmentRearmDays. */
      if (timing) { if (musterStep) timing.leave(musterStep); musterStep = timing.enter('Muster: detachment checks'); }
      const aiMaxHosts = B().aiMaxHosts === undefined ? 2 : B().aiMaxHosts;
      const multiStrength = B().aiMultiHostStrength === undefined
        ? Infinity : B().aiMultiHostStrength;
      const detachmentFrac = B().aiDetachmentFrac === undefined
        ? 0.35 : B().aiDetachmentFrac;
      const detachmentRearm = B().detachmentRearmDays === undefined
        ? 25 : B().detachmentRearmDays;
      const minMen = B().armyMinMen || 40;
      for (let sovereignIndex = 0; sovereignIndex < sovereignIds.length;
          sovereignIndex++) {
        const id = sovereignIds[sovereignIndex];
        const r = state.realms[id];
        const hosts = hostsByRealm[id];
        if (!warring[id] || !hosts || hosts.length !== 1 ||
            hosts.length >= aiMaxHosts) continue;
        const offensive = !!(r.war && r.war.enemy) ||
          (FB.greatHolyWarCamp && FB.greatHolyWarCamp(state, id) === 'attackers');
        // Only an attacker's host is asked who commands it: that reads more.
        if (!offensive || FB.playerControlsHost(state, hosts[0])) continue;
        if (FB.treasuryRetrenching && FB.treasuryRetrenching(state, id)) continue;
        if (FB.treasuryRetryReady && !FB.treasuryRetryReady(state, id, 'detachment')) continue;
        const detachDown = (state.armyDetachmentDown || {})[id];
        if (detachDown !== undefined &&
            state.turn - detachDown < detachmentRearm) continue;
        const primary = hosts[0];
        if (primary.mobileFollowing) continue;
        if (primary.broken !== undefined) continue; // a routed host does not divide
        const target = Math.round(primary.men * detachmentFrac);
        if (target < minMen || primary.men - target < minMen) continue;
        // Splitting adds another camp's fixed cost. Quote conservatively as
        // an additional levy host before any expensive capacity projection.
        if (FB.treasuryApproveHost && !FB.treasuryApproveHost(state,
            { id:'detachment:' + id, realm:id, at:primary.at, men:target,
              units:{ levy:target }, supply:FB.hostSupply(primary) }, militaryPolicy(), false, 'detachment')) continue;
        if (musterProjection(id, 'detachment').capacity < multiStrength) {
          if (timing) timing.count('Muster detachment rejected: capacity');
          continue;
        }
        if (timing) timing.count('Muster detachments created');
        const detachment = splitOffHost(state, primary, target);
        hosts.push(detachment);
        (musterCountyHosts[detachment.at] || (musterCountyHosts[detachment.at] = [])).push(detachment);
        for (const projected in musterProjections) delete musterProjections[projected];
        if (state.player.war && state.player.war.enemy === id) {
          FB.news(state, FB.msg('news.army.enemy_divides',
            '🚩 {realm} divides its strength — a second host takes the field.',
            { realm: FB.realmNameParam(state, r) }));
        }
      }

      if (timing) { if (musterStep) timing.leave(musterStep); musterStep = timing.enter('Muster: peace/disband checks'); }
      // peace: hosts go home — this one rule covers every way a war can end
      for (let i = state.armies.length - 1; i >= 0; i--) {
        const a = state.armies[i];
        if (a.realm === 'player') {
          if (FB.scenarioHostStanding(state, a) ||
              FB.federateHostStanding && FB.federateHostStanding(state, a)) continue;
          if (!p.war && !playerGhwHost && !warring.player) {
            disband(state, a);
            FB.news(state, FB.msg('news.army.disbands',
              '🏳 The war is done — the host disbands to hearth and field.', {}));
          }
          continue;
        }
        if (a.rebellionId && FB.rebellionById && FB.rebellionById(state, a.rebellionId)) continue;
        const r = state.realms[a.realm];
        if (FB.treasuryRetrenching && FB.treasuryRetrenching(state, a.realm) &&
            !a.moveLeft && ((state.holder || {})[a.at] || state.owner[a.at]) === a.realm &&
            !(musterCountyHosts[a.at] || []).some(function (other) {
              return other !== a && other.men > 0 && FB.armiesHostile(state, a, other);
            }) &&
            !FB.recruitmentCountyBlocked(state, a.realm, a.at)) {
          state.armyDown[a.realm] = state.turn;
          disband(state, a); continue;
        }
        // a scenario host is not disbanded at peace before its own end turn
        if (FB.scenarioHostStanding(state, a) ||
            FB.federateHostStanding && FB.federateHostStanding(state, a)) continue;
        if (!r || !r.alive || !warring[a.realm]) disband(state, a);
      }

      if (timing) { timing.leave(musterStep); musterStep = null; timing.leave(phase); phase = timing.enter('Army phase: orders'); }
      // orders & marches
      const autoHosts = FB.game.auto && FB.game.auto.hosts;
      if (!autoHosts || autoHosts === 'manual') {
        FB.enforceManualHostControl(state);
      }
      // automated command re-raises a destroyed host once the rearm window passes
      if (autoHosts && autoHosts !== 'manual' &&
          (p.war || playerGhwHost || warring.player) &&
          !(hostsByRealm['player'] && hostsByRealm['player'].length)) {
        FB.raisePlayerHost(state);
      }
      /* One primary lookup table replaces hostOf() per AI banner. hostOf()
         repairs and scans the complete army list, which made multi-host wars
         quadratic before the orders phase had even considered a route. */
      const primaryByRealm = {};
      for (const army of state.armies) {
        const primary = primaryByRealm[army.realm];
        if (!primary || army.men > primary.men) {
          primaryByRealm[army.realm] = army;
        }
      }
      /* Choose every host's order against the same start-of-day positions.
         Marching inside this loop made the result depend on array order: an AI
         banner processed after the player could see the county the player had
         just entered, retarget across one adjacent leg, and join a battle in
         that same tick. */
      const previousQueries = orderQueries;
      orderQueries = { state:state, enemies:Object.create(null), pursuit:new WeakMap(), routes:new WeakMap(), power:new WeakMap(), forts:new WeakMap(),
        hostility:Object.create(null), byCounty:Object.create(null), holyGoals:Object.create(null), fortRelations:Object.create(null) };
      for (const army of state.armies) {
        (orderQueries.byCounty[army.at] || (orderQueries.byCounty[army.at] = [])).push(army);
      }
      try {
        const coordinated = FB.armyOffensiveCoordination(state, autoHosts);
        for (const a of state.armies) {
          if (a.path && a.path.length && FB.fortBlocksArmy &&
              FB.fortBlocksArmy(state, a.at, a) &&
              a.path[0] !== a.from &&
              !(FB.armyFriendlyProvince &&
                FB.armyFriendlyProvince(state, a, a.path[0]))) {
            /* Save repair or a control change can make a once-valid onward leg
               stale while the host is already standing inside the fort. */
            a.path = [];
            a.goal = null;
            a.moveLeft = 0;
          }
          const commandedByPlayer = a.realm !== 'player' &&
            FB.playerControlsHost(state, a);
          if (FB.expeditionPrograms && FB.expeditionPrograms.ownsOrders(state, a)) {
            /* Bounded program intent retains its explicit route or quiet
               ending. Movement, combat and forced retreat remain canonical. */
          } else if (Object.prototype.hasOwnProperty.call(coordinated.goals, a.id)) {
            if (FB.orderArmy(state, a, coordinated.goals[a.id])) a.automatedOrder = 1;
          } else if (a.rebellionId && FB.rebelArmyGoal) {
            const goal = FB.rebelArmyGoal(state, a);
            if (goal && (goal !== a.goal || (!a.path.length && goal !== a.at))) FB.orderArmy(state, a, goal);
          } else if (FB.federateHostTravelling && FB.federateHostTravelling(state, a)) {
            /* The moving polity owns this route; a force campaign still
               delegates tactical orders to the ordinary war AI. */
          } else if (a.scenarioCourtEscort && a.goal) {
            /* A court escort follows its quoted ordinary route; the story
               that set the flag clears it when the court stops moving. */
          } else if (a.realm !== 'player' && !commandedByPlayer) {
            let goal = aiGoal(state, a, warring, primaryByRealm);
            if (!(a.broken !== undefined && state.turn - a.broken < 40) &&
                !(FB.fortPinnedStatus && FB.fortPinnedStatus(state, a)) &&
                !FB.armyCanPursue(state, a, goal)) {
              goal = FB.armyRegroupGoal(state, a) || a.at;
            }
            if (goal !== a.goal || ((!a.path || !a.path.length) && goal !== a.at && a.moveLeft <= 0)) {
              FB.orderArmy(state, a, goal);
            }
          } else if (a.realm === 'player' && autoHosts &&
              autoHosts !== 'manual') {
            /* automated command: the stance steers only an idle host — a route
               tapped by hand (a.manual) plays out untouched, a hand-halted host
               (a.holdManual) holds, and the council's hunt is superseded */
            a.huntPrey = null;
            if (a.manual && !(a.path && a.path.length) && a.moveLeft <= 0) a.manual = 0;
            if (!a.holdManual && !a.manual) {
              const pgoal = playerGoal(state, a, autoHosts);
              if (pgoal !== a.goal || ((!a.path || !a.path.length) && pgoal !== a.at && a.moveLeft <= 0)) {
                if (FB.orderArmy(state, a, pgoal)) a.automatedOrder = 1;
              }
            }
          } else if (a.huntPrey) {
            // a hunting host tracks its prey day by day, not where it was —
            // looked up live, since the disband loop above may have removed it
            const prey = primaryByRealm[a.huntPrey];
            if (!prey || !FB.armiesHostile(state, a, prey)) a.huntPrey = null;
            else if (prey.at !== a.goal) FB.orderArmy(state, a, prey.at);
          }
        }
        coordinated.marches.forEach(function (group) {
          const next = group[0].path && group[0].path[0];
          if (!next || !group.every(function (a) { return a.at === group[0].at && a.path && a.path[0] === next; })) return;
          const days = group.reduce(function (n, a) { return Math.max(n, a.moveLeft); }, 0);
          group.forEach(function (a) { a.moveLeft = days; });
        });
      } finally { orderQueries = previousQueries; }
      /* Only after all orders are fixed do hosts advance. The battle scan below
         therefore sees genuine end-of-day co-location; adjacency alone never
         creates contact. */
      if (timing) { timing.leave(phase); phase = timing.enter('Army phase: movement'); }
      for (const a of state.armies) march(state, a);

      if (timing) { timing.leave(phase); phase = timing.enter('Army phase: reinforcement and cohorts'); }
      /* Campaign desertion is expressed as a seasonal fraction but resolved
         daily. Fractional expected losses use the saved RNG stream. */
      const playerHost = primaryHost(state, 'player');
      const desertion = playerHost && playerHost.warId === 'holy' && FB.campaignHostModBonus
        ? Math.max(0, FB.campaignHostModBonus(state, 'desertion')) : 0;
      if (playerHost && playerHost.men > 0 && desertion) {
        const expected = playerHost.men * desertion / 90;
        let lost = Math.floor(expected);
        const fraction = expected - lost;
        if (fraction > 0 && FB.rng() < fraction) lost++;
        if (lost > 0) {
          const deserters = FB.applyHostLosses(playerHost,
            Math.min(playerHost.men, lost), state);
          FB.noteCohortLosses(state, 'player', deserters);
          requestMap();
        }
      }

      // levies trickle back while a host rests on its sovereign's own land —
      // fresh peasants from the fields; slain professionals return only as
      // drilled cohort replacements, which claim the room first
      cohortTick(state);
      let reinforcementChanged = false;
      let reinforcementCompleted = false;
      const recruitRoom = {};
      let reinforcementPolicy;
      for (const a of state.armies) {
        if (a.rebellionId || a.mobileFollowing) continue;
        if (a.size === undefined) a.size = a.men; // hosts from before ranks refilled
        FB.hostUnits(a); // hosts from before levy tiers
        if (a.men >= a.size || a.moveLeft > 0) continue;
        if (FB.treasuryRetrenching && FB.treasuryRetrenching(state, a.realm)) continue;
        if (FB.treasuryRetryReady && !FB.treasuryRetryReady(state, a.realm, 'reinforce')) continue;
        // a starving host eats before it fills its ranks
        if (FB.hostSupply(a) <= 0) continue;
        const own = FB.armyFriendlyProvince
          ? FB.armyFriendlyProvince(state, a, a.at)
          : (a.realm === 'player'
              ? ((p.provs && p.provs.indexOf(a.at) >= 0) || (state.holder && state.holder[a.at] === 'player'))
              : state.owner[a.at] === a.realm);
        if (own && !FB.recruitmentCountyBlocked(state, a.realm, a.at)) {
          if (a.realm !== 'player' && FB.treasuryApproveHost) {
            if (reinforcementPolicy === undefined) reinforcementPolicy = FB.treasuryMilitaryPolicy(state, true);
            const additions = cohortMusterAdditions(state, a.realm, a.size - a.men);
            const proposed = Object.assign({}, a, { units:Object.assign({}, a.units), men:a.size });
            let professional = 0;
            for (const key in additions) { proposed.units[key] = (proposed.units[key] || 0) + additions[key]; professional += additions[key]; }
            proposed.units.levy += Math.max(0, a.size - a.men - professional);
            if (!FB.treasuryApproveHost(state, proposed, reinforcementPolicy, false, 'reinforce')) continue;
          }
          if (recruitRoom[a.realm] === undefined) {
            const territory = FB.recruitmentTerritory(state, a.realm);
            const plan = a.realm === 'player' ? playerMusterPlan(state) : null;
            let capacity = a.realm === 'player' ? (plan ? plan.men : 0) : FB.aiBaseHost(state, a.realm, territory);
            let serving = 0;
            for (const host of state.armies) {
              if (host.realm !== a.realm) continue;
              serving += host.men;
              if (a.realm !== 'player' && host.allied) capacity += host.allied.men || 0;
            }
            recruitRoom[a.realm] = territory.rally ? Math.max(0, Math.floor(capacity - serving)) : 0;
          }
          const beforeMen = a.men;
          const joined = cohortJoinHost(state, a, Math.min(a.size - a.men, recruitRoom[a.realm]));
          recruitRoom[a.realm] -= joined;
          const room = Math.min(a.size - a.men, recruitRoom[a.realm]);
          if (room > 0) {
            const add = Math.min(room, Math.max(1, Math.round(a.size * (B().armyReinforceRate || 0.02))));
            a.units.levy += add;
            a.men += add;
            recruitRoom[a.realm] -= add;
          }
          if (a.men > beforeMen) {
            reinforcementChanged = true;
            if (a.men >= a.size) reinforcementCompleted = true;
          }
        }
      }
      /* Exact counts remain live in the daily panels. A stationary host's map
         label can wait a few days: one global cadence prevents many damaged,
         staggered hosts from collectively forcing a full canvas paint on every
         tick. Completion is immediate so the final strength never stays stale. */
      if (reinforcementChanged &&
          (reinforcementCompleted ||
           state.turn % REINFORCEMENT_MAP_INTERVAL_DAYS === 0)) {
        requestMap();
      }

      /* supply lines: refill on friendly land, drain and starve abroad. The
         phase runs after the day's march so the price is paid at the ground
         the host ends on, and after reinforcement so a host that limped home
         at 0 supply eats before it fills its ranks; battles below still read
         today's supply. One friendly-distance map per host realm is retained
         until borders, hierarchy, development, or alliances change.
         Starvation can disband a host, so the loop walks a snapshot. */
      if (timing) { timing.leave(phase); phase = timing.enter('Army phase: supply'); }
      const supplyDistances = FB.provisionArmy ? null : retainedSupplyDistanceMaps(state);
      const fiscalBatch = FB.treasuryMilitaryBatch && FB.treasuryMilitaryBatch(state);
      for (const a of state.armies.slice()) {
        if (timing) {
          timing.count('Workload: host-days');
          timing.count('Workload: soldier-days', a.men || 0);
          if (a.warId === 'holy') timing.count('Workload: holy-war host-days');
          if (a.moveLeft > 0 || (a.path && a.path.length)) timing.count('Workload: marching host-days');
          if (a.supply !== undefined && a.supply <= 0) timing.count('Workload: starving host-days');
        }
        if (a.rebellionId) { a.supply = 100; continue; }
        if (fiscalBatch) FB.treasuryAccrueHost(state, a, fiscalBatch);
        supplyTickHost(state, a, supplyDistances);
      }
      if (fiscalBatch) FB.treasuryCommitMilitary(state, fiscalBatch);

      /* battles: hostile camps sharing a province (one clash per province per
         day). Hosts that are not mutually hostile fight as one side — the
         same folding the allied reinforcement rule applies. */
      if (timing) { timing.leave(phase); phase = timing.enter('Army phase: battle matching and resolution'); }
      const byProv = {};
      for (const a of state.armies) (byProv[a.at] = byProv[a.at] || []).push(a);
      for (const pid in byProv) {
        const here = byProv[pid];
        if (here.length < 2) continue;
        const sides = [];
        for (const host of here) {
          /* rout grace: a freshly broken host is left to limp home — without
             this, a host beaten on its own capital cannot flee (orderArmy
             treats home as a halt) and the same battle re-fought daily */
          if (host.broken !== undefined &&
              state.turn - host.broken < B().armyRoutDays) continue;
          let placed = null;
          for (const side of sides) {
            const sharedHolyCamp = host.warId === 'holy' && side[0].warId === 'holy' &&
              FB.greatHolyWarCamp(state, host.realm) === FB.greatHolyWarCamp(state, side[0].realm);
            if ((side[0].realm === host.realm || sharedHolyCamp) &&
                side.every(function (other) { return !FB.armiesHostile(state, other, host); })) { placed = side; break; }
          }
          if (placed) placed.push(host);
          else sides.push([host]);
        }
        if (sides.length < 2) continue;
        /* the two strongest camps meet; the rest stand clear of the fray.
           Ties break on the lead host's id so the pick is deterministic. */
        sides.sort(function (x, y) {
          const byStrength = sideMen(y) - sideMen(x);
          if (byStrength) return byStrength;
          const xid = leadHost(x).id, yid = leadHost(y).id;
          return xid < yid ? -1 : xid > yid ? 1 : 0;
        });
        let fought = false;
        for (let i = 0; i < sides.length && !fought; i++) {
          for (let j = i + 1; j < sides.length; j++) {
            if (!sides[i].some(function (a) { return sides[j].some(function (b) { return FB.armiesHostile(state, a, b); }); })) continue;
            resolveBattle(state, pid, sides[i], sides[j]);
            fought = true; break;
          }
        }
      }

      if (FB.siegeSupport) FB.siegeSupport.tick(state);
      if (timing) { timing.leave(phase); phase = timing.enter('Army phase: sieges and rebellions'); }
      /* Arrival establishes a siege before the next random event slot or
         seasonal pulse. Queue its one-per-war story only after today's battles
         have decided whether the ground is genuinely uncontested. */
      if (FB.rebellionsAfterArmies) FB.rebellionsAfterArmies(state);
      if (FB.maybeQueuePlayerSiegeEvent) {
        FB.maybeQueuePlayerSiegeEvent(state);
      }
    } finally { if (timing) { if (musterStep) timing.leave(musterStep); timing.leave(phase); } }
  };

  /* ---------- selection & tap handling ---------- */

  let selId = null;
  FB.selectedArmy = function (state) {
    if (!selId) return null;
    /* Rendering asks this on every pan frame. Army repair belongs to load
       and the daily tick; selection only needs the already-live id lookup. */
    for (const a of state.armies || []) {
      if (a.id === selId && a.men > 0 &&
          FB.playerControlsHost(state, a)) return a;
    }
    selId = null;
    return null;
  };
  FB.selectArmy = function (id) { selId = id || null; };

  function hostProvinceIndex(state, army) {
    if (!state || !state.armies || !army) return { index: 0, total: 1 };
    let total = 0, index = 0;
    for (let i = 0; i < state.armies.length; i++) {
      const a = state.armies[i];
      if (a.at === army.at) {
        if (a === army || a.id === army.id) index = total;
        total++;
      }
    }
    return { index: index, total: total };
  }

  function provinceSettlementPoints(state, pid) {
    const list = (FB.world && FB.world.sitesByProv && FB.world.sitesByProv[pid])
      ? FB.world.sitesByProv[pid].list : null;
    if (list && list.length) {
      const out = [];
      const count = FB.settlementVisibleCount ? FB.settlementVisibleCount(state, pid) : list.length;
      for (let i = 0; i < count && i < list.length; i++) {
        out.push({ x: list[i].x, y: list[i].y });
      }
      if (out.length) return out;
    }
    const pa = FB.world && FB.world.byId ? FB.world.byId[pid] : null;
    return pa ? [{ x: pa.cx, y: pa.cy }] : [];
  }

  /* Symmetric non-overlapping distribution around the province centroid and
     clear of any settlement in the province. Roomy counties use the full
     authored fan; cramped borders fall back to the clearest valid point. */
  function hostWorldPosition(state, army, z, dpr, knownLoc, knownSites,
      knownHosts) {
    const pa = FB.world && FB.world.byId ? FB.world.byId[army.at] : null;
    if (!pa) return [0, 0];
    const loc = knownLoc || hostProvinceIndex(state, army);
    const total = loc.total;
    const index = loc.index;

    z = z || (FB.map && FB.map.zoom) || 1;
    dpr = dpr || (FB.map && FB.map.dpr) || 1;
    const u = Math.max(15, 14 + Math.min(8, z * 1.25)) * dpr;
    const uW = u / z;

    const sites = knownSites || provinceSettlementPoints(state, army.at);
    const s0 = sites[0] || { x: pa.cx, y: pa.cy };

    let baseAngle = -Math.PI / 2; // North of settlement
    const dcx = pa.cx - s0.x, dcy = pa.cy - s0.y;
    if (dcx * dcx + dcy * dcy > 0.01) {
      baseAngle = Math.atan2(dcy, dcx);
    }

    let ang = baseAngle;
    let dist = 2.4 * uW;

    if (total === 1) {
      ang = baseAngle;
      dist = 2.3 * uW;
    } else if (total === 2) {
      const spread = 1.2;
      ang = baseAngle + (index === 0 ? -spread / 2 : spread / 2);
      dist = 2.5 * uW;
    } else if (total === 3) {
      /* Three banners otherwise crowd together when the county edge pulls
         the outer rays inward. A wider fan keeps every marker directly
         tappable even after that boundary correction. */
      const spread = 2.2;
      ang = baseAngle + (index - 1) * (spread / 2);
      dist = (index === 1 ? 2.8 : 2.7) * uW;
    } else {
      const step = Math.min(Math.PI / 2, 2.6 / total);
      ang = baseAngle + (index - (total - 1) / 2) * step;
      dist = (2.5 + (index % 2) * 0.4) * uW;
    }

    let hx = s0.x + Math.cos(ang) * dist;
    let hy = s0.y + Math.sin(ang) * dist;

    for (let si = 1; si < sites.length; si++) {
      const st = sites[si];
      const sdx = hx - st.x, sdy = hy - st.y;
      const sd = Math.hypot(sdx, sdy);
      const minSd = 2.2 * uW;
      if (sd < minSd && sd > 0.001) {
        const push = (minSd - sd) / sd;
        hx += sdx * push;
        hy += sdy * push;
      }
    }

    // Ensure the host is NEVER placed outside its own county (never across borders into neighboring counties)
    if (FB.provinceAtGrid && FB.world && FB.world.grid) {
      let testPr = FB.provinceAtGrid(hx, hy);
      if (!testPr || testPr.id !== army.at) {
        // Step back along the ray toward s0 until inside the county. Fine
        // steps preserve useful marker clearance along narrow boundaries.
        for (let step = 0.95; step >= 0; step -= 0.05) {
          const tx = s0.x + (hx - s0.x) * step;
          const ty = s0.y + (hy - s0.y) * step;
          testPr = FB.provinceAtGrid(tx, ty);
          if (testPr && testPr.id === army.at) {
            hx = tx;
            hy = ty;
            break;
          }
        }
        if (!testPr || testPr.id !== army.at) {
          hx = s0.x;
          hy = s0.y;
        }
      }
    }

    /* A border clamp can pull an outer banner back onto the county seat even
       though another angle has ample room. Search a small deterministic ring
       only when the clamped point is crowded, maximizing its clearance from
       every visible settlement and banner already placed in this county. */
    const clearanceFrom = function (x, y) {
      let clear = Infinity;
      const occupied = (knownHosts || []).concat(sites);
      for (let i = 0; i < occupied.length; i++) {
        const dx = x - occupied[i].x, dy = y - occupied[i].y;
        clear = Math.min(clear, Math.hypot(dx, dy));
      }
      return clear;
    };
    const minimumClearance = 16 * dpr / z;
    let bestClearance = clearanceFrom(hx, hy);
    if (bestClearance < minimumClearance && FB.provinceAtGrid &&
        FB.world && FB.world.grid) {
      let bestX = hx, bestY = hy;
      const radii = [dist, 2.8 * uW, 2.4 * uW, 2 * uW,
        1.6 * uW, 1.2 * uW, 1.1 * uW, uW, 0.95 * uW];
      for (let ri = 0; ri < radii.length; ri++) {
        for (let ai = 0; ai < 32; ai++) {
          const candidateAngle = ang + ai * Math.PI / 16;
          const tx = s0.x + Math.cos(candidateAngle) * radii[ri];
          const ty = s0.y + Math.sin(candidateAngle) * radii[ri];
          const candidateProvince = FB.provinceAtGrid(tx, ty);
          if (!candidateProvince || candidateProvince.id !== army.at) continue;
          const candidateClearance = clearanceFrom(tx, ty);
          if (candidateClearance > bestClearance) {
            bestClearance = candidateClearance;
            bestX = tx;
            bestY = ty;
          }
        }
      }
      hx = bestX;
      hy = bestY;
    }

    return [hx, hy];
  }

  /* Marker placement depends on army state and zoom, never on the viewport.
     Keep it across the many render passes produced by one pan gesture and
     across quiet war days. A season key covers settlement-layout changes;
     requestMap's revision covers splits, merges, arrivals, and other visible
     army mutations. */
  let armyLayoutCache = null;
  function armyRenderLayout(state, z, dpr) {
    const count = state && state.armies ? state.armies.length : 0;
    const seasonKey = state.date
      ? state.date.year + '|' + state.date.season : '';
    if (armyLayoutCache && armyLayoutCache.state === state &&
        armyLayoutCache.world === FB.world &&
        armyLayoutCache.armies === state.armies &&
        armyLayoutCache.seasonKey === seasonKey &&
        armyLayoutCache.revision === armyRenderRevision &&
        armyLayoutCache.zoom === z && armyLayoutCache.dpr === dpr &&
        armyLayoutCache.count === count) {
      return armyLayoutCache;
    }
    const byProv = {};
    const positions = {};
    const stackCounts = {};
    for (const army of state.armies) {
      (byProv[army.at] = byProv[army.at] || []).push(army);
      const stackKey = army.at + '|' + army.realm;
      stackCounts[stackKey] = (stackCounts[stackKey] || 0) + 1;
    }
    for (const pid in byProv) {
      const hosts = byProv[pid];
      const sites = provinceSettlementPoints(state, pid);
      const placed = [];
      for (let i = 0; i < hosts.length; i++) {
        positions[hosts[i].id] = hostWorldPosition(
          state, hosts[i], z, dpr, { index:i, total:hosts.length }, sites,
          placed);
        placed.push({
          x:positions[hosts[i].id][0],
          y:positions[hosts[i].id][1]
        });
      }
    }
    /* A host nearer the viewer (larger world y) paints over a farther one.
       The order depends only on positions, so it is kept with them. */
    const order = state.armies.map(function (army, index) {
      const pos = positions[army.id] || [0, 0];
      return { army:army, index:index, y:pos[1] };
    }).sort(function (p, q) { return p.y - q.y || p.index - q.index; })
      .map(function (row) { return row.army; });
    armyLayoutCache = {
      state:state, world:FB.world, armies:state.armies, seasonKey:seasonKey,
      revision:armyRenderRevision, zoom:z, dpr:dpr, count:count,
      byProv:byProv, positions:positions, stackCounts:stackCounts, order:order,
      cutOff:{}, cutOffTurn:state.turn
    };
    return armyLayoutCache;
  }

  FB.armyWorldPos = function (state, army) {
    const z = (FB.map && FB.map.zoom) || 1;
    const dpr = (FB.map && FB.map.dpr) || 1;
    const layout = armyRenderLayout(state, z, dpr);
    return layout.positions[army.id] || hostWorldPosition(state, army, z, dpr);
  };

  FB.armyAtWorld = function (state, wx, wy, tol) {
    FB.armiesEnsure(state);
    const z = (FB.map && FB.map.zoom) || 1;
    const dpr = (FB.map && FB.map.dpr) || 1;
    const layout = armyRenderLayout(state, z, dpr);
    let best = null, bd = tol * tol;
    for (const a of state.armies) {
      const pos = layout.positions[a.id] || hostWorldPosition(state, a, z, dpr);
      const d = (pos[0] - wx) * (pos[0] - wx) + (pos[1] - wy) * (pos[1] - wy);
      if (d > bd) continue;
      // on a tie or close distance, a host under your command wins the tap
      const controlled = FB.playerControlsHost(state, a);
      const bestControlled = best && FB.playerControlsHost(state, best);
      if (d < bd || !best || (controlled && !bestControlled)) {
        bd = d;
        best = a;
      }
    }
    return best;
  };

  /* A map tap arrives here first (from FB.map.onTap in ui.js). Returns true
     when the tap was army business: select your host, tap a province to
     march it (which lets go again), tap the selected host to halt. */
  FB.armyTap = function (state, pr, wx, wy) {
    const sel = FB.selectedArmy(state);
    let hit = null;
    if (wx !== undefined && FB.map && FB.map.zoom) {
      hit = FB.armyAtWorld(state, wx, wy, 24 * (FB.map.dpr || 1) / FB.map.zoom);
      /* A selected banner can overlap the center of a neighboring county at
         low zoom. A tap whose resolved province differs from the banner's
         province is a destination order, not a second tap that halts it. */
      if (sel && pr && pr.id !== sel.at && hit === sel) hit = null;
      // Banners are displaced for readability and can overlap another county.
      if (sel && hit && !FB.playerControlsHost(state, hit)) pr = FB.world.byId[hit.at];
    } else if (pr) {
      // keyboard taps carry no pointer position: cycle or select in the tapped province
      const here = FB.armiesAt(state, pr.id);
      const stack = [];
      for (const a of here) {
        if (FB.playerControlsHost(state, a)) stack.push(a);
      }
      if (stack.length) {
        const selIndex = sel ? stack.indexOf(sel) : -1;
        if (selIndex >= 0 && selIndex < stack.length - 1) {
          const next = stack[selIndex + 1];
          FB.selectArmy(next.id);
          if (FB.ui) FB.ui.toast('🚩 Your other host — {men} men at {province}. Tap again for the next banner, or past the last to halt it.', {
            men: next.men, province: provName(next.at) });
          return false;
        } else if (selIndex >= 0 && selIndex === stack.length - 1) {
          const held = stack[selIndex];
          held.path = []; held.goal = null; held.moveLeft = 0; held.huntPrey = null;
          held.manual = 0; held.holdManual = 1;
          delete held.autoResupply; delete held.supplyStop; delete held.supplyRetreat; delete held.supplySearchTurn;
          delete held.automatedOrder;
          delete held.eventOrder;
          FB.selectArmy(null);
          if (FB.ui) FB.ui.toast('🚩 The host holds at {province}.',
            { province: provName(held.at) });
          if (FB.map) FB.map.request();
          if (FB.ui && FB.ui.refresh) FB.ui.refresh();
          return true;
        } else {
          hit = stack[0];
        }
      }
    }
    if (hit && FB.playerControlsHost(state, hit)) {
      if (sel && sel === hit) {
        // tapping the already selected host halts it
        hit.path = []; hit.goal = null; hit.moveLeft = 0; hit.huntPrey = null;
        hit.manual = 0; hit.holdManual = 1; // a hand-halted host holds, automation or no
        delete hit.autoResupply; delete hit.supplyStop; delete hit.supplyRetreat; delete hit.supplySearchTurn;
        delete hit.automatedOrder;
        delete hit.eventOrder;
        FB.selectArmy(null);
        if (FB.ui) FB.ui.toast('🚩 The host holds at {province}.',
          { province: provName(hit.at) });
        if (FB.map) FB.map.request(); // drop the ring and route while paused
        if (FB.ui && FB.ui.refresh) FB.ui.refresh();
        return true;
      }
      /* tapping a different player host (or tapping with nothing selected)
         selects that specific host directly */
      FB.selectArmy(hit.id);
      if (FB.ui) FB.ui.toast('🚩 Your host — {men} men at {province}. Tap a province to march; tap the host again to halt.',
        { men: hit.men, province: provName(hit.at) });
      return false; // let the tap through so the Land tab shows where it stands
    }
    if (sel) {
      if (pr && !pr.wasteland) {
        const orderPlan = armyOrderPlan(state, sel, pr.id);
        if (FB.orderArmy(state, sel, pr.id, orderPlan)) {
          /* System reach telemetry: an order given by the player's own tap. */
          if (FB.game && FB.game.noteSystemUse) FB.game.noteSystemUse('map_army');
          sel.huntPrey = null; // a hand-given order ends any hunt
          sel.manual = 1; sel.holdManual = 0; // and plays out before automation resumes
          delete sel.autoResupply; delete sel.supplyStop; delete sel.supplyRetreat; delete sel.supplySearchTurn;
          delete sel.automatedOrder;
          delete sel.eventOrder;
          FB.selectArmy(null); // and lets go, so further taps browse the map
          if (FB.ui && orderPlan.blockedByFort) {
            const blockedFort = FB.fortAt &&
              FB.fortAt(FB.state, orderPlan.blockedByFort);
            const blockedDef = blockedFort && FB.fortLevelDef
              ? FB.fortLevelDef(blockedFort.level) : null;
            const fortName = blockedDef ? FB.L(blockedDef.name) : FB.T('a fort');
            FB.ui.toast('🏰 The host marches to {province}, where {fort} will pin it. A siege needs at least {men} men and costs {attrition} casualties each active season.', {
              province:provName(orderPlan.blockedByFort),
              fort:blockedFort && FB.fortLevelName
                ? FB.fortLevelName(FB.state, blockedFort.level) : 'the fort',
              men:blockedDef ? blockedDef.garrison *
                (FBDATA.forts.garrisonStrengthRatio || 3) : 0,
              attrition:blockedDef ? Math.ceil(blockedDef.garrison *
                (FBDATA.forts.seasonalAttritionRate || 0.15)) : 0
            });
          } else if (FB.ui && orderPlan.routedAroundForts &&
              orderPlan.routedAroundForts.length) {
            FB.ui.toast('🚩 The host marches around the fortified road to {province} — about {days} days.', {
              province:pr.name, days:orderPlan.totalDays
            });
          } else if (FB.ui && orderPlan.waterLegs) {
            let limiting = null;
            for (let i = 0; i < orderPlan.crossings.length; i++) {
              const crossing = orderPlan.crossings[i];
              if (!limiting ||
                  crossing.quote.totalDays > limiting.quote.totalDays ||
                  crossing.quote.totalCoin > limiting.quote.totalCoin) {
                limiting = crossing;
              }
            }
            if (limiting) {
              const params = {
                province: pr.name,
                days: orderPlan.totalDays,
                crossings: orderPlan.waterLegs,
                from: provName(limiting.from),
                to: provName(limiting.to),
                capacity: limiting.quote.effectiveCapacity,
                cycles: limiting.quote.cycles
              };
              if (orderPlan.waterLegs === 1) {
                FB.ui.toast(params.cycles === 1
                  ? '🚩 The host marches on {province} — about {days} days, with {crossings} water crossing. The {from}–{to} crossing carries {capacity} men per cycle and needs {cycles} cycle.'
                  : '🚩 The host marches on {province} — about {days} days, with {crossings} water crossing. The {from}–{to} crossing carries {capacity} men per cycle and needs {cycles} cycles.',
                params);
              } else {
                FB.ui.toast(params.cycles === 1
                  ? '🚩 The host marches on {province} — about {days} days, with {crossings} water crossings. The limiting {from}–{to} crossing carries {capacity} men per cycle and needs {cycles} cycle.'
                  : '🚩 The host marches on {province} — about {days} days, with {crossings} water crossings. The limiting {from}–{to} crossing carries {capacity} men per cycle and needs {cycles} cycles.',
                params);
              }
            }
          } else if (FB.ui && orderPlan.weatherDays > 0) {
            FB.ui.toast('🚩 The host marches to {province} — about {days} days, {weather} of them added by the weather.', {
              province: pr.name, days: orderPlan.totalDays, weather: orderPlan.weatherDays
            });
          } else if (FB.ui) {
            FB.ui.toast('🚩 The host marches to {province} — about {days} days.', {
              province: pr.name, days: orderPlan.totalDays
            });
          }
          if (FB.map) FB.map.request();
          if (FB.ui && FB.ui.refresh) FB.ui.refresh();
        } else if (FB.ui) {
          FB.ui.toast(orderPlan.reason === 'pinned'
            ? '🏰 The fort at {blocker} pins this host. Besiege it, return along the arrival road, or march directly into friendly land.'
            : '🚫 No passable route leads this host to {province}. Its current order is unchanged.',
            { province:pr.name, blocker:provName(orderPlan.blockedByFort || sel.at) });
        }
        return true;
      }
      if (pr && pr.wasteland) {
        if (FB.ui) FB.ui.toast('This county is impassable. Choose another destination for the selected host.');
        return true;
      }
      FB.selectArmy(null);
      if (FB.map) FB.map.request(); // drop the ring while paused
      return true;
    }
    return false;
  };

  /* ---------- rendering (called from mapview's render pass) ---------- */

  let armyPreviewCache = null;
  function cachedArmyPreviewPlan(state, army, pid) {
    if (armyPreviewCache && armyPreviewCache.state === state &&
        armyPreviewCache.turn === state.turn &&
        armyPreviewCache.revision === armyRenderRevision &&
        armyPreviewCache.armyId === army.id &&
        armyPreviewCache.at === army.at &&
        armyPreviewCache.men === army.men &&
        armyPreviewCache.pid === pid) {
      return armyPreviewCache.plan;
    }
    const plan = armyOrderPlan(state, army, pid);
    armyPreviewCache = {
      state:state, turn:state.turn, revision:armyRenderRevision,
      armyId:army.id, at:army.at, men:army.men, pid:pid, plan:plan
    };
    return plan;
  }
  /* The selected host's order plan to a county, cached for the day, for the
     route preview line and the Land tab's route row (plan.totalDays is the
     whole march and plan.weatherDays the days the expected weather adds). */
  FB.armyRoutePreview = cachedArmyPreviewPlan;

  let armyCrestCanvas = null, armyCrestSeed = null;
  function playerArmyCrest(state) {
    const me = state.chars[state.player.charId];
    const seed = me && (me.dyn || me.name) || 'Fallowborn';
    const visualKey = FB.crestVisualKey(seed, state);
    if (!armyCrestCanvas) {
      armyCrestCanvas = document.createElement('canvas');
      armyCrestCanvas.width = 48;
      armyCrestCanvas.height = 56;
    }
    if (armyCrestSeed !== visualKey) {
      if (!FB.drawCrest(armyCrestCanvas, seed, state)) return null;
      armyCrestSeed = visualKey;
    }
    return armyCrestCanvas;
  }

  FB.armyCrest = playerArmyCrest;

  /* Host markers. Each marker is painted once into a small canvas and copied
     on every frame. A marker's shape names its side without color: your hosts
     carry the family crest on a heater shield, war enemies a red shield with
     a star, every other realm a ringed round shield in its own color. One,
     two or three spears stand for under 300, under 1,000 and 1,000 or more
     men; a pennon on each spear means mostly riders. Battle and cut-off
     warnings are drawn badges, not emoji. The cache holds a fixed number of
     markers and drops the least recently used. */
  const MARKER_INK = '#2c1d12', MARKER_PAPER = '#f4e8c8', MARKER_GOLD = '#f0c04a';
  const MARKER_STEEL = '#dcdcd0', MARKER_WOOD = '#b98d54';
  const MARKER_MINE = '#2f8a4c', MARKER_ENEMY = '#b8352a', MARKER_OTHER = '#888888';
  const MARKER_CUT = '#8d2f25', MARKER_STAR_HUB = '#7a2219';
  const MARKER_CACHE_LIMIT = 48;
  FB.ARMY_MARKER_CACHE_LIMIT = MARKER_CACHE_LIMIT;
  FB.ARMY_MARKER_TIERS = { mid:300, large:1000 };
  const markerCache = new Map();

  function markerTier(men) {
    return men >= FB.ARMY_MARKER_TIERS.large ? 2
      : (men >= FB.ARMY_MARKER_TIERS.mid ? 1 : 0);
  }

  /* mostly riders: more than half the men serve in mounted unit roles */
  function markerMounted(army) {
    let riders = 0, all = 0;
    const units = army.units || {};
    for (const id in units) {
      if (id === 'total') continue;
      const n = Math.max(0, Number(units[id]) || 0);
      all += n;
      if (n && FB.unitClassMounted(id)) riders += n;
    }
    return all > 0 && riders * 2 > all;
  }

  function markerShieldPath(c, w, h) {
    c.beginPath();
    c.moveTo(-w, -h); c.lineTo(w, -h); c.lineTo(w, -h * 0.05);
    c.quadraticCurveTo(w * 0.92, h * 0.62, 0, h);
    c.quadraticCurveTo(-w * 0.92, h * 0.62, -w, -h * 0.05);
    c.closePath();
  }

  function paintMarkerSpears(c, tier, mounted, color) {
    const fans = [[0.2], [-0.3, 0.3], [-0.46, 0, 0.46]][tier];
    const top = mounted ? -1.72 : -1.34;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < fans.length; i++) {
      const turn = fans[i];
      c.save();
      c.translate(0, 0.35); c.rotate(turn);
      c.beginPath(); c.moveTo(0, 0.25); c.lineTo(0, top);
      c.lineWidth = 0.17; c.strokeStyle = MARKER_INK; c.stroke();
      c.lineWidth = 0.07; c.strokeStyle = MARKER_WOOD; c.stroke();
      if (mounted) {
        const way = turn < 0 ? -1 : 1;
        c.beginPath();
        c.moveTo(0, top + 0.08); c.lineTo(way * 0.58, top + 0.16);
        c.lineTo(way * 0.38, top + 0.3); c.lineTo(way * 0.58, top + 0.46);
        c.lineTo(0, top + 0.5); c.closePath();
        c.fillStyle = color; c.fill();
        c.lineWidth = 0.07; c.strokeStyle = MARKER_INK; c.stroke();
      }
      c.beginPath();
      c.moveTo(0, top - 0.34); c.lineTo(0.12, top - 0.06);
      c.lineTo(0, top + 0.06); c.lineTo(-0.12, top - 0.06); c.closePath();
      c.fillStyle = MARKER_STEEL; c.fill();
      c.lineWidth = 0.07; c.strokeStyle = MARKER_INK; c.stroke();
      c.restore();
    }
  }

  function paintMarkerShield(c, spec, crest) {
    c.save(); c.translate(0, -0.12); c.lineJoin = 'round';
    if (spec.side === 'mine') {
      markerShieldPath(c, 0.66, 0.78); c.fillStyle = MARKER_INK; c.fill();
      markerShieldPath(c, 0.59, 0.71); c.fillStyle = spec.color; c.fill();
      markerShieldPath(c, 0.45, 0.55); c.fillStyle = MARKER_PAPER; c.fill();
      if (crest) {
        c.save();
        markerShieldPath(c, 0.45, 0.55); c.clip();
        c.drawImage(crest, -0.54, -0.63, 1.08, 1.26);
        c.restore();
      }
      markerShieldPath(c, 0.45, 0.55);
      c.lineWidth = 0.05; c.strokeStyle = MARKER_INK; c.stroke();
    } else {
      const r = 0.6;
      c.beginPath(); c.arc(0, 0, r + 0.07, 0, Math.PI * 2);
      c.fillStyle = MARKER_INK; c.fill();
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
      c.fillStyle = spec.color; c.fill();
      const light = c.createRadialGradient(-0.22, -0.26, 0.05, 0, 0, r);
      light.addColorStop(0, 'rgba(255,248,226,0.34)');
      light.addColorStop(1, 'rgba(30,18,10,0.22)');
      c.fillStyle = light; c.fill();
      if (spec.side === 'enemy') {
        c.fillStyle = MARKER_PAPER;
        for (let i = 0; i < 8; i++) {
          c.save(); c.rotate(i * Math.PI / 4);
          c.beginPath();
          c.moveTo(-0.13, -0.14); c.lineTo(0, -0.54); c.lineTo(0.13, -0.14);
          c.closePath(); c.fill();
          c.restore();
        }
      } else {
        c.beginPath(); c.arc(0, 0, 0.42, 0, Math.PI * 2);
        c.lineWidth = 0.1; c.strokeStyle = MARKER_PAPER; c.stroke();
      }
      c.beginPath(); c.arc(0, 0, 0.17, 0, Math.PI * 2);
      c.fillStyle = spec.side === 'enemy' ? MARKER_STAR_HUB : MARKER_PAPER;
      c.fill();
      c.lineWidth = 0.06; c.strokeStyle = MARKER_INK; c.stroke();
    }
    c.restore();
  }

  function paintMarkerBadge(c, kind) {
    c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2);
    c.fillStyle = kind === 'battle' ? MARKER_GOLD : MARKER_CUT; c.fill();
    c.lineWidth = 0.2; c.strokeStyle = MARKER_INK; c.stroke();
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (kind === 'battle') {
      for (let k = 0; k < 2; k++) {
        c.save(); c.rotate((k ? 1 : -1) * Math.PI / 4);
        c.beginPath(); c.moveTo(0, 0.62); c.lineTo(0, -0.72);
        c.lineWidth = 0.22; c.strokeStyle = MARKER_INK; c.stroke();
        c.beginPath(); c.moveTo(-0.26, 0.3); c.lineTo(0.26, 0.3);
        c.lineWidth = 0.2; c.stroke();
        c.restore();
      }
    } else {
      c.strokeStyle = MARKER_PAPER; c.lineWidth = 0.28;
      c.beginPath();
      c.moveTo(-0.66, 0); c.lineTo(-0.38, 0); c.moveTo(0.38, 0); c.lineTo(0.66, 0);
      c.stroke();
      c.lineWidth = 0.2;
      c.beginPath(); c.moveTo(0.16, -0.52); c.lineTo(-0.16, 0.52); c.stroke();
    }
  }

  /* spec: {kind:'host', side, color, tier, mounted, crest} or
     {kind:'battle'} or {kind:'cutoff'}. Returns {canvas, half, top}: the
     canvas and the anchor offsets that put its drawing origin on the host.
     u is the marker size in canvas pixels; it is rounded so that a smooth
     zoom reuses a handful of images. */
  function markerSprite(u, spec) {
    const size = Math.max(4, Math.round(u));
    const kind = spec.kind || 'host';
    const key = kind === 'host'
      ? [size, 'host', spec.side, spec.color, spec.tier, spec.mounted ? 1 : 0,
        spec.side === 'mine' ? (spec.crestKey || '') : ''].join('|')
      : [size, kind].join('|');
    const cached = markerCache.get(key);
    if (cached) {
      markerCache.delete(key);
      markerCache.set(key, cached);
      return cached;
    }
    const canvas = document.createElement('canvas');
    let half, top;
    if (kind === 'host') {
      half = Math.ceil(size * 1.5); top = Math.ceil(size * 1.9);
      canvas.width = half * 2; canvas.height = top + Math.ceil(size * 0.85);
    } else {
      const r = Math.max(2, size * 0.36);
      half = top = Math.ceil(r * 1.2);
      canvas.width = canvas.height = half * 2;
    }
    const c = canvas.getContext('2d');
    if (kind === 'host') {
      c.translate(half, top); c.scale(size, size);
      c.beginPath(); c.ellipse(0, 0.58, 0.66, 0.2, 0, 0, Math.PI * 2);
      c.fillStyle = 'rgba(30,18,10,0.34)'; c.fill();
      paintMarkerSpears(c, spec.tier, spec.mounted, spec.color);
      paintMarkerShield(c, spec, spec.crest);
    } else {
      c.translate(half, top); c.scale(Math.max(2, size * 0.36), Math.max(2, size * 0.36));
      paintMarkerBadge(c, kind);
    }
    const sprite = { canvas:canvas, half:half, top:top };
    markerCache.set(key, sprite);
    while (markerCache.size > MARKER_CACHE_LIMIT) {
      markerCache.delete(markerCache.keys().next().value);
    }
    return sprite;
  }
  FB.armyMarkerSprite = markerSprite;

  FB.armyMarkerCache = function () {
    const keys = [];
    markerCache.forEach(function (sprite, key) { keys.push(key); });
    return { limit:MARKER_CACHE_LIMIT, size:markerCache.size, keys:keys };
  };

  FB.armyMarkerCacheClear = function () { markerCache.clear(); };

  /* The other realms' hosts the player commands: their ids, and the first of
     them. Asking that of every host is a search through offices and contracts,
     so everything one animation frame draws shares an answer, and the frames
     of one movement of the map share it for at most COMMAND_MS. The next still
     frame and any other caller ask again, and so does the next frame after a
     day, a host or an appointment changed. */
  const COMMAND_MS = 250;
  let commanded = null;
  FB.commandedHosts = function (state) {
    const M = FB.map, player = state.player, authority = state.authority || {}, date = state.date || {};
    const at = window.performance && performance.now ? performance.now() : Date.now();
    const key = [state, state.armies, state.armies.length, armyRenderRevision, state.turn, date.year, date.season, date.day,
      FB.realmStateRevision ? FB.realmStateRevision() : 0, player.charId, player.militaryCommand,
      authority.appointments, (authority.appointments || []).length,
      authority.contracts, (authority.contracts || []).length];
    const frame = M && M.inFrame ? M.frameCount : -1;
    if (frame >= 0 && commanded && (commanded.frame === frame || (M.viewMoved && at - commanded.at < COMMAND_MS)) &&
        key.every(function (value, i) { return value === commanded.key[i]; })) return commanded;
    const ids = Object.create(null);
    let first = null;
    for (const host of state.armies) {
      if (host.realm !== 'player' && FB.playerControlsHost(state, host)) {
        ids[host.id] = true;
        if (!first) first = host;
      }
    }
    commanded = { key:key, at:at, frame:frame, ids:ids, first:first };
    return commanded;
  };

  /* inputs the side rules share across a frame's hosts */
  function markerLookEnv(state) {
    const hosts = FB.commandedHosts(state);
    return {
      commandedIds:hosts.ids, commandedHost:hosts.first,
      playerGreatCamp:FB.playerGreatHolyWarCamp
        ? FB.playerGreatHolyWarCamp(state) : null,
      greatCampByRealm:{}
    };
  }

  /* The side rules of host markers: yours (or under your command) first,
     then your side of a holy war, then your enemies, then everyone else in
     their realm's own color. */
  function hostMarkerLook(s, a, env) {
    const mine = a.realm === 'player' || !!env.commandedIds[a.id];
    const realm = mine ? null : s.realms[a.realm];
    if (env.greatCampByRealm[a.realm] === undefined) {
      env.greatCampByRealm[a.realm] = FB.greatHolyWarCamp
        ? (FB.greatHolyWarCamp(s, a.realm) || null) : null;
    }
    const camp = env.greatCampByRealm[a.realm];
    const playerCamp = env.playerGreatCamp;
    const hostileToMe = !mine &&
      (a.rebellionId || (playerCamp && camp && playerCamp !== camp) ||
       (s.player.war && s.player.war.enemy === a.realm) ||
       (env.commandedHost && FB.armiesHostile(s, env.commandedHost, a)));
    const friendlyToMe = !mine && playerCamp && camp === playerCamp;
    const green = mine || friendlyToMe || (!playerCamp && camp === 'attackers');
    const red = !green &&
      (hostileToMe || (!playerCamp && camp === 'defenders'));
    return {
      mine:mine,
      side:mine ? 'mine' : (red ? 'enemy' : 'other'),
      color:green ? MARKER_MINE
        : (red ? MARKER_ENEMY : (realm && realm.color ? realm.color : MARKER_OTHER)),
      tier:markerTier(a.men),
      mounted:markerMounted(a)
    };
  }

  /* provinces where hostile hosts stand together: a battle is joined there
     today (they clash in the daily tick) */
  function armyBattleProvinces(s, layout) {
    const battles = {};
    const byProv = layout.byProv;
    for (const pid in byProv) {
      const here = byProv[pid];
      for (let i = 0; i < here.length && !battles[pid]; i++) {
        for (let j = i + 1; j < here.length; j++) {
          if (FB.armiesHostile(s, here[i], here[j])) {
            battles[pid] = true;
            break;
          }
        }
      }
    }
    return battles;
  }

  /* What the map shows for one host: the inputs of its marker. */
  FB.armyMarkerLook = function (state, army) {
    const z = (FB.map && FB.map.zoom) || 1;
    const dpr = (FB.map && FB.map.dpr) || 1;
    const layout = armyRenderLayout(state, z, dpr);
    const look = hostMarkerLook(state, army, markerLookEnv(state));
    look.battle = !!armyBattleProvinces(state, layout)[army.at];
    look.cutOff = !!(FB.hostCutOff && FB.hostCutOff(state, army));
    look.stack = layout.stackCounts[army.at + '|' + army.realm] || 0;
    return look;
  };

  function markerHostSprite(u, look, crest, crestKey) {
    return markerSprite(u, { kind:'host', side:look.side, color:look.color,
      tier:look.tier, mounted:look.mounted,
      crest:look.mine ? crest : null, crestKey:look.mine ? crestKey : '' });
  }

  /* the strength number sits on a small paper tag under the shield */
  let tagMeasure = null;
  const tagWidths = {};
  let tagWidthCount = 0;
  function markerTagWidth(font, label) {
    const key = font + '|' + label;
    if (tagWidths[key] === undefined) {
      if (!tagMeasure) tagMeasure = document.createElement('canvas').getContext('2d');
      tagMeasure.font = font;
      if (tagWidthCount >= 256) {
        for (const old in tagWidths) delete tagWidths[old];
        tagWidthCount = 0;
      }
      tagWidths[key] = tagMeasure.measureText(label).width;
      tagWidthCount++;
    }
    return tagWidths[key];
  }

  function drawMarkerTag(ctx, label, x, y, dpr, mine, chosen) {
    const k = dpr * FB.map.labelScale(), font = 'bold ' + Math.round(10.5 * k) + 'px Georgia, serif';
    const w = markerTagWidth(font, label) / 2 + 4.5 * k;
    const h = 6.8 * k, r = 3 * dpr, half = Math.PI / 2;
    y += h - 6.8 * dpr; // its upper edge stays under the shield
    ctx.beginPath();
    ctx.moveTo(x - w + r, y - h); ctx.lineTo(x + w - r, y - h);
    ctx.arc(x + w - r, y - h + r, r, -half, 0);
    ctx.lineTo(x + w, y + h - r);
    ctx.arc(x + w - r, y + h - r, r, 0, half);
    ctx.lineTo(x - w + r, y + h);
    ctx.arc(x - w + r, y + h - r, r, half, Math.PI);
    ctx.lineTo(x - w, y - h + r);
    ctx.arc(x - w + r, y - h + r, r, Math.PI, half * 3);
    ctx.closePath();
    ctx.fillStyle = chosen ? MARKER_GOLD : (mine ? '#fff3cf' : MARKER_PAPER);
    ctx.fill();
    ctx.lineWidth = (mine ? 1.5 : 1) * dpr;
    ctx.strokeStyle = mine && !chosen ? MARKER_MINE : MARKER_INK;
    ctx.stroke();
    ctx.font = font;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = MARKER_INK;
    ctx.fillText(label, x, y + 0.6 * dpr);
  }

  /* the flag or cross that ends a drawn route, in the route's side color */
  function drawRouteEnd(ctx, x, y, dpr, enemy, color) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(dpr, dpr);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (enemy) {
      ctx.moveTo(-3, -3); ctx.lineTo(3, 3); ctx.moveTo(3, -3); ctx.lineTo(-3, 3);
      ctx.lineWidth = 2.2; ctx.strokeStyle = color; ctx.stroke();
    } else {
      ctx.moveTo(-2.5, 4.5); ctx.lineTo(-2.5, -4.5); ctx.lineTo(4.5, -2);
      ctx.lineTo(-2.5, 0.6);
      ctx.lineWidth = 1.6; ctx.strokeStyle = color; ctx.stroke();
      ctx.fillStyle = color; ctx.fill();
    }
    ctx.restore();
  }

  FB.renderArmies = function (ctx, toScreen, z, dpr) {
    const s = FB.state;
    if (!s || !s.armies || !s.armies.length) return;
    const sel = FB.selectedArmy(s);
    const lookEnv = markerLookEnv(s);
    const commandedIds = lookEnv.commandedIds;
    const commandedHost = lookEnv.commandedHost;
    const layout = armyRenderLayout(s, z, dpr);

    // Helper to draw a host's planned movement route on the map
    function drawArmyRoute(host, path, routeKind) {
      if (!path || !path.length) return;
      const isPreview = routeKind === 'preview';
      const isEnemy = routeKind === 'enemy';
      const routeStroke = isPreview ? 'rgba(255, 235, 120, 0.98)'
        : (isEnemy ? 'rgba(220, 68, 54, 0.96)'
          : 'rgba(255, 215, 80, 0.92)');
      const routeFill = isPreview ? 'rgba(255, 235, 120, 0.28)'
        : (isEnemy ? 'rgba(200, 53, 43, 0.24)'
          : 'rgba(255, 215, 80, 0.22)');
      const startPos = layout.positions[host.id] ||
        hostWorldPosition(s, host, z, dpr);
      const p0 = toScreen(startPos[0], startPos[1]);

      // 1. Draw the route: a pale halo, a solid line in the marker's side
      // color (a preview has no side yet), then the dashed line on top
      const traceRoute = function () {
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        for (let i = 0; i < path.length; i++) {
          const pr = FB.world.byId[path[i]];
          if (!pr) continue;
          const sp = toScreen(pr.cx, pr.cy);
          ctx.lineTo(sp[0], sp[1]);
        }
      };
      const sideColor = isEnemy ? MARKER_ENEMY : MARKER_MINE;
      const priorCap = ctx.lineCap, priorJoin = ctx.lineJoin;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      traceRoute();
      ctx.strokeStyle = 'rgba(244, 232, 200, 0.75)';
      ctx.lineWidth = 5.4 * dpr;
      ctx.stroke();
      if (!isPreview) {
        traceRoute();
        ctx.strokeStyle = sideColor;
        ctx.lineWidth = 3.2 * dpr;
        ctx.stroke();
      }
      ctx.strokeStyle = routeStroke;
      ctx.lineWidth = (isPreview ? 2.4 : 2.2) * dpr;
      ctx.setLineDash([5 * dpr, 4 * dpr]);
      traceRoute();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineCap = priorCap; ctx.lineJoin = priorJoin;

      // 2. Draw intermediate waypoint nodes
      for (let i = 0; i < path.length - 1; i++) {
        const pr = FB.world.byId[path[i]];
        if (!pr) continue;
        const sp = toScreen(pr.cx, pr.cy);
        ctx.fillStyle = isPreview ? 'rgba(255, 235, 120, 0.9)'
          : (isEnemy ? 'rgba(220, 68, 54, 0.9)'
            : 'rgba(255, 215, 80, 0.85)');
        ctx.beginPath();
        ctx.arc(sp[0], sp[1], 3.2 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Draw destination target ring and marker
      const destPid = path[path.length - 1];
      const destPr = FB.world.byId[destPid];
      if (destPr) {
        const destPt = toScreen(destPr.cx, destPr.cy);
        const destR = (10 + Math.min(5, z)) * dpr;
        ctx.beginPath();
        ctx.arc(destPt[0], destPt[1], destR, 0, Math.PI * 2);
        ctx.strokeStyle = routeStroke;
        ctx.lineWidth = 2.4 * dpr;
        ctx.stroke();
        ctx.fillStyle = routeFill;
        ctx.fill();

        drawRouteEnd(ctx, destPt[0], destPt[1], dpr, isEnemy,
          isPreview ? MARKER_INK : sideColor);
      }
    }

    // Show orders for controlled hosts and only the enemy in the player's active
    // ordinary war. Other AI movement remains private map noise.
    const drawnHosts = {};
    const activeWarEnemyRealm = s.player.war && s.player.war.enemy;
    for (let ai = 0; ai < s.armies.length; ai++) {
      const a = s.armies[ai];
      const activeWarEnemy = activeWarEnemyRealm === a.realm;
      if ((a.realm === 'player' || !!commandedIds[a.id] || a === sel ||
          activeWarEnemy) && a.path && a.path.length) {
        drawArmyRoute(a, a.path, activeWarEnemy ? 'enemy' : 'active');
        drawnHosts[a.id] = true;
      }
    }

    // If a host is selected and previewing/inspecting a destination county, draw preview line
    if (sel && !drawnHosts[sel.id] && FB.map && FB.map.selected && FB.map.selected !== sel.at) {
      const targetPr = FB.world.byId[FB.map.selected];
      if (targetPr && !targetPr.wasteland) {
        const plan = cachedArmyPreviewPlan(s, sel, FB.map.selected);
        if (plan && plan.ok && plan.path && plan.path.length) {
          drawArmyRoute(sel, plan.path, 'preview');
        }
      }
    }

    // counties where a battle is joined today are marked below
    const byProv = layout.byProv;
    const battles = armyBattleProvinces(s, layout);

    // when zoomed out, highlight the county borders of provinces containing troops
    if (z < 1.35 && FB.provinceOutline) {
      ctx.save();
      ctx.scale(z, z);
      const sx = (FB.map && FB.map.viewX) || 0;
      const sy = (FB.map && FB.map.viewY) || 0;
      const viewMaxX = sx + ctx.canvas.width / z;
      const viewMaxY = sy + ctx.canvas.height / z;
      const viewMargin = 8 / z;
      ctx.translate(-sx, -sy);
      for (const pid in byProv) {
        const bounds = FB.provinceBounds ? FB.provinceBounds(pid) : null;
        if (bounds && (bounds.maxX < sx - viewMargin ||
            bounds.minX > viewMaxX + viewMargin ||
            bounds.maxY < sy - viewMargin ||
            bounds.minY > viewMaxY + viewMargin)) continue;
        /* With map tiles on, the county's closed drawn shape: the same edges
           as its outline in a few loops, far quicker to stroke than the
           outline's thousands of separate segments. */
        const path = (FB.provinceShape && FB.provinceShape(pid)) || FB.provinceOutline(pid);
        if (!path) continue;
        const hostsInProv = byProv[pid];
        let hasPlayer = false, hasHostile = false;
        let provColor = '#888888';
        for (let hi = 0; hi < hostsInProv.length; hi++) {
          const h = hostsInProv[hi];
          if (h.realm === 'player' || !!commandedIds[h.id]) {
            hasPlayer = true;
          } else if ((s.player.war && s.player.war.enemy === h.realm) ||
              (commandedHost && FB.armiesHostile(s, commandedHost, h))) {
            hasHostile = true;
          } else if (!hasPlayer && !hasHostile) {
            const r = s.realms[h.realm];
            if (r && r.color) provColor = r.color;
          }
        }
        const bColor = battles[pid] ? '#ffd75e' : (hasPlayer ? '#3fae4a' : (hasHostile ? '#c8352b' : provColor));
        ctx.lineCap = 'square';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(10,15,20,0.75)';
        ctx.lineWidth = 3.6 * dpr / z;
        ctx.stroke(path);
        ctx.strokeStyle = bColor;
        ctx.lineWidth = 2.0 * dpr / z;
        ctx.stroke(path);
      }
      ctx.restore();
    }

    const stackCounts = layout.stackCounts;
    /* Encirclement depends on simulation state, not the viewport. The layout
       cache retains it for the rest of this turn/revision instead of asking
       every visible host again on every drag frame. */
    if (layout.cutOffTurn !== s.turn) {
      layout.cutOff = {};
      layout.cutOffTurn = s.turn;
    }
    const cutOffMemo = layout.cutOff;
    const u = Math.max(15, 14 + Math.min(8, z * 1.25)) * dpr;
    const reach = Math.max(40, Math.ceil(u * 2.2));
    const crest = playerArmyCrest(s);
    const crestKey = crest ? armyCrestSeed : '';
    const seen = [];
    for (let oi = 0; oi < layout.order.length; oi++) {
      const a = layout.order[oi];
      const pos = layout.positions[a.id] || hostWorldPosition(s, a, z, dpr);
      const sc = toScreen(pos[0], pos[1]);
      const x = sc[0];
      const y = sc[1];
      if (x < -reach || y < -reach || x > ctx.canvas.width + reach ||
          y > ctx.canvas.height + reach) continue;
      seen.push({ a:a, x:x, y:y, look:hostMarkerLook(s, a, lookEnv) });
    }
    /* Passes keep a crowd readable: a ring under the chosen host, then every
       shield (farther hosts first), then tags and badges, so no number is
       hidden behind a neighbor's shield. */
    for (let i = 0; i < seen.length; i++) {
      if (!sel || sel.id !== seen[i].a.id) continue;
      const x = seen[i].x, y = seen[i].y;
      ctx.beginPath();
      ctx.ellipse(x, y + u * 0.46, u * 1.28, u * 0.58, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(240, 192, 74, 0.38)'; ctx.fill();
      ctx.lineWidth = 4.4 * dpr; ctx.strokeStyle = MARKER_INK; ctx.stroke();
      ctx.lineWidth = 2.4 * dpr; ctx.strokeStyle = MARKER_GOLD; ctx.stroke();
    }
    for (let i = 0; i < seen.length; i++) {
      const sprite = markerHostSprite(u, seen[i].look, crest, crestKey);
      ctx.drawImage(sprite.canvas, Math.round(seen[i].x - sprite.half),
        Math.round(seen[i].y - sprite.top));
    }
    for (let i = 0; i < seen.length; i++) {
      const a = seen[i].a, x = seen[i].x, y = seen[i].y;
      const mine = seen[i].look.mine;
      if (z >= 1.3) {
        const lbl = a.men >= 1000 ? (Math.round(a.men / 100) / 10) + 'k' : String(a.men);
        drawMarkerTag(ctx, lbl, x, y + u * 0.86, dpr, mine, sel && sel.id === a.id);
      }
      // crossed swords over a host locked with an enemy in this county today
      if (battles[a.at]) {
        const badge = markerSprite(u, { kind:'battle' });
        ctx.drawImage(badge.canvas, Math.round(x - u * 0.66 - badge.half),
          Math.round(y - u * 0.72 - badge.top));
      }
      // a broken road over a cut-off host: no road home, no mercy in a rout
      if (FB.hostCutOff) {
        if (cutOffMemo[a.id] === undefined) {
          cutOffMemo[a.id] = FB.hostCutOff(s, a);
        }
        if (cutOffMemo[a.id]) {
          const badge = markerSprite(u, { kind:'cutoff' });
          ctx.drawImage(badge.canvas, Math.round(x + u * 0.66 - badge.half),
            Math.round(y - u * 0.72 - badge.top));
        }
      }
      // a stacked-count badge when banners of one realm share the county
      const stackCount = stackCounts[a.at + '|' + a.realm] || 0;
      if (stackCount > 1) {
        const bx = x + u * 0.7, by = y + u * 0.3;
        ctx.beginPath(); ctx.arc(bx, by, u * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = MARKER_INK; ctx.fill();
        ctx.lineWidth = Math.max(1, u * 0.07); ctx.strokeStyle = MARKER_INK;
        ctx.stroke();
        ctx.font = 'bold ' + Math.round(u * 0.46) + 'px Georgia, serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = MARKER_PAPER;
        ctx.fillText('×' + stackCount, bx, by + u * 0.02);
      }
    }
  };
})();
