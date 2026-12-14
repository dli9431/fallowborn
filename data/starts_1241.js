FB.bookmarkSources.stage({"source":"data/starts_1241.js","bookmarks":["1241"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* Household and existing-court openings in the Spring 1241 world. */
window.FBDATA = window.FBDATA || {};

FBDATA.startScenarios_1241 = [
  { id:'hungarian_village_household_1241', bookmarkIds:['1241'], alwaysUnlocked:true,
    fixedProvinceId:'szekesfehervar', startCulture:'magyar', startReligion:'catholic', startAge:24,
    name:'A Farm in the Royal Heartland',
    desc:'A young farming family in Székesfehérvár county, with a plot to tend as the Mongols break into Hungary and a possible journey to Bratislava to weigh.',
    tier:1, profession:'farmer', gold:20, prestige:5, piety:0,
    startEffects:{ landPlots:1 }, familyPresets:{ standard:{ diff:'age 24 · parents and siblings' } },
    tracks:['hungarian_village_track_1241','opening_hungarian_village_1241'],
    trackLocations:{ hungarian_village_track_1241:['szekesfehervar'], opening_hungarian_village_1241:['szekesfehervar'] },
    intro:'You are {name}, a farmer of {province}. Your household has a small plot and its own daily needs. Open your household story in Deeds to consider your work, what you owe and a journey you would make on your own.' },
  { id:'koten_1241', bookmarkIds:['1241'], alwaysUnlocked:true,
    originalPrincipal:{ realmId:'koten_following_1241', actorId:'koten_1241' },
    fixedProvinceId:'szekesfehervar', characterName:'Koten', sex:'m',
    startCulture:'turkic', startReligion:'catholic', startAge:61,
    landlessRank:{ tier:6, title:'Khan' },
    name:'Koten under Guard',
    desc:'Begin as Koten, khan of the Cumans, held under guard at Obuda while your people are scattered across Hungary and the Mongols close in.',
    tier:1, profession:'soldier', gold:20, prestige:5, piety:0,
    /* Koten’s daughter, unnamed in the sources, married Mstislav of Galicia;
       their daughter Anna married Danylo. See docs/research/1241-steppe-families.md. */
    family:{ playerMemberId:'koten', members:[
      { id:'koten', name:'Koten', sex:'m', born:1180, culture:'turkic', religion:'catholic', actorId:'koten_1241' },
      { id:'daughter', generated:true, sex:'f', born:1193, culture:'turkic', religion:'orthodox', alive:false, fatherId:'koten' },
      { id:'mstislav', name:'Mstislav', sex:'m', born:1176, culture:'rus', religion:'orthodox', alive:false, died:1228 },
      { id:'anna', name:'Anna', sex:'f', born:1206, culture:'rus', religion:'orthodox', fatherId:'mstislav', motherId:'daughter',
        spouseId:'danylo', homeProvinceId:'lutsk' },
      { id:'danylo', name:'Danylo', sex:'m', born:1201, culture:'rus', religion:'orthodox', spouseId:'anna', homeProvinceId:'lutsk' }
    ] },
    familyPresets:{ standard:{ name:'Koten alone', diff:'age 61 · held under guard', desc:'Your late daughter was the wife of Mstislav of Galicia. Their daughter Anna is married to Danylo and lives at Lutsk. No other wives or children of yours are known by name.' } },
    tracks:['koten_safety_1241'], trackLocations:{ koten_safety_1241:['szekesfehervar'] },
    intro:'You are Koten, khan of the Cumans, held under guard at Obuda by King Bela’s court. Your people’s camps and fighters are spread across Hungary, out of your reach. Only the king’s court can release you. Open your story under guard in Deeds.' },
  { id:'bela_1241', bookmarkIds:['1241'], alwaysUnlocked:true,
    rulerRealmId:'hungary_1241', governmentForm:'territorial', fixedProvinceId:'szekesfehervar',
    characterName:'Bela IV', sex:'m', startCulture:'magyar', startReligion:'catholic',
    name:'Bela IV at Obuda', desc:'Lead the Hungarian crown from Obuda in spring 1241, as the Mongols break into Hungary and your nobles turn against the Cumans.',
    tier:6, profession:'noble', gold:120, prestige:150, piety:10,
    familyPresets:{ standard:{ name:'The royal household', diff:'age 35 · king of Hungary', desc:'Queen Maria Laskarina, your young son Stephen and your unmarried daughters are at court. Your brother Coloman rules Slavonia, and your sister Yolanda lives in Aragon.' } },
    tracks:['bela_agenda_1241','opening_bela_1241'], onboarding:'ruler',
    intro:'You are Bela IV, king of Hungary, holding court at Obuda with Queen Maria and your young son Stephen. Your nobles resent the Cumans you took in, and Batu’s Mongols are already through the Carpathian passes. Check your treasury and lands in Rank & Realm. Open your court agenda in Deeds.' },
  { id:'yaroslav_1241', bookmarkIds:['1241'], alwaysUnlocked:true,
    rulerRealmId:'vladimir_1241', governmentForm:'territorial', fixedProvinceId:'suzdal',
    characterName:'Yaroslav Vsevolodovich', sex:'m', startCulture:'rus', startReligion:'orthodox',
    name:'Yaroslav at Vladimir', desc:'Rule Vladimir as grand prince three years after the Mongols burned it, while Novgorod weighs whether to take back your son Alexander.',
    tier:6, profession:'noble', gold:120, prestige:150, piety:10,
    familyPresets:{ standard:{ name:'The princely family', diff:'about age 50 · grand prince', desc:'Your wife Feodosia and your eldest son Alexander live at Pereslavl with his wife. Andrei and your younger sons live at Vladimir, and your brothers Svyatoslav and Ivan hold seats nearby.' } },
    tracks:['yaroslav_agenda_1241','opening_yaroslav_1241'], onboarding:'ruler',
    intro:'You are Yaroslav Vsevolodovich, grand prince at Vladimir-on-the-Klyazma. The Mongol sack of 1238 still marks your lands, and your son Alexander has left Novgorod after quarrelling with the city. Check your treasury and lands in Rank & Realm. Open your court agenda in Deeds.' },
  /* The command's bound leader begins a private household; the command keeps
     its own public account, columns and commission from Ogodei. */
  { id:'batu_1241', bookmarkIds:['1241'], alwaysUnlocked:true,
    rulerRealmId:'mongol_western_command_1241', governmentForm:'expedition_command', fixedProvinceId:'volodymyr',
    characterName:'Batu', sex:'m', startCulture:'mongol_1241', startReligion:'tengri',
    name:'Batu and the western command',
    desc:'Lead the Mongol western command from Volodymyr, with columns already deep in Poland and Hungary.',
    tier:1, profession:'soldier', gold:20, prestige:20, piety:0,
    landlessRank:{ tier:6, title:'Khan' },
    /* The Chinggisid tree from Genghis Khan down to the cousins living in
       1241. Shiban, Baidar and Qadan are bound to the opening actors who
       command columns, so each commander and relative is one person. Jochi
       founds Batu's house. Relatives beyond the map's eastern edge live at
       Chach; docs/research/1241-steppe-families.md gives the sources,
       estimated births and homes. */
    family:{ playerMemberId:'batu', founderId:'jochi', members:[
      // Genghis Khan, Borte and their four sons.
      { id:'genghis', name:'Genghis Khan', sex:'m', born:1162, culture:'mongol_1241', religion:'tengri', alive:false, died:1227 },
      { id:'borte', name:'Borte', sex:'f', born:1161, culture:'mongol_1241', religion:'tengri', alive:false, died:1230 },
      { id:'jochi', name:'Jochi', sex:'m', born:1182, culture:'mongol_1241', religion:'tengri', alive:false, died:1227,
        fatherId:'genghis', motherId:'borte' },
      { id:'chagatai', name:'Chagatai', sex:'m', born:1183, culture:'mongol_1241', religion:'tengri',
        fatherId:'genghis', motherId:'borte', homeProvinceId:'chach' },
      { id:'ogodei', name:'Ogodei', sex:'m', born:1186, culture:'mongol_1241', religion:'tengri',
        fatherId:'genghis', motherId:'borte', spouseId:'toregene', homeProvinceId:'chach' },
      { id:'toregene', name:'Toregene', sex:'f', born:1185, culture:'mongol_1241', religion:'tengri', spouseId:'ogodei', homeProvinceId:'chach' },
      { id:'tolui', name:'Tolui', sex:'m', born:1191, culture:'mongol_1241', religion:'tengri', alive:false, died:1232,
        fatherId:'genghis', motherId:'borte' },
      { id:'sorghaghtani', name:'Sorghaghtani', sex:'f', born:1190, culture:'mongol_1241', religion:'tengri', homeProvinceId:'chach' },
      // Jochi's line: Batu, his brothers and his son.
      { id:'orda', name:'Orda', sex:'m', born:1204, culture:'mongol_1241', religion:'tengri', fatherId:'jochi', homeProvinceId:'krakow' },
      { id:'batu', name:'Batu', sex:'m', born:1205, culture:'mongol_1241', religion:'tengri', fatherId:'jochi', actorId:'batu_1241' },
      { id:'shiban', name:'Shiban', sex:'m', born:1208, culture:'mongol_1241', religion:'tengri', fatherId:'jochi', actorId:'shiban_1241' },
      { id:'berke', name:'Berke', sex:'m', born:1209, culture:'mongol_1241', religion:'tengri', fatherId:'jochi', homeProvinceId:'atil' },
      { id:'sartaq', name:'Sartaq', sex:'m', born:1230, culture:'mongol_1241', religion:'tengri', fatherId:'batu', homeProvinceId:'atil' },
      // Chagatai's line.
      { id:'mutukan', name:'Mutukan', sex:'m', born:1200, culture:'mongol_1241', religion:'tengri', alive:false, died:1221, fatherId:'chagatai' },
      { id:'qara_hulegu', name:'Qara Hulegu', sex:'m', born:1219, culture:'mongol_1241', religion:'tengri', fatherId:'mutukan', homeProvinceId:'chach' },
      { id:'baidar', name:'Baidar', sex:'m', born:1200, culture:'mongol_1241', religion:'tengri', fatherId:'chagatai', actorId:'baidar_1241' },
      { id:'yesu_mongke', name:'Yesu Mongke', sex:'m', born:1215, culture:'mongol_1241', religion:'tengri', fatherId:'chagatai', homeProvinceId:'chach' },
      // Ogodei's line.
      { id:'guyuk', name:'Guyuk', sex:'m', born:1206, culture:'mongol_1241', religion:'tengri',
        fatherId:'ogodei', motherId:'toregene', homeProvinceId:'chach' },
      { id:'qadan', name:'Qadan', sex:'m', born:1206, culture:'mongol_1241', religion:'tengri', fatherId:'ogodei', actorId:'qadan_1241' },
      { id:'kochu', name:'Kochu', sex:'m', born:1208, culture:'mongol_1241', religion:'tengri', alive:false, died:1236,
        fatherId:'ogodei', motherId:'toregene' },
      { id:'shiremun', name:'Shiremun', sex:'m', born:1225, culture:'mongol_1241', religion:'tengri', fatherId:'kochu', homeProvinceId:'chach' },
      { id:'koden', name:'Koden', sex:'m', born:1210, culture:'mongol_1241', religion:'tengri',
        fatherId:'ogodei', motherId:'toregene', homeProvinceId:'chach' },
      // Tolui's line.
      { id:'mongke', name:'Mongke', sex:'m', born:1209, culture:'mongol_1241', religion:'tengri',
        fatherId:'tolui', motherId:'sorghaghtani', homeProvinceId:'chach' },
      { id:'kublai', name:'Kublai', sex:'m', born:1215, culture:'mongol_1241', religion:'tengri',
        fatherId:'tolui', motherId:'sorghaghtani', homeProvinceId:'chach' },
      { id:'hulegu', name:'Hulegu', sex:'m', born:1217, culture:'mongol_1241', religion:'tengri',
        fatherId:'tolui', motherId:'sorghaghtani', homeProvinceId:'chach' },
      { id:'ariq_boke', name:'Ariq Boke', sex:'m', born:1219, culture:'mongol_1241', religion:'tengri',
        fatherId:'tolui', motherId:'sorghaghtani', homeProvinceId:'chach' }
    ] },
    familyPresets:{ standard:{ name:'Batu in the field', diff:'about age 36 · western command', desc:'Your brother Shiban and your cousins Baidar and Qadan command columns of your host. Your brothers Orda and Berke, your uncles Chagatai and Ogodei and your other cousins live elsewhere. Your young son Sartaq belongs to your household but stays at your camp on the Volga.' } },
    onboarding:'ruler',
    intro:'You are Batu, grandson of Genghis Khan, leading the western command under Ogodei’s commission. Your columns stand at Volodymyr, Krakow, Cluj and Gyula, each with its own food and fighters, and your own purse is kept apart from the command’s account. Every land you take must be won in the field. Open Mobile coalition in Deeds to review your commanders and supplies.' }
];
Array.prototype.push.apply(FBDATA.startScenarios, FBDATA.startScenarios_1241);
});
