/* =========================================================================
   Fallowborn — MAP DATA (moddable)
   =========================================================================
   All coordinates are real-world [longitude, latitude] pairs. The engine
   projects them (Mercator) onto the game grid, so you can add or move
   provinces just by looking up a city on any real map.

   - bounds:      the lon/lat window of the playable world
   - land:        separate landmass polygons (flat arrays: lon,lat,...)
   - seas:        polygons CARVED OUT of land (inland seas: Caspian etc.)
   - rivers:      decorative polylines
   - provinces:   seed points; province shapes are generated automatically
                  (every land pixel joins its nearest seed on that landmass
                  — no province drawing needed to mod the map!)
   - realms:      starting realms of 867 AD
   - straits:     extra adjacency across water [provinceId, provinceId]
   - crossingClasses: optional army crossing class by canonical strait key
   - scripted:    dated historical invasions that spawn realms
   See docs/MODDING.md for the full reference.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.bounds = { lonMin: -11, lonMax: 70, latMin: 13, latMax: 66 };

FBDATA.land = [
/* ---- The great mainland: Africa + Europe + Asia in one polygon.
        Traced from Ceuta east along North Africa, around the Levant,
        Anatolia, Black Sea, Aegean, Adriatic, Italy, up western Europe,
        around the Baltic and Scandinavia, closing via map edges. ---- */
[
  -5.3,35.85, -3.0,35.3, -0.6,35.7, 3.1,36.8, 5.1,36.75, 7.8,36.9,
  9.9,37.3, 11.1,36.8, 10.6,36.4, 10.6,35.8, 10.8,34.7, 10.1,33.9,
  11.0,33.5, 13.2,32.9, 15.3,31.6, 17.5,31.1, 19.3,30.3, 20.1,32.1,
  21.7,32.9, 22.6,32.8, 24.0,32.1, 25.5,31.6, 27.2,31.2, 29.9,31.2,
  31.0,31.6, 32.3,31.2, 33.8,31.15, 34.3,31.5, 34.75,32.1, 35.0,32.8,
  35.2,33.3, 35.5,33.9, 35.85,34.45, 35.8,35.5, 36.0,36.2, 35.6,36.6,
  34.6,36.8, 33.6,36.2, 32.8,36.0, 31.5,36.6, 30.7,36.85, 29.5,36.5,
  28.3,36.8, 27.4,37.05, 27.2,37.7, 27.1,38.4, 26.3,38.4, 26.9,39.0,
  26.2,39.4, 26.2,39.95, 27.0,40.35, 28.0,40.35, 29.3,40.45, 29.25,40.9,
  29.4,41.15, 30.5,41.2, 31.8,41.45, 33.4,41.9, 35.15,42.03, 36.3,41.3,
  38.0,40.95, 39.7,41.0, 41.6,41.65, 41.6,42.15, 40.0,43.4, 38.5,44.3,
  37.8,44.7, 36.6,45.2, 35.4,45.0, 34.2,44.5, 33.5,44.55, 32.5,45.2,
  33.0,45.9, 32.5,46.1, 31.5,46.3, 30.7,46.5, 30.3,46.15, 29.7,45.2,
  28.8,44.6, 28.6,44.2, 27.9,43.2, 27.5,42.5, 28.1,41.5, 29.0,41.15,
  28.85,40.97, 27.9,40.97, 26.7,40.4, 26.1,40.6, 25.9,40.85, 24.4,40.9,
  23.9,40.55, 23.3,40.25, 22.9,40.5, 22.6,39.9, 23.0,39.35, 23.3,39.1,
  23.6,38.9, 24.05,38.5, 23.7,37.95, 23.15,37.9, 23.1,37.4, 23.2,36.4,
  22.5,36.55, 22.1,36.9, 21.7,36.8, 21.3,37.3, 21.7,38.25, 22.9,38.05,
  22.4,38.35, 21.8,38.45, 21.1,38.6, 20.75,38.95, 20.2,39.5, 20.0,39.9,
  19.4,40.45, 19.4,41.3, 19.1,42.1, 18.1,42.65, 16.4,43.5, 15.2,44.1,
  14.4,45.3, 13.9,44.8, 13.6,45.15, 13.75,45.65, 12.5,45.45, 12.4,44.9,
  12.3,44.4, 12.6,44.05, 13.5,43.6, 14.7,42.1, 15.9,41.9, 16.2,41.7,
  16.9,41.1, 18.0,40.65, 18.5,40.1, 18.35,39.8, 17.2,40.45, 16.6,40.0,
  16.5,39.7, 17.1,39.1, 16.1,38.2, 15.65,38.05, 15.9,38.7, 15.5,39.5,
  14.95,40.2, 14.75,40.65, 14.25,40.85, 13.6,41.2, 12.2,41.7, 11.8,42.1,
  10.5,42.9, 10.3,43.5, 9.8,44.05, 8.9,44.4, 8.5,44.3, 7.3,43.7,
  6.6,43.15, 5.9,43.1, 5.35,43.3, 4.8,43.35, 4.4,43.45, 3.9,43.5,
  3.0,43.15, 3.05,42.5, 3.2,41.9, 2.15,41.35, 1.1,41.05, 0.7,40.7,
  0.2,40.1, -0.3,39.45, -0.5,38.35, -1.0,37.6, -2.4,36.85, -4.4,36.7,
  -5.35,36.2, -6.3,36.5, -7.0,37.15, -8.9,37.0, -9.0,37.35, -8.8,38.4,
  -9.2,38.65, -9.5,38.75, -9.0,39.5, -8.9,40.15, -8.7,41.15, -8.9,42.2,
  -9.3,42.9, -8.4,43.4, -7.0,43.55, -5.7,43.55, -3.8,43.45, -3.0,43.35,
  -1.6,43.45, -1.3,44.5, -1.1,45.6, -1.15,46.15, -2.1,46.9, -2.2,47.25,
  -3.1,47.55, -4.4,47.8, -4.75,48.35, -3.5,48.75, -2.0,48.65, -1.6,48.65,
  -1.6,49.7, -0.4,49.35, 0.1,49.45, 1.55,50.2, 1.85,50.95, 2.35,51.05,
  3.5,51.4, 4.05,51.95, 4.75,52.95, 5.9,53.3, 6.7,53.45, 8.5,53.55,
  8.7,53.9, 8.1,55.55, 8.2,56.7, 8.6,57.1, 9.6,57.6, 10.6,57.75,
  10.4,56.9, 10.2,56.15, 9.8,55.3, 9.5,55.0, 9.45,54.8, 10.15,54.35,
  11.0,53.95, 12.1,54.1, 13.0,54.35, 13.9,54.05, 14.6,53.8, 15.6,54.2,
  16.9,54.55, 18.65,54.35, 19.4,54.75, 19.9,54.95, 21.1,55.7, 21.0,56.5,
  21.5,57.0, 23.6,56.95, 24.1,57.0, 24.4,57.9, 24.5,58.4, 23.5,58.65,
  24.75,59.45, 26.5,59.45, 28.2,59.45, 30.3,59.9, 28.7,60.7, 26.6,60.4,
  24.95,60.15, 23.0,59.85, 22.3,60.45, 21.8,61.5, 21.6,63.1, 22.5,64.2,
  25.5,65.0, 24.5,65.75, 22.1,65.6, 20.3,63.8, 18.3,62.8, 17.3,62.4,
  17.2,60.7, 18.6,60.2, 18.1,59.3, 17.0,58.9, 16.3,58.6, 16.4,56.7,
  15.6,56.2, 14.2,55.8, 13.8,55.4, 13.0,55.6, 12.7,56.05, 12.85,56.7,
  11.95,57.7, 11.2,58.35, 11.2,59.0, 10.9,59.2, 10.7,59.9, 10.0,59.0,
  9.0,58.6, 8.0,58.15, 5.7,58.95, 5.3,60.4, 5.0,61.5, 6.2,62.5,
  7.7,63.1, 9.5,63.6, 11.5,64.45, 13.0,65.3, 14.0,66.0,
  /* ---- east of 867: Arctic Russia, the steppe frontier, down the map
     edge past the Indus mouth, then west along the Makran coast to
     Hormuz and around Oman to Bab el-Mandeb ---- */
  28.0,66.0, 40.0,66.0, 55.0,66.0, 70.0,66.0,
  70.0,24.4, 68.4,23.9, 67.3,24.7, 66.5,25.2,
  64.6,25.2, 62.3,25.1, 61.0,25.3,
  57.8,25.6, 56.5,26.6,
  57.5,25.0, 58.5,24.0, 59.8,22.5,
  58.0,20.3, 55.5,17.2, 52.5,15.6, 50.0,15.0,
  47.5,14.3, 45.0,13.4, 44.0,13.1, 43.5,12.9,
  43.5,13.0, -11.0,13.0, -11.0,28.3,
  -10.3,29.0, -9.7,30.4, -9.8,31.5, -9.2,32.3, -7.6,33.6, -6.85,34.05,
  -5.9,35.75
],
/* ---- Britain ---- */
[
  -5.6,50.05, -4.6,50.9, -3.9,51.2, -5.1,51.7, -4.4,52.3, -4.7,52.9,
  -4.6,53.3, -3.0,53.45, -3.05,53.9, -2.9,54.05, -3.6,54.5, -3.6,54.9,
  -4.9,54.7, -5.1,55.0, -5.6,55.4, -5.4,56.4, -5.9,57.5, -5.7,58.6,
  -4.4,58.55, -3.1,58.65, -4.0,57.7, -2.1,57.7, -2.1,57.15, -2.8,56.4,
  -3.3,56.05, -2.0,55.75, -1.6,55.0, -0.4,54.3, -0.1,53.6, 0.35,53.1,
  0.2,52.9, 0.9,52.95, 1.7,52.75, 1.75,52.45, 1.6,52.1, 0.7,51.5,
  1.4,51.15, 0.3,50.75, -0.9,50.8, -1.9,50.6, -3.5,50.45, -4.1,50.35
],
/* ---- Ireland ---- */
[
  -6.2,53.35, -6.0,52.95, -6.4,52.3, -7.1,52.1, -8.5,51.6, -9.8,51.5,
  -10.3,52.0, -9.7,52.6, -9.5,53.25, -10.0,53.4, -9.9,54.1, -8.5,54.3,
  -8.4,54.65, -8.3,55.2, -7.4,55.35, -6.0,55.2, -5.9,54.6
],
/* ---- Isle of Man ---- */
[
  -4.82,54.08, -4.69,54.04, -4.58,54.08, -4.48,54.16, -4.38,54.28,
  -4.34,54.40, -4.43,54.43, -4.56,54.36, -4.67,54.27, -4.77,54.17
],
/* ---- Sicily ---- */
[ 15.6,38.25, 13.35,38.15, 12.5,38.0, 12.45,37.8, 13.6,37.25, 15.15,36.95, 15.3,37.5 ],
/* ---- Sardinia ---- */
[ 8.4,40.85, 9.2,41.25, 9.6,40.9, 9.7,40.0, 9.5,39.1, 9.0,38.9, 8.4,38.9, 8.4,39.75, 8.15,40.6 ],
/* ---- Corsica ---- */
[ 9.35,43.0, 9.55,42.1, 9.2,41.35, 8.6,41.55, 8.6,42.35, 9.0,42.65 ],
/* ---- Crete ---- */
[ 23.55,35.3, 24.5,35.4, 25.7,35.35, 26.3,35.2, 25.5,34.95, 24.5,34.95, 23.6,35.1 ],
/* ---- Cyprus ---- */
[ 32.3,35.15, 33.0,35.35, 34.55,35.65, 33.9,35.0, 33.0,34.6, 32.4,34.75 ],
/* ---- Zealand (Denmark) ---- */
[ 11.1,55.65, 11.75,55.95, 12.05,56.0, 12.65,55.6, 12.1,55.15, 11.3,55.2 ],
/* ---- Gotland ---- */
[ 18.1,57.1, 18.35,57.45, 19.0,57.9, 18.8,57.4, 18.3,56.9 ],
/* ---- Mallorca ---- */
[ 2.35,39.55, 3.2,39.85, 3.45,39.7, 3.0,39.3, 2.4,39.45 ],
/* ---- Venice's lagoon barrier islands. One raster-thin landmass just off
        the lagoon-mouth coast vertex (12.5,45.45); it carries no county
        seed, so every pixel falls back to the nearest seed overall —
        Venezia's — and the county gains its island. The curated Venice
        site (data/settlements.js) sits on it. ---- */
[ 12.64,45.44, 12.74,45.40, 12.64,44.92, 12.54,44.96 ]
];

/* Inland seas carved OUT of land polygons */
FBDATA.seas = [
/* Caspian */
[ 48.5,46.9, 51.5,46.8, 53.3,45.5, 53.0,42.0, 53.9,38.5, 53.5,36.9,
  51.9,36.55, 50.2,36.7, 49.0,37.5, 49.2,39.5, 49.5,40.5, 48.4,41.8,
  47.9,43.5, 47.4,45.3 ],
/* Persian Gulf through the Strait of Hormuz */
[ 48.3,30.2, 49.9,30.0, 51.6,29.5, 53.6,28.6, 55.0,27.3, 56.4,26.6,
  57.5,26.0, 56.8,25.1, 55.6,25.6, 54.0,26.0, 52.5,24.6, 51.3,24.6,
  51.9,25.6, 50.8,25.9, 50.2,26.3, 49.8,27.4, 48.6,29.2, 47.9,29.9 ],
/* Red Sea to Bab el-Mandeb */
[ 32.6,29.95, 33.3,28.5, 34.3,27.5, 34.6,28.2, 35.0,29.3, 35.4,28.7,
  35.5,27.5, 36.5,26.0, 37.8,24.5, 39.1,22.3, 40.1,19.8, 41.8,16.0,
  43.4,13.0, 40.4,13.0, 40.0,15.5, 38.5,18.5, 37.0,21.0, 35.5,24.0,
  34.0,26.5, 33.2,27.8, 32.2,29.5 ],
/* Sea of Azov */
[ 34.9,45.9, 35.8,45.4, 36.9,45.4, 38.2,46.3, 39.2,47.2, 37.5,46.9, 35.3,46.2 ],
/* White Sea */
[ 32.0,66.0, 33.5,65.3, 34.8,64.8, 36.2,64.2, 36.8,63.8, 34.5,63.6,
  32.8,64.2, 31.8,65.0 ]
];

/* Decorative rivers: flat [lon,lat,...] polylines */
FBDATA.rivers = [
[ 32.9,24.0, 32.7,25.5, 31.3,27.5, 31.1,29.0, 31.2,30.1, 31.0,31.4 ],            /* Nile */
[ 8.2,48.1, 10.2,48.6, 13.0,48.6, 16.4,48.15, 18.9,47.8, 19.0,46.0, 20.3,45.3,
  22.7,44.7, 25.6,43.9, 28.0,44.4, 29.7,45.2 ],                                   /* Danube */
[ 7.6,47.55, 7.75,48.55, 8.3,50.0, 6.95,50.95, 5.5,51.6, 4.1,51.95 ],            /* Rhine */
[ 4.3,48.3, 3.4,48.6, 2.35,48.85, 1.1,49.4, 0.1,49.45 ],                          /* Seine */
[ 7.7,45.05, 9.7,45.05, 11.6,44.95, 12.4,44.95 ],                                 /* Po */
[ -4.3,42.8, -2.6,42.6, -0.9,41.65, 0.5,41.0, 0.85,40.7 ],                        /* Ebro */
[ 30.5,54.8, 30.9,53.0, 30.5,50.45, 32.5,49.0, 34.0,48.4, 35.0,47.85, 33.4,47.0,
  32.2,46.6, 31.5,46.35 ],                                                        /* Dnieper */
[ 36.0,56.8, 43.0,56.3, 49.1,55.8, 46.0,53.0, 44.5,48.7, 46.0,46.3, 47.6,45.9 ], /* Volga */
[ 38.5,54.0, 39.5,52.0, 40.5,50.0, 39.8,48.0, 39.2,47.3 ],                        /* Don */
[ 27.0,49.5, 28.0,48.4, 29.0,47.6, 30.2,46.3 ],                                   /* Dniester */
[ 41.2,38.1, 43.1,36.3, 44.4,33.9, 45.5,32.5, 47.5,31.0 ],                        /* Tigris */
[ 38.7,38.3, 38.0,36.9, 40.0,35.5, 41.7,34.6, 43.5,33.8, 46.0,31.8, 47.5,31.0 ], /* Euphrates */
[ 4.85,46.8, 4.85,45.75, 4.8,44.1, 4.6,43.5 ]                                     /* Rhone */
];

/* =========================================================================
   PROVINCES — the world of 867 AD, ONE HISTORICAL COUNTY PER PROVINCE
   (~460 counties + wastelands). The county table lives in data/counties.js
   (loaded right after this file) and expands itself into FBDATA.provinces
   as {id, name, x, y, duchy, realm, culture, religion, terrain, dev}
   objects (wasteland rows: {id, name, x, y, wasteland:true, terrain}).
   ========================================================================= */

/* =========================================================================
   DE JURE HIERARCHY of 867 AD: counties → duchies → kingdoms → empires.
   Counties name their duchy (data/counties.js); the rest is derived.
   ========================================================================= */
FBDATA.empires = {
  hispania:{ name:'Hispania' }, francia:{ name:'Francia' },
  italia:{ name:'Italia' }, britannia:{ name:'Britannia' },
  scandinavia:{ name:'Scandinavia' }, carpathia:{ name:'Carpathia' },
  russia:{ name:'Russia' }, byzantium:{ name:'Byzantium' },
  arabia:{ name:'Arabia' }, persia:{ name:'Persia' }, kush:{ name:'Kush' }
};

