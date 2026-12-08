/* Slave-soldier rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Who is who. The flag slave_soldier marks a young man bought for the guard of
   a Muslim ruler. A start sets it (data/starts_slave_soldier.js), or a raid on
   a young man who is not a Muslim (captives below).
   1. guard_soldier_muslim: a recruit who shares his master's religion.
   2. guard_soldier: a recruit who keeps another religion. Every step is open
      to him too, but each takes longer.
   A flag belongs to one person, so nobody inherits these paths. A man who runs
   away leaves them.

   One life. Such men could rise faster than almost anybody born free, and the
   rank ended with them. Children are born free and receive the money and
   property. He may marry once he is free.

   Sources and limits. The numbers and the year 833 are game choices.
   - D. Ayalon, L'esclavage du mamelouk (1951), and Mamluk Military
     Aristocracy: A Non-Hereditary Nobility (1987), on training, freedom, the
     tie to the master and to comrades, and sons who did not inherit the rank.
   - K. Yosef, Mamluks and Their Relatives in the Period of the Mamluk
     Sultanate (2012), argues that family and marriage counted for more than
     Ayalon allowed.
   - M. Gordon, The Breaking of a Thousand Swords (2001), on the Turkish guard
     of Samarra. Sons of some officers there did follow their fathers, and it
     is disputed how many of the men were slaves.
   - C. E. Bosworth, The Ghaznavids (1963), on the palace guard at Ghazni.
   Guards from Africa south of the Sahara served in Kairouan and Egypt. No
   culture in the game fits most of them, so no start offers them yet. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_slave_soldiers = {
  guard_soldier_muslim:{
    priority:41,
    selector:{ flag:'slave_soldier', faiths:['muslim'], yearMin:833 },
    rank:{
      m:['Guard Recruit', 'Freed Guardsman', 'Guard Officer', 'Emir of the Guard'],
      f:['Guard Recruit', 'Freed Guardswoman', 'Guard Officer', 'Emir of the Guard']
    },
    boundCareer:'soldier',
    marriageFrom:1,
    lordDeath:'rise_guard_masters_death',
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        battle_honors:{ requires:{ roles:['arms'], years:7, battles:2, martial:8 }, cost:{ gold:20, prestige:15, piety:0 } },
        masters_trust:{ requires:{ roles:['arms'], years:6, patron:{ role:'lord', standing:50 } },
          cost:{ gold:10, prestige:10, piety:0 } },
        palace_service:{ requires:{ roles:['arms', 'learned', 'civic'], years:7, learning:8, patron:{ role:'lord', standing:30 } },
          cost:{ gold:20, prestige:10, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        field_command:{ ruler:{ faiths:['muslim'] }, requires:{ roles:['arms'], years:12, battles:5, martial:11 },
          cost:{ gold:60, prestige:40, piety:0 } },
        masters_grant:{ ruler:{ faiths:['muslim'] }, requires:{ roles:['arms', 'learned', 'civic'], years:12, prestige:60,
          patron:{ role:'lord', standing:70 } }, cost:{ gold:40, prestige:30, piety:0 } },
        comrades:{ requires:{ years:12, prestige:80, followers:{ count:10, loyalty:60 } },
          cost:{ gold:80, prestige:40, piety:0 } }
      } }
    },
    inheritance:{ 1:'personal', 2:'personal', 3:'personal' },
    childrenFree:true,
    followers:{ cap:16, war:8 },
    freedom:{ routes:{
      earned_service:{ name:'Finish your training',
        text:'Train and serve in the barracks for an agreed time. At the end your master frees you and gives you a horse and weapons. You stay tied to him as your patron.',
        terms:{ minStanding:0, serviceDays:1800, patron:{ eventId:'patron_duty', dutyDays:360, gift:3, helpDays:1080,
          help:15, helpStanding:20, helpCost:5, endStanding:30 } } },
      brave_act:{ name:'Be freed for a brave act' },
      masters_gift:{ name:'Be freed early by your master', terms:{ minStanding:60 } },
      masters_will:{ name:'Be freed when your master dies' },
      flight:{
        text:'The barracks gate is open for the morning ride. You do not have to come back with the others, but you would leave the guard for good.',
        escaped:'You ride until the horse can go no farther and then walk. In a small town nobody asks who taught you to hold a lance.' }
    } }
  },

  guard_soldier:{
    priority:40,
    selector:{ flag:'slave_soldier', yearMin:833 },
    rank:{
      m:['Guard Recruit', 'Freed Guardsman', 'Guard Officer', 'Emir of the Guard'],
      f:['Guard Recruit', 'Freed Guardswoman', 'Guard Officer', 'Emir of the Guard']
    },
    boundCareer:'soldier',
    marriageFrom:1,
    lordDeath:'rise_guard_masters_death',
    /* Raiders sell a young man to the nearest court that buys guards. Muslims
       could not lawfully be enslaved, so a Muslim captive is not offered this:
       he would be on the path above, which has no captives rule. */
    captives:{ profiles:['northmen', 'saxon_host', 'steppe_riders', 'rus_raiders'], sex:'m', ageMin:16, ageMax:24,
      ruler:{ faiths:['muslim'], rank:2 } },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        battle_honors:{ requires:{ roles:['arms'], years:9, battles:4, martial:10 }, cost:{ gold:20, prestige:15, piety:0 } },
        masters_trust:{ requires:{ roles:['arms'], years:9, patron:{ role:'lord', standing:65 } },
          cost:{ gold:10, prestige:10, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        field_command:{ requires:{ roles:['arms'], years:16, battles:7, martial:13 },
          cost:{ gold:60, prestige:40, piety:0 } },
        masters_grant:{ requires:{ roles:['arms'], years:16, prestige:80, patron:{ role:'lord', standing:85 } },
          cost:{ gold:40, prestige:30, piety:0 } },
        comrades:{ requires:{ years:16, prestige:100, followers:{ count:12, loyalty:65 } },
          cost:{ gold:80, prestige:40, piety:0 } }
      } }
    },
    inheritance:{ 1:'personal', 2:'personal', 3:'personal' },
    childrenFree:true,
    followers:{ cap:16, war:8 },
    freedom:{ routes:{
      earned_service:{ name:'Finish your training',
        text:'Train and serve in the barracks for an agreed time. At the end your master frees you, and you stay tied to him as your patron. Recruits who share his religion are freed sooner.',
        terms:{ minStanding:10, serviceDays:2880, patron:{ eventId:'patron_duty', dutyDays:360, gift:3, helpDays:1080,
          help:15, helpStanding:20, helpCost:5, endStanding:30 } } },
      brave_act:{ name:'Be freed for a brave act' },
      masters_gift:{ name:'Be freed early by your master', terms:{ minStanding:80 } },
      masters_will:{ name:'Be freed when your master dies', terms:{ minStanding:60 } },
      flight:{
        text:'The barracks gate is open for the morning ride. You do not have to come back with the others, but you would leave the guard for good.',
        escaped:'You ride until the horse can go no farther and then walk. In a small town nobody asks who taught you to hold a lance.' }
    } }
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.risePaths_slave_soldiers).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_slave_soldiers[id];
  });
  Object.assign(FBDATA.techImpactReviews.features, {
    rise_slave_soldiers:{ mode:'none',
      rationale:'A bought guard soldier rises by training, battles, his master’s favor and his comrades. Drill, horses and weapons keep the requirements of the army systems, so no invention opens or closes a step.' }
  });
})();
