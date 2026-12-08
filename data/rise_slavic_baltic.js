/* Slavic, Baltic and Finnic rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Old religion households rise inside their own community: by war, trade,
   fields or a place among the elders. Christian Slavs and Rus gain estates and
   offices from their rulers. Baltic and Finnic households keep elders, forts
   and furs under either faith. Nobody needs an heir to rise. At every step at
   least one route is open to women; the elders, headmen and town offices were
   men's work. Routes to rank 3 by war or trade also ask for years of work, so
   one long war does not make a chief.

   slavic_old_custom        Slavs of the old religion; captives serve a set time
   rus_old_custom           Rus of the old religion; a boyar's heir must keep
                            the followers
   slavic_princes_men       Christian Slavs until 1199: service to a prince
   slavic_estates_towns     Christian Slavs from 1200: village headmen, town
                            office and knightly estates
   rus_boyar_service        Christian Rus: retinue, patrimony and town office
   baltic_hillforts         Balts of the old religion; a fort chief's heir
                            must keep the followers
   finnic_hunting_grounds   Finns of the old religion: forest work and furs
   baltic_finnic_christian  Christian Balts and Finns

   The Finnic faith that the late antique dates declare is not a branch of
   paganism, so the Finnic path names it too. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_slavic_baltic = {
  slavic_old_custom:{
    priority:5, selector:{ cultures:['slavic'], faiths:['pagan'] },
    rank:{ m:['Bound Worker','Commune Member','Notable','Chief'],
      f:['Bound Worker','Commune Member','Great Householder','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        warrior:{ requires:{ battles:1, patron:{ role:'lord', standing:30 } }, cost:{ gold:20, prestige:10, piety:0 } },
        trade:{ requires:{ roles:['trading'], years:3, wealth:120 }, cost:{ gold:35, prestige:5, piety:0 } },
        fields:{ requires:{ plots:3, prestige:30 }, cost:{ gold:30, prestige:10, piety:0 } },
        elder:{ requires:{ sex:'m', prestige:60, patron:{ role:'priest', standing:25 } },
          cost:{ gold:10, prestige:25, piety:0 } }
      } },
      2:{ rewards:['followers','notable'], routes:{
        warrior:{ requires:{ years:13, battles:3, followers:{ count:8, loyalty:50 }, patron:{ role:'lord', standing:40 } },
          cost:{ gold:60, prestige:50, piety:0 } },
        trade:{ requires:{ roles:['trading'], years:13, wealth:320, followers:{ count:4 } },
          cost:{ gold:160, prestige:25, piety:0 } },
        fields:{ requires:{ plots:5, prestige:130, followers:{ count:6, loyalty:50 } },
          cost:{ gold:90, prestige:50, piety:0 } },
        elder:{ requires:{ sex:'m', learning:10, prestige:170, patron:{ role:'priest', standing:45 } },
          cost:{ gold:40, prestige:90, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    followers:{ cap:16, war:8 },
    freedom:{ routes:{
      purchase:{},
      earned_service:{ name:'Serve out your years',
        text:'A writer from the south said that Slavs held captives for a set time and not for life. When your years are done, the household may stay as free members of the commune.',
        terms:{ minStanding:0, serviceDays:1440 } },
      masters_gift:{},
      brave_act:{ name:'Stand with the village',
        text:'A bound worker who stands up to raiders may be freed for it.' },
      flight:{ name:'Slip away into the forest',
        text:'The forest begins behind the last field and runs for weeks. Nobody can search all of it.',
        escaped:'You walk until the smoke of the village is far behind. A commune a long way off has more land than hands.' }
    } }
  },

  rus_old_custom:{
    priority:5, selector:{ cultures:['rus'], faiths:['pagan'] },
    rank:{ m:['Bound Worker','Commune Member','Notable','Boyar'],
      f:['Bound Worker','Commune Member','Great Householder','Boyarynya'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        retinue:{ requires:{ battles:1, patron:{ role:'lord', standing:35 } }, cost:{ gold:25, prestige:10, piety:0 } },
        river_trade:{ requires:{ roles:['trading'], years:3, wealth:140 }, cost:{ gold:40, prestige:5, piety:0 } },
        fields:{ requires:{ plots:3, prestige:30 }, cost:{ gold:30, prestige:10, piety:0 } },
        elder:{ requires:{ sex:'m', learning:8, prestige:50, patron:{ role:'steward', standing:20 } },
          cost:{ gold:10, prestige:20, piety:0 } }
      } },
      2:{ rewards:['followers','notable'], routes:{
        retinue:{ requires:{ roles:['arms'], years:11, battles:3, followers:{ count:10, loyalty:50 },
          patron:{ role:'lord', standing:50 } }, cost:{ gold:70, prestige:50, piety:0 } },
        river_trade:{ requires:{ roles:['trading'], years:11, wealth:320, followers:{ count:5 } },
          cost:{ gold:160, prestige:25, piety:0 } },
        great_household:{ requires:{ enterprises:{ count:2 }, prestige:100, followers:{ count:5, loyalty:50 } },
          cost:{ gold:100, prestige:45, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:24, war:14, stay:{ 3:5 } },
    freedom:{ routes:{
      purchase:{},
      freedom_contract:{ name:'Work off the price',
        text:'Agree a price with your master and pay it in parts from your own work.' },
      earned_service:{ name:'Serve out your years', terms:{ minStanding:10, serviceDays:1800 } },
      masters_gift:{},
      brave_act:{},
      flight:{ name:'Take a boat downriver',
        text:'The river runs past the landing all night. A small boat and a dark sky could carry you a long way.',
        escaped:'The current does half the work. Days downriver, nobody asks whose you were.' }
    } }
  },

  slavic_princes_men:{
    priority:5, selector:{ cultures:['slavic'], faiths:['christian'], yearMax:1199 },
    rank:{ m:['Bound Worker','Free Peasant','Notable','Lord'],
      f:['Bound Worker','Free Peasant','Great Householder','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        retinue:{ requires:{ roles:['arms'], years:2, patron:{ role:'lord', standing:35 } },
          cost:{ gold:30, prestige:15, piety:0 } },
        market:{ requires:{ roles:['trading'], years:4, wealth:150 }, cost:{ gold:50, prestige:5, piety:0 } },
        fields:{ requires:{ plots:4, prestige:30 }, cost:{ gold:40, prestige:15, piety:0 } },
        village_head:{ requires:{ sex:'m', learning:7, prestige:50, patron:{ role:'steward', standing:25 } },
          cost:{ gold:15, prestige:20, piety:0 } }
      } },
      2:{ rewards:['settlement','notable'], routes:{
        retinue:{ requires:{ years:10, battles:2, patron:{ role:'lord', standing:55 } },
          cost:{ gold:90, prestige:70, piety:0 } },
        market:{ requires:{ roles:['trading'], years:11, wealth:420, patron:{ role:'lord', standing:25 } },
          cost:{ gold:230, prestige:30, piety:0 } },
        great_household:{ requires:{ plots:4, enterprises:{ count:2 }, patron:{ role:'priest', standing:35 } },
          cost:{ gold:140, prestige:50, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{ purchase:{}, manumission:{}, freedom_contract:{}, earned_service:{}, masters_gift:{},
      masters_will:{}, flight:{} } }
  },

  slavic_estates_towns:{
    priority:5, selector:{ cultures:['slavic'], faiths:['christian'], yearMin:1200 },
    rank:{ m:['Bound Peasant','Free Peasant','Notable','Lord'],
      f:['Bound Peasant','Free Peasant','Gentlewoman','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        horse:{ requires:{ roles:['arms'], years:4, wealth:150 }, cost:{ gold:90, prestige:20, piety:0 } },
        town_trade:{ requires:{ roles:['trading','craft'], years:5, wealth:200 }, cost:{ gold:70, prestige:10, piety:0 } },
        fields:{ requires:{ plots:4, prestige:40 }, cost:{ gold:60, prestige:20, piety:0 } },
        village_head:{ requires:{ sex:'m', learning:8, wealth:180, patron:{ role:'lord', standing:30 } },
          cost:{ gold:110, prestige:15, piety:0 } }
      } },
      2:{ rewards:['settlement','office','notable'], routes:{
        knight_service:{ requires:{ roles:['arms'], years:8, battles:2, patron:{ role:'lord', standing:50 } },
          cost:{ gold:150, prestige:80, piety:0 } },
        town_office:{ requires:{ sex:'m', roles:['trading','craft','civic','learned'], years:10, learning:12,
          prestige:140 }, cost:{ gold:160, prestige:70, piety:0 } },
        town_trade:{ requires:{ roles:['trading','craft'], years:12, wealth:550 }, cost:{ gold:350, prestige:50, piety:0 } },
        estate:{ requires:{ plots:5, prestige:170, patron:{ role:'lord', standing:40 } },
          cost:{ gold:220, prestige:90, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{ purchase:{}, manumission:{}, freedom_contract:{}, masters_will:{}, flight:{ town:true } } }
  },

  rus_boyar_service:{
    priority:5, selector:{ cultures:['rus'], faiths:['christian'] },
    rank:{ m:['Bound Worker','Commoner','Notable','Boyar'],
      f:['Bound Worker','Commoner','Great Householder','Boyarynya'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        retinue:{ requires:{ roles:['arms'], years:2, patron:{ role:'lord', standing:35 } },
          cost:{ gold:30, prestige:15, piety:0 } },
        trade:{ requires:{ roles:['trading'], years:4, wealth:160 }, cost:{ gold:50, prestige:5, piety:0 } },
        fields:{ requires:{ plots:4, prestige:30 }, cost:{ gold:40, prestige:15, piety:0 } },
        elder:{ requires:{ sex:'m', learning:8, prestige:60, patron:{ role:'steward', standing:25 } },
          cost:{ gold:10, prestige:25, piety:0 } }
      } },
      2:{ rewards:['settlement','office','notable'], routes:{
        retinue:{ requires:{ years:10, battles:2, patron:{ role:'lord', standing:55 } },
          cost:{ gold:90, prestige:70, piety:0 } },
        town_office:{ requires:{ sex:'m', roles:['trading','craft','civic','learned'], years:8, learning:11,
          prestige:150, patron:{ role:'priest', standing:30 } }, cost:{ gold:150, prestige:80, piety:0 } },
        trade:{ requires:{ roles:['trading'], years:10, wealth:450 }, cost:{ gold:260, prestige:30, piety:0 } },
        patrimony:{ requires:{ plots:5, prestige:140, patron:{ role:'lord', standing:35 } },
          cost:{ gold:180, prestige:70, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      purchase:{},
      manumission:{},
      freedom_contract:{ name:'Pay off the debt',
        text:'A worker bound by a debt goes free when it is paid. Agree the sum and pay it in parts.' },
      masters_will:{ name:'Ask to be freed for the master’s soul',
        text:'The church praises a master who frees people at death. Yours may promise it.' },
      masters_gift:{},
      brave_act:{},
      flight:{}
    } }
  },

  baltic_hillforts:{
    priority:5, selector:{ cultures:['baltic'], faiths:['pagan'] },
    rank:{ m:['Bondsman','Free Farmer','Elder','Fort Chief'],
      f:['Bondswoman','Free Farmer','Great Householder','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        raids:{ requires:{ battles:1, patron:{ role:'lord', standing:25 } }, cost:{ gold:20, prestige:10, piety:0 } },
        furs_and_amber:{ requires:{ roles:['trading'], years:3, wealth:110 }, cost:{ gold:35, prestige:5, piety:0 } },
        fields:{ requires:{ plots:3, prestige:30 }, cost:{ gold:30, prestige:10, piety:0 } },
        elder:{ requires:{ sex:'m', prestige:60, patron:{ role:'priest', standing:25 } },
          cost:{ gold:10, prestige:25, piety:0 } }
      } },
      2:{ rewards:['followers','notable'], routes:{
        war_band:{ requires:{ years:10, battles:3, followers:{ count:10, loyalty:50 } },
          cost:{ gold:60, prestige:45, piety:0 } },
        furs_and_amber:{ requires:{ roles:['trading'], years:8, wealth:280, followers:{ count:5 } },
          cost:{ gold:150, prestige:20, piety:0 } },
        fort:{ requires:{ plots:4, wealth:200, followers:{ count:8, loyalty:50 } },
          cost:{ gold:150, prestige:35, piety:0 } },
        elder:{ requires:{ sex:'m', learning:8, prestige:160, followers:{ count:5 },
          patron:{ role:'priest', standing:40 } }, cost:{ gold:40, prestige:90, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:20, war:12, stay:{ 3:5 } },
    freedom:{ routes:{
      purchase:{},
      freed_client:{ name:'Stay on as a free neighbor',
        text:'Pay what you can and settle near your old master. The household is free, but it still owes that master help.',
        terms:{ minStanding:25, priceFactor:0.4 } },
      earned_service:{},
      masters_gift:{},
      brave_act:{ name:'Defend the fort',
        text:'A captive who fights beside the household may be freed for it.' },
      flight:{ name:'Make for home through the marshes',
        text:'The marsh paths are bad and few people know them. That is why they might be worth trying.',
        escaped:'You wade for three days and come out where nobody knows your master. A farm there takes you in.' }
    } }
  },

  finnic_hunting_grounds:{
    priority:5, selector:{ cultures:['finnic'], faiths:['pagan','finnic_traditional_476'] },
    rank:{ m:['Bondsman','Free Householder','Elder','Chief'],
      f:['Bondswoman','Free Householder','Great Householder','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        forest_work:{ requires:{ roles:['labor'], years:5, wealth:90 }, cost:{ gold:25, prestige:10, piety:0 } },
        furs:{ requires:{ roles:['trading'], years:3, wealth:100 }, cost:{ gold:35, prestige:5, piety:0 } },
        clearing:{ requires:{ plots:3, prestige:25 }, cost:{ gold:25, prestige:10, piety:0 } },
        elder:{ requires:{ sex:'m', prestige:55, patron:{ role:'priest', standing:25 } },
          cost:{ gold:10, prestige:20, piety:0 } }
      } },
      2:{ rewards:['followers','notable'], routes:{
        forest_work:{ requires:{ roles:['labor'], years:14, wealth:250, prestige:90 },
          cost:{ gold:100, prestige:45, piety:0 } },
        furs:{ requires:{ roles:['trading'], years:9, wealth:300 }, cost:{ gold:170, prestige:20, piety:0 } },
        fort:{ requires:{ prestige:130, followers:{ count:8, loyalty:50 } }, cost:{ gold:90, prestige:50, piety:0 } },
        elder:{ requires:{ sex:'m', learning:8, prestige:150, patron:{ role:'priest', standing:40 } },
          cost:{ gold:30, prestige:80, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    followers:{ cap:12, war:6 },
    freedom:{ routes:{
      purchase:{},
      freedom_contract:{ name:'Pay in pelts',
        text:'Trap in your own time and pay your price in parts.' },
      earned_service:{},
      masters_gift:{},
      brave_act:{},
      flight:{ name:'Take to the deep forest',
        text:'A person who can set a snare and read the sky can live a long time among the trees.',
        escaped:'You live on fish and birds until the first snow. A household beside a far lake lets you stay.' }
    } }
  },

  baltic_finnic_christian:{
    priority:5, selector:{ cultures:['baltic','finnic'], faiths:['christian'] },
    rank:{ m:['Bound Peasant','Free Farmer','Elder','Lord'],
      f:['Bound Peasant','Free Farmer','Great Householder','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        fort_service:{ requires:{ roles:['arms'], years:3, patron:{ role:'lord', standing:35 } },
          cost:{ gold:30, prestige:15, piety:0 } },
        furs:{ requires:{ roles:['trading'], years:4, wealth:150 }, cost:{ gold:50, prestige:5, piety:0 } },
        fields:{ requires:{ plots:4, prestige:30 }, cost:{ gold:40, prestige:15, piety:0 } },
        elder:{ requires:{ sex:'m', learning:8, prestige:60, patron:{ role:'steward', standing:25 } },
          cost:{ gold:10, prestige:25, piety:0 } }
      } },
      2:{ rewards:['settlement','notable'], routes:{
        fort_service:{ requires:{ years:10, battles:2, patron:{ role:'lord', standing:50 } },
          cost:{ gold:90, prestige:70, piety:0 } },
        furs:{ requires:{ roles:['trading'], years:11, wealth:400, patron:{ role:'lord', standing:25 } },
          cost:{ gold:230, prestige:30, piety:0 } },
        fields:{ requires:{ plots:5, prestige:150, patron:{ role:'lord', standing:40 } },
          cost:{ gold:140, prestige:60, piety:0 } },
        elder:{ requires:{ sex:'m', learning:12, prestige:170, patron:{ role:'steward', standing:40 } },
          cost:{ gold:60, prestige:90, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{ purchase:{}, manumission:{}, freedom_contract:{}, masters_gift:{}, masters_will:{}, flight:{} } }
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.risePaths_slavic_baltic).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_slavic_baltic[id];
  });
})();
