/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE

   FBDATA.placeNames gives a county several names, one for each group of
   cultures that had its own. FBDATA.placeSiteNames does the same for single
   settlements, and FBDATA.placeNameGroups says which cultures use each group.
   All three are plain data (data/place_names.js) that a mod can extend.

   This file checks those tables and answers which name a culture uses, and
   which name a county opens a world with. It reads only its arguments and
   FBDATA, draws no random numbers and writes nothing. Design:
   docs/designs/provinces.md (Names by ruling culture).
   ========================================================================= */
(function () {
  'use strict';

  var ROOTS = ['placeNameGroups', 'placeNames', 'placeSiteNames'];
  var ID = '^[a-z][a-z0-9_]*$';

  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

  /* ---------- checks ---------- */

  /* Counties any geography base seeds or any world declares. */
  function countyIds(data) {
    var ids = Object.create(null);
    function add(list) {
      if (Array.isArray(list)) list.forEach(function (p) { if (p && typeof p.id === 'string') ids[p.id] = true; });
    }
    add(data.provinces);
    Object.keys(data.geographies || {}).forEach(function (id) {
      var base = data.geographies[id] || {};
      add(base.provinces);
      add(base.provinceAdditions);
    });
    Object.keys(data.bookmarks || {}).forEach(function (id) {
      var world = data.bookmarks[id] || {}, revisions = world.revisions || {};
      add(world.provinces);
      Object.keys(revisions).forEach(function (key) { add(revisions[key] && revisions[key].provinces); });
    });
    return ids;
  }
  function siteKnown(data, id) {
    return own(data.settlementSites, id) || Object.keys(data.geographies || {}).some(function (key) {
      return own(data.geographies[key] && data.geographies[key].sites, id);
    });
  }
  function cleanName(text) { return text === text.trim() && !/[<>\x00-\x1f\x7f]/.test(text); }
  function wordFields(extra) {
    return Object.assign({
      id:{ type:'string', pattern:ID, maxLength:40 },
      name:{ type:'string', nonblank:true, maxLength:40, test:cleanName },
      group:{ type:'string', optional:'absent', ref:{ table:'placeNameGroups' } },
      until:{ type:'integer', min:1, max:3000, optional:'absent' },
      becomes:{ type:'string', optional:'absent' }
    }, extra);
  }
  /* An entry ages only into another entry of its own list, never in a loop. */
  function agingHolds(names) {
    return names.every(function (entry) {
      if ((entry.until === undefined) !== (entry.becomes === undefined)) return false;
      var seen = Object.create(null), at = entry;
      while (at && at.becomes !== undefined) {
        if (seen[at.id]) return false;
        seen[at.id] = true;
        at = find(names, at.becomes);
      }
      return !!at;
    });
  }
  /* A group answers with one name, so a list holds it once. */
  function groupsDistinct(names) {
    var seen = Object.create(null);
    return names.every(function (entry) {
      if (entry.group === undefined) return true;
      if (seen[entry.group]) return false;
      return (seen[entry.group] = true);
    });
  }
  /* The opening entry is one of the county's own. */
  function openEntryHolds(open, c) {
    return Array.isArray(c.parent.names) && c.parent.names.some(function (row) {
      return !!row && row.id === open.entry;
    });
  }
  function nameList(fields) {
    return { type:'array', minItems:1, maxItems:16, uniqueBy:['id'], items:{ type:'object', fields:fields },
      test:function (names) { return groupsDistinct(names) && agingHolds(names); } };
  }
  var GROUPS = { type:'object', keys:{ pattern:ID, maxLength:40 },
    values:{ type:'object', fields:{
      from:{ type:'integer', min:1, max:3000, optional:'absent' },
      cultures:{ type:'array', minItems:1, unique:true, items:{ type:'string', ref:{ table:'cultures' } } }
    } },
    /* A culture in two groups would have two names for one place. */
    test:function (table) {
      var seen = Object.create(null);
      return Object.keys(table).every(function (id) {
        return table[id].cultures.every(function (culture) {
          if (seen[culture]) return false;
          return (seen[culture] = true);
        });
      });
    } };
  var COUNTIES = { type:'object', keys:{ test:function (id, c) { return !!c.counties[id]; } },
    values:{ type:'object', fields:{
      /* The main settlement has the county's name; an entry's own head
         gives it a different one. */
      head:{ type:'boolean', value:true, optional:'absent' },
      /* Before this year a county whose main culture has no name for it
         opens with this entry. */
      openBefore:{ type:'object', optional:'absent', test:openEntryHolds, fields:{
        year:{ type:'integer', min:1, max:3000 },
        entry:{ type:'string', pattern:ID, maxLength:40 }
      } },
      names:nameList(wordFields({ head:{ type:'string', nonblank:true, maxLength:40, test:cleanName, optional:'absent' } }))
    } } };
  var SITES = { type:'object', keys:{ test:function (id, c) { return siteKnown(c.data, id); } },
    values:{ type:'object', fields:{ names:nameList(wordFields()) } } };

  /* Every fault in a catalogue's three tables, as messages naming the path. */
  function faults(data) {
    var context = { data:data, counties:countyIds(data) };
    return [['placeNameGroups', GROUPS], ['placeNames', COUNTIES], ['placeSiteNames', SITES]]
      .reduce(function (out, row) {
        return data[row[0]] === undefined ? out
          : out.concat(FB.schema.faults(data[row[0]], row[1], row[0], context));
      }, []);
  }

  /* ---------- reads ---------- */

  function find(names, id) {
    for (var i = 0; i < names.length; i++) if (names[i].id === id) return names[i];
    return null;
  }
  /* The name group of a lineage, which starts with the culture itself: its
     own, else its nearest listed ancestor's. A group not yet in use in the
     given year gives null, so its cultures leave every name alone. */
  function groupIn(lineage, year) {
    var table = FBDATA.placeNameGroups || {}, ids = Object.keys(table);
    for (var i = 0; i < lineage.length; i++) {
      for (var j = 0; j < ids.length; j++) {
        var group = table[ids[j]];
        if (group.cultures.indexOf(lineage[i]) >= 0) return group.from !== undefined && year < group.from ? null : ids[j];
      }
    }
    return null;
  }
  function groupOf(culture, state, year) {
    return groupIn(culture ? FB.cultureLineage(culture, state) : [], year);
  }
  /* A culture's lineage from the authored table. A world is prepared before a
     campaign's cultures exist, and FB.cultureLineage would compile and cache
     the table before a date's own cultures join it. */
  function authoredLineage(culture) {
    var line = [], table = FBDATA.cultures;
    while (typeof culture === 'string' && own(table, culture) && line.indexOf(culture) < 0) {
      line.push(culture);
      culture = table[culture] && table[culture].parent;
    }
    return line;
  }
  function places(pid) { return own(FBDATA.placeNames, pid) ? FBDATA.placeNames[pid] : null; }
  function names(pid) {
    var row = places(pid);
    return row ? row.names : null;
  }
  function entry(pid, id) {
    var list = names(pid);
    return list ? find(list, id) : null;
  }
  /* The entry a group uses for a county, or null when it has none of its own. */
  function entryFor(pid, group) {
    var list = group ? names(pid) : null;
    for (var i = 0; list && i < list.length; i++) if (list[i].group === group) return list[i];
    return null;
  }
  /* The entry an entry has aged into by a year. */
  function aged(pid, id, year) {
    var at = entry(pid, id);
    while (at && at.becomes !== undefined && year > at.until) at = entry(pid, at.becomes);
    return at;
  }
  /* The main settlement's name under an entry, or null when the table leaves
     the settlement alone. */
  function headName(pid, id) {
    var at = entry(pid, id);
    if (!at) return null;
    return at.head !== undefined ? at.head : FBDATA.placeNames[pid].head ? at.name : null;
  }

  /* ---------- opening names ---------- */

  /* The name a county of this main culture opens a world of this year with,
     and its main settlement's name, which is null when the table leaves the
     settlement alone. Null when the table has no name for the county. */
  function starting(pid, culture, year) {
    var row = places(pid);
    if (!row || !isFinite(year)) return null;
    var at = entryFor(pid, groupIn(authoredLineage(culture), year)), open = row.openBefore;
    if (!at && open && year < open.year) at = entry(pid, open.entry);
    at = at && aged(pid, at.id, year);
    return at ? { name:at.name, head:headName(pid, at.id) } : null;
  }
  /* The fields of a prepared county row that its opening name changes, or
     null. The row and its settlements may be shared, so they are only read. */
  function opening(county, year) {
    var at = starting(county.id, county.culture, year), out = null;
    if (!at) return null;
    if (at.name !== county.name) out = { name:at.name };
    var first = Array.isArray(county.settlements) ? county.settlements[0] : null;
    if (at.head && first && first.ownName !== true && first.name !== at.head) {
      out = out || {};
      out.settlements = county.settlements.slice();
      out.settlements[0] = Object.assign({}, first, { name:at.head });
    }
    return out;
  }

  FB.placeNames = {
    roots:function () { return ROOTS.slice(); },
    faults:faults,
    groupOf:groupOf,
    entry:entry,
    entryFor:entryFor,
    aged:aged,
    headName:headName,
    starting:starting,
    opening:opening
  };
})();
