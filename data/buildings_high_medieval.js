/* High medieval special buildings with ruler and county affinity. Building ids are permanent. */
window.FBDATA = window.FBDATA || {};
/* Western and northern Latin Christendom and the Italian cities. Dates follow
   scholarly and heritage sources: dendrochronology at Urnes (timber felled
   1069 to 1070), the Cistercian grange system of the early twelfth century,
   the first Templar and Hospitaller commanderies of the 1120s and 1130s,
   Bologna's 1088 to 1092 award on tower heights, and the twelfth-century
   tournament. The eastern buildings follow the Book of the Eparch (about
   912) for imperial silk, the 843 restoration of icons, the founding of the
   Kyiv Caves Monastery (about 1051), the earliest dated khachkar (879),
   the khanqahs of Muslim lands and the riding grounds of the twelfth-century
   rulers of Syria and Egypt. Each building is idle unless its holder or its county's
   residents match, and the county bonus is the larger. */
FBDATA.buildings_high_medieval = {
  stave_church:{
    role:'worship', aiBuildOrder:29, name:'Stave Church', icon:'⛪',
    cost:80, upkeep:1, devMin:2, maxCounty:1,
    requiresTech:'clinker_shipbuilding',
    applicability:{yearMin:1070},
    affinity:{
      cultures:['norse'], faiths:['christian'],
      rulerBonus:{piety:1},
      countyBonus:{piety:1, tax:2}
    },
    desc:'A timber church of upright posts and planks, as raised in Norway from the later eleventh century. Its holder is a Norse or Christian ruler; the county gains most where Norse residents are Christian.'
  },
  monastic_grange:{
    role:'food_store', aiBuildOrder:30, name:'Monastic Grange', icon:'🌾',
    cost:90, upkeep:1, devMin:3, maxCounty:1,
    requiresTech:'three_field',
    applicability:{yearMin:1110},
    affinity:{
      faiths:['catholic'],
      rulerBonus:{piety:0.5},
      countyBonus:{tax:3, populationCapacity:0.04, populationFamineProtection:0.08}
    },
    desc:'A consolidated farm worked for a monastery, as the Cistercians and then other orders organized their estates from the early twelfth century. It works for a Latin Christian ruler or a Latin Christian county.'
  },
  military_order_commandery:{
    role:'garrison', aiBuildOrder:31, name:'Commandery', icon:'⚔',
    cost:140, upkeep:2, devMin:4, maxCounty:1,
    requiresTech:'professional_retinues',
    applicability:{yearMin:1130},
    affinity:{
      faiths:['catholic'],
      rulerBonus:{prestige:1},
      countyBonus:{tax:3, retinue:20}
    },
    special:{kind:'unit', unitClass:'cav', men:15},
    desc:'A local house of a military order, which farmed its estates and sent mounted brethren and sergeants to serve the order. The first houses of the Templars and Hospitallers date from the 1120s and 1130s. Its horsemen join the host while it works.'
  },
  pilgrim_church:{
    role:'worship', aiBuildOrder:32, name:'Pilgrim Church', icon:'🐚',
    cost:110, upkeep:1, devMin:3, maxCounty:1,
    requiresTech:'lime_mortar',
    applicability:{yearMin:1050},
    affinity:{
      faiths:['catholic'],
      rulerBonus:{piety:1},
      countyBonus:{piety:1, tax:2, migrationAttraction:1}
    },
    special:{kind:'pilgrimage', faiths:['catholic'], goldPerVisitor:0.25, goldCap:5},
    desc:'A large stone church on a pilgrim road, with an aisled plan built to receive crowds at a saint’s shrine. Latin Christian realms send visitors, who pay its holder each season while it works.'
  },
  casa_torre:{
    role:'stronghold', aiBuildOrder:33, name:'Family Tower House', icon:'🗼',
    cost:100, upkeep:1, devMin:4, maxCounty:1,
    requiresTech:'castle_towers',
    applicability:{yearMin:1080},
    affinity:{
      cultures:['italian', 'lombard'],
      rulerBonus:{prestige:1},
      countyBonus:{tax:2, levy:30, retinue:15}
    },
    desc:'A tall masonry tower built beside a family’s houses in a north Italian city, as at Bologna, Pavia and San Gimignano. Used for refuge, defence and display; the city examples are dated mainly from the eleventh to the thirteenth century.'
  },
  tournament_lists:{
    role:'training', aiBuildOrder:34, name:'Tournament Lists', icon:'🏇',
    cost:90, upkeep:1, devMin:3, maxCounty:1,
    requiresTech:'cavalry_lances',
    applicability:{yearMin:1120},
    affinity:{
      cultures:['norman', 'frankish', 'german', 'english'],
      rulerBonus:{prestige:1},
      countyBonus:{levy:30, retinue:10, tax:1}
    },
    special:{
      kind:'gathering', form:'games', title:'The Tournament',
      text:'Knights and squires gather at the lists to ride in the mock battle and the joust. They look to their host to see how freely the prizes are given.',
      choices:[
        {label:'Give rich prizes and open the lists to all comers.', gold:-20, prestige:5},
        {label:'Hold a modest meet for the household.', gold:-5, prestige:1},
        {label:'Let the lists stand empty this year.'}
      ]
    },
    desc:'Marked-out lists with stands and stabling for the tournaments of Frankish, Norman, German and English knights. These meets are recorded from the early twelfth century. The holder is offered a tournament each year while it works.'
  },
  imperial_silk_house:{
    role:'industry', aiBuildOrder:35, name:'Imperial Silk House', icon:'🧵',
    cost:140, upkeep:2, devMin:4, maxCounty:1,
    requiresTech:'horizontal_loom',
    applicability:{yearMin:900},
    affinity:{
      cultures:['greek'],
      rulerBonus:{prestige:1},
      countyBonus:{tax:4, migrationAttraction:1}
    },
    desc:'Workshops where silk was dyed and woven under state supervision for the court, the church and diplomatic gifts. The Book of the Eparch, written about 912, sets rules for the silk guilds of Constantinople, and silk weaving also grew at Greek towns such as Thebes and Corinth by the twelfth century.'
  },
  icon_workshop:{
    role:'worship', aiBuildOrder:36, name:'Icon Workshop', icon:'🖼',
    cost:90, upkeep:1, devMin:3, maxCounty:1,
    requiresTech:'scriptoria',
    applicability:{yearMin:843},
    affinity:{
      cultures:['greek', 'rus'], faiths:['orthodox'],
      rulerBonus:{piety:1},
      countyBonus:{piety:1, tax:2}
    },
    desc:'A workshop where painters make icons on wooden panels for churches and homes. Icon veneration was restored in 843, and icon painters worked in the Rus lands from the eleventh century. Its holder is a Greek, Rus or Orthodox ruler; the county gains most where Greek or Rus residents are Orthodox.'
  },
  cave_monastery:{
    role:'worship', aiBuildOrder:37, name:'Cave Monastery', icon:'🕯',
    cost:110, upkeep:1, devMin:2, maxCounty:1,
    requiresTech:'terrace_farming',
    terrains:['hills', 'mountains'],
    applicability:{yearMin:1050},
    affinity:{
      cultures:['greek', 'rus', 'georgian'], faiths:['orthodox'],
      rulerBonus:{piety:1},
      countyBonus:{piety:1, tax:1}
    },
    special:{kind:'pilgrimage', faiths:['orthodox'], goldPerVisitor:0.25, goldCap:5},
    desc:'A monastery with cells and chapels cut into soft rock or a hillside, fed by terraced plots on the slope. Cappadocia has many, the Kyiv Caves Monastery was founded about 1051, and Vardzia in Georgia was cut in the later twelfth century. Orthodox realms send pilgrims, who pay its holder each season while it works. Needs hills or mountains.'
  },
  khachkar_yard:{
    role:'industry', aiBuildOrder:38, name:'Khachkar Yard', icon:'✝',
    cost:70, upkeep:1, devMin:2, maxCounty:1,
    requiresTech:'lime_mortar',
    applicability:{yearMin:879},
    affinity:{
      cultures:['armenian'], faiths:['eastern'],
      rulerBonus:{piety:1},
      countyBonus:{piety:1, tax:2}
    },
    desc:'A masons’ yard where upright cross-stones, called khachkars, are carved for graves, churches, roads and vows. Armenians raised them from the ninth century, with the earliest dated example of 879, and the art was richest from the twelfth to the fourteenth century.'
  },
  sufi_lodge:{
    role:'worship', aiBuildOrder:39, name:'Sufi Lodge', icon:'🕌',
    cost:90, upkeep:1, devMin:3, maxCounty:1,
    requiresTech:'scholarly_networks',
    applicability:{yearMin:1050},
    affinity:{
      faiths:['muslim'],
      rulerBonus:{piety:1},
      countyBonus:{piety:1, tax:2, migrationAttraction:1}
    },
    desc:'A lodge with a prayer hall, cells and a kitchen, where followers of a Sufi teacher live, pray and receive travellers. Such lodges, called khanqahs, ribats or zawiyas, became common in Muslim lands from the eleventh century, and Saladin endowed a large one at Cairo in the 1170s. Its holder is a Muslim ruler; the county gains most where its residents are Muslim.'
  },
  furusiyya_ground:{
    role:'training', aiBuildOrder:40, name:'Furusiyya Ground', icon:'🏹',
    cost:130, upkeep:2, devMin:4, maxCounty:1,
    requiresTech:'mounted_archery',
    applicability:{yearMin:1100},
    affinity:{
      cultures:['arabic', 'turkic', 'persian'], faiths:['muslim'],
      rulerBonus:{prestige:1},
      countyBonus:{archers:20, retinue:10, tax:1}
    },
    special:{kind:'unit', unitClass:'horsearcher', men:15},
    desc:'A riding ground with a track, targets and a field for polo and mounted drill, kept by the rulers of Syria, Egypt and Iran. Furusiyya, the art of the horseman, was written about from the ninth century, and city rulers laid out riding grounds for it in the twelfth. Its horse archers join the host while it works.'
  }
};
(function () {
  'use strict';
  var reviews = {
    stave_church:['clinker_shipbuilding','Ordinary worship, modest churches and existing timber premises remain available without a stave-built church.'],
    monastic_grange:['three_field','Ordinary manors, open fields and existing monastic houses remain available without a consolidated grange.'],
    military_order_commandery:['professional_retinues','Existing levies, retinues, barracks and ordinary monastic houses remain available without a commandery.'],
    pilgrim_church:['lime_mortar','Ordinary worship, modest churches and existing shrines remain available without a large masonry pilgrim church.'],
    casa_torre:['castle_towers','Existing walls, keeps and ordinary city houses remain available without a family tower.'],
    tournament_lists:['cavalry_lances','Existing levies, retinues, riding yards and ordinary feasts remain available without tournament lists.'],
    imperial_silk_house:['horizontal_loom','Ordinary cloth, existing workshops and imported silk remain available without a state silk house.'],
    icon_workshop:['scriptoria','Ordinary worship, existing painters and copying houses remain available without a dedicated icon workshop.'],
    cave_monastery:['terrace_farming','Ordinary monasteries, existing shrines and pilgrim roads remain available without a monastery cut into the rock.'],
    khachkar_yard:['lime_mortar','Ordinary churches, gravestones and existing masons remain available without a yard carving cross-stones.'],
    sufi_lodge:['scholarly_networks','Ordinary mosques, schools and roadside lodging remain available without a Sufi lodge.'],
    furusiyya_ground:['mounted_archery','Existing levies, retinues, riding yards and hunting remain available without a formal riding ground.']
  };
  Object.keys(FBDATA.buildings_high_medieval).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_high_medieval[id]));
    if (!reviews[id]) throw new Error('Missing technology review: ' + id);
    FBDATA.techImpactReviews.features['building_' + id] = {
      mode:'hard', tech:[reviews[id][0]], fallback:reviews[id][1],
      rationale:'Only the optional special building requires this knowledge. The ordinary work it improves stays open without it, and no stock, people or recipe is created.'
    };
  });
})();
