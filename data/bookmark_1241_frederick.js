FB.bookmarkSources.stage({"source":"data/bookmark_1241_frederick.js","bookmarks":["1241"],"catalogs":["settlementSites","settlementLayouts"],"shared":[]}, function (FBDATA) {
/* A new fresh-campaign revision preserves the original Ravenna site indices
   and generated imperial household for already matching baseline saves. */
FBDATA.bookmarkRevisionContent_frederick_1241 = {
  bookmarkId:'1241', revision:'frederick_v2',
  realms:[
    { id:'hre_1241', royalCourt:{ dynasty:'Hohenstaufen', founderId:'frederick_swabia_i', rulerFatherId:'henry_vi', rulerMotherId:'constance_sicily', spouseId:'isabella',
      members:[
        {id:'isabella',name:'Isabella of England',sex:'f',born:1214,culture:'english',religion:'catholic',spouseId:'ruler',homeProvinceId:'capua'},
        {id:'conrad',name:'Conrad IV',sex:'m',born:1228,culture:'german',religion:'catholic',fatherId:'ruler',motherId:'isabella_jerusalem',homeProvinceId:'frankfurt',spouseId:null},
        {id:'henry',name:'Henry',sex:'m',born:1238,culture:'german',religion:'catholic',fatherId:'ruler',motherId:'isabella',homeProvinceId:'capua',spouseId:null},
        {id:'margaret',name:'Margaret',sex:'f',born:1237,culture:'german',religion:'catholic',fatherId:'ruler',motherId:'isabella',homeProvinceId:'capua',spouseId:null},
        {id:'henry_vii',name:'Henry (VII)',sex:'m',born:1211,culture:'german',religion:'catholic',fatherId:'ruler',motherId:'constance_aragon',homeProvinceId:'cosenza',spouseId:null},
        {id:'enzio',name:'Enzio',sex:'m',born:1218,culture:'italian',religion:'catholic',fatherId:'ruler',homeProvinceId:'sassari',spouseId:null},
        {id:'selvaggia',name:'Selvaggia',sex:'f',born:1223,culture:'italian',religion:'catholic',fatherId:'ruler',homeProvinceId:'verona',spouseId:null},
        {id:'frederick_antioch',name:'Frederick of Antioch',sex:'m',born:1223,culture:'italian',religion:'catholic',fatherId:'ruler',homeProvinceId:'capua',spouseId:null},
        {id:'constance_hohenstaufen',name:'Constance',sex:'f',born:1230,culture:'italian',religion:'catholic',fatherId:'ruler',homeProvinceId:'capua',spouseId:null},
        {id:'manfred',name:'Manfred',sex:'m',born:1232,culture:'italian',religion:'catholic',fatherId:'ruler',homeProvinceId:'capua',spouseId:null},
        {id:'constance_aragon',name:'Constance of Aragon',sex:'f',born:1179,culture:'iberian',religion:'catholic',alive:false,died:1222},
        {id:'isabella_jerusalem',name:'Isabella II of Jerusalem',sex:'f',born:1212,culture:'frankish',religion:'catholic',alive:false,died:1228},
        {id:'henry_vi',name:'Henry VI',sex:'m',born:1165,culture:'german',religion:'catholic',alive:false,died:1197,fatherId:'barbarossa'},
        {id:'constance_sicily',name:'Constance of Sicily',sex:'f',born:1154,culture:'norman',religion:'catholic',alive:false,died:1198},
        {id:'barbarossa',name:'Frederick I Barbarossa',sex:'m',born:1122,culture:'german',religion:'catholic',alive:false,died:1190,fatherId:'frederick_swabia_ii'},
        {id:'philip_swabia',name:'Philip of Swabia',sex:'m',born:1177,culture:'german',religion:'catholic',alive:false,died:1208,fatherId:'barbarossa'},
        {id:'kunigunde_bohemia',name:'Kunigunde of Hohenstaufen',sex:'f',born:1202,culture:'german',religion:'catholic',fatherId:'philip_swabia',homeProvinceId:'praha',spouseId:null},
        {id:'elisabeth_castile',name:'Elisabeth of Swabia',sex:'f',born:1205,culture:'german',religion:'catholic',fatherId:'philip_swabia',homeProvinceId:'burgos',spouseId:null},
        {id:'frederick_swabia_ii',name:'Frederick II of Swabia',sex:'m',born:1090,culture:'german',religion:'catholic',alive:false,died:1147,fatherId:'frederick_swabia_i'},
        {id:'frederick_swabia_i',name:'Frederick I of Swabia',sex:'m',born:1050,culture:'german',religion:'catholic',alive:false,died:1105}
      ] } },
    { id:'papacy_1241', ecclesiastical:{profileId:'papal_temporal_1241',officeId:'catholic',institutionId:null} }
  ],
  layouts:{ ravenna:[
    {site:'faenza_camp_1241',name:'Faenza-area encampment',kind:'village',fill:true},
    {site:'geo_rimini_3169361',name:'Rimini',kind:'village',fill:true},
    {site:'geo_forli_3176746',name:'Forlì',kind:'village',fill:true},
    {site:'geo_cesena_3178957',name:'Cesena',kind:'village',fill:true},
    {site:'geo_san_marino_3168070',name:'San Marino',kind:'village',fill:true},
    {site:'geo_faenza_3177300',name:'Faenza',kind:'village',fill:true},
    {site:'ravenna_head',name:'Ravenna',kind:'village',fill:true}
  ] }
};

(function () {
  'use strict';
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  var b=FBDATA.bookmarks['1241'], d=FBDATA.bookmarkRevisionContent_frederick_1241;
  var source=Object.assign({},b,b.revisions.baseline,b.revisions[b.revision]);
  var realms=copy(source.realms), locations=copy(source.startLocations);
  d.realms.forEach(function (delta) {
    var r=realms.find(function (r) { return r.id===delta.id; });
    if (!r) throw new Error('Missing revised 1241 court: '+delta.id);
    Object.assign(r,copy(delta));
  });
  var layoutId='1241_frederick_v2', layouts=copy(FBDATA.settlementLayouts[source.settlementLayout]);
  Object.keys(d.layouts).forEach(function (id) { layouts[id]=copy(d.layouts[id]); });
  /* One kilometre north of the physical Faenza marker is a simulation anchor
     for the surrounding camp, not a recovered medieval camp coordinate. */
  FBDATA.settlementSites.faenza_camp_1241={x:11.87948,y:44.30007};
  FBDATA.settlementLayouts[layoutId]=layouts;
  locations.frederick_1241=['ravenna'];
  b.revisions[d.revision]={realms:realms,startLocations:locations,settlementLayout:layoutId};
  /* Keep an earlier fresh revision's explicit start list for its named starts. */
  if (source.starts) b.revisions[d.revision].starts=copy(source.starts);
  b.revision=d.revision;
})();
});
