/* Gatherings, West: period gathering programmes and activities of the West
   cultures. programmes and tracks use the FBDATA.tournaments schema and
   join its programme and track tables; programmeRules, trackRules and
   hostingProfiles use the FBDATA.tournamentRules schema and join its
   programme, track rule and hosting profile tables. They join here, after
   data/tournaments.js. A programme or track needs its rule row, keyed by
   the same id. Keep each definition a literal object. An id that already
   exists is an error, never a replacement. docs/MODDING.md (Court life as
   data: gatherings) gives the record shape.

   Every programme here has priority 0, so it never becomes the default
   programme: a player chooses it, and an AI host takes it by the weights of
   its hosting profile. A venue is gated by the county's main culture, with
   its descendants. */
window.FBDATA = window.FBDATA || {};

FBDATA.gatherings_west = {
  region:'West',
  programmes:{
    /* ----- Court life as data: West gathering programmes ----- */
    /* The last recorded games of the Roman circus were given in 549. */
    west_circus_games:{ name:'Circus games and largesse', headline:'chariot_race', eras:['late_antique'], yearMax:549 },
    /* The Frankish March or May muster and the later general assembly. */
    west_marchfield:{ name:'Marchfield assembly', yearMax:987 },
    west_thing:{ name:'Thing gathering', headline:'horse_fight', yearMax:1300 },
    /* The last great assembly at Tailtiu was held in 1168. */
    west_oenach:{ name:'Óenach fair', headline:'horse_race', yearMax:1168 },
    west_champagne_fair:{ name:'Champagne cloth fair', yearMin:1096, yearMax:1320 },
    west_feast:{ name:'Court feast' }
    /* ----- end west gathering programmes ----- */
  },
  tracks:{
    /* ----- Court life as data: West gathering activities ----- */
    horse_fight:{ name:'Horse fight', contest:true, male:true, skill:'ste', injury:0.02, severe:0.001 }
    /* ----- end west gathering activities ----- */
  },
  programmeRules:{
    /* ----- Court life as data: West programme rules ----- */
    west_circus_games:{ contests:['chariot_race','footrace','perform'], priority:0,
      venueKinds:['city'], venueCultures:['roman'],
      outcomes:{ opinion:{ host:3, guests:4 }, countyModifiers:['public_distribution'], tradeGood:'luxuries' } },
    /* A muster as much as a council: the host county carries its burden. */
    west_marchfield:{ resolution:'none', contests:[], priority:0,
      venueCultures:['frankish'],
      outcomes:{ opinion:{ host:5, guests:6 }, countyModifiers:['muster_burden'], tradeGood:'transport' } },
    west_thing:{ contests:['horse_fight','wrestling','perform'], priority:0,
      venueCultures:['norse'],
      outcomes:{ opinion:{ host:3, guests:4 }, countyModifiers:['civic_guarantees'], tradeGood:'wares' } },
    west_oenach:{ contests:['horse_race','footrace','wrestling','perform'], priority:0,
      venueCultures:['gaelic'],
      outcomes:{ opinion:{ host:3, guests:4 }, countyModifiers:['civic_guarantees'], tradeGood:'transport' } },
    west_champagne_fair:{ resolution:'none', contests:[], priority:0,
      venueKinds:['town','city'], venueCultures:['frankish'],
      outcomes:{ opinion:{ host:2, guests:3 }, countyModifiers:['roads_patrolled'], tradeGood:'luxuries' } },
    west_feast:{ resolution:'none', contests:[], priority:0,
      venueCultures:['frankish','german','english','norman','gothic','norse','gaelic','brezhon',
        'roman','lombard','italian','occitan','iberian','basque'],
      outcomes:{ opinion:{ host:4, guests:5 }, tradeGood:'provisions' } }
    /* ----- end west programme rules ----- */
  },
  trackRules:{
    /* ----- Court life as data: West activity rules ----- */
    horse_fight:{ resolution:'duel', prize:'headline' }
    /* ----- end west activity rules ----- */
  },
  hostingProfiles:{
    /* ----- Court life as data: West hosting profiles ----- */
    /* Weights apply to the programmes the venue can hold at the time. */
    west_frankish_hosts:{ cultures:['frankish'], priority:10,
      programmes:{ west_marchfield:4, west_feast:3, west_champagne_fair:3, lists:3, martial:1, foot_races:2 } },
    west_norse_hosts:{ cultures:['norse'], priority:10,
      programmes:{ west_thing:5, west_feast:3, martial:1, foot_races:1 } },
    west_gaelic_hosts:{ cultures:['gaelic'], priority:10,
      programmes:{ west_oenach:5, west_feast:2, martial:1, horse_races:1, foot_races:1 } },
    west_latin_hosts:{ cultures:['roman','lombard','italian','occitan','iberian','basque','gothic'], priority:10,
      programmes:{ west_circus_games:4, west_feast:3, circus_races:1, foot_races:1, lists:2, martial:2 } },
    west_northern_hosts:{ cultures:['english','german','norman','brezhon'], priority:10,
      programmes:{ west_feast:3, lists:3, martial:2, foot_races:2 } }
    /* ----- end west hosting profiles ----- */
  }
};

(function () {
  'use strict';
  var source = FBDATA.gatherings_west, policies = FBDATA.tournamentRules, joins = [
    ['programmes', FBDATA.tournaments.programmes, 'gathering programme'],
    ['tracks', FBDATA.tournaments.tracks, 'gathering activity'],
    ['programmeRules', policies.programmes, 'programme rule'],
    ['trackRules', policies.tracks, 'activity rule'],
    ['hostingProfiles', policies.hostingProfiles || (policies.hostingProfiles = {}), 'hosting profile']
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
