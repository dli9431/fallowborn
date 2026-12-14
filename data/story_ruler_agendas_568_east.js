FB.bookmarkSources.stage({"source":"data/story_ruler_agendas_568_east.js","bookmarks":["568"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* Eastern court reviews record intentions; the living world owns outcomes. */
window.FBDATA = window.FBDATA || {};

FBDATA.rulerAgendas_568_east = {
  justin_agenda_568:{id:'justin_agenda_568',type:'ruler_agenda',subjectRealmId:'east_568',
    title:'Justin: the eastern court',intro:'You rule from Constantinople in 568, with Narses commanding in Italy and the fifty-year peace with Persia to uphold. These priorities shape your court’s story; orders, payments and wars go through Rank & Realm, Land and the map.',stages:[
      {id:'ji_court',name:'The palace',year:568,season:0,text:'You have ruled from the Great Palace since 565, and its officials already compete for your favor.',choices:[
        {id:'ji_review_court',label:'Put the palace and its officials first',detail:'Appointments and favor at court take your attention this season.',operation:'agenda_priority'},
        {id:'ji_keep_court',label:'Leave the palace to its officials',detail:'You turn from court affairs to the provinces.',operation:'agenda_priority'}]},
      {id:'ji_italy',name:'Commands in Italy',year:568,season:0,text:'Narses still commands in Italy while voices at court press for his recall.',choices:[
        {id:'ji_review_italy',label:'Weigh the recall of Narses',detail:'The future of the Italian command takes your attention this season.',operation:'agenda_priority'},
        {id:'ji_keep_italy',label:'Keep Narses in his command',detail:'You stand by Narses and his officers in Italy.',operation:'agenda_priority'}]},
      {id:'ji_north',name:'Northern Italy',year:568,season:1,text:'Alboin’s Lombards in Pannonia are restless, and Verona and Pavia lie on their road into Italy.',choices:[
        {id:'ji_review_defense',label:'Strengthen the northern Italian garrisons',detail:'The defense of Verona and Pavia takes priority this season.',operation:'agenda_priority'},
        {id:'ji_review_diplomacy',label:'Seek terms with the Lombards',detail:'Your envoys turn to Alboin and his court in Pannonia.',operation:'agenda_priority'},
        {id:'ji_keep_north',label:'Trust the garrisons as they stand',detail:'You leave northern Italy to its commanders.',operation:'agenda_priority'}]},
      {id:'ji_east',name:'Eastern approaches',year:569,season:0,text:'Reports reach you of the Turks beyond Persia, eager to sell silk in Constantinople and to find an ally against Khosrow.',choices:[
        {id:'ji_review_east',label:'Court the Turks against Persia',detail:'An alliance in the east takes your attention this season.',operation:'agenda_priority'},
        {id:'ji_keep_east',label:'Keep the peace with Khosrow',detail:'You hold to the fifty-year peace and its terms.',operation:'agenda_priority'}]},
      {id:'ji_armenia',name:'The Armenian frontier',year:571,season:0,text:'Armenians under Persian rule chafe at Khosrow’s governors, and some look to Constantinople for help.',choices:[
        {id:'ji_review_armenia',label:'Support the Armenians against Persia',detail:'The Armenian cause takes your attention this season.',operation:'agenda_priority'},
        {id:'ji_keep_armenia',label:'Leave Persian Armenia to Khosrow',detail:'You stay out of Persian Armenia and its quarrels.',operation:'agenda_priority'}]},
      {id:'ji_future',name:'Peace or war with Persia',year:572,season:0,text:'The peace with Persia rests on yearly Roman payments, and voices at court say Rome should pay no longer.',choices:[
        {id:'ji_review_future',label:'Stop paying for the Persian peace',detail:'Your court turns toward a reckoning with Khosrow.',operation:'agenda_priority'},
        {id:'ji_keep_future',label:'Keep paying for peace',detail:'You close these reviews with the peace kept.',operation:'agenda_priority'}]}
    ]},
  khosrow_agenda_568:{id:'khosrow_agenda_568',type:'ruler_agenda',subjectRealmId:'sasanian_568',
    title:'Khosrow: the Sasanian court',intro:'You have ruled from Ctesiphon since 531, and in 568 your court looks to the great houses, the Armenian lords and the peace with Rome. These priorities shape your court’s story; orders, payments and wars go through Rank & Realm, Land and the map.',stages:[
      {id:'kh_court',name:'The royal household',year:568,season:0,text:'You are in your fifties, and the great houses at Ctesiphon already wonder who will follow you.',choices:[
        {id:'kh_review_court',label:'Settle the question of your heir',detail:'Choosing a successor takes your attention this season.',operation:'agenda_priority'},
        {id:'kh_keep_court',label:'Keep the great houses guessing',detail:'You keep the succession to yourself for now.',operation:'agenda_priority'}]},
      {id:'kh_provinces',name:'Provincial obligations',year:568,season:0,text:'The great houses of Ray and Hamadan and the Armenian lords around Dvin each expect their due from your court.',choices:[
        {id:'kh_review_provinces',label:'Bind Ray, Hamadan and Dvin closer',detail:'The provincial lords take your attention this season.',operation:'agenda_priority'},
        {id:'kh_keep_provinces',label:'Let the provinces keep their terms',detail:'You leave the provincial lords to their own affairs.',operation:'agenda_priority'}]},
      {id:'kh_service',name:'Service and resources',year:568,season:1,text:'Your reforms gave the throne a paid cavalry and a fixed land tax, and both must be kept in order.',choices:[
        {id:'kh_review_service',label:'Keep the paid cavalry in order',detail:'Pay and muster of your horsemen come first this season.',operation:'agenda_priority'},
        {id:'kh_keep_service',label:'Let your commanders serve as before',detail:'You trust your generals and the tax rolls as they stand.',operation:'agenda_priority'}]},
      {id:'kh_routes',name:'Routes and approaches',year:569,season:0,text:'The Turks beyond the Oxus want to sell silk through your lands, and you mean to keep that trade in Persian hands.',choices:[
        {id:'kh_review_routes',label:'Guard the silk roads against the Turks',detail:'Your envoys and garrisons in the east take priority this season.',operation:'agenda_priority'},
        {id:'kh_keep_routes',label:'Keep the peace on every road',detail:'You keep the roads open and avoid new quarrels.',operation:'agenda_priority'}]},
      {id:'kh_armenia',name:'Armenian administration',year:571,season:0,text:'Your governor at Dvin presses the Armenian Christians hard, and their nobles grow restless.',choices:[
        {id:'kh_review_armenia',label:'Calm the Armenian nobles',detail:'Armenian grievances take your attention this season.',operation:'agenda_priority'},
        {id:'kh_keep_armenia',label:'Back your governor at Dvin',detail:'You leave Armenia to your governor’s firm hand.',operation:'agenda_priority'}]},
      {id:'kh_future',name:'Keep or reconsider the peace',year:572,season:0,text:'The fifty-year peace with Constantinople depends on Roman payments, and your court weighs whether it still serves you.',choices:[
        {id:'kh_review_future',label:'Prepare to break the peace with Rome',detail:'Your court turns toward war with Constantinople.',operation:'agenda_priority'},
        {id:'kh_keep_future',label:'Keep the peace with Rome',detail:'You close these reviews with the peace kept.',operation:'agenda_priority'}]}
    ]}
};

(function () {
  'use strict';
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  var draft = FBDATA.bookmarkCompositionDrafts && FBDATA.bookmarkCompositionDrafts.spring_568;
  if (!draft) return;
  try {
    [['justin_568','justin_agenda_568'],['khosrow_568','khosrow_agenda_568']].forEach(function (pair) {
      var unit = draft.starts.find(function (unit) { return unit.definition.id === pair[0]; });
      if (!unit) throw new Error('Missing 568 eastern start unit: ' + pair[0]);
      try {
        unit.storyInstances = {}; unit.storyInstances[pair[1]] = copy(FBDATA.rulerAgendas_568_east[pair[1]]);
        unit.storyAfter = FB.bookmarkCompositions.captureStories('spring_568',pair[0],unit.storyInstances);
      } catch (error) { unit.faults = ['data/story_ruler_agendas_568_east.js: ' + error.message]; }
    });
    var b = draft.bookmark;
    var source = Object.assign({},b,b.revisions.baseline,b.revisions[b.revision]);
    var ids = FBDATA.startScenarios_rulers_568_east.map(function (scenario) { return scenario.id; });
    var realms = copy(source.realms);
    var east = realms.find(function (realm) { return realm.id === 'east_568' && realm.government === 'roman_civic'; });
    var sasanian = realms.find(function (realm) { return realm.id === 'sasanian_568' && realm.government === 'aristocratic_monarchy'; });
    if (!east || !east.royalCourt || east.royalCourt.members.length ||
        !sasanian || !sasanian.royalCourt || sasanian.royalCourt.members.length)
      throw new Error('Missing original eastern courts for 568 revision.');
    east.royalCourt = {
      dynasty:'Justinian', founderId:'justin_elder', rulerFatherId:'dulcissimus', rulerMotherId:'vigilantia',
      spouseId:'sophia', members:[
        {id:'justin_elder',generated:true,sex:'m',born:425,culture:'roman',religion:'chalcedonian',alive:false},
        {id:'justin_i',name:'Justin I',sex:'m',born:450,culture:'roman',religion:'chalcedonian',fatherId:'justin_elder',alive:false,died:527},
        {id:'vigilantia_elder',generated:true,sex:'f',born:455,culture:'roman',religion:'chalcedonian',fatherId:'justin_elder',alive:false},
        {id:'sabbatius',name:'Sabbatius',sex:'m',born:455,culture:'roman',religion:'chalcedonian',alive:false},
        {id:'justinian_i',name:'Justinian I',sex:'m',born:482,culture:'roman',religion:'chalcedonian',fatherId:'sabbatius',motherId:'vigilantia_elder',alive:false,died:565},
        {id:'vigilantia',name:'Vigilantia',sex:'f',born:490,culture:'roman',religion:'chalcedonian',fatherId:'sabbatius',motherId:'vigilantia_elder',homeProvinceId:'constantinople'},
        {id:'dulcissimus',name:'Dulcissimus',sex:'m',born:488,culture:'roman',religion:'chalcedonian',alive:false},
        {id:'praejecta',name:'Praejecta',sex:'f',born:522,culture:'greek',religion:'chalcedonian',fatherId:'dulcissimus',motherId:'vigilantia',homeProvinceId:'constantinople'},
        {id:'marcellus',name:'Marcellus',sex:'m',born:525,culture:'greek',religion:'chalcedonian',fatherId:'dulcissimus',motherId:'vigilantia',homeProvinceId:'constantinople'},
        {id:'sophia',name:'Sophia',sex:'f',born:530,culture:'greek',religion:'chalcedonian',spouseId:'ruler',homeProvinceId:'constantinople'},
        {id:'baduarius',name:'Baduarius',sex:'m',born:535,culture:'greek',religion:'chalcedonian',spouseId:'arabia',mar:8,homeProvinceId:'constantinople'},
        {id:'arabia',name:'Arabia',sex:'f',born:545,culture:'greek',religion:'chalcedonian',fatherId:'ruler',motherId:'sophia',spouseId:'baduarius',homeProvinceId:'constantinople'},
        {id:'germanus_father',generated:true,sex:'m',born:460,culture:'roman',religion:'chalcedonian',fatherId:'justin_elder',alive:false},
        {id:'germanus',name:'Germanus',sex:'m',born:500,culture:'roman',religion:'chalcedonian',fatherId:'germanus_father',alive:false,died:550},
        {id:'justin_cousin',name:'Justin',sex:'m',born:525,culture:'greek',religion:'chalcedonian',fatherId:'germanus',alive:false,died:566},
        {id:'justinian_general',name:'Justinian',sex:'m',born:527,culture:'greek',religion:'chalcedonian',fatherId:'germanus',mar:9,homeProvinceId:'constantinople'},
        {id:'germanus_postumus',name:'Germanus',sex:'m',born:551,culture:'greek',religion:'chalcedonian',fatherId:'germanus',homeProvinceId:'constantinople'}
      ]
    };
    sasanian.royalCourt = {
      dynasty:'Sasanian', founderId:'sasan', rulerFatherId:'kavad', spouseId:null,
      members:[
        {id:'sasan',name:'Sasan',sex:'m',born:130,culture:'persian',religion:'zoroastrian',alive:false,died:190},
        {id:'papak',name:'Papak',sex:'m',born:155,culture:'persian',religion:'zoroastrian',fatherId:'sasan',alive:false,died:220},
        {id:'ardashir',name:'Ardashir I',sex:'m',born:180,culture:'persian',religion:'zoroastrian',fatherId:'papak',alive:false,died:242},
        {id:'shapur_i',name:'Shapur I',sex:'m',born:210,culture:'persian',religion:'zoroastrian',fatherId:'ardashir',alive:false,died:270},
        {id:'narseh',name:'Narseh',sex:'m',born:235,culture:'persian',religion:'zoroastrian',fatherId:'shapur_i',alive:false,died:302},
        {id:'hormizd_ii',name:'Hormizd II',sex:'m',born:270,culture:'persian',religion:'zoroastrian',fatherId:'narseh',alive:false,died:309},
        {id:'shapur_ii',name:'Shapur II',sex:'m',born:309,culture:'persian',religion:'zoroastrian',fatherId:'hormizd_ii',alive:false,died:379},
        {id:'shapur_iii',name:'Shapur III',sex:'m',born:345,culture:'persian',religion:'zoroastrian',fatherId:'shapur_ii',alive:false,died:388},
        {id:'yazdegerd_i',name:'Yazdegerd I',sex:'m',born:365,culture:'persian',religion:'zoroastrian',fatherId:'shapur_iii',alive:false,died:420},
        {id:'bahram_v',name:'Bahram V',sex:'m',born:382,culture:'persian',religion:'zoroastrian',fatherId:'yazdegerd_i',alive:false,died:438},
        {id:'yazdegerd_ii',name:'Yazdegerd II',sex:'m',born:399,culture:'persian',religion:'zoroastrian',fatherId:'bahram_v',alive:false,died:457},
        {id:'peroz',name:'Peroz I',sex:'m',born:430,culture:'persian',religion:'zoroastrian',fatherId:'yazdegerd_ii',alive:false,died:484},
        {id:'kavad',name:'Kavad I',sex:'m',born:473,culture:'persian',religion:'zoroastrian',fatherId:'peroz',alive:false,died:531},
        {id:'jamasp_uncle',name:'Jamasp',sex:'m',born:475,culture:'persian',religion:'zoroastrian',fatherId:'peroz',alive:false},
        {id:'kavus',name:'Kavus',sex:'m',born:495,culture:'persian',religion:'zoroastrian',fatherId:'kavad',alive:false,died:532},
        {id:'jamasp_brother',name:'Jamasp',sex:'m',born:497,culture:'persian',religion:'zoroastrian',fatherId:'kavad',alive:false,died:532},
        {id:'anoshazad',name:'Anoshazad',sex:'m',born:530,culture:'persian',religion:'zoroastrian',fatherId:'ruler',alive:false,died:551},
        {id:'hormizd',name:'Hormizd IV',sex:'m',born:540,culture:'persian',religion:'zoroastrian',fatherId:'ruler',mar:8,homeProvinceId:'baghdad'},
        {id:'yazdandar',name:'Yazdandar',sex:'m',born:544,culture:'persian',religion:'zoroastrian',fatherId:'ruler',homeProvinceId:'baghdad'}
      ],
      succession:{policyId:'dynastic',preferredMemberId:'hormizd'}
    };
    var previous = copy(source.starts || []);
    var locations = copy(source.startLocations);
    locations.justin_568 = ['constantinople'];
    locations.khosrow_568 = ['baghdad'];
    b.revisions.eastern_courts_v3 = {
      realms:realms,startLocations:locations,settlementLayout:source.settlementLayout,
      starts:previous.concat(ids.filter(function (id) { return previous.indexOf(id) < 0; }))
    };
    b.revision = 'eastern_courts_v3';
  } catch (error) { draft.faults.push({source:'data/story_ruler_agendas_568_east.js',message:error.message}); }
})();
});
