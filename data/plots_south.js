/* Plots, South: period hostile plots of the South cultures. Definitions use
   the FBDATA.plots schema (data/map_data.js and data/intrigue.js) and join
   that table here, after data/plots_east.js. Keep each definition a literal
   object. An id that already exists is an error, never a replacement. The
   table is empty until the plot kind contract lands; docs/MODDING.md (Court
   life as data) gives the reserved record shape. */
window.FBDATA = window.FBDATA || {};

FBDATA.plots_south = {
  /* ----- Court life as data: South plots ----- */
  /* ----- end south plots ----- */
};

(function () {
  'use strict';
  Object.keys(FBDATA.plots_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.plots, id))
      throw new Error('Duplicate South plot: ' + id);
    FBDATA.plots[id] = FBDATA.plots_south[id];
  });
})();
