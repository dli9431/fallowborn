/* Carry the completed household identities into the assembled world after
   their owning start and story sources have supplied the complete records. */
FB.bookmarkSources.stage({source:'data/bookmark_sources.js',bookmarks:['634'],catalogs:[],shared:[]}, function (FBDATA) {
  var source = FBDATA.bookmarkCompositionSources && FBDATA.bookmarkCompositionSources.autumn_634;
  if (!source || !source.input) return;
  ['damascus_household_634','ctesiphon_household_634'].forEach(function (id) {
    var unit = source.input.starts.find(function (entry) { return entry.definition.id === id; });
    var identities = unit && unit.definition.revisionIdentities && unit.definition.revisionIdentities['634'];
    if (!identities || !identities.core_identities_v3) {
      source.faults = (source.faults || []).concat(['Missing 634 household identity: ' + id]);
      return;
    }
    identities.core_courts_v4 = JSON.parse(JSON.stringify(identities.core_identities_v3));
  });
});
/* Landmarks that already stood, or lay in ruins, when each start opens. Works
   still unfinished at the start are left out. Each list joins only the named
   fresh revision, after every contributor has assembled it, so older revisions
   and the campaigns saved in them keep the world they had. A date without
   revisions carries its list on its root. A date that is not loaded, or lacks
   the named revision, is left as it is. Dates and disputed cases follow each
   building's description in data/buildings_landmarks.js. */
