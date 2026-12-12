/* Local folk, South: profiles and venues of the South cultures by era, in
   the record shapes of data/local_folk.js. They join
   FBDATA.localFolkProfiles and FBDATA.localFolkVenues at load; an id that
   already exists is an error, never a replacement. Keep each definition a
   literal object so the translation extractor can read it. */
window.FBDATA = window.FBDATA || {};

FBDATA.localFolkProfiles_south = {
  /* ----- South profiles ----- */
  /* ----- end South profiles ----- */
};

FBDATA.localFolkVenues_south = {
  /* ----- South venues ----- */
  /* ----- end South venues ----- */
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
  join(FBDATA.localFolkProfiles, FBDATA.localFolkProfiles_south, 'South local folk profile');
  join(FBDATA.localFolkVenues, FBDATA.localFolkVenues_south, 'South local folk venue');
})();
