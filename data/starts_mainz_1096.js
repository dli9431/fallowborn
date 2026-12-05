FB.bookmarkSources.stage({"source":"data/starts_mainz_1096.js","bookmarks":["1096"],"catalogs":[],"shared":[]}, function (FBDATA) {
/* The fictional household and bounded Mainz shelter use a fresh world revision.
   Retained campaigns keep their original institutions, people and story list. */
window.FBDATA = window.FBDATA || {};

FBDATA.startScenarios_mainz_1096 = [
  { id:'mainz_jewish_household_1096', bookmarkIds:['1096'], alwaysUnlocked:true,
    fixedProvinceId:'mainz', startCulture:'ashkenazi', startReligion:'jewish', startAge:30,
    name:'Mainz Jewish Craft Household',
    desc:'A Jewish craft family in Mainz, with work, kin and community to look after. A limited offer of shelter may be yours to weigh, with no promise of safety.',
    tier:1, profession:'craftsman', gold:15, prestige:5, piety:0,
    familyPresets:{ established:{} },
    tracks:['mainz_household_track_1096','mainz_party_1096','opening_mainz_1096'],
    trackLocations:{ mainz_household_track_1096:['mainz'], mainz_party_1096:['mainz'], opening_mainz_1096:['mainz'] },
    intro:'You are {name}, a craft worker of Mainz. Your days are made of work at the bench, family and the life of your congregation, whatever dangers gather. Review your work and household plans in Deeds. A refuge, should you seek one, needs the consent of each person going, permission from those who offer it and your own decision to go in.' }
];
Array.prototype.push.apply(FBDATA.startScenarios, FBDATA.startScenarios_mainz_1096);
});
