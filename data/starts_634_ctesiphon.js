FB.bookmarkSources.stage({"source":"data/starts_634_ctesiphon.js","bookmarks":["634"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* A fictional farming household in the Ctesiphon district. */
FBDATA.startScenarios_634_ctesiphon = [
  { id:'ctesiphon_household_634', bookmarkIds:['634'], alwaysUnlocked:true,
    fixedProvinceId:'baghdad', startCulture:'syriac', startReligion:'east_syriac', startAge:24,
    revisionIdentities:{'634':{core_identities_v3:{startReligion:'east_syriac_local_634'},core_courts_v4:{startReligion:'east_syriac_local_634'}}},
    name:'Ctesiphon Farming Household',
    desc:'A Syriac Christian farming family in the fields around Ctesiphon, with dues to keep straight and new masters possibly on the way. Staying put is as good a life as any.',
    tier:1, profession:'farmer', gold:20, prestige:5, piety:0,
    familyPresets:{ established:{ diff:'age 24 · spouse and young children' } }, startEffects:{ landPlots:1 },
    tracks:['ctesiphon_household_track_634','opening_ctesiphon_634'],
    trackLocations:{ ctesiphon_household_track_634:['baghdad'], opening_ctesiphon_634:['baghdad'] },
    intro:'You are {name}, a farmer in the Ctesiphon district. Your household belongs to the local Syriac Christian community. Fields, stores and dues fill your days, and the war may yet bring new masters to the district. Open your household story in Deeds to consider the next step.' }
];
(function () {
  'use strict';
  var source = FBDATA.bookmarkCompositionSources && FBDATA.bookmarkCompositionSources.autumn_634;
  if (!source || !source.input) return;
  try {
    var positions = FB.bookmarkCompositions.captureStarts('autumn_634','ctesiphon',FBDATA.startScenarios_634_ctesiphon);
    FBDATA.startScenarios_634_ctesiphon.forEach(function (definition) {
      source.input.starts.push({definition:JSON.parse(JSON.stringify(definition)),locations:['baghdad'],
        source:'data/starts_634_ctesiphon.js',after:positions[definition.id]});
    });
  } catch (error) { source.faults = (source.faults || []).concat([error.message]); }
})();
});
