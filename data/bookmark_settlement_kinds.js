FB.bookmarkSources.stage({"source":"data/bookmark_settlement_kinds.js","bookmarks":["476","493","568","634","711","1096","1241"],"catalogs":["settlementLayouts"],"shared":["settlementLayouts"]}, function (FBDATA) {
/* Period kinds for authored sites of the later worlds that were villages only
   because no other kind existed. One table keyed by physical site id, so the
   dated world files keep their declarations; it loads after all of them. The
   released 867 and 1066 worlds are never listed. Kinds come from
   data/settlement_kinds.js. The choices are game-scale readings of each
   place at that date, not a survey. */
window.FBDATA = window.FBDATA || {};

(function () {
  'use strict';

  var TAGS = [
    { worlds:['476', '493', '568', '634'], sites:{
      civitas:'rodez_476 andautonia_476 carlisle_493 leicester_493 canterbury_493 carmarthen_493 ' +
        'chichester_493 lincoln_493',
      castrum:'burnum_476 passau_493 chester_493 salisbury_493 qasr_ibrim_493',
      minster:'whithorn_493',
      harbor:'muscat_493 zeila_493 hormuz_outer_476',
      encampment:'atil_493 sarysu_corridor_wider_476'
    } },
    { worlds:['568', '634'], sites:{
      minster:'iona_493',
      burh:'bamburgh_493'
    } },
    { worlds:['634'], sites:{
      emporium:'ipswich_493',
      madina:'mecca_493'
    } },
    { worlds:['711'], sites:{
      civitas:'lugo_711 astorga_711 guadalajara_711 sens_711 bourges_711 vienne_711 trier_711 ' +
        'strasbourg_711 augsburg_711',
      castrum:'chester_711 passau_711 dijon_711 carcassonne_711',
      minster:'iona_711 whithorn_711 salzburg_711 st_quentin_711',
      stronghold:'dumbarton_711 derbent_711 bam_711',
      harbor:'boulogne_711 brindisi_711 acre_711 aden_711 muscat_711 sohar_711 debal_711',
      emporium:'ipswich_711 london_711 ribe_711',
      burh:'bamburgh_711 tamworth_711',
      madina:'homs_711 harran_711 raqqa_711 amman_711 qom_711 zaranj_711',
      encampment:'etelkoz_711 bolghar_711'
    } },
    { worlds:['1096', '1241'], sites:{
      minster:'geo_sankt_gallen_2658822 geo_fecamp_3018794 geo_saint_mihiel_2977948 ' +
        'geo_saint_die_des_vosges_2980827 geo_sankt_polten_2766429 geo_saint_andrews_2638864',
      stronghold:'warwick_head bamburgh luxembourg_head geo_alnwick_2657438 geo_chateaudun_3026285 ' +
        'geo_chateau_thierry_3026194 geo_coburg_2939951 geo_marburg_an_der_lahn_2873759 ' +
        'geo_ravensburg_2849802 geo_burghausen_2941279 geo_montemor_o_novo_2265888 ' +
        'geo_hisn_mansur_325330 geo_qal_at_bishah_103369',
      harbor:'geo_saint_malo_2978640 geo_porto_2735943 geo_porto_torres_3170069 ' +
        'geo_berwick_upon_tweed_2655819 geo_bizerte_2472706 oran_head',
      ribat:'geo_sousse_2464915 sale geo_arzew_2506385',
      madina:'homs_head harran_head raqqa_head amman_head qom_head manbij_head'
    } }
  ];

  function siteKinds(world) {
    var kinds = Object.create(null);
    TAGS.forEach(function (row) {
      if (row.worlds.indexOf(world) < 0) return;
      Object.keys(row.sites).forEach(function (kind) {
        row.sites[kind].split(' ').forEach(function (site) { kinds[site] = kind; });
      });
    });
    return kinds;
  }
  /* A tagged copy of a county's list, or the list itself when nothing
     changes. Only a village is retagged. */
  function tagList(list, kinds) {
    if (!Array.isArray(list)) return list;
    var out = null;
    for (var i = 0; i < list.length; i++) {
      var row = list[i];
      if (!row || row.kind !== 'village' || !kinds[row.site]) continue;
      out = out || list.slice();
      out[i] = Object.assign({}, row, { kind:kinds[row.site] });
    }
    return out || list;
  }
  /* A world's county lists sit on its province rows or in the layout it (or
     one of its revisions) names. */
  function tagWorld(world, layouts, kinds) {
    var revisions = world.revisions || {};
    var layers = [world].concat(Object.keys(revisions).map(function (id) { return revisions[id]; }));
    layers.forEach(function (layer) {
      (layer.provinces || []).forEach(function (province) {
        if (province && province.settlements) province.settlements = tagList(province.settlements, kinds);
      });
      var id = layer.settlementLayout !== undefined ? layer.settlementLayout
        : layer === world ? world.id : null;
      var layout = id && layouts && layouts[id];
      if (!layout) return;
      Object.keys(layout).forEach(function (county) {
        var tagged = tagList(layout[county], kinds);
        if (tagged !== layout[county]) layout[county] = tagged;
      });
    });
  }

  Object.keys(FBDATA.bookmarks || {}).forEach(function (id) {
    tagWorld(FBDATA.bookmarks[id], FBDATA.settlementLayouts, siteKinds(id));
  });
  /* Worlds still held as composition sources carry their own layout copies. */
  var sources = FBDATA.bookmarkCompositionSources || {};
  Object.keys(sources).forEach(function (key) {
    var input = sources[key] && sources[key].input;
    if (!input || !input.bookmark) return;
    var kinds = siteKinds(input.bookmark.id);
    tagWorld(input.bookmark, input.catalogs && input.catalogs.settlementLayouts, kinds);
    tagWorld(input.bookmark, FBDATA.settlementLayouts, kinds);
  });
})();
});
