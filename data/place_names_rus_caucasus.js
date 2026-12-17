/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE: RUS, THE STEPPE AND THE CAUCASUS
   =========================================================================
   The names of 33 counties of Rus, the Pontic and Caspian steppe and the
   Caucasus under each group of cultures that ruled them, in the format
   docs/MODDING.md describes (Place names by ruling culture). The groups are
   in data/place_names.js. Sources, confidence and the doubtful cases:
   docs/research/place-names-rus-caucasus.md.

   slavic      the name the county has today (data/counties.js), which is the
               name its Slavic speakers gave it, except Sarkel and Cherson,
               which the Rus called Belaya Vezha and Korsun, and Minsk, which
               was Menesk until the 16th century.
   norse       the names of the Icelandic sagas for the Rus towns.
   greek       the names of Constantine Porphyrogenitus and the Byzantine
               notitiae, and Hermonassa, Sebastopolis and Cherson.
   turkic      the Khazar and Bulgar names the county has today.
   arabic      the names of the Arabic geographers, as Bab al-Abwab.
   persian     Darband.
   hungarian   Etelkoz.
   armenian    the Armenian names.
   georgian    the Georgian names.

   Magas, Upper Kama, Vychegda and Onega have no entry. A county with no entry
   for a group keeps the name it has. The Finnic cultures that held the
   northern counties in the early starts have no recorded name for them, so
   those starts keep their own district names. Keep entry ids stable and each
   definition a literal object so the translation extractor can read it.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ---------- The north: Novgorod, Ladoga, Pskov and the upper Volga ---------- */
    novgorod:{ head:true, names:[
      { id:'slavic', name:'Novgorod', group:'slavic' },
      { id:'norse', name:'Holmgard', group:'norse' }
    ] },
    ladoga:{ head:true, names:[
      { id:'slavic', name:'Ladoga', group:'slavic' },
      { id:'norse', name:'Aldeigjuborg', group:'norse' }
    ] },
    pskov:{ head:true, names:[
      { id:'slavic', name:'Pskov', group:'slavic' }
    ] },
    rostov:{ head:true, names:[
      { id:'slavic', name:'Rostov', group:'slavic' },
      { id:'norse', name:'Rostofa', group:'norse' }
    ] },
    suzdal:{ head:true, names:[
      { id:'slavic', name:'Suzdal', group:'slavic' },
      { id:'norse', name:'Surdalar', group:'norse' }
    ] },
    beloozero:{ head:true, names:[
      { id:'slavic', name:'Beloozero', group:'slavic' }
    ] },
    /* ---------- The upper Dnieper and Dvina ---------- */
    smolensk:{ head:true, names:[
      { id:'slavic', name:'Smolensk', group:'slavic' },
      { id:'norse', name:'Smaleskja', group:'norse' },
      { id:'greek', name:'Miliniska', group:'greek' }
    ] },
    polotsk:{ head:true, names:[
      { id:'slavic', name:'Polotsk', group:'slavic' },
      { id:'norse', name:'Pallteskja', group:'norse' }
    ] },
    vitebsk:{ head:true, names:[
      { id:'slavic', name:'Vitebsk', group:'slavic' }
    ] },
    /* ---------- The middle Dnieper and Desna ---------- */
    kiev:{ head:true, names:[
      { id:'slavic', name:'Kiev', group:'slavic' },
      { id:'norse', name:'Kaenugard', group:'norse' },
      { id:'greek', name:'Kioava', group:'greek' }
    ] },
    pereyaslavl:{ head:true, names:[
      { id:'slavic', name:'Pereyaslavl', group:'slavic' }
    ] },
    chernigov:{ head:true, names:[
      { id:'slavic', name:'Chernigov', group:'slavic' }
    ] },
    kursk:{ head:true, names:[
      { id:'slavic', name:'Kursk', group:'slavic' }
    ] },
    /* ---------- Turov, Minsk and Volhynia ---------- */
    turov:{ head:true, names:[
      { id:'slavic', name:'Turov', group:'slavic' }
    ] },
    /* Menesk is the form of the chronicles from 1067; Minsk is recorded from
       the 16th century and replaced it in official use in the 18th. */
    minsk:{ head:true, names:[
      { id:'slavic_menesk', name:'Menesk', group:'slavic', until:1500, becomes:'slavic' },
      { id:'slavic', name:'Minsk' }
    ] },
    volodymyr:{ head:true, names:[
      { id:'slavic', name:'Volodymyr', group:'slavic' }
    ] },
    lutsk:{ head:true, names:[
      { id:'slavic', name:'Lutsk', group:'slavic' }
    ] },
    /* ---------- The Pontic and Caspian steppe ---------- */
    /* Etelkoz is a region, so its main settlement keeps the name it has. The
       Hungarian group is in use only from 895, before which the Magyar
       county keeps the name its world gives it. */
    etelkoz:{ names:[
      { id:'hungarian', name:'Etelköz', group:'hungarian' },
      { id:'greek', name:'Atelkuzu', group:'greek' }
    ] },
    atil:{ head:true, names:[
      { id:'turkic', name:'Atil', group:'turkic' },
      { id:'arabic', name:'Itil', group:'arabic' }
    ] },
    sarkel:{ head:true, names:[
      { id:'turkic', name:'Sarkel', group:'turkic' },
      { id:'slavic', name:'Belaya Vezha', group:'slavic' }
    ] },
    /* Hermonassa was the Greek colony; Tamatarcha grew from the Khazar fortress
       built in the 7th century. */
    tmutarakan:{ head:true, names:[
      { id:'greek_hermonassa', name:'Hermonassa', group:'greek', until:650, becomes:'greek' },
      { id:'greek', name:'Tamatarcha' },
      { id:'turkic', name:'Tamantarkhan', group:'turkic' },
      { id:'arabic', name:'Samkarsh al-Yahud', group:'arabic' },
      { id:'slavic', name:'Tmutarakan', group:'slavic' }
    ] },
    samandar:{ head:true, names:[
      { id:'arabic', name:'Samandar', group:'arabic' }
    ] },
    derbent:{ head:true, names:[
      { id:'arabic', name:'Bab al-Abwab', group:'arabic' },
      { id:'persian', name:'Darband', group:'persian' }
    ] },
    cherson:{ head:true, names:[
      { id:'greek', name:'Cherson', group:'greek' },
      { id:'slavic', name:'Korsun', group:'slavic' }
    ] },
    /* ---------- The Volga and Kama Bulgars ---------- */
    bolghar:{ head:true, names:[
      { id:'turkic', name:'Bolghar', group:'turkic' }
    ] },
    bilyar:{ head:true, names:[
      { id:'turkic', name:'Bilyar', group:'turkic' }
    ] },
    /* ---------- Armenia ---------- */
    van:{ head:true, names:[
      { id:'armenian', name:'Van', group:'armenian' },
      { id:'greek', name:'Eua', group:'greek' }
    ] },
    /* Shirak is the district that Ani lay in. Ani became the Bagratid capital
       in 961. */
    ani:{ head:true, names:[
      { id:'armenian_shirak', name:'Shirak', head:'Ani', group:'armenian', until:960, becomes:'armenian' },
      { id:'armenian', name:'Ani' }
    ] },
    kars:{ head:true, names:[
      { id:'armenian', name:'Kars', group:'armenian' },
      { id:'georgian', name:'Karsi', group:'georgian' }
    ] },
    dvin:{ head:true, names:[
      { id:'armenian', name:'Dvin', group:'armenian' },
      { id:'arabic', name:'Dabil', group:'arabic' },
      { id:'greek', name:'Doubios', group:'greek' }
    ] },
    /* ---------- Georgia ---------- */
    /* Mtskheta was the capital of Iberia until Dachi (522 to 534) moved it to
       Tbilisi. */
    tbilisi:{ head:true, names:[
      { id:'georgian_mtskheta', name:'Mtskheta', group:'georgian', until:522, becomes:'georgian' },
      { id:'georgian', name:'Tbilisi' },
      { id:'arabic', name:'Tiflis', group:'arabic' }
    ] },
    kutaisi:{ head:true, names:[
      { id:'georgian', name:'Kutaisi', group:'georgian' }
    ] },
    sukhumi:{ head:true, names:[
      { id:'georgian', name:'Tskhumi', group:'georgian' },
      { id:'greek', name:'Sebastopolis', group:'greek' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
