/* Early medieval special buildings with ruler and county affinity. Building ids are permanent.
   The early Islamic world: garrison towns, roadside inns, frontier lodges, court textile
   workshops, water-lifting gardens and slave-soldier barracks. It also holds the Norse,
   insular and Frankish buildings: halls, assembly places, royal estates, church towers
   and palaces. The Slavic, Baltic, Finnic and steppe buildings are a sanctuary, a grove,
   a bathhouse, a horse herd, a sacred mound and a fur trading post. Dated steppe cultures
   such as hunnic_451 are named in the lists because they have no parent. */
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
  },
  hof:{
    role:'worship', name:'Hof', icon:'🏚',
    cost:80, upkeep:1, devMin:2, maxCounty:1,
    requiresTech:['cooperage'],
    applicability:{ yearMin:700, yearMax:1100 },
    affinity:{
      cultures:['norse'], faiths:['norse_pagan'],
      rulerBonus:{ prestige:0.5, piety:0.5 },
      countyBonus:{ tax:2, piety:1 }
    },
    special:{
      kind:'gathering', form:'feast', title:'Autumn Feast at the Hof',
      text:'The long hall is cleared for the seasonal feast. Neighbors bring food and drink, and the host is expected to lead the toasts and share the meat.',
      choices:[
        { label:'Lead the toasts and feed the whole district.', gold:-25, prestige:5, piety:2 },
        { label:'Hold a smaller feast for household and kin.', gold:-8, piety:1 },
        { label:'Ask the guests to bring their own food.', gold:6, prestige:-2 }
      ]
    },
    desc:'A large hall of a chieftain or landowner, used for feasts and for the seasonal gatherings of its district. Written sources and digs such as Hofstaðir in Iceland and Tissø in Denmark show feasting halls with ritual use, though how far one building served as a temple is debated. It works only while the ruler or the county holds to Norse custom.'
  },
  thing_site:{
    role:'civic', name:'Thing Site', icon:'⚖',
    cost:70, upkeep:1, devMin:2, maxCounty:1,
    requiresTech:['spear_shield_drill'],
    applicability:{ yearMin:700 },
    affinity:{
      cultures:['norse'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ levy:40, tax:2 }
    },
    desc:'A fixed meeting ground where free men gathered to settle disputes, hear the law and call out the levy, as at Thingvellir in Iceland and the Gulathing in Norway. The custom lasted well after the old faith faded.'
  },
  royal_vill:{
    role:'civic', name:'Royal Vill', icon:'👑',
    cost:100, upkeep:2, devMin:3, maxCounty:1,
    requiresTech:['written_law'],
    applicability:{ yearMin:600 },
    affinity:{
      cultures:['english'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ tax:4, levy:20 }
    },
    desc:'A king’s estate with a great hall, where the court stayed in turn and the district paid its food rents, as at Yeavering and Cheddar. The surrounding folk owe it their service.'
  },
  oenach_ground:{
    role:'civic', name:'Óenach Ground', icon:'🏇',
    cost:75, upkeep:1, devMin:2, maxCounty:1,
    requiresTech:['weights_measures'],
    applicability:{ yearMin:600 },
    affinity:{
      cultures:['gaelic'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ tax:3, migrationAttraction:1 }
    },
    special:{
      kind:'gathering', form:'games', title:'The Óenach Games',
      text:'Families gather at the old assembly ground for horse races, contests, trading and the proclaiming of law. The king is expected to sponsor the games and keep the peace.',
      choices:[
        { label:'Give prizes to the winning riders.', gold:-15, prestige:4 },
        { label:'Keep the peace and let the contests run.', prestige:1 },
        { label:'Charge for stalls at the fair.', gold:8, prestige:-2 }
      ]
    },
    desc:'A royal assembly ground where kin groups met for fairs, games and the announcing of law, as at Tailtiu in Meath. Irish sources record such gatherings from the early medieval period.'
  },
  round_tower:{
    role:'worship', name:'Round Tower', icon:'🗼',
    cost:100, upkeep:1, devMin:3, maxCounty:1,
    requiresTech:['lime_mortar'],
    applicability:{ yearMin:900, yearMax:1200 },
    affinity:{
      cultures:['gaelic'], faiths:['christian'],
      rulerBonus:{ piety:1, prestige:0.5 },
      countyBonus:{ piety:2, populationCrisisProtection:0.05 }
    },
    desc:'A slender stone bell tower beside an Irish monastery, as at Clonmacnoise and Glendalough. Its bell called the community, and its high door gave clergy and church valuables a place of safety in times of alarm. Most surviving towers date from about the tenth to twelfth century.'
  },
  palace_school:{
    role:'scholarship', name:'Palace School', icon:'📖',
    cost:140, upkeep:2, devMin:4, maxCounty:1,
    requiresTech:['classical_grammar'],
    applicability:{ yearMin:780 },
    affinity:{
      cultures:['frankish'],
      rulerBonus:{ prestige:0.5 },
      countyBonus:{ research:0.5 }
    },
    special:{ kind:'school', edu:0.08 },
    desc:'Teachers gather at the royal court to train the ruler’s children and promising young clergy, as scholars such as Alcuin did for Charlemagne at Aachen. Historians still debate how formal such a school was.'
  },
  pfalz_palace:{
    role:'civic', name:'Pfalz Palace', icon:'🏰',
    cost:170, upkeep:3, devMin:5, maxCounty:1,
    requiresTech:['lime_mortar', 'bureaucratic_offices'],
    applicability:{ yearMin:790 },
    affinity:{
      cultures:['frankish', 'german'],
      rulerBonus:{ prestige:1.5 },
      countyBonus:{ tax:5, retinue:15 }
    },
    desc:'A royal palace with a great hall and chapel, where the traveling court stayed to hold assemblies and judge cases, as at Aachen, Ingelheim and later Goslar. It is a seat for the court, not a fort.'
  },
  slavic_sanctuary:{
    role:'worship', name:'Slavic Sanctuary', icon:'🗿',
    cost:85, upkeep:1, devMin:1, maxCounty:1,
    requiresTech:['bloomery_iron'],
    applicability:{ yearMin:700, yearMax:1200 },
    affinity:{
      cultures:['slavic', 'rus'], faiths:['slavic_pagan'],
      rulerBonus:{ prestige:0.5, piety:0.5 },
      countyBonus:{ tax:2, piety:1 }
    },
    special:{
      kind:'gathering', form:'rite', title:'Rite at the Sanctuary',
      text:'The keepers prepare the yearly rite at the fenced sanctuary. The district brings grain, mead and cakes, and looks to the holder to open the feast and keep the peace.',
      choices:[
        { label:'Sponsor the rite and feed the whole district.', gold:-20, prestige:4, piety:2 },
        { label:'Let the keepers hold the rite as custom asks.', piety:1 },
        { label:'Take a share of the offerings for the treasury.', gold:8, piety:-2 }
      ]
    },
    desc:'A fenced cult place with carved wooden or stone figures, where a district gathered for its yearly rites. Hillfort sanctuaries such as Arkona and Gross Raden, and the carved Zbruch stone, show how Slavic communities honored their gods before conversion. The written reports come mostly from outside observers, so many details are disputed. It works only while the ruler or the county keeps the old Slavic faith.'
  },
  sacred_grove:{
    role:'worship', name:'Sacred Grove', icon:'🌳',
    cost:80, upkeep:1, devMin:1, maxCounty:1,
    requiresTech:['pack_saddles'],
    applicability:{ yearMin:800 },
    affinity:{
      cultures:['baltic'], faiths:['baltic_pagan'],
      rulerBonus:{ piety:1, prestige:0.5 },
      countyBonus:{ piety:1, tax:1 }
    },
    special:{ kind:'pilgrimage', faiths:['baltic_pagan'], goldPerVisitor:1, goldCap:10 },
    desc:'A stand of old trees kept for offerings and rites, where people came from far off to leave gifts. Written sources, mostly from outsiders and later years, describe holy groves among the Baltic peoples, so the details are uncertain. While it works, followers of the Baltic faith in other realms visit and leave gifts.'
  },
  northern_bathhouse:{
    role:'care', name:'Northern Bathhouse', icon:'♨',
    cost:60, upkeep:1, devMin:1, maxCounty:1,
    requiresTech:['cooperage'],
    applicability:{ yearMin:800 },
    affinity:{
      cultures:['slavic', 'rus', 'finnic'],
      rulerBonus:{ health:0.004 },
      countyBonus:{ populationCrisisProtection:0.06, populationCapacity:0.02 }
    },
    desc:'A small timber house heated by a stone stove, with water thrown on the hot stones for steam. Ibn Rusta described such Slavic bathhouses about the year 900, and the sauna is old among the Finnic peoples. Later folk custom used it for washing and to care for the sick and for mothers after childbirth.'
  },
  royal_horse_herd:{
    role:'training', name:'Royal Horse Herd', icon:'🐎',
    cost:100, upkeep:2, devMin:1, maxCounty:1,
    requiresTech:['cavalry_saddles'],
    applicability:{ yearMin:400 },
    affinity:{
      cultures:['magyar', 'turkic', 'khazar', 'hunnic_451', 'avar_568', 'oghuric_476', 'central_steppe_476'],
      rulerBonus:{ prestige:0.5, battle:0.02 },
      countyBonus:{ levy:40 }
    },
    special:{ kind:'unit', unitClass:'horsearcher', men:15 },
    desc:'Open grassland kept for the ruler’s own herds, tended by herdsmen and drawn on for remounts. Steppe armies lived on their horses, and riders took several mounts on each campaign. While it works, its horse archers join the host.'
  },
  sacred_mound:{
    role:'worship', name:'Sacred Mound', icon:'⛰',
    cost:75, upkeep:1, devMin:1, maxCounty:1,
    requiresTech:['iron_weaponry'],
    applicability:{ yearMin:400 },
    affinity:{
      faiths:['tengri', 'steppe_traditional_476', 'hunnic_court_practices_451'],
      rulerBonus:{ piety:1, prestige:0.5 },
      countyBonus:{ piety:1, levy:30 }
    },
    desc:'A raised mound of earth and stone where a steppe people gathered to honor the sky, the earth and its dead, and to swear oaths. Greek and Latin writers on the Huns and later Turkic inscriptions describe such offerings, though what each people held is only partly known.'
  },
  fur_trading_post:{
    role:'marketplace', name:'Fur Trading Post', icon:'🦊',
    cost:90, upkeep:1, devMin:1, maxCounty:1, terrains:['forest', 'tundra'],
    requiresTech:['weights_measures'],
    applicability:{ yearMin:800 },
    affinity:{
      cultures:['rus', 'finnic', 'sami', 'turkic'],
      rulerBonus:{ prestige:1 },
      countyBonus:{ tax:4, migrationAttraction:1 }
    },
    desc:'A fenced yard where hunters bring pelts of sable, squirrel and marten, and traders weigh and bundle them for far buyers. Northern furs went by river to the Rus, the Volga Bulgars and on to the caliphate, as Ibn Rusta and Ibn Fadlan describe. Needs forest or tundra.'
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
    ghulam_barracks:[['mounted_archery', 'diwan_administration'], 'Ordinary levies, retinues, horsemen and barracks remain available without a ghulam barracks.'],
    hof:[['cooperage'], 'Ordinary halls, feasts and household worship remain available without a hof.'],
    thing_site:[['spear_shield_drill'], 'Local meetings, ordinary courts and the call to arms remain available without a fixed thing site.'],
    royal_vill:[['written_law'], 'The court keeps using ordinary estates, food rents and royal progress without a royal vill.'],
    oenach_ground:[['weights_measures'], 'Fairs, games and local assemblies remain available without a built oenach ground.'],
    round_tower:[['lime_mortar'], 'Ordinary churches, bells and monastic stores remain available without a round tower.'],
    palace_school:[['classical_grammar'], 'Private tutors, monastic schools and ordinary education remain available without a palace school.'],
    pfalz_palace:[['lime_mortar', 'bureaucratic_offices'], 'The court keeps using ordinary halls, estates and traveling government without a pfalz palace.'],
    slavic_sanctuary:[['bloomery_iron'], 'Ordinary halls, feasts and household worship remain available without a Slavic sanctuary.'],
    sacred_grove:[['pack_saddles'], 'Household offerings, ordinary worship and travel to other holy places remain available without a sacred grove.'],
    northern_bathhouse:[['cooperage'], 'Washing at home, ordinary care and existing public baths remain available without a northern bathhouse.'],
    royal_horse_herd:[['cavalry_saddles'], 'Levies, retinues and ordinary riding horses remain available without a royal horse herd.'],
    sacred_mound:[['iron_weaponry'], 'Household offerings, ordinary worship and oath taking remain available without a sacred mound.'],
    fur_trading_post:[['weights_measures'], 'Ordinary markets, barter and the existing trade in pelts remain available without a fur trading post.']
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
