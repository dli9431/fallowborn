/* Late antique items. Definitions use the FBDATA.items schema (data/map_data.js)
   and join that catalogue here, before data/markets.js assigns market baskets.
   Keep each definition a literal object so the translation extractor can read
   it. An id that already exists is an error, never a replacement. */
window.FBDATA = window.FBDATA || {};

FBDATA.items_late_antique = {};

(function () {
  'use strict';
  Object.keys(FBDATA.items_late_antique).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.items, id))
      throw new Error('Duplicate late antique item: ' + id);
    FBDATA.items[id] = FBDATA.items_late_antique[id];
  });
})();
