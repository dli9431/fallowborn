/* Item art profiles, South: how items look by the culture and period that
   made them. Entries join FBDATA.itemArtProfiles here; an id another file
   already declares is an error. Item pictures do not read this table yet.
   No profile is declared yet. */
window.FBDATA = window.FBDATA || {};

FBDATA.item_art_south = {
};

(function () {
  'use strict';
  FBDATA.itemArtProfiles = FBDATA.itemArtProfiles || {};
  Object.keys(FBDATA.item_art_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.itemArtProfiles, id))
      throw new Error('Duplicate item art profile: ' + id);
    FBDATA.itemArtProfiles[id] = FBDATA.item_art_south[id];
  });
})();
