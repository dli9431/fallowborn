/* One-of-a-kind landmark buildings in their real counties. Building ids are permanent.
   Latin West: dates follow the usual scholarly and heritage accounts, and where
   sources differ the description says so. Every landmark needs a Duke or higher,
   a holder and county of a listed culture or faith, and high development. */
window.FBDATA = window.FBDATA || {};
FBDATA.buildings_landmarks = {
  old_st_peters:{
    role:'worship', name:'Old St Peter’s Basilica', icon:'⛪',
    cost:700, upkeep:6, devMin:5, maxCounty:1, dev:1, pop:15, prestige:25,
    requiresTech:['lime_mortar','geometry'],
    applicability:{ yearMin:326 },
    landmark:{ county:'roma', tierMin:5 },
    affinity:{
      faiths:['nicene','catholic'],
      rulerBonus:{ piety:3, prestige:2 },
      countyBonus:{ piety:8, tax:6, populationCrisisProtection:0.10 }
    },
    desc:'Constantine’s great five-aisled basilica over the traditional tomb of Peter in Rome. Sources differ on the start, between the 320s and 330s. Only one can exist.'
  },
  san_vitale:{
    role:'worship', name:'Basilica of San Vitale', icon:'⛪',
    cost:520, upkeep:4, devMin:5, maxCounty:1, dev:1, pop:10, prestige:20,
    requiresTech:['lime_mortar','geometry','glassblowing'],
    applicability:{ yearMin:526 },
    landmark:{ county:'ravenna', tierMin:5 },
    affinity:{
      faiths:['nicene','chalcedonian','catholic','orthodox'],
      rulerBonus:{ prestige:3, piety:1 },
      countyBonus:{ tax:8, piety:3, migrationAttraction:2 }
    },
    desc:'The domed, eight-sided church of Ravenna with its glass mosaics, begun in the 520s and consecrated in 547. Only one can exist.'
  },
  palatine_chapel:{
    role:'worship', name:'Palatine Chapel of Aachen', icon:'⛪',
    cost:600, upkeep:5, devMin:5, maxCounty:1, dev:1, pop:10, prestige:25,
    requiresTech:['lime_mortar','geometry','lost_wax_casting'],
    applicability:{ yearMin:792 },
    landmark:{ county:'aachen', tierMin:5 },
    affinity:{
      cultures:['frankish','german'], faiths:['catholic'],
      rulerBonus:{ prestige:4, edu:0.05 },
      countyBonus:{ tax:6, piety:3, retinue:40 }
    },
    desc:'The octagonal court church of the Carolingian palace, with cast bronze doors and rails. Work ran from the 790s and it was consecrated in 805. Only one can exist.'
  },
  santiago_cathedral:{
    role:'worship', name:'Cathedral of Santiago', icon:'⛪',
    cost:800, upkeep:6, devMin:5, maxCounty:1, dev:1, pop:15, prestige:25,
    requiresTech:['lime_mortar','geometry','stone_sawing'],
    applicability:{ yearMin:1075 },
    landmark:{ county:'santiago', tierMin:5 },
    affinity:{
      cultures:['iberian'], faiths:['catholic'],
      rulerBonus:{ piety:4, prestige:2 },
      countyBonus:{ piety:6, tax:8, migrationAttraction:4 }
    },
    desc:'The great Romanesque pilgrimage church over the shrine of Saint James. Sources give differing starts in the late 1070s. Only one can exist.'
  },
  st_marks_basilica:{
    role:'worship', name:'St Mark’s Basilica', icon:'⛪',
    cost:900, upkeep:6, devMin:6, maxCounty:1, dev:1, pop:15, prestige:25,
    requiresTech:['lime_mortar','geometry','glassblowing'],
    applicability:{ yearMin:1063 },
    landmark:{ county:'venezia', tierMin:5 },
    affinity:{
      cultures:['italian'], faiths:['catholic'],
      rulerBonus:{ prestige:3 },
      countyBonus:{ tax:12, piety:3, migrationAttraction:3 }
    },
    desc:'The domed church of the doges, built from about 1063 and traditionally dedicated in 1094. Only one can exist.'
  },
  cluny_abbey:{
    role:'worship', name:'Abbey Church of Cluny', icon:'⛪',
    cost:1000, upkeep:7, devMin:5, maxCounty:1, dev:1, pop:15, prestige:25,
    requiresTech:['lime_mortar','geometry','scriptoria'],
    applicability:{ yearMin:1088 },
    landmark:{ county:'macon', tierMin:5 },
    affinity:{
      cultures:['frankish'], faiths:['catholic'],
      rulerBonus:{ piety:4, prestige:2 },
      countyBonus:{ piety:10, tax:4, research:1 }
    },
    desc:'The third abbey church of Cluny, among the largest churches of its day, begun in 1088 and finished around 1130. Only one can exist.'
  },
  pisa_cathedral:{
    role:'worship', name:'Pisa Cathedral', icon:'⛪',
    cost:600, upkeep:5, devMin:5, maxCounty:1, dev:1, pop:10, prestige:20,
    requiresTech:['lime_mortar','geometry','stone_sawing'],
    applicability:{ yearMin:1063 },
    landmark:{ county:'pisa', tierMin:5 },
    affinity:{
      cultures:['italian'], faiths:['catholic'],
      rulerBonus:{ prestige:3 },
      countyBonus:{ tax:9, piety:3, migrationAttraction:2 }
    },
    desc:'The marble cathedral of the Pisan republic, begun in 1063 or 1064 and consecrated in 1118. Only one can exist.'
  },
  westminster_abbey:{
    role:'worship', name:'Westminster Abbey', icon:'⛪',
    cost:900, upkeep:6, devMin:6, maxCounty:1, dev:1, pop:15, prestige:25,
    requiresTech:['lime_mortar','geometry','bell_casting'],
    applicability:{ yearMin:1050 },
    landmark:{ county:'london', tierMin:5 },
    affinity:{
      cultures:['english','norman'], faiths:['catholic'],
      rulerBonus:{ prestige:5, piety:2 },
      countyBonus:{ tax:8, piety:4, retinue:30 }
    },
    desc:'Edward the Confessor’s royal abbey by the Thames, begun after 1042 and consecrated in 1065. Only one can exist.'
  },
  durham_cathedral:{
    role:'worship', name:'Durham Cathedral', icon:'⛪',
    cost:800, upkeep:6, devMin:5, maxCounty:1, dev:1, pop:10, prestige:25,
    requiresTech:['lime_mortar','geometry','ribbed_vaulting'],
    applicability:{ yearMin:1093 },
    landmark:{ county:'durham', tierMin:5 },
    affinity:{
      cultures:['english','norman'], faiths:['catholic'],
      rulerBonus:{ prestige:3, piety:2 },
      countyBonus:{ piety:5, tax:5, levy:120, retinue:30 }
    },
    desc:'The Romanesque cathedral of the prince-bishops on its rock above the Wear, begun in 1093 and early in its use of rib vaults. Only one can exist.'
  },
  notre_dame_paris:{
    role:'worship', name:'Notre-Dame de Paris', icon:'⛪',
    cost:1200, upkeep:8, devMin:7, maxCounty:1, dev:1, pop:20, prestige:30,
    requiresTech:['lime_mortar','geometry','ribbed_vaulting','bell_casting'],
    applicability:{ yearMin:1163 },
    landmark:{ county:'paris', tierMin:5 },
    affinity:{
      cultures:['frankish','norman'], faiths:['catholic'],
      rulerBonus:{ prestige:4, piety:3, edu:0.05 },
      countyBonus:{ tax:10, piety:7, populationCapacity:0.08, migrationAttraction:3 }
    },
    desc:'The Gothic cathedral of the island city, begun in the 1160s, with ribbed vaults and great bells. Only one can exist.'
  }
};
(function () {
  'use strict';
  Object.keys(FBDATA.buildings_landmarks).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_landmarks[id]));
  });
  /* A landmark adds no new rule: its listed technologies gate new construction only,
     and standing copies, ruins and repairs keep the ordinary rules. */
  Object.keys(FBDATA.buildings_landmarks).forEach(function (id) {
    FBDATA.techImpactReviews.features['building_' + id] = {
      mode:'hard', tech:FBDATA.buildings_landmarks[id].requiresTech.slice(),
      fallback:'Ordinary great temples and cathedrals remain available; standing and ruined landmarks keep their usual rules.',
      rationale:'A new copy needs the masonry, geometry and other listed crafts of its day; ordinary worship buildings, existing copies and repairs need none of them.'
    };
  });
})();