FBDATA.kingdoms = {
  andalusia:{ name:'Andalusia', empire:'hispania' },
  asturias:{ name:'Asturias', empire:'hispania' },
  navarra:{ name:'Navarra', empire:'hispania' },
  west_francia:{ name:'West Francia', empire:'francia' },
  brittany:{ name:'Brittany', empire:'francia' },
  aquitaine:{ name:'Aquitaine', empire:'francia' },
  burgundy:{ name:'Burgundy', empire:'francia' },
  lotharingia:{ name:'Lotharingia', empire:'francia' },
  east_francia:{ name:'East Francia', empire:'francia' },
  italy:{ name:'Italy', empire:'italia' },
  sicily:{ name:'Sicily', empire:'italia' },
  england:{ name:'England', empire:'britannia' },
  wales:{ name:'Wales', empire:'britannia' },
  alba:{ name:'Alba', empire:'britannia' },
  ireland:{ name:'Ireland', empire:'britannia' },
  norway:{ name:'Norway', empire:'scandinavia' },
  sweden:{ name:'Sweden', empire:'scandinavia' },
  denmark:{ name:'Denmark', empire:'scandinavia' },
  moravia:{ name:'Moravia', empire:'carpathia' },
  bohemia:{ name:'Bohemia', empire:'carpathia' },
  poland:{ name:'Poland', empire:'carpathia' },
  pannonia:{ name:'Pannonia', empire:'carpathia' },
  novgorod:{ name:'Novgorod', empire:'russia' },
  rus:{ name:'Rus', empire:'russia' },
  lithuania:{ name:'Lithuania', empire:'russia' },
  finland:{ name:'Finland', empire:'russia' },
  khazaria:{ name:'Khazaria', empire:'russia' },
  volga:{ name:'Volga', empire:'russia' },
  hellas:{ name:'Hellas', empire:'byzantium' },
  anatolia:{ name:'Anatolia', empire:'byzantium' },
  bulgaria:{ name:'Bulgaria', empire:'byzantium' },
  serbia:{ name:'Serbia', empire:'byzantium' },
  croatia:{ name:'Croatia', empire:'byzantium' },
  armenia:{ name:'Armenia', empire:'byzantium' },
  georgia:{ name:'Georgia', empire:'byzantium' },
  ifriqiya:{ name:'Ifriqiya', empire:'arabia' },
  maghreb:{ name:'Maghreb', empire:'arabia' },
  egypt:{ name:'Egypt', empire:'arabia' },
  syria:{ name:'Syria', empire:'arabia' },
  jazira:{ name:'Jazira', empire:'arabia' },
  iraq:{ name:'Iraq', empire:'arabia' },
  arabia:{ name:'Arabia', empire:'arabia' },
  yemen:{ name:'Yemen', empire:'arabia' },
  oman:{ name:'Oman', empire:'arabia' },
  jibal:{ name:'Jibal', empire:'persia' },
  fars:{ name:'Fars', empire:'persia' },
  khorasan:{ name:'Khorasan', empire:'persia' },
  daylam:{ name:'Daylam', empire:'persia' },
  sindh:{ name:'Sindh', empire:'persia' },
  makuria:{ name:'Makuria', empire:'kush' },
  abyssinia:{ name:'Abyssinia', empire:'kush' }
};

FBDATA.duchies = {
  /* Hispania */
  galicia:{ name:'Galicia', kingdom:'asturias' },
  asturias:{ name:'Asturias', kingdom:'asturias' },
  castilla:{ name:'Castilla', kingdom:'asturias' },
  salamanca:{ name:'Salamanca', kingdom:'asturias' },
  navarra:{ name:'Navarra', kingdom:'navarra' },
  sevilla:{ name:'Sevilla', kingdom:'andalusia' },
  granada:{ name:'Granada', kingdom:'andalusia' },
  toledo:{ name:'Toledo', kingdom:'andalusia' },
  badajoz:{ name:'Badajoz', kingdom:'andalusia' },
  lisboa:{ name:'Lisboa', kingdom:'andalusia' },
  algarve:{ name:'Algarve', kingdom:'andalusia' },
  valencia:{ name:'Valencia', kingdom:'andalusia' },
  tortosa:{ name:'Tortosa', kingdom:'andalusia' },
  zaragoza:{ name:'Zaragoza', kingdom:'andalusia' },
  baleares:{ name:'Baleares', kingdom:'andalusia' },
  barcelona:{ name:'Barcelona', kingdom:'andalusia' },
  /* Francia */
  ile:{ name:'Île-de-France', kingdom:'west_francia' },
  normandy:{ name:'Normandy', kingdom:'west_francia' },
  anjou:{ name:'Anjou', kingdom:'west_francia' },
  blois:{ name:'Blois', kingdom:'west_francia' },
  champagne:{ name:'Champagne', kingdom:'west_francia' },
  vermandois:{ name:'Vermandois', kingdom:'west_francia' },
  flanders:{ name:'Flanders', kingdom:'west_francia' },
  brittany:{ name:'Brittany', kingdom:'brittany' },
  penthievre:{ name:'Penthièvre', kingdom:'brittany' },
  aquitaine:{ name:'Aquitaine', kingdom:'aquitaine' },
  poitou:{ name:'Poitou', kingdom:'aquitaine' },
  toulouse:{ name:'Toulouse', kingdom:'aquitaine' },
  auvergne:{ name:'Auvergne', kingdom:'aquitaine' },
  gascogne:{ name:'Gascogne', kingdom:'aquitaine' },
  narbonne:{ name:'Narbonne', kingdom:'aquitaine' },
  burgundy:{ name:'Burgundy', kingdom:'burgundy' },
  lyonnais:{ name:'Lyonnais', kingdom:'burgundy' },
  provence:{ name:'Provence', kingdom:'burgundy' },
  savoy:{ name:'Savoy', kingdom:'burgundy' },
  lorraine:{ name:'Lorraine', kingdom:'lotharingia' },
  alsace:{ name:'Alsace', kingdom:'lotharingia' },
  luxembourg:{ name:'Luxembourg', kingdom:'lotharingia' },
  frisia:{ name:'Frisia', kingdom:'lotharingia' },
  franconia:{ name:'Franconia', kingdom:'east_francia' },
  swabia:{ name:'Swabia', kingdom:'east_francia' },
  bavaria:{ name:'Bavaria', kingdom:'east_francia' },
  ostmark:{ name:'Ostmark', kingdom:'east_francia' },
  carantania:{ name:'Carantania', kingdom:'east_francia' },
  saxony:{ name:'Saxony', kingdom:'east_francia' },
  thuringia:{ name:'Thuringia', kingdom:'east_francia' },
  rhineland:{ name:'Rhineland', kingdom:'east_francia' },
  /* Italia */
  piedmont:{ name:'Piedmont', kingdom:'italy' },
  lombardy:{ name:'Lombardy', kingdom:'italy' },
  verona:{ name:'Verona', kingdom:'italy' },
  veneto:{ name:'Veneto', kingdom:'italy' },
  friuli:{ name:'Friuli', kingdom:'italy' },
  emilia:{ name:'Emilia', kingdom:'italy' },
  tuscany:{ name:'Tuscany', kingdom:'italy' },
  spoleto:{ name:'Spoleto', kingdom:'italy' },
  roma:{ name:'Roma', kingdom:'italy' },
  benevento:{ name:'Benevento', kingdom:'sicily' },
  apulia:{ name:'Apulia', kingdom:'sicily' },
  calabria:{ name:'Calabria', kingdom:'sicily' },
  sicily:{ name:'Sicily', kingdom:'sicily' },
  sardinia:{ name:'Sardinia', kingdom:'italy' },
  corsica:{ name:'Corsica', kingdom:'italy' },
  /* Britannia */
  wessex:{ name:'Wessex', kingdom:'england' },
  devon:{ name:'Devon', kingdom:'england' },
  kent:{ name:'Kent', kingdom:'england' },
  essex:{ name:'Essex', kingdom:'england' },
  sussex:{ name:'Sussex', kingdom:'england' },
  mercia:{ name:'Mercia', kingdom:'england' },
  hwicce:{ name:'Hwicce', kingdom:'england' },
  east_anglia:{ name:'East Anglia', kingdom:'england' },
  lindsey:{ name:'Lindsey', kingdom:'england' },
  northampton:{ name:'Northampton', kingdom:'england' },
  york:{ name:'York', kingdom:'england' },
  northumbria:{ name:'Northumbria', kingdom:'england' },
  chester:{ name:'Chester', kingdom:'england' },
  gwynedd:{ name:'Gwynedd', kingdom:'wales' },
  deheubarth:{ name:'Deheubarth', kingdom:'wales' },
  glamorgan:{ name:'Glamorgan', kingdom:'wales' },
  alba:{ name:'Alba', kingdom:'alba' },
  moray:{ name:'Moray', kingdom:'alba' },
  lothian:{ name:'Lothian', kingdom:'alba' },
  strathclyde:{ name:'Strathclyde', kingdom:'alba' },
  galloway:{ name:'Galloway', kingdom:'alba' },
  isles:{ name:'The Isles', kingdom:'alba' },
  ulster:{ name:'Ulster', kingdom:'ireland' },
  meath:{ name:'Meath', kingdom:'ireland' },
  leinster:{ name:'Leinster', kingdom:'ireland' },
  connacht:{ name:'Connacht', kingdom:'ireland' },
  munster:{ name:'Munster', kingdom:'ireland' },
  /* Scandinavia */
  agder:{ name:'Agder', kingdom:'norway' },
  vestland:{ name:'Vestland', kingdom:'norway' },
  oppland:{ name:'Oppland', kingdom:'norway' },
  trondelag:{ name:'Trøndelag', kingdom:'norway' },
  svealand:{ name:'Svealand', kingdom:'sweden' },
  gotaland:{ name:'Götaland', kingdom:'sweden' },
  smaland:{ name:'Småland', kingdom:'sweden' },
  gotland:{ name:'Gotland', kingdom:'sweden' },
  norrland:{ name:'Norrland', kingdom:'sweden' },
  jylland:{ name:'Jylland', kingdom:'denmark' },
  sjaelland:{ name:'Sjælland', kingdom:'denmark' },
  scania:{ name:'Skåne', kingdom:'denmark' },
  /* Carpathia */
  moravia:{ name:'Moravia', kingdom:'moravia' },
  slovakia:{ name:'Slovakia', kingdom:'moravia' },
  bohemia:{ name:'Bohemia', kingdom:'bohemia' },
  poland:{ name:'Poland', kingdom:'poland' },
  mazovia:{ name:'Mazovia', kingdom:'poland' },
  krakow:{ name:'Kraków', kingdom:'poland' },
  silesia:{ name:'Silesia', kingdom:'poland' },
  pomerania:{ name:'Pomerania', kingdom:'poland' },
  wendland:{ name:'Wendland', kingdom:'poland' },
  transdanubia:{ name:'Transdanubia', kingdom:'pannonia' },
  syrmia:{ name:'Syrmia', kingdom:'pannonia' },
  transylvania:{ name:'Transylvania', kingdom:'pannonia' },
  /* Russia & the steppe */
  novgorod:{ name:'Novgorod', kingdom:'novgorod' },
  rostov:{ name:'Rostov', kingdom:'novgorod' },
  beloozero:{ name:'Beloozero', kingdom:'novgorod' },
  smolensk:{ name:'Smolensk', kingdom:'novgorod' },
  kiev:{ name:'Kiev', kingdom:'rus' },
  chernigov:{ name:'Chernigov', kingdom:'rus' },
  polotsk:{ name:'Polotsk', kingdom:'rus' },
  turov:{ name:'Turov', kingdom:'rus' },
  volhynia:{ name:'Volhynia', kingdom:'rus' },
  etelkoz:{ name:'Etelköz', kingdom:'rus' },
  prussia:{ name:'Prussia', kingdom:'lithuania' },
  samogitia:{ name:'Samogitia', kingdom:'lithuania' },
  lithuania:{ name:'Lithuania', kingdom:'lithuania' },
  latvia:{ name:'Latvia', kingdom:'lithuania' },
  estonia:{ name:'Estonia', kingdom:'lithuania' },
  finland:{ name:'Finland', kingdom:'finland' },
  karelia:{ name:'Karelia', kingdom:'finland' },
  savo:{ name:'Savo', kingdom:'finland' },
  itel:{ name:'Itil', kingdom:'khazaria' },
  sarkel:{ name:'Sarkel', kingdom:'khazaria' },
  tmutarakan:{ name:'Tmutarakan', kingdom:'khazaria' },
  samandar:{ name:'Samandar', kingdom:'khazaria' },
  cherson:{ name:'Cherson', kingdom:'khazaria' },
  bulgar:{ name:'Bolghar', kingdom:'volga' },
  /* Byzantium & the Balkans */
  thrace:{ name:'Thrace', kingdom:'hellas' },
  macedonia:{ name:'Macedonia', kingdom:'hellas' },
  thessaly:{ name:'Thessaly', kingdom:'hellas' },
  hellas:{ name:'Hellas', kingdom:'hellas' },
  peloponnese:{ name:'Peloponnese', kingdom:'hellas' },
  epirus:{ name:'Epirus', kingdom:'hellas' },
  crete:{ name:'Crete', kingdom:'hellas' },
  bithynia:{ name:'Bithynia', kingdom:'anatolia' },
  opsikion:{ name:'Opsikion', kingdom:'anatolia' },
  thrakesion:{ name:'Thrakesion', kingdom:'anatolia' },
  kibyrrhaiot:{ name:'Kibyrrhaiot', kingdom:'anatolia' },
  lykaonia:{ name:'Lykaonia', kingdom:'anatolia' },
  cappadocia:{ name:'Cappadocia', kingdom:'anatolia' },
  armeniac:{ name:'Armeniac', kingdom:'anatolia' },
  chaldia:{ name:'Chaldia', kingdom:'anatolia' },
  paphlagonia:{ name:'Paphlagonia', kingdom:'anatolia' },
  cilicia:{ name:'Cilicia', kingdom:'anatolia' },
  cyprus:{ name:'Cyprus', kingdom:'anatolia' },
  moesia:{ name:'Moesia', kingdom:'bulgaria' },
  thrace_bulg:{ name:'Sredets', kingdom:'bulgaria' },
  skopje:{ name:'Skopje', kingdom:'bulgaria' },
  rascia:{ name:'Raška', kingdom:'serbia' },
  zeta:{ name:'Zeta', kingdom:'serbia' },
  bosnia:{ name:'Bosnia', kingdom:'serbia' },
  croatia:{ name:'Croatia', kingdom:'croatia' },
  slavonia:{ name:'Slavonia', kingdom:'croatia' },
  vaspurakan:{ name:'Vaspurakan', kingdom:'armenia' },
  ani:{ name:'Ani', kingdom:'armenia' },
  ararat:{ name:'Ararat', kingdom:'armenia' },
  kartli:{ name:'Kartli', kingdom:'georgia' },
  abkhazia:{ name:'Abkhazia', kingdom:'georgia' },
  alania:{ name:'Alania', kingdom:'georgia' },
  /* Arabia & Africa */
  tunis:{ name:'Tunis', kingdom:'ifriqiya' },
  tripoli:{ name:'Tripoli', kingdom:'ifriqiya' },
  barqa:{ name:'Barqa', kingdom:'ifriqiya' },
  fes:{ name:'Fes', kingdom:'maghreb' },
  tlemcen:{ name:'Tlemcen', kingdom:'maghreb' },
  tahert:{ name:'Tahert', kingdom:'maghreb' },
  algiers:{ name:'Algiers', kingdom:'maghreb' },
  oran:{ name:'Oran', kingdom:'maghreb' },
  morocco:{ name:'Morocco', kingdom:'maghreb' },
  sous:{ name:'Sous', kingdom:'maghreb' },
  sijilmasa:{ name:'Sijilmasa', kingdom:'maghreb' },
  delta:{ name:'The Delta', kingdom:'egypt' },
  cairo:{ name:'Cairo', kingdom:'egypt' },
  fayyum:{ name:'Fayyum', kingdom:'egypt' },
  upper_egypt:{ name:'Upper Egypt', kingdom:'egypt' },
  damascus:{ name:'Damascus', kingdom:'syria' },
  aleppo:{ name:'Aleppo', kingdom:'syria' },
  antioch:{ name:'Antioch', kingdom:'syria' },
  jerusalem:{ name:'Jerusalem', kingdom:'syria' },
  jordan:{ name:'Jordan', kingdom:'syria' },
  mosul:{ name:'Mosul', kingdom:'jazira' },
  diyarbakir:{ name:'Diyarbakır', kingdom:'jazira' },
  edessa:{ name:'Edessa', kingdom:'jazira' },
  baghdad:{ name:'Baghdad', kingdom:'iraq' },
  kufa:{ name:'Kufa', kingdom:'iraq' },
  basra:{ name:'Basra', kingdom:'iraq' },
  hejaz:{ name:'Hejaz', kingdom:'arabia' },
  najd:{ name:'Najd', kingdom:'arabia' },
  bahrain:{ name:'Bahrayn', kingdom:'arabia' },
  sanaa:{ name:'Sanaa', kingdom:'yemen' },
  aden:{ name:'Aden', kingdom:'yemen' },
  hadhramaut:{ name:'Hadhramaut', kingdom:'yemen' },
  oman:{ name:'Oman', kingdom:'oman' },
  /* Persia */
  rayy:{ name:'Rayy', kingdom:'jibal' },
  hamadan:{ name:'Hamadan', kingdom:'jibal' },
  isfahan:{ name:'Isfahan', kingdom:'jibal' },
  azerbaijan:{ name:'Azerbaijan', kingdom:'jibal' },
  fars:{ name:'Fars', kingdom:'fars' },
  kerman:{ name:'Kerman', kingdom:'fars' },
  merv:{ name:'Merv', kingdom:'khorasan' },
  nishapur:{ name:'Nishapur', kingdom:'khorasan' },
  herat:{ name:'Herat', kingdom:'khorasan' },
  balkh:{ name:'Balkh', kingdom:'khorasan' },
  sistan:{ name:'Sistan', kingdom:'khorasan' },
  transoxiana:{ name:'Transoxiana', kingdom:'khorasan' },
  kabul:{ name:'Kabul', kingdom:'khorasan' },
  zabulistan:{ name:'Zabulistan', kingdom:'khorasan' },
  tabaristan:{ name:'Tabaristan', kingdom:'daylam' },
  gilan:{ name:'Gilan', kingdom:'daylam' },
  makran:{ name:'Makran', kingdom:'sindh' },
  sindh:{ name:'Sindh', kingdom:'sindh' },
  /* Kush */
  makuria:{ name:'Makuria', kingdom:'makuria' },
  alodia:{ name:'Alodia', kingdom:'makuria' },
  axum:{ name:'Axum', kingdom:'abyssinia' },
  amhara:{ name:'Amhara', kingdom:'abyssinia' }
};

/* =========================================================================
   REALMS of 867 AD  {id, name, color, capital, aggression 0..2, rank, liege}
   rank: 1 count, 2 duke (petty king, chief, doge, emir…), 3 king, 4 emperor.
   liege: realm id this realm answers to; omit for sovereign realms.
   Only realms above the county level are authored here — dukes and counts
   inside a realm are generated by the engine at world creation.
   ========================================================================= */
