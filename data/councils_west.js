/* Economy as data: period councils and assemblies, West. Entries are keyed
   by id and join FBDATA.periodCouncils and FBDATA.periodAssemblies
   (data/institution_rules.js) here; an id another file already declares is
   an error. Their availability rows live in data/systems.js
   (FBDATA.institutionAvailability, West block). Empty until this region's
   rows are authored; docs/MODDING.md (Economy as data) records the shapes. */
window.FBDATA = window.FBDATA || {};

FBDATA.councils_west = {};
FBDATA.assemblies_west = {};

(function () {
  'use strict';
  function join(region, table, kind) {
    Object.keys(region).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(table, id))
        throw new Error('Duplicate period ' + kind + ': ' + id);
      table[id] = region[id];
    });
  }
  join(FBDATA.councils_west, FBDATA.periodCouncils, 'council');
  join(FBDATA.assemblies_west, FBDATA.periodAssemblies, 'assembly');
})();
