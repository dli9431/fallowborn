/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE: EGYPT, SYRIA, IRAQ AND ARABIA
   =========================================================================
   The 41 counties of the Nile, the Levant, Mesopotamia and the Arabian
   peninsula, in the format docs/MODDING.md describes (Place names by ruling
   culture). Each entry is one group's name for the county; the research
   record is docs/research/place-names-near-east.md.

   The familiar English names are kept for the group they come from: Damascus
   for latin, Jerusalem for the Frankish states, Aswan and Hama for arabic.
   Arabic names follow the medieval geographers in plain spelling, without
   vowel and consonant marks. A Greek or Latin name is the ancient form.

   openBefore names the entry a county opens with before a year when its main
   culture has no name of its own for it. In Arabia it is the arabic entry:
   the Arabic names there are attested before 632 or plainly older, as the
   research record says for each county. Arabia's cultures in the early
   starts are dated cultures, so those counties use 650 to open with the same
   name whether or not the dated culture is already known.

   Keep each definition a literal object so the translation extractor can
   read it. A place with no recorded name in a group has no entry for it.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Egypt and the oases ----- */
    alexandria:{ head:true, names:[
      { id:'latin', name:'Alexandria', group:'latin' },
      { id:'greek', name:'Alexandria', group:'greek' },
      { id:'coptic', name:'Rakoti', group:'coptic' },
      { id:'arabic', name:'al-Iskandariya', group:'arabic' }
    ] },
    /* Bolbitine stood here; Rashid grew from it in the 9th century. */
    rosetta:{ head:true, openBefore:{ year:800, entry:'greek' }, names:[
      { id:'greek', name:'Bolbitine', group:'greek' },
      { id:'arabic', name:'Rashid', group:'arabic' }
    ] },
    /* Babylon was the Roman fortress; Fustat was founded in 641 beside it and
       Cairo, founded in 969, became the capital of the county. */
    fustat:{ head:true, openBefore:{ year:641, entry:'greek' }, names:[
      { id:'greek', name:'Babylon', group:'greek' },
      { id:'arabic', name:'Fustat', group:'arabic', until:968, becomes:'arabic_cairo' },
      { id:'arabic_cairo', name:'al-Qahira', head:'Fustat' }
    ] },
    fayyum:{ head:true, names:[
      { id:'greek', name:'Arsinoe', group:'greek' },
      { id:'coptic', name:'Phiom', group:'coptic' },
      { id:'arabic', name:'Fayyum', group:'arabic' }
    ] },
    asyut:{ head:true, names:[
      { id:'latin', name:'Lycopolis', group:'latin' },
      { id:'greek', name:'Lycopolis', group:'greek' },
      { id:'coptic', name:'Siout', group:'coptic' },
      { id:'arabic', name:'Asyut', group:'arabic' }
    ] },
    luxor:{ head:true, names:[
      { id:'latin', name:'Thebae', head:'Diospolis Magna', group:'latin' },
      { id:'greek', name:'Thebai', head:'Diospolis Magna', group:'greek' },
      { id:'coptic', name:'Pape', group:'coptic' },
      { id:'arabic', name:'al-Uqsur', group:'arabic' }
    ] },
    aswan:{ head:true, names:[
      { id:'latin', name:'Syene', group:'latin' },
      { id:'greek', name:'Syene', group:'greek' },
      { id:'coptic', name:'Souan', group:'coptic' },
      { id:'arabic', name:'Aswan', group:'arabic' }
    ] },
    siwa_oasis:{ head:true, openBefore:{ year:632, entry:'greek' }, names:[
      { id:'latin', name:'Ammonium', group:'latin' },
      { id:'greek', name:'Ammon', group:'greek' },
      { id:'arabic', name:'Siwa', group:'arabic' }
    ] },
    /* ----- Syria and the Levant ----- */
    damascus:{ head:true, names:[
      { id:'latin', name:'Damascus', group:'latin' },
      { id:'greek', name:'Damaskos', group:'greek' },
      { id:'syriac', name:'Darmsuq', group:'syriac' },
      { id:'arabic', name:'Dimashq', group:'arabic' }
    ] },
    homs:{ head:true, openBefore:{ year:637, entry:'latin' }, names:[
      { id:'latin', name:'Emesa', group:'latin' },
      { id:'greek', name:'Emesa', group:'greek' },
      { id:'arabic', name:'Hims', group:'arabic' }
    ] },
    aleppo:{ head:true, openBefore:{ year:637, entry:'latin' }, names:[
      { id:'latin', name:'Beroea', group:'latin' },
      { id:'greek', name:'Beroia', group:'greek' },
      { id:'arabic', name:'Halab', group:'arabic' }
    ] },
    hama:{ head:true, names:[
      { id:'latin', name:'Epiphania', group:'latin' },
      { id:'greek', name:'Epiphaneia', group:'greek' },
      { id:'syriac', name:'Hamat', group:'syriac' },
      { id:'arabic', name:'Hama', group:'arabic' }
    ] },
    manbij:{ head:true, names:[
      { id:'latin', name:'Hierapolis', group:'latin' },
      { id:'greek', name:'Hierapolis', group:'greek' },
      { id:'syriac', name:'Mabbog', group:'syriac' },
      { id:'arabic', name:'Manbij', group:'arabic' }
    ] },
    antioch:{ head:true, openBefore:{ year:637, entry:'greek' }, names:[
      { id:'latin', name:'Antiochia', group:'latin' },
      { id:'greek', name:'Antiocheia', group:'greek' },
      { id:'arabic', name:'Antakiya', group:'arabic' },
      { id:'frankish', name:'Antioch', group:'gallo_romance' }
    ] },
    jerusalem:{ head:true, openBefore:{ year:637, entry:'latin' }, names:[
      { id:'latin', name:'Hierosolyma', group:'latin' },
      { id:'greek', name:'Hierosolyma', group:'greek' },
      { id:'arabic', name:'Bayt al-Maqdis', group:'arabic' },
      { id:'frankish', name:'Jerusalem', group:'gallo_romance' }
    ] },
    acre:{ head:true, openBefore:{ year:637, entry:'latin' }, names:[
      { id:'latin', name:'Ptolemais', group:'latin' },
      { id:'greek', name:'Ptolemais', group:'greek' },
      { id:'arabic', name:'Akka', group:'arabic' },
      { id:'frankish', name:'Acre', head:'Saint-Jean-d’Acre', group:'gallo_romance' }
    ] },
    amman:{ head:true, openBefore:{ year:637, entry:'latin' }, names:[
      { id:'latin', name:'Philadelphia', group:'latin' },
      { id:'greek', name:'Philadelphia', group:'greek' },
      { id:'arabic', name:'Amman', group:'arabic' }
    ] },
    palmyra_district:{ head:true, names:[
      { id:'latin', name:'Palmyra', group:'latin' },
      { id:'greek', name:'Palmyra', group:'greek' },
      { id:'syriac', name:'Tadmor', group:'syriac' },
      { id:'arabic', name:'Tadmur', group:'arabic' }
    ] },
    /* ----- Upper Mesopotamia ----- */
    /* Adiabene is the region; the town is al-Mawsil from the Arab conquest. */
    mosul:{ openBefore:{ year:637, entry:'latin' }, names:[
      { id:'latin', name:'Adiabene', group:'latin' },
      { id:'persian', name:'Budh-Ardashir', head:'Budh-Ardashir', group:'persian' },
      { id:'arabic', name:'al-Mawsil', head:'al-Mawsil', group:'arabic' }
    ] },
    amida:{ head:true, names:[
      { id:'latin', name:'Amida', group:'latin' },
      { id:'greek', name:'Amida', group:'greek' },
      { id:'syriac', name:'Amid', group:'syriac' },
      { id:'arabic', name:'Amid', group:'arabic' },
      { id:'armenian', name:'Tigranakert', group:'armenian' }
    ] },
    edessa:{ head:true, names:[
      { id:'latin', name:'Edessa', group:'latin' },
      { id:'greek', name:'Edessa', group:'greek' },
      { id:'syriac', name:'Urhay', group:'syriac' },
      { id:'arabic', name:'ar-Ruha', group:'arabic' },
      { id:'armenian', name:'Urha', group:'armenian' },
      { id:'frankish', name:'Rohais', group:'gallo_romance' }
    ] },
    harran:{ head:true, openBefore:{ year:637, entry:'latin' }, names:[
      { id:'latin', name:'Carrhae', group:'latin' },
      { id:'greek', name:'Karrhai', group:'greek' },
      { id:'arabic', name:'Harran', group:'arabic' }
    ] },
    raqqa:{ head:true, openBefore:{ year:637, entry:'latin' }, names:[
      { id:'latin', name:'Callinicum', group:'latin' },
      { id:'greek', name:'Kallinikos', group:'greek' },
      { id:'arabic', name:'Raqqa', group:'arabic' }
    ] },
    /* ----- Lower Mesopotamia ----- */
    /* Baghdad was founded in 762 near the old capital Ctesiphon. */
    baghdad:{ head:true, names:[
      { id:'latin', name:'Ctesiphon', group:'latin' },
      { id:'greek', name:'Ktesiphon', group:'greek' },
      { id:'syriac', name:'Qtespon', group:'syriac' },
      { id:'persian', name:'Tisfun', group:'persian' },
      { id:'arabic', name:'al-Madain', group:'arabic', until:761, becomes:'arabic_baghdad' },
      { id:'arabic_baghdad', name:'Baghdad' }
    ] },
    /* Samarra was founded in 836; before it the place was a fort and village. */
    samarra:{ head:true, openBefore:{ year:836, entry:'latin' }, names:[
      { id:'latin', name:'Charcha', group:'latin' },
      { id:'greek', name:'Souma', group:'greek' },
      { id:'arabic', name:'Samarra', group:'arabic' }
    ] },
    /* Kufa was founded in 637 or 638 beside al-Hira, the Lakhmid capital. */
    kufa:{ head:true, names:[
      { id:'syriac', name:'Hirta', head:'Aqola', group:'syriac' },
      { id:'arabic', name:'al-Hira', group:'arabic', until:637, becomes:'arabic_kufa' },
      { id:'arabic_kufa', name:'Kufa' }
    ] },
    /* Basra was founded in 636 on the site of a Persian military settlement. */
    basra:{ head:true, openBefore:{ year:636, entry:'latin' }, names:[
      { id:'latin', name:'Charax', group:'latin' },
      { id:'greek', name:'Charax Spasinou', group:'greek' },
      { id:'persian', name:'Vahishtabad Ardashir', group:'persian' },
      { id:'arabic', name:'Basra', group:'arabic' }
    ] },
    /* Wasit was founded about 702 across the Tigris from Kaskar. */
    wasit:{ head:true, openBefore:{ year:702, entry:'latin' }, names:[
      { id:'latin', name:'Kashkar', group:'latin' },
      { id:'arabic', name:'Kaskar', group:'arabic', until:701, becomes:'arabic_wasit' },
      { id:'arabic_wasit', name:'Wasit' }
    ] },
    /* ----- Arabia ----- */
    mecca:{ head:true, openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'greek', name:'Macoraba', group:'greek' },
      { id:'arabic', name:'Makka', group:'arabic' }
    ] },
    /* Yathrib was the name until the Battle of the Trench in 627. */
    medina:{ head:true, openBefore:{ year:650, entry:'arabic_yathrib' }, names:[
      { id:'arabic_yathrib', name:'Yathrib', group:'arabic', until:627, becomes:'arabic' },
      { id:'arabic', name:'Medina' }
    ] },
    yamama:{ openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'arabic', name:'Yamama', head:'Hajar', group:'arabic' }
    ] },
    qatif:{ openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'arabic', name:'Qatif', group:'arabic' }
    ] },
    sanaa:{ head:true, openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'arabic', name:'Sanaa', group:'arabic' }
    ] },
    aden:{ head:true, openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'greek', name:'Eudaemon', group:'greek' },
      { id:'arabic', name:'Aden', group:'arabic' }
    ] },
    shibam:{ head:true, openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'arabic', name:'Shibam', group:'arabic' }
    ] },
    zeila:{ head:true, openBefore:{ year:650, entry:'greek' }, names:[
      { id:'greek', name:'Avalites', group:'greek' },
      { id:'arabic', name:'Zeila', group:'arabic' }
    ] },
    /* Ptolemy's Cryptus Portus is the older name, if it is Muscat. */
    muscat:{ openBefore:{ year:650, entry:'greek' }, names:[
      { id:'greek', name:'Cryptus Portus', head:'Cryptus', group:'greek' },
      { id:'arabic', name:'Masqat', head:'Masqat', group:'arabic' }
    ] },
    nizwa:{ openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'arabic', name:'Nizwa', group:'arabic' }
    ] },
    sohar:{ head:true, openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'arabic', name:'Sohar', group:'arabic' }
    ] },
    najran_oasis:{ head:true, openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'arabic', name:'Najran', group:'arabic' }
    ] },
    tayma_oasis:{ head:true, openBefore:{ year:650, entry:'arabic' }, names:[
      { id:'arabic', name:'Tayma', group:'arabic' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
