/* Starts for a young man bought for a ruler's guard, one for each date from
   867. Each lists courts known to have kept such troops then. The guard of 867
   served the caliph at Samarra; that map has no such county, so Baghdad, his
   capital there, stands for it. broughtFrom gives the people he was taken
   from, and he begins without relatives. His path is in
   data/rise_slave_soldiers.js. */
FB.bookmarkSources.stage({source:'data/starts_slave_soldier.js',bookmarks:['867','1066','1096','1204','1241'],catalogs:[],shared:[]}, function (FBDATA) {
  FBDATA.startScenarios_slave_soldier = [
    { id:'guard_recruit_867', bookmarkIds:['867'], alwaysUnlocked:true,
      birthplaces:{ counties:['baghdad','cordoba'] },
      broughtFrom:[{ culture:'turkic', religion:'tengri', counties:['baghdad'] }, { culture:'slavic', religion:'slavic_pagan', counties:['cordoba'] }],
      name:'Ghulam of the guard', desc:'You were bought far from home for a ruler’s guard. Train in the barracks, win your freedom and rise by battles and your master’s favor. Your rank will end with you, but your children will be free.',
      tier:0, sex:'m', profession:'soldier', startAge:17, gold:2, prestige:0, piety:0,
      startEffects:{ flags:{ slave_soldier:1 }, skills:{ mar:2 }, focus:'drill' },
      familyPresets:{ standard:{ name:'Alone in the barracks', diff:'age 17 · no relatives', desc:'You have no family here and may marry only when you are free. If you die without children, your story ends.' } },
      intro:'You are {name}. Dealers brought you a long way to {province}, and a ruler’s officer paid for you. You sleep in the barracks now and learn to ride and fight with the other recruits. Open your rank to see the ways to freedom. You can agree on a time to finish your training. After that, battles and your master’s favor can make you an officer and then an emir.' },
    { id:'guard_recruit_1066', bookmarkIds:['1066'], alwaysUnlocked:true,
      birthplaces:{ counties:['rayy','ghazni','fustat'] },
      broughtFrom:[{ culture:'turkic', religion:'tengri' }],
      name:'Ghulam of the guard', desc:'You were bought on the steppe frontier for a ruler’s guard. Train in the barracks, win your freedom and rise by battles and your master’s favor. Your rank will end with you, but your children will be free.',
      tier:0, sex:'m', profession:'soldier', startAge:17, gold:2, prestige:0, piety:0,
      startEffects:{ flags:{ slave_soldier:1 }, skills:{ mar:2 }, focus:'drill' },
      familyPresets:{ standard:{ name:'Alone in the barracks', diff:'age 17 · no relatives', desc:'You have no family here and may marry only when you are free. If you die without children, your story ends.' } },
      intro:'You are {name}. Dealers brought you from the steppe to {province}, and a ruler’s officer paid for you. You sleep in the barracks now and learn to ride and fight with the other recruits. Open your rank to see the ways to freedom. You can agree on a time to finish your training. After that, battles and your master’s favor can make you an officer and then an emir.' },
    { id:'guard_recruit_1096', bookmarkIds:['1096'], alwaysUnlocked:true,
      birthplaces:{ counties:['isfahan','ghazni','damascus','aleppo'] },
      broughtFrom:[{ culture:'turkic', religion:'tengri' }],
      name:'Ghulam of the guard', desc:'You were bought on the steppe frontier for a ruler’s guard. Train in the barracks, win your freedom and rise by battles and your master’s favor. Your rank will end with you, but your children will be free.',
      tier:0, sex:'m', profession:'soldier', startAge:17, gold:2, prestige:0, piety:0,
      startEffects:{ flags:{ slave_soldier:1 }, skills:{ mar:2 }, focus:'drill' },
      familyPresets:{ standard:{ name:'Alone in the barracks', diff:'age 17 · no relatives', desc:'You have no family here and may marry only when you are free. If you die without children, your story ends.' } },
      intro:'You are {name}. Dealers brought you from the steppe to {province}, and a ruler’s officer paid for you. You sleep in the barracks now and learn to ride and fight with the other recruits. Open your rank to see the ways to freedom. You can agree on a time to finish your training. After that, battles and your master’s favor can make you an officer and then an emir.' },
    { id:'guard_recruit_1204', bookmarkIds:['1204'], alwaysUnlocked:true,
      birthplaces:{ counties:['fustat','damascus','aleppo','mosul','ghazni'] },
      broughtFrom:[{ culture:'turkic', religion:'tengri' }],
      name:'Mamluk of the guard', desc:'You were bought on the steppe frontier for a ruler’s guard. Train in the barracks, win your freedom and rise by battles and your master’s favor. Your rank will end with you, but your children will be free.',
      tier:0, sex:'m', profession:'soldier', startAge:17, gold:2, prestige:0, piety:0,
      startEffects:{ flags:{ slave_soldier:1 }, skills:{ mar:2 }, focus:'drill' },
      familyPresets:{ standard:{ name:'Alone in the barracks', diff:'age 17 · no relatives', desc:'You have no family here and may marry only when you are free. If you die without children, your story ends.' } },
      intro:'You are {name}. Dealers brought you from the steppe to {province}, and a ruler’s officer paid for you. You sleep in the barracks now and learn to ride and fight with the other recruits. Open your rank to see the ways to freedom. You can agree on a time to finish your training. After that, battles and your master’s favor can make you an officer and then an emir.' },
    { id:'guard_recruit_1241', bookmarkIds:['1241'], alwaysUnlocked:true,
      birthplaces:{ counties:['fustat','damascus','aleppo','mosul'] },
      broughtFrom:[{ culture:'turkic', religion:'tengri' }],
      name:'Mamluk of the guard', desc:'The Mongol war filled the slave markets, and you were bought there for a ruler’s guard. Train in the barracks, win your freedom and rise by battles and your master’s favor. Your rank will end with you, but your children will be free.',
      tier:0, sex:'m', profession:'soldier', startAge:17, gold:2, prestige:0, piety:0,
      startEffects:{ flags:{ slave_soldier:1 }, skills:{ mar:2 }, focus:'drill' },
      familyPresets:{ standard:{ name:'Alone in the barracks', diff:'age 17 · no relatives', desc:'You have no family here and may marry only when you are free. If you die without children, your story ends.' } },
      intro:'You are {name}. The Mongols broke your people, and dealers brought you to {province}. A ruler’s officer paid for you. You sleep in the barracks now and learn to ride and fight with the other recruits. Open your rank to see the ways to freedom. You can agree on a time to finish your training. After that, battles and your master’s favor can make you an officer and then an emir.' }
  ];
  Array.prototype.push.apply(FBDATA.startScenarios, FBDATA.startScenarios_slave_soldier);
  // A date that lists its starts must name this one too.
  FBDATA.startScenarios_slave_soldier.forEach(function (scenario) {
    var world = FBDATA.bookmarks[scenario.bookmarkIds[0]];
    if (world) [world].concat(Object.keys(world.revisions || {}).map(function (id) { return world.revisions[id]; })).forEach(function (layer) {
      if (Array.isArray(layer.starts) && layer.starts.indexOf(scenario.id) < 0) layer.starts.push(scenario.id);
    });
  });
});
