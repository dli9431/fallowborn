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
      /* the longest a change of the day's weather takes to fade in, in
         milliseconds; at a fast game speed it takes only as long as the
         weather lasts */
      fadeMs:900,
      /* how much of the wash stays over the realm of the selected county (or
         whatever group of counties the map view lights up with it) and its
         enemies, and over that county itself, so that their names are easy to read */
      selected:{ realm:0.5, county:0.15 },
      /* By weather kind of the season, in the order the legend lists them. sign
         puts its picture (the one of the same id in js/map_icons.js) on its
         fronts in the Weather view. The other views show the days, whose wash
         and picture are in FBDATA.dayWeatherKinds (data/climate.js); wash is
         what such a season lays over its days that have none, a color at the
         strength land, with the sign of the season. */
      kinds:{
        fair:{},
        wet:{ sign:true },
        storms:{ sign:true },
        hard_frost:{ sign:true },
        drought:{ sign:true, wash:'#c48030', land:0.27 }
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