FBDATA.realms = [
/* ---- Francia ---- */
{id:'west_francia', name:'West Francia', color:'#4f7fd0', capital:'paris', aggression:1, rank:3},
{id:'aquitaine', name:'Aquitaine', color:'#4f9fd0', capital:'bordeaux', aggression:0, rank:3, liege:'west_francia'},
{id:'brittany', name:'Brittany', color:'#a8a8b8', capital:'rennes', aggression:0, rank:3},
{id:'lotharingia', name:'Lotharingia', color:'#b08bd0', capital:'aachen', aggression:0, rank:3},
{id:'east_francia', name:'East Francia', color:'#6f7d8c', capital:'regensburg', aggression:1, rank:3},
/* ---- Italia ---- */
{id:'italy', name:'Carolingian Italy', color:'#7fae5f', capital:'pavia', aggression:1, rank:4},
{id:'burgundy', name:'Burgundy', color:'#9fbf5f', capital:'vienne', aggression:0, rank:3, liege:'italy'},
{id:'papacy', name:'The Papacy', color:'#e8e0b0', capital:'roma', aggression:0, rank:3},
{id:'benevento', name:'Benevento', color:'#c98f4a', capital:'benevento', aggression:1, rank:2},
{id:'venice', name:'Venice', color:'#2f8f8f', capital:'venezia', aggression:0, rank:2, liege:'byzantium'},
{id:'sardinia', name:'Sardinian Judgedoms', color:'#8fae7f', capital:'cagliari', aggression:0, rank:2},
/* ---- Iberia ---- */
{id:'asturias', name:'Asturias', color:'#e0e4ee', capital:'oviedo', aggression:1, rank:3},
{id:'navarra', name:'Pamplona', color:'#c04070', capital:'pamplona', aggression:0, rank:3},
{id:'cordoba', name:'Emirate of Córdoba', color:'#3f9f5f', capital:'cordoba', aggression:1, rank:3},
/* ---- Britain & Ireland ---- */
{id:'wessex', name:'Wessex', color:'#d0a03f', capital:'winchester', aggression:1, rank:3},
{id:'mercia', name:'Mercia', color:'#3f6fa0', capital:'tamworth', aggression:1, rank:3},
{id:'east_anglia', name:'East Anglia', color:'#d0d84f', capital:'norwich', aggression:0, rank:3},
{id:'northumbria', name:'Northumbria', color:'#a07850', capital:'bamburgh', aggression:0, rank:2},
{id:'york', name:'Kingdom of Jórvík', color:'#8c3a3a', capital:'york', aggression:2, rank:3},
{id:'gwynedd', name:'Gwynedd', color:'#cf6f4f', capital:'gwynedd', aggression:0, rank:3},
{id:'alba', name:'Alba', color:'#5f5fc0', capital:'scone', aggression:1, rank:3},
{id:'strathclyde', name:'Strathclyde', color:'#7f5f9f', capital:'dumbarton', aggression:0, rank:2},
{id:'isles', name:'Kingdom of the Isles', color:'#4f7f9f', capital:'man', aggression:1, rank:2},
{id:'ulaid', name:'Ulaid', color:'#d08f4f', capital:'ulaid', aggression:0, rank:2},
{id:'connacht', name:'Connacht', color:'#9fbf4f', capital:'galway', aggression:0, rank:2},
{id:'leinster', name:'Leinster', color:'#5f9f6f', capital:'kilkenny', aggression:0, rank:2},
{id:'munster', name:'Munster', color:'#3f7f5f', capital:'cashel', aggression:0, rank:2},
{id:'dublin', name:'Norse Dublin', color:'#4fb0d0', capital:'dublin', aggression:2, rank:2},
/* ---- Scandinavia ---- */
{id:'denmark', name:'Denmark', color:'#c03f5f', capital:'hedeby', aggression:2, rank:3},
{id:'sweden', name:'Sweden', color:'#e8d84f', capital:'uppsala', aggression:1, rank:3},
{id:'geats', name:'Geats', color:'#b8b03f', capital:'skara', aggression:1, rank:2},
{id:'vestfold', name:'Vestfold', color:'#7fa8d8', capital:'tonsberg', aggression:2, rank:2},
{id:'trondelag', name:'Trøndelag', color:'#5f88b8', capital:'trondheim', aggression:1, rank:2},
/* ---- Eastern Europe ---- */
{id:'moravia', name:'Great Moravia', color:'#6f4fa0', capital:'veligrad', aggression:1, rank:3},
{id:'bohemia', name:'Bohemia', color:'#af5f2f', capital:'praha', aggression:1, rank:2, liege:'moravia'},
{id:'polans', name:'Polans', color:'#d87f9f', capital:'gniezno', aggression:1, rank:2},
{id:'vistulans', name:'Vistulans', color:'#c86f8f', capital:'krakow', aggression:1, rank:2},
{id:'pomerania', name:'Pomeranians', color:'#b85f7f', capital:'gdansk', aggression:1, rank:2},
{id:'wends', name:'Wends', color:'#7f4f6f', capital:'mecklenburg', aggression:1, rank:2},
{id:'pannonia', name:'Pannonia', color:'#8f9f7f', capital:'szekesfehervar', aggression:0, rank:2, liege:'east_francia'},
{id:'prussia', name:'Old Prussians', color:'#6f6f4f', capital:'sambia', aggression:0, rank:2},
{id:'lithuania', name:'Lithuanians', color:'#8f6f2f', capital:'vilnius', aggression:1, rank:2},
{id:'livonia', name:'Livonians', color:'#7f5f3f', capital:'riga', aggression:0, rank:2},
{id:'finland', name:'Suomi', color:'#9fb8c8', capital:'turku', aggression:0, rank:2},
{id:'karelia', name:'Karelians', color:'#8fa8b8', capital:'kexholm', aggression:0, rank:2},
{id:'rus_novgorod', name:'Novgorod Rus', color:'#d06f2f', capital:'novgorod', aggression:2, rank:3},
{id:'rus_kiev', name:'Kievan Rus', color:'#c05f1f', capital:'kiev', aggression:2, rank:3},
{id:'polotsk', name:'Polotsk', color:'#a06f4f', capital:'polotsk', aggression:1, rank:2},
{id:'turov', name:'Turov', color:'#907f5f', capital:'turov', aggression:0, rank:2},
{id:'chernigov', name:'Chernigov', color:'#b07f3f', capital:'chernigov', aggression:1, rank:2},
{id:'volhynia', name:'Volhynia', color:'#9f6f5f', capital:'volodymyr', aggression:0, rank:2},
{id:'magyars', name:'Magyars', color:'#d05f3f', capital:'etelkoz', aggression:2, rank:3},
/* ---- Balkans & Caucasus ---- */
{id:'bulgaria', name:'Bulgaria', color:'#5f9f3f', capital:'pliska', aggression:2, rank:3},
{id:'serbia', name:'Serbia', color:'#7f6fbf', capital:'ras', aggression:0, rank:2},
{id:'croatia', name:'Croatia', color:'#4f9fbf', capital:'split', aggression:0, rank:2},
{id:'georgia', name:'Abkhazia-Kartli', color:'#cf4f8f', capital:'kutaisi', aggression:0, rank:3},
{id:'alania', name:'Alania', color:'#a08f5f', capital:'magas', aggression:0, rank:2},
{id:'byzantium', name:'Byzantine Empire', color:'#a04fb0', capital:'constantinople', aggression:1, rank:4},
{id:'khazaria', name:'Khazar Khaganate', color:'#8f7f4f', capital:'atil', aggression:1, rank:3},
{id:'volga_bulgaria', name:'Volga Bulgaria', color:'#7f6f3f', capital:'bolghar', aggression:1, rank:2},
/* ---- Islam & Africa ---- */
{id:'abbasid', name:'Abbasid Caliphate', color:'#4a4a52', capital:'baghdad', aggression:1, rank:4},
{id:'tahirids', name:'Tahirid Khorasan', color:'#6a6a72', capital:'nishapur', aggression:1, rank:3, liege:'abbasid'},
{id:'aghlabids', name:'Aghlabids', color:'#b8b04f', capital:'kairouan', aggression:1, rank:3, liege:'abbasid'},
{id:'armenia', name:'Bagratid Armenia', color:'#e09f6f', capital:'dvin', aggression:0, rank:3, liege:'abbasid'},
{id:'saffarids', name:'Saffarids', color:'#d0b03f', capital:'zaranj', aggression:2, rank:3},
{id:'kabul_shahi', name:'Kabul Shahi', color:'#aa6f4f', capital:'kabul', aggression:0, rank:2},
{id:'habbarids', name:'Habbarid Sindh', color:'#6f8f3f', capital:'mansura', aggression:0, rank:2},
{id:'makran', name:'Emirate of Makran', color:'#9f8f5f', capital:'tiz', aggression:0, rank:2},
{id:'tabaristan', name:'Tabaristan', color:'#5f8f6f', capital:'amol', aggression:0, rank:2},
{id:'yemen', name:'Ziyadid Yemen', color:'#9f8f6f', capital:'sanaa', aggression:0, rank:2, liege:'abbasid'},
{id:'oman', name:'Imamate of Oman', color:'#6f9f8f', capital:'muscat', aggression:0, rank:2},
{id:'idrisids', name:'Idrisids', color:'#2f6f4f', capital:'fes', aggression:0, rank:2},
{id:'rustamids', name:'Rustamids', color:'#6fae8f', capital:'tahert', aggression:0, rank:2},
{id:'barghawata', name:'Barghawata', color:'#8fae4f', capital:'sale', aggression:0, rank:2},
{id:'sijilmasa', name:'Sijilmasa', color:'#c9b06f', capital:'sijilmasa', aggression:0, rank:2},
{id:'makuria', name:'Makuria', color:'#6fcfcf', capital:'dongola', aggression:0, rank:3},
{id:'abyssinia', name:'Abyssinia', color:'#4f9f9f', capital:'axum', aggression:0, rank:3},
{id:'crete', name:'Emirate of Crete', color:'#5fbf8f', capital:'candia', aggression:1, rank:2}
];

/* Ordered personality pool for generated AI rulers. Runtime mods may replace
   the complete list, but every id must resolve in FBDATA.traits. */
FBDATA.rulerTraits = [
  'ambitious', 'content', 'greedy', 'generous', 'cruel', 'kind',
  'deceitful', 'honest', 'proud', 'humble', 'zealous', 'cynical',
  'wrathful', 'patient'
];

/* Extra adjacency across water: [countyId, countyId] */
FBDATA.straits = [
['canterbury','boulogne'], ['dorset','caen'], ['lewes','rouen'],
['hedeby','roskilde'], ['roskilde','lund'], ['roskilde','lubeck'],
['messina','reggio'], ['palermo','tunis'], ['malaga','tangier'],
['silves','tangier'], ['constantinople','nicaea'], ['candia','athens'],
['nicosia','antioch'], ['cagliari','pisa'], ['ajaccio','lucca'],
['ajaccio','nice'], ['mallorca','valencia'], ['dublin','gwynedd'],
['man','dublin'], ['man','whithorn'],
['whithorn','ulaid'], ['visby','birka'], ['visby','riga'],
['scarborough','arhus'], ['tonsberg','arhus'], ['cherson','sinope'],
['zeila','aden'], ['sohar','hormuz'], ['muscat','tiz']
];

/* Army-only water-crossing class, keyed by the canonical (sorted) county
   pair. The public straits format remains two-element arrays for mods and
   compatibility callers. */
FBDATA.crossingClasses = {
  'boulogne|canterbury':'narrow',
  'caen|dorset':'coastal',
  'lewes|rouen':'coastal',
  'hedeby|roskilde':'coastal',
  'lund|roskilde':'narrow',
  'lubeck|roskilde':'coastal',
  'messina|reggio':'narrow',
  'palermo|tunis':'open',
  'malaga|tangier':'narrow',
  'silves|tangier':'coastal',
  'constantinople|nicaea':'narrow',
  'athens|candia':'open',
  'antioch|nicosia':'open',
  'cagliari|pisa':'open',
  'ajaccio|lucca':'coastal',
  'ajaccio|nice':'coastal',
  'mallorca|valencia':'open',
  'dublin|gwynedd':'coastal',
  'dublin|man':'coastal',
  'man|whithorn':'narrow',
  'ulaid|whithorn':'narrow',
  'birka|visby':'coastal',
  'riga|visby':'open',
  'arhus|scarborough':'open',
  'arhus|tonsberg':'coastal',
  'cherson|sinope':'open',
  'aden|zeila':'narrow',
  'hormuz|sohar':'coastal',
  'muscat|tiz':'open'
};

/* Dated historical shocks. type 'conquest': newRealm (same shape as a
   realm, or null) spawns at that date before seizing the target counties. */
FBDATA.scripted = [
{ year:869, type:'conquest', realm:'abbasid', newRealm:{id:'tulunids', name:'Tulunid Egypt', color:'#8f9f3f', capital:'fustat', aggression:1, rank:3},
  targets:['fustat','alexandria','rosetta','fayyum','asyut','luxor','aswan','barqa'],
  news:'Ahmad ibn Tulun, governor of Egypt, casts off Baghdad’s yoke. Egypt is his.' },
{ year:895, type:'conquest', realm:'magyars', newRealm:null,
  targets:['szekesfehervar','moson','sirmium','osijek','wien','linz'],
  news:'The Magyar horde crosses the Carpathians! Pannonia burns beneath their hooves.' },
{ year:878, type:'conquest', realm:'york', newRealm:null,
  targets:['nottingham','derby','leicester','lincoln','stamford','norwich','ipswich','cambridge'],
  news:'The Great Heathen Army sweeps over the English kingdoms.' },
{ year:870, type:'conquest', realm:'saffarids', newRealm:null,
  targets:['kabul','bamiyan'],
  news:'Ya’qub the Coppersmith storms the Kabul valley; the Shahi king flees his throne.' }
];

/* Player rank titles by religion group (index = tier 0..7) */
FBDATA.titles = {
  christian: ['Serf','Freeholder','Gentry','Baron','Count','Duke','King','Emperor'],
  christian_f: ['Serf','Freeholder','Gentlewoman','Baroness','Countess','Duchess','Queen','Empress'],
  muslim: ['Fellah','Freeman','Sayyid','Sheikh','Emir','Grand Emir','Sultan','Great Sultan'],
  muslim_f: ['Fellaha','Freewoman','Sayyida','Sheikha','Emira','Grand Emira','Sultana','Great Sultana'],
  pagan: ['Thrall','Karl','Huscarl','Hersir','Jarl','High Chief','King','High King'],
  pagan_f: ['Thrall','Karl','Shieldmaiden','Lady','Jarl','High Chief','Queen','High Queen'],
  jewish: ['Serf','Freeholder','Gentry','Elder','Bek','Great Bek','Khagan','Khagan'],
  jewish_f: ['Serf','Freeholder','Gentlewoman','Elder','Begum','Great Begum','Khatun','Khatun']
};

/* Demesne buildings (tier 3+; one of each PER SETTLEMENT of a province,
   raised via the "Raise a building…" deed) — modders welcome.
   cost: gold (a visiting master mason discounts it; each further copy of the
   same building in the same county costs ×balance.buildingRepeatCostGrowth) ·
   siting: devMin, coastal, terrains (county gates), homeOnly, maxCounty,
   maxDemesne · ongoing: tax, piety & upkeep per season, levy men · one-time
   on completion: dev, pop (popular opinion), prestige. A completed `dev`
   effect saves its actual applied amount for exact demolition reversal.
   state.buildings[pid] holds
   { s: settlement index, id, devGranted?, ruined? } entries. The 'walls' id is the
   settlement-scoped fortification record described by FBDATA.forts below;
   fortifications have their own construction, maintenance, garrison, map,
   movement, and siege rules.
   War keys: levy (untrained foot, mustered with the host), retinue
   (professional men-at-arms — few, hard to kill), archers (bowmen) —
   all three join the host's composition at muster (see docs/designs/war.md). */
/* Every building declares a role (see FB.BUILDING_ROLES in
   js/fortifications.js): the engine checks roles, never building ids, so a
   regional building is data. aiBuildOrder ranks what AI rulers raise first
   (absent = never AI-built); settlementDraw weights a settlement's share of
   county population growth. */
FBDATA.buildings = {
  mill:    { role:'milling', aiBuildOrder:8, settlementDraw:true, name:'Watermill', icon:'⚙', cost:40, tax:2, dev:1, populationCapacity:0.05, requiresTech:'undershot_watermill',
    desc:'Grinds the valley’s grain for a fee.' },
  granary: { role:'food_store', aiBuildOrder:12, name:'Granary', icon:'🌾', cost:40, upkeep:1, maxDemesne:1, populationFamineProtection:0.35, requiresTech:'warehouses',
    desc:'Grain laid up against the hungry years.' },
  bridge:  { role:'crossing', aiBuildOrder:13, settlementDraw:true, name:'Stone Bridge', icon:'🌉', cost:50, upkeep:1, dev:1, pop:10, migrationAttraction:1, requiresTech:'stone_bridgebuilding',
    desc:'Trade crosses where the ford once drowned it.' },
  walls:   { role:'fortification', name:'Fortification', icon:'🏰', maxCounty:1, fort:true,
    desc:'A county strongpoint that blocks hostile passage until its defenses are breached.' },
  market:  { role:'marketplace', aiBuildOrder:10, settlementDraw:true, name:'Market Square', icon:'⚖', cost:60, devMin:4, tax:3, dev:1, migrationAttraction:2, requiresTech:'urban_markets',
    desc:'Tolls, stalls, and strangers’ silver.' },
  temple:  { role:'worship', aiBuildOrder:14, name:'Great {temple}', icon:'🛐', cost:70, upkeep:1, piety:2, pop:5, populationCrisisProtection:0.10, communityFaithPressure:0.12, requiresTech:'lime_mortar',
    desc:'Stone raised toward heaven — and remembered on earth.' },
  harbor:  { role:'port', aiBuildOrder:11, settlementDraw:true, name:'Harbor', icon:'⚓', cost:80, coastal:true, tax:4, dev:1, populationCapacity:0.03, migrationAttraction:2, requiresTech:'harbor_works',
    desc:'Every tide brings someone who owes you a toll.' },
  library: { role:'scholarship', aiBuildOrder:15, name:{ default:'Library', muslim:'House of Wisdom' }, icon:'📚', cost:80, upkeep:1, devMin:4, research:1, requiresTech:'paper_scholarship',
    desc:'Shelves of knowledge — and the people who argue over it. (+1 national research per season)' },
  keep:    { role:'stronghold', aiBuildOrder:16, name:'Stone Keep', icon:'🏰', cost:100, upkeep:2, devMin:5, levy:60, retinue:20, prestige:10, requiresTech:'stone_castles',
    desc:'The last argument of a lord — and the first thing raiders see. (+60 levy, +20 men-at-arms)' },
  barracks:{ role:'garrison', aiBuildOrder:17, name:'Barracks', icon:'🛡', cost:120, upkeep:3, devMin:6, retinue:40, requiresTech:'martial_drill',
    desc:'A drill-yard and paid men who fight for wages, not for forty days. (+40 men-at-arms)' },
  archery_butts: { role:'training', name:'Archery Butts', icon:'🏹', cost:70, upkeep:1, archers:50, requiresTech:'crossbows',
    desc:'Every village lad at the marks of a Sunday, by law and by habit. (+50 archers)' },
  university: { role:'scholarship', aiBuildOrder:2, name:{ default:'University', muslim:'Madrasa and College' }, icon:'🎓', cost:180, upkeep:3, devMin:7, maxDemesne:1, research:2, prestige:10, pop:5, migrationAttraction:2, requiresTech:'universities',
    desc:'A corporate community of masters and scholars granting recognized degrees. (+2 national research per season)' },
  cathedral: { role:'worship', aiBuildOrder:1, name:{ default:'Cathedral', muslim:'Great Friday Mosque', pagan:'Grand Sanctuary' }, icon:'⛪', cost:240, upkeep:3, devMin:7, maxCounty:1, piety:4, prestige:15, pop:10, dev:1, populationCrisisProtection:0.15, communityFaithPressure:0.20, requiresTech:'ribbed_vaulting',
    desc:'Soaring vaults and stained glass raised to God — a monumental beacon across the land.' },
  guildhall: { role:'civic', aiBuildOrder:3, name:{ default:'Civic Guildhall', italian:'Palazzo Comunale' }, icon:'🏛', cost:120, upkeep:2, devMin:5, maxCounty:1, tax:4, dev:1, migrationAttraction:1, retinue:15, requiresTech:'guild_charters',
    desc:'The sworn council hall of civic magistrates, guilds, and urban defense. (+15 men-at-arms)' },
  arsenal: { role:'shipyard', aiBuildOrder:4, name:'Naval Arsenal', icon:'⚓', cost:140, upkeep:3, coastal:true, devMin:5, maxCounty:1, tax:5, dev:1, retinue:20, requiresTech:'dry_docks',
    desc:'Enclosed basins, roperies, and slips for outfitting warships and armed merchantmen. (+20 men-at-arms)' },
  foundry: { role:'industry', aiBuildOrder:5, name:'Foundry and Forge Works', icon:'🔥', cost:130, upkeep:2, devMin:6, maxCounty:1, tax:3, retinue:30, requiresTech:'blast_furnace',
    desc:'Water-driven bellows and heavy finery hearths working molten iron and bronze. (+30 men-at-arms)' },
  windmill: { role:'milling', aiBuildOrder:9, name:'Post Windmill', icon:'🌬', cost:45, maxCounty:2, tax:2, dev:1, populationCapacity:0.05, requiresTech:'windmill',
    desc:'A timber mill rotating with the breeze to grind grain on ridges and open plains.' },
  hospital: { role:'care', aiBuildOrder:7, name:{ default:'Endowed Hospital', muslim:'Bimaristan' }, icon:'🏥', cost:90, upkeep:2, devMin:5, maxCounty:1, piety:1, pop:5, populationCrisisProtection:0.10, populationFamineProtection:0.05, requiresTech:'hospitals',
    desc:'Endowed wards and herbal dispensaries tending the sick, poor, and plague-stricken.' },
  exchange: { role:'banking', aiBuildOrder:6, name:{ default:'Merchant Exchange', muslim:'Caravan Bourse' }, icon:'💰', cost:160, upkeep:1, devMin:6, maxCounty:1, tax:6, dev:1, migrationAttraction:3, requiresTech:'bills_of_exchange',
    desc:'A bustling bourse where distant traders balance bills of exchange and settle international coin.' }
};

