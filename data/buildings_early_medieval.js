/* Early medieval special buildings with ruler and county affinity. Building ids are permanent.
   The early Islamic world: garrison towns, roadside inns, frontier lodges, court textile
   workshops, water-lifting gardens and slave-soldier barracks. */
window.FBDATA = window.FBDATA || {};
FBDATA.buildings_early_medieval = {
  garrison_quarter:{
    role:'garrison', name:'Garrison Quarter', icon:'🏕',
    cost:90, upkeep:1, devMin:2, maxCounty:1,
    requiresTech:['fortified_camps'],
    applicability:{ yearMin:634 },
    affinity:{
      cultures:['arabic'], faiths:['muslim'],
      rulerBonus:{ prestige:0.5, battle:0.02 },
      countyBonus:{ levy:60, retinue:10 }
    },
    desc:'A planned quarter where tribal soldiers and their families live beside the parade ground, as in the early garrison towns of Basra, Kufa and Fustat. It adds troops and men-at-arms, not walls.'
  },
  caravanserai:{
    role:'marketplace', name:'Caravanserai', icon:'🐫',
    cost:100, upkeep:2, devMin:3, maxCounty:1,
    requiresTech:['caravanserais'],
    applicability:{ yearMin:800 },
    affinity:{
      cultures:['persian', 'arabic'], faiths:['muslim'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ tax:5, migrationAttraction:1 }
    },
    desc:'A walled roadside inn with stabling and store rooms, where merchants, animals and cargo rest safely. Such khans and ribats lined the roads of Persia and Iraq under the Abbasids.'
  },
  ribat:{
    role:'training', name:'Ribat', icon:'🕌',
    cost:70, upkeep:1, devMin:2, maxCounty:1,
    requiresTech:['fortified_camps'],
    applicability:{ yearMin:750 },
    affinity:{
      cultures:['berber', 'andalusi'], faiths:['muslim'],
      rulerBonus:{ piety:1, battle:0.02 },
      countyBonus:{ levy:30, piety:1 }
    },
    desc:'A frontier lodge where volunteers keep watch and prayer, as at Monastir and Sousse on the African coast and along the Andalusi shore. It houses and rallies men but adds no fort strength.'
  },
  tiraz_workshop:{
    role:'industry', name:'Tiraz Workshop', icon:'🧵',
    cost:110, upkeep:2, devMin:4, maxCounty:1,
    requiresTech:['horizontal_loom'],
    applicability:{ yearMin:700 },
    affinity:{
      cultures:['arabic', 'andalusi', 'persian'], faiths:['muslim'],
      rulerBonus:{ prestige:1.5 },
      countyBonus:{ tax:5 }
    },
    desc:'A court workshop weaving cloth with inscribed bands that carry the ruler’s name. Its robes of honor reward loyal servants and sell far abroad.'
  },
  noria_gardens:{
    role:'food_store', name:'Noria Gardens', icon:'🌿',
    cost:80, upkeep:1, devMin:2, maxCounty:1, terrains:['farmland'],
    requiresTech:['water_lifting_devices'],
    applicability:{ yearMin:700 },
    affinity:{
      cultures:['andalusi', 'arabic', 'berber'], faiths:['muslim'],
      rulerBonus:{ prestige:0.5, health:0.004 },
      countyBonus:{ tax:2, populationCapacity:0.07, populationFamineProtection:0.1 }
    },
    desc:'Water wheels and channels lift river water to terraced gardens and orchards, as along the Orontes, the Segura and the Guadalquivir. Needs farmland.'
  },
  ghulam_barracks:{
    role:'garrison', name:'Ghulam Barracks', icon:'🏇',
    cost:160, upkeep:3, devMin:5, maxCounty:1,
    requiresTech:['mounted_archery', 'diwan_administration'],
    applicability:{ yearMin:830 },
    affinity:{
      cultures:['arabic', 'persian', 'turkic'], faiths:['muslim'],
      rulerBonus:{ prestige:1, battle:0.03 },
      countyBonus:{ retinue:25 }
    },
    special:{ kind:'unit', unitClass:'horsearcher', men:20 },
    desc:'Barracks for purchased and trained soldiers, mostly Turkic horse archers, paid from the ruler’s registers as in Samarra from the ninth century. While it works, its horse archers join the host.'
  }
};
(function () {
  'use strict';
  var reviews = {
    garrison_quarter:[['fortified_camps'], 'Soldiers and their families remain billeted in ordinary towns and camps without a planned garrison quarter.'],
    caravanserai:[['caravanserais'], 'Merchants and their animals rest in ordinary inns, farms and markets without a walled caravanserai.'],
    ribat:[['fortified_camps'], 'Frontier watch, ordinary worship and existing forts remain available without a ribat lodge.'],
    tiraz_workshop:[['horizontal_loom'], 'Household weaving, ordinary workshops and existing markets remain available without a court tiraz workshop.'],
    noria_gardens:[['water_lifting_devices'], 'Rain-fed fields, ditches and hand irrigation remain available without noria gardens.'],
    ghulam_barracks:[['mounted_archery', 'diwan_administration'], 'Ordinary levies, retinues, horsemen and barracks remain available without a ghulam barracks.']
  };
  Object.keys(reviews).forEach(function (id) {
    FBDATA.techImpactReviews.features['building_' + id] = {
      mode:'hard', tech:reviews[id][0], fallback:reviews[id][1],
      rationale:'Only this optional building requires this knowledge. The ordinary work it improves stays open without it, and no stock, people or recipe is created.'
    };
  });
  Object.keys(FBDATA.buildings_early_medieval).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_early_medieval[id]));
  });
})();
