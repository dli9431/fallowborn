/* Late antique special buildings with ruler and county affinity. Building ids are permanent. */
window.FBDATA = window.FBDATA || {};
FBDATA.buildings_late_antique = {};
(function () {
  'use strict';
  Object.keys(FBDATA.buildings_late_antique).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_late_antique[id]));
  });
})();
