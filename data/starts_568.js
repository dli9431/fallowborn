FB.bookmarkSources.stage({"source":"data/starts_568.js","bookmarks":["568"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* Map-chosen ordinary roles for the Spring 568 world. */
FBDATA.startScenarios_568 = [
  {id:'farmer_568',bookmarkIds:['568'],alwaysUnlocked:true,
    name:'Free Farming Household',
    desc:'Farm a small plot of your own in the spring the Lombards make ready to leave Pannonia.',
    tier:1,profession:'farmer',gold:20,prestige:5,piety:0,
    startEffects:{landPlots:1},
    intro:'You are {name}, a free farmer of {province}. Fields, neighbors and family shape your days while distant courts bargain and fight.'},
  {id:'craftsman_568',bookmarkIds:['568'],alwaysUnlocked:true,
    name:'Artisan’s Apprentice',
    desc:'Learn a trade at the bench while Frankish brothers quarrel and the Lombards look toward Italy.',
    tier:1,profession:'craftsman',gold:15,prestige:5,piety:0,
    intro:'You are {name}, learning a craft in {province}. Work, household ties and the local market offer a place to begin your family’s story.'},
  /* Egyptian papyri of the sixth century record tenants registered to great
     estates. How tightly that held them is still argued over. */
  {id:'colonus_568',bookmarkIds:['568'],systems:['colonate'],alwaysUnlocked:true,
    birthplaces:{counties:['fayyum']},
    name:'Egyptian Estate Household',
    desc:'A tenant household on the register of a great estate in the Arsinoite country of Egypt. Meet crop and account dues, buy release or find another way out.',
    tier:0,profession:'colonus',gold:5,prestige:0,piety:0,
    startAge:24,startCulture:'coptic',startReligion:'miaphysite',
    familyPresets:{standard:{name:'Young tenant household',diff:'age 24 · parents and siblings'},
      established:{name:'Established tenant household',diff:'spouse and young children'}},
    intro:'You are {name}, a bound tenant of {province}. A great estate keeps your household on its register. You work its land, owe it crop and account dues and may not simply leave. Open Review estate & freedom in Deeds to meet the possessor, see what you owe and weigh the ways out.'}
];
/* The complete ownership adapter captures this group's source position. */
});
