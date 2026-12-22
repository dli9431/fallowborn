/* Map overlays: how the season's weather and the county resources look on the
   map (js/map_overlays.js). Pure presentation: no simulation, save or world
   data reads it. The county color of each weather kind in the Weather view is
   the kind's tint (data/climate.js), and that of each resource in the
   Resources view is the resource's tint (data/county_resources.js). Colors are
   #rrggbb strings. FB.mapOverlays.catalogFaults checks the table. */
(function () {
  'use strict';
  FBDATA.mapOverlays = {
    schema:1,
    weather:{
      /* county color weight in the Weather view */
      strength:0.82,
      /* By weather kind, in the order the legend lists them. wash is the color
         laid over the map where the kind holds, at the strength land over land
         and sea over the water near it; a kind without a wash is calm and gets
         no strokes or signs on the map. strokes names the pen strokes drawn in
         it (rain, heavy_rain, flakes or cracks); where sea is 0 they keep
         to the land. Only cracks have marks far enough apart to be left out
         one by one, so the other styles need a sea. The sign of a kind is the
         picture of the same id in js/map_icons.js. */
      kinds:{
        fair:{},
        wet:{ wash:'#346c8e', land:0.25, sea:0.1, strokes:'rain' },
        storms:{ wash:'#26283e', land:0.36, sea:0.42, strokes:'heavy_rain' },
        hard_frost:{ wash:'#f2f8fb', land:0.52, sea:0.06, strokes:'flakes' },
        drought:{ wash:'#c48030', land:0.27, sea:0, strokes:'cracks' }
      }
    },
    resources:{
      /* county color weight in the Resources view by the level, 1 to 3, of
         the county's strongest resource; none and noneStrength color a county
         without any */
      strength:[0.66, 0.8, 0.94],
      none:'#a39d90', noneStrength:0.8,
      /* rarest first: which icon stands first in a row, is kept when only one
         fits, and wins between resources of equal level */
      rarity:['salt', 'iron', 'wine', 'fish', 'horses', 'timber', 'wool', 'grain']
    }
  };
})();
