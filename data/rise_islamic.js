/* Islamic world rise paths. Definitions join FBDATA.risePaths here
   and js/rise_paths.js reads them. Paths of equal priority are chosen in file
   order. Keep each definition a literal object so the translation extractor
   can read its rank names. An id that already exists is an error.

   Who is who.
   1. islamic_kin: Muslim Arabs to 749. A head of kin is a person others
      follow, so every way to rank 3 except a land grant asks for followers,
      and an heir who cannot keep them drops one rank. A freed household
      counts with the kin that freed it.
   2. islamic_clients: other Muslims to 749. A convert or a freed captive
      became the client of an Arab patron or kin. Clients rose by service,
      trade and learning.
   3. islamic_city: Muslims from 750 to 945, by market, learning, taxes and
      the army.
   4. islamic_schools: Muslims from 946. Officers live on the taxes of a
      district, and schools and endowments support the learned.
   5. islamic_turkic_*: Muslim Turks in town careers, with the steps of
      islamic_schools. Other Muslim Turks keep the paths in
      data/rise_steppe.js. A path reads one career, so each has its own row.
   6. arab_kindred: other Arabs to 641, with the steps of islamic_kin except
      the land grant.
   7. islamic_communities: people of Arab, Andalusi and Syriac culture from
      642 who are not Muslims, by trade, medicine, letters, worship and land.
   Paths 2 to 4 also take in Muslims of cultures that came under Muslim rule.
   A path of higher priority for one of those cultures replaces them.

   Rank names. Sheikh and Sheikha are words of respect for age, learning or
   leadership. Sayyid and Sharif came to mean descent from the Prophet, so
   nobody earns them here.

   One standing. Rank 3 gives a person's standing, not a post. Real posts come
   from the appointment systems and belong to the person appointed. The
   district of an iqta is such standing too: it adds no income and no land.
   A Muslim ruler may also grant a settlement by the ordinary rule.

   Women owned and endowed property, traded and taught. Judges, secretaries
   and tax officers were men, with rare exceptions, so those routes ask for a
   man.

   Sources and limits. The numbers and the years 749 and 946 are game choices.
   - P. Crone, Slaves on Horses (1980), and Roman, Provincial and Islamic Law
     (1987), on clients. Where the tie of client and patron came from is
     disputed.
   - C. de la Puente, Ties before and after manumission, on al-Andalus:
     freedom at once, by contract and after the owner's death, and the tie
     that stayed. A convert could also become a client.
   - C. Cahen, L'evolution de l'iqta du IXe au XIIIe siecle (1953). The first
     grants to soldiers were neither hereditary nor for life, though holders
     often took more than was granted. Earlier land grants could be inherited.
   - R. Bulliet, The Patricians of Nishapur (1972), and M. Chamberlain,
     Knowledge and Social Practice in Medieval Damascus (1994), on city
     notables.
   - A. Sayeed, Women and the Transmission of Religious Knowledge in Islam
     (2013). Few women teachers are recorded from the middle of the eighth
     century to the middle of the tenth, more before and after. */
window.FBDATA = window.FBDATA || {};
FBDATA.risePaths = FBDATA.risePaths || {};

