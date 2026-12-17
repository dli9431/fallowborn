/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE: ENGLAND AND WALES
   =========================================================================
   The names of 39 counties of England and Wales under each group of
   cultures that ruled them, in the format docs/MODDING.md describes (Place
   names by ruling culture). The groups are in data/place_names.js. Sources
   and the doubtful cases: docs/research/place-names-england-wales.md.

   latin       the Roman names the 476 world already used, kept as they were.
   brythonic   the Welsh and Cornish names of the Middle Ages, where one is
               recorded. Gwynedd and Powys are Welsh names already.
   english     the name the county has today (data/counties.js), which is
               the name its English speakers gave it.
   norse       Old Norse names recorded in the sagas.
   gallo_romance  Anglo-Norman forms, only where they differ from English.

   A county whose main culture has no name here before 700 opens with its
   Latin name (openBefore). A county with no entry for a group keeps the name
   it has. Gwynedd has no county-level head because its first settlement is
   Aberffraw in the later starts. Keep entry ids stable and each definition a
   literal object so the translation extractor can read it.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ---------- The south and the west ---------- */
    winchester:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Venta Belgarum', group:'latin' },
      { id:'brythonic', name:'Caer Wynt', group:'brythonic' },
      { id:'english', name:'Winchester', group:'english' }
    ] },
    salisbury:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Sorviodunum', group:'latin' },
      { id:'english', name:'Salisbury', group:'english' }
    ] },
    dorset:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Durnovaria', group:'latin' },
      { id:'english', name:'Dorset', group:'english' }
    ] },
    bath:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Aquae Sulis', group:'latin' },
      { id:'brythonic', name:'Caer Faddon', group:'brythonic' },
      { id:'english', name:'Bath', group:'english' }
    ] },
    exeter:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Isca Dumnoniorum', group:'latin' },
      { id:'english', name:'Exeter', group:'english' }
    ] },
    cornwall:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Dumnonii', group:'latin', head:'Durocornavis' },
      { id:'brythonic', name:'Kernow', group:'brythonic' },
      { id:'english', name:'Cornwall', group:'english' }
    ] },
    /* ---------- The south east and East Anglia ---------- */
    canterbury:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Durovernum', group:'latin' },
      { id:'brythonic', name:'Caer Gaint', group:'brythonic' },
      { id:'english', name:'Canterbury', group:'english' }
    ] },
    rochester:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Durobrivae', group:'latin' },
      { id:'english', name:'Rochester', group:'english' }
    ] },
    chichester:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Noviomagus Regnorum', group:'latin' },
      { id:'english', name:'Chichester', group:'english' }
    ] },
    lewes:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Anderida', group:'latin', head:'Mutuantonis' },
      { id:'english', name:'Lewes', group:'english' }
    ] },
    london:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Londinium', group:'latin' },
      { id:'brythonic', name:'Caer Lundain', group:'brythonic' },
      { id:'english', name:'London', group:'english' },
      { id:'norse', name:'Lundunir', group:'norse' },
      { id:'gallo_romance', name:'Lundres', group:'gallo_romance' }
    ] },
    colchester:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Camulodunum', group:'latin' },
      { id:'brythonic', name:'Caer Colun', group:'brythonic' },
      { id:'english', name:'Colchester', group:'english' }
    ] },
    norwich:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Venta Icenorum', group:'latin' },
      { id:'english', name:'Norwich', group:'english' }
    ] },
    ipswich:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Combretovium', group:'latin' },
      { id:'english', name:'Ipswich', group:'english' }
    ] },
    cambridge:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Duroliponte', group:'latin' },
      { id:'brythonic', name:'Caer Grant', group:'brythonic' },
      { id:'english', name:'Cambridge', group:'english' }
    ] },
    /* ---------- The Midlands and the Danelaw ---------- */
    tamworth:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Letocetum', group:'latin' },
      { id:'english', name:'Tamworth', group:'english' }
    ] },
    derby:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Derventio', group:'latin' },
      { id:'english', name:'Derby', group:'english' }
    ] },
    nottingham:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Margidunum', group:'latin' },
      { id:'english', name:'Nottingham', group:'english' }
    ] },
    leicester:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Ratae', group:'latin' },
      { id:'brythonic', name:'Caer Lerion', group:'brythonic' },
      { id:'english', name:'Leicester', group:'english' }
    ] },
    gloucester:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Glevum', group:'latin' },
      { id:'brythonic', name:'Caer Loyw', group:'brythonic' },
      { id:'english', name:'Gloucester', group:'english' }
    ] },
    worcester:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Dobunni', group:'latin', head:'Vertis' },
      { id:'brythonic', name:'Caer Wrangon', group:'brythonic' },
      { id:'english', name:'Worcester', group:'english' }
    ] },
    warwick:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Alauna', group:'latin' },
      { id:'english', name:'Warwick', group:'english' }
    ] },
    chester:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Deva', group:'latin' },
      { id:'brythonic', name:'Caer Legion', group:'brythonic' },
      { id:'english', name:'Chester', group:'english' }
    ] },
    shrewsbury:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Viroconium', group:'latin' },
      { id:'english', name:'Shrewsbury', group:'english' }
    ] },
    northampton:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Bannaventa', group:'latin' },
      { id:'english', name:'Northampton', group:'english' }
    ] },
    bedford:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Catuvellauni', group:'latin', head:'Magiovinium' },
      { id:'english', name:'Bedford', group:'english' }
    ] },
    lincoln:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Lindum', group:'latin' },
      { id:'english', name:'Lincoln', group:'english' },
      { id:'gallo_romance', name:'Nincole', group:'gallo_romance' }
    ] },
    stamford:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Corieltauvi', group:'latin', head:'Durobrivae' },
      { id:'english', name:'Stamford', group:'english' }
    ] },
    /* ---------- The north ---------- */
    york:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Eboracum', group:'latin' },
      { id:'brythonic', name:'Caer Efrawc', group:'brythonic' },
      { id:'english', name:'York', group:'english' },
      { id:'norse', name:'Jorvik', group:'norse' },
      { id:'gallo_romance', name:'Everwic', group:'gallo_romance' }
    ] },
    scarborough:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Gabrantovices', group:'latin', head:'Delgovicia' },
      { id:'english', name:'Scarborough', group:'english' },
      { id:'norse', name:'Skardaborg', group:'norse' }
    ] },
    bamburgh:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Votadini', group:'latin', head:'Din Guaire' },
      { id:'brythonic', name:'Din Guaire', group:'brythonic' },
      { id:'english', name:'Bamburgh', group:'english' }
    ] },
    durham:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Vedra', group:'latin', head:'Longovicium' },
      { id:'english', name:'Durham', group:'english' }
    ] },
    carlisle:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Luguvalium', group:'latin' },
      { id:'brythonic', name:'Caer Ligualid', group:'brythonic' },
      { id:'english', name:'Carlisle', group:'english' }
    ] },
    lancaster:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Setantii', group:'latin', head:'Calunium' },
      { id:'english', name:'Lancaster', group:'english' }
    ] },
    /* ---------- Wales ---------- */
    gwynedd:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Venedotia', group:'latin', head:'Seguntium' },
      { id:'brythonic', name:'Gwynedd', group:'brythonic' }
    ] },
    powys:{ head:true, names:[
      { id:'brythonic', name:'Powys', group:'brythonic' }
    ] },
    cardigan:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Demetae', group:'latin', head:'Bremia' },
      { id:'brythonic', name:'Ceredigion', group:'brythonic', head:'Aberteifi' },
      { id:'english', name:'Cardigan', group:'english' }
    ] },
    carmarthen:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Moridunum', group:'latin' },
      { id:'brythonic', name:'Caer Myrdin', group:'brythonic' },
      { id:'english', name:'Carmarthen', group:'english' }
    ] },
    cardiff:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Tamium', group:'latin' },
      { id:'brythonic', name:'Caerdyf', group:'brythonic' },
      { id:'english', name:'Cardiff', group:'english' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
