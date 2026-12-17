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
   capacity at a named site). Nothing reads them for production, markets or
   armies yet; the county sheet only shows them. See docs/MODDING.md
   (County resources).
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.countyResources = {
  /* Resource kinds, in display order. */
  kinds:{
    grain:{ name:'Grain' },
    timber:{ name:'Timber' },
    wool:{ name:'Wool' },
    horses:{ name:'Horses' },
    salt:{ name:'Salt' },
    iron:{ name:'Iron' },
    wine:{ name:'Wine' },
    fish:{ name:'Fish' }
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
