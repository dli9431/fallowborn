/* Persian, Armenian and Georgian rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Who is who.
   1. persian_sasanian: Zoroastrian, Christian and Jewish Persians to 650. A
      free commoner becomes a dehqan by a patron, the scribes' school, temple
      or church, cavalry service or land. Every way past that asks for the
      ruler's favor.
   2. persian_conquered: the same people from 651 to 1099. A dehqan house
      keeps its place by answering for the taxes. Those routes do not ask for
      the lord's religion: the taxes went to the caliph's government also
      where the local lord was still Zoroastrian. Under such a lord cavalry
      service stays open too.
   3. persian_later: the same people from 1100, when the word dehqan had come
      to mean a farmer.
   4. persian_dehqan_muslim: Muslim Persians from 651 to 1099 who work in
      administration, so a house that became Muslim and answers for the taxes
      is still a dehqan house. Other Muslims, Persians too, keep the paths in
      data/rise_islamic.js.
   5. armenian_houses and georgian_houses: bound peasant, free villager, then
      a mounted noble in the service of a great house (azat, aznauri), then
      the lord of a village. Muslims keep the paths in data/rise_islamic.js.

   Women held and managed property, so each step has a way by land. Soldiers,
   scribes of an office and tax collectors were men, so those routes ask for a
   man.

   Sources and limits. The numbers and the years 650 and 1100 are game
   choices. One path for all of Armenia and Georgia over the whole game is a
   large simplification: the great houses lost much of their land in the
   eleventh century and some rose again later.
   - A. Tafazzoli, Dehqan, Encyclopaedia Iranica: landowners and village heads
     of the late Sasanian state who went on collecting taxes after the
     conquest and faded as military grants spread.
   - M. Morony, Iraq after the Muslim Conquest (1984).
   - T. Daryaee, Sasanian Persia (2009), on the estates of priests, warriors,
     scribes and commoners. How strictly they held people in place, and how
     much Khusrau I raised the dehqans, are disputed.
   - M. Macuch, Inheritance i. Sasanian period, Encyclopaedia Iranica, on
     family property.
   - N. Garsoian, Naxarar, Encyclopaedia Iranica: great houses, their mounted
     retainers (azat) and peasants who were free but could be tied to the land.
   - C. Toumanoff, Studies in Christian Caucasian History (1963), on Armenian
     and Georgian ranks. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_persia_caucasus = {
  persian_sasanian:{
    priority:4,
    selector:{ cultures:['persian'], faiths:['zoroastrian', 'christian', 'jewish'], yearMax:650 },
    rank:{
      m:['Bound Worker', 'Free Commoner', 'Dehqan', 'Azad'],
      f:['Bound Worker', 'Free Commoner', 'Dehqan Lady', 'Noble Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        patron:{ requires:{ plots:2, patron:{ role:'lord', standing:45 } }, cost:{ gold:60, prestige:20, piety:0 } },
        scribes_school:{ requires:{ sex:'m', roles:['learned', 'civic'], years:5, learning:9 },
          cost:{ gold:60, prestige:10, piety:0 } },
        temple:{ requires:{ roles:['clergy', 'cloister'], years:6, learning:8, patron:{ role:'priest', standing:35 } },
          cost:{ gold:20, prestige:10, piety:30 } },
        // A horseman brought his own mounts to the muster.
        cavalry:{ requires:{ roles:['arms'], years:4, battles:1, herds:{ count:2, kind:'horses' } },
          cost:{ gold:40, prestige:20, piety:0 } },
        estate:{ requires:{ plots:3, prestige:60 }, cost:{ gold:80, prestige:30, piety:0 } }
      } },
      2:{ rewards:['settlement', 'notable'], routes:{
        royal_favor:{ requires:{ standing:60, prestige:220 }, cost:{ gold:150, prestige:100, piety:0 } },
        cavalry_lord:{ requires:{ roles:['arms'], years:8, battles:3, herds:{ count:4, kind:'horses' }, standing:40 },
          cost:{ gold:80, prestige:60, piety:0 } },
        royal_secretary:{ requires:{ sex:'m', roles:['learned', 'civic'], years:10, learning:12, standing:45 },
          cost:{ gold:100, prestige:40, piety:0 } },
        temple_head:{ requires:{ roles:['clergy', 'cloister'], years:12, learning:11, prestige:80, standing:40 },
          cost:{ gold:40, prestige:30, piety:60 } },
        great_house:{ requires:{ laterGeneration:true, plots:5, wealth:400, standing:40 },
          cost:{ gold:300, prestige:80, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    herds:{ kinds:['horses', 'cattle', 'sheep'], cap:40, landPlots:true },
    // The Sasanian crown could also give a village to a new lord.
    settlementsFrom:['aristocratic_monarchy'],
    freedom:{ routes:{
      purchase:{}, manumission:{}, masters_will:{}, earned_service:{}, old_custom:{}, flight:{},
      military_service:{}, ordination:{}
    } }
  },

  persian_conquered:{
    priority:4,
    selector:{ cultures:['persian'], faiths:['zoroastrian', 'christian', 'jewish'], yearMin:651, yearMax:1099 },
    rank:{
      m:['Bound Worker', 'Free Commoner', 'Dehqan', 'Great Dehqan'],
      f:['Bound Worker', 'Free Commoner', 'Dehqan Lady', 'Great Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        village_taxes:{
          requires:{ sex:'m', plots:2, wealth:120, patron:{ role:'lord', standing:30 } },
          cost:{ gold:80, prestige:20, piety:0 } },
        estate:{ requires:{ plots:3, prestige:50 }, cost:{ gold:60, prestige:20, piety:0 } },
        scribe:{ requires:{ sex:'m', roles:['learned', 'civic'], years:4, learning:8, patron:{ role:'lord', standing:25 } },
          cost:{ gold:30, prestige:10, piety:0 } },
        community:{ requires:{ roles:['clergy', 'cloister'], years:5, learning:7, patron:{ role:'priest', standing:30 } },
          cost:{ gold:20, prestige:10, piety:20 } },
        market:{ requires:{ roles:['trading', 'craft'], years:5,
          enterprises:{ count:1, types:['market_stall_business', 'workshop_business', 'trade_house_business'] } },
          cost:{ gold:80, prestige:10, piety:0 } },
        prince_horseman:{ ruler:{ faiths:['zoroastrian'] },
          requires:{ roles:['arms'], years:4, battles:1, herds:{ count:2, kind:'horses' } },
          cost:{ gold:40, prestige:20, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        // The collector pledges the sum for a whole district.
        district_taxes:{
          requires:{ sex:'m', plots:4, wealth:450, patron:{ role:'lord', standing:55 } },
          cost:{ gold:300, prestige:30, piety:0 } },
        great_estate:{ requires:{ plots:5, wealth:350, prestige:150 }, cost:{ gold:200, prestige:50, piety:0 } },
        letters:{ requires:{ roles:['learned'], years:12, learning:13, prestige:80 }, cost:{ gold:60, prestige:30, piety:0 } },
        community_head:{ requires:{ roles:['clergy', 'cloister'], years:12, learning:11, prestige:80 },
          cost:{ gold:20, prestige:20, piety:60 } },
        merchant_house:{ requires:{ roles:['trading'], years:10, wealth:400, enterprises:{ count:2 } },
          cost:{ gold:220, prestige:30, piety:0 } },
        prince_service:{ ruler:{ faiths:['zoroastrian'] },
          requires:{ roles:['arms'], years:8, battles:3, herds:{ count:4, kind:'horses' }, standing:45 },
          cost:{ gold:80, prestige:50, piety:0 } },
        land_grant:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    herds:{ kinds:['horses', 'cattle', 'sheep'], cap:40, landPlots:true },
    freedom:{ routes:{
      purchase:{}, manumission:{}, masters_will:{}, earned_service:{}, old_custom:{}, flight:{}
    } }
  },

  /* The steps, heirs, herds and ways to freedom of persian_conquered are joined
     below. */
  persian_later:{
    priority:4,
    selector:{ cultures:['persian'], faiths:['zoroastrian', 'christian', 'jewish'], yearMin:1100 },
    rank:{
      m:['Bound Worker', 'Free Commoner', 'Landholder', 'Village Head'],
      f:['Bound Worker', 'Free Commoner', 'Landholding Lady', 'Village Head']
    }
  },

  /* As persian_conquered, without the ways that need another calling: this
     path lasts only while the head works in administration. */
  persian_dehqan_muslim:{
    priority:6,
    selector:{ cultures:['persian'], faiths:['muslim'], career:'administration', yearMin:651, yearMax:1099 },
    rank:{
      m:['Bound Worker', 'Free Commoner', 'Dehqan', 'Great Dehqan'],
      f:['Bound Worker', 'Free Commoner', 'Dehqan Lady', 'Great Lady']
    }
  },

  armenian_houses:{
    priority:4,
    selector:{ cultures:['armenian'] },
    rank:{
      m:['Bound Peasant', 'Free Villager', 'Azat', 'Village Lord'],
      f:['Bound Peasant', 'Free Villager', 'Azat Lady', 'Lady of the Village']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        mounted_service:{ requires:{ roles:['arms'], years:4, herds:{ count:2, kind:'horses' },
          patron:{ role:'lord', standing:40 } }, cost:{ gold:40, prestige:20, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:6, learning:8, patron:{ role:'priest', standing:35 } },
          cost:{ gold:20, prestige:10, piety:30 } },
        scribe:{ requires:{ sex:'m', roles:['learned', 'civic'], years:5, learning:9, patron:{ role:'lord', standing:30 } },
          cost:{ gold:40, prestige:10, piety:0 } },
        estate:{ requires:{ plots:3, prestige:60 }, cost:{ gold:90, prestige:30, piety:0 } }
      } },
      2:{ rewards:['settlement', 'notable'], routes:{
        house_cavalry:{ requires:{ roles:['arms'], years:8, battles:3, herds:{ count:4, kind:'horses' },
          patron:{ role:'lord', standing:55 } }, cost:{ gold:80, prestige:60, piety:0 } },
        church_head:{ requires:{ roles:['clergy', 'cloister'], years:12, learning:12, prestige:100,
          patron:{ role:'priest', standing:50 } }, cost:{ gold:40, prestige:30, piety:80 } },
        secretary:{ requires:{ sex:'m', roles:['learned', 'civic'], years:10, learning:12, standing:45 },
          cost:{ gold:100, prestige:40, piety:0 } },
        family_estate:{ requires:{ plots:5, wealth:350, prestige:150 }, cost:{ gold:250, prestige:60, piety:0 } },
        princes_gift:{ requires:{ laterGeneration:true, standing:60, prestige:220 },
          cost:{ gold:150, prestige:100, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    herds:{ kinds:['horses', 'cattle', 'sheep'], cap:40, landPlots:true },
    freedom:{ routes:{
      purchase:{}, manumission:{}, masters_will:{}, old_custom:{}, flight:{}, military_service:{}, ordination:{}
    } }
  },

  /* The steps, heirs, herds and ways to freedom of armenian_houses are joined
     below. */
  georgian_houses:{
    priority:4,
    selector:{ cultures:['georgian'] },
    rank:{
      m:['Bound Peasant', 'Free Villager', 'Aznauri', 'Village Lord'],
      f:['Bound Peasant', 'Free Villager', 'Aznauri Lady', 'Lady of the Village']
    }
  }
};

(function () {
  'use strict';
  var mine = FBDATA.risePaths_persia_caucasus;
  function join(id, from) {
    ['steps', 'inheritance', 'herds', 'freedom'].forEach(function (key) {
      mine[id][key] = JSON.parse(JSON.stringify(mine[from][key]));
    });
  }
  join('persian_later', 'persian_conquered');
  join('persian_dehqan_muslim', 'persian_conquered');
  ['community', 'market', 'prince_horseman'].forEach(function (route) {
    delete mine.persian_dehqan_muslim.steps[1].routes[route];
  });
  ['community_head', 'merchant_house', 'prince_service'].forEach(function (route) {
    delete mine.persian_dehqan_muslim.steps[2].routes[route];
  });
  join('georgian_houses', 'armenian_houses');

  Object.keys(mine).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = mine[id];
  });
  Object.assign(FBDATA.techImpactReviews.features, {
    rise_persia_caucasus:{ mode:'none', rationale:'Rank, patronage, tax duties, noble service and church standing in Persia and the Caucasus are social and political matters. No discovery grants or blocks a step. Careers, enterprises, land and herds that a route asks for keep their own technology gates.' }
  });
})();
