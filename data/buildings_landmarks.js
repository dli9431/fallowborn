/* One-of-a-kind landmark buildings in their real counties. Building ids are permanent. */
window.FBDATA = window.FBDATA || {};
FBDATA.buildings_landmarks = {};
(function () {
  'use strict';
  Object.keys(FBDATA.buildings_landmarks).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_landmarks[id]));
  });
})();
