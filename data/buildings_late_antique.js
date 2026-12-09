/* Late antique special buildings with ruler and county affinity. Building ids are permanent. */
window.FBDATA = window.FBDATA || {};
FBDATA.buildings_late_antique = {
  circus:{
    name:'Circus', icon:'🏟', role:'civic',
    cost:110, upkeep:2, devMin:5, maxCounty:1,
    affinity:{
      cultures:['roman','greek'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ tax:4, migrationAttraction:2 }
    },
    special:{
      kind:'gathering', form:'games', title:'Games at the Circus',
      text:'The racing lanes are raked and the colors of the rival teams hang over the stands. The crowd waits to see what the games will cost their patron and what they will give back.',
      choices:[
        { label:'Pay for a full day of races with prizes for every winner.', gold:-30, prestige:6 },
        { label:'Hold a shorter meeting with a few prizes.', gold:-10, prestige:2 },
        { label:'Open the stands and let the teams pay their own way.', gold:6, prestige:-2 }
      ]
    },
    requiresTech:'lime_mortar',
    desc:'A long racing course with tiered seats for chariot races and public games. It serves a Roman or Greek patron or a county of Roman or Greek residents.'
  },
  imperial_arms_works:{
    name:'Imperial Arms Works', icon:'⚔', role:'garrison',
    cost:130, upkeep:3, devMin:5, maxCounty:1,
    applicability:{ yearMax:700 },
    affinity:{
      cultures:['roman','greek'],
      rulerBonus:{ battle:0.05 },
      countyBonus:{ levy:40, retinue:20 }
    },
    requiresTech:'iron_weaponry',
    desc:'A state workshop where smiths and armorers make swords, helmets and shields for the army, as the late Roman fabricae did. It serves a Roman or Greek commander or a county of Roman or Greek residents.'
  },
  late_roman_villa:{
    name:'Late Roman Villa', icon:'🏛', role:'industry',
    cost:90, upkeep:1, devMin:3, maxCounty:1,
    applicability:{ yearMax:650 },
    affinity:{
      cultures:['roman'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ tax:4, populationCapacity:0.03 }
    },
    requiresTech:'land_registers',
    desc:'A large country house with a bath, a dining room and working farm buildings around it, the center of a great estate. It serves a Roman holder or a county of Roman residents.'
  },
  mead_hall:{
    name:'Mead Hall', icon:'🍺', role:'garrison',
    cost:90, upkeep:2, devMin:3, maxCounty:1,
    affinity:{
      cultures:['gothic','frankish','german','lombard','english','norse'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ retinue:15, levy:20 }
    },
    special:{
      kind:'gathering', form:'feast', title:'Feast in the Hall',
      text:'The great timber hall is hung with shields and the long benches are full. The war band expects its lord to share out food, drink and gifts.',
      choices:[
        { label:'Fill every cup and hand out rings to the best fighters.', gold:-30, prestige:6 },
        { label:'Keep the feast modest and share the meat fairly.', gold:-10, prestige:2 },
        { label:'Hold a short meal and save the stores.', gold:5, prestige:-2 }
      ]
    },
    requiresTech:'spear_shield_drill',
    desc:'A large timber hall where a lord feeds his followers and rewards them with gifts. It serves a Gothic, Frankish, German, Lombard, Anglo-Saxon or Norse holder or a county of such residents.'
  },
  homoian_basilica:{
    name:'Homoian Basilica', icon:'☧', role:'worship',
    cost:120, upkeep:2, devMin:5, maxCounty:1,
    affinity:{
      faiths:['homoian'],
      rulerBonus:{ piety:1 },
      countyBonus:{ piety:3, populationCrisisProtection:0.06 }
    },
    requiresTech:'lime_mortar',
    desc:'A masonry church with a long nave for a Homoian congregation, as the Gothic kings raised at Ravenna. It serves a Homoian holder or a county of Homoian residents.'
  },
  baptistery:{
    name:'Baptistery', icon:'💧', role:'worship',
    cost:60, upkeep:1, devMin:3, maxCounty:1,
    affinity:{
      faiths:['christian'],
      rulerBonus:{ piety:0.5 },
      countyBonus:{ piety:1, migrationAttraction:1 }
    },
    requiresTech:'lime_mortar',
    desc:'A small domed or many-sided building with a font, where converts are baptized beside the church. It serves a Christian holder or a county of Christian residents.'
  },
  fire_temple:{
    name:'Fire Temple', icon:'🔥', role:'worship',
    cost:100, upkeep:2, devMin:4, maxCounty:1,
    affinity:{
      faiths:['zoroastrian'],
      rulerBonus:{ piety:1 },
      countyBonus:{ piety:2, tax:2 }
    },
    special:{ kind:'pilgrimage', faiths:['zoroastrian'], goldPerVisitor:1, goldCap:10 },
    requiresTech:'lime_mortar',
    desc:'A domed hall of brick and mortar that keeps a sacred fire burning, as the Sasanian fire temples did. Great fires such as Adur Gushnasp drew pilgrims. It serves a Zoroastrian holder or a county of Zoroastrian residents.'
  },
  dehqan_estate:{
    name:'Dehqan Estate', icon:'🐎', role:'training',
    cost:120, upkeep:2, devMin:4, maxCounty:1,
    affinity:{
      cultures:['persian'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ tax:3, levy:30 }
    },
    special:{ kind:'unit', unitClass:'cav', men:20 },
    requiresTech:'cavalry_saddles',
    desc:'A fortified country house of a landed Persian gentry family, whose lord keeps mounted riders for the shah’s host. Scholars still debate how closely estates and service were tied. It serves a Persian holder or a county of Persian residents.'
  },
  syriac_school:{
    name:'Syriac School', icon:'📖', role:'scholarship',
    cost:110, upkeep:2, devMin:5, maxCounty:1,
    affinity:{
      cultures:['syriac'],
      faiths:['east_syriac','miaphysite'],
      rulerBonus:{ prestige:0.5 },
      countyBonus:{ research:0.5, piety:1 }
    },
    special:{ kind:'school', edu:0.1 },
    requiresTech:'manuscript_codex',
    desc:'A church school where teachers train students in scripture, commentary and medicine, as at Nisibis and Edessa. It serves a Syriac, East Syriac or Miaphysite holder, or a county of Syriac residents of those faiths.'
  },
  jewish_academy:{
    name:'Jewish Academy', icon:'✡', role:'scholarship',
    cost:100, upkeep:2, devMin:4, maxCounty:1,
    affinity:{
      faiths:['jewish'],
      rulerBonus:{ prestige:0.5 },
      countyBonus:{ research:0.5, tax:2 }
    },
    special:{ kind:'school', edu:0.1 },
    requiresTech:'written_law',
    desc:'A house of study where scholars and students debate law and scripture, as at Sura and Pumbedita in Babylonia. It serves a Jewish holder or a county of Jewish residents.'
  },
  caucasian_domed_church:{
    name:'Caucasian Domed Church', icon:'⛪', role:'worship',
    cost:115, upkeep:2, devMin:5, maxCounty:1,
    applicability:{ yearMin:480 },
    affinity:{
      cultures:['armenian','georgian'],
      rulerBonus:{ piety:1 },
      countyBonus:{ piety:3, populationCrisisProtection:0.05 }
    },
    requiresTech:'lime_mortar',
    desc:'A stone church with a central dome on a cross or round plan, as Armenian and Georgian builders raised at Etchmiadzin and near Mtskheta. It serves an Armenian or Georgian holder or a county of such residents.'
  },
  aksumite_church:{
    name:'Aksumite Church', icon:'⛪', role:'worship',
    cost:90, upkeep:1, devMin:3, maxCounty:1,
    affinity:{
      cultures:['abyssinian'],
      rulerBonus:{ piety:1 },
      countyBonus:{ piety:2, tax:2 }
    },
    requiresTech:'lime_mortar',
    desc:'A church of dressed stone banded with timber beams, as at Aksum and the hilltop monastery of Debre Damo. It serves an Abyssinian holder or a county of Abyssinian residents.'
  },
  pilgrim_martyrium:{
    name:'Pilgrim Martyrium', icon:'🕯', role:'worship',
    cost:130, upkeep:2, devMin:4, maxCounty:1,
    affinity:{
      cultures:['coptic'],
      rulerBonus:{ piety:1 },
      countyBonus:{ piety:2, tax:3 }
    },
    special:{ kind:'pilgrimage', faiths:['christian'], goldPerVisitor:1, goldCap:12 },
    requiresTech:'lime_mortar',
    desc:'A great church over a martyr’s tomb with lodgings for visitors, as at Abu Mena in the Egyptian desert, where pilgrims came for the saint’s blessing. It serves a Coptic holder or a county of Coptic residents.'
  }
};
(function () {
  'use strict';
  /* Each building is optional. Gathering, hearing and worship by other means remain open without it. */
  var reviews = {
    circus:['lime_mortar','Existing markets, ordinary festivals and gatherings remain available without a masonry circus.'],
    imperial_arms_works:['iron_weaponry','Existing levies, retinues, barracks and local smiths remain available without a state arms works.'],
    late_roman_villa:['land_registers','Ordinary estates, rents and farming remain available without a villa.'],
    mead_hall:['spear_shield_drill','Existing levies, retinues and household feasts remain available without a great hall.'],
    homoian_basilica:['lime_mortar','Modest premises, ordinary worship and existing churches remain available without a basilica.'],
    baptistery:['lime_mortar','Baptism and ordinary worship remain available without a separate baptistery.'],
    fire_temple:['lime_mortar','Ordinary worship and household fires remain available without a masonry fire temple.'],
    dehqan_estate:['cavalry_saddles','Existing levies, retinues and cavalry classes remain available without a gentry estate.'],
    syriac_school:['manuscript_codex','Household teaching, existing schools and study journeys remain available without a church school.'],
    jewish_academy:['written_law','Household teaching, existing schools and study journeys remain available without an academy.'],
    caucasian_domed_church:['lime_mortar','Modest premises, ordinary worship and existing churches remain available without a domed church.'],
    aksumite_church:['lime_mortar','Modest premises, ordinary worship and existing churches remain available without a stone church.'],
    pilgrim_martyrium:['lime_mortar','Ordinary worship, local shrines and journeys remain available without a great martyrium.']
  };
  FBDATA.techImpactReviews.features = FBDATA.techImpactReviews.features || {};
  Object.keys(reviews).forEach(function (id) {
    FBDATA.techImpactReviews.features['building_' + id] = {
      mode:'hard', tech:[reviews[id][0]], fallback:reviews[id][1],
      rationale:'Only the optional building requires this knowledge. The ordinary work it improves stays open without it, and no stock, people or recipe is created.'
    };
  });
  Object.keys(FBDATA.buildings_late_antique).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_late_antique[id]));
  });
})();
