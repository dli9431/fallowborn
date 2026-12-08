/* Byzantine rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Who is who.
   1. byzantine_late_roman: Christian Greeks to 699. Soldiers serve for pay.
   2. byzantine: Christian Greeks from 700 to 1099. Soldiers may hold family
      land that supports their service.
   3. byzantine_pronoia: Christian Greeks from 1100 to the end. An Orthodox
      ruler may grant a fighter the taxes and dues of named households.
   4. byzantine_communities: Greek-speaking Jewish and Samaritan households,
      by land, trade and learning. Roman law kept them out of public office.
   5. byzantine_provincial: Coptic and Syriac Christians to 641, when Egypt and
      Syria had left Roman rule. Their clerk and church routes need a ruler of
      the imperial church. A path cannot ask who rules a county, so the later
      Roman reconquest of northern Syria is not covered.

   One climb. A household can reach rank 3 in one life. Rank 3 is the standing
   of a local notable on every route, so no route invents a post. Real posts
   come from the Roman office and public commission systems and belong to the
   person appointed: the heir keeps the rank, land and money, not the post.

   Sources and limits.
   - J. Haldon, Warfare, State and Society in the Byzantine World, 565-1204
     (1999), and Military service, military lands, and the status of soldiers,
     Dumbarton Oaks Papers 47 (1993). When and how service became tied to
     family land is disputed. The year 700 is a game choice.
   - M. Bartusis, Land and Privilege in Byzantium: The Institution of Pronoia
     (2012). Pronoia was a conditional grant, mostly personal. Some became
     heritable under Michael VIII, which this path does not model. The year
     1100 is a game choice.
   - A. Laiou and C. Morrisson, The Byzantine Economy (2007), on village
     communities and dependent peasants.
   - A. Laiou, Gender, Society and Economic Life in Byzantium (1992). Women
     inherited, owned and managed property and worked in trades. Roman law
     kept them out of public office, so the clerk and judge routes ask for a
     man and women rise by estates, workshops and convents. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_byzantine = {
  byzantine_late_roman:{
    priority:10,
    selector:{ cultures:['greek'], faiths:['christian'], yearMax:699 },
    rank:{
      m:['Bound Tenant', 'Free Villager', 'Notable', 'Archon'],
      f:['Bound Tenant', 'Free Villager', 'Notable', 'Archontissa']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        soldier:{ requires:{ roles:['arms'], years:5, battles:1, prestige:30 },
          cost:{ gold:20, prestige:10, piety:0 } },
        clerk:{ requires:{ sex:'m', roles:['civic', 'learned'], years:3, learning:7 },
          cost:{ gold:30, prestige:10, piety:0 } },
        workshop:{ requires:{ roles:['craft', 'trading'], years:4,
          enterprises:{ count:1, types:['workshop_business', 'market_stall_business', 'trade_house_business'] } },
          cost:{ gold:60, prestige:10, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:3, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } }
      } },
      2:{ rewards:['notable'], routes:{
        office:{ requires:{ office:true, prestige:60 }, cost:{ gold:40, prestige:20, piety:0 } },
        officer:{ requires:{ roles:['arms'], years:10, battles:2, prestige:80, patron:{ role:'lord', standing:40 } },
          cost:{ gold:80, prestige:30, piety:0 } },
        judge:{ requires:{ sex:'m', roles:['civic', 'learned'], years:10, learning:11, prestige:80,
          patron:{ role:'lord', standing:40 } }, cost:{ gold:100, prestige:30, piety:0 } },
        estate:{ requires:{ plots:5, wealth:400, prestige:150 }, cost:{ gold:200, prestige:50, piety:0 } },
        house:{ requires:{ enterprises:{ count:3 }, wealth:400, prestige:120 },
          cost:{ gold:150, prestige:40, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:10, learning:10, prestige:80,
          patron:{ role:'priest', standing:50 } }, cost:{ gold:30, prestige:20, piety:60 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      purchase:{},
      manumission:{},
      masters_gift:{ name:'Be freed in church',
        text:'An owner who thinks well of you may free your household in church, before a priest.' },
      masters_will:{ name:'Be freed by a will' },
      earned_service:{ name:'Work off a price',
        text:'Agree to serve for five years. Your household is free when the time is done.',
        terms:{ serviceDays:1800 } },
      old_custom:{},
      flight:{},
      military_service:{},
      ordination:{}
    } }
  },
  byzantine:{
    priority:10,
    selector:{ cultures:['greek'], faiths:['christian'], yearMin:700, yearMax:1099 },
    rank:{
      m:['Bound Tenant', 'Free Villager', 'Notable', 'Archon'],
      f:['Bound Tenant', 'Free Villager', 'Notable', 'Archontissa']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        soldier:{ requires:{ roles:['arms'], years:3, plots:2, prestige:30 }, cost:{ gold:40, prestige:10, piety:0 } },
        clerk:{ requires:{ sex:'m', roles:['civic', 'learned'], years:3, learning:7 },
          cost:{ gold:30, prestige:10, piety:0 } },
        workshop:{ requires:{ roles:['craft', 'trading'], years:4,
          enterprises:{ count:1, types:['workshop_business', 'market_stall_business', 'trade_house_business'] } },
          cost:{ gold:60, prestige:10, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:3, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } }
      } },
      2:{ rewards:['notable'], routes:{
        office:{ requires:{ office:true, prestige:60 }, cost:{ gold:40, prestige:20, piety:0 } },
        officer:{ requires:{ roles:['arms'], years:10, battles:2, prestige:80, patron:{ role:'lord', standing:40 } },
          cost:{ gold:80, prestige:30, piety:0 } },
        judge:{ requires:{ sex:'m', roles:['civic', 'learned'], years:10, learning:11, prestige:80,
          patron:{ role:'lord', standing:40 } }, cost:{ gold:100, prestige:30, piety:0 } },
        estate:{ requires:{ plots:5, wealth:400, prestige:150 }, cost:{ gold:200, prestige:50, piety:0 } },
        house:{ requires:{ enterprises:{ count:3 }, wealth:400, prestige:120 },
          cost:{ gold:150, prestige:40, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:10, learning:10, prestige:80,
          patron:{ role:'priest', standing:50 } }, cost:{ gold:30, prestige:20, piety:60 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      purchase:{},
      manumission:{},
      masters_gift:{ name:'Be freed in church',
        text:'An owner who thinks well of you may free your household in church, before a priest.' },
      masters_will:{ name:'Be freed by a will' },
      earned_service:{ name:'Work off a price',
        text:'Agree to serve for five years. Your household is free when the time is done.',
        terms:{ serviceDays:1800 } },
      old_custom:{},
      flight:{}
    } }
  },
  byzantine_pronoia:{
    priority:10,
    selector:{ cultures:['greek'], faiths:['christian'], yearMin:1100 },
    rank:{
      m:['Paroikos', 'Free Villager', 'Notable', 'Archon'],
      f:['Paroikos', 'Free Villager', 'Notable', 'Archontissa']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        soldier:{ requires:{ roles:['arms'], years:4, prestige:30, patron:{ role:'lord', standing:30 } },
          cost:{ gold:40, prestige:10, piety:0 } },
        clerk:{ requires:{ sex:'m', roles:['civic', 'learned'], years:3, learning:7 },
          cost:{ gold:30, prestige:10, piety:0 } },
        workshop:{ requires:{ roles:['craft', 'trading'], years:4,
          enterprises:{ count:1, types:['workshop_business', 'market_stall_business', 'trade_house_business'] } },
          cost:{ gold:60, prestige:10, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:3, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } }
      } },
      2:{ rewards:['notable'], routes:{
        office:{ requires:{ office:true, prestige:60 }, cost:{ gold:40, prestige:20, piety:0 } },
        // Service that wins a grant of taxes and dues. The step gives the
        // standing it brought and adds no income.
        pronoia:{ ruler:{ faiths:['orthodox'] },
          requires:{ roles:['arms'], years:6, battles:1, prestige:60, patron:{ role:'lord', standing:60 } },
          cost:{ gold:60, prestige:30, piety:0 } },
        officer:{ requires:{ roles:['arms'], years:10, battles:2, prestige:80, patron:{ role:'lord', standing:40 } },
          cost:{ gold:80, prestige:30, piety:0 } },
        judge:{ requires:{ sex:'m', roles:['civic', 'learned'], years:10, learning:11, prestige:80,
          patron:{ role:'lord', standing:40 } }, cost:{ gold:100, prestige:30, piety:0 } },
        estate:{ requires:{ plots:5, wealth:400, prestige:150 }, cost:{ gold:200, prestige:50, piety:0 } },
        house:{ requires:{ enterprises:{ count:3 }, wealth:400, prestige:120 },
          cost:{ gold:150, prestige:40, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:10, learning:10, prestige:80,
          patron:{ role:'priest', standing:50 } }, cost:{ gold:30, prestige:20, piety:60 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      purchase:{},
      manumission:{},
      masters_gift:{ name:'Be freed in church',
        text:'An owner who thinks well of you may free your household in church, before a priest.' },
      masters_will:{ name:'Be freed by a will' },
      earned_service:{ name:'Work off a price',
        text:'Agree to serve for five years. Your household is free when the time is done.',
        terms:{ serviceDays:1800 } },
      old_custom:{},
      flight:{}
    } }
  },
  byzantine_communities:{
    priority:10,
    selector:{ cultures:['greek'], faiths:['jewish', 'samaritan'] },
    rank:{
      m:['Bound Tenant', 'Free Villager', 'Notable', 'Archon'],
      f:['Bound Tenant', 'Free Villager', 'Notable', 'Archontissa']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        workshop:{ requires:{ roles:['craft', 'trading'], years:4,
          enterprises:{ count:1, types:['workshop_business', 'market_stall_business', 'trade_house_business'] } },
          cost:{ gold:60, prestige:10, piety:0 } },
        learning:{ requires:{ roles:['learned'], years:3, learning:7 }, cost:{ gold:30, prestige:10, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        estate:{ requires:{ plots:5, wealth:400, prestige:150 }, cost:{ gold:200, prestige:50, piety:0 } },
        house:{ requires:{ enterprises:{ count:3 }, wealth:400, prestige:120 },
          cost:{ gold:150, prestige:40, piety:0 } },
        learning:{ requires:{ roles:['learned'], years:10, learning:11, prestige:100 },
          cost:{ gold:80, prestige:30, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      purchase:{},
      manumission:{},
      masters_will:{ name:'Be freed by a will' },
      earned_service:{ name:'Work off a price',
        text:'Agree to serve for five years. Your household is free when the time is done.',
        terms:{ serviceDays:1800 } },
      old_custom:{},
      flight:{}
    } }
  },
  byzantine_provincial:{
    priority:10,
    selector:{ cultures:['coptic', 'syriac'], faiths:['chalcedonian', 'miaphysite', 'nicene'], yearMax:641 },
    rank:{
      m:['Bound Tenant', 'Free Villager', 'Notable', 'Archon'],
      f:['Bound Tenant', 'Free Villager', 'Notable', 'Archontissa']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        clerk:{ ruler:{ faiths:['chalcedonian', 'nicene'] },
          requires:{ sex:'m', roles:['civic', 'learned'], years:3, learning:7 },
          cost:{ gold:30, prestige:10, piety:0 } },
        church:{ ruler:{ faiths:['chalcedonian', 'nicene'] },
          requires:{ roles:['clergy', 'cloister'], years:3, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } }
      } },
      2:{ rewards:['notable'], routes:{
        office:{ requires:{ office:true, prestige:60 }, cost:{ gold:40, prestige:20, piety:0 } },
        clerk:{ ruler:{ faiths:['chalcedonian', 'nicene'] },
          requires:{ sex:'m', roles:['civic', 'learned'], years:10, learning:11, prestige:80,
            patron:{ role:'lord', standing:40 } }, cost:{ gold:100, prestige:30, piety:0 } },
        church:{ ruler:{ faiths:['chalcedonian', 'nicene'] },
          requires:{ roles:['clergy', 'cloister'], years:10, learning:10, prestige:80,
            patron:{ role:'priest', standing:50 } }, cost:{ gold:30, prestige:20, piety:60 } },
        estate:{ requires:{ plots:5, wealth:400, prestige:150 }, cost:{ gold:200, prestige:50, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      purchase:{},
      manumission:{},
      masters_gift:{ name:'Be freed in church',
        text:'An owner who thinks well of you may free your household in church, before a priest.' },
      masters_will:{ name:'Be freed by a will' },
      earned_service:{ name:'Work off a price',
        text:'Agree to serve for five years. Your household is free when the time is done.',
        terms:{ serviceDays:1800 } },
      old_custom:{},
      flight:{},
      military_service:{},
      ordination:{}
    } }
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.risePaths_byzantine).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_byzantine[id];
  });
  Object.assign(FBDATA.techImpactReviews.features, {
    rise_byzantine:{ mode:'none', rationale:'Rank, service, posts and grants in the eastern empire are social and political matters. No discovery grants or blocks a step. Careers, enterprises, land and offices that a route asks for keep their own technology gates.' }
  });
})();