FBDATA.risePaths_islamic = {
  islamic_kin:{
    priority:5,
    selector:{ cultures:['arabic'], faiths:['muslim'], yearMax:749 },
    rank:{
      m:['Bound Worker', 'Free Kinsman', 'Kin Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Kinswoman', 'Kin Notable', 'Sheikha']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        // A place on the army's pay list.
        muster_roll:{ requires:{ roles:['arms'], years:3, battles:1 }, cost:{ gold:10, prestige:10, piety:0 } },
        camels:{ requires:{ herds:{ count:6, kind:'camels' }, prestige:30 }, cost:{ gold:20, prestige:10, piety:0 } },
        caravan:{ requires:{ roles:['trading'], years:4, wealth:150 }, cost:{ gold:50, prestige:10, piety:0 } },
        learning:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:4, learning:8 },
          cost:{ gold:10, prestige:5, piety:10 } },
        gardens:{ requires:{ plots:3, prestige:40 }, cost:{ gold:40, prestige:20, piety:0 } }
      } },
      2:{ rewards:['followers', 'notable'], routes:{
        kin_head:{ requires:{ sex:'m', followers:{ count:10, loyalty:50 }, prestige:150 },
          cost:{ gold:60, prestige:50, piety:0 } },
        commander:{ requires:{ roles:['arms'], years:6, battles:3, followers:{ count:8 } },
          cost:{ gold:40, prestige:40, piety:0 } },
        caravan_leader:{ requires:{ roles:['trading'], years:8, wealth:350, followers:{ count:5 } },
          cost:{ gold:150, prestige:20, piety:0 } },
        teacher:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:10, learning:12, followers:{ count:4 } },
          cost:{ gold:20, prestige:20, piety:40 } },
        great_household:{ requires:{ herds:{ count:20 }, followers:{ count:6, loyalty:50 }, prestige:100 },
          cost:{ gold:80, prestige:40, piety:0 } },
        land_grant:{ rule:'barony', ruler:{ faiths:['muslim'] } }
      } }
    },
    inheritance:{ 2:'kept', 3:'followers' },
    followers:{ cap:24, war:12, stay:{ 3:5 } },
    herds:{ kinds:['camels', 'sheep', 'horses'], cap:80, landPlots:true },
    freedom:{ routes:{
      freed_client:{ name:'Go free as a client',
        text:'Your owner frees your household. You stay tied to each other as patron and client, and you count with your patron’s kin.',
        terms:{ minStanding:25, priceFactor:0.3 } },
      freedom_contract:{ name:'Buy freedom by written contract',
        text:'Agree on a price before witnesses and pay it in parts. Your household is free when the last part is paid.' },
      masters_gift:{ name:'Be freed as an act of piety', terms:{ minStanding:60 } },
      masters_will:{ name:'Be freed when your owner dies' },
      brave_act:{},
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{},
      military_service:{}
    } }
  },

  islamic_clients:{
    priority:5,
    selector:{ cultures:['andalusi', 'persian', 'syriac', 'coptic', 'greek', 'armenian', 'georgian', 'iberian', 'italian'],
      faiths:['muslim'], yearMax:749 },
    rank:{
      m:['Bound Worker', 'Client', 'Trusted Client', 'Sheikh'],
      f:['Bound Worker', 'Client', 'Trusted Client', 'Sheikha']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        patrons_agent:{ requires:{ roles:['trading', 'craft'], years:4, wealth:80, patron:{ role:'lord', standing:25 } },
          cost:{ gold:40, prestige:5, piety:0 } },
        soldier:{ requires:{ roles:['arms'], years:4, battles:1 }, cost:{ gold:20, prestige:10, piety:0 } },
        learning:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:4, learning:8 },
          cost:{ gold:10, prestige:5, piety:10 } },
        clerk:{ requires:{ sex:'m', roles:['learned', 'civic'], years:3, learning:7, patron:{ role:'lord', standing:30 } },
          cost:{ gold:20, prestige:5, piety:0 } },
        land:{ requires:{ plots:3, prestige:50 }, cost:{ gold:50, prestige:20, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        commander:{ requires:{ roles:['arms'], years:8, battles:3, patron:{ role:'lord', standing:50 } },
          cost:{ gold:40, prestige:40, piety:0 } },
        teacher:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:12, learning:12, prestige:60 },
          cost:{ gold:20, prestige:20, piety:40 } },
        secretary:{ requires:{ sex:'m', roles:['learned', 'civic'], years:10, learning:10, patron:{ role:'lord', standing:60 } },
          cost:{ gold:60, prestige:30, piety:0 } },
        merchant:{ requires:{ roles:['trading'], years:9, wealth:400, prestige:60 }, cost:{ gold:180, prestige:30, piety:0 } },
        office:{ requires:{ office:true, prestige:60 }, cost:{ gold:40, prestige:20, piety:0 } },
        land_grant:{ rule:'barony', ruler:{ faiths:['muslim'] } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      freed_client:{ name:'Go free as a client',
        text:'Your owner frees your household. You stay tied to each other as patron and client, and you count with your patron’s kin.',
        terms:{ minStanding:25, priceFactor:0.3 } },
      freedom_contract:{ name:'Buy freedom by written contract',
        text:'Agree on a price before witnesses and pay it in parts. Your household is free when the last part is paid.' },
      masters_gift:{ name:'Be freed as an act of piety', terms:{ minStanding:60 } },
      masters_will:{ name:'Be freed when your owner dies' },
      brave_act:{},
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{},
      military_service:{}
    } }
  },

  islamic_city:{
    priority:5,
    selector:{ cultures:['arabic', 'andalusi', 'persian', 'syriac', 'coptic', 'greek', 'armenian', 'georgian', 'iberian',
      'italian'], faiths:['muslim'], yearMin:750, yearMax:945 },
    rank:{
      m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        market:{ requires:{ roles:['trading', 'craft'], years:4,
          enterprises:{ count:1, types:['market_stall_business', 'workshop_business', 'trade_house_business'] } },
          cost:{ gold:60, prestige:10, piety:0 } },
        learning:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:5, learning:9 },
          cost:{ gold:20, prestige:5, piety:15 } },
        soldier:{ requires:{ roles:['arms'], years:3, battles:1 }, cost:{ gold:20, prestige:10, piety:0 } },
        clerk:{ requires:{ sex:'m', roles:['learned', 'civic'], years:3, learning:7, patron:{ role:'lord', standing:25 } },
          cost:{ gold:30, prestige:10, piety:0 } },
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:50, prestige:20, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        merchant_house:{ requires:{ roles:['trading'], years:10, wealth:400, enterprises:{ count:2 } },
          cost:{ gold:200, prestige:30, piety:0 } },
        judge:{ requires:{ sex:'m', roles:['learned', 'cloister', 'clergy'], years:10, learning:12,
          patron:{ role:'lord', standing:40 } }, cost:{ gold:40, prestige:40, piety:30 } },
        teacher:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:14, learning:13, prestige:80 },
          cost:{ gold:20, prestige:20, piety:50 } },
        // The tax collector pledges a sum to the treasury in advance.
        tax_district:{ requires:{ sex:'m', roles:['learned', 'civic', 'trading'], years:6, wealth:500,
          patron:{ role:'lord', standing:55 } }, cost:{ gold:300, prestige:20, piety:0 } },
        captain:{ requires:{ roles:['arms'], years:8, battles:3, patron:{ role:'lord', standing:50 } },
          cost:{ gold:60, prestige:40, piety:0 } },
        endowment:{ requires:{ religiousRank:{ muslim_lay:'waqf_patron' }, plots:3, prestige:100 },
          cost:{ gold:150, prestige:20, piety:60 } },
        office:{ requires:{ office:true, prestige:60 }, cost:{ gold:40, prestige:20, piety:0 } },
        land_grant:{ rule:'barony', ruler:{ faiths:['muslim'] } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      freedom_contract:{ name:'Buy freedom by written contract',
        text:'Agree on a price before witnesses and pay it in parts. Your household is free when the last part is paid.' },
      freed_client:{ name:'Go free as a client' },
      masters_gift:{ name:'Be freed as an act of piety', terms:{ minStanding:60 } },
      masters_will:{ name:'Be freed when your owner dies' },
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{}
    } }
  },

  islamic_schools:{
    priority:5,
    selector:{ cultures:['arabic', 'andalusi', 'persian', 'syriac', 'coptic', 'greek', 'armenian', 'georgian', 'iberian',
      'italian'], faiths:['muslim'], yearMin:946 },
    rank:{
      m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        market:{ requires:{ roles:['trading', 'craft'], years:4,
          enterprises:{ count:1, types:['market_stall_business', 'workshop_business', 'trade_house_business'] } },
          cost:{ gold:60, prestige:10, piety:0 } },
        school:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:4, learning:9 },
          cost:{ gold:10, prestige:5, piety:15 } },
        // Slave-soldiers filled the best troops, so a free man needs a lord's favor.
        soldier:{ requires:{ roles:['arms'], years:4, battles:1, patron:{ role:'lord', standing:30 } },
          cost:{ gold:40, prestige:10, piety:0 } },
        clerk:{ requires:{ sex:'m', roles:['learned', 'civic'], years:3, learning:7, patron:{ role:'lord', standing:25 } },
          cost:{ gold:30, prestige:10, piety:0 } },
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:50, prestige:20, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        merchant_house:{ requires:{ roles:['trading'], years:10, wealth:400, enterprises:{ count:2 } },
          cost:{ gold:200, prestige:30, piety:0 } },
        judge:{ requires:{ sex:'m', roles:['learned', 'cloister', 'clergy'], years:10, learning:13,
          patron:{ role:'lord', standing:40 } }, cost:{ gold:40, prestige:40, piety:30 } },
        teacher:{ requires:{ roles:['learned', 'cloister', 'clergy'], years:12, learning:13, prestige:80 },
          cost:{ gold:20, prestige:20, piety:50 } },
        iqta:{ ruler:{ faiths:['muslim'] }, requires:{ roles:['arms'], years:6, battles:3, patron:{ role:'lord', standing:60 } },
          cost:{ gold:60, prestige:40, piety:0 } },
        town_head:{ requires:{ sex:'m', laterGeneration:true, wealth:300, prestige:200 },
          cost:{ gold:100, prestige:60, piety:0 } },
        endowment:{ requires:{ religiousRank:{ muslim_lay:'waqf_patron' }, plots:3, prestige:100 },
          cost:{ gold:150, prestige:20, piety:60 } },
        office:{ requires:{ office:true, prestige:60 }, cost:{ gold:40, prestige:20, piety:0 } },
        land_grant:{ rule:'barony', ruler:{ faiths:['muslim'] } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      freedom_contract:{ name:'Buy freedom by written contract',
        text:'Agree on a price before witnesses and pay it in parts. Your household is free when the last part is paid.' },
      freed_client:{ name:'Go free as a client' },
      masters_gift:{ name:'Be freed as an act of piety', terms:{ minStanding:60 } },
      masters_will:{ name:'Be freed when your owner dies' },
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{}
    } }
  },

  /* The steps, heirs and ways to freedom of islamic_schools are joined below. */
  islamic_turkic_merchant:{
    priority:5, selector:{ cultures:['turkic'], faiths:['muslim'], career:'merchant' },
    rank:{ m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha'] }
  },
  islamic_turkic_craftsman:{
    priority:5, selector:{ cultures:['turkic'], faiths:['muslim'], career:'craftsman' },
    rank:{ m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha'] }
  },
  islamic_turkic_clerk:{
    priority:5, selector:{ cultures:['turkic'], faiths:['muslim'], career:'administration' },
    rank:{ m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha'] }
  },
  islamic_turkic_physician:{
    priority:5, selector:{ cultures:['turkic'], faiths:['muslim'], career:'physician' },
    rank:{ m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha'] }
  },
  islamic_turkic_scholar:{
    priority:5, selector:{ cultures:['turkic'], faiths:['muslim'], career:'scholar' },
    rank:{ m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha'] }
  },
  islamic_turkic_student:{
    priority:5, selector:{ cultures:['turkic'], faiths:['muslim'], career:'monk' },
    rank:{ m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha'] }
  },
  islamic_turkic_mosque:{
    priority:5, selector:{ cultures:['turkic'], faiths:['muslim'], career:'priest' },
    rank:{ m:['Bound Worker', 'Free Householder', 'Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Sheikha'] }
  },

  /* The steps, heirs, followers and herds of islamic_kin are joined below,
     without the land grant. */
  arab_kindred:{
    priority:4,
    selector:{ cultures:['arabic'], yearMax:641 },
    rank:{
      m:['Bound Worker', 'Free Kinsman', 'Kin Notable', 'Sheikh'],
      f:['Bound Worker', 'Free Kinswoman', 'Kin Notable', 'Sheikha']
    },
    freedom:{ routes:{
      freed_client:{ name:'Go free as a client',
        text:'Your owner frees your household. You stay tied to each other as patron and client, and you count with your patron’s kin.',
        terms:{ minStanding:25, priceFactor:0.3 } },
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

  islamic_communities:{
    priority:4,
    selector:{ cultures:['arabic', 'andalusi', 'syriac'], yearMin:642 },
    rank:{
      m:['Bound Worker', 'Free Householder', 'Notable', 'Community Elder'],
      f:['Bound Worker', 'Free Householder', 'Notable', 'Community Elder']
    },
    steps:{
      0:{ routes:{ freedom:{ rule:'freedom' } } },
      1:{ routes:{
        market:{ requires:{ roles:['trading', 'craft'], years:4, wealth:120 }, cost:{ gold:60, prestige:10, piety:0 } },
        // Medicine and scholarship.
        learning:{ requires:{ roles:['learned'], years:4, learning:9 }, cost:{ gold:20, prestige:10, piety:0 } },
        clerk:{ requires:{ sex:'m', roles:['learned', 'civic'], years:3, learning:7, patron:{ role:'lord', standing:25 } },
          cost:{ gold:30, prestige:10, piety:0 } },
        worship:{ requires:{ roles:['clergy', 'cloister'], years:4, learning:6 }, cost:{ gold:10, prestige:5, piety:20 } },
        land:{ requires:{ plots:3, prestige:40 }, cost:{ gold:50, prestige:20, piety:0 } }
      } },
      2:{ rewards:['notable'], routes:{
        merchant_house:{ requires:{ roles:['trading'], years:10, wealth:450, prestige:60 },
          cost:{ gold:220, prestige:30, piety:0 } },
        physician:{ requires:{ roles:['learned'], years:12, learning:13, prestige:80 }, cost:{ gold:60, prestige:30, piety:0 } },
        secretary:{ requires:{ sex:'m', roles:['learned', 'civic'], years:8, learning:10, patron:{ role:'lord', standing:60 } },
          cost:{ gold:80, prestige:30, piety:0 } },
        worship:{ requires:{ roles:['clergy', 'cloister'], years:12, learning:10, prestige:60 },
          cost:{ gold:20, prestige:20, piety:60 } },
        estate:{ requires:{ plots:5, wealth:300, prestige:150 }, cost:{ gold:180, prestige:50, piety:0 } }
      } }
    },
    inheritance:{ 2:'kept', 3:'kept' },
    freedom:{ routes:{
      freedom_contract:{ name:'Buy freedom by written contract',
        text:'Agree on a price before witnesses and pay it in parts. Your household is free when the last part is paid.' },
      freed_client:{ name:'Go free as a client' },
      masters_gift:{},
      masters_will:{ name:'Be freed when your owner dies' },
      purchase:{},
      manumission:{},
      old_custom:{},
      flight:{}
    } }
  }
};

(function () {
  'use strict';
  var mine = FBDATA.risePaths_islamic;
  function join(id, from, keys) {
    keys.forEach(function (key) { mine[id][key] = JSON.parse(JSON.stringify(mine[from][key])); });
  }
  Object.keys(mine).forEach(function (id) {
    if (id.indexOf('islamic_turkic_') === 0) join(id, 'islamic_schools', ['steps', 'inheritance', 'freedom']);
  });
  join('arab_kindred', 'islamic_kin', ['steps', 'inheritance', 'followers', 'herds']);
  delete mine.arab_kindred.steps[2].routes.land_grant;

  Object.keys(mine).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.risePaths, id))
      throw new Error('Duplicate rise path: ' + id);
    FBDATA.risePaths[id] = mine[id];
  });
  Object.assign(FBDATA.techImpactReviews.features, {
    rise_islamic:{ mode:'none', rationale:'Rank, patronage, learning, endowments and grants in the Islamic world are social and political matters. No discovery grants or blocks a step. Careers, enterprises, land, herds and offices that a route asks for keep their own technology gates.' }
  });
})();
