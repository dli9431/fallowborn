/* Fallowborn: government powers (FBDATA.governmentPowers,
   data/government_powers*.js).
   A power is something a ruler can do that other rulers cannot. Engine code
   registers each power with the numbers it needs (FB.governmentPowers.register).
   A data row switches one registered power on for the realms it describes, by
   government form, culture, culture group, the ruler's religion, realm id and
   year. Every field a row gives must match.

   The answer follows the realm's present ruler, government and the year. It is
   never saved. A realm that no row describes plays by the ordinary rules.
   Reading draws no random number and changes nothing. */
window.FB = window.FB || {};

(function () {
  'use strict';
  var P = FB.governmentPowers = {};
  var ID = /^[a-z][a-z0-9_]*$/;
  var RESERVED = /^(__proto__|constructor|prototype)$/;
  // The row fields that say who, with the table a mod's ids must come from.
  var WHO = { governments:'governmentForms', cultures:'cultures', traditions:'cultureTraditions',
    faiths:'religions', realms:null };
  var NONE = Object.freeze({});
  var kinds = Object.create(null);
  var cache = new WeakMap(), version = 0;

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function table() { return FBDATA.governmentPowers; }
  function overlaps(wanted, lineage) {
    return wanted.some(function (id) { return lineage.indexOf(id) >= 0; });
  }
  function frozen(value) {
    if (value && typeof value === 'object') {
      Object.keys(value).forEach(function (key) { frozen(value[key]); });
      Object.freeze(value);
    }
    return value;
  }

  /* Call after the table is changed in place. */
  P.invalidate = function () { version++; };

  /* ---------- registered powers ---------- */

  /* Registration happens at script load. numbers names each value a row must
     give, as FB.schema field specs (mark one optional:'absent' to allow
     leaving it out). test may check the values together. */
  P.register = function (id, definition) {
    var numbers = definition && definition.numbers || {};
    if (typeof id !== 'string' || !ID.test(id) || RESERVED.test(id) || own(kinds, id))
      throw new Error('Invalid government power id ' + id + '.');
    if (Object.keys(numbers).some(function (key) { return !numbers[key] || !numbers[key].type; }))
      throw new Error('Government power ' + id + ' has a number without a type.');
    kinds[id] = { numbers:Object.assign({}, numbers), test:definition && definition.test || undefined };
    P.invalidate();
  };
  P.registered = function () { return Object.keys(kinds); };

  /* ---------- validation ---------- */

  function declaredRealm(id) {
    function names(list) { return (list || []).some(function (realm) { return realm && realm.id === id; }); }
    return names(FBDATA.realms) || Object.keys(FBDATA.bookmarks || {}).some(function (bookmarkId) {
      return FB.bookmarkRevisions(bookmarkId, FBDATA.bookmarks[bookmarkId]).some(function (world) {
        return !!world && names(world.realms);
      });
    });
  }

  function rowSpec(strict) {
    var fields = {
      power:{ type:'string', test:function (id) { return own(kinds, id); } },
      priority:{ type:'integer', min:0, max:10000, optional:'absent' },
      yearMin:{ type:'integer', optional:'absent' },
      yearMax:{ type:'integer', optional:'absent' },
      numbers:{ type:'object', optional:'absent' }
    };
    Object.keys(WHO).forEach(function (key) {
      var item = { type:'string', nonblank:true };
      if (strict && WHO[key]) item.ref = { table:WHO[key] };
      else if (strict) item.test = declaredRealm;
      fields[key] = { type:'array', minItems:1, maxItems:128, unique:true, items:item, optional:'absent' };
    });
    // A row that names nobody would reach every ruler, so it is refused.
    return { type:'object', fields:fields, test:function (row) {
      return Object.keys(WHO).some(function (key) { return own(row, key); }) &&
        !(row.yearMin > row.yearMax);
    } };
  }

  function rowFaults(rows, strict) {
    var faults = [];
    Object.keys(rows).forEach(function (id) {
      var path = 'governmentPowers.' + id, row = rows[id];
      // A mod removes a row with null (js/mods.js).
      if (row === null && strict) return;
      if (!ID.test(id) || RESERVED.test(id)) {
        faults.push(FB.T('Invalid data at {path}.', { path:path }));
        return;
      }
      var found = FB.schema.faults(row, rowSpec(strict), path);
      if (!found.length) found = FB.schema.faults(row.numbers || {},
        { type:'object', fields:kinds[row.power].numbers, test:kinds[row.power].test }, path + '.numbers');
      faults = faults.concat(found);
    });
    return faults;
  }

  /* Faults of the whole table, then of a mod's own rows. A bundled row may name
     a culture, religion, government or realm that a dated source has not
     published yet, so only a mod's rows must name known ones. */
  P.faults = function (authored) {
    var rows = table() === undefined ? {} : table();
    if (!rows || typeof rows !== 'object' || Array.isArray(rows))
      return [FB.T('Invalid data at {path}.', { path:'governmentPowers' })];
    var faults = rowFaults(rows, false);
    return faults.length || !authored ? faults : rowFaults(authored, true);
  };

  /* ---------- lookup ---------- */

  /* What the rows read about a living realm: its government form and its
     ruler's culture and religion. The ruler is the saved person where there is
     one, otherwise the realm's court record and official religion. */
  P.rulerOf = function (state, realmId) {
    var form = FB.governments.forRealm(state, realmId);
    if (!form) return null;
    var realm = state.realms[realmId], court = realm.ruler || {};
    var person = realmId === 'player' ? state.chars[state.player.charId]
      : FB.realmRulerCharacterSnapshot(state, realmId);
    return {
      formId:form.id,
      cultureId:person && person.culture || court.culture || null,
      faithId:person && person.religion || realm.religion || court.religion || null
    };
  };

  function matches(state, realmId, row, ruler) {
    var year = state.date.year;
    if (row.yearMin !== undefined && !(year >= row.yearMin) ||
        row.yearMax !== undefined && !(year <= row.yearMax)) return false;
    if (row.governments && row.governments.indexOf(ruler.formId) < 0) return false;
    if (row.cultures && !overlaps(row.cultures, FB.cultureLineage(ruler.cultureId, state))) return false;
    if (row.traditions && row.traditions.indexOf(
      FB.cultureValue(state, ruler.cultureId, 'tradition').value) < 0) return false;
    if (row.faiths && !overlaps(row.faiths, FB.faithLineage(ruler.faithId, state))) return false;
    // A start that plays an authored ruler renames that realm.
    return !row.realms || row.realms.some(function (id) { return FB.startRealmId(state, id) === realmId; });
  }

  /* For each power the highest priority row wins, and the earlier row wins a
     tie. */
  function select(state, realmId, ruler, rows) {
    var best = {};
    Object.keys(rows).forEach(function (id) {
      var row = rows[id];
      if (!row || !own(kinds, row.power) || !matches(state, realmId, row, ruler)) return;
      var priority = row.priority || 0;
      if (own(best, row.power) && priority <= best[row.power].priority) return;
      best[row.power] = { rowId:id, priority:priority, numbers:row.numbers || {} };
    });
    var powers = Object.keys(best);
    if (!powers.length) return NONE;
    var out = {};
    powers.forEach(function (power) {
      out[power] = { rowId:best[power].rowId, numbers:JSON.parse(JSON.stringify(best[power].numbers)) };
    });
    return frozen(out);
  }

  /* A living realm's powers: { powerId:{ rowId, numbers } }, read only. The
     answer is kept until the ruler's culture or religion, the government, the
     year or the table changes. */
  P.forRealm = function (state, realmId) {
    var rows = table();
    if (!state || !realmId || !rows || !Object.keys(rows).length) return NONE;
    var ruler = P.rulerOf(state, realmId);
    if (!ruler) return NONE;
    // Campaign cultures and religions carry their own change counts.
    var key = [ruler.formId, ruler.cultureId, ruler.faithId, state.date.year,
      state._cultureRevision || 0, state._faithRevision || 0,
      state.start && state.start.rulerRealmId].join('|');
    var held = cache.get(state);
    if (!held || held.rows !== rows || held.version !== version) {
      held = { rows:rows, version:version, realms:Object.create(null) };
      cache.set(state, held);
    }
    var answer = held.realms[realmId];
    if (!answer || answer.key !== key)
      answer = held.realms[realmId] = { key:key, powers:select(state, realmId, ruler, rows) };
    return answer.powers;
  };

  /* One power of a realm, or null. */
  P.get = function (state, realmId, powerId) {
    var powers = P.forRealm(state, realmId);
    return own(powers, powerId) ? powers[powerId] : null;
  };

  /* ---------- events ---------- */

  // Whose power an event asks about.
  var SCOPES = {
    own:function (s) { return s.realms.player ? 'player' : null; },
    sovereign:function (s) { return FB.playerRealmId(s); },
    holder:function (s, ctx) { return FB.settlementCountyHolder(s, ctx.locationId || s.player.provinceId); }
  };
  FB.eventStateReaders.register({ id:'realm_power', system:'governments',
    args:{ type:'object', fields:{
      of:{ type:'string', enum:Object.keys(SCOPES) },
      power:{ type:'string', test:function (id) { return own(kinds, id); } } } },
    read:function (s, args, ctx) {
      var realmId = SCOPES[args.of](s, ctx || {});
      return !!realmId && !!P.get(s, realmId, args.power);
    } });
})();
