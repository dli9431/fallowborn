/* =========================================================================
   Fallowborn - PLACE NAMES: SCANDINAVIA, FINLAND AND THE BALTIC
   =========================================================================
   The counties of Norway, Sweden, Denmark, Finland, Estonia, Latvia, Lithuania
   and the Prussian coast, in the format docs/MODDING.md describes (Place names
   by ruling culture). Sources and doubts: docs/research/place-names-baltic.md.

   The living Scandinavian, Finnish, Estonian and Latvian names go to the group
   whose language they come from, unchanged. Other groups have an entry only
   where a medieval name of theirs is recorded. Counties not listed here keep
   the name their world gives them.

   Torne district has no entry: no medieval name of it was found.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Norway ----- */
    agder:{ names:[
      { id:'norse', name:'Agder', group:'norse' }
    ] },
    stavanger:{ head:true, names:[
      { id:'norse', name:'Stavanger', group:'norse' }
    ] },
    bergen:{ head:true, names:[
      { id:'norse', name:'Bergen', group:'norse' }
    ] },
    oslo:{ head:true, names:[
      { id:'norse', name:'Oslo', group:'norse' }
    ] },
    tonsberg:{ head:true, names:[
      { id:'norse', name:'Tønsberg', group:'norse' }
    ] },
    /* Trondheim was the name of the district. The town Olav Tryggvason founded
       in 997 was called Nidaros until the late Middle Ages. */
    trondheim:{ head:true, names:[
      { id:'norse_early', name:'Trondheim', group:'norse', until:996, becomes:'norse_nidaros' },
      { id:'norse_nidaros', name:'Nidaros', until:1500, becomes:'norse' },
      { id:'norse', name:'Trondheim' }
    ] },
    halogaland:{ names:[
      { id:'norse', name:'Hålogaland', group:'norse' }
    ] },
    /* ----- Sweden ----- */
    uppsala:{ head:true, names:[
      { id:'norse', name:'Uppsala', group:'norse' }
    ] },
    birka:{ head:true, names:[
      { id:'norse', name:'Birka', group:'norse' }
    ] },
    skara:{ head:true, names:[
      { id:'norse', name:'Skara', group:'norse' }
    ] },
    vaxjo:{ head:true, names:[
      { id:'norse', name:'Växjö', group:'norse' }
    ] },
    kalmar:{ head:true, names:[
      { id:'norse', name:'Kalmar', group:'norse' }
    ] },
    visby:{ head:true, names:[
      { id:'norse', name:'Visby', group:'norse' }
    ] },
    norrland:{ names:[
      { id:'norse', name:'Norrland', group:'norse' }
    ] },
    /* ----- Denmark ----- */
    arhus:{ head:true, names:[
      { id:'norse', name:'Århus', group:'norse' }
    ] },
    viborg:{ head:true, names:[
      { id:'norse', name:'Viborg', group:'norse' }
    ] },
    hedeby:{ head:true, names:[
      { id:'norse', name:'Hedeby', group:'norse' }
    ] },
    ribe:{ head:true, names:[
      { id:'norse', name:'Ribe', group:'norse' }
    ] },
    roskilde:{ head:true, names:[
      { id:'norse', name:'Roskilde', group:'norse' }
    ] },
    lund:{ head:true, names:[
      { id:'norse', name:'Lund', group:'norse' }
    ] },
    /* ----- The Prussian and Lithuanian lands ----- */
    sambia:{ names:[
      { id:'german', name:'Samland', group:'german' }
    ] },
    natangia:{ names:[
      { id:'german', name:'Natangen', group:'german' }
    ] },
    samogitia:{ names:[
      { id:'baltic', name:'Žemaitija', group:'baltic' },
      { id:'german', name:'Sameiten', group:'german' }
    ] },
    vilnius:{ head:true, names:[
      { id:'baltic', name:'Vilnius', group:'baltic' },
      { id:'slavic', name:'Wilno', group:'slavic' }
    ] },
    /* ----- Livonia and Estonia ----- */
    riga:{ head:true, names:[
      { id:'baltic', name:'Riga', group:'baltic' }
    ] },
    jersika:{ head:true, names:[
      { id:'baltic', name:'Jersika', group:'baltic' }
    ] },
    /* Scandinavians used Lyndanisse before the Danes took the castle in 1219,
       and Reval after it. */
    tallinn:{ head:true, names:[
      { id:'finnic', name:'Tallinn', group:'finnic' },
      { id:'norse_lyndanisse', name:'Lyndanisse', group:'norse', until:1219, becomes:'norse' },
      { id:'norse', name:'Reval' },
      { id:'german', name:'Reval', group:'german' },
      { id:'slavic', name:'Kolyvan', group:'slavic' }
    ] },
    tartu:{ head:true, names:[
      { id:'finnic', name:'Tartu', group:'finnic' },
      { id:'german', name:'Dorpat', group:'german' },
      { id:'slavic', name:'Yuryev', group:'slavic' }
    ] },
    /* ----- Finland and Karelia ----- */
    turku:{ head:true, names:[
      { id:'finnic', name:'Turku', group:'finnic' },
      { id:'norse', name:'Åbo', group:'norse' }
    ] },
    hame:{ names:[
      { id:'finnic', name:'Häme', group:'finnic' },
      { id:'norse', name:'Tavastland', group:'norse' }
    ] },
    savo:{ names:[
      { id:'finnic', name:'Savo', group:'finnic' },
      { id:'norse', name:'Savolax', group:'norse' }
    ] },
    kexholm:{ head:true, names:[
      { id:'finnic', name:'Käkisalmi', group:'finnic' },
      { id:'norse', name:'Kexholm', group:'norse' },
      { id:'slavic', name:'Korela', group:'slavic' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
