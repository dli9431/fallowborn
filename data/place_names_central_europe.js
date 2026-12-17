/* =========================================================================
   Fallowborn - PLACE NAMES FOR GERMANY AND CENTRAL EUROPE
   =========================================================================
   The names of 50 counties of the Rhine and Danube provinces, Germany, the
   Czech lands, Slovakia, Poland, Pannonia and Transylvania by ruling culture,
   in the format docs/MODDING.md describes (Place names by ruling culture).
   The record of sources and doubts is docs/research/place-names-central-
   europe.md.

   latin: the Roman and Ptolemaic names the 476 world already uses. A people
     or a river names a county where no town is recorded, and the main
     settlement then takes its own name.
   german, slavic, hungarian: today's name of the county for the group whose
     language it comes from, and the medieval name of the other groups that
     ruled or settled the place. Where a group has no recorded name of its
     own, it has no entry and the place keeps the name it has.
   greek: Sirmium under the Byzantine Empire.

   Keep entry ids stable and correct a spelling in place.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Franconia, the Rhine and Swabia ----- */
    wurzburg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Moenus', head:'Uburzis', group:'latin' },
      { id:'german', name:'Würzburg', group:'german' }
    ] },
    nurnberg:{ openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Raetovarii', group:'latin' },
      { id:'german', name:'Nürnberg', head:'Nürnberg', group:'german' }
    ] },
    bamberg:{ openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Armalausi', group:'latin' },
      { id:'german', name:'Bamberg', head:'Bamberg', group:'german' }
    ] },
    frankfurt:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Bucinobantes', head:'Nida', group:'latin' },
      { id:'german', name:'Frankfurt', group:'german' }
    ] },
    mainz:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Mogontiacum', group:'latin' },
      { id:'german', name:'Mainz', group:'german' }
    ] },
    worms:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Borbetomagus', group:'latin' },
      { id:'german', name:'Worms', group:'german' }
    ] },
    koblenz:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Confluentes', group:'latin' },
      { id:'german', name:'Koblenz', group:'german' }
    ] },
    augsburg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Augusta Vindelicum', group:'latin' },
      { id:'german', name:'Augsburg', group:'german' }
    ] },
    ulm:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Piniana', head:'Guntia', group:'latin' },
      { id:'german', name:'Ulm', group:'german' }
    ] },
    konstanz:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Constantia', group:'latin' },
      { id:'german', name:'Konstanz', group:'german' }
    ] },
    zurich:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Turicum', group:'latin' },
      { id:'german', name:'Zürich', group:'german' }
    ] },
    freiburg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Brisigavi', head:'Tarodunum', group:'latin' },
      { id:'german', name:'Freiburg', group:'german' }
    ] },
    /* ----- Bavaria and the Danube ----- */
    munich:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Isara', head:'Bratananium', group:'latin' },
      { id:'german', name:'München', group:'german' },
      { id:'english', name:'Munich', group:'english' }
    ] },
    regensburg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Castra Regina', group:'latin' },
      { id:'german', name:'Regensburg', group:'german' }
    ] },
    passau:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Batavis', group:'latin' },
      { id:'german', name:'Passau', group:'german' }
    ] },
    salzburg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Iuvavum', group:'latin' },
      { id:'german', name:'Salzburg', group:'german' }
    ] },
    wien:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Vindobona', group:'latin' },
      { id:'german', name:'Wien', group:'german' }
    ] },
    linz:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Lentia', group:'latin' },
      { id:'german', name:'Linz', group:'german' }
    ] },
    klagenfurt:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Virunum', group:'latin' },
      { id:'german', name:'Klagenfurt', group:'german' }
    ] },
    graz:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Flavia Solva', group:'latin' },
      { id:'slavic', name:'Gradec', group:'slavic' },
      { id:'german', name:'Graz', group:'german' }
    ] },
    /* ----- Saxony and Thuringia ----- */
    hamburg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Saxones', head:'Treva', group:'latin' },
      { id:'german', name:'Hamburg', group:'german' }
    ] },
    hannover:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Cherusci', head:'Tulifurdum', group:'latin' },
      { id:'german', name:'Hannover', group:'german' }
    ] },
    braunschweig:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Dulgubnii', head:'Tulisurgium', group:'latin' },
      { id:'german', name:'Braunschweig', group:'german' }
    ] },
    magdeburg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Albis', head:'Mesuium', group:'latin' },
      { id:'german', name:'Magdeburg', group:'german' }
    ] },
    erfurt:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Thuringi', head:'Bicurgium', group:'latin' },
      { id:'german', name:'Erfurt', group:'german' }
    ] },
    leipzig:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Salas', head:'Aregelia', group:'latin' },
      { id:'german', name:'Leipzig', group:'german' }
    ] },
    meissen:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Sudeta', head:'Lupfurdum', group:'latin' },
      { id:'german', name:'Meißen', group:'german' }
    ] },
    /* ----- Moravia, Slovakia and Bohemia ----- */
    veligrad:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Marus', head:'Felicia', group:'latin' },
      { id:'slavic', name:'Veligrad', group:'slavic' }
    ] },
    olomouc:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Quadi', head:'Eburum', group:'latin' },
      { id:'slavic', name:'Olomouc', group:'slavic' },
      { id:'german', name:'Olmütz', group:'german' }
    ] },
    brno:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Eburodunum', group:'latin' },
      { id:'slavic', name:'Brno', group:'slavic' },
      { id:'german', name:'Brünn', group:'german' }
    ] },
    nitra:{ openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Granua', group:'latin' },
      { id:'slavic', name:'Nitra', head:'Nitra', group:'slavic' },
      { id:'german', name:'Neutra', head:'Neutra', group:'german' },
      { id:'hungarian', name:'Nyitra', head:'Nyitra', group:'hungarian' }
    ] },
    bratislava:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Gerulata', group:'latin' },
      { id:'slavic', name:'Bratislava', group:'slavic' },
      { id:'german', name:'Pressburg', group:'german' },
      { id:'hungarian', name:'Pozsony', group:'hungarian' }
    ] },
    praha:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Boihaemum', head:'Casurgis', group:'latin' },
      { id:'slavic', name:'Praha', group:'slavic' },
      { id:'german', name:'Prag', group:'german' },
      { id:'english', name:'Prague', group:'english' }
    ] },
    plzen:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Marcomanni', head:'Marobudum', group:'latin' },
      { id:'slavic', name:'Plzeň', group:'slavic' },
      { id:'german', name:'Pilsen', group:'german' }
    ] },
    budejovice:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Campi', head:'Meliodunum', group:'latin' },
      { id:'slavic', name:'České Budějovice', group:'slavic' },
      { id:'german', name:'Budweis', group:'german' }
    ] },
    /* ----- Poland and Pomerania ----- */
    poznan:{ openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Lugii', group:'latin' },
      { id:'slavic', name:'Poznań', head:'Poznań', group:'slavic' },
      { id:'german', name:'Posen', head:'Posen', group:'german' }
    ] },
    gniezno:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Helvecones', head:'Setidava', group:'latin' },
      { id:'slavic', name:'Gniezno', group:'slavic' },
      { id:'german', name:'Gnesen', group:'german' }
    ] },
    plock:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Vistula', head:'Ascaucalis', group:'latin' },
      { id:'slavic', name:'Płock', group:'slavic' }
    ] },
    krakow:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Carrodunum', group:'latin' },
      { id:'slavic', name:'Kraków', group:'slavic' },
      { id:'german', name:'Krakau', group:'german' }
    ] },
    wroclaw:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Silingae', head:'Budorigum', group:'latin' },
      { id:'slavic', name:'Wrocław', group:'slavic' },
      { id:'german', name:'Breslau', group:'german' }
    ] },
    gdansk:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Vidivarii', head:'Gothiscandza', group:'latin' },
      { id:'slavic', name:'Gdańsk', group:'slavic' },
      { id:'german', name:'Danzig', group:'german' }
    ] },
    szczecin:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Viadua', head:'Viritium', group:'latin' },
      { id:'slavic', name:'Szczecin', group:'slavic' },
      { id:'german', name:'Stettin', group:'german' }
    ] },
    /* ----- The Baltic coast ----- */
    mecklenburg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Varini', head:'Laciburgium', group:'latin' },
      { id:'german', name:'Mecklenburg', group:'german' }
    ] },
    lubeck:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Reudigni', head:'Marionis', group:'latin' },
      { id:'slavic', name:'Liubice', group:'slavic' },
      { id:'german', name:'Lübeck', group:'german' }
    ] },
    /* ----- Pannonia, the Sava and Transylvania ----- */
    szekesfehervar:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Valeria', head:'Gorsium', group:'latin' },
      { id:'hungarian', name:'Székesfehérvár', group:'hungarian' }
    ] },
    moson:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Ad Flexum', group:'latin' },
      { id:'hungarian', name:'Moson', group:'hungarian' }
    ] },
    sirmium:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Sirmium', group:'latin' },
      { id:'greek', name:'Sirmion', group:'greek' }
    ] },
    osijek:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Mursa', group:'latin' },
      { id:'slavic', name:'Osijek', group:'slavic' },
      { id:'hungarian', name:'Eszék', group:'hungarian' }
    ] },
    gyula:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Apulum', group:'latin' },
      { id:'slavic', name:'Belgrad', group:'slavic' },
      { id:'hungarian', name:'Gyulafehérvár', group:'hungarian' }
    ] },
    cluj:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Napoca', group:'latin' },
      { id:'hungarian', name:'Kolozsvár', group:'hungarian' },
      { id:'german', name:'Klausenburg', group:'german' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