/* County strongpoints reuse the settlement-scoped `walls` building id but
   advance through four sequential tiers. Cost is paid when work begins;
   seasons are ninety days. `work` is the annual AI construction currency,
   not a player-facing price. Requirements are all-of lists. */
FBDATA.fortLevels = {
  1:{ name:'Ringwork', requiresTech:['ringworks'], cost:120, seasons:2,
    upkeep:2, garrison:40, siegeDelay:1, defense:0.05, prestige:10, work:60 },
  2:{ name:'Towered Stronghold', requiresTech:['castle_towers'], cost:220,
    seasons:3, upkeep:4, garrison:80, siegeDelay:2, defense:0.10,
    prestige:25, work:120 },
  3:{ name:'Stone Castle', requiresTech:['stone_castles'], cost:400,
    seasons:5, upkeep:8, garrison:140, siegeDelay:3, defense:0.15,
    prestige:60, work:220 },
  4:{ name:'Concentric Fortress',
    requiresTech:['concentric_defenses','fortified_gates'], cost:750,
    seasons:8, upkeep:14, garrison:220, siegeDelay:4, defense:0.20,
    prestige:150, work:400 }
};
FBDATA.forts = {
  buildingId:'walls',
  levels:FBDATA.fortLevels,
  baseSiegeSteps:3,
  garrisonStrengthRatio:3,
  seasonalAttritionRate:0.15,
  campaignStrengthLoss:0.05,
  holyWarDaysPerLevel:90,
  legacyLevel:3,
  legacyUpkeep:1,
  legacyGraceSeasons:4,
  aiWorksCap:400
};

/* Household holdings (tiers 0-2; bought with gold via the "Better the
   household…" deed) — the commoner's way of playing tall. Holdings live in
   player.holdings and PERSIST across generations: property passes to heirs.
   cost: gold · gates: tierMin/tierMax, professions, req (holding id),
   eventOnly (not shown in the purchase picker) ·
   fx keys (summed by FB.holdingBonus): gold/prestige/piety (per season),
   battle (added to 'battle' odds), edu (children learn faster),
   health (lower yearly mortality). */
FBDATA.holdings = {
  /* earned through the Old Custom landmark chain, never bought */
  common_rights: { name:'Rights of Common', icon:'🌲', eventOnly:true, tierMax:2,
    desc:'Heritable pasture, fuel, and water rights recorded for the household.', fx:{ gold:0.75, health:0.002 } },
  /* any household */
  hearth_garden: { name:'Hearth Garden', icon:'🌿', cost:10, tierMax:2,
    desc:'Herbs and onions by the door — fewer coins to the market, fewer fevers in the house.', fx:{ gold:0.5, health:0.004 } },
  house_shrine:  { name:{ default:'Household Shrine', muslim:'Prayer Niche' }, icon:'📿', cost:20, tierMax:2,
    desc:'A corner kept holy. The household prays, and is seen to.', fx:{ piety:1 } },
  letters:       { name:'Letters in the Family', icon:'📖', cost:30, tierMax:2,
    desc:'Someone under this roof can read — and the children learn young.', fx:{ edu:0.08 } },
  /* the land */
  orchard:    { name:'Orchard', icon:'🌳', cost:30, tierMax:2, careerRoles:['labor'], eventOnly:true,
    desc:'Trees bear fruit long after their planter is gone.', fx:{ gold:1 } },
  press:      { name:{ default:'Cider Press', muslim:'Oil Press' }, icon:'🏺', cost:60, tierMax:2, careerRoles:['labor'], req:'orchard', eventOnly:true,
    desc:'The fruit is good; what the fruit becomes is better.', fx:{ gold:2 } },
  /* the bench */
  fine_tools: { name:'Fine Tools', icon:'🛠', cost:25, tierMax:2, careerRoles:['craft'],
    desc:'Good steel in skilled hands.', fx:{ gold:1 } },
  workshop:   { name:'A Shop of Your Own', icon:'⚒', cost:80, tierMax:2, careerRoles:['craft'], req:'fine_tools', eventOnly:true,
    desc:'Your name over your own door.', fx:{ gold:2.5 } },
  famed_mark: { name:'A Famed Mark', icon:'🏅', cost:150, tierMax:2, careerRoles:['craft'], req:'fine_tools',
    desc:'Buyers ask for your mark by name.', fx:{ gold:3, prestige:1 } },
  /* the road */
  pack_mule:  { name:'Pack Mule', icon:'🐴', cost:20, tierMax:2, careerRoles:['trading'],
    desc:'Stubborn, surefooted, profitable.', fx:{ gold:1.5 } },
  stall:      { name:'Market Stall', icon:'⛺', cost:60, tierMax:2, careerRoles:['trading'], req:'pack_mule', eventOnly:true,
    desc:'A fixed place in the market square.', fx:{ gold:2.5 } },
  trade_house:{ name:'Trading House', icon:'🏛', cost:150, tierMax:2, careerRoles:['trading'], req:'stall', eventOnly:true,
    desc:'Ledgers, agents, and a name that opens doors.', fx:{ gold:4, prestige:1 } },
  /* the sword */
  good_mail:  { name:'A Hauberk That Fits', icon:'🛡', cost:30, tierMax:2, careerRoles:['arms'],
    desc:'Dead men earn no wages.', fx:{ battle:0.04 } },
  warhorse:   { name:'Warhorse', icon:'🐎', cost:80, tierMax:2, careerRoles:['arms'], req:'good_mail', pledge:false,
    desc:'Half a knight is the horse.', fx:{ battle:0.06, prestige:0.5 } }
};

/* Items — exact objects kept in the shared family armory. `unique:false`
   definitions are repeatable ordinary gear with Plain / Well-made /
   Masterwork instances; qualityFx is added once or twice above the Plain fx.
   Legacy and mod definitions default to unique, one-handed objects.
   slot: head|neck|body|waist|feet|hand|ring · grip: 2 reserves both hands ·
   ageMin gates equipping · eventOnly excludes random stock and spoils ·
   treasure is the applicability scope of a unique object: only a city inside
   it sells or auctions it, and only finds inside it turn it up ·
   art is a deterministic procedural recipe. */
