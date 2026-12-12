/* Gatherings, South: period gathering programmes and activities of the
   South cultures. programmes and tracks use the FBDATA.tournaments schema
   and join its programme and track tables; programmeRules and trackRules
   use the FBDATA.tournamentRules schema and join its programme and track
   rule tables, and hostingProfiles joins tournamentRules.hostingProfiles.
   They join here, after data/gatherings_east.js. A programme or track needs
   its rule row, keyed by the same id. Keep each definition a literal object.
   An id that already exists is an error, never a replacement.
   docs/MODDING.md (Court life as data) gives the record shape.

   Every priority here stays below the martial games, so no host takes one of
   these by default: players choose them, and AI hosts reach them through the
   hosting profiles. A venue's county culture decides where each one may be
   held. */
window.FBDATA = window.FBDATA || {};

FBDATA.gatherings_south = {
  region:'South',
  programmes:{
    /* ----- Court life as data: South gathering programmes ----- */
    /* Chovgan passed from the Persian court to the Arab and later courts. */
    chovgan_games:{ name:'Polo and open games', headline:'chovgan' },
    /* The two great court festivals of the Sasanian year, gated to the
       dynasty's time. */
    nowruz_festival:{ name:'Nowruz festival', headline:'chovgan', yearMax:651 },
    mihragan_festival:{ name:'Mihragan festival', yearMax:651 },
    /* The first Eid was kept in 624. */
    eid_feast:{ name:'Eid feast', yearMin:624 },
    /* The fair of Ukaz and its like, held until the Umayyad age. */
    arab_poetry_fair:{ name:'Arabian poetry fair', headline:'horse_race', yearMin:540, yearMax:747 },
    /* Needs a county whose main culture is Coptic; the starts from 867 on
       record none. */
    coptic_mulid:{ name:'Coptic saint’s mulid' },
    ethiopian_timkat:{ name:'Timkat festival' }
    /* ----- end south gathering programmes ----- */
  },
  tracks:{
    /* ----- Court life as data: South gathering activities ----- */
    chovgan:{ name:'Polo (chovgan)', contest:true, elite:true, male:true, skill:'mar', injury:0.08, severe:0.005 },
    /* Women such as al-Khansa won renown at the Arabian fairs. */
    verse_contest:{ name:'Verse recital', contest:true, skill:'dip', injury:0, severe:0 }
    /* ----- end south gathering activities ----- */
  },
  programmeRules:{
    /* ----- Court life as data: South programme rules ----- */
    chovgan_games:{ contests:['chovgan','archery','wrestling','perform'], priority:8,
      venueCultures:['persian','arabic','syriac','coptic','berber','andalusi'],
      competitors:{ host:3, invited:1, places:4 },
      outcomes:{ opinion:{ host:3, guests:4 }, tradeGood:'transport' } },
    nowruz_festival:{ contests:['chovgan','archery','perform'], priority:7,
      venueCultures:['persian'],
      outcomes:{ opinion:{ host:5, guests:6 }, countyModifiers:['public_distribution'], tradeGood:'luxuries' } },
    mihragan_festival:{ resolution:'none', contests:[], priority:6,
      venueCultures:['persian'],
      outcomes:{ opinion:{ host:4, guests:5 }, countyModifiers:['public_distribution'], tradeGood:'provisions' } },
    eid_feast:{ resolution:'none', contests:[], priority:6,
      venueCultures:['arabic','persian','berber','andalusi','syriac','coptic'],
      outcomes:{ opinion:{ host:4, guests:5 }, countyModifiers:['public_distribution'], tradeGood:'provisions' } },
    arab_poetry_fair:{ contests:['verse_contest','horse_race','archery','wrestling'], priority:7,
      venueCultures:['arabic'],
      competitors:{ host:2, invited:3, places:4 },
      outcomes:{ opinion:{ host:3, guests:4 }, tradeGood:'wares' } },
    coptic_mulid:{ resolution:'none', contests:[], priority:5,
      venueCultures:['coptic'],
      outcomes:{ opinion:{ host:4, guests:5 }, countyModifiers:['public_distribution'], tradeGood:'wares' } },
    ethiopian_timkat:{ resolution:'none', contests:[], priority:5,
      venueCultures:['abyssinian'],
      outcomes:{ opinion:{ host:4, guests:5 }, countyModifiers:['public_distribution'], tradeGood:'provisions' } }
    /* ----- end south programme rules ----- */
  },
  trackRules:{
    /* ----- Court life as data: South activity rules ----- */
    chovgan:{ resolution:'team', prize:'headline', equipment:false },
    verse_contest:{ resolution:'ranking', prize:'perform', averageSkills:['dip','lea'], places:[0.6,0.25,0.15] }
    /* ----- end south activity rules ----- */
  },
  hostingProfiles:{
    /* ----- Court life as data: South hosting profiles ----- */
    /* A weighted programme outside its period, or one the venue cannot hold,
       is left out of the draw, so each court's choice follows the date. */
    south_persian_courts:{ cultures:['persian'], priority:10,
      programmes:{ nowruz_festival:4, mihragan_festival:2, chovgan_games:3, eid_feast:3, mounted:2 } },
    south_arab_courts:{ cultures:['arabic','andalusi'], priority:10,
      programmes:{ arab_poetry_fair:5, eid_feast:4, mounted:4, horse_races:3, chovgan_games:1 } },
    south_berber_courts:{ cultures:['berber'], priority:10,
      programmes:{ eid_feast:4, mounted:3, horse_races:3 } },
    south_coptic_courts:{ cultures:['coptic'], priority:10,
      programmes:{ coptic_mulid:6, circus_races:2, mounted:1 } },
    south_ethiopian_courts:{ cultures:['abyssinian'], priority:10,
      programmes:{ ethiopian_timkat:6, horse_races:2, martial:1 } }
    /* ----- end south hosting profiles ----- */
  }
};

(function () {
  'use strict';
  var source = FBDATA.gatherings_south, joins;
  FBDATA.tournamentRules.hostingProfiles = FBDATA.tournamentRules.hostingProfiles || {};
  joins = [
    ['programmes', FBDATA.tournaments.programmes, 'gathering programme'],
    ['tracks', FBDATA.tournaments.tracks, 'gathering activity'],
    ['programmeRules', FBDATA.tournamentRules.programmes, 'programme rule'],
    ['trackRules', FBDATA.tournamentRules.tracks, 'activity rule'],
    ['hostingProfiles', FBDATA.tournamentRules.hostingProfiles, 'hosting profile']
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
