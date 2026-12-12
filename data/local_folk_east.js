/* Local folk, East: profiles and venues of the East cultures by era, in the
   record shapes of data/local_folk.js. They join FBDATA.localFolkProfiles
   and FBDATA.localFolkVenues at load; an id that already exists is an
   error, never a replacement. Keep each definition a literal object so the
   translation extractor can read it. */
window.FBDATA = window.FBDATA || {};

FBDATA.localFolkProfiles_east = {
  /* ----- East profiles ----- */
  /* ----- end East profiles ----- */
};

FBDATA.localFolkVenues_east = {
  /* ----- East venues ----- */
  /* ----- end East venues ----- */
};

(function () {
  'use strict';
  function join(target, rows, label) {
    if (!target) return;
    Object.keys(rows).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(target, id))
        throw new Error('Duplicate ' + label + ': ' + id);
      target[id] = rows[id];
    });
  }
  join(FBDATA.localFolkProfiles, FBDATA.localFolkProfiles_east, 'East local folk profile');
  join(FBDATA.localFolkVenues, FBDATA.localFolkVenues_east, 'East local folk venue');
})();
