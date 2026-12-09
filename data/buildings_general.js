/* General buildings: buildable anywhere, with no culture or religion requirement. Building ids are permanent. */
window.FBDATA = window.FBDATA || {};
FBDATA.buildings_general = {};
(function () {
  'use strict';
  Object.keys(FBDATA.buildings_general).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_general[id]));
  });
})();
