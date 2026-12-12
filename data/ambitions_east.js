/* Historical ambitions, East: period foundations of the East. Records use
   the FBDATA.historicalAmbitions schema (data/ambitions.js) and join that
   list here, after data/ambitions_west.js. Keep each record a literal
   object. An id that already exists is an error, never a replacement.
   docs/MODDING.md (Court life as data) gives the record shape.

   Regions, capitals and cultures are ids of the base world and catalogue:
   every start date and mod candidate validates the whole list, so an id that
   only one date draws would reject the others. The starts before 800 draw
   their own duchies and kingdoms and keep the county ids, so the foundations
   for them are county rows. The kingdom rows are inert there and serve 800
   onward. The era gate is fixed by the campaign start, yearMin and yearMax
   follow the live year, and no row sets foundedYear, so loading one records
   nothing in a campaign. */
window.FBDATA = window.FBDATA || {};

FBDATA.ambitions_east = [
  /* ----- Court life as data: East ambitions ----- */

  /* Before 800: a county foundation, won with a second named county. The
     county keeps the realm's name. */
  { id:'bulgar_khanate', news:'{realm} founds a khanate south of the Danube.',
    name:'Found a khanate south of the Danube',
    desc:'Lead the horsemen and their Slavic neighbors across the river, from Pliska up to Serdica.',
    region:'pliska', tier:4, capital:'serdica', share:1,
    prestige:150, bonus:'levy', amount:0.15, days:1800,
    requirements:{ cultures:['turkic','slavic'], eras:['late_antique'] },
    rewards:{ title:false },
    ai:{ chance:0.25, cost:50 } },
  { id:'iberian_union', news:'{realm} joins Iberia and Lazica.',
    name:'Join Iberia and Lazica',
    desc:'Carry one Georgian lordship from Mtskheta down to the Black Sea valleys.',
    region:'tbilisi', tier:4, capital:'kutaisi', share:1,
    prestige:150, bonus:'tax', amount:0.15, days:1800,
    requirements:{ cultures:['georgian'], eras:['late_antique','early_medieval'], yearMax:799 },
    rewards:{ modifiers:[{ id:'custom_confirmed', on:'capital' }], title:false },
    ai:{ chance:0.25, cost:50 } },
  { id:'armenian_house', news:'{realm} raises an Armenian principality.',
    name:'Raise an Armenian principality',
    desc:'Hold Dvin and the Akhurian valley for an Armenian house while greater powers quarrel.',
    region:'dvin', tier:4, capital:'ani', share:1,
    prestige:150, bonus:'levy', amount:0.15, days:1800,
    requirements:{ cultures:['armenian'], eras:['late_antique','early_medieval'], yearMax:799 },
    rewards:{ title:false },
    ai:{ chance:0.2, cost:50 } },
  { id:'early_khaganate', news:'{realm} is proclaimed khagan on the lower Volga.',
    name:'Proclaim a khaganate on the Volga',
    desc:'Hold the crossings of the Volga and the Don, and take the name of khagan from the pastures between.',
    region:'atil', tier:4, capital:'sarkel', share:1,
    prestige:150, bonus:'levy', amount:0.15, days:1800,
    requirements:{ eras:['late_antique'] },
    rewards:{ title:false },
    ai:{ chance:0.2, cost:50 } },

  /* 800 onward. */
  { id:'bulgarian_tsardom', news:'{realm} is proclaimed tsar of the Bulgarians.',
    name:'Proclaim the Bulgarian tsardom',
    desc:'Hold all of Bulgaria and the shrine of Thessalonica, and claim a title to answer the emperor’s.',
    region:'bulgaria', tier:6, capital:'pliska', share:1,
    prestige:250, bonus:'tax', amount:0.1, days:1800,
    requirements:{ cultures:['slavic','turkic'], eras:['early_medieval','high_medieval'],
      landmark:'hagios_demetrios' },
    rewards:{ modifiers:[{ id:'custom_confirmed', on:'capital' }], legitimacy:'dynastic_succession' },
    ai:{ chance:0.25, cost:40 } },
  { id:'kievan_rus', news:'{realm} gathers the land of the Rus around Kiev.',
    name:'Gather the Rus around Kiev',
    desc:'Make Kiev the mother of the Rus towns, from the river portages to the edge of the steppe.',
    region:'rus', tier:6, capital:'kiev', share:0.75,
    prestige:250, bonus:'levy', amount:0.1, days:1800,
    requirements:{ cultures:['rus','slavic','norse'], eras:['early_medieval','high_medieval'] },
    rewards:{ modifiers:[{ id:'custom_confirmed', on:'capital' }] },
    ai:{ chance:0.2, cost:40 } },
  { id:'hungarian_crown', news:'{realm} takes a crown over the Hungarians.',
    name:'Found the Hungarian crown',
    desc:'Settle the Magyars in the middle Danube lands and set a crown above their chiefs.',
    region:'pannonia', tier:6, capital:'szekesfehervar', share:0.75,
    prestige:220, bonus:'levy', amount:0.1, days:1800,
    requirements:{ cultures:['magyar'], eras:['early_medieval'] },
    rewards:{ legitimacy:'dynastic_succession' },
    ai:{ chance:0.25, cost:35 } },
  { id:'polish_crown', news:'{realm} raises the crown of Poland.',
    name:'Raise the Polish crown',
    desc:'Draw the lands between the Oder and the Vistula into one crowned realm.',
    region:'poland', tier:6, capital:'gniezno', share:0.75,
    prestige:220, bonus:'tax', amount:0.1, days:1800,
    requirements:{ cultures:['slavic'], eras:['early_medieval','high_medieval'] },
    rewards:{ legitimacy:'dynastic_succession' },
    ai:{ chance:0.2, cost:40 } },
  { id:'serbian_crown', news:'{realm} takes the crown of Serbia.',
    name:'Crown the Serbian realm',
    desc:'Hold Raska, Zeta and Bosnia together and seek a royal name for their ruling house.',
    region:'serbia', tier:6, capital:'ras', share:1,
    prestige:180, bonus:'levy', amount:0.1, days:1800,
    requirements:{ cultures:['slavic'], eras:['early_medieval','high_medieval'], yearMin:1077 },
    rewards:{ legitimacy:'dynastic_succession' },
    ai:{ chance:0.25, cost:30 } },
  { id:'bagratid_georgia', news:'{realm} unites the Georgian lands.',
    name:'Unite Georgia',
    desc:'Join Kartli and Abkhazia under one Bagratid-style kingship with Tbilisi inside it.',
    region:'georgia', tier:6, capital:'tbilisi', share:0.75,
    prestige:220, bonus:'tax', amount:0.1, days:1800,
    requirements:{ cultures:['georgian'], eras:['early_medieval'] },
    rewards:{ modifiers:[{ id:'custom_confirmed', on:'capital' }], legitimacy:'dynastic_succession' },
    ai:{ chance:0.25, cost:35 } },
  { id:'armenia_restored', news:'{realm} restores the kingdom of Armenia.',
    name:'Restore the kingdom of Armenia',
    desc:'Set a crown at Ani once more over the Armenian highlands.',
    region:'armenia', tier:6, capital:'ani', share:0.75,
    prestige:220, bonus:'tax', amount:0.1, days:1800,
    requirements:{ cultures:['armenian'], eras:['early_medieval','high_medieval'] },
    rewards:{ legitimacy:'dynastic_succession' },
    ai:{ chance:0.2, cost:35 } },
  { id:'great_khaganate', news:'{realm} is proclaimed khagan of the steppe.',
    name:'Proclaim a great khaganate',
    desc:'Rule every road between the Don, the Volga and the Crimea, and take the name of khagan.',
    region:'khazaria', tier:6, share:1,
    prestige:220, bonus:'levy', amount:0.1, days:1800,
    requirements:{ cultures:['turkic','khazar','magyar'], eras:['early_medieval','high_medieval'] },
    ai:{ chance:0.2, cost:35 } }

  /* ----- end east ambitions ----- */
];

(function () {
  'use strict';
  var known = {};
  FBDATA.historicalAmbitions.forEach(function (row) { if (row) known[row.id] = true; });
  FBDATA.ambitions_east.forEach(function (row) {
    if (!row || Object.prototype.hasOwnProperty.call(known, row.id))
      throw new Error('Duplicate East ambition: ' + (row && row.id));
    known[row.id] = true;
  });
  FBDATA.ambitions_east.forEach(function (row) { FBDATA.historicalAmbitions.push(row); });
})();
