/* Gatherings, West: period gathering programmes and activities of the West
   cultures. programmes and tracks use the FBDATA.tournaments schema and
   join its programme and track tables; programmeRules and trackRules use
   the FBDATA.tournamentRules schema and join its programme and track rule
   tables. They join here, after data/tournaments.js. A programme or track
   needs its rule row, keyed by the same id. Keep each definition a literal
   object. An id that already exists is an error, never a replacement. The
   tables are empty until the gathering contract lands; docs/MODDING.md
   (Court life as data) gives the reserved record shape. */
window.FBDATA = window.FBDATA || {};

FBDATA.gatherings_west = {
  region:'West',
  programmes:{
    /* ----- Court life as data: West gathering programmes ----- */
    /* ----- end west gathering programmes ----- */
  },
  tracks:{
    /* ----- Court life as data: West gathering activities ----- */
    /* ----- end west gathering activities ----- */
  },
  programmeRules:{
    /* ----- Court life as data: West programme rules ----- */
    /* ----- end west programme rules ----- */
  },
  trackRules:{
    /* ----- Court life as data: West activity rules ----- */
    /* ----- end west activity rules ----- */
  }
};

(function () {
  'use strict';
  var source = FBDATA.gatherings_west, joins = [
    ['programmes', FBDATA.tournaments.programmes, 'gathering programme'],
    ['tracks', FBDATA.tournaments.tracks, 'gathering activity'],
    ['programmeRules', FBDATA.tournamentRules.programmes, 'programme rule'],
    ['trackRules', FBDATA.tournamentRules.tracks, 'activity rule']
  ];
  // Check every table before joining any, so a duplicate joins nothing.
  joins.forEach(function (join) {
    Object.keys(source[join[0]]).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(join[1], id))
        throw new Error('Duplicate ' + source.region + ' ' + join[2] + ': ' + id);
    });
  });
  joins.forEach(function (join) {
    Object.keys(source[join[0]]).forEach(function (id) { join[1][id] = source[join[0]][id]; });
  });
})();
