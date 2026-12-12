/* Economy as data: tax sources and extraordinary levies, West. Entries are
   keyed by id and join FBDATA.taxSources and FBDATA.extraordinaryLevies
   (data/tax_sources.js) here; an id another file already declares is an
   error. Empty until this region's rows are authored; docs/MODDING.md
   (Economy as data) records the shapes. */
window.FBDATA = window.FBDATA || {};

FBDATA.taxes_west = {};
FBDATA.levies_west = {};

(function () {
  'use strict';
  function join(region, table, kind) {
    Object.keys(region).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(table, id))
        throw new Error('Duplicate ' + kind + ': ' + id);
      table[id] = region[id];
    });
  }
  join(FBDATA.taxes_west, FBDATA.taxSources, 'tax source');
  join(FBDATA.levies_west, FBDATA.extraordinaryLevies, 'extraordinary levy');
})();
