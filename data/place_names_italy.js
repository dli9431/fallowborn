/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE: ITALY AND THE ISLANDS
   =========================================================================
   The names of the Italian counties, Sicily, Sardinia and Corsica for each
   group that used one. The format is the one in data/place_names.js, with
   the join in docs/MODDING.md. Sources, doubts and the counties that have
   no entry in a group: docs/research/place-names-italy.md.

   latin keeps the names the 476 world already uses. italian gives each
   county the name it still has, as Toledo and Sevilla are handled. greek
   covers the Byzantine south and Sicily, arabic the Muslim emirates of
   Sicily and Bari, and german the names the Empire's German speakers used
   for the northern cities. A county has no entry for a group that did not
   write about or rule it, and keeps the name its world gives it.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Piedmont, Liguria and Lombardy ----- */
    torino:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Augusta Taurinorum', group:'latin' },
      { id:'italian', name:'Torino', group:'italian' }
    ] },
    aosta:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Augusta Praetoria', group:'latin' },
      { id:'italian', name:'Aosta', group:'italian' }
    ] },
    genoa:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Genua', group:'latin' },
      { id:'italian', name:'Genova', group:'italian' }
    ] },
    milano:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Mediolanum', group:'latin' },
      { id:'german', name:'Mailand', group:'german' },
      { id:'italian', name:'Milano', group:'italian' },
      { id:'english', name:'Milan', group:'english' }
    ] },
    /* Papia is recorded from Lombard times, after 568; 600 is approximate. */
    pavia:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Ticinum', group:'latin', until:600, becomes:'latin_papia' },
      { id:'latin_papia', name:'Papia' },
      { id:'italian', name:'Pavia', group:'italian' }
    ] },
    brescia:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Brixia', group:'latin' },
      { id:'italian', name:'Brescia', group:'italian' }
    ] },
    /* ----- Veneto, Trentino and Friuli ----- */
    verona:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Verona', group:'latin' },
      { id:'german', name:'Welsch-Bern', group:'german' },
      { id:'italian', name:'Verona', group:'italian' }
    ] },
    trento:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Tridentum', group:'latin' },
      { id:'german', name:'Trient', group:'german' },
      { id:'italian', name:'Trento', group:'italian' }
    ] },
    padova:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Patavium', group:'latin' },
      { id:'italian', name:'Padova', group:'italian' }
    ] },
    /* No openBefore: Altinum was abandoned for the lagoon, so a world
       before 750 whose people have no name keeps Venezia. */
    venezia:{ head:true, names:[
      { id:'latin', name:'Altinum', group:'latin' },
      { id:'german', name:'Venedig', group:'german' },
      { id:'italian', name:'Venezia', group:'italian' },
      { id:'english', name:'Venice', group:'english' }
    ] },
    aquileia:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Aquileia', group:'latin' },
      { id:'italian', name:'Aquileia', group:'italian' }
    ] },
    friuli:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Forum Iulii', group:'latin' },
      { id:'german', name:'Friaul', group:'german' },
      { id:'italian', name:'Friuli', group:'italian' }
    ] },
    /* ----- Emilia, Romagna and Tuscany ----- */
    parma:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Parma', group:'latin' },
      { id:'italian', name:'Parma', group:'italian' }
    ] },
    modena:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Mutina', group:'latin' },
      { id:'italian', name:'Modena', group:'italian' }
    ] },
    bologna:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Bononia', group:'latin' },
      { id:'italian', name:'Bologna', group:'italian' }
    ] },
    ravenna:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Ravenna', group:'latin' },
      { id:'italian', name:'Ravenna', group:'italian' }
    ] },
    firenze:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Florentia', group:'latin' },
      { id:'german', name:'Florenz', group:'german' },
      { id:'italian', name:'Firenze', group:'italian' },
      { id:'english', name:'Florence', group:'english' }
    ] },
    pisa:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Pisae', group:'latin' },
      { id:'italian', name:'Pisa', group:'italian' }
    ] },
    siena:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Saena Iulia', group:'latin' },
      { id:'italian', name:'Siena', group:'italian' }
    ] },
    lucca:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Luca', group:'latin' },
      { id:'italian', name:'Lucca', group:'italian' }
    ] },
    /* ----- Umbria, the Marches and Latium ----- */
    spoleto:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Spoletium', group:'latin' },
      { id:'italian', name:'Spoleto', group:'italian' }
    ] },
    perugia:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Perusia', group:'latin' },
      { id:'italian', name:'Perugia', group:'italian' }
    ] },
    ancona:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Ancona', group:'latin' },
      { id:'italian', name:'Ancona', group:'italian' }
    ] },
    roma:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Roma', group:'latin' },
      { id:'german', name:'Rom', group:'german' },
      { id:'italian', name:'Roma', group:'italian' },
      { id:'english', name:'Rome', group:'english' }
    ] },
    /* No openBefore: the old name here is the Etruscan Volsinii, and the
       medieval town Viterbium is first recorded in the 700s. */
    viterbo:{ head:true, names:[
      { id:'latin', name:'Volsinii', group:'latin' },
      { id:'italian', name:'Viterbo', group:'italian' }
    ] },
    /* ----- Campania, Apulia and Calabria ----- */
    benevento:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Beneventum', group:'latin' },
      { id:'italian', name:'Benevento', group:'italian' }
    ] },
    capua:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Capua', group:'latin' },
      { id:'italian', name:'Capua', group:'italian' }
    ] },
    salerno:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Salernum', group:'latin' },
      { id:'italian', name:'Salerno', group:'italian' }
    ] },
    bari:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Barium', group:'latin' },
      { id:'italian', name:'Bari', group:'italian' }
    ] },
    taranto:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Tarentum', group:'latin' },
      { id:'greek', name:'Taras', group:'greek' },
      { id:'arabic', name:'Tarant', group:'arabic' },
      { id:'italian', name:'Taranto', group:'italian' }
    ] },
    /* The county is the plain of Foggia; the 476 world names it for Arpi and
       its main settlement for Luceria. No openBefore: both were declining
       by 711, so that world keeps Foggia. */
    foggia:{ head:true, names:[
      { id:'latin', name:'Arpi', head:'Luceria', group:'latin' },
      { id:'italian', name:'Foggia', group:'italian' }
    ] },
    brindisi:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Brundisium', group:'latin' },
      { id:'greek', name:'Brentesion', group:'greek' },
      { id:'italian', name:'Brindisi', group:'italian' }
    ] },
    reggio:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Rhegium', group:'latin' },
      { id:'greek', name:'Rhegion', group:'greek' },
      { id:'italian', name:'Reggio', group:'italian' }
    ] },
    cosenza:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Consentia', group:'latin' },
      { id:'greek', name:'Kosentia', group:'greek' },
      { id:'italian', name:'Cosenza', group:'italian' }
    ] },
    /* ----- Sicily ----- */
    palermo:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Panormus', group:'latin' },
      { id:'greek', name:'Panormos', group:'greek' },
      { id:'arabic', name:'Balarm', group:'arabic' },
      { id:'italian', name:'Palermo', group:'italian' }
    ] },
    messina:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Messana', group:'latin' },
      { id:'greek', name:'Messene', group:'greek' },
      { id:'arabic', name:'Masina', group:'arabic' },
      { id:'italian', name:'Messina', group:'italian' }
    ] },
    siracusa:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Syracusae', group:'latin' },
      { id:'greek', name:'Syrakousai', group:'greek' },
      { id:'arabic', name:'Saraqusa', group:'arabic' },
      { id:'italian', name:'Siracusa', group:'italian' }
    ] },
    /* ----- Sardinia and Corsica ----- */
    cagliari:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Carales', group:'latin' },
      { id:'italian', name:'Cagliari', group:'italian' }
    ] },
    sassari:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Turris Libisonis', group:'latin' },
      { id:'italian', name:'Sassari', group:'italian' }
    ] },
    /* The county is the island; its main settlement was Aleria. */
    ajaccio:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
      { id:'latin', name:'Corsica', head:'Aleria', group:'latin' },
      { id:'italian', name:'Ajaccio', group:'italian' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
