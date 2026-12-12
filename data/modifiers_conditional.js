/* Conditional modifiers: records that attach and detach from data
   conditions. They use the FBDATA.modifiers record shape plus the attach
   fields in docs/designs/modifiers.md (Local life as data), and join
   FBDATA.modifiers at load. The evaluator in js/modifiers.js attaches and
   detaches them each season. An id that already exists in
   FBDATA.modifiers is an error, never a replacement. Keep each definition
   a literal object so the translation extractor can read it. */
window.FBDATA = window.FBDATA || {};

FBDATA.modifiers_conditional = {
  /* ----- conditional modifier contract rows ----- */
  /* ----- end conditional modifier contract rows ----- */

  /* ----- conditional modifier content ----- */
  local_religious_tension:{
    name:'Religious minority tension', icon:'✊', scope:'county',
    desc:'A mixed county answers to a ruler whose faith is not that of most of its people.',
    attach:{ holderDiffers:['faith'], minorityShare:[0.1, 0.5] },
    fx:{ commonVoice:-4, unrest:0.15 }
  },
  local_frontier_march:{
    name:'Frontier march', icon:'🛡', scope:'county',
    desc:'Thinly settled country under a ruler of another people lives in arms and pays grudgingly.',
    attach:{ development:[0, 2], holderDiffers:['culture'] },
    source:'holderDiffers',
    fx:{ tax:-0.05, levy:0.08, unrest:0.05 }
  },
  local_steppe_raiding:{
    name:'Exposed to steppe raiders', icon:'🏇', scope:'county',
    desc:'Open grassland lets mounted raiders come and go, so herds are guarded and traders travel warily.',
    attach:{ terrain:['steppe'] },
    fx:{ tax:-0.05, levy:0.05, marketProduction:-0.05, marketFlow:-0.10 }
  },

  /* Plague years, one row for each dated window. */
  local_plague_first:{
    name:'Plague years', icon:'☠', scope:'county',
    desc:'The great pestilence travels with the grain ships and the trade roads, emptying houses as it goes.',
    attach:{ years:[541, 544], development:[2, 100] },
    fx:{ populationGrowth:-0.50, tax:-0.08, levy:-0.10, marketFlow:-0.15 }
  },
  local_plague_return:{
    name:'Plague years', icon:'☠', scope:'county',
    desc:'The pestilence has come back to the towns and the busy country around them.',
    attach:{ years:[558, 561], development:[2, 100] },
    fx:{ populationGrowth:-0.50, tax:-0.08, levy:-0.10, marketFlow:-0.15 }
  },
  local_plague_later:{
    name:'Plague years', icon:'☠', scope:'county',
    desc:'The old sickness breaks out again where people live close and travel often.',
    attach:{ years:[664, 666], development:[2, 100] },
    fx:{ populationGrowth:-0.50, tax:-0.08, levy:-0.10, marketFlow:-0.15 }
  },
  local_plague_black_death:{
    name:'Plague years', icon:'☠', scope:'county',
    desc:'A new and terrible pestilence moves from port to market town, and fields go untended.',
    attach:{ years:[1347, 1352], development:[2, 100] },
    fx:{ populationGrowth:-0.50, tax:-0.08, levy:-0.10, marketFlow:-0.15 }
  },

  local_drought:{
    name:'Dry-season drought', icon:'☀', scope:'county',
    desc:'The hot months bake the fields, wells run low and stored grain must be rationed.',
    attach:{ climate:['arid'], seasonKind:['hot_dry'] },
    fx:{ famine:0.20, marketProduction:-0.12, marketProvisions:-0.10 }
  },

  /* Pilgrimage seasons, one row for each holy site county. The year windows
     keep a shrine quiet before its cult began or after its old faith. */
  local_pilgrimage_roma:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ seasonKind:['spring', 'summer', 'dry_summer'], near:{ holySite:'pilgrim_roma', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_santiago:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[830, 9999], seasonKind:['summer', 'dry_summer'], near:{ holySite:'pilgrim_santiago', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_jerusalem:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ seasonKind:['spring'], near:{ holySite:'pilgrim_jerusalem_christian', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_constantinople:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ seasonKind:['spring', 'summer', 'dry_summer'], near:{ holySite:'pilgrim_constantinople', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_mecca:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ seasonKind:['spring', 'autumn'], near:{ holySite:'pilgrim_mecca', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_medina:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[622, 9999], seasonKind:['spring', 'autumn'], near:{ holySite:'pilgrim_medina', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_uppsala:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 1100], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_uppsala', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_kiev:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 988], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_kiev', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_novgorod:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 990], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_novgorod', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_plock:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 966], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_plock', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_vilnius:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 1386], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_vilnius', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_sambia:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 1283], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_sambia', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_bolghar:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 922], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_bolghar', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_etelkoz:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 1000], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_etelkoz', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },
  local_pilgrimage_sarkel:{
    name:'Pilgrimage season', icon:'👣', scope:'county',
    desc:'Pilgrims bound for a nearby holy place fill the roads, the inns and the market stalls.',
    attach:{ years:[0, 965], seasonKind:['spring', 'summer'], near:{ holySite:'pilgrim_sarkel', within:1 } },
    source:'near',
    fx:{ tax:0.03, marketFlow:0.10, marketProvisions:-0.05 }
  },

  local_fair_season:{
    name:'Fair season', icon:'🎪', scope:'county',
    desc:'With the harvest in, the autumn fair draws buyers, sellers and entertainers to town.',
    attach:{ seasonKind:['autumn'], settlementKind:['town', 'city'] },
    source:'settlementKind',
    fx:{ tax:0.04, unrest:-0.05, marketFlow:0.10 }
  },
  local_war_devastation:{
    name:'War devastation', icon:'🔥', scope:'county',
    desc:'Fighting and foraging have stripped the county, and it will take a year of peace to mend.',
    attach:{ war:'county' },
    detach:'expiry', days:360,
    fx:{ tax:-0.12, levy:-0.08, unrest:0.10, marketProduction:-0.15, marketFlow:-0.10 }
  },
  local_winter_isolation:{
    name:'Winter isolation', icon:'❄', scope:'county',
    desc:'Snow and mud close the tracks through rough northern country until the thaw.',
    attach:{
      development:[0, 2],
      terrain:['hills', 'mountains', 'forest', 'marsh', 'tundra'],
      climate:['northern_temperate', 'continental', 'steppe'],
      seasonKind:['winter']
    },
    source:'seasonKind',
    fx:{ levy:-0.08, marketProvisions:-0.08, marketFlow:-0.15 }
  }
  /* ----- end conditional modifier content ----- */
};

(function () {
  'use strict';
  // A missing base table is reported by js/data_check.js; never create it here.
  if (!FBDATA.modifiers) return;
  Object.keys(FBDATA.modifiers_conditional).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.modifiers, id))
      throw new Error('Duplicate conditional modifier: ' + id);
    FBDATA.modifiers[id] = FBDATA.modifiers_conditional[id];
  });
})();
