/* Plots, East: period hostile plots of the East cultures. Definitions use
   the FBDATA.plots schema (data/map_data.js and data/intrigue.js) and join
   that table here, after data/plots_west.js. Keep each definition a literal
   object. An id that already exists is an error, never a replacement. The
   table is empty until the plot kind contract lands; docs/MODDING.md (Court
   life as data) gives the reserved record shape. */
window.FBDATA = window.FBDATA || {};

FBDATA.plots_east = {
  /* ----- Court life as data: East plots ----- */
  /* ----- end east plots ----- */
};

(function () {
  'use strict';
  Object.keys(FBDATA.plots_east).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.plots, id))
      throw new Error('Duplicate East plot: ' + id);
    FBDATA.plots[id] = FBDATA.plots_east[id];
  });
})();
