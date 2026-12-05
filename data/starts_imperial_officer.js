FB.bookmarkSources.stage({source:'data/starts_imperial_officer.js',bookmarks:['476'],catalogs:[],shared:[]}, function (FBDATA) {
  FBDATA.startScenarios_imperial_officer = [
    {id:'court_service_household_476',bookmarkIds:['476'],alwaysUnlocked:true,
      birthplaces:{realms:['croatia']},startCulture:'roman',startReligion:'nicene',startAge:26,
      name:'Court service household',desc:'A free soldier in the Dalmatian lands, where Julius Nepos still holds court at Salona though Rome has fallen to Odoacer. Seek a commission from his court, keep a household of your own and learn how far a mandate carries a man.',
      tier:1,sex:'m',profession:'soldier',gold:35,prestige:25,piety:0,
      startEffects:{skills:{mar:3}},familyPresets:{standard:{name:'Free household',diff:'age 26 · court service'}},tracks:[],
      intro:'You are {name}, a free soldier at {province}, in the lands that still answer to Julius Nepos. Offices & Legitimacy in Deeds shows the commissions on offer. When there is a host to serve, you can seek a court service mandate and see its powers, term, the court’s favor and the terms of dismissal before you accept. The office is a duty, and the land and treasury stay with the court.'}
  ];
  Array.prototype.push.apply(FBDATA.startScenarios,FBDATA.startScenarios_imperial_officer);
  var world = FBDATA.bookmarks['476'];
  [world].concat(Object.keys(world.revisions || {}).map(function (id) { return world.revisions[id]; })).forEach(function (def) {
    if (def.starts && def.starts.indexOf('court_service_household_476') < 0) def.starts.push('court_service_household_476');
  });
});
