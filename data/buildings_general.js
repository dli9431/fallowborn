/* General buildings: buildable anywhere, with no culture or religion requirement. Building ids are permanent. */
window.FBDATA = window.FBDATA || {};
FBDATA.buildings_general = {
  press_house:{
    name:'Press House', icon:'🍇', role:'industry',
    cost:45, upkeep:1, maxCounty:2, tax:3, terrains:['farmland','hills'],
    requiresTech:'wine_press',
    desc:'A screw press and stone vats turn the vintage into wine and oil for sale. Needs farmland or hills.'
  },
  dovecote:{
    name:'Dovecote', icon:'🕊', role:'food_store',
    cost:35, upkeep:1, maxCounty:2, populationCapacity:0.04, populationFamineProtection:0.08,
    requiresTech:'dovecotes',
    desc:'A housed flock of pigeons gives meat, eggs and rich manure for the fields.'
  },
  rabbit_warren:{
    name:'Rabbit Warren', icon:'🐇', role:'food_store',
    cost:40, upkeep:1, maxCounty:1, tax:2, populationFamineProtection:0.05, terrains:['hills','steppe','farmland'],
    requiresTech:'rabbit_warrens',
    desc:'A kept warren on light dry ground yields meat and fur for the lord’s table and for sale. Needs hills, steppe or farmland.'
  },
  water_meadows:{
    name:'Water Meadows', icon:'💧', role:'food_store',
    cost:55, upkeep:1, maxCounty:1, tax:2, populationCapacity:0.05, terrains:['farmland','marsh'],
    requiresTech:'water_meadows',
    desc:'Sluices and channels flood the low pasture in winter for an early bite of grass and heavier hay. Needs farmland or marsh.'
  },
  tannery:{
    name:'Tannery', icon:'🐂', role:'industry',
    cost:45, upkeep:1, maxCounty:2, tax:2, levy:10,
    requiresTech:'tanning',
    desc:'Pits of bark liquor turn raw hides into tough leather for shoes, harness and light armor.'
  },
  pottery_kilns:{
    name:'Pottery Kilns', icon:'🏺', role:'industry',
    cost:50, upkeep:1, maxCounty:2, tax:2, migrationAttraction:1,
    requiresTech:'glazed_pottery',
    desc:'Hot kilns fire glazed dishes and jars that hold liquids and keep their color.'
  },
  glassworks:{
    name:'Glassworks', icon:'🧪', role:'industry',
    cost:85, upkeep:2, devMin:4, maxCounty:1, tax:4, prestige:3,
    requiresTech:'glassblowing',
    desc:'Blown glass makes thin vessels, lamps and window pieces that merchants carry far.'
  },
  fulling_mill:{
    name:'Fulling Mill', icon:'🧵', role:'industry',
    cost:90, upkeep:1, devMin:4, maxCounty:1, tax:4, dev:1,
    requiresTech:'fulling_mill',
    desc:'Water-driven hammers scour and thicken woolen cloth, saving the labor of many feet.'
  },
  weaving_hall:{
    name:'Weaving Hall', icon:'🧶', role:'industry',
    cost:70, upkeep:1, devMin:3, maxCounty:2, tax:3, migrationAttraction:1,
    requiresTech:'horizontal_loom',
    desc:'A hall of treadle looms where weavers turn out cloth in greater length and quantity.'
  },
  soapworks:{
    name:'Soapworks', icon:'🧼', role:'industry',
    cost:80, upkeep:1, devMin:3, maxCounty:1, tax:3, dev:1,
    requiresTech:'soap_boiling',
    desc:'Cauldrons of fat and alkali yield hard soap for washing, cloth and trade.'
  },
  fairground:{
    name:'Fairground', icon:'🎪', role:'marketplace',
    cost:100, upkeep:2, devMin:4, maxCounty:1, tax:4, migrationAttraction:2,
    requiresTech:'annual_fairs',
    desc:'A cleared field with lanes, stalls and a guarded gate where traders gather on fixed days of the year.'
  },
  weigh_house:{
    name:'Weigh House', icon:'⚖', role:'marketplace',
    cost:40, upkeep:1, devMin:2, maxCounty:1, tax:2,
    requiresTech:'weights_measures',
    desc:'A public hall with sealed scales and standard measures, so that buyers and sellers settle weights at one fair beam.'
  },
  toll_house:{
    name:'Toll House', icon:'🏪', role:'civic',
    cost:50, upkeep:1, devMin:2, maxCounty:2, tax:3,
    requiresTech:'market_tolls',
    desc:'A booth by the road or market gate where a clerk collects the known toll on goods that pass.'
  },
  river_landing:{
    name:'River Landing', icon:'🛶', role:'port',
    cost:60, upkeep:1, maxCounty:1, tax:3, populationCapacity:0.02, terrains:['farmland','marsh','forest'],
    requiresTech:'river_landings',
    desc:'A quay, ramp and storeyard where river boats unload for the inland roads. Needs farmland, marsh or forest.'
  },
  paved_causeway:{
    name:'Paved Causeway', icon:'🛣', role:'crossing',
    cost:85, upkeep:1, devMin:4, maxCounty:1, dev:1, migrationAttraction:2, terrains:['marsh','farmland','forest'],
    requiresTech:'paved_causeways',
    desc:'A raised and drained roadbed of laid stone keeps a busy route open through the wet seasons. Needs marsh, farmland or forest.'
  },
  courthouse:{
    name:'Courthouse', icon:'⚖', role:'civic',
    cost:70, upkeep:1, devMin:3, maxCounty:1, tax:2, prestige:3,
    requiresTech:'written_law',
    desc:'A hall where a judge reads from the written code and records each judgment for later cases.'
  },
  record_office:{
    name:'Record Office', icon:'📜', role:'civic',
    cost:90, upkeep:1, devMin:4, maxCounty:1, tax:4,
    requiresTech:'land_registers',
    desc:'Chests and shelves of written surveys keep boundaries, holdings and dues clear, so fewer rents go unpaid.'
  },
  riding_yard:{
    name:'Riding Yard', icon:'🐎', role:'training',
    cost:75, upkeep:2, devMin:3, maxCounty:1, levy:20, retinue:10,
    requiresTech:'cavalry_saddles',
    desc:'A fenced yard with stables and saddlers where horses are broken and riders drilled in the framed saddle.'
  },
  siege_workshop:{
    name:'Siege Workshop', icon:'🎯', role:'garrison',
    cost:110, upkeep:2, devMin:5, maxCounty:1, levy:15, retinue:15,
    requiresTech:'siege_engineering',
    desc:'Carpenters and engineers frame ladders, towers and engines, ready to be carried to the next siege.'
  },
  physic_garden:{
    name:'Physic Garden', icon:'🌿', role:'care',
    cost:55, upkeep:1, devMin:2, maxCounty:1, populationCrisisProtection:0.06, populationCapacity:0.02,
    requiresTech:'herbals',
    desc:'Walled beds of healing herbs tended by a healer, much like the herb gardens of the old monastic plans.'
  }
};
(function () {
  'use strict';
  Object.keys(FBDATA.buildings_general).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.buildings,id)) throw new Error('Duplicate building: ' + id);
    FBDATA.buildings[id] = JSON.parse(JSON.stringify(FBDATA.buildings_general[id]));
  });
  var reviews = {
    press_house:['wine_press','Ordinary field crops, hand pressing and existing mills remain available without the screw press.'],
    dovecote:['dovecotes','Ordinary farming, granaries and open-field husbandry remain available without a managed dovecote.'],
    rabbit_warren:['rabbit_warrens','Ordinary hunting, pasture and granaries remain available without a managed warren.'],
    water_meadows:['water_meadows','Ordinary haymaking and pasture remain available without managed flooding.'],
    tannery:['tanning','Household leatherwork and purchased hides remain available without a tannery.'],
    pottery_kilns:['glazed_pottery','Plain household pottery and existing markets remain available without glazed kilns.'],
    glassworks:['glassblowing','Ordinary markets and imported glass remain available without a glassworks.'],
    fulling_mill:['fulling_mill','Hand fulling, ordinary cloth work and existing mills remain available without a fulling mill.'],
    weaving_hall:['horizontal_loom','Household spinning and weaving remain available without a weaving hall.'],
    soapworks:['soap_boiling','Household washing and existing markets remain available without a soapworks.'],
    fairground:['annual_fairs','Ordinary markets and local sales remain available without a chartered fairground.'],
    weigh_house:['weights_measures','Local scales, custom measures and existing markets remain available without a public weigh house.'],
    toll_house:['market_tolls','Informal dues and existing markets remain available without a regulated toll house.'],
    river_landing:['river_landings','Beach landings, existing harbors and bridges remain available without an improved landing.'],
    paved_causeway:['paved_causeways','Ordinary roads, fords and stone bridges remain available without a paved causeway.'],
    courthouse:['written_law','Customary judgment by the lord and elders remains available without a courthouse.'],
    record_office:['land_registers','Remembered boundaries and ordinary rent collection remain available without a record office.'],
    riding_yard:['cavalry_saddles','Existing levies, retinues and barracks remain available without a riding yard.'],
    siege_workshop:['siege_engineering','Existing levies, retinues, fortifications and barracks remain available without a siege workshop.'],
    physic_garden:['herbals','Household remedies, healers and hospitals remain available without a physic garden.']
  };
  Object.keys(reviews).forEach(function (id) {
    FBDATA.techImpactReviews.features['building_' + id] = {
      mode:'hard', tech:[reviews[id][0]], fallback:reviews[id][1],
      rationale:'Only the optional building requires this knowledge. The ordinary work it improves stays open without it, and no stock, people or recipe is created.'
    };
  });
})();
