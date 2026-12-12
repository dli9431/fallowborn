/* Historical ambitions, South: period foundations of the South. Records
   use the FBDATA.historicalAmbitions schema (data/ambitions.js) and join
   that list here, after data/ambitions_east.js. Keep each record a literal
   object. An id that already exists is an error, never a replacement. The
   list is empty until the historical ambition contract lands;
   docs/MODDING.md (Court life as data) gives the reserved record shape. */
window.FBDATA = window.FBDATA || {};

FBDATA.ambitions_south = [
  /* ----- Court life as data: South ambitions ----- */
  /* ----- end south ambitions ----- */
];

(function () {
  'use strict';
  var known = {};
  FBDATA.historicalAmbitions.forEach(function (row) { if (row) known[row.id] = true; });
  FBDATA.ambitions_south.forEach(function (row) {
    if (!row || Object.prototype.hasOwnProperty.call(known, row.id))
      throw new Error('Duplicate South ambition: ' + (row && row.id));
    known[row.id] = true;
  });
  FBDATA.ambitions_south.forEach(function (row) { FBDATA.historicalAmbitions.push(row); });
})();
