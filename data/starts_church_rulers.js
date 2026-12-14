FB.bookmarkSources.stage({"source":"data/starts_church_rulers.js","bookmarks":["1204","1241"],"catalogs":[],"shared":[]}, function (FBDATA) {
window.FBDATA = window.FBDATA || {};

/* Three church rulers: a pope, an archbishop and an abbess. The player is the
   sitting holder of the office. The office is not inherited, so the player
   continues as one of the holder's relatives and the office goes to its own
   successor. The relatives are not named here; their names, ages and
   marriages are game choices, not recorded facts. See
   docs/research/church-rulers.md.

   officeFamily, read by js/starts.js:
     tier       the rank, 0 to 3, the family keeps once the head no longer
                holds the office
     house      the family name the relatives carry
     relatives  one to six brothers and sisters of the holder, who live at
                the start county:
       sex       m or f
       age       16 to 90 at the opening
       married   true for a relative with a spouse and children
       role      a church career open to that sex, such as priest or
                 monk: in church service, unmarried
       children  up to six of { sex, age, role }, for a married relative, each
                 at least 16 years younger than the parent */
FBDATA.startScenarios_church_rulers = [
  { id:'innocent_1204', bookmarkIds:['1204'], alwaysUnlocked:true,
    rulerRealmId:'papacy_1204', governmentForm:'ecclesiastical_principality', fixedProvinceId:'roma',
    characterName:'Innocent III', sex:'m', startCulture:'italian', startReligion:'catholic',
    name:'Innocent III at Rome',
    desc:'You are the pope at Rome. The papacy is not inherited: when you die, the cardinals choose the next pope and you play on as one of your relatives.',
    tier:6, profession:'priest', gold:60, prestige:150, piety:120,
    startEffects:{ careerRank:'master', landPlots:2 },
    family:{ playerMemberId:'innocent', founderId:'trasimund', dynasty:'Conti', members:[
      { id:'trasimund', name:'Trasimund', sex:'m', born:1130, culture:'italian', religion:'catholic', alive:false },
      { id:'claricia', name:'Claricia Scotti', sex:'f', born:1135, culture:'italian', religion:'catholic', alive:false },
      { id:'innocent', name:'Innocent III', sex:'m', born:1161, culture:'italian', religion:'catholic', fatherId:'trasimund', motherId:'claricia' },
      { id:'richard', name:'Richard', sex:'m', born:1164, culture:'italian', religion:'catholic', fatherId:'trasimund', motherId:'claricia', homeProvinceId:'roma' }
    ] },
    officeFamily:{ tier:2, house:'Conti', relatives:[
      { sex:'m', age:47, married:true, children:[{ sex:'m', age:31, role:'priest' }, { sex:'m', age:24 }, { sex:'f', age:19 }] },
      { sex:'f', age:40, married:true, children:[{ sex:'m', age:17 }] }
    ] },
    familyPresets:{ standard:{ name:'The Conti family', diff:'age 43 · pope · relatives in Rome',
      desc:'Your brother Richard, another brother and your sister live in Rome with their children, and one nephew is a priest, beneath your late parents Trasimund and Claricia Scotti. The family keeps its own money and land. The lands of the Church stay with the papacy and never pass to your family.' } },
    onboarding:'ruler',
    intro:'You are Innocent III, pope since 1198. The crusaders have just taken Constantinople, and the families of Rome are as unruly as ever. The papacy is not inherited. When you die, the cardinals choose the next pope, and you play on as one of your relatives with the family’s own money and land. Begin with Papacy & College in Deeds.' },
  { id:'konrad_cologne_1241', bookmarkIds:['1241'], alwaysUnlocked:true,
    rulerRealmId:'cologne_archbishopric_1241', governmentForm:'ecclesiastical_principality', fixedProvinceId:'cologne',
    characterName:'Konrad of Hochstaden', sex:'m', startCulture:'german', startReligion:'catholic',
    name:'Konrad of Hochstaden at Köln',
    desc:'You are the archbishop of Köln and rule its land. The see is not inherited: when you die or resign, the chapter chooses the next archbishop and you play on as one of your relatives.',
    tier:4, profession:'priest', gold:45, prestige:90, piety:80,
    startEffects:{ careerRank:'master', landPlots:2 },
    family:{ playerMemberId:'konrad', founderId:'dietrich_are', dynasty:'of Hochstaden', members:[
      { id:'dietrich_are', name:'Dietrich I of Are', sex:'m', born:1140, culture:'german', religion:'catholic', alive:false, died:1197 },
      { id:'luitgard_dagsburg', name:'Luitgard of Dagsburg', sex:'f', born:1148, culture:'german', religion:'catholic', alive:false },
      { id:'lothar_i', name:'Lothar I of Are-Hochstaden', sex:'m', born:1170, culture:'german', religion:'catholic', fatherId:'dietrich_are', motherId:'luitgard_dagsburg', alive:false, died:1215 },
      { id:'mathilde_vianden', name:'Mathilde of Vianden', sex:'f', born:1175, culture:'german', religion:'catholic', alive:false, died:1241 },
      { id:'lothar_ii', name:'Lothar II of Hochstaden', sex:'m', born:1198, culture:'german', religion:'catholic', fatherId:'lothar_i', motherId:'mathilde_vianden', homeProvinceId:'cologne' },
      { id:'gerhard_hochstaden', name:'Gerhard of Hochstaden', sex:'m', born:1201, culture:'german', religion:'catholic', fatherId:'lothar_i', motherId:'mathilde_vianden', homeProvinceId:'cologne' },
      { id:'friedrich_hochstaden', name:'Friedrich of Hochstaden', sex:'m', born:1203, culture:'german', religion:'catholic', fatherId:'lothar_i', motherId:'mathilde_vianden', homeProvinceId:'cologne' },
      { id:'konrad', name:'Konrad of Hochstaden', sex:'m', born:1205, culture:'german', religion:'catholic', fatherId:'lothar_i', motherId:'mathilde_vianden' },
      { id:'mathilde_hochstaden', name:'Mathilde of Hochstaden', sex:'f', born:1207, culture:'german', religion:'catholic', fatherId:'lothar_i', motherId:'mathilde_vianden', homeProvinceId:'cologne' },
      { id:'elisabeth_hochstaden', name:'Elisabeth of Hochstaden', sex:'f', born:1209, culture:'german', religion:'catholic', fatherId:'lothar_i', motherId:'mathilde_vianden', homeProvinceId:'cologne' },
      { id:'margareta_hochstaden', name:'Margareta of Hochstaden', sex:'f', born:1214, culture:'german', religion:'catholic', fatherId:'lothar_i', motherId:'mathilde_vianden', homeProvinceId:'cologne' }
    ] },
    officeFamily:{ tier:2, house:'of Hochstaden', relatives:[
      { sex:'m', age:40, married:true, children:[{ sex:'m', age:19 }, { sex:'f', age:15 }] },
      { sex:'m', age:33, role:'priest' },
      { sex:'f', age:30, married:true, children:[{ sex:'m', age:8 }] }
    ] },
    familyPresets:{ standard:{ name:'The Hochstaden family', diff:'age 36 · archbishop · relatives at Köln',
      desc:'Your siblings Lothar, Gerhard, Friedrich, Mathilde, Elisabeth and Margareta live at Köln beside your brother in church service and your nephews and niece, beneath your late parents Lothar I and Mathilde of Vianden. The family keeps its own money and land. The lands of the see stay with the office and never pass to your family.' } },
    onboarding:'ruler',
    intro:'You are Konrad of Hochstaden, archbishop of Köln since 1238. The pope and the emperor are at war, and the city of Köln has gone over to the emperor. The see is not inherited. When you die or resign, the chapter chooses the next archbishop, and you play on as one of your relatives with the family’s own money and land. Open Ecclesiastical government in Deeds: Lands and protector first, then Trouble at home for the chapter and the town.' },
  { id:'judenta_zurich_1241', bookmarkIds:['1241'], alwaysUnlocked:true,
    rulerRealmId:'zurich_abbey_1241', governmentForm:'ecclesiastical_principality', fixedProvinceId:'zurich',
    characterName:'Judenta of Hagenbuch', sex:'f', startCulture:'german', startReligion:'catholic',
    name:'Judenta of Hagenbuch at Zürich',
    desc:'You are the abbess of the Fraumünster and rule Zürich. The abbey is not inherited: when you die or resign, the nuns choose the next abbess and you play on as one of your relatives.',
    tier:4, profession:'monk', gold:40, prestige:80, piety:80,
    startEffects:{ careerRank:'master', landPlots:2 },
    family:{ playerMemberId:'judenta', dynasty:'of Hagenbuch', members:[
      { id:'father', generated:true, sex:'m', born:1165, culture:'german', religion:'catholic', alive:false },
      { id:'mother', generated:true, sex:'f', born:1170, culture:'german', religion:'catholic', alive:false },
      { id:'judenta', name:'Judenta of Hagenbuch', sex:'f', born:1195, culture:'german', religion:'catholic', fatherId:'father', motherId:'mother' }
    ] },
    officeFamily:{ tier:2, house:'of Hagenbuch', relatives:[
      { sex:'m', age:50, married:true, children:[{ sex:'f', age:32, role:'monk' }, { sex:'m', age:27 }] },
      { sex:'f', age:41, role:'monk' }
    ] },
    familyPresets:{ standard:{ name:'The Hagenbuch family', diff:'age 46 · abbess · relatives at Zürich',
      desc:'Your brother lives at Zürich with his children, and your sister and one niece are nuns. The family keeps its own money and land. The lands of the abbey stay with the office and never pass to your family.' } },
    onboarding:'ruler',
    intro:'You are Judenta of Hagenbuch, abbess of the Fraumünster in Zürich and a princess of the Empire. The town is growing around your abbey and wants a say in its own affairs. The abbey is not inherited. When you die or resign, the nuns choose the next abbess, and you play on as one of your relatives with the family’s own money and land. Open Ecclesiastical government in Deeds: Lands and protector first, then Trouble at home for the nuns and the town.' }
];

FBDATA.techImpactReviews.features.church_office_starts = { mode:'none',
  rationale:'Playing a church ruler and then that ruler’s family is a matter of office and kinship, not technique. The church powers the player uses keep their own technology reviews.' };

Array.prototype.push.apply(FBDATA.startScenarios, FBDATA.startScenarios_church_rulers);

/* Each start opens only in the church rulers revision of its date. The pope
   is the same person in every 1204 revision, so 1204 needs no list. */
(function () {
  'use strict';
  [['konrad_cologne_1241', 'cologne'], ['judenta_zurich_1241', 'zurich']].forEach(function (row) {
    FB.bookmarkSources.scope('1241', function () {
      var b = FBDATA.bookmarks['1241'];
      // Another date is loading alone.
      if (!b || !b.provinces) return;
      var id = row[0];
      if (b.startLocations) b.startLocations[id] = [];
      Object.keys(b.revisions || {}).forEach(function (key) {
        var layer = b.revisions[key];
        if (key === 'church_rulers_v1') {
          if (Array.isArray(layer.starts) && layer.starts.indexOf(id) < 0) layer.starts.push(id);
          if (layer.startLocations) layer.startLocations[id] = [row[1]];
        } else if (layer.startLocations) layer.startLocations[id] = [];
      });
    });
  });
})();
});
