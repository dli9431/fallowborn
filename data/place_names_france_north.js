/* =========================================================================
   Fallowborn - PLACE NAMES OF NORTHERN FRANCE, BRITTANY AND LOTHARINGIA
   =========================================================================
   Names by ruling culture for 42 counties from Normandy and the Loire to
   Brittany, Flanders, the Moselle and the lower Rhine. The format, the
   groups and the rules are those of data/place_names.js and docs/MODDING.md
   (Place names by ruling culture). Research and sources:
   docs/research/place-names-france-north.md.

   latin           the names the 476 world already uses, unchanged
   gallo_romance   the French names; a county the French-speaking realms did
                   not hold or write about has none
   german          the German and Dutch names of the Rhine, Meuse and Scheldt
   brythonic       the Breton names of the five Breton counties
   english         Ghent only, where the English name is its own

   Frankish counties open before 750 with their Latin name. A county's main
   settlement shares the county's name unless an entry gives its own.
   The file is loaded after data/place_names.js. A county belongs to one file.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Neustria, the Loire and Normandy ----- */
    paris:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Parisii', group:'latin' },
      { id:'romance', name:'Paris', group:'gallo_romance' }
    ] },
    chartres:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Carnutes', group:'latin' },
      { id:'romance', name:'Chartres', group:'gallo_romance' }
    ] },
    sens:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Senones', group:'latin' },
      { id:'romance', name:'Sens', group:'gallo_romance' }
    ] },
    orleans:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Aurelianum', group:'latin' },
      { id:'romance', name:'Orléans', group:'gallo_romance' }
    ] },
    rouen:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Rotomagus', group:'latin' },
      { id:'romance', name:'Rouen', group:'gallo_romance' }
    ] },
    caen:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Viducasses', head:'Aregenua', group:'latin' },
      { id:'romance', name:'Caen', group:'gallo_romance' }
    ] },
    evreux:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Mediolanum Aulercorum', group:'latin' },
      { id:'romance', name:'Évreux', group:'gallo_romance' }
    ] },
    bayeux:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Augustodurum', group:'latin' },
      { id:'romance', name:'Bayeux', group:'gallo_romance' }
    ] },
    angers:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Andecavi', group:'latin' },
      { id:'romance', name:'Angers', group:'gallo_romance' }
    ] },
    tours:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Turones', group:'latin' },
      { id:'romance', name:'Tours', group:'gallo_romance' }
    ] },
    le_mans:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Cenomani', group:'latin' },
      { id:'romance', name:'Le Mans', group:'gallo_romance' }
    ] },
    blois:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Blesum', head:'Blesae', group:'latin' },
      { id:'romance', name:'Blois', group:'gallo_romance' }
    ] },
    bourges:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Bituriges', group:'latin' },
      { id:'romance', name:'Bourges', group:'gallo_romance' }
    ] },
    /* ----- Champagne, Picardy and Artois ----- */
    reims:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Durocortorum', group:'latin' },
      { id:'romance', name:'Reims', group:'gallo_romance' }
    ] },
    troyes:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Tricasses', group:'latin' },
      { id:'romance', name:'Troyes', group:'gallo_romance' }
    ] },
    chalons:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Durocatalaunum', group:'latin' },
      { id:'romance', name:'Châlons', group:'gallo_romance' }
    ] },
    amiens:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Ambiani', group:'latin' },
      { id:'romance', name:'Amiens', group:'gallo_romance' }
    ] },
    st_quentin:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Augusta Viromanduorum', group:'latin' },
      { id:'romance', name:'Saint-Quentin', group:'gallo_romance' }
    ] },
    laon:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Augusta Suessionum', group:'latin' },
      { id:'romance', name:'Laon', group:'gallo_romance' }
    ] },
    /* ----- Flanders and the Channel coast ----- */
    bruges:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Menapii', head:'Portus Epatiaci', group:'latin' },
      { id:'romance', name:'Bruges', group:'gallo_romance' },
      { id:'german', name:'Brugge', group:'german' }
    ] },
    /* Tornacum is Tournai, as the 476 world already names the county. */
    ghent:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Tornacum', group:'latin' },
      { id:'german', name:'Gent', group:'german' },
      { id:'english', name:'Ghent', group:'english' }
    ] },
    boulogne:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Gesoriacum', group:'latin' },
      { id:'romance', name:'Boulogne', group:'gallo_romance' }
    ] },
    arras:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Atrebates', group:'latin' },
      { id:'romance', name:'Arras', group:'gallo_romance' }
    ] },
    /* ----- Brittany ----- */
    rennes:{ head:true, openBefore:{ year:500, entry:'latin' }, names:[
      { id:'latin', name:'Condate', group:'latin' },
      { id:'romance', name:'Rennes', group:'gallo_romance' },
      { id:'breton', name:'Roazhon', group:'brythonic' }
    ] },
    nantes:{ head:true, openBefore:{ year:500, entry:'latin' }, names:[
      { id:'latin', name:'Condevincum', group:'latin' },
      { id:'romance', name:'Nantes', group:'gallo_romance' },
      { id:'breton', name:'Naoned', group:'brythonic' }
    ] },
    vannes:{ head:true, openBefore:{ year:500, entry:'latin' }, names:[
      { id:'latin', name:'Darioritum', group:'latin' },
      { id:'romance', name:'Vannes', group:'gallo_romance' },
      { id:'breton', name:'Gwened', group:'brythonic' }
    ] },
    quimper:{ head:true, openBefore:{ year:500, entry:'latin' }, names:[
      { id:'latin', name:'Osismii', head:'Aquilonia', group:'latin' },
      { id:'romance', name:'Quimper', group:'gallo_romance' },
      { id:'breton', name:'Kemper', group:'brythonic' }
    ] },
    st_brieuc:{ head:true, openBefore:{ year:500, entry:'latin' }, names:[
      { id:'latin', name:'Coriosolites', head:'Reginca', group:'latin' },
      { id:'romance', name:'Saint-Brieuc', group:'gallo_romance' },
      { id:'breton', name:'Sant-Brieg', group:'brythonic' }
    ] },
    /* ----- Lotharingia, Alsace and the Rhine ----- */
    metz:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Divodurum', group:'latin' },
      { id:'romance', name:'Metz', group:'gallo_romance' }
    ] },
    verdun:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Virodunum', group:'latin' },
      { id:'romance', name:'Verdun', group:'gallo_romance' }
    ] },
    nancy:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Leuci', head:'Tullum', group:'latin' },
      { id:'romance', name:'Nancy', group:'gallo_romance' }
    ] },
    strasbourg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Argentoratum', group:'latin' },
      { id:'german', name:'Straßburg', group:'german' }
    ] },
    basel:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Basilia', group:'latin' },
      { id:'german', name:'Basel', group:'german' }
    ] },
    aachen:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Aquae Granni', group:'latin' },
      { id:'german', name:'Aachen', group:'german' }
    ] },
    trier:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Augusta Treverorum', group:'latin' },
      { id:'german', name:'Trier', group:'german' }
    ] },
    luxembourg:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Andethanna', group:'latin' },
      { id:'german', name:'Luxemburg', group:'german' }
    ] },
    liege:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Tungri', head:'Atuatuca', group:'latin' },
      { id:'romance', name:'Liège', group:'gallo_romance' },
      { id:'german', name:'Lüttich', group:'german' }
    ] },
    cologne:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Colonia Agrippina', group:'latin' },
      { id:'german', name:'Köln', group:'german' }
    ] },
    /* ----- The Low Countries and Frisia ----- */
    utrecht:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Traiectum', group:'latin' },
      { id:'german', name:'Utrecht', group:'german' }
    ] },
    amsterdam:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Flevum', group:'latin' },
      { id:'german', name:'Amsterdam', group:'german' }
    ] },
    /* Ezinge is the excavated settlement the 476 world gives the county. */
    groningen:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Frisii', head:'Ezinge', group:'latin' },
      { id:'german', name:'Groningen', group:'german' }
    ] },
    bremen:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Angrivarii', head:'Fabiranum', group:'latin' },
      { id:'german', name:'Bremen', group:'german' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
