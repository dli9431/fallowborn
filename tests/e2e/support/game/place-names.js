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
   Returns error (the message when the file throws), added (the counties it
   brought), faults, missing (counties neither named nor skipped) and repeated
   ("group:name county/county" for a name two counties share in one group). */
async function loadRegion(page, region) {
  return page.evaluate(function (input) {
    const before = Object.keys(FBDATA.placeNames);
    let error = null;
    try { new Function(input.source)(); } catch (fault) { error = fault.message; }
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
      added:ids.filter(function (id) { return before.indexOf(id) < 0; }).sort(),
      faults:FB.placeNames.faults(FBDATA),
      missing:input.counties.filter(function (id) {
        return ids.indexOf(id) < 0 && input.skipped.indexOf(id) < 0;
      }).sort(),
      repeated:repeated.sort()
    };
  }, {
    source:region.source !== undefined ? region.source : fs.readFileSync(path.join(gameRoot, region.file), 'utf8'),
    counties:region.counties || [],
    skipped:region.skipped || []
  });
}

module.exports = { loadRegion:loadRegion, regionSource:regionSource };
