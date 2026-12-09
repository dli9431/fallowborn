FB.bookmarkSources.stage({"source":"data/bookmark_church_rulers.js","bookmarks":["1096","1204","1241"],"catalogs":["ecclesiasticalProfiles","religiousActivities","religiousPatronage"],"shared":["religiousActivities","religiousPatronage"]}, function (FBDATA) {
/* Bishops and one abbess who governed their own land, as vassals of the Empire
   or of England. Each has one county, a chapter and a lay protector. Birth years
   are estimates unless docs/research/church-rulers.md says otherwise, and the
   protector is whoever holds the named county, not a documented advocate.

   Only a new campaign opens this way. Every earlier revision keeps its map.

   Each row of realms:
     capital    the county the office holds
     holder     who holds the office, with culture where it is not the county's
     abbey      true for a nuns' house, whose head is an abbess
     protector  the neighboring county whose lord protects the land */
window.FBDATA = window.FBDATA || {};

/* The superior keeps the office's full dues and men, in a vacancy too. */
FBDATA.churchRulerProfiles = {
  church_lordship:{ name:'Church lordship under a lay superior', source:'local_office',
    chapter:true, layRecognition:true, appointmentCost:0, recognitionCost:0,
    reserve:10, revenueRate:1, levyRate:1,
    interim:['revenue','peace','defence','levy'], reserved:['war','treaty','grant','extraordinary_tax','pledge'],
    powers:['ban','peace','revenue'] }
};

FBDATA.bookmarkRevisionContent_church_rulers_1096 = {
  bookmarkId:'1096', revision:'church_rulers_v1',
  realms:[
    {id:'liege_bishopric_1096',name:'Bishopric of Liège',capital:'liege',color:'#9a5f7c',liege:'hre_1096',
      holder:{name:'Otbert',born:1050},protector:'aachen'},
    {id:'utrecht_bishopric_1096',name:'Bishopric of Utrecht',capital:'utrecht',color:'#7f9a5f',liege:'hre_1096',
      holder:{name:'Conrad of Swabia',born:1042},protector:'amsterdam'},
    {id:'bamberg_bishopric_1096',name:'Bishopric of Bamberg',capital:'bamberg',color:'#a8894f',liege:'hre_1096',
      holder:{name:'Rupert',born:1042},protector:'erfurt'},
    {id:'bremen_archbishopric_1096',name:'Archbishopric of Bremen',capital:'bremen',color:'#5f8f9a',liege:'hre_1096',
      holder:{name:'Liemar',born:1038},protector:'groningen'}
  ]
};

FBDATA.bookmarkRevisionContent_church_rulers_1204 = {
  bookmarkId:'1204', revision:'church_rulers_v1',
  realms:[
    {id:'trier_archbishopric_1204',name:'Archbishopric of Trier',capital:'trier',color:'#8f6a9a',liege:'hre_1204',
      holder:{name:'John',born:1145},protector:'luxembourg'},
    {id:'liege_bishopric_1204',name:'Bishopric of Liège',capital:'liege',color:'#9a5f7c',liege:'hre_1204',
      holder:{name:'Hugh of Pierrepont',born:1165},protector:'aachen'},
    {id:'utrecht_bishopric_1204',name:'Bishopric of Utrecht',capital:'utrecht',color:'#7f9a5f',liege:'hre_1204',
      holder:{name:'Dirk van Are',born:1160},protector:'amsterdam'},
    {id:'wurzburg_bishopric_1204',name:'Bishopric of Würzburg',capital:'wurzburg',color:'#b0704f',liege:'hre_1204',
      holder:{name:'Heinrich',born:1150},protector:'erfurt'},
    {id:'salzburg_archbishopric_1204',name:'Archbishopric of Salzburg',capital:'salzburg',color:'#5f7f9a',liege:'hre_1204',
      holder:{name:'Eberhard of Regensberg',born:1170},protector:'klagenfurt'},
    {id:'durham_bishopric_1204',name:'Bishopric of Durham',capital:'durham',color:'#8a5f9a',liege:'england_1204',
      holder:{name:'Philip of Poitou',born:1150,culture:'norman'},protector:'bamburgh'}
  ]
};

FBDATA.bookmarkRevisionContent_church_rulers_1241 = {
  bookmarkId:'1241', revision:'church_rulers_v1',
  realms:[
    {id:'cologne_archbishopric_1241',name:'Archbishopric of Köln',capital:'cologne',color:'#a05a5a',liege:'hre_1241',
      holder:{name:'Konrad of Hochstaden',born:1205},protector:'koblenz'},
    {id:'mainz_archbishopric_1241',name:'Archbishopric of Mainz',capital:'mainz',color:'#a8894f',liege:'hre_1241',
      holder:{name:'Siegfried of Eppstein',born:1195},protector:'worms'},
    {id:'trier_archbishopric_1241',name:'Archbishopric of Trier',capital:'trier',color:'#8f6a9a',liege:'hre_1241',
      holder:{name:'Dietrich of Wied',born:1175},protector:'luxembourg'},
    {id:'liege_bishopric_1241',name:'Bishopric of Liège',capital:'liege',color:'#9a5f7c',liege:'hre_1241',
      holder:{name:'Robert of Thourotte',born:1195},protector:'aachen'},
    {id:'utrecht_bishopric_1241',name:'Bishopric of Utrecht',capital:'utrecht',color:'#7f9a5f',liege:'hre_1241',
      holder:{name:'Otto of Holland',born:1200},protector:'amsterdam'},
    {id:'wurzburg_bishopric_1241',name:'Bishopric of Würzburg',capital:'wurzburg',color:'#b0704f',liege:'hre_1241',
      holder:{name:'Hermann of Lobdeburg',born:1190},protector:'erfurt'},
    {id:'salzburg_archbishopric_1241',name:'Archbishopric of Salzburg',capital:'salzburg',color:'#5f7f9a',liege:'hre_1241',
      holder:{name:'Eberhard of Regensberg',born:1170},protector:'munich'},
    {id:'zurich_abbey_1241',name:'Abbey of Zürich',capital:'zurich',color:'#6f9a8a',liege:'hre_1241',
      holder:{name:'Judenta of Hagenbuch',born:1195},abbey:true,protector:'konstanz'}
  ]
};

(function () {
  'use strict';
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  function byId(rows, id) { return rows.filter(function (row) { return row.id === id; })[0]; }
  Object.assign(FBDATA.ecclesiasticalProfiles, FBDATA.churchRulerProfiles);

  /* The realm, its office and its chapter from one row above. */
  function add(d, row, provinces, realms, institutions, layout) {
    var county = byId(provinces, row.capital), liege = byId(realms, row.liege);
    var site = county && (county.settlements || layout[row.capital] || [])[0];
    if (!liege || !site || !byId(provinces, row.protector)) throw new Error('Missing church ruler county: ' + d.bookmarkId + '/' + row.id);
    var culture = row.holder.culture || county.culture, chapterId = row.id + '_chapter', officeId = row.id + '_office';
    var seat = { city:county.name, provinceId:row.capital, site:site.site, culture:culture, religion:'catholic' };
    county.realm = row.id;
    institutions[row.id] = Object.assign({ kind:'see', officeId:officeId, officeSystem:null, chapterId:chapterId,
      jurisdictionIds:[row.capital], officeProfile:{ holderSex:row.abbey ? 'f' : 'm', holderRole:row.abbey ? 'monk' : 'priest', minAge:30 },
      representative:{ name:row.holder.name, born:row.holder.born } }, seat);
    institutions[chapterId] = Object.assign({ kind:'congregation' }, seat);
    var realm = { id:row.id, name:row.name, capital:row.capital, color:row.color, aggression:0, rank:1, religion:'catholic',
      government:'ecclesiastical_principality', liege:row.liege,
      ruler:{ name:row.holder.name, sex:row.abbey ? 'f' : 'm', culture:culture, born:row.holder.born, mar:5, trait:'patient' },
      ecclesiastical:{ profileId:'church_lordship', officeId:officeId, institutionId:row.id },
      churchOpening:{ recognized:true, protector:row.protector } };
    if (liege.techTraditions) realm.techTraditions = liege.techTraditions.slice();
    realms.push(realm);
  }
  /* A nonempty openings list matches exact revisions, so the new one keeps what
     its source offers. Events of every date name these rows, so the stage above
     keeps both tables shared instead of giving the rows to these three dates. */
  function carryOpenings(id, source, revision) {
    [FBDATA.religiousActivities, FBDATA.religiousPatronage].forEach(function (table) {
      Object.keys(table || {}).forEach(function (key) {
        var openings = table[key].openings;
        function names(rev) { return openings.some(function (o) { return o.id === id && o.revision === rev; }); }
        if (names(source) && !names(revision)) openings.push({ id:id, revision:revision });
      });
    });
  }
  [FBDATA.bookmarkRevisionContent_church_rulers_1096, FBDATA.bookmarkRevisionContent_church_rulers_1204,
    FBDATA.bookmarkRevisionContent_church_rulers_1241].forEach(function (d) {
    return FB.bookmarkSources.scope(d.bookmarkId, function () {
      var b = FBDATA.bookmarks[d.bookmarkId];
      // Another date is loading alone.
      if (!b || !b.provinces) return;
      var source = b.revision, layers = copy(Object.assign({}, b.revisions.baseline, b.revisions[source])), prior = Object.assign({}, b, layers);
      var provinces = copy(prior.provinces), realms = copy(prior.realms), institutions = copy(prior.localInstitutions || {});
      d.realms.forEach(function (row) {
        add(d, row, provinces, realms, institutions, FBDATA.settlementLayouts[prior.settlementLayout]);
      });
      b.revisions = Object.assign({}, b.revisions);
      b.revisions[d.revision] = Object.assign({}, layers, { provinces:provinces, realms:realms, localInstitutions:institutions });
      b.revision = d.revision;
      carryOpenings(d.bookmarkId, source, d.revision);
    });
  });
})();
});
