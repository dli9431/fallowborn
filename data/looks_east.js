/* Period looks, East: culture profiles for the byzantine_caucasian,
   slavic_baltic, steppe and uralic traditions. Entries are keyed by culture
   id and join FBDATA.lookCultures (data/looks.js) here; a culture another
   file already declares is an error. Keep each entry a literal so the
   translation extractor can read it. No profile is declared yet. */
window.FBDATA = window.FBDATA || {};

FBDATA.looks_east = {
};

(function () {
  'use strict';
  Object.keys(FBDATA.looks_east).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.lookCultures, id))
      throw new Error('Duplicate period look culture: ' + id);
    FBDATA.lookCultures[id] = FBDATA.looks_east[id];
  });
})();
