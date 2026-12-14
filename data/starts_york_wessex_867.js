FB.bookmarkSources.stage({"source":"data/starts_york_wessex_867.js","bookmarks":["867"],"catalogs":["religiousActivities","religiousPatronage"],"shared":[]}, function (FBDATA) {
window.FBDATA = window.FBDATA || {};

FBDATA.startScenarios_york_wessex_867 = [
  { id:'aethelred_wessex_867', bookmarkIds:['867'], alwaysUnlocked:true,
    rulerRealmId:'wessex', governmentForm:'territorial', fixedProvinceId:'winchester',
    characterName:'Æthelred I', sex:'m', startCulture:'english', startReligion:'catholic',
    name:'Æthelred I of Wessex', desc:'The great army that took York last winter may turn south. Decide what Wessex can spare for its neighbors.',
    tier:6, profession:'noble', gold:120, prestige:150, piety:10,
    familyPresets:{ standard:{ name:'The West Saxon court', diff:'age 20 · king of Wessex', desc:'Your brother Alfred stands at your side in Winchester, while your sister Æthelswith lives in Mercia; your father Æthelwulf and elder brothers have died.' } },
    onboarding:'ruler',
    intro:'You are Æthelred I, king of Wessex, ruling from Winchester in 867. Halfdan Ragnarsson’s Norse court holds York, and King Burgred’s Mercia lies between that city and your lands. Review Rank & Realm, then decide whether to guard Wessex or help your neighbors.' },
  { id:'york_household_867', bookmarkIds:['867'], alwaysUnlocked:true,
    fixedProvinceId:'york', startCulture:'english', startReligion:'catholic', startAge:24,
    name:'York Artisan Household', desc:'An artisan’s family in York under its new Norse masters. Keep the craft alive, take on repair work and decide whether to stay.',
    tier:1, profession:'craftsman', gold:15, prestige:5, piety:0,
    familyPresets:{
      standard:{ name:'Young artisan household', diff:'age 24 · parents and siblings' },
      established:{ name:'Established artisan household', diff:'age 24 · spouse and young children' }
    },
    tracks:['york_household_track_867'], trackLocations:{ york_household_track_867:['york'] },
    intro:'You are {name}, an artisan of {province}. Your household needs a living under York’s new masters. Repair orders, work at the bench and the question of staying are yours to weigh. Open your household story in Deeds to begin.' },
  /* The Norse leader at occupied York. His court is Norse pagan in the fresh
     norse_york revision below; retained worlds keep their inherited court
     faith for matching saves and do not offer new campaigns. */
  { id:'halfdan_york_867', bookmarkIds:['867'], alwaysUnlocked:true,
    rulerRealmId:'york', governmentForm:'territorial', fixedProvinceId:'york',
    characterName:'Halfdan Ragnarsson', sex:'m', startCulture:'norse', startReligion:'catholic',
    revisionIdentities:{ '867':{ governments_v2_islamic_v1_norse_york_v1:{ startReligion:'norse_pagan' } } },
    name:'Halfdan Ragnarsson at York', desc:'You lead the Norse court at York, which the great army took last winter. Northumbria, Mercia, East Anglia and Wessex still have their own kings.',
    tier:6, profession:'noble', gold:120, prestige:150, piety:10,
    familyPresets:{ standard:{ name:'The Norse court at York', diff:'age 47 · war leader', desc:'Your brother Ubba is with you at York, while Ivar in Dublin, Björn at Uppsala and Sigurd at Roskilde live across the sea.' } },
    onboarding:'ruler',
    intro:'You are Halfdan Ragnarsson, and your Norse court holds York and the land around it in 867. Northumbria, Mercia, East Anglia and Wessex keep their own kings. Review Rank & Realm, then decide whether to hold York, march against your neighbors or seek terms with them.' }
];

Array.prototype.push.apply(FBDATA.startScenarios, FBDATA.startScenarios_york_wessex_867);

/* The fresh 867 world gives the York court its Norse pagan faith and declares
   the West Saxon and Ragnarsson families on that fresh revision alone. Retained
   revisions, shared map rows and other bookmarks stay as they were. Saves of
   earlier revisions keep restoring their own worlds. */
(function () {
  'use strict';
  var raw = FBDATA.bookmarks['867'];
  var sourceId = 'governments_v2_islamic_v1';
  var revisionId = 'governments_v2_islamic_v1_norse_york_v1';
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  if (!raw.revisions[sourceId] || raw.revisions[revisionId])
    throw new Error('Missing source or duplicate Norse York world revision.');
  var source = Object.assign({},raw,raw.revisions.baseline,raw.revisions[sourceId]);
  var revision = {};
  /* The public revision contract replaces whole fields. Preserve every
     supported effective source field. */
  ['geography','opening','openingRevision','provinces','realms','duchies','kingdoms',
    'empires','straits','crossingClasses','localInstitutions','settlementLayout',
    'climate','religiousHeads','starts','stories','storyRegions','scripted',
    'openingRevisions','openingLegacyRevision','startLocations'].forEach(function (field) {
    if (source[field] !== undefined) revision[field] = copy(source[field]);
  });
  var courts867 = {
    wessex:{
      dynasty:'Wessex',
      founderId:'egbert',
      spouseId:null,
      rulerFatherId:'aethelwulf',
      rulerMotherId:'osburh',
      members:[
        { id:'egbert', name:'Egbert', sex:'m', born:775, culture:'english', religion:'catholic', alive:false, died:839 },
        { id:'aethelwulf', name:'Æthelwulf', sex:'m', born:800, culture:'english', religion:'catholic', alive:false, died:858, fatherId:'egbert' },
        { id:'osburh', name:'Osburh', sex:'f', born:810, culture:'english', religion:'catholic', alive:false, died:855 },
        { id:'aethelstan', name:'Æthelstan', sex:'m', born:826, culture:'english', religion:'catholic', alive:false, died:852, fatherId:'aethelwulf' },
        { id:'aethelbald', name:'Æthelbald', sex:'m', born:834, culture:'english', religion:'catholic', alive:false, died:860, fatherId:'aethelwulf', motherId:'osburh' },
        { id:'aethelberht', name:'Æthelberht', sex:'m', born:836, culture:'english', religion:'catholic', alive:false, died:865, fatherId:'aethelwulf', motherId:'osburh' },
        { id:'aethelswith', name:'Æthelswith', sex:'f', born:838, culture:'english', religion:'catholic', fatherId:'aethelwulf', motherId:'osburh', spouseId:null, homeProvinceId:'tamworth' },
        { id:'alfred', name:'Alfred', sex:'m', born:849, culture:'english', religion:'catholic', fatherId:'aethelwulf', motherId:'osburh', mar:12, trait:'patient', spouseId:null, homeProvinceId:'winchester' }
      ]
    },
    york:{
      dynasty:'Ragnarsson',
      founderId:'ragnar',
      spouseId:null,
      rulerFatherId:'ragnar',
      rulerMotherId:'aslaug',
      members:[
        { id:'ragnar', name:'Ragnar Lodbrok', sex:'m', born:790, culture:'norse', religion:'norse_pagan', alive:false, died:865 },
        { id:'aslaug', name:'Aslaug', sex:'f', born:796, culture:'norse', religion:'norse_pagan', alive:false, died:860 },
        { id:'ivar', name:'Ivar the Boneless', sex:'m', born:816, culture:'norse', religion:'norse_pagan', fatherId:'ragnar', motherId:'aslaug', mar:12, trait:'ambitious', spouseId:null, homeProvinceId:'dublin' },
        { id:'ubba', name:'Ubba', sex:'m', born:818, culture:'norse', religion:'norse_pagan', fatherId:'ragnar', mar:11, trait:'wrathful', spouseId:null, homeProvinceId:'york' },
        { id:'bjorn', name:'Björn Ironside', sex:'m', born:822, culture:'norse', religion:'norse_pagan', fatherId:'ragnar', motherId:'aslaug', mar:12, trait:'brave', spouseId:null, homeProvinceId:'uppsala' },
        { id:'sigurd', name:'Sigurd Snake-in-the-Eye', sex:'m', born:825, culture:'norse', religion:'norse_pagan', fatherId:'ragnar', motherId:'aslaug', mar:10, trait:'proud', spouseId:null, homeProvinceId:'roskilde' }
      ]
    }
  };
  var found = {};
  revision.realms = revision.realms.map(function (realm) {
    if (realm.id === 'wessex') {
      found.wessex = true;
      return Object.assign({},realm,{royalCourt:copy(courts867.wessex)});
    }
    if (realm.id === 'york') {
      found.york = true;
      return Object.assign({},realm,{religion:'norse_pagan',royalCourt:copy(courts867.york)});
    }
    return realm;
  });
  if (!found.wessex || !found.york) throw new Error('Missing Wessex or York court in the 867 source revision.');
  /* Nonempty religious-offer scopes match exact revision ids. Carry the
     source's offers so the fresh world keeps every religious activity. */
  [FBDATA.religiousActivities,FBDATA.religiousPatronage].forEach(function (table) {
    Object.keys(table || {}).forEach(function (id) {
      var definition = table[id], openings = definition.openings;
      if (!openings || !openings.some(function (o) { return o.id === '867' && o.revision === sourceId; })) return;
      if (openings.some(function (o) { return o.id === '867' && o.revision === revisionId; })) return;
      table[id] = Object.assign({},definition,{openings:copy(openings).concat([{id:'867',revision:revisionId}])});
    });
  });
  raw.revisions[revisionId] = revision;
  raw.revision = revisionId;
})();
});
