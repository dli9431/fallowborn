/* High medieval special buildings with ruler and county affinity. Building ids are permanent. */
window.FBDATA = window.FBDATA || {};
FBDATA.buildings_high_medieval = {};
(function () {
  'use strict';
  Object.keys(FBDATA.buildings_high_medieval).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_high_medieval[id]));
  });
})();