FB.bookmarkSources.stage({"source":"opening landmarks","bookmarks":["451","476","493","568","634","711","800","867","1066","1096","1204","1241"],"catalogs":[],"shared":[]}, function (FBDATA) {
  var S = 'standing', R = 'ruined';
  var openings = {
    '451':{ revision:null, landmarks:[['old_st_peters',S],['holy_sepulchre',S],['hagios_demetrios',S],
      ['maryam_tsion',S],['pharos_of_alexandria',S]] },
    '476':{ revision:'wider_v2', landmarks:[['old_st_peters',S],['holy_sepulchre',S],['hagios_demetrios',S],
      ['maryam_tsion',S],['pharos_of_alexandria',S]] },
    '493':{ revision:'world_v2', landmarks:[['old_st_peters',S],['holy_sepulchre',S],['hagios_demetrios',S],
      ['maryam_tsion',S],['pharos_of_alexandria',S]] },
    '568':{ revision:'eastern_courts_v3', landmarks:[['old_st_peters',S],['san_vitale',S],['hagia_sophia',S],
      ['holy_sepulchre',S],['hagios_demetrios',S],['maryam_tsion',S],['arch_of_ctesiphon',S],
      ['adur_gushnasp',S],['pharos_of_alexandria',S]] },
    '634':{ revision:'core_courts_v4', landmarks:[['old_st_peters',S],['san_vitale',S],['hagia_sophia',S],
      ['holy_sepulchre',S],['hagios_demetrios',S],['maryam_tsion',S],['arch_of_ctesiphon',S],
      ['adur_gushnasp',S],['pharos_of_alexandria',S],['uppsala_temple',S]] },
    '711':{ revision:'terrain_v2_governments_v2', landmarks:[['old_st_peters',S],['san_vitale',S],['hagia_sophia',S],
      ['holy_sepulchre',S],['hagios_demetrios',S],['zvartnots',S],['maryam_tsion',S],['dome_of_the_rock',S],
      ['great_mosque_kairouan',S],['arch_of_ctesiphon',S],['adur_gushnasp',S],['pharos_of_alexandria',S],
      ['uppsala_temple',S]] },
    '800':{ revision:'inhabited_v2_governments_v2_islamic_v1_learning_v1', landmarks:[['old_st_peters',S],
      ['san_vitale',S],['hagia_sophia',S],['holy_sepulchre',S],['hagios_demetrios',S],['zvartnots',S],
      ['maryam_tsion',S],['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
      ['great_mosque_cordoba',S],['arch_of_ctesiphon',R],['adur_gushnasp',S],['pharos_of_alexandria',S],
      ['uppsala_temple',S]] },
    '867':{ revision:'governments_v2_islamic_v1_norse_york_v1', landmarks:[['old_st_peters',S],['san_vitale',S],
      ['palatine_chapel',S],['hagia_sophia',S],['holy_sepulchre',S],['hagios_demetrios',S],['zvartnots',S],
      ['maryam_tsion',S],['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
      ['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_qarawiyyin',S],['arch_of_ctesiphon',R],
      ['adur_gushnasp',S],['pharos_of_alexandria',S],['uppsala_temple',S]] },
    '1066':{ revision:'governments_v2_islamic_v1_institutions_v1', landmarks:[['old_st_peters',S],['san_vitale',S],
      ['palatine_chapel',S],['westminster_abbey',S],['hagia_sophia',S],['holy_sepulchre',S],
      ['hagios_demetrios',S],['zvartnots',R],['ani_cathedral',S],['st_sophia_kiev',S],['st_sophia_novgorod',S],
      ['maryam_tsion',S],['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
      ['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_azhar',S],['al_qarawiyyin',S],
      ['arch_of_ctesiphon',R],['adur_gushnasp',R],['pharos_of_alexandria',S],['uppsala_temple',S]] },
    '1096':{ revision:'church_rulers_v1', landmarks:[['old_st_peters',S],['san_vitale',S],['palatine_chapel',S],
      ['st_marks_basilica',S],['westminster_abbey',S],['hagia_sophia',S],['holy_sepulchre',S],
      ['hagios_demetrios',S],['zvartnots',R],['ani_cathedral',S],['st_sophia_kiev',S],['st_sophia_novgorod',S],
      ['maryam_tsion',S],['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
      ['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_azhar',S],['al_qarawiyyin',S],
      ['arch_of_ctesiphon',R],['adur_gushnasp',R],['pharos_of_alexandria',S],['uppsala_temple',R]] },
    '1204':{ revision:'church_rulers_v1', landmarks:[['old_st_peters',S],['san_vitale',S],['palatine_chapel',S],
      ['st_marks_basilica',S],['cluny_abbey',S],['pisa_cathedral',S],['westminster_abbey',S],
      ['durham_cathedral',S],['hagia_sophia',S],['holy_sepulchre',S],['hagios_demetrios',S],['zvartnots',R],
      ['ani_cathedral',S],['st_sophia_kiev',S],['st_sophia_novgorod',S],['maryam_tsion',S],
      ['dome_of_the_rock',S],['great_mosque_damascus',S],['great_mosque_kairouan',S],
      ['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_azhar',S],['al_qarawiyyin',S],
      ['arch_of_ctesiphon',R],['adur_gushnasp',R],['pharos_of_alexandria',S]] },
    '1241':{ revision:'church_rulers_v1', landmarks:[['old_st_peters',S],['san_vitale',S],['palatine_chapel',S],
      ['santiago_cathedral',S],['st_marks_basilica',S],['cluny_abbey',S],['pisa_cathedral',S],
      ['westminster_abbey',S],['durham_cathedral',S],['hagia_sophia',S],['holy_sepulchre',S],
      ['hagios_demetrios',S],['zvartnots',R],['ani_cathedral',S],['st_sophia_kiev',S],['st_sophia_novgorod',S],
      ['maryam_tsion',S],['lalibela_churches',S],['dome_of_the_rock',S],['great_mosque_damascus',S],
      ['great_mosque_kairouan',S],['great_mosque_cordoba',S],['great_mosque_samarra',S],['al_azhar',S],
      ['al_qarawiyyin',S],['arch_of_ctesiphon',R],['adur_gushnasp',R],['pharos_of_alexandria',S]] }
  };
  // 568 and 634 are still detached composition inputs here; the others are worlds.
  function worlds(id) {
    var found = FBDATA.bookmarks[id] ? [FBDATA.bookmarks[id]] : [];
    var sources = FBDATA.bookmarkCompositionSources || {};
    Object.keys(sources).forEach(function (key) {
      var input = sources[key] && sources[key].input;
      if (input && input.bookmark && input.bookmark.id === id) found.push(input.bookmark);
    });
    return found;
  }
  Object.keys(openings).forEach(function (id) {
    return FB.bookmarkSources.scope(id, function () {
      var opening = openings[id];
      function list() {
        return opening.landmarks.map(function (row) { return { buildingId:row[0], condition:row[1] }; });
      }
      // A repeated pass over the same world is harmless; a different list is an authoring conflict.
      function declared(owner) {
        if (owner.openingLandmarks === undefined) return false;
        if (JSON.stringify(owner.openingLandmarks) === JSON.stringify(list())) return true;
        throw new Error('Conflicting opening landmarks: ' + id + '/' + (opening.revision || 'root'));
      }
      worlds(id).forEach(function (b) {
        if (opening.revision === null) {
          if (!b.revisions && !declared(b)) b.openingLandmarks = list();
          return;
        }
        var layer = b.revisions && b.revisions[opening.revision];
        if (!layer || declared(layer)) return;
        b.revisions = Object.assign({}, b.revisions);
        b.revisions[opening.revision] = Object.assign({}, layer, { openingLandmarks:list() });
      });
    });
  });
});
/* Every native date is declared explicitly. Reference-only source ids allow
   canonical shared selectors to be checked before independent publication. */
FB.bookmarkSources.finish(['451','476','493','568','634','711','800','867','1066','1096','1204','1241']);
