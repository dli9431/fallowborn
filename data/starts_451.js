FB.bookmarkSources.stage({source:'data/starts_451.js',bookmarks:['451'],catalogs:[],shared:[]}, function (FBDATA) {
/* Personal selection grants no additional public authority or resources. */
FBDATA.startScenarios_451 = [
  {id:'attila_451',bookmarkIds:['451'],alwaysUnlocked:true,
    name:'Attila and the coalition',
    desc:'You are Attila at Sirmium, leading a coalition that holds no land of its own. Tribute, raids and a place to settle each need your members’ assent.',
    mobilePrincipal:{realmId:'hunnic_coalition_451',memberId:'central_following'},
    fixedProvinceId:'sirmium',characterName:'Attila',sex:'m',startAge:50,
    startCulture:'hunnic_451',startReligion:'hunnic_court_practices_451',
    tier:1,profession:'farmer',gold:12,prestige:5,piety:0,
    landlessRank:{tier:6,title:'King'},
    /* Mundzuk, Octar, Rua and Oebarsius are attested as brothers by Priscus
       and Jordanes; an unnamed generated father links them, and Oebarsius
       remains in Pannonia outside Attila’s Sirmium household. */
    family:{playerMemberId:'attila',founderId:'mundzuk',members:[
      {id:'mundzuk_father',generated:true,sex:'m',born:345,culture:'hunnic_451',religion:'hunnic_court_practices_451',alive:false,died:405},
      {id:'mundzuk',name:'Mundzuk',sex:'m',born:372,culture:'hunnic_451',religion:'hunnic_court_practices_451',alive:false,died:430,fatherId:'mundzuk_father'},
      {id:'octar',name:'Octar',sex:'m',born:374,culture:'hunnic_451',religion:'hunnic_court_practices_451',alive:false,died:430,fatherId:'mundzuk_father'},
      {id:'rua',name:'Rua',sex:'m',born:376,culture:'hunnic_451',religion:'hunnic_court_practices_451',alive:false,died:434,fatherId:'mundzuk_father'},
      {id:'oebarsius',name:'Oebarsius',sex:'m',born:380,culture:'hunnic_451',religion:'hunnic_court_practices_451',fatherId:'mundzuk_father',homeProvinceId:'szekesfehervar'},
      {id:'bleda',name:'Bleda',sex:'m',born:395,culture:'hunnic_451',religion:'hunnic_court_practices_451',alive:false,died:445,fatherId:'mundzuk'},
      {id:'attila',name:'Attila',sex:'m',born:401,culture:'hunnic_451',religion:'hunnic_court_practices_451',fatherId:'mundzuk',actorId:'attila_451'},
      {id:'ellac',name:'Ellac',sex:'m',born:428,culture:'hunnic_451',religion:'hunnic_court_practices_451',fatherId:'attila',homeProvinceId:'sirmium'},
      {id:'dengizich',name:'Dengizich',sex:'m',born:433,culture:'hunnic_451',religion:'hunnic_court_practices_451',fatherId:'attila',homeProvinceId:'sirmium'},
      {id:'ernak',name:'Ernak',sex:'m',born:438,culture:'hunnic_451',religion:'hunnic_court_practices_451',fatherId:'attila',homeProvinceId:'sirmium'}
    ]},
    familyPresets:{standard:{name:'Attila and his sons',diff:'age 50 · three sons',
      desc:'Your sons Ellac, Dengizich and Ernak are with your following, while your uncle Oebarsius lives in Pannonia. Your father Mundzuk, uncles Octar and Rua and brother Bleda are dead.'}},
    tracks:['attila_agenda_451','opening_attila_451'],
    trackLocations:{attila_agenda_451:['sirmium'],opening_attila_451:['sirmium']},
    intro:'You are {name}, leader of the coalition at {province}. Your members and other courts make their own decisions, and the coalition’s stores are not your private purse. Your sons Ellac, Dengizich and Ernak are with you, while your uncle Oebarsius lives in Pannonia. Open From Sirmium to Mursa in Deeds.'},
  {id:'aetius_451',bookmarkIds:['451'],alwaysUnlocked:true,
    name:'Aetius in western court service',
    desc:'You are Aetius at Ravenna, a senior officer of the western court. For 360 days your warrant lets you arrange paid service for the court.',
    existingPerson:{realmId:'italy',memberId:'aetius',householdMemberIds:['aetius','pelagia','carpilio','gaudentius_son']},
    fixedProvinceId:'ravenna',characterName:'Aetius',sex:'m',startAge:60,
    startCulture:'roman',startReligion:'nicene',tier:1,profession:'soldier',gold:35,prestige:25,piety:0,
    landlessRank:{tier:5,title:'Patrician'},
    familyPresets:{standard:{name:'Aetius’s household',diff:'age 60 · wife and two sons',
      desc:'Your wife Pelagia and your sons Carpilio and Gaudentius are with you at Ravenna. Your father Gaudentius is dead.'}},
    tracks:['aetius_service_track_451','opening_aetius_451'],
    trackLocations:{aetius_service_track_451:['ravenna'],opening_aetius_451:['ravenna']},
    intro:'You are {name}, a senior officer of the western court at {province}. When another court agrees to serve for pay, you can give the western court’s consent. Your wife Pelagia and your sons Carpilio and Gaudentius are with you at court. Open Aetius’s warrant at Ravenna in Deeds.'},
  {id:'federate_soldier_451',bookmarkIds:['451'],alwaysUnlocked:true,
    name:'A Gothic soldier household',
    desc:'A fictional household at Toulouse, earning through ordinary garrison work. No opening enlistment or federate contract is supplied.',
    fixedProvinceId:'toulouse',sex:'m',startAge:24,startCulture:'gothic',startReligion:'homoian',
    tier:1,profession:'soldier',gold:20,prestige:5,piety:0,
    familyPresets:{established:{name:'Free household'},standard:{name:'Unmarried soldier'}},
    tracks:['federate_soldier_track_451','opening_federate_soldier_451','gallic_household_party_451'],
    trackLocations:{federate_soldier_track_451:['toulouse'],opening_federate_soldier_451:['toulouse']},
    intro:'You are {name}, a fictional soldier at {province}. Choose ordinary work in your household story, then earn through actual days. No label enrolls you in a host or pays an extra wage. Named relatives may separately consent to household association; association grants no travel or shelter.'},
  {id:'gallic_curialis_451',bookmarkIds:['451'],alwaysUnlocked:true,
    name:'Aurelianum civic household',
    desc:'A civic household at Aurelianum. Choose Keep records as your Daily Focus and earn private income on worked days.',
    fixedProvinceId:'orleans',sex:'m',startAge:30,startCulture:'gallo_roman',startReligion:'nicene',
    tier:2,profession:'curialis',gold:80,prestige:30,piety:10,
    familyPresets:{established:{name:'Civic household'},standard:{name:'Unmarried curialis'}},
    tracks:['gallic_curialis_track_451','opening_gallic_curialis_451','gallic_household_party_451'],
    trackLocations:{gallic_curialis_track_451:['orleans'],opening_gallic_curialis_451:['orleans']},
    intro:'You are {name}, a fictional curialis at {province}. Review ordinary records work in Deeds. Selecting work pays nothing immediately. Local war and a changed sovereign open separate reviews; they grant no office, refuge or relocation. Named relatives decide household association separately.'},
  {id:'gallic_colonus_451',bookmarkIds:['451'],systems:['colonate'],alwaysUnlocked:true,
    name:'An Arles tenant household',
    desc:'A tenant household bound to an estate at Arelate. Meet crop and account dues, earn the possessor’s consent, buy release or risk flight.',
    fixedProvinceId:'arles',sex:'m',startAge:24,startCulture:'gallo_roman',startReligion:'nicene',
    tier:0,profession:'colonus',gold:5,prestige:0,piety:0,
    familyPresets:{standard:{name:'Young tenant household',diff:'age 24 · parents and siblings'},
      established:{name:'Established tenant household',diff:'spouse and young children'}},
    tracks:['gallic_colonus_track_451','opening_gallic_colonus_451','gallic_household_party_451'],
    trackLocations:{gallic_colonus_track_451:['arles'],opening_gallic_colonus_451:['arles']},
    intro:'You are {name}, a colonus at {province}. Your household works an estate’s fields, owes it crop and account dues and may not simply leave. Open Review estate & freedom in Deeds to meet the possessor, see what you owe and weigh the ways out. Your household story in Deeds follows your first day’s earnings.'}
];
/* Association is deliberately separate from admission, shelter and carriage. */
FBDATA.storyInstances.gallic_household_party_451 = {
  id:'gallic_household_party_451',type:'household_party',title:'Your household',
  intro:'This costs no money, action days or population and grants no travel or admission.',
  maxMembers:8,allowDependents:true,invitationDays:90,adultPolicy:'volunteers'
};
});
