/* Anglo-Saxon, Gaelic and Brythonic rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Anglo-Saxons, to 1066. The status tracts of the early eleventh century give
   a ceorl thegn right for five hides of his own land with the marks of a hall
   and a duty to the king, or for three crossings of the open sea at his own
   cost. The law of the northern people asks that such land stay in the family
   into the third generation. Historians dispute how often anyone rose this
   way. One word, thegn, also covers the earlier centuries.

   Anglo-Saxons, from 1067. The household keeps its rank and follows the
   Western climb (data/rise_west.js) under Norman rule. One year for the whole
   of England is a simplification of a change that took a generation.

   Gaels. In early Irish law a lord is a lord because free farmers take cattle
   from him as clients. Poets, judges and clergy held ranks of their own, and a
   poet or churchman stood higher whose family had held that calling before.

   Britons: Wales, Cornwall, Brittany and the north. The Welsh law books set
   bondmen apart from free kinsmen, free a bondman's son who is allowed to
   become a clerk, smith or poet, and give the kindred a chief. They were
   written down late and describe Wales best. They gave the command of a
   king's war band to his near kin, so here a captain from outside that family
   is a game choice.

   Further reading: D. Whitelock, English Historical Documents I; D. Pelteret,
   Slavery in Early Mediaeval England; A. Williams, The World before Domesday;
   F. Kelly, A Guide to Early Irish Law; T. M. Charles-Edwards, Early Irish and
   Welsh Kinship; D. Jenkins, The Law of Hywel Dda; Wendy Davies, Small
   Worlds. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_insular = {
  anglo_saxon:{
    priority:10,
    selector:{ cultures:['english'], yearMax:1066 },
    rank:{
      m:['Bondman', 'Ceorl', 'Thegn', 'King’s Thegn'],
      f:['Bondwoman', 'Ceorl', 'Landed Lady', 'Great Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      /* Land held into a later generation, service to the lord, or years of
         trade over the sea at one's own cost. */
      1:{ routes:{
        land:{ rule:'manor' },
        service:{ requires:{ roles:['arms', 'civic'], years:6, prestige:150, patron:{ role:'lord', standing:40 } },
          cost:{ gold:120, prestige:100, piety:0 } },
        sea_trade:{ requires:{ roles:['trading'], years:9, wealth:300,
          enterprises:{ count:1, types:['market_stall_business', 'trade_house_business'] } },
          cost:{ gold:200, prestige:40, piety:0 } }
      } },
      2:{ rewards:['settlement', 'notable'], routes:{
        bookland:{ rule:'barony' },
        kings_service:{ requires:{ laterGeneration:true, battles:2, prestige:300, patron:{ role:'lord', standing:65 } },
          cost:{ gold:250, prestige:150, piety:0 } },
        great_household:{ requires:{ laterGeneration:true, plots:5, wealth:500, prestige:300 },
          cost:{ gold:400, prestige:200, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      purchase:{}, manumission:{}, masters_will:{}, freed_client:{}, old_custom:{}, flight:{},
      military_service:{}, ordination:{}
    } }
  },

  english_after_conquest:{
    priority:10,
    selector:{ cultures:['english'], yearMin:1067 },
    rank:{
      m:['Serf', 'Freeholder', 'Gentry', 'Baron'],
      f:['Serf', 'Freeholder', 'Gentlewoman', 'Baroness']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      /* A church lordship grants no manor, so lettered service in a
         cloister keeps a way up open to women under a bishop too. */
      1:{ routes:{
        manor:{ rule:'manor' },
        service:{ requires:{ laterGeneration:true, roles:['arms', 'clergy', 'civic', 'cloister'], years:6, prestige:150,
          patron:{ role:'lord', standing:40 } }, cost:{ gold:200, prestige:100, piety:0 } }
      } },
      2:{ routes:{ settlement:{ rule:'barony' } } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    settlementsFrom:['roman_civic', 'federate_polity']
  },

  gaelic:{
    priority:10,
    selector:{ cultures:['gaelic'] },
    rank:{
      m:['Bound Tenant', 'Cattle Farmer', 'Man of Means', 'Lord'],
      f:['Bound Tenant', 'Cattle Farmer', 'Woman of Means', 'Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        cattle:{ requires:{ herds:{ count:10, kind:'cattle' }, prestige:100 }, cost:{ gold:60, prestige:60, piety:0 } },
        learning:{ requires:{ roles:['learned'], learning:9, years:6 }, cost:{ gold:60, prestige:40, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:8, patron:{ role:'priest', standing:40 } },
          cost:{ gold:20, prestige:30, piety:60 } }
      } },
      /* A lordship of clients holds no land of its own. */
      2:{ rewards:['followers', 'notable'], routes:{
        clients:{ requires:{ laterGeneration:true, followers:{ count:8, loyalty:50 },
          herds:{ count:20, kind:'cattle' }, prestige:200 }, cost:{ gold:150, prestige:150, piety:0 } },
        master_poet_or_judge:{ requires:{ laterGeneration:true, roles:['learned'], learning:13, years:12, prestige:250 },
          cost:{ gold:150, prestige:150, piety:0 } },
        church_head:{ requires:{ laterGeneration:true, roles:['clergy', 'cloister'], learning:12, years:14, prestige:200 },
          cost:{ gold:50, prestige:100, piety:120 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    followers:{ cap:20, war:10 },
    herds:{ kinds:['cattle', 'sheep', 'horses'], cap:60, landPlots:true },
    freedom:{ routes:{
      purchase:{}, manumission:{}, freed_client:{}, old_custom:{}, flight:{}, military_service:{}, ordination:{}
    } }
  },

  brythonic:{
    priority:10,
    selector:{ cultures:['brezhon'] },
    rank:{
      m:['Bondman', 'Free Kinsman', 'Landed Kinsman', 'Lord'],
      f:['Bondwoman', 'Free Kinswoman', 'Landed Kinswoman', 'Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        family_land:{ requires:{ laterGeneration:true, plots:3, prestige:80 }, cost:{ gold:60, prestige:60, piety:0 } },
        war_band:{ requires:{ roles:['arms'], battles:1, patron:{ role:'lord', standing:40 } },
          cost:{ gold:40, prestige:60, piety:0 } },
        free_art:{ requires:{ roles:['craft', 'learned', 'clergy', 'cloister'], years:6, prestige:100 },
          cost:{ gold:80, prestige:60, piety:0 } }
      } },
      /* The law books name a man as chief of a kindred. */
      2:{ rewards:['followers', 'notable'], routes:{
        kin_head:{ requires:{ sex:'m', laterGeneration:true, followers:{ count:8, loyalty:40 }, prestige:300 },
          cost:{ gold:120, prestige:150, piety:0 } },
        war_captain:{ requires:{ roles:['arms'], battles:4, followers:{ count:6, loyalty:60 },
          patron:{ role:'lord', standing:65 } }, cost:{ gold:100, prestige:150, piety:0 } },
        great_household:{ requires:{ laterGeneration:true, plots:5, wealth:400, prestige:250 },
          cost:{ gold:250, prestige:150, piety:0 } },
        church_head:{ requires:{ laterGeneration:true, roles:['clergy', 'cloister'], learning:12, years:14, prestige:200 },
          cost:{ gold:50, prestige:100, piety:120 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    followers:{ cap:16, war:8 },
    freedom:{ routes:{
      purchase:{}, manumission:{},
      earned_service:{ name:'Learn a free art',
        text:'With your lord’s leave, train as a smith, a poet or a clerk. The household is free when the training is done.' },
      old_custom:{}, flight:{}, military_service:{}, ordination:{}
    } }
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.risePaths_insular).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_insular[id];
  });
  Object.assign(FBDATA.techImpactReviews.features, {
    rise_insular:{ mode:'none', rationale:'Rank, clientship, kindred, service and learning among the English, the Gaels and the Britons are social matters. No discovery grants or blocks a step. Careers, enterprises, land and herds that a route asks for keep their own technology gates.' }
  });
})();
