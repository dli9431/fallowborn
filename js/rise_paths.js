/* Fallowborn: rise paths (FBDATA.risePaths, data/rise_*.js).
   A path belongs to people of some cultures, faiths and years and names their
   ranks 0 to 3. It may also list its ways to freedom (js/rise_freedom.js).
   Nothing here is saved: the path follows the person's present
   culture and religion and the current year. A person no path selects keeps
   the ordinary rank names (js/lexicon.js). */
window.FB = window.FB || {};

(function () {
  'use strict';
  var P = FB.risePaths = {};
  P.rankCount = 4;

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function overlaps(wanted, lineage) {
    return wanted.some(function (id) { return lineage.indexOf(id) >= 0; });
  }

  /* The profession FB.careerOf would read, without creating a career. */
  function careerId(state, person, isPlayer) {
    if (person.career && person.career.profession) return person.career.profession;
    return isPlayer ? state.player.professionBack || state.player.profession || null : null;
  }

  function selects(state, rule, person, isPlayer) {
    var year = state.date.year;
    if (rule.yearMin !== undefined && !(year >= rule.yearMin) ||
        rule.yearMax !== undefined && !(year <= rule.yearMax)) return false;
    if (rule.cultures && !overlaps(rule.cultures, FB.cultureLineage(person.culture, state))) return false;
    if (rule.traditions && rule.traditions.indexOf(
      FB.cultureValue(state, person.culture, 'tradition').value) < 0) return false;
    if (rule.faiths && !overlaps(rule.faiths, FB.faithLineage(person.religion, state))) return false;
    if (rule.career !== undefined && rule.career !== careerId(state, person, isPlayer)) return false;
    // Flags belong to the player's household, so they describe nobody else.
    return rule.flag === undefined ||
      isPlayer && own(state.player.flags, rule.flag) && !!state.player.flags[rule.flag];
  }

  /* The id of a person's path, or null. Every selector field present must
     match; cultures and faiths also match through their parents. The highest
     priority wins and the earlier definition wins a tie. person needs only
     culture and religion, so a review can ask about a changed copy. */
  P.idFor = function (state, person) {
    if (!state || !state.date || !person) return null;
    var table = FBDATA.risePaths, found = null;
    var isPlayer = !!state.player && !!person.id && person.id === state.player.charId;
    for (var id in table) if (own(table, id)) {
      if (found !== null && table[id].priority <= table[found].priority) continue;
      if (selects(state, table[id].selector, person, isPlayer)) found = id;
    }
    return found;
  };

  function idList(table) {
    var items = { type:'string', pattern:'^[a-z][a-z0-9_]*$' };
    if (table) items.ref = { table:table };
    return { type:'array', minItems:1, maxItems:128, unique:true, items:items, optional:'absent' };
  }
  function catalogueSpec(known) {
    var id = { type:'string', pattern:'^[a-z][a-z0-9_]{0,79}$' };
    var year = { type:'integer', min:1, max:9999, optional:'absent' };
    var names = { type:'array', minItems:P.rankCount, maxItems:P.rankCount,
      items:{ type:'string', nonblank:true, maxLength:80 } };
    return { type:'object', maxProperties:256, keys:id, values:{ type:'object', fields:{
      priority:{ type:'integer', min:0, max:10000 },
      selector:{ type:'object', minProperties:1, fields:{
        cultures:idList(known && 'cultures'), traditions:idList('cultureTraditions'),
        faiths:idList(known && 'religions'), yearMin:year, yearMax:year,
        career:{ type:'string', ref:{ table:'careers' }, optional:'absent' },
        flag:{ type:'string', pattern:id.pattern, optional:'absent' }
      }, test:function (rule) {
        return rule.yearMin === undefined || rule.yearMax === undefined || rule.yearMin <= rule.yearMax;
      } },
      rank:{ type:'object', fields:{ m:names, f:names } },
      freedom:FB.riseFreedom.pathSpec()
    } } };
  }

  /* Data faults of the whole table. A bundled path may name a culture or faith
     that a dated source has not published yet, so only the authored rows (a
     mod's own, or every row once all dates are published) must name known ones. */
  P.catalogFaults = function (data, authored) {
    var faults = FB.schema.faults(data.risePaths || {}, catalogueSpec(false), 'risePaths', { data:data });
    return faults.length || !authored ? faults
      : FB.schema.faults(authored, catalogueSpec(true), 'risePaths', { data:data });
  };
})();
