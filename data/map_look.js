/* Map look: the colors the base map image, its name labels, the county seat
   line and the home flag are drawn with. Pure presentation: no simulation,
   save or world data reads it. A mod replaces single entries through the
   top-level mapLook key (docs/MODDING.md, "The map look"); FB.mapLook in
   js/mapview.js validates every table and rejects a palette that would blur
   realms together or make a name unreadable. Colors are #rrggbb strings. */
(function () {
  'use strict';
  FBDATA.mapLook = {
    schema:1,
    /* ground tint of a county by terrain; a realm color is mixed over it */
    terrain:{
      farmland:'#cbc692', forest:'#9cab76', hills:'#c6b486', mountains:'#b8aa96',
      desert:'#e2cd9c', steppe:'#d1c68c', marsh:'#a0b092', tundra:'#c8cbc1'
    },
    /* unclaimed wasteland: its terrain tint moves toward this color by mix */
    wasteland:{ color:'#c4baa4', mix:0.55 },
    land:{ grain:0.11 },
    /* realm color weight over the ground (strength), and how far every realm
       except the player's own moves toward grey like a dyed wash (wash); the
       player's own color setting is never washed */
    realm:{ strength:0.62, wash:0.1 },
    /* water runs from top to bottom of the world image; grain is the total
       brightness spread of the sea speckle in colour levels and cell its
       square size in image pixels; void is the plain water beyond the map */
    sea:{ top:'#487a8e', bottom:'#264c63', void:'#1e3a4e', grain:4, cell:8 },
    /* line colour that county borders and the coast darken toward, and how
       much of the ground colour each border keeps (lower is stronger) */
    ink:'#30221a',
    borders:{ demesne:0.85, realm:0.62, sovereign:0.45, coast:0.72 },
    /* dark names on a light halo */
    label:{ ink:'#2c1d12', halo:'#f3e8cb', haloAlpha:0.78, wasteInk:'#46362a' },
    /* ruled line under the name of a county seat */
    seat:{ line:'#8d2f25', alpha:0.85 },
    /* the player's home flag */
    home:{ cloth:'#f0c04a', pole:'#2c1d12', edge:'#e8d6ac' }
  };
})();
