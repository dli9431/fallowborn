FB.bookmarkSources.stage({"source":"data/starts_634_ordinary.js","bookmarks":["634"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* Staged ordinary households for the hidden autumn 634 opening.
   The complete composer publishes detached copies after its checks succeed.
   Historical rulers and fixed story households have separate declarations. */
FBDATA.startScenarios_634_ordinary = [
  {id:'farmer_634',bookmarkIds:['634'],alwaysUnlocked:true,
    name:'Free Farming Household',
    desc:'Farm a small plot of your own in the autumn when the armies of Medina press toward Syria and Iraq.',
    tier:1,profession:'farmer',gold:20,prestige:5,piety:0,
    startEffects:{landPlots:1},
    intro:'You are {name}, a free farmer of {province}. Fields, neighbors and family shape your days while the contest for Syria and Iraq goes on.'},
  {id:'craftsman_634',bookmarkIds:['634'],alwaysUnlocked:true,
    name:'Artisan’s Apprentice',
    desc:'Learn a trade at the bench while Medina, Constantinople and Ctesiphon contend for Syria and Iraq.',
    tier:1,profession:'craftsman',gold:15,prestige:5,piety:0,
    intro:'You are {name}, learning a craft in {province}. Work, household ties and the local market offer a place to begin your family’s story.'},
  /* Pope Gregory I's letters of the 590s set out what tenants on the Roman
     church's Sicilian estates paid. */
  {id:'colonus_634',bookmarkIds:['634'],systems:['colonate'],alwaysUnlocked:true,
    birthplaces:{counties:['siracusa','palermo']},
    name:'Sicilian Estate Household',
    desc:'A tenant household bound to a great estate in Sicily, far from the armies in Syria. Meet crop and account dues, buy release or find another way out.',
    tier:0,profession:'colonus',gold:5,prestige:0,piety:0,
    startAge:24,startCulture:'roman',startReligion:'nicene',
    familyPresets:{standard:{name:'Young tenant household',diff:'age 24 · parents and siblings'},
      established:{name:'Established tenant household',diff:'spouse and young children'}},
    intro:'You are {name}, a bound tenant of {province}. Sicily’s grain feeds distant cities, and part of what you grow goes to an estate that keeps your household on its register. Open Review estate & freedom in Deeds to meet the possessor, see what you owe and weigh the ways out.'}
];
});
