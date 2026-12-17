/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE: BYZANTIUM AND THE BALKANS
   =========================================================================
   Names of the counties of Thrace, Greece, Anatolia, Cilicia, Cyprus and the
   Balkans for the groups whose peoples ruled, settled or wrote about them.
   The format and the join are described in data/place_names.js and in
   docs/MODDING.md (Place names by ruling culture). The sources, the
   confidence of each name and the counties left out are in
   docs/research/place-names-byzantium.md.

   The greek entry of a county is, where it has a recorded name of its own,
   the name the game gives it today in the spelling familiar in English. The
   latin entry is the Roman name where it differs. A place with no recorded name in a group has no entry for it.
   Athens, Thebes, Corinth, Sinope and Sardis are left out on purpose: no name
   in another group was found, and the greek name is the one they already have.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Thrace, Macedonia and Greece ----- */
    constantinople:{ head:true, names:[
      { id:'latin', name:'Constantinopolis', group:'latin' },
      { id:'greek', name:'Constantinople', group:'greek' },
      { id:'arabic', name:'Qustantiniyya', group:'arabic' },
      { id:'armenian', name:'Polis', group:'armenian' },
      { id:'slavic', name:'Tsarigrad', group:'slavic' },
      { id:'norse', name:'Miklagard', group:'norse' },
      { id:'turkic', name:'Kostantiniyye', group:'turkic' }
    ] },
    adrianople:{ head:true, names:[
      { id:'latin', name:'Hadrianopolis', group:'latin' },
      { id:'greek', name:'Adrianople', group:'greek' },
      { id:'slavic', name:'Odrin', group:'slavic' },
      { id:'turkic', name:'Edrine', group:'turkic' }
    ] },
    thessaloniki:{ head:true, names:[
      { id:'greek', name:'Thessalonica', group:'greek' },
      { id:'slavic', name:'Solun', group:'slavic' },
      { id:'arabic', name:'Salunik', group:'arabic' }
    ] },
    serres:{ head:true, names:[
      { id:'latin', name:'Serrhae', group:'latin' },
      { id:'greek', name:'Serres', group:'greek' },
      { id:'turkic', name:'Siroz', group:'turkic' }
    ] },
    larissa:{ head:true, names:[
      { id:'greek', name:'Larissa', group:'greek' },
      { id:'turkic', name:'Yenisehir', group:'turkic' }
    ] },
    sparta:{ head:true, names:[
      { id:'latin', name:'Lacedaemonia', group:'latin' },
      { id:'greek', name:'Sparta', group:'greek' }
    ] },
    /* Ioannina is first recorded in 879. Before that the county opens with the
       Roman region and its oracle town, whoever its main culture is. */
    ioannina:{ head:true, openBefore:{ year:879, entry:'latin' }, names:[
      { id:'latin', name:'Epirus', head:'Dodona', group:'latin' }
    ] },
    dyrrachion:{ head:true, names:[
      { id:'latin', name:'Dyrrachium', group:'latin' },
      { id:'greek', name:'Dyrrachion', group:'greek' },
      { id:'italian', name:'Durazzo', group:'italian' },
      { id:'slavic', name:'Drac', group:'slavic' }
    ] },
    /* ----- Crete and Cyprus ----- */
    candia:{ head:true, names:[
      { id:'greek_gortyna', name:'Gortyna', group:'greek', until:826, becomes:'greek' },
      { id:'greek', name:'Chandax' },
      { id:'arabic', name:'Rabd al-Khandaq', group:'arabic' },
      { id:'italian', name:'Candia', group:'italian' }
    ] },
    nicosia:{ head:true, names:[
      { id:'greek', name:'Leucosia', group:'greek' },
      { id:'armenian', name:'Nikosia', group:'armenian' },
      { id:'arabic', name:'Nikusiya', group:'arabic' }
    ] },
    /* ----- Bithynia, Anatolia and the Pontus ----- */
    nicaea:{ head:true, names:[
      { id:'greek', name:'Nicaea', group:'greek' },
      { id:'arabic', name:'Niqiyya', group:'arabic' },
      { id:'turkic', name:'Iznik', group:'turkic' }
    ] },
    dorylaion:{ head:true, names:[
      { id:'latin', name:'Dorylaeum', group:'latin' },
      { id:'greek', name:'Dorylaion', group:'greek' },
      { id:'turkic', name:'Sultanonu', group:'turkic' }
    ] },
    ancyra:{ head:true, names:[
      { id:'greek', name:'Ancyra', group:'greek' },
      { id:'arabic', name:'Qalat as-Salasil', group:'arabic' },
      { id:'turkic', name:'Enguru', group:'turkic' }
    ] },
    amorion:{ head:true, names:[
      { id:'latin', name:'Amorium', group:'latin' },
      { id:'greek', name:'Amorion', group:'greek' },
      { id:'arabic', name:'Ammuriya', group:'arabic' }
    ] },
    smyrna:{ head:true, names:[
      { id:'greek', name:'Smyrna', group:'greek' },
      { id:'turkic', name:'Izmir', group:'turkic' }
    ] },
    ephesos:{ head:true, names:[
      { id:'latin', name:'Ephesus', group:'latin' },
      { id:'greek', name:'Ephesos', group:'greek' },
      { id:'turkic', name:'Ayasuluk', group:'turkic' }
    ] },
    attaleia:{ head:true, names:[
      { id:'latin', name:'Attalea', group:'latin' },
      { id:'greek', name:'Attaleia', group:'greek' },
      { id:'turkic', name:'Antalya', group:'turkic' }
    ] },
    ikonion:{ head:true, names:[
      { id:'latin', name:'Iconium', group:'latin' },
      { id:'greek', name:'Ikonion', group:'greek' },
      { id:'turkic', name:'Konya', group:'turkic' }
    ] },
    caesarea:{ head:true, names:[
      { id:'greek', name:'Caesarea', group:'greek' },
      { id:'arabic', name:'Qaysariyya', group:'arabic' },
      { id:'turkic', name:'Kayseri', group:'turkic' }
    ] },
    sebasteia:{ head:true, names:[
      { id:'latin', name:'Sebastea', group:'latin' },
      { id:'greek', name:'Sebasteia', group:'greek' },
      { id:'armenian', name:'Sebastia', group:'armenian' },
      { id:'turkic', name:'Sivas', group:'turkic' }
    ] },
    trebizond:{ head:true, names:[
      { id:'latin', name:'Trapezus', group:'latin' },
      { id:'greek', name:'Trebizond', group:'greek' },
      { id:'armenian', name:'Trapizon', group:'armenian' },
      { id:'georgian', name:'Trapizoni', group:'georgian' },
      { id:'turkic', name:'Trabzon', group:'turkic' }
    ] },
    /* ----- Cilicia ----- */
    tarsos:{ head:true, names:[
      { id:'greek', name:'Tarsos', group:'greek' },
      { id:'arabic', name:'Tarsus', group:'arabic' },
      { id:'armenian', name:'Tarson', group:'armenian' }
    ] },
    adana:{ head:true, names:[
      { id:'greek', name:'Adana', group:'greek' },
      { id:'armenian', name:'Atana', group:'armenian' }
    ] },
    /* ----- Bulgaria and Moesia ----- */
    /* Pliska is not Abritus, which lies near Razgrad, but the 476 world uses it
       for the county. */
    pliska:{ head:true, names:[
      { id:'latin', name:'Abritus', group:'latin' },
      { id:'greek', name:'Pliskova', group:'greek' },
      { id:'slavic', name:'Pliska', group:'slavic' }
    ] },
    /* Drastar is the medieval Bulgarian name; Silistra is not recorded before
       the Ottoman period. */
    silistra:{ head:true, names:[
      { id:'latin', name:'Durostorum', group:'latin' },
      { id:'greek_dorostolon', name:'Dorostolon', group:'greek', until:1000, becomes:'greek' },
      { id:'greek', name:'Dristra' },
      { id:'slavic', name:'Drastar', group:'slavic' },
      { id:'turkic', name:'Silistre', group:'turkic' }
    ] },
    /* No latin entry: Bologna holds Bononia in that group, and the Danube fort
       had no other recorded Latin name. Its world's dated name is already
       Bononia while Latin names are in use. */
    vidin:{ head:true, names:[
      { id:'greek', name:'Vidyne', group:'greek' },
      { id:'slavic', name:'Vidin', group:'slavic' },
      { id:'hungarian', name:'Bodony', group:'hungarian' }
    ] },
    serdica:{ head:true, names:[
      { id:'latin', name:'Serdica', group:'latin' },
      { id:'slavic_sredets', name:'Sredets', group:'slavic', until:1358, becomes:'slavic' },
      { id:'slavic', name:'Sofia' }
    ] },
    philippopolis:{ head:true, names:[
      { id:'greek', name:'Philippopolis', group:'greek' },
      { id:'slavic', name:'Plovdiv', group:'slavic' },
      { id:'turkic', name:'Filibe', group:'turkic' }
    ] },
    /* ----- Macedonia, Serbia, Bosnia and Dalmatia ----- */
    skopje:{ head:true, names:[
      { id:'latin', name:'Scupi', group:'latin' },
      { id:'slavic', name:'Skopje', group:'slavic' },
      { id:'turkic', name:'Uskub', group:'turkic' }
    ] },
    ohrid:{ head:true, names:[
      { id:'latin', name:'Lychnidus', group:'latin' },
      { id:'greek_lychnidos', name:'Lychnidos', group:'greek', until:878, becomes:'greek' },
      { id:'greek', name:'Achrida' },
      { id:'slavic', name:'Ohrid', group:'slavic' }
    ] },
    /* Slavic from 550. The early starts, whose main culture is Roman or Greek,
       open with the 476 name and its settlement. */
    ras:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Dardania', head:'Arsa', group:'latin' },
      { id:'slavic', name:'Raška', group:'slavic' }
    ] },
    kotor:{ head:true, names:[
      { id:'latin', name:'Acruvium', group:'latin' },
      { id:'greek', name:'Dekatera', group:'greek' },
      { id:'italian', name:'Cattaro', group:'italian' },
      { id:'slavic', name:'Kotor', group:'slavic' }
    ] },
    bosna:{ head:true, names:[
      { id:'latin', name:'Hedum', head:'Aquae Sulphurae', group:'latin' },
      { id:'greek', name:'Bosona', group:'greek' },
      { id:'slavic', name:'Bosna', group:'slavic' }
    ] },
    /* Burnum, a Roman town near Kistanje, stands for the county in the 476
       world. */
    knin:{ head:true, names:[
      { id:'latin', name:'Burnum', group:'latin' },
      { id:'italian', name:'Tenin', group:'italian' },
      { id:'hungarian', name:'Tinin', group:'hungarian' },
      { id:'slavic', name:'Knin', group:'slavic' }
    ] },
    split:{ head:true, names:[
      { id:'latin_salona', name:'Salona', group:'latin', until:649, becomes:'latin' },
      { id:'latin', name:'Spalatum' },
      { id:'greek', name:'Aspalathos', group:'greek' },
      { id:'italian', name:'Spalato', group:'italian' },
      { id:'slavic', name:'Split', group:'slavic' }
    ] },
    zadar:{ head:true, names:[
      { id:'latin', name:'Iader', group:'latin' },
      { id:'greek', name:'Diadora', group:'greek' },
      { id:'arabic', name:'Jadara', group:'arabic' },
      { id:'gallo_romance', name:'Jadres', group:'gallo_romance' },
      { id:'italian', name:'Zara', group:'italian' },
      { id:'hungarian', name:'Zára', group:'hungarian' },
      { id:'slavic', name:'Zadar', group:'slavic' }
    ] },
    /* Andautonia, at Scitarjevo, stands for the county in the 476 world. */
    zagreb:{ head:true, names:[
      { id:'latin', name:'Andautonia', group:'latin' },
      { id:'slavic', name:'Zagreb', group:'slavic' }
    ] },
    sisak:{ head:true, names:[
      { id:'latin', name:'Siscia', group:'latin' },
      { id:'greek', name:'Siskia', group:'greek' },
      { id:'hungarian', name:'Sziszek', group:'hungarian' },
      { id:'slavic', name:'Sisak', group:'slavic' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
