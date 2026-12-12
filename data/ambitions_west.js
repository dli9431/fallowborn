/* Historical ambitions, West: period foundations of the West. Records use
   the FBDATA.historicalAmbitions schema (data/ambitions.js) and join that
   list here, after data/ambitions.js. Keep each record a literal object.
   An id that already exists is an error, never a replacement.

   Only county ids are shared by every start, so the rows of 451 to 634, whose
   duchies and kingdoms have their own ids, name a county seat. A row is hidden
   where its region does not exist, outside its eras or after its yearMax. No
   row is founded free: each declares an AI chance and treasury cost. No AI
   realm meets a row's terms at the 867 or 1066 start. */
window.FBDATA = window.FBDATA || {};

FBDATA.ambitions_west = [
  /* ----- Court life as data: West ambitions ----- */
  /* Late antiquity: seats of the successor kingdoms. */
  { id:'gothic_toledo', news:'{realm} makes Toledo the seat of the Gothic kingdom.',
    name:'Rule Hispania from Toledo',
    desc:'Make Toledo the seat of the Gothic kingdom and bring the Basque north to heel.',
    region:'toledo', tier:4, culture:'gothic', capital:'pamplona', share:1,
    prestige:120, bonus:'tax', amount:0.1, days:1800,
    requirements:{ eras:['late_antique'] },
    rewards:{ modifiers:[{ id:'custom_confirmed', on:'region' }], title:false },
    ai:{ chance:0.2, cost:100 } },
  { id:'gothic_italy', news:'{realm} wins the Gothic kingdom of Italy.',
    name:'Win a Gothic Italy',
    desc:'Rule Italy from Ravenna as Gothic king, with Rome under your protection.',
    region:'ravenna', tier:4, culture:'gothic', capital:'roma', share:1,
    prestige:150, bonus:'tax', amount:0.1, days:1800,
    requirements:{ eras:['late_antique'], yearMax:600 },
    rewards:{ modifiers:[{ id:'civic_guarantees', on:'capital' }], title:false },
    ai:{ chance:0.25, cost:100 } },
  { id:'frankish_reunion', news:'{realm} reunites the Frankish kingdoms.',
    name:'Reunite the Frankish kingdoms',
    desc:'Gather Gaul under one Frankish house, from the court at Paris to the walls of Narbonne.',
    region:'paris', tier:4, culture:'frankish', capital:'narbonne', share:1,
    prestige:180, bonus:'levy', amount:0.1, days:1800,
    requirements:{ eras:['late_antique','early_medieval'], yearMax:799 },
    rewards:{ legitimacy:'dynastic_succession', title:false },
    ai:{ chance:0.2, cost:100 } },
  { id:'english_overlordship', news:'{realm} claims the overlordship of the English.',
    name:'Claim the overlordship of the English',
    desc:'Hold the old seat at Winchester and the trading shore of London, and let lesser kings seek your peace.',
    region:'winchester', tier:4, capital:'london', share:1,
    prestige:100, bonus:'levy', amount:0.1, days:1800,
    requirements:{ cultures:['english'], eras:['late_antique'] },
    rewards:{ modifiers:[{ id:'market_charter', on:'capital' }], title:false },
    ai:{ chance:0.2, cost:75 } },

  /* The early medieval West. */
  { id:'lombard_italy', news:'{realm} completes the Lombard kingdom of Italy.',
    name:'Complete the Lombard kingdom of Italy',
    desc:'Carry royal power from Pavia to Ravenna and bind the peninsula to Lombard law.',
    region:'pavia', tier:4, culture:'lombard', capital:'ravenna', share:1,
    prestige:150, bonus:'tax', amount:0.1, days:1800,
    requirements:{ eras:['early_medieval'], yearMax:799 },
    rewards:{ modifiers:[{ id:'custom_confirmed', on:'region' }], title:false },
    ai:{ chance:0.2, cost:100 } },
  { id:'western_empire', news:'{realm} receives the Western imperial crown.',
    name:'Win the Western imperial crown',
    desc:'As master of the Frankish lands and of Pavia, be acclaimed emperor of the West.',
    region:'francia', tier:7, capital:'pavia', share:0.6,
    prestige:400, bonus:'tax', amount:0.1, days:1800,
    requirements:{ cultures:['frankish','german','italian'], faiths:['catholic'],
      eras:['early_medieval'] },
    rewards:{ legitimacy:'civic_acceptance', title:false },
    ai:{ chance:0.5, cost:200 } },
  { id:'leon', news:'{realm} establishes the kingdom of León.',
    name:'Establish the kingdom of León',
    desc:'Carry the northern frontier past the Duero, settle the waste and move the royal court to the plain.',
    region:'asturias', tier:6, culture:'iberian', capital:'coimbra', share:0.75,
    prestige:200, bonus:'levy', amount:0.1, days:1800,
    requirements:{ eras:['early_medieval'] },
    rewards:{ modifiers:[{ id:'civic_provisioning', on:'region' }], title:false },
    ai:{ chance:0.3, cost:150 } },
  { id:'alba', news:'{realm} forges the kingdom of Alba.',
    name:'Forge the kingdom of Alba',
    desc:'Join the Gaels and the Picts beneath one king, crowned at Scone.',
    region:'alba', tier:6, culture:'gaelic', capital:'scone', share:0.75,
    prestige:220, bonus:'levy', amount:0.1, days:1800,
    requirements:{ eras:['early_medieval'] },
    rewards:{ legitimacy:'dynastic_succession' },
    ai:{ chance:0.3, cost:150 } },
  { id:'irish_high_kingship', news:'{realm} wins the High Kingship of Ireland.',
    name:'Win the High Kingship of Ireland',
    desc:'Turn an old title of honor into rule over the provinces of Ireland.',
    region:'ireland', tier:6, culture:'gaelic', share:0.75,
    prestige:250, bonus:'levy', amount:0.1, days:1800,
    requirements:{ eras:['early_medieval','high_medieval'] },
    rewards:{ legitimacy:'civic_acceptance' },
    ai:{ chance:0.2, cost:150 } },

  /* The high medieval peninsula. */
  { id:'castile_leon', news:'{realm} unites the crown of Castile and León.',
    name:'Unite Castile and León',
    desc:'Bring the divided northern kingdoms under one crown that holds Toledo.',
    region:'asturias', tier:6, culture:'iberian', capital:'toledo', share:0.75,
    prestige:250, bonus:'levy', amount:0.1, days:1800, established:['1096','1241'],
    requirements:{ eras:['high_medieval'] },
    rewards:{ legitimacy:'dynastic_succession', title:false },
    ai:{ chance:0.25, cost:200 } },
  { id:'guadalquivir', news:'{realm} brings Castile to the Guadalquivir.',
    name:'Carry Castile to the Guadalquivir',
    desc:'Take Seville and open the great river of the south to northern settlers and ships.',
    region:'sevilla', tier:5, culture:'iberian', capital:'sevilla', share:0.75,
    prestige:200, bonus:'tax', amount:0.1, days:1800,
    requirements:{ eras:['high_medieval'] },
    rewards:{ modifiers:[{ id:'market_charter', on:'capital' }], title:false },
    ai:{ chance:0.2, cost:150 } },
  { id:'portugal', news:'{realm} establishes the Portuguese crown.',
    name:'Establish Portugal',
    desc:'Hold the western shore from Coimbra to Lisbon as a realm that answers to its own prince.',
    region:'lisboa', tier:5, culture:'iberian', capital:'lisboa', share:1,
    prestige:200, bonus:'tax', amount:0.1, days:1800, established:['1204','1241'],
    requirements:{ eras:['high_medieval'] },
    rewards:{ legitimacy:'civic_acceptance', title:false },
    ai:{ chance:0.25, cost:150 } }
  /* ----- end west ambitions ----- */
];

(function () {
  'use strict';
  var known = {};
  FBDATA.historicalAmbitions.forEach(function (row) { if (row) known[row.id] = true; });
  FBDATA.ambitions_west.forEach(function (row) {
    if (!row || Object.prototype.hasOwnProperty.call(known, row.id))
      throw new Error('Duplicate West ambition: ' + (row && row.id));
    known[row.id] = true;
  });
  FBDATA.ambitions_west.forEach(function (row) { FBDATA.historicalAmbitions.push(row); });
})();
