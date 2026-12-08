/* Steppe rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Herds and followers take the place of land plots. A household rises by its
   animals, by fights won in service or by the people who follow it. A war
   leader also needs years of work, so one long war does not make one. Women
   keep herds and lead camps at every rank. Rank 3 is the head of a camp with
   sworn followers. It gives no land and does not make its holder leader of a
   confederation, and an heir keeps it only if enough followers stay.

   A people's later or more particular path comes before its general one. The
   numbers are game choices, not recorded customs. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_steppe = {
  /* Hunnic and Avar courts. Priscus met a captive who paid his master with the
     spoils he won in war, went free and ate at his master's table. He also met
     a widow of Bleda who governed a village. */
  steppe_court_riders:{
    priority:0,
    selector:{ cultures:['hunnic_451', 'avar_568'] },
    rank:{
      m:['Captive servant', 'Free rider', 'Leader’s companion', 'Head of a camp'],
      f:['Captive servant', 'Free woman of the camp', 'Keeper of herds', 'Lady of a camp']
    },
    freedom:{ routes:{
      purchase:{ name:'Pay your master for freedom' },
      brave_act:{ name:'Go free for courage in a fight' },
      masters_gift:{ name:'Ask your master to let you go', terms:{ minStanding:60 } },
      flight:{ name:'Ride away at night',
        text:'The horses are grazing far from the fires tonight, and the guard is asleep. By morning your family could be a long way across the grass.',
        escaped:'You ride by night and hide by day. At last you reach a camp where nobody asks who held you.' }
    } },
    steps:{
      0:{ routes:{
        ways_out:{ rule:'freedom' },
        war_spoils:{ requires:{ battles:1 }, cost:{ gold:20, prestige:0, piety:0 } }
      } },
      1:{ routes:{
        companion:{ requires:{ battles:2, herds:{ count:3, kind:'horses' } }, cost:{ gold:10, prestige:15, piety:0 } },
        open_table:{ requires:{ followers:{ count:5, loyalty:45 }, prestige:30 }, cost:{ gold:20, prestige:15, piety:0 } },
        herd_wealth:{ requires:{ herds:{ count:25 } }, cost:{ gold:15, prestige:10, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        war_leader:{ requires:{ years:10, battles:4, followers:{ count:12, loyalty:50 } }, cost:{ gold:30, prestige:30, piety:0 } },
        great_camp:{ requires:{ herds:{ count:60 }, followers:{ count:10, loyalty:50 } }, cost:{ gold:40, prestige:25, piety:0 } },
        camp_lady:{ requires:{ sex:'f', herds:{ count:55 }, followers:{ count:8, loyalty:50 } },
          cost:{ gold:30, prestige:20, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:40, war:25, stay:{ 3:6 } },
    herds:{ kinds:['sheep', 'cattle', 'horses'], cap:120 }
  },

  /* Oghuric and central steppe households. Little is known of their inner
     ranks, so this path rests on herds and on trade at the river crossings. */
  steppe_river_herders:{
    priority:0,
    selector:{ cultures:['oghuric_476', 'central_steppe_476'] },
    rank:{
      m:['Bound herder', 'Free herder', 'Herd owner', 'Head of a camp'],
      f:['Bound herder', 'Free herder', 'Herd owner', 'Lady of a camp']
    },
    freedom:{ routes:{
      purchase:{ name:'Pay your master for freedom' },
      earned_service:{ name:'Serve five years with the herds',
        text:'Keep your master’s animals for five years. Then your household is free.',
        terms:{ minStanding:10, serviceDays:1800 } },
      brave_act:{ name:'Go free for courage in a fight' },
      flight:{ name:'Cross the river at night',
        text:'The river is low and the far bank is dark. Another people grazes there, and they owe your master nothing.',
        escaped:'You cross holding the horses’ manes. On the far side a herder gives you milk and asks no questions.' }
    } },
    steps:{
      0:{ routes:{
        ways_out:{ rule:'freedom' },
        herd_work:{ requires:{ roles:['labor'], years:6, patron:{ role:'lord', standing:25 } },
          cost:{ gold:10, prestige:0, piety:0 } }
      } },
      1:{ routes:{
        herd_wealth:{ requires:{ herds:{ count:25 } }, cost:{ gold:15, prestige:10, piety:0 } },
        river_trade:{ requires:{ enterprises:{ count:1 }, herds:{ count:10 } }, cost:{ gold:25, prestige:10, piety:0 } },
        companion:{ requires:{ battles:2, herds:{ count:3, kind:'horses' } }, cost:{ gold:10, prestige:15, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        great_camp:{ requires:{ herds:{ count:60 }, followers:{ count:10, loyalty:50 } }, cost:{ gold:40, prestige:25, piety:0 } },
        war_leader:{ requires:{ years:10, battles:4, followers:{ count:12, loyalty:50 } }, cost:{ gold:30, prestige:30, piety:0 } },
        camp_lady:{ requires:{ sex:'f', herds:{ count:55 }, followers:{ count:8, loyalty:50 } },
          cost:{ gold:30, prestige:20, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:35, war:20, stay:{ 3:6 } },
    herds:{ kinds:['sheep', 'cattle', 'horses', 'camels'], cap:120 }
  },

  /* Christian Magyars of the kingdom. Castle warriors held land for service,
     and royal servants served the king himself. Herds stay beside plots. */
  steppe_magyar_estate:{
    priority:0,
    selector:{ cultures:['magyar'], faiths:['christian'], yearMin:1001 },
    rank:{
      m:['Bound servant', 'Freeman', 'Castle warrior', 'Lord of an estate'],
      f:['Bound servant', 'Freewoman', 'Landed freewoman', 'Lady of an estate']
    },
    freedom:{ routes:{
      purchase:{ name:'Pay your lord for freedom' },
      manumission:{ name:'Ask your lord for terms' },
      masters_will:{ name:'Ask to be freed for your lord’s soul',
        text:'Your lord promises to free your household in a will, as a gift for the soul.' },
      flight:{ name:'Run away' }
    } },
    steps:{
      0:{ routes:{
        ways_out:{ rule:'freedom' },
        estate_work:{ requires:{ roles:['labor'], years:8, patron:{ role:'lord', standing:40 } },
          cost:{ gold:20, prestige:0, piety:5 } }
      } },
      1:{ routes:{
        estate:{ rule:'manor' },
        castle_service:{ requires:{ roles:['arms'], years:4, standing:20 }, cost:{ gold:15, prestige:15, piety:0 } },
        herds_and_land:{ requires:{ herds:{ count:20 }, plots:2 }, cost:{ gold:25, prestige:10, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        settlement:{ rule:'barony' },
        royal_service:{ requires:{ roles:['arms'], years:10, standing:40, followers:{ count:8, loyalty:50 } },
          cost:{ gold:40, prestige:35, piety:0 } },
        great_household:{ requires:{ herds:{ count:40 }, plots:3, followers:{ count:8, loyalty:50 } },
          cost:{ gold:50, prestige:30, piety:5 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:30, war:20, stay:{ 3:5 } },
    herds:{ kinds:['sheep', 'cattle', 'horses'], cap:100, landPlots:true }
  },

  /* Other Magyars. Under a Christian ruler the ordinary ways to land open
     beside the herds. */
  steppe_magyar_camp:{
    priority:0,
    selector:{ cultures:['magyar'] },
    rank:{
      m:['Bound servant', 'Free herder', 'Clan warrior', 'Head of a camp'],
      f:['Bound servant', 'Free herder', 'Keeper of herds', 'Lady of a camp']
    },
    freedom:{ routes:{
      purchase:{ name:'Pay your master for freedom' },
      earned_service:{ name:'Serve five years with the herds',
        text:'Keep your master’s animals for five years. Then your household is free.',
        terms:{ minStanding:10, serviceDays:1800 } },
      brave_act:{ name:'Go free for courage in a fight' },
      flight:{ name:'Ride to another clan',
        text:'Another clan is breaking camp before dawn. Its wagons are leaving, and one of them has room for your family.',
        escaped:'The wagons roll for many days. When they stop, you are one more household of the clan.' }
    } },
    steps:{
      0:{ routes:{
        ways_out:{ rule:'freedom' },
        herd_work:{ requires:{ roles:['labor'], years:6, patron:{ role:'lord', standing:25 } },
          cost:{ gold:10, prestige:0, piety:0 } },
        war_spoils:{ requires:{ battles:1 }, cost:{ gold:20, prestige:0, piety:0 } }
      } },
      1:{ routes:{
        herd_wealth:{ requires:{ herds:{ count:30 } }, cost:{ gold:15, prestige:10, piety:0 } },
        clan_warrior:{ requires:{ battles:2, herds:{ count:4, kind:'horses' } }, cost:{ gold:10, prestige:15, piety:0 } },
        estate:{ rule:'manor', ruler:{ faiths:['christian'] } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        great_camp:{ requires:{ herds:{ count:60 }, followers:{ count:10, loyalty:50 } }, cost:{ gold:40, prestige:25, piety:0 } },
        war_leader:{ requires:{ years:10, battles:4, followers:{ count:12, loyalty:50 } }, cost:{ gold:30, prestige:30, piety:0 } },
        camp_lady:{ requires:{ sex:'f', herds:{ count:55 }, followers:{ count:8, loyalty:50 } },
          cost:{ gold:30, prestige:20, piety:0 } },
        settlement:{ rule:'barony', ruler:{ faiths:['christian'] } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:40, war:25, stay:{ 3:6 } },
    herds:{ kinds:['sheep', 'cattle', 'horses'], cap:120 }
  },

  /* Muslim Turks, and other peoples of Turkic culture who became Muslim, from
     the time of the first military land grants (946). A Muslim ruler may give
     a settlement. The household may also stay with its herds. */
  steppe_turkic_grant:{
    priority:0,
    selector:{ cultures:['turkic'], faiths:['muslim'], yearMin:946 },
    rank:{
      m:['Bound servant', 'Free herder', 'Commander’s rider', 'Camp commander'],
      f:['Bound servant', 'Free herder', 'Keeper of herds', 'Lady of a camp']
    },
    freedom:{ routes:{
      purchase:{ name:'Pay your master for freedom' },
      freedom_contract:{ name:'Buy freedom by written contract' },
      masters_will:{ name:'Ask to be freed by your master’s will' },
      brave_act:{ name:'Go free for courage in a fight' },
      flight:{ name:'Ride away at night',
        text:'A tribe is moving its flocks past the walls tonight. In the dust and noise, nobody counts the riders.',
        escaped:'You ride with the flocks until the walls are far behind. The tribe lets you stay.' }
    } },
    steps:{
      0:{ routes:{
        ways_out:{ rule:'freedom' },
        herd_work:{ requires:{ roles:['labor'], years:6, patron:{ role:'lord', standing:25 } },
          cost:{ gold:10, prestige:0, piety:5 } }
      } },
      1:{ routes:{
        commanders_rider:{ requires:{ battles:2, herds:{ count:4, kind:'horses' } }, cost:{ gold:10, prestige:15, piety:0 } },
        herd_wealth:{ requires:{ herds:{ count:30 } }, cost:{ gold:15, prestige:10, piety:5 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        land_grant:{ rule:'barony', ruler:{ faiths:['muslim'] } },
        war_leader:{ requires:{ years:10, battles:4, followers:{ count:12, loyalty:50 } }, cost:{ gold:30, prestige:30, piety:0 } },
        great_camp:{ requires:{ herds:{ count:60 }, followers:{ count:10, loyalty:50 } }, cost:{ gold:40, prestige:25, piety:5 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:40, war:25, stay:{ 3:6 } },
    herds:{ kinds:['sheep', 'cattle', 'horses', 'camels'], cap:120 }
  },

  /* Mongols. Commanders raised riders for their service, and senior wives and
     widows ran large camps of their own. */
  steppe_mongol_camp:{
    priority:0,
    selector:{ cultures:['mongol_1241'] },
    rank:{
      m:['Bound servant', 'Free herder', 'Commander’s companion', 'Head of a camp'],
      f:['Bound servant', 'Free herder', 'Keeper of a camp', 'Lady of a great camp']
    },
    freedom:{ routes:{
      purchase:{ name:'Pay your master for freedom' },
      earned_service:{ name:'Serve four years with the camp',
        text:'Move with your master’s camp and do its work for four years. Then your household is free.',
        terms:{ minStanding:20, serviceDays:1440 } },
      brave_act:{ name:'Go free for courage in a fight' },
      flight:{ name:'Ride away at night',
        text:'The camp is moving, and the line of wagons is a day long. At the far end nobody would miss you before dark.',
        escaped:'You turn off at a stream and follow the water so that you leave no tracks. Nobody comes after you.' }
    } },
    steps:{
      0:{ routes:{
        ways_out:{ rule:'freedom' },
        war_spoils:{ requires:{ battles:1 }, cost:{ gold:15, prestige:0, piety:0 } }
      } },
      1:{ routes:{
        companion:{ requires:{ battles:3, herds:{ count:3, kind:'horses' } }, cost:{ gold:0, prestige:15, piety:0 } },
        herd_wealth:{ requires:{ herds:{ count:30 } }, cost:{ gold:15, prestige:10, piety:0 } },
        camp_keeper:{ requires:{ sex:'f', herds:{ count:18 }, followers:{ count:3 } }, cost:{ gold:15, prestige:10, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        war_leader:{ requires:{ years:10, battles:5, followers:{ count:10, loyalty:55 } }, cost:{ gold:20, prestige:35, piety:0 } },
        great_camp:{ requires:{ herds:{ count:60 }, followers:{ count:10, loyalty:50 } }, cost:{ gold:40, prestige:25, piety:0 } },
        camp_lady:{ requires:{ sex:'f', herds:{ count:55 }, followers:{ count:8, loyalty:50 } },
          cost:{ gold:30, prestige:20, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:40, war:30, stay:{ 3:6 } },
    herds:{ kinds:['sheep', 'cattle', 'horses', 'camels'], cap:150 }
  },

  /* Khazars. King Joseph's letter says they wintered in town and went out to
     fields and vineyards from spring. Some scholars doubt the letter. */
  steppe_khazar_household:{
    priority:0,
    selector:{ cultures:['khazar'] },
    rank:{
      m:['Bound servant', 'Free householder', 'Herd owner', 'Head of a great household'],
      f:['Bound servant', 'Free householder', 'Herd owner', 'Lady of a great household']
    },
    freedom:{ routes:{
      purchase:{ name:'Pay your master for freedom' },
      manumission:{ name:'Ask your master for terms' },
      earned_service:{ name:'Serve five years in the household',
        text:'Work in your master’s fields and with the herds for five years. Then your household is free.',
        terms:{ minStanding:10, serviceDays:1800 } },
      flight:{ name:'Leave with the spring herds',
        text:'It is spring, and the whole town is going out to the fields and pastures. One more family on the road would not be noticed.',
        escaped:'You keep walking when the others stop. Far up the river nobody knows who held you.' }
    } },
    steps:{
      0:{ routes:{
        ways_out:{ rule:'freedom' },
        herd_work:{ requires:{ roles:['labor'], years:6, patron:{ role:'lord', standing:25 } },
          cost:{ gold:10, prestige:0, piety:0 } }
      } },
      1:{ routes:{
        herd_wealth:{ requires:{ herds:{ count:25 } }, cost:{ gold:15, prestige:10, piety:0 } },
        river_trade:{ requires:{ enterprises:{ count:2 }, wealth:60 }, cost:{ gold:30, prestige:10, piety:0 } },
        fields_and_herds:{ requires:{ plots:2, herds:{ count:10 } }, cost:{ gold:20, prestige:10, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        great_household:{ requires:{ herds:{ count:55 }, followers:{ count:8, loyalty:50 } }, cost:{ gold:40, prestige:25, piety:0 } },
        merchant_house:{ requires:{ enterprises:{ count:3 }, wealth:260, followers:{ count:6, loyalty:50 } },
          cost:{ gold:80, prestige:25, piety:0 } },
        war_leader:{ requires:{ years:10, battles:4, followers:{ count:12, loyalty:50 } }, cost:{ gold:30, prestige:30, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:30, war:20, stay:{ 3:5 } },
    herds:{ kinds:['sheep', 'cattle', 'horses', 'camels'], cap:100, landPlots:true }
  },

  /* Other Turkic peoples, among them the Cumans. */
  steppe_turkic_camp:{
    priority:0,
    selector:{ cultures:['turkic'] },
    rank:{
      m:['Bound herder', 'Free herder', 'Companion rider', 'Head of a camp'],
      f:['Bound herder', 'Free herder', 'Keeper of herds', 'Lady of a camp']
    },
    freedom:{ routes:{
      purchase:{ name:'Pay your master for freedom' },
      earned_service:{ name:'Serve five years with the herds',
        text:'Keep your master’s animals for five years. Then your household is free.',
        terms:{ minStanding:10, serviceDays:1800 } },
      brave_act:{ name:'Go free for courage in a fight' },
      flight:{ name:'Ride away at night',
        text:'A storm is coming, and every rider is out holding the herds together. Nobody is watching the tents.',
        escaped:'Rain covers your tracks. Three days later you meet a camp that needs herders and does not care where they come from.' }
    } },
    steps:{
      0:{ routes:{
        ways_out:{ rule:'freedom' },
        herd_work:{ requires:{ roles:['labor'], years:6, patron:{ role:'lord', standing:25 } },
          cost:{ gold:10, prestige:0, piety:0 } },
        war_spoils:{ requires:{ battles:1 }, cost:{ gold:20, prestige:0, piety:0 } }
      } },
      1:{ routes:{
        herd_wealth:{ requires:{ herds:{ count:25 } }, cost:{ gold:15, prestige:10, piety:0 } },
        companion:{ requires:{ battles:2, followers:{ count:3 } }, cost:{ gold:10, prestige:15, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        great_camp:{ requires:{ herds:{ count:60 }, followers:{ count:10, loyalty:50 } }, cost:{ gold:40, prestige:25, piety:0 } },
        war_leader:{ requires:{ years:10, battles:4, followers:{ count:12, loyalty:50 } }, cost:{ gold:30, prestige:30, piety:0 } },
        camp_lady:{ requires:{ sex:'f', herds:{ count:55 }, followers:{ count:8, loyalty:50 } },
          cost:{ gold:30, prestige:20, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:40, war:25, stay:{ 3:6 } },
    herds:{ kinds:['sheep', 'cattle', 'horses', 'camels'], cap:120 }
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.risePaths_steppe).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_steppe[id];
  });
})();
