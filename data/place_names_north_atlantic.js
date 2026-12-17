/* =========================================================================
   Fallowborn - PLACE NAMES FOR SCOTLAND, IRELAND AND THE NORTH ATLANTIC
   =========================================================================
   The counties of Scotland, the Isles, Ireland, Orkney, Shetland, Caithness,
   the Faroes and Iceland, by ruling culture. Format and rules: the header of
   data/place_names.js and docs/MODDING.md (Place names by ruling culture).
   Sources and confidence for each name: docs/research/place-names-north-atlantic.md.

   Names are the traditional forms of each language in plain spelling. The
   British and Irish counties of the early starts have a Brythonic or Pictish
   main culture, which has no names of its own where none is recorded. Their
   openBefore entry keeps the Ptolemaic name the start already showed, or the
   familiar name where no period name is known. Iceland and the Faroes had no
   settled people before the Norse apart from a few Irish monks, so they have
   no names from earlier groups. A county no start inhabits has no entry.
   ========================================================================= */
(function () {
  'use strict';
  var PLACES = {
    /* ----- Scotland ----- */
    scone:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Venicones', head:'Orrea', group:'latin' },
      { id:'gaelic', name:'Sgàin', group:'gaelic' },
      { id:'english', name:'Scone', group:'english' }
    ] },
    dundee:{ head:true, openBefore:{ year:700, entry:'english' }, names:[
      { id:'gaelic', name:'Dùn Dè', group:'gaelic' },
      { id:'english', name:'Dundee', group:'english' }
    ] },
    aberdeen:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Taexali', head:'Devana', group:'latin' },
      { id:'gaelic', name:'Obar Dheathain', group:'gaelic' },
      { id:'english', name:'Aberdeen', group:'english' }
    ] },
    elgin:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Vacomagi', head:'Tuesis', group:'latin' },
      { id:'gaelic', name:'Eilginn', group:'gaelic' },
      { id:'english', name:'Elgin', group:'english' }
    ] },
    inverness:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Decantae', group:'latin' },
      { id:'gaelic', name:'Inbhir Nis', head:'Inbhir Nis', group:'gaelic' },
      { id:'english', name:'Inverness', head:'Inverness', group:'english' }
    ] },
    edinburgh:{ head:true, names:[
      { id:'brythonic', name:'Din Eidyn', group:'brythonic' },
      { id:'gaelic', name:'Dùn Èideann', group:'gaelic' },
      { id:'english', name:'Edinburgh', group:'english' }
    ] },
    stirling:{ head:true, names:[
      { id:'brythonic', name:'Iudeu', group:'brythonic' },
      { id:'gaelic', name:'Sruighlea', group:'gaelic' },
      { id:'english', name:'Stirling', group:'english' }
    ] },
    glasgow:{ head:true, names:[
      { id:'brythonic', name:'Glasgu', group:'brythonic' },
      { id:'gaelic', name:'Glaschu', group:'gaelic' },
      { id:'english', name:'Glasgow', group:'english' }
    ] },
    dumbarton:{ head:true, names:[
      { id:'brythonic', name:'Alt Clut', group:'brythonic' },
      { id:'gaelic', name:'Dùn Breatainn', group:'gaelic' },
      { id:'english', name:'Dumbarton', group:'english' }
    ] },
    whithorn:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Novantae', head:'Lucopibia', group:'latin' },
      { id:'english', name:'Whithorn', group:'english' }
    ] },

    /* ----- The Isles ----- */
    iona:{ head:true, openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Hii', group:'latin' },
      { id:'gaelic', name:'Í Cholaim Chille', group:'gaelic' },
      { id:'english', name:'Iona', group:'english' }
    ] },
    man:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Manavia', group:'latin' },
      { id:'gaelic', name:'Mannin', group:'gaelic' },
      { id:'english', name:'Man', group:'english' }
    ] },
    lewis:{ openBefore:{ year:700, entry:'latin' }, names:[
      { id:'latin', name:'Dumna', group:'latin' },
      { id:'norse', name:'Ljóðhús', group:'norse' },
      { id:'gaelic', name:'Leòdhas', group:'gaelic' },
      { id:'english', name:'Lewis', group:'english' }
    ] },

    /* ----- Ireland ----- */
    ulaid:{ names:[
      { id:'gaelic', name:'Ulaid', group:'gaelic' },
      { id:'english', name:'Ulster', group:'english' }
    ] },
    tir_eoghain:{ names:[
      { id:'gaelic', name:'Tír Eoghain', group:'gaelic' },
      { id:'english', name:'Tyrone', group:'english' }
    ] },
    tara:{ head:true, names:[
      { id:'gaelic', name:'Teamhair', group:'gaelic' },
      { id:'english', name:'Tara', group:'english' }
    ] },
    dublin:{ head:true, names:[
      { id:'norse', name:'Dyflin', group:'norse' },
      { id:'gaelic', name:'Baile Átha Cliath', group:'gaelic' },
      { id:'english', name:'Dublin', group:'english' }
    ] },
    kilkenny:{ head:true, names:[
      { id:'gaelic', name:'Cill Chainnigh', group:'gaelic' },
      { id:'english', name:'Kilkenny', group:'english' }
    ] },
    wexford:{ head:true, names:[
      { id:'gaelic', name:'Loch Garman', group:'gaelic' },
      { id:'english', name:'Wexford', group:'english' }
    ] },
    galway:{ head:true, names:[
      { id:'gaelic', name:'Gaillimh', group:'gaelic' },
      { id:'english', name:'Galway', group:'english' }
    ] },
    tuam:{ head:true, names:[
      { id:'gaelic', name:'Tuaim', group:'gaelic' },
      { id:'english', name:'Tuam', group:'english' }
    ] },
    roscommon:{ head:true, names:[
      { id:'gaelic', name:'Ros Comáin', group:'gaelic' },
      { id:'english', name:'Roscommon', group:'english' }
    ] },
    cashel:{ head:true, names:[
      { id:'gaelic', name:'Caiseal', group:'gaelic' },
      { id:'english', name:'Cashel', group:'english' }
    ] },
    cork:{ head:true, names:[
      { id:'gaelic', name:'Corcaigh', group:'gaelic' },
      { id:'english', name:'Cork', group:'english' }
    ] },
    limerick:{ head:true, names:[
      { id:'norse', name:'Hlymrekr', group:'norse' },
      { id:'gaelic', name:'Luimneach', group:'gaelic' },
      { id:'english', name:'Limerick', group:'english' }
    ] },

    /* ----- The northern isles and the Faroes ----- */
    caithness:{ head:true, names:[
      { id:'norse', name:'Katanes', group:'norse' },
      { id:'gaelic', name:'Gallaibh', group:'gaelic' },
      { id:'english', name:'Caithness', group:'english' }
    ] },
    orkney:{ names:[
      { id:'norse', name:'Orkneyjar', group:'norse' },
      { id:'gaelic', name:'Arcaibh', group:'gaelic' },
      { id:'english', name:'Orkney', group:'english' }
    ] },
    shetland:{ names:[
      { id:'norse', name:'Hjaltland', group:'norse' },
      { id:'english', name:'Shetland', group:'english' }
    ] },
    faroes:{ names:[
      { id:'norse', name:'Færeyjar', group:'norse' },
      { id:'english', name:'Faroes', group:'english' }
    ] },

    /* ----- Iceland: Norse names only; the highlands and the southern coast have none ----- */
    iceland_southwest:{ names:[
      { id:'norse', name:'Reykjavík', group:'norse' }
    ] },
    iceland_west:{ names:[
      { id:'norse', name:'Breiðafjörður', group:'norse' }
    ] },
    iceland_northwest:{ names:[
      { id:'norse', name:'Vestfirðir', group:'norse' }
    ] },
    iceland_north:{ names:[
      { id:'norse', name:'Eyjafjörður', group:'norse' }
    ] },
    iceland_east:{ names:[
      { id:'norse', name:'Austfirðir', group:'norse' }
    ] }
  };
  Object.keys(PLACES).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.placeNames, id)) {
      throw new Error('County already has place names: ' + id);
    }
    FBDATA.placeNames[id] = PLACES[id];
  });
})();
