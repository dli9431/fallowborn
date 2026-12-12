/* Gatherings, East: period gathering programmes and activities of the East
   cultures. programmes and tracks use the FBDATA.tournaments schema and
   join its programme and track tables; programmeRules, trackRules and
   hostingProfiles use the FBDATA.tournamentRules schema and join its
   programme, track and hosting profile tables. They join here, after
   data/gatherings_west.js. A programme or track needs its rule row, keyed by
   the same id. Keep each definition a literal object. An id that already
   exists is an error, never a replacement. docs/MODDING.md (Court life as
   data: gatherings) gives the record shape.

   A venue is gated by its county's main culture (with ancestry) and, for the
   hippodrome and the banquet, a city; the hippodrome also closes after 1204.
   Every priority here is below the martial games, so these programmes never
   replace a host's default. A player chooses them, and AI courts book them
   through the hosting profiles. The Blues and Greens are in
   data/circus_factions.js. The activities are the ordinary ones. */
window.FBDATA = window.FBDATA || {};

FBDATA.gatherings_east = {
  region:'East',
  programmes:{
    /* ----- Court life as data: East gathering programmes ----- */
    east_hippodrome_blues:{ name:'Hippodrome races of the Blues', headline:'chariot_race',
      yearMin:451, yearMax:1204 },
    east_hippodrome_greens:{ name:'Hippodrome races of the Greens', headline:'chariot_race',
      yearMin:451, yearMax:1204 },
    east_imperial_banquet:{ name:'Banquet in the imperial manner' },
    east_slavic_summer:{ name:'Slavic summer festival', headline:'wrestling' },
    east_steppe_games:{ name:'Steppe games', headline:'horse_race' },
    east_kurultai:{ name:'Kurultai' }
    /* ----- end east gathering programmes ----- */
  },
  tracks:{
    /* ----- Court life as data: East gathering activities ----- */
    /* ----- end east gathering activities ----- */
  },
  programmeRules:{
    /* ----- Court life as data: East programme rules ----- */
    east_hippodrome_blues:{ contests:['chariot_race','footrace','wrestling','perform'], priority:5,
      venueKinds:['city'], venueCultures:['greek'],
      outcomes:{ opinion:{ host:2, guests:2 }, factions:{ blues:6, greens:-3 }, tradeGood:'luxuries' } },
    east_hippodrome_greens:{ contests:['chariot_race','footrace','wrestling','perform'], priority:5,
      venueKinds:['city'], venueCultures:['greek'],
      outcomes:{ opinion:{ host:2, guests:2 }, factions:{ greens:6, blues:-3 }, tradeGood:'luxuries' } },
    /* A feast and an assembly hold no contests and lay out no field. */
    east_imperial_banquet:{ resolution:'none', contests:[], priority:5,
      venueKinds:['city'], venueCultures:['greek','armenian','georgian'],
      outcomes:{ opinion:{ host:5, guests:4 }, tradeGood:'luxuries' },
      incidents:{ field:null } },
    east_slavic_summer:{ contests:['footrace','wrestling','perform'], priority:5,
      venueCultures:['slavic','rus'],
      outcomes:{ opinion:{ host:3, guests:3 }, tradeGood:'provisions' } },
    east_steppe_games:{ contests:['horse_race','archery','wrestling'], priority:5,
      venueCultures:['turkic','khazar','magyar'],
      competitors:{ host:60, invited:40, places:3 },
      outcomes:{ opinion:{ host:3, guests:2 }, tradeGood:'transport' } },
    east_kurultai:{ resolution:'none', contests:[], priority:5,
      venueCultures:['turkic','khazar'],
      outcomes:{ opinion:{ host:6, guests:5 } },
      incidents:{ field:null } }
    /* ----- end east programme rules ----- */
  },
  trackRules:{
    /* ----- Court life as data: East activity rules ----- */
    /* ----- end east activity rules ----- */
  },
  hostingProfiles:{
    /* ----- Court life as data: East hosting profiles ----- */
    /* These keep the default priority 0, so a mod profile that declares a
       higher priority takes precedence for the courts it matches. */
    east_greek_courts:{ cultures:['greek'],
      programmes:{ east_hippodrome_blues:3, east_hippodrome_greens:3, east_imperial_banquet:2 } },
    east_caucasus_courts:{ cultures:['armenian','georgian'],
      programmes:{ east_imperial_banquet:1 } },
    east_slavic_courts:{ cultures:['slavic','rus'],
      programmes:{ east_slavic_summer:1 } },
    east_steppe_courts:{ cultures:['turkic','khazar','magyar'],
      programmes:{ east_steppe_games:3, east_kurultai:1 } }
    /* ----- end east hosting profiles ----- */
  }
};

(function () {
  'use strict';
  var source = FBDATA.gatherings_east;
  var profiles = FBDATA.tournamentRules.hostingProfiles || (FBDATA.tournamentRules.hostingProfiles = {});
  var joins = [
    ['programmes', FBDATA.tournaments.programmes, 'gathering programme'],
    ['tracks', FBDATA.tournaments.tracks, 'gathering activity'],
    ['programmeRules', FBDATA.tournamentRules.programmes, 'programme rule'],
    ['trackRules', FBDATA.tournamentRules.tracks, 'activity rule'],
    ['hostingProfiles', profiles, 'hosting profile']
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
