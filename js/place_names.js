/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE

   FBDATA.placeNames gives a county several names, one for each group of
   cultures that had its own. FBDATA.placeSiteNames does the same for single
   settlements, and FBDATA.placeNameGroups says which cultures use each group.
   All three are plain data (data/place_names.js) that a mod can extend.

   This file checks those tables and answers which name a culture uses, and
   which name a county opens a world with. Those reads use only their
   arguments and FBDATA and write nothing. During play a daily phase then
   gives a county its ruling culture's name after years of unbroken rule,
   recorded in state.placeNames and shown on the bound world. Nothing here
   draws random numbers. Design: docs/designs/provinces.md (Names by ruling
   culture).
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

  function openingEntry(pid, culture, year) {
    var row = places(pid);
    if (!row || !isFinite(year)) return null;
    var at = entryFor(pid, groupIn(authoredLineage(culture), year)), open = row.openBefore;
    if (!at && open && year < open.year) at = entry(pid, open.entry);
    return at && aged(pid, at.id, year);
  }
  /* The name a county of this main culture opens a world of this year with,
     and its main settlement's name, which is null when the table leaves the
     settlement alone. Null when the table has no name for the county. */
  function starting(pid, culture, year) {
    var at = openingEntry(pid, culture, year);
    return at ? { name:at.name, head:headName(pid, at.id) } : null;
  }
  /* Whether a settlement after the first already has this name. */
  function heldByAnother(settlements, name) {
    for (var i = 1; i < settlements.length; i++) if (settlements[i] && settlements[i].name === name) return true;
    return false;
  }

  /* A start's name stands unless it is a generic description or another
     form of the same place. A generic description is an English geographic
     description of the land, recognised by these words ("Middle Volga",
     "Asturian uplands", "Kath district"). */
  var GENERIC = new RegExp('(^|[\\s,(-])(communities|community|settlements|settlement|households|' +
    'coast|coastal|shore|district|districts|area|lower|middle|upper|inner|outer|northern|southern|eastern|' +
    'western|central|southeastern|northwestern|southwestern|northeastern|valley|interior|plateau|uplands|' +
    'highlands|lowlands|foothills|basin|plain|plains|downs|oasis|oases|mouth|lake|lakes|lakeshore|delta|' +
    'crossing|crossings|channels|estuary|approaches|stronghold|headwaters|confluence|corridor|margin|steppe|' +
    'marches|marshes|wetland|hills|islands|forest|lands|gardens)(?=$|[\\s,)-])', 'i');
  function generic(name) { return typeof name === 'string' && GENERIC.test(name); }

  function geographies() {
    var table = FBDATA.geographies || {};
    return Object.keys(table).map(function (id) { return table[id]; }).filter(function (g) {
      return !!g && typeof g === 'object';
    });
  }
  /* Seed rows by county id, built once for each seed list. */
  var seedIndex = new WeakMap();
  function seedNames(pid) {
    var out = [];
    geographies().forEach(function (g) {
      [g.provinces, g.provinceAdditions].forEach(function (list) {
        if (!Array.isArray(list)) return;
        var index = seedIndex.get(list);
        if (!index || index.length !== list.length) {
          index = { length:list.length, rows:Object.create(null) };
          list.forEach(function (row) { if (row && typeof row.id === 'string') index.rows[row.id] = row; });
          seedIndex.set(list, index);
        }
        var row = index.rows[pid];
        if (row && typeof row.name === 'string') out.push(row.name);
      });
    });
    return out;
  }
  /* Every name the table gives a county or its main settlement. */
  function tableNames(pid) {
    var out = [];
    (names(pid) || []).forEach(function (row) {
      out.push(row.name);
      if (row.head !== undefined) out.push(row.head);
    });
    return out;
  }
  /* Another form of the county's place: a name the table gives it or the
     name a geography base seeds it with. */
  function form(pid, name) {
    return tableNames(pid).indexOf(name) >= 0 || seedNames(pid).indexOf(name) >= 0;
  }
  /* The dated name lists that name a county in a prepared world: the row's
     own, else each base's (world.js resolveGeography). */
  function countyLists(county) {
    if (county.names !== undefined) return [county.names];
    return geographies().map(function (g) {
      var named = g.names && g.names.provinces;
      return named && own(named, county.id) ? named[county.id] : null;
    });
  }
  function siteLists(site) {
    var lists = [own(FBDATA.settlementSites, site) && FBDATA.settlementSites[site] ? FBDATA.settlementSites[site].names : null];
    geographies().forEach(function (g) {
      if (g.sites && own(g.sites, site) && g.sites[site]) lists.push(g.sites[site].names);
      if (g.names && g.names.sites && own(g.names.sites, site)) lists.push(g.names.sites[site]);
    });
    return lists;
  }
  /* Whether a name is the one a dated list gives for this year, and so was
     chosen for this start. A generic description never counts. */
  function datedFor(lists, name, year, culture) {
    return !generic(name) && lists.some(function (list) {
      return Array.isArray(list) && FB.datedPlaceName(list, year, culture) === name;
    });
  }
  /* The site each base's default layout puts first in a county. */
  function usualSites(pid) {
    var layouts = FBDATA.settlementLayouts || {}, out = [];
    geographies().forEach(function (g) {
      var layout = typeof g.defaultLayout === 'string' && own(layouts, g.defaultLayout) ? layouts[g.defaultLayout] : null;
      var rows = layout && own(layout, pid) && Array.isArray(layout[pid]) ? layout[pid] : null;
      if (rows && rows[0] && typeof rows[0].site === 'string') out.push(rows[0].site);
    });
    return out;
  }
  /* Whether the county's name was chosen for this start, so the table leaves
     the county and its main settlement alone:
     - the row says so with ownName: true (a mod or a bookmark edit);
     - a dated name gives it for this year (the row's own list, else its
       base's), and it is not a generic description;
     - a row without dated names gives a name that is no generic description
       and no base seed's name, and its curated main settlement has the same
       name: either a name the table does not know for the county, or the
       table's name for a different site than the base's usual one. */
  function chosen(county, year) {
    var name = county.name;
    if (county.ownName === true) return true;
    if (typeof name !== 'string') return false;
    if (datedFor(countyLists(county), name, year, county.culture)) return true;
    var first = Array.isArray(county.settlements) ? county.settlements[0] : null;
    if (county.names !== undefined || generic(name) || !first || first.fill || first.name !== name ||
        seedNames(county.id).indexOf(name) >= 0) return false;
    if (tableNames(county.id).indexOf(name) < 0) return true;
    var usual = usualSites(county.id);
    return usual.length > 0 && usual.indexOf(first.site) < 0;
  }
  /* Whether the main settlement takes the table's head name. It does only
     when its name is a generic description, the county's opening name or
     another form of the place, and neither the start nor the table says
     otherwise: it has no own name (ownName) and no dated name for this
     year, another settlement does not hold the new name already, and no
     other settlement repeats its own name, so validation still sees an
     authored repeat. */
  function headTakes(county, head, start, year) {
    var list = county.settlements, first = Array.isArray(list) ? list[0] : null;
    if (!head || !first || first.ownName === true || typeof first.name !== 'string' || first.name === head) return false;
    if (heldByAnother(list, head) || heldByAnother(list, first.name)) return false;
    if (typeof first.site === 'string' && datedFor(siteLists(first.site), first.name, year, county.culture)) return false;
    return generic(first.name) || first.name === start || form(county.id, first.name);
  }
  /* The fields of a prepared county row that its opening name changes, or
     null. The row and its settlements may be shared, so they are only read.
     A name chosen for the start stands with its main settlement's. Otherwise
     the county takes the table's name and its main settlement the table's
     head name under headTakes. */
  function opening(county, year) {
    var at = starting(county.id, county.culture, year), out = null;
    if (!at) return null;
    if (at.name !== county.name) {
      if (chosen(county, year)) return null;
      out = { name:at.name };
    }
    if (headTakes(county, at.head, county.name, year)) {
      out = out || {};
      out.settlements = county.settlements.slice();
      out.settlements[0] = Object.assign({}, county.settlements[0], { name:at.head });
    }
    return out;
  }

  /* ---------- names during play ----------
     state.placeNames is optional and keyed by county id. It holds only the
     counties whose name changed or whose clock runs:
       entry  the id of the name the county has now, absent while it has the
              name its world opened with
       group  the ruling name group whose wait is running
       since  the turn that wait began, always given with group
       former the entries the county had after its starting one and before the
              one it has now, oldest first; absent when there are none
     It never holds a name's text, so a corrected spelling reaches old saves. */
  var YEAR_DAYS = 360;

  /* world -> county id -> the starting names this file replaced there. Built
     worlds are cached and shared between campaigns. */
  var replaced = new WeakMap();
  var book = null;

  /* The counties of the bound world whose name can change, in map order, with
     the entry each opened with (null when its name came from elsewhere). A
     county moved off the base's seed is a different place and has none. */
  function changeable() {
    var world = FB.world, rows = FBDATA.provinces;
    if (book && book.world === world && book.rows === rows && book.table === FBDATA.placeNames) return book;
    var seeds = Object.create(null), date = FB.activeBookmark && FB.activeBookmark.date;
    (FB.activeGeography && FB.activeGeography.provinces || []).forEach(function (seed) {
      if (seed && seed.id) seeds[seed.id] = seed;
    });
    book = { world:world, rows:rows, table:FBDATA.placeNames, ids:[], began:Object.create(null) };
    (rows || []).forEach(function (row) {
      var list = names(row.id), seed = seeds[row.id];
      if (!list || list.length < 2 || !world.byId[row.id] || !seed || seed.x !== row.x || seed.y !== row.y) return;
      var at = date ? openingEntry(row.id, row.culture, date.year) : null;
      if (!at || at.name !== row.name) at = list.filter(function (one) { return one.name === row.name; })[0];
      book.ids.push(row.id);
      book.began[row.id] = at ? at.id : null;
    });
    return book;
  }

  function redraw() {
    if (FB.ui && FB.ui.resetLocationSearchCache) FB.ui.resetLocationSearchCache();
    if (FB.map && FB.map.relabel) FB.map.relabel();
  }
  /* Give a county and its main settlement their starting names back. */
  function putBack(world, pid) {
    var all = replaced.get(world), was = all && all[pid];
    if (!was) return false;
    world.byId[pid].name = was.name;
    if (was.site) was.site.name = was.head;
    delete all[pid];
    return true;
  }
  /* Show the entry a county's record names, or its starting name. */
  function show(state, pid) {
    var world = FB.world, changed = putBack(world, pid);
    var row = own(state.placeNames, pid) ? state.placeNames[pid] : null;
    var at = row && row.entry ? entry(pid, row.entry) : null;
    if (!at) return changed;
    var pr = world.byId[pid], info = world.sitesByProv && world.sitesByProv[pid];
    var first = Array.isArray(pr.settlements) ? pr.settlements[0] : null;
    var site = info && info.list[0], head = headName(pid, at.id);
    if (!head || !first || first.ownName === true || !site || site.site !== first.site) site = null;
    var all = replaced.get(world);
    if (!all) replaced.set(world, all = Object.create(null));
    all[pid] = { name:pr.name, site:site, head:site && site.name };
    pr.name = at.name;
    if (site) site.name = head;
    return true;
  }
  /* Every starting name of the bound world, as no campaign had changed it. */
  function startingNames() {
    var world = FB.world, all = world && replaced.get(world), changed = false;
    if (all) Object.keys(all).forEach(function (pid) { changed = putBack(world, pid) || changed; });
    return changed;
  }

  /* Drop what a save names that this catalogue does not have. The county then
     shows its starting name, and a lost clock starts again at its next check. */
  function repair(state) {
    if (state.placeNames === undefined) return;
    if (!state.placeNames || typeof state.placeNames !== 'object' || Array.isArray(state.placeNames)) {
      delete state.placeNames;
      return;
    }
    var began = changeable().began;
    Object.keys(state.placeNames).forEach(function (pid) {
      var row = state.placeNames[pid];
      if (!(pid in began) || !row || typeof row !== 'object') { delete state.placeNames[pid]; return; }
      var known = typeof row.entry === 'string' && entry(pid, row.entry);
      var runs = typeof row.group === 'string' && own(FBDATA.placeNameGroups, row.group) &&
        typeof row.since === 'number' && Math.floor(row.since) === row.since &&
        row.since >= 0 && row.since <= state.turn;
      var past = [];
      (Array.isArray(row.former) ? row.former : []).forEach(function (one) {
        if (typeof one === 'string' && entry(pid, one) && past.indexOf(one) < 0) past.push(one);
      });
      record(state, pid, known ? row.entry : null, runs ? row.group : null, row.since, past);
    });
  }
  function record(state, pid, id, group, since, past) {
    var row = {};
    if (id) row.entry = id;
    if (group) { row.group = group; row.since = since; }
    if (past && past.length) row.former = past;
    if (id || group || row.former) state.placeNames[pid] = row;
    else delete state.placeNames[pid];
  }

  /* Show a campaign's names on the bound world. The world may carry another
     campaign's, so every starting name comes back first. A null state leaves
     the starting names. */
  function adopt(state) {
    if (!FB.world || !FB.world.byId) return;
    book = null;
    var changed = startingNames();
    if (state && state.placeNames !== undefined) {
      repair(state);
      Object.keys(state.placeNames || {}).forEach(function (pid) { changed = show(state, pid) || changed; });
    }
    if (changed) redraw();
  }

  /* ---------- what the player sees ---------- */

  /* The English line is registered at boot, so a Chronicle entry from a save
     renders before any catalogue loads. */
  FB.msg('news.place.renamed', '{oldName} is now called {newName}.');

  /* Which part of the player's audience a county matters to: 2 when it lies in
     the player's realm, 1 when the household holds land, a lordship or an
     enterprise in it, 3 for both, 0 for neither. Read only. */
  function stake(state, pid) {
    var player = state.player, realms = state.realms || {}, mask = 0;
    if (!player) return 0;
    var ruling = realms.player && realms.player.alive && FB.station.rulesRealm(player, state) ? 'player' : player.liege;
    var sovereign = (ruling && FB.topRealm(state, ruling)) || (state.owner && state.owner[player.provinceId]) || 'player';
    var owner = state.owner && state.owner[pid];
    if (owner && (owner === sovereign || FB.topRealm(state, owner) === sovereign)) mask |= 2;
    if (state.holder && state.holder[pid] === 'player' ||
        (Array.isArray(player.enterprises) && player.enterprises.some(function (e) { return !!e && e.provinceId === pid; })) ||
        (player.charId && FB.holdsSettlementInCounty && FB.holdsSettlementInCounty(state, { kind:'character', id:player.charId }, pid))) mask |= 1;
    return mask;
  }
  /* A Chronicle line for a county the player has a stake in. The descriptor
     keeps both names, so the line reads as it was written after a later change. */
  function announce(state, pid, was) {
    var now = FB.world.byId[pid].name, audience = was !== now ? stake(state, pid) : 0;
    if (!audience) return;
    FB.news(state, FB.message('news.place.renamed', { oldName:was, newName:now }),
      { audience:audience, toast:false });
  }
  /* The names a county has had and no longer has, newest first, as the bound
     world shows them. Empty for a county that never changed. */
  function former(state, pid) {
    var row = state && own(state.placeNames, pid) ? state.placeNames[pid] : null;
    if (!row || !FB.world || !FB.world.byId || !FB.world.byId[pid]) return [];
    var order = [], began = changeable().began[pid], seen = Object.create(null), out = [];
    if (began) order.push(began);
    (Array.isArray(row.former) ? row.former : []).forEach(function (id) { order.push(id); });
    seen[FB.world.byId[pid].name] = true;
    for (var i = order.length - 1; i >= 0; i--) {
      var at = entry(pid, order[i]);
      if (at && !seen[at.name]) { seen[at.name] = true; out.push(at.name); }
    }
    return out;
  }

  /* The name group of the county's top sovereign. seen keeps the answer for
     each sovereign while many counties are read at once. */
  function rulingGroup(state, pid, seen) {
    var holder = state.owner && state.owner[pid];
    if (!holder) return null;
    var top = FB.topRealm(state, holder);
    if (!own(seen, top)) {
      var ruler = FB.political.governingIdentity(state, top);
      seen[top] = groupOf(ruler && ruler.eliteCultureId, state, state.date.year);
    }
    return seen[top];
  }
  /* One county's check. True when its name changed. */
  function check(state, pid, seen) {
    if (FB.world.byId[pid].wasteland) return false;
    var year = state.date.year, began = changeable().began[pid], was = FB.world.byId[pid].name;
    var row = own(state.placeNames, pid) ? state.placeNames[pid] : {};
    var past = Array.isArray(row.former) ? row.former.slice() : [];
    var had = row.entry || began, now = had ? aged(pid, had, year) : null;
    var group = rulingGroup(state, pid, seen), target = entryFor(pid, group), since = row.since;
    var id = now ? now.id : null;
    target = target && aged(pid, target.id, year);
    if (!target || target.id === id) group = null;
    else if (row.group !== group) since = state.turn;
    else {
      var shared = groupOf(FB.countyCulture(state, pid), state, year) === group;
      var years = FBDATA.balance[shared ? 'placeNameSharedYears' : 'placeNameTakeoverYears'];
      if (state.turn - since >= years * YEAR_DAYS) { id = target.id; group = null; }
    }
    /* The starting name is implied, so it is listed only when it was replaced
       again after another name; a name appears once, at its latest place. */
    if (id !== had && had && (had !== began || past.length)) {
      if (past.indexOf(had) >= 0) past.splice(past.indexOf(had), 1);
      past.push(had);
    }
    record(state, pid, id === began ? null : id, group, since, past);
    var changed = id !== had && show(state, pid);
    if (changed) announce(state, pid, was);
    return changed;
  }
  /* The first day of a campaign, and of a save from before this record, starts
     every clock. Each later day checks a few counties, picked by its number. */
  function day(state) {
    var ids = changeable().ids, seen = {}, changed = false, due = ids;
    if (!ids.length) return;
    if (state.placeNames === undefined) state.placeNames = {};
    else {
      var count = Math.min(FBDATA.balance.placeNameChecksPerDay, ids.length);
      due = [];
      for (var i = 0; i < count; i++) due.push(ids[(state.turn * count + i) % ids.length]);
    }
    due.forEach(function (pid) { changed = check(state, pid, seen) || changed; });
    if (changed) redraw();
  }

  /* Binding a world, starting a campaign and restoring a save all restore the
     world's converted wastelands first. Its names follow at the same moment. */
  var restoreLand = FB.restoreWastelandSettlements;
  FB.restoreWastelandSettlements = function (state) {
    if (startingNames()) redraw();
    var result = restoreLand.apply(this, arguments);
    adopt(state);
    return result;
  };
  FB.dayPhases.register({ id:'world.placeNames', order:295, cadence:'daily', mode:'both',
    condition:null, run:function (s) { day(s); } });

  FB.placeNames = {
    adopt:adopt,
    day:day,
    roots:function () { return ROOTS.slice(); },
    faults:faults,
    groupOf:groupOf,
    entry:entry,
    entryFor:entryFor,
    aged:aged,
    headName:headName,
    starting:starting,
    opening:opening,
    former:former
  };
})();
