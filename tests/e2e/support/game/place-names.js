'use strict';

const fs = require('fs');
const path = require('path');

const gameRoot = path.resolve(__dirname, '..', '..', '..', '..');

/* The text of a region file with these counties, in the format docs/MODDING.md
   describes (Place names by ruling culture). */
function regionSource(places) {
  return '(function () {\n  \'use strict\';\n  var PLACES = ' + JSON.stringify(places, null, 2) + ';\n' +
    '  Object.keys(PLACES).forEach(function (id) {\n' +
    '    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {\n' +
    '      throw new Error(\'County already has place names: \' + id);\n    }\n' +
    '    FBDATA.placeNames[id] = PLACES[id];\n  });\n})();\n';
}

/* Load one region into an open game and review the table it makes.
     region.file      a region file, as a path from the game root
     region.source    or its text
     region.counties  the county ids the region must cover
     region.skipped   those it leaves out on purpose
   A file index.html already loads is read from the loaded table the first
   time a page asks for it: added then lists the counties the file names, and
   error says so when the loaded table differs from the file. Asking again
   runs the file a second time, which a region file refuses. A case that
   removed the file's counties first runs it as before.
   Returns error (the message when the file throws), added (the counties it
   brought), faults, missing (counties neither named nor skipped) and repeated
   ("group:name county/county" for a name two counties share in one group),
   all over the whole loaded table. */
async function loadRegion(page, region) {
  return page.evaluate(function (input) {
    const before = Object.keys(FBDATA.placeNames);
    let error = null, read = null;
    const loaded = !!input.file && Array.prototype.some.call(document.querySelectorAll('script[src]'), function (script) {
      return script.getAttribute('src') === input.file;
    });
    window.E2E_PLACE_REGIONS_READ = window.E2E_PLACE_REGIONS_READ || {};
    /* The file's own counties, from a run against an empty table. */
    const scratch = { placeNames:{} };
    if (loaded) {
      try { new Function('FBDATA', 'window', input.source)(scratch, { FBDATA:scratch }); } catch (fault) { /* run below */ }
    }
    const own = Object.keys(scratch.placeNames);
    /* A case that cleared the file's counties loads it again for real. */
    const present = own.length > 0 && own.every(function (id) {
      return Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id);
    });
    if (loaded && present && !window.E2E_PLACE_REGIONS_READ[input.file]) {
      window.E2E_PLACE_REGIONS_READ[input.file] = true;
      read = own;
      const differs = read.filter(function (id) {
        return JSON.stringify(scratch.placeNames[id]) !== JSON.stringify(FBDATA.placeNames[id]);
      });
      if (differs.length) error = 'Loaded table differs from the file: ' + differs.join(', ');
    } else {
      try { new Function(input.source)(); } catch (fault) { error = fault.message; }
    }
    const table = FBDATA.placeNames, ids = Object.keys(table), seen = {}, repeated = [];
    /* An entry without a group belongs to the group of the one that ages into it. */
    function groupOf(names, entry, depth) {
      if (entry.group || depth > names.length) return entry.group || null;
      const from = names.filter(function (other) { return other.becomes === entry.id; })[0];
      return from ? groupOf(names, from, depth + 1) : null;
    }
    ids.forEach(function (id) {
      table[id].names.forEach(function (entry) {
        const group = groupOf(table[id].names, entry, 0);
        if (!group) return;
        const key = group + ':' + entry.name;
        if (seen[key] && seen[key] !== id) repeated.push(key + ' ' + seen[key] + '/' + id);
        else seen[key] = id;
      });
    });
    return {
      error:error,
      added:(read || ids.filter(function (id) { return before.indexOf(id) < 0; })).slice().sort(),
      faults:FB.placeNames.faults(FBDATA),
      missing:input.counties.filter(function (id) {
        return ids.indexOf(id) < 0 && input.skipped.indexOf(id) < 0;
      }).sort(),
      repeated:repeated.sort()
    };
  }, {
    file:region.file || null,
    source:region.source !== undefined ? region.source : fs.readFileSync(path.join(gameRoot, region.file), 'utf8'),
    counties:region.counties || [],
    skipped:region.skipped || []
  });
}

/* Whether index.html loads a region file and every county it names is in the
   table before any helper runs. */
async function loadedAtStartup(page, file) {
  return page.evaluate(function (input) {
    const listed = Array.prototype.some.call(document.querySelectorAll('script[src]'), function (script) {
      return script.getAttribute('src') === input.file;
    });
    const scratch = { placeNames:{} };
    new Function('FBDATA', 'window', input.source)(scratch, { FBDATA:scratch });
    const ids = Object.keys(scratch.placeNames);
    return listed && ids.length > 0 && ids.every(function (id) {
      return JSON.stringify(scratch.placeNames[id]) === JSON.stringify(FBDATA.placeNames[id]);
    });
  }, { file:file, source:fs.readFileSync(path.join(gameRoot, file), 'utf8') });
}

module.exports = { loadRegion:loadRegion, regionSource:regionSource, loadedAtStartup:loadedAtStartup };
