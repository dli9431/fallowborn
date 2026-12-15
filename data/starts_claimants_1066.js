FB.bookmarkSources.stage({"source":"data/starts_claimants_1066.js","bookmarks":["1066"],"catalogs":[],"shared":[]}, function (FBDATA) {
window.FBDATA = window.FBDATA || {};

FBDATA.startScenarios_claimants_1066 = [
  { id:'harold_1066', bookmarkIds:['1066'], alwaysUnlocked:true,
    rulerRealmId:'england_1066', governmentForm:'territorial', fixedProvinceId:'london',
    characterName:'Harold Godwinson', sex:'m', startCulture:'english', startReligion:'catholic',
    name:'Harold Godwinson of England', desc:'You wear England’s crown at London in 1066. William of Normandy and Harald of Norway both claim it.',
    tier:6, profession:'noble', gold:120, prestige:150, piety:10,
    familyPresets:{ standard:{ name:'The English court', diff:'age 44 · king of England', desc:'Your wife Ealdgyth and your children Godwin, Edmund, Magnus, Gytha and Gunhild keep court with you at London. Your mother Gytha at Exeter, your sister Edith at Winchester, Edith Swanneck at Cambridge, and your brothers Tostig, Gyrth, Leofwine and Wulfnoth live elsewhere.' } },
    onboarding:'ruler',
    intro:'You were crowned king in January. William of Normandy and Harald of Norway both claim your crown. Review Rank & Realm, then decide where to meet them.' },
  { id:'william_1066', bookmarkIds:['1066'], alwaysUnlocked:true,
    rulerRealmId:'normandy', governmentForm:'territorial', fixedProvinceId:'rouen',
    characterName:'William the Bastard', sex:'m', startCulture:'norman', startReligion:'catholic',
    name:'William of Normandy', desc:'You rule Normandy under the French crown. You and Harald of Norway both claim the crown that Harold Godwinson wears in England.',
    tier:5, profession:'noble', gold:100, prestige:120, piety:10,
    familyPresets:{ standard:{ name:'The ducal court at Rouen', diff:'age 38 · duke of Normandy', desc:'Your wife Matilda of Flanders, your sons Robert, Richard and William, and your daughter Adela keep court with you at Rouen. Your daughter Cecilia lives at Caen, your half-brothers Odo and Robert of Mortain hold seats at Bayeux and Caen, and Henry is not yet born in 1066.' } },
    onboarding:'ruler',
    intro:'You are William the Bastard, duke of Normandy under the French crown. Harold Godwinson was crowned king of England in January, and you and Harald of Norway both claim his crown. Taking it means paying for a war across the Channel. Review Rank & Realm, then decide whether and when to cross.' },
  { id:'harald_1066', bookmarkIds:['1066'], alwaysUnlocked:true,
    rulerRealmId:'norway_1066', governmentForm:'territorial', fixedProvinceId:'trondheim',
    characterName:'Harald Hardrada', sex:'m', startCulture:'norse', startReligion:'catholic',
    name:'Harald Hardrada of Norway', desc:'You rule Norway from Trondheim. You and William of Normandy both claim the crown that Harold Godwinson wears in England.',
    tier:6, profession:'noble', gold:120, prestige:150, piety:10,
    familyPresets:{ standard:{ name:'The Norwegian court', diff:'age 51 · king of Norway', desc:'Your wife Elisiv of Kiev, your sons Magnus and Olaf, and your daughters Ingegerd and Maria keep court with you at Trondheim. Your second wife Tora Torbergsdatter lives in Bergen.' } },
    onboarding:'ruler',
    intro:'You are Harald Hardrada, king of Norway. Harold Godwinson was crowned king of England in January, and you and William of Normandy both claim his crown. An invasion across the North Sea must be paid for while Norway still needs governing. Review Rank & Realm, then decide whether and when to sail.' },
  { id:'thegn_household_1066', bookmarkIds:['1066'], alwaysUnlocked:true,
    fixedProvinceId:'york', startCulture:'english', startReligion:'catholic', startAge:30,
    name:'York Thegn Household', desc:'A lesser landholding family at York with a plot to keep. Weigh your work and stores, and whether the road south is for you while rivals eye Harold’s crown.',
    tier:2, profession:'noble', gold:40, prestige:20, piety:5,
    startEffects:{ landPlots:1 }, familyPresets:{ established:{} },
    tracks:['thegn_track_1066'], trackLocations:{ thegn_track_1066:['york'] },
    intro:'You are {name}, a lesser landholder of {province}. Your family has a small private plot and a household to maintain. Local work, stores and the road south offer choices as the year advances. Open your household story in Deeds to decide which commitments you can afford.' }
];

Array.prototype.push.apply(FBDATA.startScenarios, FBDATA.startScenarios_claimants_1066);

/* Declare the 1066 claimant royal families and cross-realm kin links on the
   fresh 1066 world and its expanded North Atlantic source only, keeping the
   1066 baseline and retained revisions unchanged for released saves. */
(function () {
  'use strict';
  var b = FBDATA.bookmarks && FBDATA.bookmarks['1066'];
  if (!b || !b.revisions) return;
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  var COURTS_1066 = {
    england_1066:{
      dynasty:'Godwin', founderId:'godwin',
      rulerFatherId:'godwin', rulerMotherId:'gytha',
      spouseId:'ealdgyth', rulerAdditionalSpouseIds:['edith_swanneck'], rulerMarriageLawException:true,
      members:[
        { id:'wulfnoth_cild', name:'Wulfnoth Cild', sex:'m', born:970, culture:'english', religion:'catholic', alive:false, died:1014 },
        { id:'godwin', name:'Godwin', sex:'m', born:1001, culture:'english', religion:'catholic', fatherId:'wulfnoth_cild', alive:false, died:1053 },
        { id:'thorkel', name:'Thorkel Sprakling', sex:'m', born:970, culture:'norse', religion:'catholic', alive:false, died:1010 },
        { id:'gytha', name:'Gytha', sex:'f', born:997, culture:'norse', religion:'catholic', fatherId:'thorkel', homeProvinceId:'exeter' },
        { id:'ulf', name:'Ulf Jarl', sex:'m', born:993, culture:'norse', religion:'catholic', fatherId:'thorkel', alive:false, died:1026 },
        { id:'sweyn_godwinson', name:'Sweyn', sex:'m', born:1020, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', alive:false, died:1052 },
        { id:'edith', name:'Edith', sex:'f', born:1025, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', spouseId:null, homeProvinceId:'winchester' },
        { id:'tostig', name:'Tostig', sex:'m', born:1026, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', mar:11, trait:'wrathful', homeProvinceId:'bruges' },
        { id:'gyrth', name:'Gyrth', sex:'m', born:1032, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', mar:10, homeProvinceId:'norwich' },
        { id:'leofwine', name:'Leofwine', sex:'m', born:1035, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', mar:9, homeProvinceId:'canterbury' },
        { id:'gunhild_sister', name:'Gunhild', sex:'f', born:1036, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', homeProvinceId:'winchester' },
        { id:'wulfnoth', name:'Wulfnoth', sex:'m', born:1040, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', homeProvinceId:'rouen' },
        { id:'ealdgyth', name:'Ealdgyth', sex:'f', born:1038, culture:'english', religion:'catholic', spouseId:'ruler', homeProvinceId:'london' },
        { id:'edith_swanneck', name:'Edith Swanneck', sex:'f', born:1025, culture:'english', religion:'catholic', spouseId:'ruler', homeProvinceId:'cambridge' },
        { id:'godwin_son', name:'Godwin', sex:'m', born:1049, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' },
        { id:'edmund', name:'Edmund', sex:'m', born:1051, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' },
        { id:'magnus', name:'Magnus', sex:'m', born:1053, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' },
        { id:'gytha_daughter', name:'Gytha', sex:'f', born:1053, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' },
        { id:'gunhild', name:'Gunhild', sex:'f', born:1055, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' }
      ]
    },
    denmark_1066:{
      dynasty:'Estridsen', founderId:'ulf', rulerFatherId:'ulf',
      members:[
        { id:'ulf', link:{ realmId:'england_1066', memberId:'ulf' } }
      ]
    },
    normandy:{
      dynasty:'Normandy', founderId:'rollo',
      rulerFatherId:'robert_i', rulerMotherId:'herleva',
      spouseId:'matilda',
      members:[
        { id:'rollo', name:'Rollo', sex:'m', born:860, culture:'norse', religion:'catholic', alive:false, died:930 },
        { id:'william_longsword', name:'William Longsword', sex:'m', born:905, culture:'norman', religion:'catholic', fatherId:'rollo', alive:false, died:942 },
        { id:'richard_i', name:'Richard I', sex:'m', born:933, culture:'norman', religion:'catholic', fatherId:'william_longsword', alive:false, died:996 },
        { id:'richard_ii', name:'Richard II', sex:'m', born:963, culture:'norman', religion:'catholic', fatherId:'richard_i', alive:false, died:1026 },
        { id:'hawise', name:'Hawise', sex:'f', born:977, culture:'norman', religion:'catholic', fatherId:'richard_i', alive:false, died:1034 },
        { id:'alan_iii', name:'Alan III', sex:'m', born:997, culture:'brezhon', religion:'catholic', motherId:'hawise', alive:false, died:1040 },
        { id:'robert_i', name:'Robert I', sex:'m', born:1000, culture:'norman', religion:'catholic', fatherId:'richard_ii', alive:false, died:1035 },
        { id:'herleva', name:'Herleva', sex:'f', born:1010, culture:'norman', religion:'catholic', alive:false, died:1050 },
        { id:'herluin', name:'Herluin de Conteville', sex:'m', born:1001, culture:'norman', religion:'catholic', homeProvinceId:'evreux' },
        { id:'adelaide', name:'Adelaide', sex:'f', born:1030, culture:'norman', religion:'catholic', fatherId:'robert_i', motherId:'herleva', homeProvinceId:'rouen' },
        { id:'odo', name:'Odo of Bayeux', sex:'m', born:1032, culture:'norman', religion:'catholic', fatherId:'herluin', motherId:'herleva', mar:10, homeProvinceId:'bayeux' },
        { id:'robert_mortain', name:'Robert of Mortain', sex:'m', born:1036, culture:'norman', religion:'catholic', fatherId:'herluin', motherId:'herleva', mar:11, homeProvinceId:'caen' },
        { id:'matilda', name:'Matilda of Flanders', sex:'f', born:1031, culture:'frankish', religion:'catholic', spouseId:'ruler', homeProvinceId:'rouen' },
        { id:'robert_curthose', name:'Robert', sex:'m', born:1051, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'rouen' },
        { id:'richard_son', name:'Richard', sex:'m', born:1054, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'rouen' },
        { id:'william_rufus', name:'William', sex:'m', born:1056, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'rouen' },
        { id:'cecilia', name:'Cecilia', sex:'f', born:1056, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'caen' },
        { id:'adela', name:'Adela', sex:'f', born:1062, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'rouen' }
      ]
    },
    brittany_1066:{
      dynasty:'Rennes', founderId:'alan_iii', rulerFatherId:'alan_iii',
      members:[
        { id:'alan_iii', link:{ realmId:'normandy', memberId:'alan_iii' } }
      ]
    },
    norway_1066:{
      dynasty:'Hardrada', founderId:'harald_fairhair',
      rulerFatherId:'sigurd_syr', rulerMotherId:'asta',
      spouseId:'elisiv', rulerAdditionalSpouseIds:['tora'], rulerMarriageLawException:true,
      members:[
        { id:'harald_fairhair', name:'Harald Fairhair', sex:'m', born:850, culture:'norse', religion:'norse_pagan', alive:false, died:932 },
        { id:'sigurd_rise', name:'Sigurd Rise', sex:'m', born:890, culture:'norse', religion:'norse_pagan', fatherId:'harald_fairhair', alive:false, died:940 },
        { id:'halfdan_hadafylki', name:'Halfdan', sex:'m', born:930, culture:'norse', religion:'norse_pagan', fatherId:'sigurd_rise', alive:false, died:970 },
        { id:'sigurd_syr', name:'Sigurd Syr', sex:'m', born:970, culture:'norse', religion:'catholic', fatherId:'halfdan_hadafylki', alive:false, died:1018 },
        { id:'asta', name:'Åsta', sex:'f', born:975, culture:'norse', religion:'catholic', alive:false, died:1025 },
        { id:'harald_grenske', name:'Harald Grenske', sex:'m', born:970, culture:'norse', religion:'norse_pagan', alive:false, died:995 },
        { id:'olaf_ii', name:'Olaf II', sex:'m', born:995, culture:'norse', religion:'catholic', fatherId:'harald_grenske', motherId:'asta', alive:false, died:1030 },
        { id:'yaroslav', link:{ realmId:'kiev_1066', memberId:'yaroslav' } },
        { id:'ingegerd', link:{ realmId:'kiev_1066', memberId:'ingegerd' } },
        { id:'elisiv', name:'Elisiv', sex:'f', born:1025, culture:'rus', religion:'orthodox', fatherId:'yaroslav', motherId:'ingegerd', spouseId:'ruler', homeProvinceId:'trondheim' },
        { id:'tora', name:'Tora', sex:'f', born:1025, culture:'norse', religion:'catholic', spouseId:'ruler', homeProvinceId:'bergen' },
        { id:'ingegerd_daughter', name:'Ingegerd', sex:'f', born:1046, culture:'norse', religion:'catholic', fatherId:'ruler', motherId:'elisiv', homeProvinceId:'trondheim' },
        { id:'maria', name:'Maria', sex:'f', born:1048, culture:'norse', religion:'catholic', fatherId:'ruler', motherId:'elisiv', homeProvinceId:'trondheim' },
        { id:'magnus', name:'Magnus', sex:'m', born:1049, culture:'norse', religion:'catholic', fatherId:'ruler', motherId:'tora', mar:8, homeProvinceId:'trondheim' },
        { id:'olaf', name:'Olaf', sex:'m', born:1050, culture:'norse', religion:'catholic', fatherId:'ruler', motherId:'tora', homeProvinceId:'trondheim' }
      ]
    },
    kiev_1066:{
      dynasty:'Rurikid', founderId:'rurik',
      rulerFatherId:'yaroslav', rulerMotherId:'ingegerd',
      members:[
        { id:'rurik', name:'Rurik', sex:'m', born:830, culture:'norse', religion:'norse_pagan', alive:false, died:879 },
        { id:'igor', name:'Igor', sex:'m', born:878, culture:'rus', religion:'slavic_pagan', fatherId:'rurik', alive:false, died:945 },
        { id:'sviatoslav_i', name:'Sviatoslav I', sex:'m', born:942, culture:'rus', religion:'slavic_pagan', fatherId:'igor', alive:false, died:972 },
        { id:'vladimir', name:'Vladimir', sex:'m', born:958, culture:'rus', religion:'orthodox', fatherId:'sviatoslav_i', alive:false, died:1015 },
        { id:'yaroslav', name:'Yaroslav', sex:'m', born:978, culture:'rus', religion:'orthodox', fatherId:'vladimir', alive:false, died:1054 },
        { id:'ingegerd', name:'Ingegerd', sex:'f', born:1001, culture:'norse', religion:'orthodox', alive:false, died:1050 },
        { id:'anne', name:'Anne', sex:'f', born:1030, culture:'rus', religion:'orthodox', fatherId:'yaroslav', motherId:'ingegerd', homeProvinceId:'paris' }
      ]
    },
    chernigov_1066:{
      dynasty:'Rurikid', founderId:'yaroslav',
      rulerFatherId:'yaroslav', rulerMotherId:'ingegerd',
      members:[
        { id:'yaroslav', link:{ realmId:'kiev_1066', memberId:'yaroslav' } },
        { id:'ingegerd', link:{ realmId:'kiev_1066', memberId:'ingegerd' } }
      ]
    },
    pereyaslavl_1066:{
      dynasty:'Rurikid', founderId:'yaroslav',
      rulerFatherId:'yaroslav', rulerMotherId:'ingegerd',
      members:[
        { id:'yaroslav', link:{ realmId:'kiev_1066', memberId:'yaroslav' } },
        { id:'ingegerd', link:{ realmId:'kiev_1066', memberId:'ingegerd' } }
      ]
    },
    novgorod_1066:{
      dynasty:'Rurikid', founderId:'iziaslav', rulerFatherId:'iziaslav',
      members:[
        { id:'iziaslav', link:{ realmId:'kiev_1066', memberId:'ruler' } }
      ]
    },
    turov_1066:{
      dynasty:'Rurikid', founderId:'iziaslav', rulerFatherId:'iziaslav',
      members:[
        { id:'iziaslav', link:{ realmId:'kiev_1066', memberId:'ruler' } }
      ]
    },
    france:{
      dynasty:'Capet', founderId:'henry_i',
      rulerFatherId:'henry_i', rulerMotherId:'anne', spouseId:null,
      members:[
        { id:'henry_i', name:'Henry I', sex:'m', born:1008, culture:'frankish', religion:'catholic', alive:false, died:1060 },
        { id:'anne', link:{ realmId:'kiev_1066', memberId:'anne' } }
      ]
    }
  };
  ['governments_v2_islamic_v1_institutions_v1', 'inhabited_v2_governments_v2_islamic_v1_institutions_v1'].forEach(function (revId) {
    var rev = b.revisions[revId];
    if (!rev) return;
    var baseRealms = rev.realms || b.realms || [];
    rev.realms = baseRealms.map(function (realm) {
      if (!COURTS_1066[realm.id]) return copy(realm);
      return Object.assign({}, copy(realm), { royalCourt:copy(COURTS_1066[realm.id]) });
    });
  });
})();
});
