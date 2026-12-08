/* Berber, Coptic, Nubian and Ethiopian rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Who is who.
   1. berber_hill_chiefs: Berbers, Moors among them, to 749. Chiefs lead by
      followers, herds and war, and a ruler on the coast may favor one.
   2. berber_caravans: Berbers from 750. Camel caravans across the desert,
      learning and war all lead to the head of a clan. Both Berber paths ask
      for followers at rank 3, and an heir who cannot keep them drops one rank.
   3. coptic_village: Copts from 642 to 968, as village headman, tax clerk,
      monk or nun, weaver or lender, then estate manager or notable.
   4. coptic_office: Copts from 969, as scribe, physician, monk or nun or
      trader, then estate manager, officer or patron of the church.
   5. nubian_court and 6. nubian_deeds: Nubians to 1099 and from 1100, by
      royal service, the church and the army. The later path adds bought land
      and trade.
   7. ethiopian_aksum and 8. ethiopian_grants: Abyssinians, Aksumites among
      them, to 1136 and from 1137. The later path adds a Christian ruler's
      grant of tribute for service.
   Muslim Copts use data/rise_islamic.js, and Copts to 641 use
   data/rise_byzantine.js. The other paths take every religion.
   West African and Horn coast peoples have no path here and keep the ordinary
   ranks and steps.

   One standing. Rank 3 of the Coptic, Nubian and Ethiopian paths gives a
   person's standing, not a post or land. The later Ethiopian grant is such
   standing too: it adds no income. The ordinary rule for asking a lord for a
   settlement stays open to Nubians and Ethiopians as the royal grant of land.

   Women. Copts, Nubians and Berbers can rise by property, trade, worship or a
   household, and so can Ethiopians. Headmen, tax officers, court officials and
   estate agents were mostly men, so those routes ask for a man. The Nubian
   crown usually passed to the son of the king's sister. That is a matter of
   the royal house: it does not choose a household's heir here, and Nubians may
   already marry in the mother's line.

   Sources and limits. The numbers and the years 750, 969, 1100 and 1137 are
   game choices.
   - M. Brett and E. Fentress, The Berbers (1996).
   - Y. Moderan, Les Maures et l'Afrique romaine (2003), on Moorish chiefs.
   - P. Sijpesteijn, Shaping a Muslim State (2013), on villages and taxes in
     early Muslim Egypt.
   - T. Wilfong, Women of Jeme (2002), on women as lenders, donors and
     religious in a Coptic town.
   - K. Werthmuller, Coptic Identity and Ayyubid Politics in Egypt (2010).
   - D. Welsby, The Medieval Kingdoms of Nubia (2002), on the church, the
     court and the royal succession.
   - G. Ruffini, Medieval Nubia (2012), on private land sales, mostly of the
     twelfth century. Older accounts that all land and people belonged to the
     king are disputed, so Royal Dependent names a household bound to the
     crown, not every subject.
   - T. Tamrat, Church and State in Ethiopia 1270-1527 (1972).
   - D. Crummey, Land and Society in the Christian Kingdom of Ethiopia (2000),
     on family land and grants of tribute. The evidence is thin before the
     thirteenth century, and women's grants are best known from later times.
   - M.-L. Derat, L'enigme d'une dynastie sainte et usurpatrice (2018), on the
     Zagwe and their grants. When the Zagwe rose is disputed. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_africa = {
  berber_hill_chiefs:{
    priority:5,
    selector:{ cultures:['berber'], yearMax:749 },
    rank:{
      m:['Dependent', 'Free Tribesman', 'Clan Notable', 'Head of Clan'],
      f:['Dependent', 'Free Tribeswoman', 'Clan Notable', 'Head of Clan']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        flocks:{ requires:{ herds:{ count:8 }, prestige:30 }, cost:{ gold:20, prestige:10, piety:0 } },
        war_band:{ requires:{ roles:['arms'], years:3, battles:1 }, cost:{ gold:10, prestige:10, piety:0 } },
        fields:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        market:{ requires:{ roles:['trading', 'craft'], years:4, wealth:120 }, cost:{ gold:50, prestige:10, piety:0 } },
        worship:{ requires:{ roles:['clergy', 'cloister', 'learned'], years:4, learning:7 },
          cost:{ gold:10, prestige:5, piety:15 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        clan_head:{ requires:{ sex:'m', followers:{ count:10, loyalty:50 }, prestige:150 },
          cost:{ gold:60, prestige:50, piety:0 } },
        war_leader:{ requires:{ roles:['arms'], years:6, battles:3, followers:{ count:8 } },
          cost:{ gold:40, prestige:40, piety:0 } },
        great_herds:{ requires:{ herds:{ count:24 }, followers:{ count:6, loyalty:50 }, prestige:100 },
          cost:{ gold:80, prestige:40, piety:0 } },
        // A ruler on the coast sends gifts to the chief he wants as a friend.
        rulers_friend:{ requires:{ followers:{ count:6 }, prestige:120, patron:{ role:'lord', standing:60 } },
          cost:{ gold:60, prestige:30, piety:0 } },
        great_house:{ requires:{ plots:5, wealth:300, followers:{ count:5, loyalty:50 } },
          cost:{ gold:150, prestige:30, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:24, war:12, stay:{ 3:5 } },
    herds:{ kinds:['sheep', 'cattle', 'horses', 'camels'], cap:80, landPlots:true },
    freedom:{ routes:{
      freed_client:{ name:'Go free as a client',
        text:'Your owner frees your household. You stay tied to each other, and you count with your patron’s people.' },
      brave_act:{},
      masters_gift:{},
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{},
      military_service:{}
    } }
  },

  berber_caravans:{
    priority:5,
    selector:{ cultures:['berber'], yearMin:750 },
    rank:{
      m:['Dependent', 'Free Tribesman', 'Clan Notable', 'Head of Clan'],
      f:['Dependent', 'Free Tribeswoman', 'Clan Notable', 'Head of Clan']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        camels:{ requires:{ herds:{ count:6, kind:'camels' }, prestige:30 }, cost:{ gold:20, prestige:10, piety:0 } },
        caravan:{ requires:{ roles:['trading'], years:4, wealth:150 }, cost:{ gold:50, prestige:10, piety:0 } },
        learning:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:4, learning:8 },
          cost:{ gold:10, prestige:5, piety:15 } },
        war_band:{ requires:{ roles:['arms'], years:3, battles:1 }, cost:{ gold:10, prestige:10, piety:0 } },
        gardens:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        clan_head:{ requires:{ sex:'m', followers:{ count:10, loyalty:50 }, prestige:150 },
          cost:{ gold:60, prestige:50, piety:0 } },
        caravan_leader:{ requires:{ roles:['trading'], years:8, herds:{ count:10, kind:'camels' }, followers:{ count:5 } },
          cost:{ gold:150, prestige:20, piety:0 } },
        teacher:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:10, learning:12, followers:{ count:4 } },
          cost:{ gold:20, prestige:20, piety:40 } },
        war_leader:{ requires:{ roles:['arms'], years:6, battles:3, followers:{ count:8 } },
          cost:{ gold:40, prestige:40, piety:0 } },
        great_herds:{ requires:{ herds:{ count:24 }, followers:{ count:6, loyalty:50 }, prestige:100 },
          cost:{ gold:80, prestige:40, piety:0 } },
        great_house:{ requires:{ plots:5, wealth:300, followers:{ count:5, loyalty:50 } },
          cost:{ gold:150, prestige:30, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:24, war:12, stay:{ 3:5 } },
    herds:{ kinds:['camels', 'sheep', 'horses', 'cattle'], cap:80, landPlots:true },
    freedom:{ routes:{
      freed_client:{ name:'Go free as a client',
        text:'Your owner frees your household. You stay tied to each other, and you count with your patron’s people.' },
      freedom_contract:{ name:'Buy freedom by written contract',
        text:'Agree on a price before witnesses and pay it in parts. Your household is free when the last part is paid.' },
      brave_act:{},
      masters_gift:{},
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{},
      military_service:{}
    } }
  },

  coptic_village:{
    priority:4,
    selector:{ cultures:['coptic'], yearMin:642, yearMax:968 },
    rank:{
      m:['Bound Tenant', 'Free Villager', 'Village Elder', 'Archon'],
      f:['Bound Tenant', 'Free Villager', 'Village Elder', 'Great Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        headman:{ requires:{ sex:'m', plots:2, prestige:50, patron:{ role:'lord', standing:20 } },
          cost:{ gold:30, prestige:20, piety:0 } },
        tax_clerk:{ requires:{ sex:'m', roles:['civic', 'learned'], years:3, learning:7, patron:{ role:'lord', standing:25 } },
          cost:{ gold:30, prestige:10, piety:0 } },
        monastery:{ requires:{ roles:['cloister', 'clergy'], years:4, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } },
        weaving:{ requires:{ roles:['craft', 'trading'], years:4, wealth:100 }, cost:{ gold:50, prestige:10, piety:0 } },
        lending:{ requires:{ wealth:200, plots:1, prestige:20 }, cost:{ gold:60, prestige:10, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        estate_manager:{ requires:{ sex:'m', roles:['civic', 'learned', 'trading'], years:8, learning:8,
          patron:{ role:'lord', standing:50 } }, cost:{ gold:60, prestige:30, piety:0 } },
        // The man who answers for a district pays what it falls short.
        tax_district:{ requires:{ sex:'m', roles:['civic', 'learned'], years:10, learning:10, wealth:350,
          patron:{ role:'lord', standing:55 } }, cost:{ gold:250, prestige:20, piety:0 } },
        religious_house:{ requires:{ roles:['cloister', 'clergy'], years:12, learning:10, prestige:60 },
          cost:{ gold:20, prestige:20, piety:60 } },
        great_house:{ requires:{ plots:5, wealth:300, prestige:150 }, cost:{ gold:180, prestige:50, piety:0 } },
        merchant_house:{ requires:{ roles:['trading', 'craft'], years:10, wealth:400, enterprises:{ count:2 } },
          cost:{ gold:200, prestige:30, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      masters_gift:{ name:'Be freed as an act of piety', terms:{ minStanding:60 } },
      masters_will:{ name:'Be freed by a will' },
      earned_service:{ name:'Work off a price',
        text:'Agree to serve for six years. Your household is free when the time is done.' },
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{}
    } }
  },

  coptic_office:{
    priority:4,
    selector:{ cultures:['coptic'], yearMin:969 },
    rank:{
      m:['Bound Tenant', 'Free Villager', 'Notable', 'Archon'],
      f:['Bound Tenant', 'Free Villager', 'Notable', 'Great Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        scribe:{ requires:{ sex:'m', roles:['civic', 'learned'], years:4, learning:9, patron:{ role:'lord', standing:25 } },
          cost:{ gold:30, prestige:10, piety:0 } },
        medicine:{ requires:{ roles:['learned'], years:4, learning:9 }, cost:{ gold:20, prestige:10, piety:0 } },
        monastery:{ requires:{ roles:['cloister', 'clergy'], years:4, learning:6, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } },
        market:{ requires:{ roles:['trading', 'craft'], years:4,
          enterprises:{ count:1, types:['market_stall_business', 'workshop_business', 'trade_house_business'] } },
          cost:{ gold:60, prestige:10, piety:0 } },
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:50, prestige:20, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        estate_manager:{ requires:{ sex:'m', roles:['civic', 'learned'], years:8, learning:10,
          patron:{ role:'lord', standing:50 } }, cost:{ gold:80, prestige:30, piety:0 } },
        office:{ requires:{ office:true, prestige:60 }, cost:{ gold:40, prestige:20, piety:0 } },
        physician:{ requires:{ roles:['learned'], years:12, learning:13, prestige:80 }, cost:{ gold:60, prestige:30, piety:0 } },
        church_patron:{ requires:{ wealth:400, prestige:100, patron:{ role:'priest', standing:55 } },
          cost:{ gold:200, prestige:20, piety:60 } },
        religious_house:{ requires:{ roles:['cloister', 'clergy'], years:12, learning:10, prestige:60 },
          cost:{ gold:20, prestige:20, piety:60 } },
        merchant_house:{ requires:{ roles:['trading'], years:10, wealth:450, enterprises:{ count:2 } },
          cost:{ gold:220, prestige:30, piety:0 } },
        great_house:{ requires:{ plots:5, wealth:300, prestige:150 }, cost:{ gold:180, prestige:50, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      freedom_contract:{ name:'Buy freedom by written contract',
        text:'Agree on a price before witnesses and pay it in parts. Your household is free when the last part is paid.' },
      masters_gift:{ name:'Be freed as an act of piety', terms:{ minStanding:60 } },
      masters_will:{ name:'Be freed by a will' },
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{}
    } }
  },

  nubian_court:{
    priority:5,
    selector:{ cultures:['nubian'], yearMax:1099 },
    rank:{
      m:['Royal Dependent', 'Free Farmer', 'Notable', 'Lord'],
      f:['Royal Dependent', 'Free Farmer', 'Notable', 'Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        waterwheel_land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        court_service:{ requires:{ roles:['civic', 'learned', 'trading'], years:4, patron:{ role:'lord', standing:35 } },
          cost:{ gold:20, prestige:10, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:3, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } },
        archer:{ requires:{ roles:['arms'], years:3, battles:1 }, cost:{ gold:10, prestige:10, piety:0 } },
        craft:{ requires:{ roles:['craft', 'trading'], years:5, wealth:100 }, cost:{ gold:50, prestige:10, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        court_official:{ requires:{ sex:'m', roles:['civic', 'learned'], years:8, learning:9,
          patron:{ role:'lord', standing:55 } }, cost:{ gold:60, prestige:30, piety:0 } },
        // Women of the royal house kept households with servants of their own.
        royal_household:{ requires:{ wealth:250, prestige:120, patron:{ role:'lord', standing:65 } },
          cost:{ gold:100, prestige:40, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:10, learning:10, prestige:60 },
          cost:{ gold:20, prestige:20, piety:60 } },
        captain:{ requires:{ roles:['arms'], years:8, battles:3, patron:{ role:'lord', standing:50 } },
          cost:{ gold:40, prestige:40, piety:0 } },
        great_household:{ requires:{ plots:5, wealth:300, prestige:150 }, cost:{ gold:180, prestige:50, piety:0 } },
        royal_grant:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      masters_gift:{},
      brave_act:{},
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{},
      military_service:{},
      ordination:{}
    } }
  },

  nubian_deeds:{
    priority:5,
    selector:{ cultures:['nubian'], yearMin:1100 },
    rank:{
      m:['Royal Dependent', 'Free Farmer', 'Notable', 'Lord'],
      f:['Royal Dependent', 'Free Farmer', 'Notable', 'Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        // A field bought before witnesses, with a written deed.
        bought_land:{ requires:{ plots:2, wealth:150, prestige:20 }, cost:{ gold:50, prestige:15, piety:0 } },
        trade:{ requires:{ roles:['trading', 'craft'], years:4, wealth:150 }, cost:{ gold:50, prestige:10, piety:0 } },
        court_service:{ requires:{ roles:['civic', 'learned'], years:4, patron:{ role:'lord', standing:35 } },
          cost:{ gold:20, prestige:10, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:3, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } },
        archer:{ requires:{ roles:['arms'], years:3, battles:1 }, cost:{ gold:10, prestige:10, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        landholder:{ requires:{ plots:5, wealth:350, prestige:100 }, cost:{ gold:180, prestige:40, piety:0 } },
        merchant:{ requires:{ roles:['trading'], years:10, wealth:450, prestige:60 }, cost:{ gold:200, prestige:30, piety:0 } },
        court_official:{ requires:{ sex:'m', roles:['civic', 'learned'], years:8, learning:9,
          patron:{ role:'lord', standing:55 } }, cost:{ gold:60, prestige:30, piety:0 } },
        royal_household:{ requires:{ wealth:250, prestige:120, patron:{ role:'lord', standing:65 } },
          cost:{ gold:100, prestige:40, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:10, learning:10, prestige:60 },
          cost:{ gold:20, prestige:20, piety:60 } },
        captain:{ requires:{ roles:['arms'], years:8, battles:3, patron:{ role:'lord', standing:50 } },
          cost:{ gold:40, prestige:40, piety:0 } },
        royal_grant:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      masters_gift:{},
      masters_will:{ name:'Be freed by a will' },
      brave_act:{},
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{},
      military_service:{},
      ordination:{}
    } }
  },

  ethiopian_aksum:{
    priority:5,
    selector:{ cultures:['abyssinian'], yearMax:1136 },
    rank:{
      m:['Royal Dependent', 'Free Farmer', 'Notable', 'Lord'],
      f:['Royal Dependent', 'Free Farmer', 'Notable', 'Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        fields:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        cattle:{ requires:{ herds:{ count:8, kind:'cattle' }, prestige:30 }, cost:{ gold:20, prestige:10, piety:0 } },
        court_service:{ requires:{ roles:['civic', 'learned'], years:4, patron:{ role:'lord', standing:35 } },
          cost:{ gold:20, prestige:10, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:3, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } },
        soldier:{ requires:{ roles:['arms'], years:3, battles:1 }, cost:{ gold:10, prestige:10, piety:0 } },
        coast_trade:{ requires:{ roles:['trading', 'craft'], years:4, wealth:150 }, cost:{ gold:50, prestige:10, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        court_official:{ requires:{ sex:'m', roles:['civic', 'learned'], years:8, learning:9,
          patron:{ role:'lord', standing:55 } }, cost:{ gold:60, prestige:30, piety:0 } },
        royal_favor:{ requires:{ wealth:250, prestige:120, patron:{ role:'lord', standing:65 } },
          cost:{ gold:100, prestige:40, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:10, learning:10, prestige:60 },
          cost:{ gold:20, prestige:20, piety:60 } },
        captain:{ requires:{ roles:['arms'], years:8, battles:3, patron:{ role:'lord', standing:50 } },
          cost:{ gold:40, prestige:40, piety:0 } },
        caravan_house:{ requires:{ roles:['trading'], years:10, wealth:450, prestige:60 },
          cost:{ gold:200, prestige:30, piety:0 } },
        great_herds:{ requires:{ herds:{ count:24 }, wealth:200, prestige:120 }, cost:{ gold:80, prestige:40, piety:0 } },
        royal_grant:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    herds:{ kinds:['cattle', 'sheep', 'horses'], cap:60, landPlots:true },
    freedom:{ routes:{
      masters_gift:{},
      brave_act:{},
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{},
      military_service:{},
      ordination:{}
    } }
  },

  ethiopian_grants:{
    priority:5,
    selector:{ cultures:['abyssinian'], yearMin:1137 },
    rank:{
      m:['Royal Dependent', 'Free Farmer', 'Notable', 'Lord'],
      f:['Royal Dependent', 'Free Farmer', 'Notable', 'Lady']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        family_land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } },
        oxen:{ requires:{ herds:{ count:8, kind:'cattle' }, prestige:30 }, cost:{ gold:20, prestige:10, piety:0 } },
        court_service:{ requires:{ roles:['civic', 'learned'], years:4, patron:{ role:'lord', standing:35 } },
          cost:{ gold:20, prestige:10, piety:0 } },
        church:{ requires:{ roles:['clergy', 'cloister'], years:3, learning:5, patron:{ role:'priest', standing:30 } },
          cost:{ gold:10, prestige:5, piety:20 } },
        soldier:{ requires:{ roles:['arms'], years:3, battles:1 }, cost:{ gold:10, prestige:10, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        // A grant of what named land owes the ruler. The ruler may take it back.
        tribute_grant:{ ruler:{ faiths:['christian'] }, requires:{ roles:['civic', 'learned', 'arms', 'cloister', 'clergy'],
          years:8, prestige:100, patron:{ role:'lord', standing:60 } }, cost:{ gold:60, prestige:40, piety:0 } },
        monastery:{ requires:{ roles:['clergy', 'cloister'], years:12, learning:10, prestige:60 },
          cost:{ gold:20, prestige:20, piety:60 } },
        captain:{ requires:{ roles:['arms'], years:8, battles:3, prestige:80 }, cost:{ gold:40, prestige:40, piety:0 } },
        family_head:{ requires:{ plots:5, wealth:300, prestige:150 }, cost:{ gold:180, prestige:50, piety:0 } },
        great_herds:{ requires:{ herds:{ count:24 }, wealth:200, prestige:120 }, cost:{ gold:80, prestige:40, piety:0 } },
        royal_grant:{ rule:'barony' }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    herds:{ kinds:['cattle', 'sheep', 'horses'], cap:60, landPlots:true },
    freedom:{ routes:{
      masters_gift:{},
      masters_will:{ name:'Be freed by a will' },
      brave_act:{},
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{},
      military_service:{},
      ordination:{}
    } }
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.risePaths_africa).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = FBDATA.risePaths_africa[id];
  });
  Object.assign(FBDATA.techImpactReviews.features, {
    rise_africa:{ mode:'none', rationale:'Rank, clan leadership, village and church office, royal service and grants among Berbers, Copts, Nubians and Ethiopians are social and political matters. No discovery grants or blocks a step. Careers, enterprises, land, herds and offices that a route asks for keep their own technology gates.' }
  });
})();
