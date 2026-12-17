/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE: PERSIA, CENTRAL ASIA AND SINDH
   =========================================================================
   Iran, Khorasan, Afghanistan, Transoxiana, Khwarazm, Makran and Sind. The
   format and the join are described in docs/MODDING.md (Place names by
   ruling culture); the sources, confidence and doubtful cases of every name
   are in docs/research/place-names-persia.md.

   The persian group also names the Sogdian, Bactrian, Chorasmian and Makran
   communities, which descend from persian here and have no group of their
   own. A Persian name that replaced an older one ages into it after 649, the
   end of Sasanian rule, the same cut-off the worlds' own dated names use.

   A county with no entry keeps the name its world gives it: rasht,
   shebar_valley, gomal_valley, thar_margin, nurata_foothills, lower_syr_darya
   and sarysu_corridor have no name recorded for any group that ruled them.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Jibal and Azerbaijan ----- */
    rayy:{ head:true, names:[
      { id:'greek', name:'Rhagai', group:'greek' },
      { id:'persian', name:'Ray', group:'persian' },
      { id:'arabic', name:'Rayy', group:'arabic' }
    ] },
    qazvin:{ head:true, names:[
      { id:'persian_early', name:'Shad Shapur', group:'persian', until:649, becomes:'persian' },
      { id:'persian', name:'Qazvin' },
      { id:'arabic', name:'Qazwin', group:'arabic' }
    ] },
    hamadan:{ head:true, names:[
      { id:'greek', name:'Ecbatana', group:'greek' },
      { id:'persian', name:'Hamadan', group:'persian' },
      { id:'arabic', name:'Hamadhan', group:'arabic' }
    ] },
    isfahan:{ head:true, names:[
      { id:'greek', name:'Aspadana', group:'greek' },
      { id:'persian_early', name:'Spahan', group:'persian', until:649, becomes:'persian' },
      { id:'persian', name:'Isfahan' },
      { id:'arabic', name:'Isbahan', group:'arabic' }
    ] },
    qom:{ head:true, names:[
      { id:'persian_early', name:'Goyman', group:'persian', until:649, becomes:'persian' },
      { id:'persian', name:'Qom' },
      { id:'arabic', name:'Qumm', group:'arabic' }
    ] },
    tabriz:{ head:true, names:[
      { id:'persian', name:'Tabriz', group:'persian' }
    ] },
    ardabil:{ head:true, names:[
      { id:'persian', name:'Ardabil', group:'persian' }
    ] },
    /* ----- Fars and Kirman ----- */
    shiraz:{ head:true, names:[
      { id:'persian_early', name:'Pars', head:'Seraz', group:'persian', until:649, becomes:'persian' },
      { id:'persian', name:'Shiraz' }
    ] },
    istakhr:{ head:true, names:[
      { id:'persian', name:'Istakhr', group:'persian' }
    ] },
    kerman:{ head:true, names:[
      { id:'persian_early', name:'Kirman', head:'Veh Ardashir', group:'persian', until:649, becomes:'persian' },
      { id:'persian', name:'Kerman' },
      { id:'arabic', name:'Kirman', head:'Bardasir', group:'arabic' }
    ] },
    bam:{ head:true, names:[
      { id:'persian', name:'Bam', group:'persian' },
      { id:'arabic', name:'Bamm', group:'arabic' }
    ] },
    hormuz:{ head:true, names:[
      { id:'greek', name:'Harmozeia', group:'greek' },
      { id:'persian', name:'Hormuz', group:'persian' },
      { id:'arabic', name:'Hurmuz', group:'arabic' }
    ] },
    /* ----- Khorasan, Herat and Sistan ----- */
    merv:{ head:true, names:[
      { id:'persian', name:'Merv', group:'persian' },
      { id:'arabic', name:'Marw al-Shahijan', group:'arabic' }
    ] },
    nishapur:{ head:true, names:[
      { id:'persian_early', name:'Abarshahr', head:'Nev-Shapur', group:'persian', until:800, becomes:'persian' },
      { id:'persian', name:'Nishapur' },
      { id:'arabic', name:'Naysabur', group:'arabic' }
    ] },
    herat:{ head:true, names:[
      { id:'persian', name:'Herat', group:'persian' },
      { id:'arabic', name:'Harat', group:'arabic' }
    ] },
    ghor:{ names:[
      { id:'persian', name:'Ghor', group:'persian' }
    ] },
    sarakhs_oasis:{ head:true, names:[
      { id:'persian', name:'Sarakhs', group:'persian' }
    ] },
    central_iran_oases:{ head:true, names:[
      { id:'persian', name:'Kashan', group:'persian' },
      { id:'arabic', name:'Qashan', group:'arabic' }
    ] },
    eastern_iran_oases:{ head:true, names:[
      { id:'persian', name:'Tabas', group:'persian' },
      { id:'arabic', name:'Tabas al-Tamr', group:'arabic' }
    ] },
    zaranj:{ head:true, names:[
      { id:'persian', name:'Zaranj', group:'persian' }
    ] },
    bust:{ head:true, names:[
      { id:'persian', name:'Bust', group:'persian' }
    ] },
    /* ----- Bactria, Zabulistan and Kabul ----- */
    balkh:{ head:true, names:[
      { id:'persian', name:'Balkh', group:'persian' }
    ] },
    termez:{ head:true, names:[
      { id:'persian', name:'Termez', group:'persian' },
      { id:'arabic', name:'Tirmidh', group:'arabic' }
    ] },
    kandahar:{ head:true, names:[
      { id:'greek', name:'Arachosia', head:'Alexandria in Arachosia', group:'greek' },
      { id:'persian', name:'Kandahar', group:'persian' }
    ] },
    ghazni:{ head:true, names:[
      { id:'greek', name:'Gazaca', group:'greek' },
      { id:'persian', name:'Ghazni', group:'persian' }
    ] },
    kabul:{ head:true, names:[
      { id:'greek', name:'Kophen', group:'greek' },
      { id:'persian', name:'Kabul', group:'persian' }
    ] },
    bamiyan:{ head:true, names:[
      { id:'persian', name:'Bamiyan', group:'persian' }
    ] },
    /* ----- Transoxiana and Khwarazm ----- */
    bukhara:{ head:true, names:[
      { id:'persian', name:'Bukhara', group:'persian' }
    ] },
    samarkand:{ head:true, names:[
      { id:'persian', name:'Samarkand', group:'persian' }
    ] },
    usrushana:{ head:true, names:[
      { id:'persian', name:'Usrushana', head:'Bunjikat', group:'persian' },
      { id:'arabic', name:'Ushrusana', head:'Bunjikath', group:'arabic' }
    ] },
    /* Tashkent is recorded from about 1000; before it a Turkic ruler used
       the older name of the place. */
    chach:{ head:true, names:[
      { id:'persian', name:'Chach', group:'persian' },
      { id:'arabic', name:'Shash', group:'arabic' },
      { id:'turkic_early', name:'Chach', group:'turkic', until:1000, becomes:'turkic' },
      { id:'turkic', name:'Tashkent' }
    ] },
    kath_district:{ head:true, names:[
      { id:'persian', name:'Kath', group:'persian' }
    ] },
    gurganj_district:{ head:true, names:[
      { id:'persian', name:'Gurganj', group:'persian' },
      { id:'arabic', name:'Jurjaniyah', group:'arabic' }
    ] },
    /* ----- The Caspian ----- */
    amol:{ head:true, names:[
      { id:'persian', name:'Amol', group:'persian' },
      { id:'arabic', name:'Amul', group:'arabic' }
    ] },
    gorgan:{ head:true, names:[
      { id:'persian', name:'Gorgan', group:'persian' },
      { id:'arabic', name:'Jurjan', group:'arabic' }
    ] },
    /* ----- Makran and Sind ----- */
    tiz:{ head:true, names:[
      { id:'arabic', name:'Tiz', group:'arabic' }
    ] },
    panjgur:{ head:true, names:[
      { id:'arabic', name:'Fannazbur', group:'arabic' }
    ] },
    qusdar:{ head:true, names:[
      { id:'arabic', name:'Qusdar', group:'arabic' }
    ] },
    mansura:{ head:true, names:[
      { id:'arabic', name:'Mansura', group:'arabic' }
    ] },
    debal:{ head:true, names:[
      { id:'greek', name:'Patalene', head:'Barbarikon', group:'greek' },
      { id:'arabic', name:'Daybul', group:'arabic' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
