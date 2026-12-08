/* Persian, Armenian and Georgian rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_persia_caucasus = {};

(function () {
  'use strict';
  Object.keys(FBDATA.risePaths_persia_caucasus).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_persia_caucasus[id];
  });
})();
