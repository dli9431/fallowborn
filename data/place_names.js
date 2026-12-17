/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE
   =========================================================================
   One county or settlement had different names under different rulers. These
   tables hold those names, so a new name needs data and no engine code.

   placeNameGroups: the cultures that use each group of names, and the first
     year the group is in use. A culture that is not listed uses the group of
     its nearest listed ancestor, so roman also covers the provincial Roman
     cultures.
   placeNames: a county's names, keyed by county id. Each entry has an id, a
     name and the group that uses it. until and becomes age a name into
     another entry after a year. head:true on the county gives its main
     settlement the same name; an entry's own head gives it another.
     openBefore:{ year, entry } names the entry the county opens with before
     that year when its main culture has no name of its own for it.
   placeSiteNames: the same for a single settlement, keyed by site id.

   A world opens with the names its counties' main cultures used in its year.
   The counties of one region may live in data/place_names_REGION.js.

   Keep entry ids stable and correct a spelling in place. A county that is
   not listed keeps the name its world gives it. Fields: docs/MODDING.md
   (Place names by ruling culture). Keep each definition a literal object so
   the translation extractor can read it.

   Arabic names are the forms of al-Idrisi, Yaqut, al-Himyari, Ibn Idhari and
   other medieval authors in plain spelling, without vowel and consonant
   marks. A place with no recorded name in a group has no entry for it.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.placeNameGroups = {
  latin:{ cultures:['roman'] },
  greek:{ cultures:['greek'] },
  arabic:{ from:632, cultures:['arabic', 'andalusi', 'berber'] },
  syriac:{ cultures:['syriac'] },
  coptic:{ cultures:['coptic'] },
  nubian:{ cultures:['nubian'] },
  ethiopic:{ cultures:['abyssinian'] },
  armenian:{ cultures:['armenian'] },
  georgian:{ cultures:['georgian'] },
  persian:{ cultures:['persian'] },
  turkic:{ from:550, cultures:['turkic', 'khazar'] },
  /* The medieval names of the western realms. Before them their rulers still
     used the Latin names. */
  iberian_romance:{ from:750, cultures:['iberian', 'basque'] },
  gallo_romance:{ from:750, cultures:['frankish', 'occitan', 'norman'] },
  italian:{ from:750, cultures:['italian', 'lombard'] },
  german:{ from:750, cultures:['german'] },
  english:{ from:600, cultures:['english'] },
  norse:{ from:750, cultures:['norse'] },
  brythonic:{ cultures:['brezhon'] },
  gaelic:{ cultures:['gaelic'] },
  slavic:{ from:550, cultures:['slavic', 'rus'] },
  baltic:{ cultures:['baltic'] },
  finnic:{ cultures:['finnic', 'sami'] },
  hungarian:{ from:895, cultures:['magyar'] },
  /* The Mauri kingdoms of late antiquity descend from berber here but did
     not use Arabic names, so they have a group with no names yet. */
  mauri:{ cultures:['moorish'] }
};

