/* =========================================================================
   Fallowborn - COUNTY RESOURCES
   =========================================================================
   What a county's land and workshops are known for. Every county has a
   short list of resources, each with a level from 1 (present) to 3 (rich).
   The list is derived, never saved: it comes from the county's terrain and
   live development through terrainDefaults, then explicit overrides change
   it. Salt, iron, wine and fish are not derived from terrain; they appear
   only where an override names them.

   Precedence, highest first: the active bookmark's countyResources, the
   active geography base's countyResources, then this file's overrides. The
   highest layer that names a county supplies that county's whole override
   record; a lower layer's record for the same county is not merged in. The
   record is applied on top of the terrain defaults: a level from 1 to 3
   sets the resource and 0 removes a derived one.

   These resources describe counties. They are separate from the physical
   site resources of js/site_resources.js (water, grazing and similar
   capacity at a named site). See docs/MODDING.md (County resources).
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.countyResources = {
  /* Resource kinds, in display order. Effect fields, all optional:
     - market maps a market good id to its production bonus per level: the
       county's seasonal output of that good gains level times the bonus,
       added to its other production bonuses (js/market.js). A good the
       market table lacks is ignored.
     - weather scales the kind's bonuses by the county's weather this
       season (js/weather.js): 'harvest' by harvestMult, 'grazing' by the
       grazing siteCapacity and 'sea' by one less the seaRisk.
     - riders is the share per level of a mounted man's extra provisions
       that a host drawing on the county does not use, scaled by the same
       weather (js/logistics.js). Resources have no other military use.
     - tint (#rrggbb) is the kind's color in the Resources map view. */
  kinds:{
    grain:{ name:'Grain', market:{ provisions:0.04 }, weather:'harvest', tint:'#dfc67e' },
    timber:{ name:'Timber', market:{ materials:0.05 }, tint:'#78965c' },
    wool:{ name:'Wool', market:{ wares:0.05 }, weather:'grazing', tint:'#efe4cb' },
    horses:{ name:'Horses', market:{ transport:0.06 }, weather:'grazing', riders:0.15, tint:'#b9764a' },
    salt:{ name:'Salt', market:{ provisions:0.02, wares:0.02 }, tint:'#b4d7e6' },
    iron:{ name:'Iron', market:{ materials:0.06 }, tint:'#76818f' },
    wine:{ name:'Wine', market:{ luxuries:0.06, provisions:0.01 }, weather:'harvest', tint:'#97527c' },
    fish:{ name:'Fish', market:{ provisions:0.04 }, weather:'sea', tint:'#4f9bb0' }
  },

  /* Per terrain, the resources its land yields by development. levelAtDev
     lists the least development that earns level 1, level 2 and level 3. A
     county below the first entry lacks the resource. Terrain ids match
     balance.terrainMarchMult. */
  terrainDefaults:{
    farmland:[ { resource:'grain', levelAtDev:[1, 4, 7] } ],
    forest:[ { resource:'timber', levelAtDev:[1, 4, 7] } ],
    hills:[ { resource:'wool', levelAtDev:[1, 4, 7] } ],
    steppe:[ { resource:'horses', levelAtDev:[1, 3, 6] },
      { resource:'wool', levelAtDev:[2, 5, 8] } ],
    marsh:[ { resource:'fish', levelAtDev:[2, 5, 8] } ],
    mountains:[],
    desert:[],
    tundra:[]
  },

  /* Overrides by county id, for every world and geography that has the
     county. A geography or bookmark replaces a county's record here. */
  overrides:{
    bordeaux:{ wine:2 },
    dijon:{ wine:2 },
    arles:{ salt:2 },
    marseille:{ fish:2 }
  }
};
