/* Gatherings, South: period gathering programmes and activities of the
   South cultures. programmes and tracks use the FBDATA.tournaments schema
   and join its programme and track tables; programmeRules and trackRules
   use the FBDATA.tournamentRules schema and join its programme and track
   rule tables. They join here, after data/gatherings_east.js. A programme
   or track needs its rule row, keyed by the same id. Keep each definition
   a literal object. An id that already exists is an error, never a
   replacement. The tables are empty until the gathering contract lands;
   docs/MODDING.md (Court life as data) gives the reserved record shape. */
window.FBDATA = window.FBDATA || {};

FBDATA.gatherings_south = {
  region:'South',
  programmes:{
    /* ----- Court life as data: South gathering programmes ----- */
    /* ----- end south gathering programmes ----- */
  },
  tracks:{
    /* ----- Court life as data: South gathering activities ----- */
    /* ----- end south gathering activities ----- */
  },
  programmeRules:{
    /* ----- Court life as data: South programme rules ----- */
    /* ----- end south programme rules ----- */
  },
  trackRules:{
    /* ----- Court life as data: South activity rules ----- */
    /* ----- end south activity rules ----- */
  }
};

(function () {
  'use strict';
  var source = FBDATA.gatherings_south, joins = [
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