FBDATA.items = {
  /* repeatable ordinary gear */
  keen_seax:       { name:'Keen Seax', icon:'🔪', rarity:'common', value:20,
    unique:false, slot:'hand', ageMin:12, fx:{ mar:1 }, qualityFx:{ mar:1 },
    art:{ kind:'seax', metals:['#bfc7c9','#d5d9d4'], grips:['#5a351d','#2e2118'] },
    desc:'A fighting knife of honest steel.' },
  silver_ring:     { name:'Silver Ring', icon:'💍', rarity:'common', value:20,
    unique:false, slot:'ring', fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'ring', metals:['#c9ced0','#e0e4df'], gems:['#6d88a8','#8c4f55'] },
    desc:'Small enough to be modest, bright enough to be noticed.' },
  merchant_ledger: { name:'Merchant’s Ledger', icon:'📒', rarity:'common', value:20,
    unique:false, slot:'hand', ageMin:6, fx:{ ste:1 }, qualityFx:{ ste:1 },
    art:{ kind:'book', covers:['#4f301f','#304336'], pages:['#d8c9a5','#c8b68c'] },
    desc:'Every debt in one place — most of them owed to you.' },
  old_grammar:     { name:'Old Grammar', icon:'📕', rarity:'common', value:20,
    unique:false, slot:'hand', ageMin:6, fx:{ lea:1 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#65322d','#543120'], pages:['#d9c89e','#c7b486'] },
    desc:'A battered book in a dead tongue that still has things to say.' },
  book_of_laws:    { name:'Book of Laws', icon:'📘', rarity:'fine', value:30,
    unique:false, eventOnly:true, slot:'hand', ageMin:6,
    fx:{ lea:1 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#263f63','#394f73'], pages:['#d8c9a5','#c8b68c'] },
    desc:'A family author’s ordered account of law, custom, and judgment.' },
  chronicle_of_princes:{ name:'Chronicle of Princes', icon:'📙', rarity:'fine', value:30,
    unique:false, eventOnly:true, slot:'hand', ageMin:6,
    fx:{ lea:1 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#70452e','#8a5736'], pages:['#d8c9a5','#c8b68c'] },
    desc:'A family author’s record of rulers, quarrels, and remembered deeds.' },
  treatise_on_virtue:{ name:'Treatise on Virtue', icon:'📗', rarity:'fine', value:30,
    unique:false, eventOnly:true, slot:'hand', ageMin:6,
    fx:{ lea:1 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#365d45','#497459'], pages:['#d8c9a5','#c8b68c'] },
    desc:'A family author’s argument about conduct, duty, and the good life.' },
  compendium_of_nature:{ name:'Compendium of Nature', icon:'📔', rarity:'fine', value:30,
    unique:false, eventOnly:true, slot:'hand', ageMin:6,
    fx:{ lea:1 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#6c5c2d','#85733a'], pages:['#d8c9a5','#c8b68c'] },
    desc:'A family author’s collection of animals, plants, stones, and wonders.' },
  book_of_remedies:{ name:'Book of Remedies', icon:'📕', rarity:'fine', value:30,
    unique:false, eventOnly:true, slot:'hand', ageMin:6,
    fx:{ lea:1, health:0.001 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#5d3232','#754242'], pages:['#d8c9a5','#c8b68c'] },
    desc:'A family physician’s gathered remedies, regimens, and case notes.' },
  star_tables:{ name:'Star Tables', icon:'🌠', rarity:'fine', value:35,
    unique:false, eventOnly:true, slot:'hand', ageMin:6,
    fx:{ lea:1, ste:1 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#23304f','#31415f'], pages:['#d8c9a5','#c8b68c'] },
    desc:'A family astronomer’s patient tables of the wandering stars.' },
  travel_journal:{ name:'Travel Journal', icon:'🗺', rarity:'fine', value:30,
    unique:false, eventOnly:true, slot:'hand', ageMin:6,
    fx:{ ste:1, dip:1 }, qualityFx:{ ste:1 },
    art:{ kind:'book', covers:['#3f4a2e','#525e3a'], pages:['#d8c9a5','#c8b68c'] },
    desc:'Coasts, customs, and strange tongues, written down on foreign roads.' },
  company_standard:{ name:'Company Standard', icon:'🚩', rarity:'fine', value:40,
    unique:false, eventOnly:true, slot:'hand', grip:2, ageMin:12,
    fx:{ mar:1, prestige:0.5 }, qualityFx:{ mar:1 },
    art:{ kind:'spear', woods:['#6b4a2e','#553a24'], metals:['#b89042','#c9a856'] },
    desc:'A served-out mercenary contract, struck from its pole and carried home.' },
  mail_chausses: { name:'Mail Chausses', icon:'🥾', rarity:'common', value:65,
    unique:false, slot:'feet', ageMin:14, militaryMarket:true,
    requiresTech:'mail_hauberks', yearMin:1200, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    fx:{ battle:0.015 }, qualityFx:{ battle:0.005 },
    art:{ kind:'mail_boots', metals:['#939fa6','#b9c3c9'], leathers:['#422e23','#5b402b'] },
    desc:'Riveted mail leggings with foot coverings, worn over hose and leather shoes by mounted knights.' },
  plate_sabatons: { name:'Plate Sabatons', icon:'🥾', rarity:'common', value:130,
    unique:false, slot:'feet', ageMin:14, militaryMarket:true,
    requiresTech:'plate_armor', yearMin:1400, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    fx:{ battle:0.03 }, qualityFx:{ battle:0.005 },
    art:{ kind:'plate_boots', metals:['#939fa6','#b9c3c9'], leathers:['#422e23','#5b402b'] },
    desc:'Overlapping steel foot defenses over arming shoes, paired with the late-medieval plate harness.' },
  knightly_bascinet: { name:'Knightly Bascinet', icon:'⛑', rarity:'common', value:150,
    unique:false, slot:'head', ageMin:14, militaryMarket:true,
    requiresTech:'plate_armor', yearMin:1400, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    fx:{ battle:0.04 }, qualityFx:{ battle:0.005 },
    art:{ kind:'bascinet', metals:['#939fa6','#b9c3c9'], leathers:['#422e23','#5b402b'] },
    desc:'A visored steel helmet with a mail neck defense, completing a late-medieval knightly harness.' },
  knightly_mail: { name:'Knightly Mail Hauberk', icon:'🛡', rarity:'common', value:110,
    unique:false, slot:'body', ageMin:14, militaryMarket:true,
    requiresTech:'mail_hauberks', yearMin:1200, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    fx:{ battle:0.05 }, qualityFx:{ battle:0.005 },
    art:{ kind:'mail', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'A long riveted mail coat: the principal body defense of medieval western knights.' },
  lamellar_cuirass: { name:'Lamellar Cuirass', icon:'🛡', rarity:'common', value:95,
    unique:false, slot:'body', ageMin:14, militaryMarket:true,
    requiresTech:'scale_lamellar', cultures:['greek', 'armenian', 'georgian', 'persian', 'turkic', 'khazar', 'magyar', 'rus', 'hunnic_451', 'oghuric_476', 'central_steppe_476'],
    fx:{ battle:0.05 }, qualityFx:{ battle:0.005 },
    art:{ kind:'lamellar', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'Small overlapping plates laced together, in the traditions of Byzantine and steppe armorers.' },
  knights_plate: { name:'Knight’s Plate Armor', icon:'🛡', rarity:'common', value:340,
    unique:false, slot:'body', ageMin:14, militaryMarket:true,
    requiresTech:'plate_armor', yearMin:1400, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    fx:{ battle:0.08 }, qualityFx:{ battle:0.01 },
    art:{ kind:'plate', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'An articulated steel harness in the western European tradition, worn over padding with mail at the gaps. The helmet and armored footwear are equipped separately.' },
  mail_coif: { name:'Mail Coif', icon:'⛑', rarity:'common', value:55,
    unique:false, slot:'head', ageMin:14, militaryMarket:true,
    requiresTech:'mail_hauberks', yearMin:1200, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    fx:{ battle:0.02 }, qualityFx:{ battle:0.005 },
    art:{ kind:'coif', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'A hood of linked iron rings protecting the neck and head of a western knight.' },
  knightly_lance: { name:'Knightly Lance', icon:'⚔', rarity:'common', value:70,
    unique:false, slot:'hand', ageMin:14, militaryMarket:true,
    requiresTech:'cavalry_lances', yearMin:1050, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    fx:{ mar:1, battle:0.03 }, qualityFx:{ battle:0.005 },
    art:{ kind:'spear', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'A stout lance intended for the couched charge of western mounted knights.' },
  steppe_bow: { name:'Steppe Composite Bow', icon:'🏹', rarity:'common', value:75,
    unique:false, slot:'hand', ageMin:14, militaryMarket:true,
    requiresTech:'composite_bow', cultures:['turkic', 'khazar', 'magyar', 'persian', 'hunnic_451', 'oghuric_476', 'central_steppe_476'],
    fx:{ mar:1, battle:0.05 }, qualityFx:{ battle:0.01 },
    art:{ kind:'bow', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'Horn, wood, and sinew form the compact recurved bow of the steppe and Iranian mounted archer.', grip:2 },
  crucible_sword: { name:'Crucible-steel Sword', icon:'⚔', rarity:'common', value:125,
    unique:false, slot:'hand', ageMin:14, militaryMarket:true,
    requiresTech:'crucible_steel', cultures:['persian', 'arabic', 'turkic'],
    fx:{ mar:1, battle:0.025 }, qualityFx:{ battle:0.005 },
    art:{ kind:'sword', metals:['#939fa6','#b9c3c9'], woods:['#68482b'], grips:['#422e23'] },
    desc:'A straight sword forged from crucible steel in the Iranian and Islamic metalworking traditions.' },
  pattern_welded_sword: { name:'Pattern-welded Sword', icon:'⚔', rarity:'common', value:120,
    unique:false, slot:'hand', ageMin:14, militaryMarket:true,
    requiresTech:'pattern_welding', cultures:['norse','frankish','german','english','gothic'],
    fx:{ mar:1, battle:0.02 }, qualityFx:{ battle:0.005 },
    art:{ kind:'sword', metals:['#939fa6','#b9c3c9'], grips:['#422e23'] },
    desc:'Twisted iron and steel bars form a patterned blade in the early-medieval northern European tradition.' },
  padded_jack:     { name:'Padded Jack', icon:'🧥', rarity:'common', value:25,
    unique:false, slot:'body', ageMin:12, fx:{ battle:0.02 }, qualityFx:{ battle:0.005 },
    art:{ kind:'jack', cloths:['#76664a','#53624b','#6b4c3f'], threads:['#b49a69','#9a835b'] },
    desc:'Layered linen stuffed with tow — humble armor that has turned many a tired blade.' },
  nasal_helm:      { name:'Nasal Helm', icon:'⛑', rarity:'common', value:25,
    artEras:{ late_antique:{ kind:'ridgeHelm' } },
    unique:false, slot:'head', ageMin:12, fx:{ battle:0.02 }, qualityFx:{ battle:0.005 },
    art:{ kind:'helm', metals:['#777d7c','#9aa09d'], trims:['#4c3425','#7a5d33'] },
    desc:'An iron cap and a long guard over the nose.' },
  devotional_pendant:{ name:'Devotional Pendant', icon:'📿', rarity:'common', value:18,
    unique:false, slot:'neck', fx:{ piety:0.5 }, qualityFx:{ piety:0.5 },
    art:{ kind:'pendant', metals:['#b89042','#c3c6c1'], cords:['#4a3021','#6b4930'] },
    desc:'A small holy sign worn close to the heart.' },
  leather_belt:    { name:'Leather Belt', icon:'➰', rarity:'common', value:12,
    unique:false, slot:'waist', fx:{}, qualityFx:{ ste:1 },
    art:{ kind:'belt', leathers:['#4f301f','#6b4226','#3a2a20'], metals:['#9b8250','#b3a16d'] },
    desc:'Stout leather, an honest buckle, and somewhere for every little necessity.' },
  turnshoe_boots:  { name:'Turnshoe Boots', icon:'🥾', rarity:'common', value:12,
    unique:false, slot:'feet', fx:{ health:0.001 }, qualityFx:{ health:0.001 },
    art:{ kind:'boots', leathers:['#3f2a20','#5a3826','#2d2520'] },
    desc:'Soft leather turned seam-inward, kind to feet that know long roads.' },
  ash_spear:       { name:'Ash Spear', icon:'🔱', rarity:'common', value:20,
    unique:false, slot:'hand', grip:2, ageMin:12, fx:{ mar:1, battle:0.03 },
    qualityFx:{ battle:0.01 },
    art:{ kind:'spear', woods:['#8a663d','#68482b'], metals:['#aeb6b6','#d0d4d0'] },
    desc:'A long ash shaft, an iron leaf, and room enough to keep death back.' },
  broad_sword:     { name:'Broad Sword', icon:'⚔', rarity:'common', value:35,
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.01 },
    qualityFx:{ battle:0.005 },
    art:{ kind:'sword', metals:['#b9c1c2','#d6dad5'], grips:['#4a2e22','#272020'] },
    desc:'A double-edged sword made for the close press of a shield wall.' },
  round_shield:    { name:'Round Shield', icon:'🛡', rarity:'common', value:25,
    unique:false, slot:'hand', ageMin:12, fx:{ battle:0.02 }, qualityFx:{ battle:0.005 },
    art:{ kind:'shield', woods:['#6e4430','#385064','#70423f'], metals:['#929998','#b9b8aa'] },
    desc:'Boards, hide, and an iron boss between the bearer and harm.' },
  bearded_axe:     { name:'Bearded Axe', icon:'🪓', rarity:'common', value:22,
    unique:false, slot:'hand', ageMin:12, fx:{ mar:1, battle:0.01 }, qualityFx:{ battle:0.005 },
    art:{ kind:'axe', woods:['#7a5531','#5d3d24'], metals:['#b4bcbc','#cdd1cb'] },
    desc:'A hooked blade that pulls shields aside and arguments to a close.' },
  quarterstaff:    { name:'Quarterstaff', icon:'🎋', rarity:'common', value:8,
    unique:false, slot:'hand', grip:2, ageMin:8, fx:{ mar:1 }, qualityFx:{ mar:1 },
    art:{ kind:'staff', woods:['#8a663d','#6b4a2b'] },
    desc:'Six feet of seasoned oak. Masters of it are rarer than swordsmen, and cheaper.' },
  reaping_sickle:  { name:'Reaping Sickle', icon:'⚒', rarity:'common', value:8,
    unique:false, slot:'hand', ageMin:8, fx:{ ste:1 }, qualityFx:{ ste:1 },
    art:{ kind:'sickle', woods:['#76502d','#5b3c23'], metals:['#9da4a1','#bdc1ba'] },
    desc:'A short iron crescent for harvest days, sharpened whenever the lord’s acres come due.' },
  irrigation_spade:{ name:'Irrigation Spade', icon:'⛏', rarity:'common', value:9,
    unique:false, slot:'hand', grip:2, ageMin:10, fx:{ ste:1 }, qualityFx:{ ste:1 },
    art:{ kind:'spade', woods:['#775332','#604128'], metals:['#858b88','#a6aaa4'] },
    desc:'A narrow spade for opening channels, clearing silt, and turning stubborn earth.' },
  shepherds_crook: { name:'Shepherd’s Crook', icon:'🎋', rarity:'common', value:7,
    unique:false, slot:'hand', grip:2, ageMin:6, fx:{ ste:1 }, qualityFx:{ ste:1 },
    art:{ kind:'crook', woods:['#8b673e','#6d4c2d'] },
    desc:'A hooked staff for sheep, cattle, and the long walk between pasture and fold.' },
  woodland_billhook:{ name:'Woodland Billhook', icon:'⚒', rarity:'common', value:10,
    unique:false, slot:'hand', grip:2, ageMin:10, fx:{ mar:1 }, qualityFx:{ ste:1 },
    art:{ kind:'billhook', woods:['#74502f','#563921'], metals:['#8f9693','#b5bab3'] },
    desc:'A pole blade for coppice, deadwood, hedges, and every woodland turn owed.' },
  boat_hook:       { name:'Boat Hook', icon:'⚓', rarity:'common', value:9,
    unique:false, slot:'hand', grip:2, ageMin:10, fx:{ mar:1 }, qualityFx:{ ste:1 },
    art:{ kind:'hook', woods:['#775231','#5b3d25'], metals:['#8f9694','#b9bdb7'] },
    desc:'A long pole and iron hook for landing boats, shifting cargo, and working a rough shore.' },
  hand_quern:      { name:'Hand Quern', icon:'⚙', rarity:'common', value:10,
    unique:false, slot:'hand', grip:2, ageMin:8, fx:{ ste:1 }, qualityFx:{ ste:1 },
    art:{ kind:'quern', stones:['#77736a','#918b7d','#68665f'], woods:['#68462a'] },
    desc:'Two fitted stones and a wooden handle, small enough to grind beyond the manor mill.' },
  oven_peel:       { name:'Oven Peel', icon:'🍞', rarity:'common', value:6,
    unique:false, slot:'hand', grip:2, ageMin:8, fx:{ health:0.001 }, qualityFx:{ health:0.001 },
    art:{ kind:'peel', woods:['#8a6238','#6d492b'] },
    desc:'A broad wooden paddle for the common oven, blackened where the loaves meet the heat.' },
  tally_stick:     { name:'Tally Stick', icon:'✎', rarity:'common', value:5,
    unique:false, slot:'hand', ageMin:6, fx:{ ste:1 }, qualityFx:{ ste:1 },
    art:{ kind:'tally', woods:['#a47a45','#825c35'] },
    desc:'Notches remember workdays, rent, and dues when a spoken reckoning might not.' },
  gathering_basket:{ name:'Gathering Basket', icon:'❧', rarity:'common', value:6,
    unique:false, slot:'hand', ageMin:6, fx:{ lea:1 }, qualityFx:{ lea:1 },
    art:{ kind:'basket', woods:['#9a713d','#76522e','#b0874c'] },
    desc:'Split withies woven for gleaned grain, woodland forage, and whatever the household may keep.' },
  hunting_bow:     { name:'Hunting Bow', icon:'🏹', rarity:'common', value:24,
    unique:false, slot:'hand', grip:2, ageMin:10, fx:{ mar:1, battle:0.01 }, qualityFx:{ battle:0.01 },
    art:{ kind:'bow', woods:['#7c5a33','#5e3f24'], trims:['#c9bd9a','#a89a76'] },
    desc:'Feeds the pot in peace and feathers a charge in war.' },
  pilgrims_staff:  { name:'Pilgrim’s Staff', icon:'🎋', rarity:'common', value:10,
    unique:false, slot:'hand', grip:2, ageMin:6, fx:{ piety:0.5, health:0.001 }, qualityFx:{ piety:0.5 },
    art:{ kind:'staff', woods:['#8f6c40','#71522f'] },
    desc:'The road is long; lean on something.' },
  money_coffer:    { name:'Money Coffer', icon:'🧰', rarity:'common', value:16,
    unique:false, slot:'hand', ageMin:6, fx:{ ste:1 }, qualityFx:{ ste:1 },
    art:{ kind:'chest', woods:['#5a3a24'], metals:['#8f7a4e'] },
    desc:'A locked box keeps the coin and the count honest.' },
  psalter:         { name:'Psalter', icon:'📖', rarity:'common', value:22,
    unique:false, slot:'hand', ageMin:6, fx:{ piety:0.5 }, qualityFx:{ piety:0.5 },
    art:{ kind:'book', covers:['#4a3a5e','#3c4a58'], pages:['#ddd0a8','#cbbd92'] },
    desc:'A hundred and fifty songs against the dark, thumbed soft at the edges.' },
  war_hammer:      { name:'War Hammer', icon:'🔨', rarity:'fine', value:45,
    yearMin:1350, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    unique:false, slot:'hand', ageMin:14, fx:{ mar:1, battle:0.02 }, qualityFx:{ battle:0.01 },
    art:{ kind:'axe', woods:['#6b4a2b'], metals:['#9aa2a2','#7d8484'] },
    desc:'Mail turns a blade. It does not turn this.' },
  falchion:        { name:'Falchion', icon:'🗡', rarity:'fine', value:50,
    yearMin:1200, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    unique:false, slot:'hand', ageMin:14, fx:{ mar:2, battle:0.01 }, qualityFx:{ mar:1 },
    art:{ kind:'sword', metals:['#c3caca','#dde1db'], grips:['#3c2a1e','#241a14'] },
    desc:'A single edge, heavy toward the point — a butcher’s honesty in a knight’s hand.' },
  kite_shield:     { name:'Kite Shield', icon:'🛡', rarity:'fine', value:45,
    yearMin:975, yearMax:1250, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse', 'greek', 'rus', 'slavic', 'armenian', 'georgian'],
    unique:false, slot:'hand', ageMin:12, fx:{ battle:0.03 }, qualityFx:{ battle:0.01 },
    art:{ kind:'shield', woods:['#4a5a6e','#6e4430'], metals:['#9aa2a2','#c0bfb0'] },
    desc:'Long enough to guard shin as well as shoulder, from horse or on foot.' },
  herbal:          { name:'A Well-Thumbed Herbal', icon:'🌿', rarity:'fine', value:40,
    unique:false, slot:'hand', ageMin:6, fx:{ lea:1, health:0.002 }, qualityFx:{ lea:1 },
    art:{ kind:'book', covers:['#3d5a3a','#4e6b41'], pages:['#ddd0a8','#cbbd92'] },
    desc:'Which leaf feeds, which leaf kills, and which leaf merely tastes of regret.' },
  book_of_hours:   { name:'Book of Hours', icon:'🕯', rarity:'fine', value:55,
    yearMin:1240, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'],
    madeIn:[{ applicability:{ religionGroups:['christian'] } }],
    unique:false, slot:'hand', ageMin:6, fx:{ piety:1 }, qualityFx:{ piety:0.5 },
    art:{ kind:'book', covers:['#5e3a4a','#71455a'], pages:['#e2d5ae','#d2c49a'] },
    desc:'Prayers for every hour, painted in gold licked thin as a saint’s patience.' },
  astrolabe:       { name:'Brass Astrolabe', icon:'🧭', rarity:'famed', value:160,
    madeIn:[
      { applicability:{ cultures:['greek', 'syriac', 'coptic'] } },
      { applicability:{ cultures:['arabic', 'persian', 'andalusi'], yearMin:800 } },
      { applicability:{ cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse'], yearMin:1000 } }
    ],
    unique:false, slot:'hand', ageMin:10, fx:{ lea:2, ste:1 }, qualityFx:{ lea:1 },
    art:{ kind:'pendant', metals:['#c8a04a','#a8843c'] },
    desc:'The heavens reduced to rings and rules — useful for calendars, debts, and voyages.' },
  dane_axe:        { name:'Dane Axe', icon:'🪓', rarity:'famed', value:140,
    yearMin:975, yearMax:1300, cultures:['norse', 'english', 'norman', 'gaelic', 'rus', 'baltic', 'finnic'],
    unique:false, slot:'hand', grip:2, ageMin:14, fx:{ mar:2, battle:0.03 }, qualityFx:{ mar:1, battle:0.01 },
    art:{ kind:'axe', woods:['#5d3d24'], metals:['#c3cbcb','#e0e4de'] },
    desc:'A haft as tall as a man and a blade like a cold moon. Shield walls remember it.' },

  wool_cloak:      { name:'Wool Cloak', icon:'🧣', rarity:'common', value:14,
    unique:false, slot:'cloak', fx:{ health:0.001 }, qualityFx:{ health:0.001 },
    art:{ kind:'pinnedCloak', cloths:['#6e5a40','#585048'], threads:['#8a7a5a'] },
    desc:'Rain runs off good wool. So does gossip, mostly.' },
  mail_hauberk:    { name:'Mail Hauberk', icon:'🛡', rarity:'fine', value:70,
    artEras:{ late_antique:{ kind:'mail', metals:['#7d8484','#a8b0b0'] } },
    unique:false, slot:'body', ageMin:12, fx:{ battle:0.04 }, qualityFx:{ battle:0.01 },
    art:{ kind:'jack', cloths:['#7d8484','#6a7272'], threads:['#a8b0b0'] },
    desc:'Ten thousand rings, each one riveted, each one a small argument against dying.' },
  fur_mantle:      { name:'Fur Mantle', icon:'🧥', rarity:'fine', value:45,
    unique:false, slot:'cloak', fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'furMantle', cloths:['#5e4632','#6e5238'], threads:['#c8b490'] },
    desc:'Warm shoulders read as rich shoulders, and rich shoulders get heard.' },

  kettle_helm:     { name:'Kettle Helm', icon:'⛑', rarity:'fine', value:45,
    yearMin:1175, cultures:['frankish', 'german', 'norman', 'english', 'gaelic', 'brezhon', 'iberian', 'italian', 'lombard', 'occitan', 'basque', 'norse', 'greek', 'slavic'],
    unique:false, slot:'head', ageMin:12, fx:{ battle:0.02 }, qualityFx:{ battle:0.01 },
    art:{ kind:'helm', metals:['#8a9090','#a5aaa7'], trims:['#54402a'] },
    desc:'A wide brim keeps off iron and weather alike.' },
  spangenhelm:     { name:'Spangenhelm', icon:'⛑', rarity:'famed', value:130,
    yearMax:700,
    unique:false, slot:'head', ageMin:12, fx:{ battle:0.03, prestige:0.5 }, qualityFx:{ battle:0.01 },
    art:{ kind:'helm', metals:['#a5aaa7','#c8cdc6'], trims:['#b89042'] },
    desc:'Banded steel in the old imperial style, fit to be recognized across a field.' },

  amber_beads:     { name:'Amber Beads', icon:'📿', rarity:'common', value:15,
    unique:false, slot:'neck', fx:{ dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'pendant', metals:['#b89042'], gems:['#c8862e','#a86a24'], cords:['#4a3021'] },
    desc:'Sunlight, fossilized and strung. People lean in to look.' },
  torc:            { name:'Noble’s Torc', icon:'⭕', rarity:'fine', value:50,
    yearMax:1100,
    unique:false, slot:'neck', fx:{ prestige:1 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'pendant', metals:['#c8a04a','#d8b455'], cords:['#6b4930'] },
    desc:'An open ring of twisted gold — the old sign that a neck answers to no one.' },

  tooled_belt:     { name:'Tooled Belt', icon:'➰', rarity:'fine', value:40,
    unique:false, slot:'waist', fx:{ ste:1 }, qualityFx:{ ste:1 },
    art:{ kind:'belt', leathers:['#5e3a24','#71462a'], metals:['#b3a16d','#c8b678'] },
    desc:'Purse, keys, tallies, knife — a steward’s whole office at one hip.' },
  silk_sash:       { name:'Silk Sash', icon:'🎀', rarity:'famed', value:120,
    madeIn:[
      { applicability:{ cultures:['greek', 'persian', 'syriac', 'coptic'] } },
      { applicability:{ cultures:['arabic'], yearMin:700 } }
    ],
    unique:false, slot:'waist', fx:{ prestige:1, dip:1 }, qualityFx:{ dip:1 },
    art:{ kind:'belt', leathers:['#7d2e3a','#8e3a46'], metals:['#d0aa45'] },
    desc:'Woven farther east than most men will ever travel, and worth the journey.' },

  furlined_boots:  { name:'Fur-lined Boots', icon:'🥾', rarity:'common', value:15,
    unique:false, slot:'feet', fx:{ health:0.002 }, qualityFx:{ health:0.001 },
    art:{ kind:'boots', leathers:['#4a3226','#5e402c'] },
    desc:'Winter kills from the ground up. These argue otherwise.' },
  riding_boots:    { name:'Riding Boots', icon:'👢', rarity:'fine', value:40,
    unique:false, slot:'feet', fx:{ prestige:0.5 }, qualityFx:{ prestige:0.5 },
    art:{ kind:'boots', leathers:['#3a2a20','#2d2118'] },
    desc:'Supple leather boots, plainly made for someone who does not walk to war.' },

  gold_ring:       { name:'Gold Ring', icon:'💍', rarity:'fine', value:55,
    unique:false, slot:'ring', fx:{ dip:1, prestige:0.5 }, qualityFx:{ dip:1 },
    art:{ kind:'ring', metals:['#d1ad47','#e0c060'], gems:['#7b262d','#2f5e83'] },
    desc:'Gold says what a common tongue might stammer.' },

  /* fixed authored heirlooms */
  damascene_blade: { name:'Damascene Blade', icon:'🗡', rarity:'fine', value:60,
    unique:true, slot:'hand', ageMin:14, fx:{ mar:2, battle:0.03 },
    treasure:{ kingdoms:['syria'] },
    art:{ kind:'sword', metals:['#d9ded9'], grips:['#213f4b'], pattern:'watered' },
    desc:'Water-patterned steel from the east. It does not forgive.' },
  signet_ring:     { name:'Signet Ring', icon:'🔏', rarity:'fine', value:60,
    unique:true, slot:'ring', fx:{ dip:2 },
    art:{ kind:'ring', metals:['#d1ad47'], gems:['#7b262d'], seal:true },
    desc:'Wax obeys it; men follow.' },
  physicians_chest:{ name:'Physician’s Chest', icon:'⚗', rarity:'fine', value:55,
    unique:true, slot:'hand', ageMin:10, fx:{ health:0.008 },
    art:{ kind:'chest', woods:['#5a3825'], metals:['#a78b56'], mark:'physic' },
    desc:'Salves, simples, and a small saw you hope stays clean.' },
  jeweled_girdle:  { name:'Jeweled Girdle', icon:'💎', rarity:'fine', value:55,
    unique:true, slot:'waist', fx:{ prestige:1 },
    art:{ kind:'belt', leathers:['#542d35'], metals:['#d0aa45'], gems:['#2f7f78','#9d3848'] },
    desc:'Wealth worn where everyone must see it.' },
  lockpicks:       { name:'Thieves’ Picks', icon:'🗝', rarity:'fine', value:50,
    unique:true, slot:'hand', ageMin:10, fx:{ int:2 },
    art:{ kind:'picks', metals:['#aeb5af'], wraps:['#342620'] },
    desc:'They open more than doors.' },
  hero_sword:      { name:'Blade with a Name', icon:'⚔', rarity:'famed', value:250,
    unique:true, slot:'hand', ageMin:14, fx:{ mar:3, battle:0.05, prestige:1 },
    art:{ kind:'sword', metals:['#e2e5df'], grips:['#6d2030'], gems:['#d5ad45'], runes:true },
    desc:'Songs already exist about this sword. Now they are about you.' },
  crown_of_old:    { name:'Crown of the Old Empire', icon:'👑', rarity:'famed', value:220,
    unique:true, slot:'head', fx:{ prestige:2, dip:1 },
    art:{ kind:'crown', metals:['#d6b044'], gems:['#8b2635','#285e83','#397348'] },
    desc:'A diadem of an empire nobody remembers — and everybody bows to.' },
  holy_relic:      { name:'Holy Relic', icon:'✨', rarity:'famed', value:180,
    unique:true, slot:'neck', fx:{ piety:2, prestige:1 },
    art:{ kind:'relic', metals:['#d3ae4a','#c8cbc4'], gems:['#7f2735'], glow:true },
    desc:'Holiness beyond question, provenance beyond recovery.' },
  engraved_armilla:{ name:'Engraved Armilla', icon:'💍', rarity:'fine', value:65,
    unique:true, slot:'ring', fx:{ prestige:1, dip:1 },
    art:{ kind:'ring', metals:['#d1ad47'], gems:['#2f5e83'], seal:true },
    desc:'An arm-ring cut with the tallies of some forgotten generosity.' },
  cipher_disk:     { name:'Cipher Disk', icon:'⚙', rarity:'fine', value:60,
    yearMin:1467,
    treasure:{ kingdoms:['italy'] },
    unique:true, slot:'hand', ageMin:10, fx:{ int:2 },
    art:{ kind:'pendant', metals:['#a8843c','#8f7236'] },
    desc:'Brass rings within rings. What it cannot open, it can usually read.' },
  illuminated_codex:{ name:'Illuminated Codex', icon:'📜', rarity:'famed', value:200,
    unique:true, slot:'hand', ageMin:6, fx:{ lea:3, piety:1 },
    art:{ kind:'book', covers:['#5e2e3a'], pages:['#e8dcb2'], gems:['#b89042'] },
    desc:'A generation of monks died inside these margins, and left the light on.' },
  torc_of_old_kings:{ name:'Torc of the Old Kings', icon:'⭕', rarity:'famed', value:190,
    unique:true, slot:'neck', fx:{ prestige:2, dip:1 },
    art:{ kind:'pendant', metals:['#d8b455','#c8a04a'], cords:['#4a3021'] },
    desc:'Buried with one dynasty, dug up by another. Gold keeps no grudges.' },

  /* Legendary and sacred artifacts — unique, eventOnly, and gated by faith,
     culture, and de jure region through the `artifact` field. `site` names the
     counties where the search happens. It lists counties, not titles, because
     some starts draw their de jure titles anew. Each exists once
     per save (state.artifacts), carries a double-edged effect profile, and can
     be permanently lost through the ordinary ownership exits. They never enter
     peddler, loot, auction, or spoil pools. See docs/designs/items.md. */
  excalibur:       { name:'Excalibur', icon:'⚔', rarity:'legendary', value:800,
    unique:true, eventOnly:true, slot:'hand', ageMin:14,
    artifact:{ religionGroups:['christian'], empires:['britannia'], yearMin:540,
      site:{ countyIds:['cornwall','bath','gwynedd'] } },
    fx:{ mar:3, battle:0.05, prestige:2, health:-0.004 },
    art:{ kind:'sword', metals:['#e8ecea'], grips:['#2e4a5e'], gems:['#7fa8c8'], runes:true },
    desc:'The sword the lake gave back once, and will not give back again. It draws battle to its bearer like a candle draws moths.' },
  tyrfing:         { name:'Tyrfing', icon:'🗡', rarity:'legendary', value:700,
    unique:true, eventOnly:true, slot:'hand', ageMin:14,
    artifact:{ religionGroups:['norse_pagan','germanic_pagan'], empires:['scandinavia'],
      site:{ countyIds:['arhus','roskilde'] } },
    fx:{ mar:3, battle:0.06, piety:-2, health:-0.006 },
    art:{ kind:'sword', metals:['#b8bcbc'], grips:['#4a1e1e'], gems:['#8b2635'], runes:true },
    desc:'Forged by dwarves under duress, cursed to drink a life whenever it is drawn. It has never missed.' },
  gungnir:         { name:'Gungnir', icon:'🔱', rarity:'legendary', value:750,
    unique:true, eventOnly:true, slot:'hand', grip:2, ageMin:14,
    artifact:{ religionGroups:['norse_pagan','germanic_pagan'], empires:['scandinavia'],
      site:{ countyIds:['trondheim','bergen'] } },
    fx:{ battle:0.05, mar:2, dip:-1 },
    art:{ kind:'spear', woods:['#3a2c1e'], metals:['#d8dcd8'], runes:true },
    desc:'The Allfather’s spear never misses its mark — and its bearer’s oaths are watched as closely as his throws.' },
  mjolnir_amulet:  { name:'Mjölnir Amulet', icon:'⚡', rarity:'legendary', value:500,
    unique:true, eventOnly:true, slot:'neck',
    artifact:{ religionGroups:['norse_pagan','germanic_pagan'], empires:['scandinavia'],
      site:{ countyIds:['uppsala','viborg'] }, sacred:true },
    fx:{ piety:2, battle:0.02, dip:-1 },
    art:{ kind:'pendant', metals:['#8a9090','#6a7272'], cords:['#3a2c1e'] },
    desc:'Thor’s hammer in iron miniature, heavy with thunder. Priests of the White Christ spit when they see it.' },
  durendal:        { name:'Durendal', icon:'⚔', rarity:'legendary', value:700,
    unique:true, eventOnly:true, slot:'hand', ageMin:14,
    artifact:{ religionGroups:['christian'], empires:['francia'], yearMin:779, sacred:true,
      site:{ countyIds:['cahors','pamplona'] } },
    fx:{ mar:2, battle:0.04, piety:1, gold:-2 },
    art:{ kind:'sword', metals:['#dfe3dd'], grips:['#3a3428'], gems:['#b89042'] },
    desc:'Roland’s sword, relics sealed in its golden hilt. Keeping them housed and honored is not cheap.' },
  zulfiqar:        { name:'Zulfiqar', icon:'🗡', rarity:'legendary', value:800,
    unique:true, eventOnly:true, slot:'hand', ageMin:14,
    artifact:{ religionGroups:['muslim'], kingdoms:['arabia','iraq','jazira','syria'], yearMin:661, sacred:true,
      site:{ countyIds:['kufa','medina'] } },
    fx:{ mar:2, battle:0.04, prestige:2, dip:-1 },
    art:{ kind:'sword', metals:['#e2e6e2'], grips:['#213f4b'], pattern:'watered' },
    desc:'The forked blade given to Ali beneath the Prophet’s own banner. Every jurist has an opinion about whose hand may hold it.' },
  holy_lance:      { name:'The Holy Lance', icon:'⚜', rarity:'legendary', value:900,
    unique:true, eventOnly:true, slot:'neck',
    artifact:{ religionGroups:['christian'], empires:['byzantium'], yearMin:614, sacred:true,
      site:{ countyIds:['constantinople'] } },
    fx:{ piety:3, battle:0.03, dip:-1 },
    art:{ kind:'relic', metals:['#8a9090','#6a7272'], gems:['#7f2735'], glow:true },
    desc:'The iron that pierced the side at Golgotha, bound in gold. Every prelate in Christendom claims the right to guard it.' },
  true_cross_fragment:{ name:'Fragment of the True Cross', icon:'✝', rarity:'legendary', value:800,
    unique:true, eventOnly:true, slot:'neck',
    artifact:{ religionGroups:['christian'], kingdoms:['syria'], yearMin:614, sacred:true,
      site:{ countyIds:['jerusalem'] } },
    fx:{ piety:3, prestige:1, gold:-2 },
    art:{ kind:'relic', woods:['#5a3a24'], metals:['#d3ae4a'], glow:true },
    desc:'A splinter of the wood itself, carried out of Jerusalem’s treasuries. Pilgrims will come, and pilgrims must be fed.' },
  book_of_kells:   { name:'The Book of Kells', icon:'📕', rarity:'legendary', value:600,
    unique:true, eventOnly:true, slot:'hand', ageMin:6,
    artifact:{ religionGroups:['christian'], cultures:['gaelic'], kingdoms:['ireland'], yearMin:800, sacred:true,
      site:{ countyIds:['tara'] } },
    fx:{ lea:3, piety:2, prestige:1, mar:-1 },
    art:{ kind:'book', covers:['#3a5e46'], pages:['#e8dcb2'], gems:['#b89042'] },
    desc:'Columba’s monks poured a whole civilization into these pages. A house that studies them grows wise, and soft.' },
  ring_of_solomon: { name:'The Ring of Solomon', icon:'💍', rarity:'legendary', value:700,
    unique:true, eventOnly:true, slot:'ring',
    artifact:{ religionGroups:['jewish','muslim'], kingdoms:['syria','arabia','iraq'], sacred:true,
      site:{ countyIds:['jerusalem','damascus'] } },
    fx:{ dip:2, lea:2, int:2, piety:-1 },
    art:{ kind:'ring', metals:['#c8b678'], gems:['#2e3a4a'], seal:true },
    desc:'The seal that commanded kings, spirits, and beasts. The devout lower their voices around it — and around you.' },
  derafsh_kaviani: { name:'The Derafsh Kaviani', icon:'🚩', rarity:'legendary', value:750,
    unique:true, eventOnly:true, slot:'hand', grip:2, ageMin:12,
    artifact:{ religionGroups:['zoroastrian'], empires:['persia'], yearMin:636, sacred:true,
      site:{ countyIds:['istakhr','shiraz'] } },
    fx:{ battle:0.03, prestige:2, gold:-2 },
    art:{ kind:'spear', woods:['#4a2e1e'], cloths:['#8b2635','#b89042'], metals:['#c8a04a'] },
    desc:'Kaveh the smith’s apron raised as a banner against a tyrant, and flown by emperors since. Its keepers must keep a court worthy of it.' }
};

/* Named acquisition pools keep content selection in data while the engine
   continues to own grants, exact instances, and deterministic RNG draws. */
FBDATA.itemPools = {
  authoredWorks:[
    'book_of_laws', 'chronicle_of_princes',
    'treatise_on_virtue', 'compendium_of_nature'
  ]
};

/* Plots (the intrigue game) — begun with the "Begin a plot…" deed, woven
   daily by the Scheming focus, sprung as a decision event when power
   reaches `need`. trigger: standard event-trigger conditions gating who may
   attempt it · event: resolution event id (its options must carry the
   {custom:'plot_end'} effect or call an authoritative handler that ends the
   plot). Scheming risks a plot_discovered event. */
FBDATA.plots = {
  ruin_rival: { name:'Bring Down {rival}', icon:'🗡', need:12, event:'plot_ruin_rival',
    trigger:{ hasRole:'rival' },
    desc:'Debts called in, rumors seeded, friends bought away.' },
  tithe_barn: { name:'The Tithe Barn', icon:'🌾', need:8, event:'plot_tithe_barn',
    trigger:{ tierMax:1 },
    desc:'The lord’s stores are full, the nights are long, and hunger keeps no law.' },
  court_whispers: { name:'Whispers at Court', icon:'🎭', need:12, event:'plot_court_whispers',
    trigger:{ tierMin:2, tierMax:4 },
    desc:'Turn the hall against a man in your way and raise your Standing with the lord.' },
  skim_taxes: { name:'Cook the Ledgers', icon:'📜', need:14, event:'plot_skim_taxes',
    trigger:{ tierMin:3, isVassal:true },
    desc:'What the liege’s tax men never see, the liege never misses.' },
  fabricate_claim: { name:'Fabricate a County Claim', icon:'📜', need:14, event:'plot_fabricate_claim',
    trigger:{ tierMin:3 }, target:'border_county_without_dejure',
    desc:'Buy witnesses and copy charters for a county claim. Landed barons may target their own count; county rulers may target neighboring counties.' },
  feudal_obligation: { name:'Bend the Feudal Obligation', icon:'⚖', need:12,
    event:'plot_feudal_obligation',
    trigger:{ tierMin:3, tierMax:5, isVassal:true },
    target:'current_liege_obligation',
    desc:'Turn service rolls and aid tallies into leverage before the estates.' },
  guild_monopoly: { name:'Unpick a Guild Monopoly', icon:'📜', need:11,
    event:'plot_guild_monopoly', trigger:{ custom:'plot_has_guild_monopoly' },
    target:'active_guild_monopoly',
    desc:'Find whose purse the exclusive charter truly serves, then choose what truth is worth.' },
  council_counter: { name:'Counter-Scheme at Council', icon:'🗝', need:14,
    event:'plot_council_counter',
    trigger:{ tierMin:6, custom:'council_has_schemer' },
    target:'council_schemer',
    desc:'Trace a dangerous councillor’s letters before the ordinary crisis breaks.' },
  diplomatic_correspondence: { name:'Intercept Diplomatic Letters', icon:'✉',
    need:13, event:'plot_diplomatic_correspondence',
    trigger:{ tierMin:4 }, target:'diplomatic_correspondence',
    desc:'Steal, preserve, or forge the letters that bind a neighboring court.' },
  rival_claimant: { name:'Discredit a Political Rival', icon:'🗡', need:13,
    event:'plot_rival_claimant',
    trigger:{ tierMin:2, hasRole:'rival' }, target:'political_rival',
    desc:'Turn a real feud against your rival’s claim, office, Council seat, or royal connection.' },
  locked_chest: { name:'The Locked Chest', icon:'🗝', need:10, event:'plot_locked_chest',
    trigger:{ tierMax:2 },
    desc:'A wealthy house, a careless steward, and a chest that sings when tapped.' },
  widow_veil: { name:'A Quiet Grave', icon:'🕯', need:16, event:'plot_spouse_end',
    trigger:{ married:true },
    desc:'Foxglove in the stew, a loose stair, a hunting mishap — and mourning clothes that fit you well.' }
};

/* Currency presentation only. All authored and saved economic values remain
   game gold; js/i18n.js validates and formats this display definition after
   runtime mods have applied. */
FBDATA.currency = {
  id: 'gold',
  label: 'Gold',
  icon: '💰',
  smallestPerGold: 1,
  units: [
    {
      id: 'gold',
      value: 1,
      symbol: 'gold',
      singular: 'gold',
      plural: 'gold',
      position: 'after',
      space: true
    }
  ],
  showZeroMinor: false,
  maxUnits: 1
};

/* Game balance knobs — modders welcome */
FBDATA.balance = {
  revoltArmedSupport:-50,
  revoltConcessionGold:180, revoltNegotiationGold:120, revoltSuppressionGold:150,
  revoltGoldShare:0.20, revoltPrestigeShare:0.10,
  /* ----- Revolts and descent: armed revolt timing and odds -----
     js/rebellions.js reads these through FB.balanceFor (docs/MODDING.md,
     Revolts and descent as data). The commons uprising's own keys follow;
     revoltCooldownDays (720) and commonsUprisingCooldownDays (1080) are
     separate on purpose. */
  revoltDiscoverySupport:-20, revoltRecoverySupport:-10,
  revoltWarningDays:90, revoltActiveDays:180, revoltCooldownDays:720,
  revoltScanDays:30, revoltResponseDelayDays:30, revoltSiegePulseDays:30,
  revoltSeveritySupport:-20, revoltSeverityStep:20, revoltSeverityPenalty:0.05,
  revoltNegotiationBase:0.30, revoltNegotiationDiplomacy:0.04, revoltNegotiationCap:0.9,
  revoltSuppressionBase:0.65, revoltChanceFloor:0.1,
  revoltSuppressionSupport:-20, revoltSuppressionFailedSupport:-30,
  revoltAiExpenseDays:360, revoltAiConcessionExpenseFactor:1.5, revoltAiExpenseMaxDays:3600,
  revoltIndependentRank:1, revoltIndependentMultiCountyRank:2, revoltIndependentAggression:0.5,
  /* ----- end revolts and descent balance ----- */
  commonsUprisingMaxCounties:3,
  commonsUprisingSpreadDays:30,
  commonsUprisingLocalNegotiationDays:30,
  commonsUprisingWarningDays:90,
  commonsUprisingCooldownDays:1080,
  commonsUprisingSupportThreshold:-20,
  commonsUprisingRecoverySupport:-10,
  commonsUprisingMinReduction:0.25,
  commonsUprisingFullReductionSupport:-100,
  startYear: 867, startSeason: 0, startAge: 16,
  freedomCost: 250, freedomSpouseFactor: 0.50,
  freedomDescendantFactor: 0.25, freedomRelativeFactor: 0.50,
  landPlotCost: 120, landPlotYield: 1,
  serfAdvocacyStanding:40, serfAdvocacyBonus:10,
  serfNeighborConsequenceDays:90,
  serfTenureTransitionCooldown:360, serfCommutedDutyGold:3,
  serfFlightFriendChance:0.65, serfFlightRivalChance:0.35,
  serfFlightUnaccompaniedChance:0.50,
  serfFlightFamilyMemberPenalty:0.05, serfFlightMinimumChance:0.10,
  landConsolidationBonus: 0.10, landPlotMaxSettlement: 5,
  manorPlotRequirement: 5, manorPrestige: 150,
  rankElevationGoldByTier: [0,0,200,500,800,1500,3000,6000],
  rankElevationPrestigeByTier: [0,0,100,250,400,600,1000,1500],
  rankElevationPietyByTier: [0,0,0,0,0,0,300,600],
  baronyPrestige: 400, baronyOpinion: 60,
  countyPrestige: 400, countyOpinion: 65, // prestige, and Standing with the ruler, that a county petition needs
  baronyPetitionDays: 360, countyPetitionDays: 1440, // wait before the next petition of that kind
  /* Family herds (js/rise_herds.js). The animals are in data/economy.js. */
  herdSaleShare: 0.75, // share of the market price paid for animals sold
  /* Sworn followers (js/rise_followers.js). Loyalty runs from 0 to 100. */
  followerStart: 50, followerUpkeep: 0.25, // loyalty of a first follower; gold for each one's food each season
  followerDrift: 2, followerUnpaid: 15, followerLeadSkill: 6, // loyalty lost each season, and more unfed; skill that neither helps nor hurts
  followerLeave: 25, // below this loyalty some leave each season, up to half of them
  followerVictory: 6, followerDefeat: 8, followerBattleGain: 2, followerRaidGain: 3,
  followerConversion: 15, followerCourt: 8, followerFloor: 10, // a change of religion never takes loyalty below the floor
  followerGiftMost: 20, followerGiftFade: 2, // goodwill from gifts, and how much is forgotten each season
  followerGrief: 25, followerStay: 5, // loyalty lost when the head changes; followers an heir needs where a path gives no number
  settlementFoundingSeasons: 4,
  /* Place names by ruling culture (js/place_names.js). Years of unbroken rule
     before the ruling culture's name replaces a county's name, and the shorter
     wait when the county's main culture uses the same group of names; then how
     many counties each day checks. */
  placeNameTakeoverYears: 25, placeNameSharedYears: 5, placeNameChecksPerDay: 2,
  /* Local life as data (docs/MODDING.md). Yearly county support
     (js/modifiers.js), settlement households (js/localfolk.js) and each
     settlement's weight in its county market (js/market.js). */
  countySupportYearlyRetention: 0.85, // share of base county support kept each New Year, rounded toward zero
  localFolkHouseholds: 3, localFolkFamilyHouseholds: 2, // households in an active county; the first ones are couples with children, the rest adult siblings
  localFolkSettlementSlots: 3, // households spread over this many leading settlement slots
  localFolkHouseholdAges: { head:[24, 50], spouseOffset:[-6, 5], spouse:[20, 48], childMax:15, parentAtBirth:17, sibling:[18, 48] },
  localFolkHouseholdSizes: { children:[1, 2], siblings:[1, 2] }, // [fewest, most]
  localFolkAdultAge: 16, // a resident child takes up an adult career rank at this age
  localFolkProfessionPools: { village:['labor', 'labor', 'craft'], town:['craft', 'trading', 'labor'], city:['trading', 'craft', 'learned'] }, // career roles in turn; another kind uses village
  localFolkUnfreeLabourChance: 0.6, // a labouring resident is unfree
  localFolkTraderStationChance: { city:0.25 }, // a trading resident of that settlement kind is gentry (station 2)
  localFolkActivityCooldownDays: 30, // days before the same resident can share another local activity
  settlementMarketWeights: { city:1.6, town:1.25, castle:0.9 }, settlementMarketWeightDefault: 0.55, // market stock each settlement adds by kind
  militaryBaronyMartial: 12, militaryBaronyPrestige: 120, // founder's exceptional field-command gate
  taxPerDev: 1.5, levyPerDev: 90,
  levyPerMartial: 0.02, // player levy grows this fraction per point of martial
  serfWage: [1,3],
  serfHarvestMarketExposure:0.75,
  serfHarvestArmyFactor:0.90, serfHarvestHostileFactor:0.65,
  serfHarvestBattleFactor:0.50, serfHarvestSiegeFactor:0.40,
  freeWage: [2,5], manorIncome: [5,9],
  childChance: 0.13,
  /* A first-profile tutorial should demonstrate succession without making a
     player wait through years of ordinary conception variance. While its
     Family & legacy chapter is awaiting the first child, conception uses at
     least this seasonal chance and succeeds after the bounded grace period. */
  tutorialChildChance: 0.65, tutorialConceptionPityDays: 90,
  mortalityBase: 0.012,
  careerExamBaseChance:0.55, careerExamLearningBonus:0.04,
  careerExamSkillBonus:0.02, careerExamMaxChance:0.90,
  careerExamCooldownDays:360, learnedPractitionerMortality:0.002,
  /* Bounded household auctions: a market-day deed creates exactly one
     saved lot and immediate rival. The rival's maximum is rolled once and
     every player bid is a multiple of the fixed increment. Lot-family
     weights and requirements live in FBDATA.auctionLotTypes. */
  auctionOpeningBidRatio:0.60, auctionBidIncrementRatio:0.10,
  auctionRivalMaxRatio:[1.10,1.90], auctionCountyClaimValue:100,
  auctionCooldownDays:360, auctionMaxBidRounds:3,
  /* a rich house keeps its children better fed, watered, and warmed: childhood
     mortality falls by this fraction per station above serf, and each station
     gives a yearly chance the child grows hardier (health +1, up to 8) */
  richChildMortalityBonus: 0.07, richChildHealthChance: 0.1,
  kinMarryChance: 0.22, kinChildChance: 0.10,
  /* upper bound on the effective yearly kin conception chance, so stacked
     fertility multipliers stay a probability instead of a certainty */
  kinConceiveCap: 0.75,
  /* max tracked player-family character records (living and dead, ~400 B each
     in the save): bounds the save inside the localStorage quota and keeps the
     kinOf day-tick cost flat; kin weddings/births pause past this */
  familyMaxChars: 4000,
  retirementAge: 50, // a head this old may hand the house to an adult successor without dying
  /* age → conception multiplier, [age, mult] points read by FB.ageFert:
     flat before the first point, linear between, flat past the last.
     Women past 45 cannot conceive at all regardless of this curve. */
  fertilityByAge: {
    f: [[25, 1], [30, 0.9], [35, 0.7], [40, 0.4], [45, 0.1]],
    m: [[40, 1], [50, 0.85], [60, 0.65], [75, 0.5]]
  },
  dowryByStation: [2, 5, 12, 30, 60], marryUpPrestige: 12, marryDownPrestigeLoss: 6,
  proposalStationPenalty: 0.22,
  /* personal rivalries: an NPC may claim the player only after an explicitly
     authored hostile interaction with that existing character */
  rivalOpinionThreshold: -40, rivalClaimChance: 0.05, rivalContactMaxAge: 1440,
  rivalHeatPlayerStart: 20, rivalHeatNpcStart: 30, rivalHeatLegacyStart: 25,
  rivalHeatOldSave: 35, rivalContactHeat: 8, rivalHeatDecayDelay: 720, rivalHeatDecay: 3,
  rivalPeaceDays: 1440,
  barberCostByTier: [1, 2, 4, 8, 12, 18, 28, 40],
  itemSellRatio: 0.5, // what a buyer gives against an item's value
  /* peddler stock bands (js/items.js FB.offerItem): the full-table offer first
     rolls a rarity class from the customer's station band, then picks inside
     the class — a serf sees mostly common gear with a rare aspirational
     glimpse of famed stock, a crowned house mostly heirlooms. Each
     peddlerWealthShift threshold the purse crosses shops one band higher.
     Class odds ignore how many definitions remain eligible, so a nearly
     complete unique collection does not collapse the offer into ordinary
     stock until the class is truly exhausted. */
  peddlerStockBands: {
    serf:     { common:48, fine:4,  famed:1 },
    commoner: { common:30, fine:8,  famed:1 },
    gentry:   { common:10, fine:12, famed:2 },
    lord:     { common:5,  fine:10, famed:4 },
    crowned:  { common:2,  fine:7,  famed:6 }
  },
  peddlerWealthShift: [150, 600], // each purse threshold crossed shops one band higher
  /* market stall / bazaar shop (js/items.js FB.shopStock): town and city
     settlement visits can open a small seasonal stock of ordinary gear,
     rerolled whenever the season, county, or settlement kind changes.
     Quality odds are curated above the loot table's 70/25/5; the urban_markets
     technology widens the stock and shifts quality upward. Prices pass the
     county market quote and the always-available convenience ratio. */
  shopStockSize: { town:[4,6], city:[6,9] },
  shopQualityOdds: { plain:55, well:32, masterwork:13 },
  shopQualityOddsTech: { plain:40, well:40, masterwork:20 },
  shopStockTechBonus: 2, // extra offers when the nation knows urban_markets
  shopPriceRatio: 1.1, // always-available convenience over peddler scarcity
  itemTreasureChance: 0.35, // odds a city stock shows a regional treasure that season
  artifactOfferingRatio: 1.5, // trial offering cost against artifact value
  artifactRumorHalfLegs: 10, // county legs over which the odds of a distant rumor halve
  artifactQuestDays: 720, // days a distant rumor waits for the household to set out
  wivesByGroup: { muslim: 4, pagan: 3 }, // deprecated fallback; faith properties own doctrine
  warWinsToTakeProvince: 3,
  /* unilateral peace (Withdraw / Buy peace / Seek terms): always accepted, so
     deliberately expensive. Buy peace pays the enemy per rank of its realm and
     per field defeat; withdrawing costs prestige and every direct county's
     Popular support. */
  warWithdrawPrestige: 30, warWithdrawCountySupport: -5,
  warBuyPeaceGoldPerRank: 40, warBuyPeaceGoldPerLoss: 10, warBuyPeaceMinGold: 50,
  warBuyPeacePrestige: 20,
  /* unjustified player wars: the current ruler's recent declarations make
     each new political cost harsher and keep vassal breakaway pressure high */
  warAggressionMemoryDays: 2880,
  warAggressionPrestige: -20,
  warAggressionVassalStanding: -10, warAggressionForeignStanding: -5,
  warAggressionEscalationPerRecent: 0.5,
  warAggressionBreakawayPerRecent: 0.5,
  warEnemyStandingCeiling: -60, // every ordinary war begins at Hostile or worse
  /* field armies (js/armies.js): hosts on the map */
  armyMarchDays: 6, // days for a host to cross one province
  armySeaTransportBase: 250, // men carried per crossing cycle before national technology
  armySeaCrossings: {
    narrow: { cycleDays:2, capacityMult:2 },
    coastal: { cycleDays:4, capacityMult:1 },
    open: { cycleDays:7, capacityMult:0.75 }
  },
  armyRearmDays: 60, // a shattered host may muster again after this long
  detachmentRearmDays: 25, // a destroyed detachment (any host but the realm's primary) re-forms this fast
  aiMultiHostStrength: 1200, // AI realms with a muster of at least this many men may split off a detachment in offensive wars
  aiMaxHosts: 2, // the most hosts an AI realm fields at once
  aiDetachmentFrac: 0.35, // the men-share of its muster an AI detachment carries
  armyRoutDays: 4, // a beaten host cannot be fought again for this long (rout grace)
  armyReinforceRate: 0.02, // fraction of its mustered size a host resting on home land refills per day
  armyMinMen: 40, // a host under this many men disperses; also the smallest muster
  armyDemusterKeepOwn: 1, // a voluntary de-muster on the player's own county preserves this share of the host
  armyDemusterKeepRealm: 0.5, // ...elsewhere in the player's sovereign realm preserves this share
  armyDemusterKeepOther: 0, // ...on foreign soil preserves this share
  aiHostPerDev: 0.3, // AI campaign host = eligible realm dev × levyPerDev × this
  battleWinLoss: 0.28, battleLoseLoss: 0.62, // battle casualty fractions (winner's scales with closeness)
  battleMarPlayer: 14, battleMarAI: 22, // martial divisors in field-battle power (the player's edge)
  /* host composition (levy tiers): a host's men split into classes declared
     in FBDATA.unitClasses (data/units.js) — the single source of truth for
     per-class battle quality, per-100 logistics, casualty order, counters,
     terrain overrides, and culture/technology gating */
  battleCounterMaxSwing: 0.2, // a side's composition counter edge is capped at this fraction of its battle power
  cohortReplaceDays: 120, // days to drill one replacement batch of a professional class (a class's replaceDays overrides)
  reinforcementPremiumMult: 1, // professionals being replaced cost their upkeepPer100 × (1 + this) while drilling
  cohortMaxPerClass: 600, // the most replacements of one class a realm's cohort ledger holds
  mercCompanySize: 150, // men per hired company
  massLevyMult: 1.35, // the great levy swells the levy class by this
  baronyRetinue: 120, // a landed baron with no counties yet fields this many men-at-arms
  aiRetinueFrac: 0.08, aiArcherFrac: 0.08, // AI baseline before national military technology
  /* terrain shapes the field battle (docs/designs/war.md): each province
     terrain multiplies the per-class battle quality of the hosts fighting on
     it — cavalry shines on open ground and flounders in close or steep
     country, archers relish hills and woods, the levy mass is indifferent.
     A missing terrain or class key multiplies by 1. */
  terrainBattleFactors: {
    farmland: { levy:1, arch:1, cav:1.15, ret:1, mercs:1 },
    forest:   { levy:1, arch:1.15, cav:0.6, ret:0.9, mercs:0.9 },
    hills:    { levy:1, arch:1.15, cav:0.85, ret:1.05, mercs:1 },
    mountains:{ levy:1, arch:1.1, cav:0.6, ret:1.05, mercs:0.9 },
    desert:   { levy:0.95, arch:1, cav:1.05, ret:1, mercs:1 },
    steppe:   { levy:1, arch:1, cav:1.15, ret:1, mercs:1.05 },
    marsh:    { levy:0.95, arch:1.05, cav:0.6, ret:0.95, mercs:0.9 },
    tundra:   { levy:1, arch:1, cav:0.85, ret:1, mercs:0.95 }
  },
  /* the standing host's home-ground edge by battle terrain: the host holding
     the province (no march in progress; ties broken by the saved RNG) adds
     this fraction of its power */
  terrainDefenseBonus: { hills:0.1, mountains:0.2, forest:0.1, marsh:0.15 },
  /* marching into a province costs armyMarchDays × this for its terrain;
     the route search minimizes days, so hosts detour around bad going */
  terrainMarchMult: {
    farmland:1, forest:1.25, hills:1.15, mountains:2,
    desert:1.3, steppe:0.9, marsh:1.5, tundra:1.5
  },
  /* supply lines: every host carries 0–100 supply. It refills on its own,
     its sovereign's, or allied land and drains abroad by terrain, season,
     and depth past the friendly frontier; at 0 the host starves */
  supplyRecoverRate: 3, // supply points a host on friendly land regains per day
  warEventProvisions: 10, // immediate event refill, capped by the host's 100-point reserve
  armyProvisionPrice: 0.1125, // rescaled with physical food units; local prices still apply
  armyProvisionMenPerUnit: 30, // infantry fed for a season by one market unit
  armyProvisionMarketDays: 2, // county daily loading ceiling in days of civilian demand
  armyProvisionFortProtection: 0.20, // protected normal reserve and reduced loading per fort level
  armyProvisionDues: 0.10, // paid sales share reaching holder/sovereign
  armyProvisionAIBudgetBase: 10,
  armyProvisionAIBudgetStrength: 2,
  governmentAdministrationRate: 0.35,
  governmentCourtRate: 0.10,
  governmentScaleRate: 0.05,
  governmentSeatCost: 0.5,
  governmentCourtAllowance: [1, 2, 4, 8, 16],
  realmReserveSeasons: 10,
  ledgerRetentionDays: 3600, // settled production-family ledger history folds after this many days
  realmReserveRevenueFloor: 0.50,
  distributionMinimum: 10,
  distributionSurplusRate: 0.10,
  distributionCooldownDays: 360,
  fieldNonFoodCostMultiplier: 3,
  aiTreasuryOpeningSeasons: 2,
  aiTreasuryRetryDays: 7,
  aiTreasuryOpeningFloor: [0, 10, 20, 30, 40],
  supplyFortRecoverMult: 1.5, // resupply multiplier in a county with a friendly fort (depot effect)
  supplyDevastatedRecoverFloor: 0.4, // resupply multiplier floor on a war-worn county (development below its baseline)
  supplyDrainBase: 1.2, // supply points a host on neutral or hostile land loses per day
  supplyDrainTerrain: { // the terrain being crossed multiplies the daily drain
    farmland:1, forest:1.1, hills:1.1, mountains:1.4,
    desert:1.5, steppe:1.05, marsh:1.3, tundra:1.4
  },
  /* a season of hardship (winter, or hardship weather) multiplies the daily
     drain abroad; the weather of the season and of the day add a drainMult of
     their own (data/climate.js), so this sits below the 1.5 it was before weather */
  supplyWinterDrainMult: 1.4,
  /* the share, 0 to 1, of the county resources' effects that apply: their market production
     bonus and the riders relief of horses (js/county_resources.js); 0 turns both off */
  countyResourceEffectMult: 1,
  supplyDistanceDepth: 0.25, // the drain grows by this per county of distance from the nearest friendly land
  supplyAttritionPerDay: 0.0025, // fraction of the host lost to hunger each day at 0 supply
  supplyStarvedPowerMult: 0.75, // battle power multiplier at 0 supply
  supplyLowThreshold: 30, // below this the host reads Low and fights worse
  supplyLowPowerMult: 0.9, // battle power multiplier below the low threshold
  /* player host logistics per season: base camp cost once for any raised
     host, then each class's `upkeepPer100` (FBDATA.unitClasses) per 100 live
     soldiers of that class, plus the fixed contract cost per hired company */
  hostLogisticsBase: 2,
  hostLogisticsMercenaryCompany: 4,
  /* loss-aware campaign events: Empty Bedrolls needs a recent defeat,
     meaningful recorded losses, a live host, and a per-war interval */
  warDeserterMinCasualties: 60, warDeserterMinCasualtyRate: 0.08,
  warDeserterDefeatWindowDays: 180, warDeserterIntervalDays: 180,
  warDeserterLossMin: 0.10, warDeserterLossMax: 0.18,
  warDeserterPayUpkeepSeasons: 2, warDeserterPayMin: 6,
  /* the way down (docs/designs/descent.md): title lapse, the loser's homage,
     attainder, capture & ransom, distraint, devastation */
  titleLapseWarnDays: 180, // a dignity below its de jure substance this long draws whispers
  titleLapseDemoteDays: 540, // ...and this long uncontested costs the style itself (one rung)
  titleLapsePrestigeCost: 40,
  submissionStrengthRatio: 1.5, // a losing defender may be offered homage by a victor this much stronger
  submissionTributePerRank: 25, // the conqueror's price for buying the peace instead of kneeling
  attainderStandingGate: -30, // liege Standing at which flagged defiance is prosecuted as felony
  attainderFineByTier: [0,0,0,15,30,50,80,0], // the price of the liege's mercy by the player's tier
  captureChanceBase: 0.35, // odds a beaten tier-3+ leader is taken on the field
  captureChanceEncircled: 0.6, // ...when their host shatters while cut off (FB.hostCutOff)
  ransomByTier: [0,0,0,25,40,70,120,200], // the captor's demand by the prisoner's dignity
  ransomSeasonReleaseChance: 0.2, // each season in the cell: parole, escape, or exchange
  distraintGraceDays: 90, // a defaulted loan's writ of distraint arrives this long after default
  devastationChance: 0.4, // seasonal odds a hostile host in a commoner's home province burns the place
  /* independent-ruler foreign policy (js/actions.js): capacity by rank,
     seasonal Standing pressure, and the two places foreign Standing matters */
  politicalAttentionCount: 2, politicalAttentionKing: 3, politicalAttentionEmperor: 4,
  foreignPolicyBase: 1, foreignPolicyDipCap: 1,
  diplomacySuccessionChance: 0.35,
  foreignOpinionEnvoyDivisor: 400,
  dynasticAllianceBonus: 0.15,
  foreignOpinionAttackMin: 0.25, foreignOpinionAttackMax: 2,
  /* centralized religious offices: condemnation, reconciliation, and
     player/AI recovery after a saved vacancy */
  religiousHeadWarOpinion: -40, religiousHeadWarPietyRetained: 0,
  religiousHeadAbsolutionGold: 100, religiousHeadAbsolutionPiety: 100,
  religiousHeadAbsolutionOpinion: 20,
  religiousHeadRestorePiety: 200, religiousHeadRestorePrestige: 150,
  religiousHeadRestoreOpinion: 15, religiousHeadVacancyDays: 360,
  religiousHeadClaimPrestige: 500, religiousHeadClaimPiety: 300,
  /* vacant-office claims also demand a minimal power base (counties: the
     player's own demesne, an AI realm's whole bloc); a succession war won
     by siege awards religiousHeadClaimWarPrestige */
  religiousHeadClaimMinRealm: 6, religiousHeadClaimWarPrestige: 100,
  /* holy wars (js/holywar.js): one global two-camp campaign */
  greatHolyWarPreparationDays: 180, greatHolyWarCooldownDays: 6480,
  greatHolyWarCollapseCooldownDays: 2880, greatHolyWarDeadlineDays: 2880,
  greatHolyWarVolunteersPerCamp: 8,
  greatHolyWarVolunteerMen: 120, greatHolyWarKnightMen: 75,
  greatHolyWarAdventurerMen: 100,
  greatHolyWarSiegeBase: 120, greatHolyWarSiegePerDev: 10,
  greatHolyWarSiegeMenPerDev: 27, greatHolyWarSiegeMinRate: 0.5,
  greatHolyWarSiegeMaxRate: 2, greatHolyWarSiegeDecay: 1,
  greatHolyWarBattleResolve: 10, greatHolyWarOccupationResolve: 5,
  greatHolyWarWithdrawPiety: 100, greatHolyWarWithdrawPrestige: 50,
  greatHolyWarCrownShare: 0.35, greatHolyWarDuchyShare: 0.25,
  greatHolyWarCountyShare: 0.15,
  settlementContributionWeight: 0.25, settlementVowWeight: 0.20,
  settlementOccupationWeight: 0.20, settlementRightWeight: 0.15,
  settlementSupportWeight: 0.10, settlementOfficeWeight: 0.10,
  /* vassalTaxRate and vassalLevyRate remain legacy compatibility defaults;
     ordinary player-vassal dues now come from feudalServiceCharters. */
  breakawayChance: 0.015, vassalTaxRate: 0.3, appealBase: 0.25, homageOpinion: 12,
  vassalLevyRate: 0.15,
  vassalLandGrantStanding: 10, // Standing gained when an existing direct vassal receives land
  /* a count-or-higher ruler's one voluntary capital move per lifetime */
  capitalRelocationPrestigeCost: 200,
  capitalRelocationPopularOpinion: -15,
  capitalRelocationVassalFavor: -15,
  /* deliberate conversion (docs/designs/conversion.md): piety pays for faith,
     prestige for culture; larger scopes charge both. Faith costs scale by the
     relation-graph distance to the target faith. Realm faith conversion is
     once per ruler. */
  faithConversionSelfPiety: 100,
  faithConversionHouseholdPiety: 250, faithConversionHouseholdPrestige: 150,
  churchCouncilGold:30, churchCouncilCooldown:720, churchCouncilSupport:8,
  rulerConversionAIGold:60, rulerConversionSupportGain:20,
  rulerConversionOldFaithLoss:30, rulerConversionUnrestShare:0.15,
  rulerConversionAIMinShare:0.35, rulerConversionAIThreshold:24,
  rulerConversionAIChance:0.06,
  /* dated ruler conversions (rulerConversionTargets): the yearly chance, how
     much stronger a pressing neighbor is, how rich a market county is, which
     share of a county is a community, and how low support makes a court hostile */
  rulerConversionDatedChance:0.03, rulerConversionNeighborRatio:1.5,
  rulerConversionMarketDev:4, rulerConversionCommunityShare:0.02,
  rulerConversionHostileSupport:-15,
  faithConversionRealmPiety: 600, faithConversionRealmPrestige: 400,
  faithConversionInFoldMult: 0.6, faithConversionSchismaticMult: 0.8,
  faithConversionForeignMult: 1.0, faithConversionHostileMult: 1.25,
  cultureAdoptionSelfPrestige: 150,
  marriageCulturePersuasionStanding:60,
  marriageCulturePersuasionHeirStanding:80,
  marriageCulturePersuasionBase:0.25,
  marriageCulturePersuasionStandingRate:0.005,
  marriageCulturePersuasionDiplomacyRate:0.02,
  marriageCulturePersuasionMin:0.05,
  marriageCulturePersuasionMax:0.60,
  marriageCulturePersuasionHeirMult:0.5,
  marriageCulturePersuasionHeirCap:0.25,
  marriageCulturePersuasionRefusalStanding:10,
  cultureAdoptionHouseholdPrestige: 450, cultureAdoptionHouseholdPiety: 150,
  cultureAdoptionSameGroupMult: 0.8, cultureAdoptionForeignMult: 1.25,
  conversionPopularOpinionSelf: -10, conversionPopularOpinionHousehold: -30,
  /* a realm conversion moves support county by county (rulerConversion*);
     this adds a further change in the home county */
  conversionPopularOpinionRealm: 0,
  /* Doctrine reform creates a campaign child identity on the first change.
     Further departures cost more; enough departures break parent affinity. */
  doctrineReformCooldownDays: 360, doctrineReformEscalation: 0.25,
  doctrineReformPopularPenalty: 5,
  faithDoctrineSchismThreshold: 3, faithDoctrineHostileThreshold: 5,
  cultureDoctrineDivergenceThreshold: 3,
  /* County demographic projects (js/population.js). Rates are yearly shares
     of the eligible non-target population and all work is deterministic. */
  countyCommunityPluralityHysteresis: 0.03,
  countyCommunityProjectBaseRate: 0.012,
  countyCommunityProjectMaxRate: 0.015,
  countyCommunityProjectMinTransfer: 25,
  countyCommunityProjectPopulationReference: 24000,
  countyCommunityProjectPopulationScaleMin: 0.65,
  countyCommunityProjectPopulationScaleMax: 1.35,
  countyCommunityProjectRulerPressure: 0.35,
  countyCommunityProjectLocalSupportPressure: 0.25,
  countyCommunityProjectEntrenchmentYears: 40,
  countyCommunityProjectEntrenchmentMax: 0.30,
  countyCommunityProjectUnrestResistance: 0.35,
  countyCommunityProjectResistanceCap: 0.85,
  countyCommunityProjectWarMultiplier: 0.50,
  countyCommunityProjectOccupationMultiplier: 0.15,
  countyCommunityProjectFaithResistance:{
    same:0, in_fold:0.08, schismatic:0.16, foreign:0.28, hostile:0.42
  },
  countyCommunityProjectCultureResistance:{ same_group:0.10, foreign:0.32 },
  countyCommunityProjectPolicies:{
    voluntary:{ pressure:0.70, resistance:0.65, maxRate:0.006,
      holdout:0.05, migration:0 },
    integrative:{ pressure:1.00, resistance:0.90, maxRate:0.012,
      holdout:0.12, migration:0 },
    coercive:{ pressure:1.35, resistance:1.65, maxRate:0.009,
      holdout:0.55, migration:-2 }
  },
  /* AI rulers consider only established local communities, stable counties,
     and a political or devotional motive. A global cap keeps sponsorship a
     sparse historical pressure rather than a map-wide cleanup pass. */
  countyCommunityAIAnnualChance:0.16,
  countyCommunityAIMaxActiveProjects:4,
  countyCommunityAIMinPopulation:500,
  countyCommunityAIMinTargetShare:0.12,
  countyCommunityAIStrongTargetShare:0.25,
  countyCommunityAIMaxUnrest:0.20,
  communityHistoricalSituationAnnualChance:0.10,
  communityHistoricalSituationCooldownYears:8,
  faithConversionHouseholdRealmStanding: -10,
  faithConversionRealmRealmStanding: -25,
  faithConversionVassalStanding: -35,
  cultureAdoptionHouseholdRealmStanding: -15,
  cultureAdoptionVassalStanding: -25,
  faithConversionSelfCooldown: 730, faithConversionHouseholdCooldown: 1460,
  cultureAdoptionSelfCooldown: 730, cultureAdoptionHouseholdCooldown: 1460,
  /* domain limit: counties the player may hold DIRECTLY before overload.
     cap = domainBase + floor(stewardship / domainStewPer); every county past
     the cap multiplies the player's OWN income and levy by (1 - overDomainPenalty).
     Grant the surplus to vassals to lift it. */
  settlementDomainBase: 2,
  aiSettlementGrantsPerVisit: 32, // most excess settlements an over-limit AI realm enfeoffs on its seasonal turn
  domainBase: 4, domainStewPer: 5, overDomainPenalty: 0.15,
  demandTaxSeasons: 4, demandTaxPerSte: 0.015, // extraordinary taxes: seasons squeezed + per-stewardship bonus
  enterpriseRepeatCostGrowth: 1.35, // each further family enterprise of one kind costs this much more
  enterpriseChainBonus: 0.5, // a chain consumer (def.chainFrom) yields this much more while a household input enterprise produces in the same province
  householdUpkeep: [1,1,2,4,6,9,14,20], // base seasonal cost of maintaining the player's station
  householdMemberUpkeep: [0.1,0.25,0.5], // extra resident: under 6, age 6-15, adult
  householdLifestyleMult: [1,1,1,1.25,1.5,2,2.5,3], // higher stations maintain dependants more richly
  socialAttentionCapacity: 1, socialAttentionDailyOpinion: 0.2,
  relationshipOpinionThreshold: 40, // ordinary readiness gate for friendship and marriage proposals
  serfRulerFriendshipThreshold: 80, // a serf needs exceptional Standing to name a reigning ruler as friend
  marriageCultureStandingPremium: 20, // extra proposal Standing for a different culture
  marriageFaithStandingPremium: 30, // extra proposal Standing for a different faith
  rankAccessInfluenceMult: 0.5, // each station beyond ordinary one-rank reach halves cultivation and gift Standing
  rankAccessCashCostMult: 2, // each such station doubles cash gifts and bought-access intrigue costs
  marriageProspectRefreshDays: 30, // protagonist and descendant family searches
  socialGiftCooldownDays: 90, socialCashGiftOpinion: 4,
  socialItemGiftOpinion: [4,8,12], // Plain/common, Well-made/fine, Masterwork/famed
  rulerCashGiftCostByRank: [0,10,15,25,40], // count, duke, king, emperor
  rulerCashGiftOpinion: 15,
  retainerCapacity: [0,1,2,2,3,3,4,5], // paid non-family household servants by player tier
  guildFavorStandingCost: 20, guildFavorCooldown: 360,
  guildStandingYearlyGain: 5, guildStandingMax: 100,
  /* Guild monopoly charters. Numeric keys are the grantor's social tier:
     3 baron, 4 count, 5 duke, 6 king, 7 emperor. Active charters copy these
     values into saved records, so changing balance affects only new grants. */
  guildMonopolyTerms: {
    3:{ years:3, enterpriseBonus:0.15, rulerFee:25, taxBonus:0.02, popularOpinion:-5 },
    4:{ years:4, enterpriseBonus:0.18, rulerFee:40, taxBonus:0.03, popularOpinion:-6 },
    5:{ years:5, enterpriseBonus:0.21, rulerFee:60, taxBonus:0.04, popularOpinion:-8 },
    6:{ years:7, enterpriseBonus:0.25, rulerFee:90, taxBonus:0.05, popularOpinion:-10 },
    7:{ years:10, enterpriseBonus:0.30, rulerFee:140, taxBonus:0.06, popularOpinion:-12 }
  },
  vassalLevyFavorRate: 0.05, vassalLevyFavorDays: 360,
  educationBaseChance: 0.18, educationTutorBase: 0.3,
  educationTutorSkillChance: 0.04, educationChanceCap: 0.9,
  educationStoryTermChance: 0.15, educationStoryChanceCap: 0.8,
  /* the royal council (tier 6+, js/council.js) */
  councilConsentBelow: 35, // below this crown authority the council blocks extraordinary taxes & revocations
  councilCharterAbove: 70, // authority above this with a sour council invites the charter of liberties
  /* the estates / parliament (vassal tiers 3-5, js/parliament.js): the terms
     of service a vassal can haggle over in the liege's assembly */
  parliamentAidBase: 0.25, // the liege's customary cut of a vassal's noble revenue
  parliamentAidMin: 0.10, parliamentAidMax: 0.40, parliamentAidStep: 0.05, // the estates move the aid one step per vote
  parliamentSessionChance: 0.5, // yearly odds the liege summons the estates to sit
  parliamentSubsidyGold: 20, // the war subsidy the estates may vote their liege
  parliamentMotionCost: 15, // gold to sound out fellow lords and put a motion before the estates
  /* royal religious-tolerance and settlement policy (tier 6+, js/institutions.js) */
  realmPolicyChangeCost: 20, // gold to proclaim a new level of a royal policy family
  realmPolicyProtectedWorshipDays: 1440, // leaving Protected Worship before this term is an unlawful revocation
  realmPolicySettlementDevChance: 0.25, // seasonal odds Encouraged Settlement raises one held county's development
  /* intra-realm consolidation: petitioning, buying out, escheats, settling waste */
  escheatChance: 0.15, // yearly odds a dying petty count leaves no heir
  petitionLiegeOp: 55, petitionPrestige: 250, petitionService: 4, petitionFavorMax: -15,
  liegeGrantRepeatMult: 0.2, // each successful feudal grant this lifetime multiplies the next grant's odds
  buyCountyBase: 400, buyCountyPerDev: 120, settleGold: 250, settlePrestige: 50,
  techRepeatCostGrowth: 1.6, // legacy-save refund curve for removed repeatable capstones
  buildingRepeatCostGrowth: 1.5, // a building's 2nd/3rd/… copy in the same county costs cost × this^(copies standing)
  /* coin, credit, and fixed-term financial contracts (js/economy.js) */
  pricePressurePersistence: 0.55, priceRandomPressure: 0.015,
  priceMeanReversion: 0.04,
  priceAnnualMin: -0.03, priceAnnualMax: 0.04,
  priceShockMin: -0.12, priceShockMax: 0.15,
  priceMin: 0.5, priceMax: 3,
  financeMaxLoans: 2, financeMaxInvestments: 3,
  financeUnsecuredSeasons: 2, financeSecuredSeasons: 4,
  financeCollateralRatio: 0.60, financePrestigeMax: 25,
  financeArrearsSeasons: 2, financeArrearsPenalty: 0.10,
  financeDefaultPrestige: 15, financeDefaultBanSeasons: 4, financeRevenueShare: 0.25,
  financeDebaseYears: 4, financeDebasePressure: 0.06,
  financeDebaseCooldown: 1800,
  focusSkillGainRate: 0.75, // multiplier on every daily focus's skill-training chance
  skillSoftCap: 20, // past this, skill gains must beat a (softCap/current)^2 roll
  skillMasteryThreshold: 40, // at and beyond this, skill gains face a second power-law penalty
  skillMasteryPower: 8, // exponent applied to (masteryThreshold/current)
  /* county population & lightweight demographics (js/population.js) */
  populationFloor: 1000,
  populationByDevelopment: [6000, 10000, 16000, 24000, 35000, 49000, 67000, 90000, 120000, 155000],
  populationTerrainFactors: {
    farmland: 1.00,
    forest: 0.85,
    hills: 0.80,
    steppe: 0.75,
    marsh: 0.65,
    desert: 0.55
  },
  populationGrowthRate: 0.020,
  populationCapacityBaselineRatio: 0.85,
  populationMaxBuildingCapacityBonus: 0.40,
  populationMaxTechCapacityBonus: 0.35,
  populationMaxFamineProtection: 0.60,
  populationMaxDiseaseProtection: 0.30,
  populationSiegeProtectionByFortTier: [0, 0.10, 0.20, 0.35, 0.50],
  populationHostileCaptureLossRate: 0.02,
  populationChronicleLossThreshold: 0.02,
  populationMigrationRate: 0.002,
  populationMigrationMaxOutflow: 0.01,
  populationFactorMin: 0.50,
  populationFactorMax: 1.50,
  populationDemandFactorMin: 0.60,
  populationDemandFactorMax: 1.60,
  /* settlement fiscal contributions & AI construction */
  settlementVillageTax: 0.75,
  settlementTownTax: 2.0,
  settlementCityTax: 4.5,
  aiMaxBuildingsPerYear: 1,
  /* historical raiding expeditions (js/actions.js & js/world.js) */
  raidBaseRange: 2,
  raidLongshipRange: 4,
  raidCooldownDays: 180,
  raidStandingPenalty: -25,
  raidDevLossChance: 0.20,
  raidBuildingRuinChance: 0.35,
  raidMarketShockSeasons: 4,
  raidPopLossRate: 0.04,
  raidCaptiveRate: 0.40,
  aiRaidChance: 0.12
};

FBDATA.balance.fiscalCrisis = {
  minimumIncome:10, entrySeasons:2, recoverySeasons:1, graceDays:90,
  maxSteps:4, supportStep:10, standingStep:5, authorityStep:5,
  settlementSeasons:20, cooldownSeasons:40, assignmentShare:0.25, saleSeasons:8
};

FBDATA.raidingTraditions = {
  cultures: ['norse', 'magyar', 'turkic', 'khazar', 'berber', 'andalusi', 'arabic', 'baltic', 'gaelic', 'brezhon'],
  faiths: ['norse_pagan', 'tengri', 'baltic_pagan', 'slavic_pagan'],
  faithGroups: ['pagan'],
  /* Historic raids on a lower-station protagonist (the historic_raider
     event selector). The first victims rule the protagonist matches names
     the raiding family; a rule with both lists needs a faith and a culture
     match, and faith and culture ids include their groups and branches.
     The family's captor counties match any of its cultures or faiths; a
     family with neither is any county of another culture or faith. */
  victims: [
    { faiths: ['christian'], profile: 'northmen' },
    { faiths: ['muslim'], profile: 'cross_banners' },
    { faiths: ['zoroastrian'], profile: 'steppe_riders' },
    { faiths: ['norse_pagan', 'baltic_pagan'], profile: 'saxon_host' },
    { faiths: ['slavic_pagan'], profile: 'steppe_riders' },
    { faiths: ['tengri'], profile: 'rus_raiders' },
    { faiths: ['jewish'], cultures: ['turkic', 'magyar', 'khazar'], profile: 'rus_raiders' },
    { cultures: ['persian', 'armenian', 'georgian', 'slavic'], profile: 'steppe_riders' },
    { cultures: ['norse', 'baltic'], profile: 'saxon_host' },
    { cultures: ['turkic', 'magyar', 'khazar'], profile: 'rus_raiders' },
    { cultures: ['arabic', 'andalusi', 'berber'], profile: 'cross_banners' }
  ],
  profiles: {
    northmen: { cultures: ['norse'], faiths: ['norse_pagan'] },
    cross_banners: { faiths: ['christian'] },
    saxon_host: { cultures: ['german', 'frankish', 'english'], faiths: ['christian'] },
    steppe_riders: { cultures: ['turkic', 'magyar', 'khazar'], faiths: ['tengri'] },
    rus_raiders: { cultures: ['slavic', 'norse'], faiths: ['slavic_pagan', 'orthodox'] },
    rival_raiders: {}
  },
  /* the family when no rule matches or no captor county exists */
  fallbackProfile: 'rival_raiders'
};
