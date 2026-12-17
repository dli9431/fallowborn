/* =========================================================================
   Fallowborn - PLACE NAMES BY RULING CULTURE: NORTH AFRICA, THE SAHARA,
   NUBIA AND ETHIOPIA
   =========================================================================
   The counties of the Maghreb, Libya, the Saharan oases, Nubia and the
   Ethiopian highlands. The format and the rules are those of
   data/place_names.js. Each county belongs to this file alone. The research
   record is docs/research/place-names-africa.md.

   The Arabic group also serves Berber rulers. Where today's county name is
   already the usual spelling of the Arabic name (Tunis, Kairouan, Fes) the
   Arabic entry keeps it. Where a Muslim foundation replaced an older place,
   the Arabic entry ages from the older name into the new one on its founding
   year. Counties whose main culture has no names of its own (the Mauri
   kingdoms, or Berber rulers before the Arabic group begins in 632) open with
   the Latin entry through openBefore.

   The Sahelian counties (jenne_district, gao_district, chad_lakeshore,
   kumbi_district, timbuktu_district) have no entry: their peoples belong to
   no name group yet. See the research record.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Ifriqiya and Tripolitania ----- */
    tunis:{ head:true, names:[
      { id:'latin', name:'Carthage', group:'latin' },
      { id:'arabic', name:'Tunis', group:'arabic' }
    ] },
    kairouan:{ head:true, names:[
      { id:'latin', name:'Byzacena', head:'Sufetula', group:'latin' },
      { id:'arabic', name:'Kairouan', group:'arabic' }
    ] },
    tripoli:{ head:true, names:[
      { id:'latin', name:'Oea', group:'latin' },
      { id:'arabic', name:'Tarabulus al-Gharb', group:'arabic' }
    ] },
    sirte:{ head:true, names:[
      { id:'latin', name:'Macomades', group:'latin' },
      { id:'arabic', name:'Surt', group:'arabic' }
    ] },
    /* Greek in the early starts, but Berenike is the Latin Berenice again. */
    barqa:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Berenice', group:'latin' },
      { id:'arabic', name:'Barqa', group:'arabic' }
    ] },
    /* ----- Morocco ----- */
    /* Walili is the Arabic form of Volubilis; Idris I founded Fes in 789. */
    fes:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Volubilis', group:'latin' },
      { id:'arabic_walili', name:'Walili', group:'arabic', until:788, becomes:'arabic' },
      { id:'arabic', name:'Fes' }
    ] },
    tangier:{ head:true, names:[
      { id:'latin', name:'Tingis', group:'latin' },
      { id:'arabic', name:'Tanja', group:'arabic' }
    ] },
    aghmat:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Atlas', head:'Aghmat', group:'latin' },
      { id:'arabic', name:'Aghmat', head:'Aghmat', group:'arabic' }
    ] },
    sale:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Sala', group:'latin' },
      { id:'arabic', name:'Salé', group:'arabic' }
    ] },
    /* The oasis region of the Tafilalt came first; Sijilmasa was founded in
       757 by the Midrarids. */
    sijilmasa:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Ger', group:'latin' },
      { id:'arabic_tafilalt', name:'Tafilalt', group:'arabic', until:756, becomes:'arabic' },
      { id:'arabic', name:'Sijilmasa' }
    ] },
    draa_oases:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Daras', head:'Foum Larjam', group:'latin' },
      { id:'arabic', name:'Wadi Dara', group:'arabic' }
    ] },
    /* ----- Algeria ----- */
    tlemcen:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Pomaria', group:'latin' },
      { id:'arabic', name:'Tlemcen', group:'arabic' }
    ] },
    /* Tingartia was the Roman station; Tahert became the Rustamid capital in
       the 760s or 770s, the sources differ. */
    tahert:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Bavares', head:'Columnata', group:'latin' },
      { id:'arabic_tingartia', name:'Tingartia', group:'arabic', until:760, becomes:'arabic' },
      { id:'arabic', name:'Tahert' }
    ] },
    /* Buluggin ibn Ziri founded Jazair Bani Mazghanna in 972 on the ruins of
       Icosium. */
    algiers:{ head:true, names:[
      { id:'latin', name:'Icosium', group:'latin' },
      { id:'arabic_icosium', name:'Icosium', group:'arabic', until:971, becomes:'arabic' },
      { id:'arabic', name:'Jazair Bani Mazghanna' }
    ] },
    /* Cirta was renamed Constantina after 313. */
    constantine:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Constantina', group:'latin' },
      { id:'arabic', name:'Qusantina', group:'arabic' }
    ] },
    oran:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Portus Magnus', group:'latin' },
      { id:'arabic', name:'Oran', group:'arabic' }
    ] },
    /* ----- The oases of Libya ----- */
    garama:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Garama', group:'latin' },
      { id:'arabic', name:'Jarma', group:'arabic' }
    ] },
    ghadames_oasis:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Cidamus', group:'latin' },
      { id:'arabic', name:'Ghadamis', group:'arabic' }
    ] },
    awjila_oasis:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Augila', group:'latin' },
      { id:'arabic', name:'Awjila', group:'arabic' }
    ] },
    /* ----- Nubia and Ethiopia ----- */
    /* Makouria is the Greek name of the kingdom; Tungul is the Old Nubian
       name of its capital. Until the Old Nubian texts begin the Nubian entry
       keeps the Greek region name. */
    dongola:{ names:[
      { id:'greek', name:'Makouria', group:'greek' },
      { id:'nubian_early', name:'Makouria', head:'Tungul', group:'nubian', until:700, becomes:'nubian' },
      { id:'nubian', name:'Tungul', head:'Tungul' }
    ] },
    soba:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Alodia', head:'Alwa', group:'latin' }
    ] },
    axum:{ head:true, names:[
      { id:'ethiopic', name:'Axum', group:'ethiopic' }
    ] },
    lalibela:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Agau', head:'Beta Samati', group:'latin' }
    ] },
    qasr_ibrim:{ head:true, names:[
      { id:'latin', name:'Primis', group:'latin' },
      { id:'nubian_early', name:'Primis', group:'nubian', until:700, becomes:'nubian' },
      { id:'nubian', name:'Silmi' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
