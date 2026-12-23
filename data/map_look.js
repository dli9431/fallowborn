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
    /* dark names on a light halo; the ink is near black, since the weather
       wash lies over the names and lightens them */
    label:{ ink:'#120a05', halo:'#f3e8cb', haloAlpha:0.78, wasteInk:'#46362a' },
    /* ruled line under the name of a county seat */
    seat:{ line:'#8d2f25', alpha:0.85 },
    /* the player's home flag; the double border of the home county takes its
       cloth and pole colors */
    home:{ cloth:'#f0c04a', pole:'#2c1d12', edge:'#e8d6ac' }
  };

  /* The Map detail setting of a player who never chose one, by kind of
     device: 'full' or 'simple'. A phone is any touch or small screen. */
  FBDATA.mapDetail = { desktop:'full', phone:'simple' };

  /* Ground of the tiled map (js/map_paint.js): sea depth, shore lines,
     coast, land texture, relief, rivers and what stands on each terrain. The terrain tints and the ink
     above are shared with it. Distances are in world cells unless named
     as CSS pixels; FB.mapPaint.catalogFaults checks the table. */
  FBDATA.mapGround = {
    schema:1,
    /* water lightens over shallows and darkens toward deep water: shallow
       to open over shallowReach cells from the coast, then to deep between
       deepFrom and deepTo cells, the deep edge moved by up to depthNoise
       cells of slow noise; swell is the brightness spread of the long waves */
    sea:{ shallow:'#7ca8aa', open:'#427082', deep:'#274c63', shallowReach:5, deepFrom:3, deepTo:34,
      depthNoise:12, swell:7 },
    /* pale lines parallel to the coast, at first, first + gap and so on CSS
       pixels out (bend widens each further gap), width CSS pixels wide; each
       line covers strength less fade times its number */
    shore:{ color:'#d6e4d8', lines:3, first:4, gap:4.5, bend:1, width:0.9, strength:0.34, fade:0.09 },
    /* the ink line along the land side of every coast, in CSS pixels */
    coast:{ width:1.2, strength:0.72 },
    /* soften: blend radius between terrains in pairs of cells; patch: the
       brightness spread of large mottled patches; grain: per-pixel speckle */
    land:{ soften:2, patch:24, grain:5 },
    /* height of mountain crests, hill swells and gentle rolling ground;
       slope light (farGain while a cell is under 1.3 CSS pixels, rising to
       gain at 2.6) lifts lit slopes toward light and turns others toward
       shadow; snow covers mountain heights between snowFrom and snowTo; rock
       is the bare stone mixed into mountain ground */
    relief:{ mountains:2.9, hills:1.5, rolling:0.3, gain:0.62, farGain:0.16, light:'#fff8e2', lift:0.46,
      shadow:'#3e3034', shade:0.55, snow:'#faf8f2', snowFrom:1.6, snowTo:2.4, snowStrength:0.7,
      rock:'#b3a89a', rockStrength:0.35 },
    /* woods in forest counties: a darker ground color in patches about patch
       cells across, cover of the county wooded (0 to 1). Trees stand on the
       wooded patches once a cell is treesFrom CSS pixels wide, at least
       spacing CSS pixels apart on average and size CSS pixels in radius, with
       a crown lit toward crownLight, an edge line and a shadow. The realm
       color is laid over them, so they are darker here than on the map */
    woods:{ color:'#5f7a4c', strength:0.4, patch:6, cover:0.5, treesFrom:2.4, spacing:7.5, size:2.5,
      crown:'#2c4a1c', crownLight:'#6d9440', edge:'#0c1408', shadow:0.42 },
    /* sand dunes in desert counties: ridge height, the distance between
       ridges in world cells and how far slow noise bends them */
    dunes:{ height:0.85, period:4.5, bend:3.6 },
    /* firs stand for round trees in woods north of this latitude, and on the
       lower slopes of mountains everywhere (slopes: how much of them) */
    firs:{ north:53, slopes:0.5, crown:'#1c3a2a', crownLight:'#4f7a58' },
    /* farmland: strips about plot world cells long, in patches over cover of
       the land: ploughed, ripe or green as the woods, by strength, with
       furrows of that brightness spread along them. The colors are strong
       because the realm color is laid over them. copse: how many small
       groups of trees hills have */
    fields:{ plough:'#75492a', ripe:'#f8d468', strength:0.62, furrow:34, plot:7, cover:0.66, copse:0.28 },
    /* grass tufts on the steppe; cover and size as for the woods */
    steppe:{ grass:'#4a4312', strength:0.8, cover:0.55, size:2.4 },
    /* pools and reeds in marshes */
    marsh:{ water:'#0a6a9c', reeds:'#26330f', strength:0.9, cover:0.75, size:2.6 },
    /* bare stones and patches of snow (its strength) on the tundra */
    tundra:{ stone:'#4c4b4c', stoneLight:'#a8a7a4', cover:0.5, size:2, snow:0.6 },
    /* river color with a dark edge edgeWidth CSS pixels wide; width scales
       the line, which grows downstream; meander moves the course by up to
       that many cells */
    rivers:{ color:'#62929c', edge:'#263a42', edgeAlpha:0.5, edgeWidth:1.1, width:2, meander:2.5 }
  };
})();
