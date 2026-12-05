FB.bookmarkSources.stage({source:'data/starts_mobile_leaders.js',bookmarks:['476','493','568','634','711','800','867','1066','1096','1204','1241'],catalogs:[],shared:[]}, function (FBDATA) {
/* Mobile leader beginnings are ordinary start declarations. */
FBDATA.startScenarios_mobile_leaders = [
  {
    "id": "qipchaq_leader_1204",
    "bookmarkIds": [
      "1204"
    ],
    "alwaysUnlocked": true,
    "name": "Eastern Qipchaq following",
    "desc": "Lead the eastern Qipchaq following on the lower Syr Darya, on land that Khwarazm holds. Your people look to you to choose when to press a demand, when to raid, how to share the spoils and where the herds winter.",
    "mobilePrincipal": {
      "realmId": "qipchaq_following_1204",
      "memberId": "river_followers"
    },
    "fixedProvinceId": "lower_syr_darya",
    "sex": "m",
    "startCulture": "turkic",
    "startReligion": "tengri",
    "startAge": 30,
    "tier": 1,
    "profession": "farmer",
    "gold": 12,
    "prestige": 5,
    "piety": 0,
    "familyPresets": {
      "standard": {
        "name": "The following’s leader",
        "diff": "You begin without relatives"
      }
    },
    "tracks": [
      "qipchaq_camp_household_1204",
      "qipchaq_leadership_1204",
      "opening_qipchaq_leader_1204"
    ],
    "intro": "You are {name}, leader of the eastern Qipchaq following. In Deeds, open Lead the Qipchaq following to begin; Learn to lead the Qipchaq tracks your first goals. Your members have a say in large choices, outside rulers answer for themselves, and your own purse is separate from the camp’s treasury."
  },
  {
    "id": "pontic_leader_476",
    "bookmarkIds": [
      "476"
    ],
    "alwaysUnlocked": true,
    "name": "Pontic following",
    "desc": "Lead the senior Pontic following camped beside Cherson, the last Roman port on the northern shore. Your households bargain with the city for pasture, trade and pay while its walls look on.",
    "mobilePrincipal": {
      "realmId": "pontic_following_476",
      "memberId": "elder_following"
    },
    "fixedProvinceId": "cherson",
    "sex": "m",
    "startCulture": "turkic",
    "startReligion": "tengri",
    "startAge": 30,
    "tier": 1,
    "profession": "farmer",
    "gold": 12,
    "prestige": 5,
    "piety": 0,
    "familyPresets": {
      "standard": {
        "name": "The following’s leader",
        "diff": "You begin without relatives"
      }
    },
    "tracks": [
      "pontic_camp_household_476"
    ],
    "intro": "You are {name}, head of the senior following and leader of the Pontic Followings. Open Work in the Pontic camp for a day’s paid work. Mobile coalition in Deeds is where you hear your members, check supplies and deal with outsiders. Your people hold no county of their own."
  },
  {
    "id": "saragur_leader_476",
    "bookmarkIds": [
      "476"
    ],
    "alwaysUnlocked": true,
    "name": "Saragur following",
    "desc": "Lead the Saragur following at the Lower Don crossings, where steppe herds meet the river routes toward the Black Sea. Your people look to you to keep the pastures, the crossings and the peace with neighbors.",
    "mobilePrincipal": {
      "realmId": "saragur_following_476",
      "memberId": "first_following"
    },
    "fixedProvinceId": "sarkel",
    "sex": "m",
    "startCulture": "oghuric_476",
    "startReligion": "steppe_traditional_476",
    "startAge": 30,
    "tier": 1,
    "profession": "farmer",
    "gold": 12,
    "prestige": 5,
    "piety": 0,
    "familyPresets": {
      "standard": {
        "name": "The following’s leader",
        "diff": "You begin without relatives"
      }
    },
    "tracks": [
      "saragur_camp_household_476"
    ],
    "intro": "You are {name}, leader of the Saragur following. Open Work in the Saragur camp for a day’s paid work. Mobile coalition in Deeds is where you hear your members, check supplies and deal with outsiders. Your people hold no county of their own."
  },
  {
    "id": "oghur_leader_476",
    "bookmarkIds": [
      "476"
    ],
    "alwaysUnlocked": true,
    "name": "Oghur following",
    "desc": "Lead an Oghur following on the Lower Volga channels, where reed-lined waters feed the herds. Your people look to you to guard the grazing, deal with rival camps and decide where to move.",
    "mobilePrincipal": {
      "realmId": "oghur_following_476",
      "memberId": "first_following"
    },
    "fixedProvinceId": "atil",
    "sex": "m",
    "startCulture": "oghuric_476",
    "startReligion": "steppe_traditional_476",
    "startAge": 30,
    "tier": 1,
    "profession": "farmer",
    "gold": 12,
    "prestige": 5,
    "piety": 0,
    "familyPresets": {
      "standard": {
        "name": "The following’s leader",
        "diff": "You begin without relatives"
      }
    },
    "tracks": [
      "oghur_camp_household_476"
    ],
    "intro": "You are {name}, leader of the Oghur following. Open Work in the Oghur camp for a day’s paid work. Mobile coalition in Deeds is where you hear your members, check supplies and deal with outsiders. Your people hold no county of their own."
  }
];
Array.prototype.push.apply(FBDATA.startScenarios,FBDATA.startScenarios_mobile_leaders);
/* Explicit retained-world start lists admit only their existing followings. */
if (FBDATA.bookmarks['476']) {
  var world = FBDATA.bookmarks['476'];
  function include(worldLayer) {
    if (!Array.isArray(worldLayer.starts) && !Array.isArray(world.starts)) return;
    var entries = (worldLayer.starts || world.starts).slice(), realms = worldLayer.realms || world.realms || [];
    FBDATA.startScenarios_mobile_leaders.forEach(function (sc) {
      if (sc.bookmarkIds.indexOf('476') >= 0 && realms.some(function (r) {
        return r.id === sc.mobilePrincipal.realmId && r.mobile && r.mobile.origin === sc.fixedProvinceId;
      }) && entries.indexOf(sc.id) < 0) entries.push(sc.id);
    });
    worldLayer.starts = entries;
  }
  include(world);
  Object.keys(world.revisions || {}).forEach(function (id) {include(world.revisions[id]);});
}
});
