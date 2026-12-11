/* Period looks, South: culture profiles for the middle_eastern and african
   traditions. Entries are keyed by culture id and join FBDATA.lookCultures
   (data/looks.js) here; a culture another file already declares is an
   error. Keep each entry a literal so the translation extractor can read
   it. No profile is declared yet. */
window.FBDATA = window.FBDATA || {};

FBDATA.looks_south = {
};

(function () {
  'use strict';
  Object.keys(FBDATA.looks_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.lookCultures, id))
      throw new Error('Duplicate period look culture: ' + id);
    FBDATA.lookCultures[id] = FBDATA.looks_south[id];
  });
})();
