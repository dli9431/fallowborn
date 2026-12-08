/* Norse rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   A Norse lord is a person whom others choose to follow. Every way to rank 3
   except a settlement therefore asks for followers, and an heir who cannot
   keep them drops one rank. Nobody needs an heir to rise. The routes by trade
   and by land are open to women; speaking for others at the assembly was
   men's work. Routes by war also ask for years of work, so one long war does
   not make a chief.

   norse_early_halls   before 750, with plain names: the later words are not
                       known from these centuries
   norse_old_custom    the old religion from 750
   norse_kings_men     Christian Norse until 1279: the king's sworn men, some
                       with a granted estate
   norse_horse_service Christian Norse from 1280, when service on horseback
                       frees a farm from tax and followings are gone */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_norse = {
  /* Its steps, heirs and followers are those of norse_old_custom, joined below. */
  norse_early_halls:{
    priority:5, selector:{ cultures:['norse'], faiths:['pagan'], yearMax:749 },
    rank:{ m:['Thrall','Free Farmer','Hall Companion','Local Chief'],
      f:['Thrall','Free Farmer','Great Householder','Lady'] },
    freedom:{ routes:{ purchase:{}, freedom_contract:{}, freed_client:{ terms:{ minStanding:25, priceFactor:0.4 } },
      brave_act:{}, masters_gift:{}, flight:{} } }
  },

  norse_old_custom:{
    priority:5, selector:{ cultures:['norse'], faiths:['pagan'], yearMin:750 },
    rank:{ m:['Thrall','Karl','Huscarl','Hersir'],
      f:['Thrall','Free Woman','Great Householder','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        hall:{ requires:{ battles:1, patron:{ role:'lord', standing:25 } }, cost:{ gold:20, prestige:10, piety:0 } },
        voyages:{ requires:{ roles:['trading'], years:3, wealth:120 }, cost:{ gold:40, prestige:5, piety:0 } },
        great_farm:{ requires:{ plots:3, prestige:30 }, cost:{ gold:30, prestige:10, piety:0 } },
        assembly:{ requires:{ sex:'m', learning:8, prestige:50, patron:{ role:'priest', standing:20 } },
          cost:{ gold:10, prestige:20, piety:0 } }
      } },
      2:{ rewards:['followers','notable'], routes:{
        warband:{ requires:{ years:10, battles:3, followers:{ count:12, loyalty:50 } },
          cost:{ gold:60, prestige:40, piety:0 } },
        trading_ship:{ requires:{ roles:['trading'], years:8, wealth:300, followers:{ count:6 } },
          cost:{ gold:150, prestige:20, piety:0 } },
        new_land:{ requires:{ plots:5, followers:{ count:6, loyalty:50 } }, cost:{ gold:80, prestige:40, piety:0 } },
        assembly:{ requires:{ sex:'m', learning:12, prestige:150, followers:{ count:6 } },
          cost:{ gold:40, prestige:80, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:30, war:15, stay:{ 3:6 } },
    freedom:{ routes:{
      purchase:{},
      freedom_contract:{ name:'Buy yourself free by evening work',
        text:'When the day’s task is done, the evening is yours. Sell what you make or catch and pay your price in parts.' },
      freed_client:{ name:'Hold a freedom ale',
        text:'Brew ale and invite your old master. After the feast the household is free, but it still owes that master respect and help.',
        terms:{ minStanding:25, priceFactor:0.4 } },
      brave_act:{ name:'Fight for the farm',
        text:'A thrall who stands up to raiders may be freed for it.' },
      masters_gift:{},
      flight:{ name:'Take a boat by night',
        text:'A boat lies at the landing with its oars inside, and nobody is watching it. By morning the farm could be far behind you.',
        escaped:'You row until the farm is out of sight. Far down the coast, people need hands and ask few questions.' }
    } }
  },

  norse_kings_men:{
    priority:5, selector:{ cultures:['norse'], faiths:['christian'], yearMax:1279 },
    rank:{ m:['Thrall','Farmer','Sworn Man','Landed Man'],
      f:['Thrall','Farmer','Great Householder','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        sworn_service:{ requires:{ roles:['arms'], years:2, patron:{ role:'lord', standing:35 } },
          cost:{ gold:30, prestige:15, piety:0 } },
        voyages:{ requires:{ roles:['trading'], years:4, wealth:150 }, cost:{ gold:50, prestige:5, piety:0 } },
        great_farm:{ requires:{ plots:4, prestige:30 }, cost:{ gold:40, prestige:15, piety:0 } },
        assembly:{ requires:{ sex:'m', learning:8, prestige:50, patron:{ role:'steward', standing:20 } },
          cost:{ gold:10, prestige:20, piety:0 } }
      } },
      2:{ rewards:['settlement','followers','notable'], routes:{
        kings_man:{ ruler:{ faiths:['christian'] },
          requires:{ years:10, battles:2, followers:{ count:6 }, patron:{ role:'lord', standing:50 } },
          cost:{ gold:80, prestige:60, piety:0 } },
        trading_ship:{ requires:{ roles:['trading'], years:10, wealth:400, followers:{ count:5 } },
          cost:{ gold:220, prestige:30, piety:0 } },
        great_farm:{ requires:{ plots:5, prestige:120, followers:{ count:5, loyalty:50 } },
          cost:{ gold:120, prestige:60, piety:0 } },
        assembly:{ requires:{ sex:'m', learning:12, prestige:160, followers:{ count:5 },
          patron:{ role:'steward', standing:35 } }, cost:{ gold:60, prestige:90, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:20, war:10, stay:{ 3:5 } },
    freedom:{ routes:{
      purchase:{},
      freedom_contract:{},
      freed_client:{ name:'Hold a freedom ale',
        text:'Brew ale and invite your old master. After the feast the household is free, but it still owes that master respect and help.',
        terms:{ minStanding:25, priceFactor:0.4 } },
      masters_gift:{ name:'Ask to be freed for the master’s soul',
        text:'The church calls it a good deed to free a thrall. A master who thinks well of you may do it and ask nothing.',
        terms:{ minStanding:55 } },
      masters_will:{},
      brave_act:{},
      military_service:{},
      ordination:{},
      flight:{}
    } }
  },

  norse_horse_service:{
    priority:5, selector:{ cultures:['norse'], faiths:['christian'], yearMin:1280 },
    rank:{ m:['Bound Servant','Farmer','Squire','Knight'],
      f:['Bound Servant','Farmer','Gentlewoman','Lady'] },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        horse:{ requires:{ roles:['arms'], years:4, wealth:150 }, cost:{ gold:100, prestige:20, piety:0 } },
        town_trade:{ requires:{ roles:['trading','craft'], years:5, wealth:220 }, cost:{ gold:70, prestige:10, piety:0 } },
        great_farm:{ requires:{ plots:4, prestige:50 }, cost:{ gold:60, prestige:20, piety:0 } }
      } },
      2:{ rewards:['settlement','notable'], routes:{
        knight_service:{ requires:{ roles:['arms'], years:8, battles:2, patron:{ role:'lord', standing:50 } },
          cost:{ gold:150, prestige:80, piety:0 } },
        town_trade:{ requires:{ roles:['trading','craft'], years:12, wealth:550, patron:{ role:'lord', standing:35 } },
          cost:{ gold:350, prestige:50, piety:0 } },
        great_farm:{ requires:{ plots:5, prestige:180, patron:{ role:'lord', standing:40 } },
          cost:{ gold:200, prestige:90, piety:0 } },
        settlement:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{ purchase:{}, manumission:{}, freedom_contract:{}, earned_service:{}, masters_will:{},
      military_service:{}, ordination:{}, flight:{} } }
  }
};

(function () {
  'use strict';
  var paths = FBDATA.risePaths_norse;
  ['steps', 'inheritance', 'followers'].forEach(function (key) {
    paths.norse_early_halls[key] = paths.norse_old_custom[key];
  });
  Object.keys(FBDATA.risePaths_norse).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_norse[id];
  });
})();