FBDATA.placeNames = {
  /* ----- Galicia, Asturias and Leon ----- */
  coruna:{ head:true, names:[
    { id:'latin', name:'Brigantium', group:'latin' },
    { id:'arabic', name:'al-Faru', group:'arabic' },
    /* The lighthouse gave the older name; Crunia is recorded from 1208. */
    { id:'romance_faro', name:'Faro', group:'iberian_romance', until:1207, becomes:'romance' },
    { id:'romance', name:'A Coruña' }
  ] },
  santiago:{ head:true, names:[
    { id:'latin', name:'Iria Flavia', group:'latin' },
    { id:'arabic', name:'Shant Yaqub', group:'arabic' },
    { id:'romance', name:'Santiago', head:'Santiago de Compostela', group:'iberian_romance' }
  ] },
  ourense:{ head:true, names:[
    { id:'latin', name:'Aurium', group:'latin' },
    { id:'romance', name:'Ourense', group:'iberian_romance' }
  ] },
  lugo:{ head:true, names:[
    { id:'latin', name:'Lucus Augusti', group:'latin' },
    { id:'arabic', name:'Lukk', group:'arabic' },
    { id:'romance', name:'Lugo', group:'iberian_romance' }
  ] },
  oviedo:{ head:true, names:[
    { id:'latin', name:'Asturia', head:'Lucus Asturum', group:'latin' },
    { id:'arabic', name:'Ubit', group:'arabic' },
    { id:'romance', name:'Oviedo', group:'iberian_romance' }
  ] },
  leon:{ head:true, names:[
    { id:'latin', name:'Legio', group:'latin' },
    { id:'arabic', name:'Liyun', group:'arabic' },
    { id:'romance', name:'León', group:'iberian_romance' }
  ] },
  astorga:{ head:true, names:[
    { id:'latin', name:'Asturica Augusta', group:'latin' },
    { id:'arabic', name:'Ashturqa', group:'arabic' },
    { id:'romance', name:'Astorga', group:'iberian_romance' }
  ] },
  zamora:{ head:true, names:[
    { id:'latin', name:'Ocelum Duri', group:'latin' },
    { id:'arabic', name:'Sammura', group:'arabic' },
    { id:'romance', name:'Zamora', group:'iberian_romance' }
  ] },
  /* ----- Castile ----- */
  burgos:{ head:true, names:[
    { id:'latin', name:'Turmogidi', head:'Deobrigula', group:'latin' },
    { id:'arabic', name:'Burghush', group:'arabic' },
    { id:'romance', name:'Burgos', group:'iberian_romance' }
  ] },
  santander:{ head:true, names:[
    { id:'latin', name:'Cantabri', head:'Portus Victoriae', group:'latin' },
    { id:'romance', name:'Santander', group:'iberian_romance' }
  ] },
  /* Basque in the early starts, where only Latin names are recorded. */
  alava:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
    { id:'latin', name:'Veleia', head:'Suessatium', group:'latin' },
    { id:'arabic', name:'Alaba', group:'arabic' },
    { id:'romance', name:'Álava', group:'iberian_romance' }
  ] },
  salamanca:{ head:true, names:[
    { id:'latin', name:'Salmantica', group:'latin' },
    { id:'arabic', name:'Shalamanqa', group:'arabic' },
    { id:'romance', name:'Salamanca', group:'iberian_romance' }
  ] },
  avila:{ head:true, names:[
    { id:'latin', name:'Obila', group:'latin' },
    { id:'arabic', name:'Abila', group:'arabic' },
    { id:'romance', name:'Ávila', group:'iberian_romance' }
  ] },
  caceres:{ head:true, names:[
    { id:'latin', name:'Norba', group:'latin' },
    { id:'arabic', name:'Qasrish', group:'arabic' },
    { id:'romance', name:'Cáceres', group:'iberian_romance' }
  ] },
  /* ----- Navarre and Aragon ----- */
  pamplona:{ head:true, openBefore:{ year:750, entry:'latin' }, names:[
    { id:'latin', name:'Pompaelo', group:'latin' },
    { id:'arabic', name:'Banbaluna', group:'arabic' },
    { id:'romance', name:'Pamplona', group:'iberian_romance' }
  ] },
  logrono:{ head:true, names:[
    { id:'latin', name:'Vareia', group:'latin' },
    { id:'arabic', name:'Lukruy', group:'arabic' },
    { id:'romance', name:'Logroño', group:'iberian_romance' }
  ] },
  aragon:{ names:[
    { id:'latin', name:'Iacca', head:'Iacca', group:'latin' },
    { id:'arabic', name:'Araghun', head:'Jaqa', group:'arabic' },
    { id:'romance', name:'Aragon', head:'Jaca', group:'iberian_romance' }
  ] },
  /* ----- The south ----- */
  sevilla:{ head:true, names:[
    { id:'latin', name:'Hispalis', group:'latin' },
    { id:'arabic', name:'Ishbiliya', group:'arabic' },
    { id:'romance', name:'Sevilla', group:'iberian_romance' },
    { id:'english', name:'Seville', group:'english' }
  ] },
  cordoba:{ head:true, names:[
    { id:'latin', name:'Corduba', group:'latin' },
    { id:'arabic', name:'Qurtuba', group:'arabic' },
    { id:'romance', name:'Córdoba', group:'iberian_romance' }
  ] },
  ecija:{ head:true, names:[
    { id:'latin', name:'Astigi', group:'latin' },
    { id:'arabic', name:'Istija', group:'arabic' },
    { id:'romance', name:'Écija', group:'iberian_romance' }
  ] },
  niebla:{ head:true, names:[
    { id:'latin', name:'Ilibipla', group:'latin' },
    { id:'arabic', name:'Labla', group:'arabic' },
    { id:'romance', name:'Niebla', group:'iberian_romance' }
  ] },
  granada:{ head:true, names:[
    { id:'latin', name:'Iliberris', group:'latin' },
    /* Ilbira was the district and its town until the Zirids moved to
       Granada early in the 11th century. */
    { id:'arabic_ilbira', name:'Ilbira', group:'arabic', until:1013, becomes:'arabic' },
    { id:'arabic', name:'Gharnata' },
    { id:'romance', name:'Granada', group:'iberian_romance' }
  ] },
  malaga:{ head:true, names:[
    { id:'latin', name:'Malaca', group:'latin' },
    { id:'arabic', name:'Malaqa', group:'arabic' },
    { id:'romance', name:'Málaga', group:'iberian_romance' }
  ] },
  almeria:{ head:true, names:[
    { id:'latin', name:'Turaniana', group:'latin' },
    /* Bajjana led the district until al-Mariyya was made a city in 955. */
    { id:'arabic_bajjana', name:'Bajjana', group:'arabic', until:955, becomes:'arabic' },
    { id:'arabic', name:'al-Mariyya' },
    { id:'romance', name:'Almería', group:'iberian_romance' }
  ] },
  guadix:{ head:true, names:[
    { id:'latin', name:'Acci', group:'latin' },
    { id:'arabic', name:'Wadi Ash', group:'arabic' },
    { id:'romance', name:'Guadix', group:'iberian_romance' }
  ] },
  /* ----- The plateau ----- */
  toledo:{ head:true, names:[
    { id:'latin', name:'Toletum', group:'latin' },
    { id:'arabic', name:'Tulaytula', group:'arabic' },
    { id:'romance', name:'Toledo', group:'iberian_romance' }
  ] },
  cuenca:{ head:true, names:[
    { id:'latin', name:'Celtiberia', head:'Valeria', group:'latin' },
    /* Shantabariyya was the district before Qunka grew around the year 1000. */
    { id:'arabic_shantabariyya', name:'Shantabariyya', group:'arabic', until:1000, becomes:'arabic' },
    { id:'arabic', name:'Qunka' },
    { id:'romance', name:'Cuenca', group:'iberian_romance' }
  ] },
  guadalajara:{ head:true, names:[
    { id:'latin', name:'Arriaca', group:'latin' },
    { id:'arabic', name:'Wadi al-Hijara', group:'arabic' },
    { id:'romance', name:'Guadalajara', group:'iberian_romance' }
  ] },
  /* ----- The west ----- */
  badajoz:{ head:true, names:[
    { id:'latin', name:'Plagiaria', head:'Budua', group:'latin' },
    { id:'arabic', name:'Batalyaws', group:'arabic' },
    { id:'romance', name:'Badajoz', group:'iberian_romance' }
  ] },
  merida:{ head:true, names:[
    { id:'latin', name:'Emerita Augusta', group:'latin' },
    { id:'arabic', name:'Marida', group:'arabic' },
    { id:'romance', name:'Mérida', group:'iberian_romance' }
  ] },
  evora:{ head:true, names:[
    { id:'latin', name:'Ebora', group:'latin' },
    { id:'arabic', name:'Yabura', group:'arabic' },
    { id:'romance', name:'Évora', group:'iberian_romance' }
  ] },
  lisboa:{ head:true, names:[
    { id:'latin', name:'Olisipo', group:'latin' },
    { id:'arabic', name:'al-Ushbuna', group:'arabic' },
    { id:'romance', name:'Lisboa', group:'iberian_romance' }
  ] },
  santarem:{ head:true, names:[
    { id:'latin', name:'Scallabis', group:'latin' },
    { id:'arabic', name:'Shantarin', group:'arabic' },
    { id:'romance', name:'Santarém', group:'iberian_romance' }
  ] },
  coimbra:{ head:true, names:[
    { id:'latin', name:'Conimbriga', group:'latin' },
    { id:'arabic', name:'Qulumriyya', group:'arabic' },
    { id:'romance', name:'Coimbra', group:'iberian_romance' }
  ] },
  silves:{ head:true, names:[
    { id:'latin', name:'Cuneus', head:'Cilpes', group:'latin' },
    { id:'arabic', name:'Shilb', group:'arabic' },
    { id:'romance', name:'Silves', group:'iberian_romance' }
  ] },
  beja:{ head:true, names:[
    { id:'latin', name:'Pax Julia', group:'latin' },
    { id:'arabic', name:'Baja', group:'arabic' },
    { id:'romance', name:'Beja', group:'iberian_romance' }
  ] },
  /* ----- The east and the islands ----- */
  valencia:{ head:true, names:[
    { id:'latin', name:'Valentia', group:'latin' },
    { id:'arabic', name:'Balansiya', group:'arabic' },
    { id:'romance', name:'Valencia', group:'iberian_romance' }
  ] },
  murcia:{ head:true, names:[
    { id:'latin', name:'Carthago Nova', group:'latin' },
    /* The province was Tudmir until the city of Murcia was founded in 825. */
    { id:'arabic_tudmir', name:'Tudmir', group:'arabic', until:825, becomes:'arabic' },
    { id:'arabic', name:'Mursiya' },
    { id:'romance', name:'Murcia', group:'iberian_romance' }
  ] },
  denia:{ head:true, names:[
    { id:'latin', name:'Dianium', group:'latin' },
    { id:'arabic', name:'Daniya', group:'arabic' },
    { id:'romance', name:'Denia', group:'iberian_romance' }
  ] },
  /* Saltigi and Jinjala are Chinchilla, the main town before Albacete grew. */
  albacete:{ head:true, names:[
    { id:'latin', name:'Saltigi', group:'latin' },
    { id:'arabic', name:'Jinjala', group:'arabic' },
    { id:'romance', name:'Albacete', group:'iberian_romance' }
  ] },
  mallorca:{ head:true, names:[
    { id:'latin', name:'Maiorica', head:'Palma', group:'latin' },
    { id:'arabic', name:'Mayurqa', group:'arabic' },
    { id:'romance', name:'Mallorca', group:'iberian_romance' }
  ] },
  /* ----- The Ebro and the Spanish March ----- */
  tortosa:{ head:true, names:[
    { id:'latin', name:'Dertosa', group:'latin' },
    { id:'arabic', name:'Turtusha', group:'arabic' },
    { id:'romance', name:'Tortosa', group:'iberian_romance' }
  ] },
  tarragona:{ head:true, names:[
    { id:'latin', name:'Tarraco', group:'latin' },
    { id:'arabic', name:'Tarrakuna', group:'arabic' },
    { id:'romance', name:'Tarragona', group:'iberian_romance' }
  ] },
  lerida:{ head:true, names:[
    { id:'latin', name:'Ilerda', group:'latin' },
    { id:'arabic', name:'Larida', group:'arabic' },
    { id:'romance', name:'Lérida', group:'iberian_romance' }
  ] },
  zaragoza:{ head:true, names:[
    { id:'latin', name:'Caesaraugusta', group:'latin' },
    { id:'arabic', name:'Saraqusta', group:'arabic' },
    { id:'romance', name:'Zaragoza', group:'iberian_romance' }
  ] },
  huesca:{ head:true, names:[
    { id:'latin', name:'Osca', group:'latin' },
    { id:'arabic', name:'Washqa', group:'arabic' },
    { id:'romance', name:'Huesca', group:'iberian_romance' }
  ] },
  tudela:{ head:true, names:[
    { id:'latin', name:'Cascantum', group:'latin' },
    { id:'arabic', name:'Tutila', group:'arabic' },
    { id:'romance', name:'Tudela', group:'iberian_romance' }
  ] },
  barcelona:{ head:true, names:[
    { id:'latin', name:'Barcino', group:'latin' },
    { id:'arabic', name:'Barshaluna', group:'arabic' },
    { id:'romance', name:'Barcelona', group:'iberian_romance' }
  ] },
  girona:{ head:true, names:[
    { id:'latin', name:'Gerunda', group:'latin' },
    { id:'arabic', name:'Jarunda', group:'arabic' },
    { id:'romance', name:'Girona', group:'iberian_romance' }
  ] },
  urgell:{ head:true, names:[
    { id:'latin', name:'Urgellum', group:'latin' },
    { id:'romance', name:'Urgell', group:'iberian_romance' }
  ] }
};

FBDATA.placeSiteNames = {
};
