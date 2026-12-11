/* Period looks, West: culture profiles for the romance, west_european and
   celtic traditions and the gothic-parent cultures. Entries are keyed by
   culture id and join FBDATA.lookCultures (data/looks.js) here; a culture
   another file already declares is an error. Keep each entry a literal so
   the translation extractor can read it. No profile is declared yet. */
window.FBDATA = window.FBDATA || {};

FBDATA.looks_west = {
};

(function () {
  'use strict';
  Object.keys(FBDATA.looks_west).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.lookCultures, id))
      throw new Error('Duplicate period look culture: ' + id);
    FBDATA.lookCultures[id] = FBDATA.looks_west[id];
  });
})();
