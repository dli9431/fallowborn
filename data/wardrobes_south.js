/* Regional wardrobes, South. Each entry is a wardrobe in the schema of
   data/wardrobes.js and joins FBDATA.wardrobes here; a wardrobe id that
   already exists is an error, never a replacement. Era and government
   costumes still choose among all wardrobes. No wardrobe is declared yet. */
window.FBDATA = window.FBDATA || {};

FBDATA.wardrobes_south = {
};

(function () {
  'use strict';
  Object.keys(FBDATA.wardrobes_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.wardrobes, id))
      throw new Error('Duplicate regional wardrobe: ' + id);
    FBDATA.wardrobes[id] = FBDATA.wardrobes_south[id];
  });
})();
