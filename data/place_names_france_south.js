/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE: SOUTHERN FRANCE AND BURGUNDY
   =========================================================================
   The thirty counties of Aquitaine, Poitou, Toulouse, Auvergne, Gascony,
   Narbonne, Burgundy, Lyonnais, Provence and Savoy. The format is described
   in docs/MODDING.md (Place names by ruling culture); the sources and the
   confidence of each name are in docs/research/place-names-france-south.md.

   latin: the Roman names the world already used, from Pleiades.
   gallo_romance: today's French name, which Occitan speakers shared in the
     county names of the game.
   arabic: forms of al-Idrisi (Nuzhat al-mushtaq, fifth climate) and Yaqut, in
     plain spelling. Only places those authors name are listed.
   german: Genf, the German name of Geneva.
   Before 750 the Frankish and Basque counties open with their Latin names.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Aquitaine, Poitou and Toulouse ----- */
    bordeaux:{ head:true, names:[
      { id:'latin', name:'Burdigala', group:'latin' },
      { id:'arabic', name:'Burdhal', group:'arabic' },
      { id:'romance', name:'Bordeaux', group:'gallo_romance' }
    ] },
    agen:{ head:true, names:[
      { id:'latin', name:'Aginnum', group:'latin' },
      { id:'arabic', name:'Ajin', group:'arabic' },
      { id:'romance', name:'Agen', group:'gallo_romance' }
    ] },
    perigueux:{ head:true, names:[
      { id:'latin', name:'Vesunna', group:'latin' },
      { id:'romance', name:'Périgueux', group:'gallo_romance' }
    ] },
    poitiers:{ head:true, names:[
      { id:'latin', name:'Pictavi', group:'latin' },
      { id:'romance', name:'Poitiers', group:'gallo_romance' }
    ] },
    angouleme:{ head:true, names:[
      { id:'latin', name:'Iculisma', group:'latin' },
      { id:'arabic', name:'Anqalazma', group:'arabic' },
      { id:'romance', name:'Angoulême', group:'gallo_romance' }
    ] },
    limoges:{ head:true, names:[
      { id:'latin', name:'Augustoritum', group:'latin' },
      { id:'romance', name:'Limoges', group:'gallo_romance' }
    ] },
    toulouse:{ head:true, names:[
      { id:'latin', name:'Tolosa', group:'latin' },
      { id:'arabic', name:'Tulusha', group:'arabic' },
      { id:'romance', name:'Toulouse', group:'gallo_romance' }
    ] },
    albi:{ head:true, names:[
      { id:'latin', name:'Albiga', group:'latin' },
      { id:'romance', name:'Albi', group:'gallo_romance' }
    ] },
    cahors:{ head:true, names:[
      { id:'latin', name:'Divona', group:'latin' },
      { id:'arabic', name:'Qawursh', group:'arabic' },
      { id:'romance', name:'Cahors', group:'gallo_romance' }
    ] },
    rodez:{ head:true, names:[
      { id:'latin', name:'Segodunum', group:'latin' },
      { id:'romance', name:'Rodez', group:'gallo_romance' }
    ] },
    /* ----- Auvergne and Gascony ----- */
    /* The county keeps the people; its town was Augustonemetum. */
    clermont:{ names:[
      { id:'latin', name:'Arverni', head:'Augustonemetum', group:'latin' },
      { id:'arabic', name:'Iklirmunt', head:'Iklirmunt', group:'arabic' },
      { id:'romance', name:'Clermont', head:'Clermont', group:'gallo_romance' }
    ] },
    le_puy:{ head:true, names:[
      { id:'latin', name:'Anicium', group:'latin' },
      { id:'arabic', name:'Buy', group:'arabic' },
      { id:'romance', name:'Le Puy', group:'gallo_romance' }
    ] },
    /* Basque in 711, before the Romance names, so Latin names open it. */
    bayonne:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Lapurdum', group:'latin' },
      { id:'arabic', name:'Bayuna', group:'arabic' },
      { id:'romance', name:'Bayonne', group:'gallo_romance' }
    ] },
    auch:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Augusta Auscorum', group:'latin' },
      { id:'romance', name:'Auch', group:'gallo_romance' }
    ] },
    /* ----- Septimania ----- */
    narbonne:{ head:true, names:[
      { id:'latin', name:'Narbo', group:'latin' },
      { id:'arabic', name:'Arbuna', group:'arabic' },
      { id:'romance', name:'Narbonne', group:'gallo_romance' }
    ] },
    beziers:{ head:true, names:[
      { id:'latin', name:'Baeterrae', group:'latin' },
      { id:'romance', name:'Béziers', group:'gallo_romance' }
    ] },
    carcassonne:{ head:true, names:[
      { id:'latin', name:'Carcaso', group:'latin' },
      { id:'arabic', name:'Qarqashuna', group:'arabic' },
      { id:'romance', name:'Carcassonne', group:'gallo_romance' }
    ] },
    /* ----- Burgundy and the Rhone ----- */
    dijon:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Divio', group:'latin' },
      { id:'arabic', name:'Dijun', group:'arabic' },
      { id:'romance', name:'Dijon', group:'gallo_romance' }
    ] },
    besancon:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Vesontio', group:'latin' },
      { id:'arabic', name:'Bazanshun', group:'arabic' },
      { id:'romance', name:'Besançon', group:'gallo_romance' }
    ] },
    auxerre:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Autessiodurum', group:'latin' },
      { id:'romance', name:'Auxerre', group:'gallo_romance' }
    ] },
    lyon:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Lugdunum', group:'latin' },
      { id:'romance', name:'Lyon', group:'gallo_romance' }
    ] },
    macon:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Matisco', group:'latin' },
      { id:'arabic', name:'Mashkun', group:'arabic' },
      { id:'romance', name:'Mâcon', group:'gallo_romance' }
    ] },
    vienne:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Vienna', group:'latin' },
      { id:'arabic', name:'Biyana', group:'arabic' },
      { id:'romance', name:'Vienne', group:'gallo_romance' }
    ] },
    /* ----- Provence ----- */
    arles:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Arelate', group:'latin' },
      { id:'arabic', name:'Arlish', group:'arabic' },
      { id:'romance', name:'Arles', group:'gallo_romance' }
    ] },
    marseille:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Massilia', group:'latin' },
      { id:'romance', name:'Marseille', group:'gallo_romance' }
    ] },
    avignon:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Avennio', group:'latin' },
      { id:'arabic', name:'Afinyun', group:'arabic' },
      { id:'romance', name:'Avignon', group:'gallo_romance' }
    ] },
    nice:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Cemenelum', group:'latin' },
      { id:'romance', name:'Nice', group:'gallo_romance' }
    ] },
    /* ----- Savoy ----- */
    geneva:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Genava', group:'latin' },
      { id:'arabic', name:'Janbara', group:'arabic' },
      { id:'german', name:'Genf', group:'german' },
      { id:'romance', name:'Genève', group:'gallo_romance' }
    ] },
    chambery:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Lemincum', group:'latin' },
      { id:'romance', name:'Chambéry', group:'gallo_romance' }
    ] },
    grenoble:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Gratianopolis', group:'latin' },
      { id:'romance', name:'Grenoble', group:'gallo_romance' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
