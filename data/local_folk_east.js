/* Local folk, East: profiles and venues of the East cultures by era, in the
   record shapes of data/local_folk.js. They join FBDATA.localFolkProfiles
   and FBDATA.localFolkVenues at load; an id that already exists is an
   error, never a replacement. Keep each definition a literal object so the
   translation extractor can read it.

   East covers the Greek, Armenian, Georgian, Slavic, Baltic, Finnic, Sámi
   and steppe cultures; a culture descended from one of them follows it.
   Every profile names its cultures, so no East row can match a household of
   another region. Name only cultures and faiths that every start defines:
   the Hunnic and Avar court cultures belong to single starts and keep the
   default profile. The rows are game-scale reconstructions of a way of
   life, not censuses. */
window.FBDATA = window.FBDATA || {};

FBDATA.localFolkProfiles_east = {
  /* ----- East profiles ----- */
  /* East Roman countryside: tenants tied to the land beside freeholders. */
  east_byzantine_village_late:{
    match:{ kinds:['village'], eras:['late_antique'], cultures:['greek'] },
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0.5,
    rankNames:{ journeyman:'Village householder', master:'Village elder' }
  },
  /* The village community of free smallholders. */
  east_byzantine_village_early:{
    match:{ kinds:['village'], eras:['early_medieval'], cultures:['greek'] },
    familyHouseholds:3,
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0.15,
    rankNames:{ journeyman:'Village householder', master:'Village elder' }
  },
  /* Dependent peasant households grow common again on great estates. */
  east_byzantine_village_high:{
    match:{ kinds:['village'], eras:['high_medieval'], cultures:['greek'] },
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0.5,
    rankNames:{ journeyman:'Village householder', master:'Village elder' }
  },
  /* Late Roman city associations of craftworkers, traders and porters. */
  east_byzantine_city_late:{
    match:{ kinds:['town', 'city'], eras:['late_antique'], cultures:['greek'] },
    professions:{ craft:5, trading:3, labor:2 },
    unfreeLabourChance:0.25,
    traderStationChance:0.3,
    rankNames:{ journeyman:'Guild member', master:'Guild head' }
  },
  /* The regulated city guilds of the medieval empire. */
  east_byzantine_city_medieval:{
    match:{ kinds:['town', 'city'], eras:['early_medieval', 'high_medieval'],
      cultures:['greek'] },
    professions:{ craft:5, trading:4, labor:1 },
    unfreeLabourChance:0.1,
    traderStationChance:0.3,
    rankNames:{ journeyman:'Guild member', master:'Guild warden' }
  },
  east_caucasus_village_late:{
    match:{ kinds:['village'], eras:['late_antique'],
      cultures:['armenian', 'georgian'] },
    professions:{ labor:6, craft:2, trading:1 },
    unfreeLabourChance:0.4,
    sizes:{ children:[2, 3], siblings:[1, 2] },
    rankNames:{ journeyman:'Village householder', master:'Village headman' }
  },
  east_caucasus_village_medieval:{
    match:{ kinds:['village'], eras:['early_medieval', 'high_medieval'],
      cultures:['armenian', 'georgian'] },
    professions:{ labor:6, craft:2, trading:1 },
    unfreeLabourChance:0.45,
    sizes:{ children:[2, 3], siblings:[1, 2] },
    rankNames:{ journeyman:'Village householder', master:'Village headman' }
  },
  east_caucasus_town_late:{
    match:{ kinds:['town', 'city'], eras:['late_antique'],
      cultures:['armenian', 'georgian'] },
    professions:{ craft:4, trading:3, labor:3 },
    unfreeLabourChance:0.25,
    rankNames:{ journeyman:'Town householder', master:'Town elder' }
  },
  east_caucasus_town_medieval:{
    match:{ kinds:['town', 'city'], eras:['early_medieval', 'high_medieval'],
      cultures:['armenian', 'georgian'] },
    professions:{ craft:4, trading:4, labor:2 },
    unfreeLabourChance:0.2,
    traderStationChance:0.25,
    rankNames:{ journeyman:'Town householder', master:'Town elder' }
  },
  /* Slavic communes: large households of near kin working shared land. */
  east_slavic_commune_late:{
    match:{ kinds:['village', 'town', 'city'], eras:['late_antique'],
      cultures:['slavic', 'rus', 'vistula_476', 'dnieper_476'] },
    familyHouseholds:3,
    sizes:{ children:[2, 3], siblings:[2, 3] },
    professions:{ labor:8, craft:2 },
    unfreeLabourChance:0.05,
    rankNames:{ journeyman:'Commune householder', master:'Commune elder' }
  },
  east_slavic_commune_early:{
    match:{ kinds:['village'], eras:['early_medieval'],
      cultures:['slavic', 'rus', 'vistula_476', 'dnieper_476'] },
    sizes:{ children:[2, 3], siblings:[2, 3] },
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0.15,
    rankNames:{ journeyman:'Commune householder', master:'Commune elder' }
  },
  east_slavic_commune_high:{
    match:{ kinds:['village'], eras:['high_medieval'],
      cultures:['slavic', 'rus', 'vistula_476', 'dnieper_476'] },
    sizes:{ children:[2, 3], siblings:[1, 2] },
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0.35,
    rankNames:{ journeyman:'Commune householder', master:'Commune elder' }
  },
  east_slavic_town_medieval:{
    match:{ kinds:['town', 'city'], eras:['early_medieval', 'high_medieval'],
      cultures:['slavic', 'rus', 'vistula_476', 'dnieper_476'] },
    professions:{ craft:4, trading:3, labor:3 },
    unfreeLabourChance:0.15,
    traderStationChance:0.3,
    rankNames:{ journeyman:'Town householder', master:'Town elder' }
  },
  /* Forest farmsteads of the Baltic and Finnic peoples. */
  east_forest_clan_late:{
    match:{ kinds:['village', 'town', 'city'], eras:['late_antique'],
      cultures:['baltic', 'finnic'] },
    sizes:{ children:[1, 2], siblings:[2, 3] },
    professions:{ labor:8, craft:2 },
    unfreeLabourChance:0.05,
    rankNames:{ journeyman:'Clan householder', master:'Clan elder' }
  },
  east_forest_clan_medieval:{
    match:{ kinds:['village', 'town', 'city'],
      eras:['early_medieval', 'high_medieval'], cultures:['baltic', 'finnic'] },
    sizes:{ children:[1, 2], siblings:[2, 3] },
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0.1,
    rankNames:{ journeyman:'Clan householder', master:'Clan elder' }
  },
  east_sami_camp:{
    match:{ kinds:['village', 'town', 'city'],
      eras:['late_antique', 'early_medieval', 'high_medieval'],
      cultures:['sami'] },
    sizes:{ children:[1, 2], siblings:[2, 3] },
    professions:{ labor:4, craft:1 },
    unfreeLabourChance:0,
    rankNames:{ journeyman:'Camp householder', master:'Camp elder' }
  },
  /* Steppe camps of herders. */
  east_steppe_camp_late:{
    match:{ kinds:['village'], eras:['late_antique'],
      cultures:['magyar', 'turkic', 'khazar', 'alan_476', 'oghuric_476',
        'central_steppe_476'] },
    familyHouseholds:3,
    sizes:{ children:[2, 3], siblings:[1, 2] },
    professions:{ labor:6, craft:1 },
    unfreeLabourChance:0.15,
    rankNames:{ journeyman:'Camp householder', master:'Camp elder' }
  },
  east_steppe_camp_early:{
    match:{ kinds:['village'], eras:['early_medieval'],
      cultures:['magyar', 'turkic', 'khazar', 'alan_476', 'oghuric_476',
        'central_steppe_476'] },
    familyHouseholds:3,
    sizes:{ children:[2, 3], siblings:[1, 2] },
    professions:{ labor:6, craft:1, trading:1 },
    unfreeLabourChance:0.15,
    rankNames:{ journeyman:'Camp householder', master:'Camp elder' }
  },
  east_steppe_camp_high:{
    match:{ kinds:['village'], eras:['high_medieval'],
      cultures:['turkic', 'khazar', 'alan_476', 'oghuric_476',
        'central_steppe_476'] },
    sizes:{ children:[2, 3], siblings:[1, 2] },
    professions:{ labor:6, craft:1, trading:1 },
    unfreeLabourChance:0.2,
    rankNames:{ journeyman:'Camp householder', master:'Camp elder' }
  },
  /* The settled villages of the Hungarian kingdom. */
  east_magyar_village_high:{
    match:{ kinds:['village'], eras:['high_medieval'], cultures:['magyar'] },
    professions:{ labor:7, craft:2, trading:1 },
    unfreeLabourChance:0.45,
    rankNames:{ journeyman:'Village householder', master:'Village elder' }
  },
  east_steppe_town:{
    match:{ kinds:['town', 'city'], eras:['late_antique', 'early_medieval'],
      cultures:['magyar', 'turkic', 'khazar', 'alan_476', 'oghuric_476',
        'central_steppe_476'] },
    professions:{ labor:4, craft:3, trading:3 },
    unfreeLabourChance:0.2,
    traderStationChance:0.25,
    rankNames:{ journeyman:'Town householder', master:'Town elder' }
  },
  east_steppe_town_high:{
    match:{ kinds:['town', 'city'], eras:['high_medieval'],
      cultures:['magyar', 'turkic', 'khazar', 'alan_476', 'oghuric_476',
        'central_steppe_476'] },
    professions:{ craft:4, trading:4, labor:2 },
    unfreeLabourChance:0.2,
    traderStationChance:0.25,
    rankNames:{ journeyman:'Town householder', master:'Town elder' }
  }
  /* ----- end East profiles ----- */
};

