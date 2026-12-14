FB.bookmarkSources.stage({"source":"data/starts_rulers_568.js","bookmarks":["568"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* Three existing Frankish courts in the fresh 568 revision. */
window.FBDATA = window.FBDATA || {};

FBDATA.startScenarios_rulers_568 = [
  { id:'sigebert_568', bookmarkIds:['568'], alwaysUnlocked:true,
    rulerRealmId:'austrasia_568', governmentForm:'regnum', fixedProvinceId:'metz',
    characterName:'Sigebert I', sex:'m', startCulture:'frankish', startReligion:'nicene',
    name:'Sigebert I at Metz', desc:'You rule Austrasia from Metz, newly married to Brunhild and newly enriched by Charibert’s share of the Frankish lands.',
    tier:6, profession:'noble', gold:100, prestige:120, piety:20,
    familyPresets:{ standard:{ name:'The Austrasian court', diff:'age 33 · king at Metz',
      desc:'Brunhild, your Visigothic wife, lives with you at Metz without children yet, while your brothers Guntram and Chilperic rule Burgundy and Soissons.' } },
    tracks:['sigebert_agenda_568'], trackLocations:{sigebert_agenda_568:['metz']}, onboarding:'ruler',
    intro:'You are Sigebert I, ruling Austrasia from Metz, the old Roman Divodurum. Brunhild, your Visigothic bride, keeps court with you. Your brothers Chilperic and Guntram rule the other Frankish shares. Open your court agenda in Deeds to begin.' },
  { id:'chilperic_568', bookmarkIds:['568'], alwaysUnlocked:true,
    rulerRealmId:'neustria_568', governmentForm:'regnum', fixedProvinceId:'laon',
    characterName:'Chilperic I', sex:'m', startCulture:'frankish', startReligion:'nicene',
    name:'Chilperic I at Soissons', desc:'You rule Neustria from Soissons, the youngest of Chlothar’s sons, with Paris in your hands and an eye on more of Charibert’s lands.',
    tier:6, profession:'noble', gold:100, prestige:120, piety:20,
    familyPresets:{ standard:{ name:'The Soissons court', diff:'age 29 · king at Soissons',
      desc:'You have no queen at Soissons; your brothers Sigebert and Guntram rule Austrasia and Burgundy, while your mother Aregund lives in Paris and Audovera with your sons Theudebert, Merovech and Clovis stays at Le Mans.' } },
    tracks:['chilperic_agenda_568'], trackLocations:{chilperic_agenda_568:['laon']}, onboarding:'ruler',
    intro:'You are Chilperic I, ruling Neustria from Soissons. Your brother Sigebert’s marriage to Brunhild has outshone your court. Paris is yours for now, and your brothers watch it closely. Open your court agenda in Deeds to begin.' },
  { id:'guntram_568', bookmarkIds:['568'], alwaysUnlocked:true,
    rulerRealmId:'burgundy_568', governmentForm:'regnum', fixedProvinceId:'orleans',
    characterName:'Guntram', sex:'m', startCulture:'frankish', startReligion:'nicene',
    name:'Guntram at Orleans', desc:'You rule Orleans and Burgundy, from the Loire to the Rhône, as the eldest of Chlothar’s surviving sons.',
    tier:6, profession:'noble', gold:100, prestige:120, piety:20,
    familyPresets:{ standard:{ name:'The Orleans court', diff:'age 36 · king at Orleans',
      desc:'You keep court at Orleans while your wife Austregild and infant son Chlothar stay in Burgundy; your brothers Sigebert and Chilperic rule Austrasia and Soissons.' } },
    tracks:['guntram_agenda_568'], trackLocations:{guntram_agenda_568:['orleans']}, onboarding:'ruler',
    intro:'You are Guntram, ruling Orleans and Burgundy as the eldest of Chlothar’s surviving sons. Sigebert and Chilperic eye each other across your borders, and the Lombards in Pannonia look toward Italy. Open your court agenda in Deeds to begin.' }
];
(function () {
  'use strict';
  var draft = FBDATA.bookmarkCompositionDrafts && FBDATA.bookmarkCompositionDrafts.spring_568;
  if (!draft) return;
  try {
    var positions = FB.bookmarkCompositions.captureStarts('spring_568','frankish',FBDATA.startScenarios_rulers_568);
    FBDATA.startScenarios_rulers_568.forEach(function (definition) {
      draft.starts.push({definition:JSON.parse(JSON.stringify(definition)),source:'data/starts_rulers_568.js',after:positions[definition.id]});
    });
  } catch (error) { draft.faults.push({source:'data/starts_rulers_568.js',message:error.message}); }
})();
});
