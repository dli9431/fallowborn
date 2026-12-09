/* High medieval special buildings with ruler and county affinity. Building ids are permanent. */
window.FBDATA = window.FBDATA || {};
/* Western and northern Latin Christendom and the Italian cities. Dates follow
   scholarly and heritage sources: dendrochronology at Urnes (timber felled
   1069 to 1070), the Cistercian grange system of the early twelfth century,
   the first Templar and Hospitaller commanderies of the 1120s and 1130s,
   Bologna's 1088 to 1092 award on tower heights, and the twelfth-century
   tournament. Each building is idle unless its holder or its county's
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
    tournament_lists:['cavalry_lances','Existing levies, retinues, riding yards and ordinary feasts remain available without tournament lists.']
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