FBDATA.localFolkVenues_east = {
  /* ----- East venues ----- */
  east_church_porch:{
    label:'The church porch',
    desc:'Linger at the church door after the liturgy and choose whether to talk or light a lamp for their household.',
    event:'local_folk_east_liturgy',
    cultures:['greek', 'armenian', 'georgian', 'slavic', 'rus', 'vistula_476',
      'dnieper_476', 'baltic', 'finnic', 'sami', 'magyar', 'turkic', 'khazar',
      'alan_476', 'oghuric_476', 'central_steppe_476'],
    faiths:['christian', 'chalcedonian', 'orthodox', 'catholic', 'miaphysite',
      'nicene', 'homoian', 'eastern', 'east_syriac', 'caucasian_christian_476',
      'aksumite_christian_476', 'alexandria_imperial_chalcedonian_634',
      'chalcedonian_local_634', 'east_syriac_local_634', 'west_syriac_lay_634']
  },
  east_public_bath:{
    label:'The public bath',
    desc:'Meet in the warm rooms and choose whether to pay the fee, trade quarter news, or sit and listen.',
    event:'local_folk_east_bath',
    kinds:['town', 'city'],
    cultures:['greek', 'armenian', 'georgian']
  },
  east_market:{
    label:'The market',
    desc:'Walk the market stalls and choose whether to judge their purchase or keep easy company.',
    event:'local_folk_east_market',
    cultures:['greek', 'armenian', 'georgian', 'slavic', 'rus', 'vistula_476',
      'dnieper_476', 'baltic', 'finnic', 'sami', 'magyar']
  },
  east_guild_table:{
    label:'The guild table',
    desc:'Join the guild table and choose whether to hear trade troubles, pay for supper, or mediate a price quarrel.',
    event:'local_folk_east_guild',
    kinds:['town', 'city'],
    cultures:['greek'],
    cooldownDays:60
  },
  east_commune_gathering:{
    label:'The commune gathering',
    desc:'Sit with the village commune and choose whether to listen, propose a division, or give seed grain.',
    event:'local_folk_east_assembly',
    kinds:['village'],
    cultures:['slavic', 'rus', 'vistula_476', 'dnieper_476'],
    cooldownDays:45
  },
  east_sacred_grove:{
    label:'The sacred grove',
    desc:'Keep the custom among the old trees and choose whether to stand in silence, leave an offering, or ask its meaning.',
    event:'local_folk_east_grove',
    cultures:['slavic', 'rus', 'vistula_476', 'dnieper_476', 'baltic',
      'finnic', 'sami'],
    faiths:['slavic_pagan', 'baltic_pagan', 'germanic_pagan', 'norse_pagan',
      'pagan', 'finnic_traditional_476', 'woodland_traditional_476'],
    cooldownDays:45
  },
  east_herders_fire:{
    label:'The herders’ fire',
    desc:'Share the evening fire and choose whether to take the night watch, trade tales of pasture, or listen.',
    event:'local_folk_east_fire',
    kinds:['village'],
    cultures:['magyar', 'turkic', 'khazar', 'alan_476', 'oghuric_476',
      'central_steppe_476', 'sami']
  },
  east_sky_cairn:{
    label:'The sky cairn',
    desc:'Visit the cairn above the settlement and choose whether to walk the circle or leave a gift among the stones.',
    event:'local_folk_east_cairn',
    cultures:['magyar', 'turkic', 'khazar', 'alan_476', 'oghuric_476',
      'central_steppe_476'],
    faiths:['tengri', 'pagan', 'steppe_traditional_476'],
    cooldownDays:45
  },
  east_horse_fair:{
    label:'The horse fair',
    desc:'Walk the horse fair and choose whether to judge a mount, help close a bargain, or watch the riding.',
    event:'local_folk_east_horse_fair',
    cultures:['magyar', 'turkic', 'khazar', 'alan_476', 'oghuric_476',
      'central_steppe_476'],
    cooldownDays:60
  }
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
