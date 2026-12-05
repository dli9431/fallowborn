FB.bookmarkSources.stage({"source":"data/starts_634_damascus.js","bookmarks":["634"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* A fictional craft household in Damascus. */
FBDATA.startScenarios_634_damascus = [
  { id:'damascus_household_634', bookmarkIds:['634'], alwaysUnlocked:true,
    fixedProvinceId:'damascus', startCulture:'syriac', startReligion:'chalcedonian', startAge:24,
    revisionIdentities:{'634':{core_identities_v3:{startReligion:'chalcedonian_local_634'},core_courts_v4:{startReligion:'chalcedonian_local_634'}}},
    name:'Damascus craft household',
    desc:'A Syriac Christian craft family in Damascus, with Medina’s armies drawing toward the city. Keep your trade going and decide whether to stay.',
    tier:1, profession:'craftsman', gold:20, prestige:5, piety:0,
    familyPresets:{ established:{ diff:'age 24 · spouse and young children' } },
    tracks:['damascus_household_track_634','opening_damascus_634'],
    trackLocations:{ damascus_household_track_634:['damascus'], opening_damascus_634:['damascus'] },
    intro:'You are {name}, a craft worker in Damascus. Your household belongs to the local Syriac Christian community. Orders at the bench, stores and dues fill your days while armies gather beyond the city. Open your household story in Deeds to consider the next step.' }
];
(function () {
  'use strict';
  var source = FBDATA.bookmarkCompositionSources && FBDATA.bookmarkCompositionSources.autumn_634;
  if (!source || !source.input) return;
  try {
    var positions = FB.bookmarkCompositions.captureStarts('autumn_634','damascus',FBDATA.startScenarios_634_damascus);
    FBDATA.startScenarios_634_damascus.forEach(function (definition) {
      source.input.starts.push({definition:JSON.parse(JSON.stringify(definition)),locations:['damascus'],
        source:'data/starts_634_damascus.js',after:positions[definition.id]});
    });
  } catch (error) { source.faults = (source.faults || []).concat([error.message]); }
})();
});
