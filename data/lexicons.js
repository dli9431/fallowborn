/* =========================================================================
   Fallowborn: LEXICONS
   =========================================================================
   One place for the words that name political concepts, so the same county
   can read as a fief or a province and a new period changes words through
   data. js/lexicon.js resolves every lookup.

   Layers, from least to most specific:
     base         today's shared vocabulary; every term must exist here
     eras         FBDATA.eras id (the campaign's stamped era)
     governments  FBDATA.governmentForms id (the viewer's own realm or immediate liege)
     faiths       FBDATA.religions id; a faith inherits its ancestors'
                  entries (nicene reads christian), nearest first
     cultures     FBDATA.cultures id
   A more specific layer overrides a less specific one: culture, then faith,
   then government, then era, then base.

   Each entry may hold:
     terms: termId -> { one, other, title? } noun forms. one is the singular,
       other the plural, title the capitalized standalone label (defaults to
       one with its first letter capitalized). An optional f object holds the
       same forms for a female viewer when the word changes with sex.
       Running text reaches a term with {term:id}, {term:id.other} or
       {term:id.title}; {Term:...} capitalizes the first letter.
     rank: { m:[8], f:[8] } the station ladder labels, tiers 0 to 7.
     labels: kind -> id -> field path -> English. Display relabels for
       structured data text (FB.dataText). The unitRole kind names a unit
       role (FB.unitClassRole) and relabels that role's default class.

   Only display text lives here. Ids, mechanics and saved records never
   change with the lexicon.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.lexicons = {
  base:{
    terms:{
      vassal:{ one:'vassal', other:'vassals' },
      liege:{ one:'liege', other:'lieges' },
      fief:{ one:'fief', other:'fiefs' },
      holding:{ one:'holding', other:'holdings' },
      levy:{ one:'levy', other:'levies' },
      crown_authority:{ one:'crown authority', other:'crown authority',
        title:'Crown Authority' },
      council:{ one:'council', other:'councils' },
      estates:{ one:'estates', other:'estates', title:'Estates' },
      manor:{ one:'manor', other:'manors' },
      serf:{ one:'serf', other:'serfs' },
      knight:{ one:'knight', other:'knights' },
      baron:{ one:'baron', other:'barons' },
      county:{ one:'county', other:'counties' },
      duchy:{ one:'duchy', other:'duchies' },
      kingdom:{ one:'kingdom', other:'kingdoms' },
      empire:{ one:'empire', other:'empires' },
      duke:{ one:'duke', other:'dukes' },
      duchess:{ one:'duchess', other:'duchesses' },
      king:{ one:'king', other:'kings' },
      queen:{ one:'queen', other:'queens' },
      emperor:{ one:'emperor', other:'emperors' },
      empress:{ one:'empress', other:'empresses' },
      deity:{ one:'God', other:'God' },
      cleric:{ one:'priest', other:'priests' },
      temple:{ one:'church', other:'churches' },
      faith_head:{ one:'Pope', other:'Pope' },
      monastic:{ one:'monk', other:'monks', f:{ one:'nun', other:'nuns' } },
      abbot:{ one:'abbot', other:'abbots', f:{ one:'abbess', other:'abbesses' } },
      alehouse:{ one:'ale-house', other:'ale-houses' },
      almoner:{ one:'almoner', other:'almoners', title:'Almoner' },
      altar:{ one:'altar', other:'altars' },
      bailiff:{ one:'bailiff', other:'bailiffs', title:'Bailiff' },
      barony:{ one:'barony', other:'baronies' },
      bishop:{ one:'bishop', other:'bishops', title:'Bishop' },
      boon_day:{ one:'boon-day', other:'boon-days' },
      chamberlain:{ one:'chamberlain', other:'chamberlains', title:'Chamberlain' },
      chapel:{ one:'chapel', other:'chapels' },
      clergy:{ one:'clergy', other:'clergy', title:'Clergy' },
      constable:{ one:'constable', other:'constables', title:'Constable' },
      count:{ one:'count', other:'counts', title:'Count' },
      demesne:{ one:'demesne', other:'demesnes' },
      enfeoffment:{ one:'enfeoffment', other:'enfeoffments' },
      exchequer:{ one:'exchequer', other:'exchequers', title:'Exchequer' },
      farm_sow:{ one:'sow', other:'sows' },
      freehold:{ one:'freehold', other:'freeholds' },
      freeholder:{ one:'freeholder', other:'freeholders', title:'Freeholder' },
      furlong:{ one:'furlong', other:'furlongs' },
      gentry:{ one:'gentry', other:'gentry' },
      guild:{ one:'guild', other:'guilds', title:'Guild' },
      guildsman:{ one:'guildsman', other:'guildsmen' },
      herald:{ one:'herald', other:'heralds' },
      heraldic_arms:{ one:'arms', other:'arms' },
      hospitality_drink:{ one:'wine', other:'wines' },
      hunt_quarry:{ one:'boar', other:'boars' },
      joust:{ one:'joust', other:'jousts' },
      marshal:{ one:'marshal', other:'marshals' },
      minor_coin:{ one:'penny', other:'pennies' },
      moot:{ one:'moot', other:'moots' },
      parish:{ one:'parish', other:'parishes' },
      pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
      pilgrimage:{ one:'pilgrimage', other:'pilgrimages', title:'Pilgrimage' },
      plough:{ one:'plough', other:'ploughs' },
      plow:{ one:'plow', other:'plows' },
      prior:{ one:'prior', other:'priors' },
      pulpit:{ one:'pulpit', other:'pulpits' },
      reeve:{ one:'reeve', other:'reeves', title:'Reeve' },
      sacred_emblem:{ one:'relic', other:'relics' },
      seneschal:{ one:'seneschal', other:'seneschals', title:'Seneschal' },
      sergeant:{ one:'sergeant', other:'sergeants', title:'Sergeant' },
      serjeant:{ one:'serjeant', other:'serjeants' },
      sheriff:{ one:'sheriff', other:'sheriffs' },
      skald:{ one:'skald', other:'skalds' },
      steward:{ one:'steward', other:'stewards' },
      tallage:{ one:'tallage', other:'tallages', title:'Tallage' },
      tithe:{ one:'tithe', other:'tithes', title:'Tithe' },
      tourney:{ one:'tourney', other:'tourneys', title:'Tourney' },
      wedding_livestock:{ one:'pig', other:'pigs' }
    },
    rank:{
      m:['Serf','Freeholder','Gentry','Baron','Count','Duke','King','Emperor'],
      f:['Serf','Freeholder','Gentlewoman','Baroness','Countess','Duchess','Queen','Empress']
    }
  },

  eras:{
    late_antique:{
      terms:{
        vassal:{ one:'subordinate', other:'subordinates' },
        liege:{ one:'patron', other:'patrons' },
        fief:{ one:'allotment', other:'allotments' },
        holding:{ one:'estate', other:'estates' },
        levy:{ one:'muster', other:'musters' },
        crown_authority:{ one:'public authority', other:'public authority', title:'Public Authority' },
        council:{ one:'council', other:'councils' },
        estates:{ one:'assembly', other:'assemblies', title:'Assembly' },
        manor:{ one:'villa estate', other:'villa estates' },
        serf:{ one:'dependent', other:'dependents' },
        knight:{ one:'mounted retainer', other:'mounted retainers' },
        baron:{ one:'decurion', other:'decurions' },
        county:{ one:'civitas', other:'civitates' },
        duchy:{ one:'district', other:'districts' },
        kingdom:{ one:'realm', other:'realms' },
        duke:{ one:'dux', other:'duces' },
        duchess:{ one:'ducissa', other:'ducissae' },
        king:{ one:'rex', other:'reges' },
        queen:{ one:'regina', other:'reginae' },
        empire:{ one:'empire', other:'empires' },
        emperor:{ one:'augustus', other:'augusti' },
        empress:{ one:'augusta', other:'augustae' },
        alehouse:{ one:'tavern', other:'taverns' },
        almoner:{ one:'almsgiver', other:'almsgivers', title:'Almsgiver' },
        bailiff:{ one:'procurator', other:'procuratores', title:'Procurator' },
        barony:{ one:'curial estate', other:'curial estates' },
        bishop:{ one:'bishop', other:'bishops', title:'Bishop' },
        boon_day:{ one:'service day', other:'service days' },
        chamberlain:{ one:'cubicularius', other:'cubicularii', title:'Cubicularius' },
        chapel:{ one:'oratory', other:'oratories' },
        constable:{ one:'tribune', other:'tribunes', title:'Tribune' },
        count:{ one:'comes', other:'comites', title:'Comes' },
        demesne:{ one:'home estate', other:'home estates' },
        enfeoffment:{ one:'land grant', other:'land grants' },
        exchequer:{ one:'treasury', other:'treasuries', title:'Treasury' },
        freehold:{ one:'smallholding', other:'smallholdings' },
        freeholder:{ one:'free citizen', other:'free citizens', title:'Free Citizen' },
        furlong:{ one:'stade', other:'stades' },
        gentry:{ one:'curiales', other:'curiales', title:'Curiales' },
        guild:{ one:'collegium', other:'collegia', title:'Collegium' },
        guildsman:{ one:'collegiatus', other:'collegiati' },
        herald:{ one:'crier', other:'criers' },
        heraldic_arms:{ one:'emblems', other:'emblems' },
        joust:{ one:'mounted contest', other:'mounted contests' },
        marshal:{ one:'magister', other:'magistri' },
        minor_coin:{ one:'nummus', other:'nummi' },
        moot:{ one:'assembly', other:'assemblies' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        plough:{ one:'ard', other:'ards' },
        plow:{ one:'ard', other:'ards' },
        prior:{ one:'elder', other:'elders' },
        reeve:{ one:'headman', other:'headmen', title:'Headman' },
        seneschal:{ one:'domesticus', other:'domestici', title:'Domesticus' },
        sergeant:{ one:'optio', other:'optiones', title:'Optio' },
        serjeant:{ one:'optio', other:'optiones' },
        sheriff:{ one:'magistrate', other:'magistrates' },
        skald:{ one:'bard', other:'bards' },
        steward:{ one:'vilicus', other:'vilici' },
        tallage:{ one:'surtax', other:'surtaxes', title:'Surtax' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        tourney:{ one:'mounted contest', other:'mounted contests', title:'Mounted Contest' }
      },
      rank:{
        m:['Dependent','Free Citizen','Curialis','Decurion','Comes','Dux','Rex','Augustus'],
        f:['Dependent','Free Citizen','Curialis','Decurion','Comitissa','Ducissa','Regina','Augusta']
      },
      labels:{
        career:{
          soldier:{
            name:'Federate service',
            'ranks.apprentice':'New recruit',
            'ranks.journeyman':'Federate soldier',
            'ranks.master':'Veteran of the host',
            desc:'Drill, guard duty, and paid service in a federate host.'
          }
        },
        unitRole:{
          levy_infantry:{ name:'Local militia' },
          missile:{ name:'Bowmen' },
          cavalry:{ name:'Mounted retainers' },
          household:{ name:'Bucellarii' },
          mercenary:{ name:'Contracted bands' },
          polearm:{ name:'Spearmen' }
        },
        item:{
          nasal_helm:{ name:'Iron helmet', desc:'An iron helmet for a soldier on campaign.' },
          padded_jack:{ name:'Padded tunic', desc:'A thick padded tunic worn beneath arms.' },
          broad_sword:{ name:'Spatha', desc:'A long straight sword carried by foot and mounted soldiers.' },
          mail_hauberk:{ name:'Mail shirt', desc:'Linked iron rings guard the body without fixing it in place.' },
          old_grammar:{ name:'Latin grammar', desc:'A worn grammar for the language of records and learned correspondence.' },
          book_of_hours:{ name:'Prayer codex', desc:'A household collection of prayers copied onto parchment.' }
        },
        holding:{
          common_rights:{ name:'Communal grazing rights' },
          hearth_garden:{ name:'Household plot' },
          house_shrine:{ name:'Household oratory' },
          letters:{ name:'Household letters' },
          press:{ name:'Oil press' },
          good_mail:{ name:'Mail shirt' },
          warhorse:{ name:'Riding horse' }
        }
      }
    },
    /* early_medieval spans 650 to 999 and so holds the 867 start, whose
       English must read exactly as today. Each word below is therefore the
       base word, recorded as the reviewed choice for readers of that span;
       an earlier word for 711 or 800 needs a layer below the era. */
    early_medieval:{
      terms:{
        vassal:{ one:'vassal', other:'vassals' },
        liege:{ one:'liege', other:'lieges' },
        fief:{ one:'fief', other:'fiefs' },
        holding:{ one:'holding', other:'holdings' },
        levy:{ one:'levy', other:'levies' },
        crown_authority:{ one:'crown authority', other:'crown authority',
          title:'Crown Authority' },
        council:{ one:'council', other:'councils' },
        estates:{ one:'estates', other:'estates', title:'Estates' },
        manor:{ one:'manor', other:'manors' },
        serf:{ one:'serf', other:'serfs' },
        knight:{ one:'knight', other:'knights' },
        baron:{ one:'baron', other:'barons' },
        county:{ one:'county', other:'counties' },
        duchy:{ one:'duchy', other:'duchies' },
        kingdom:{ one:'kingdom', other:'kingdoms' },
        empire:{ one:'empire', other:'empires' },
        duke:{ one:'duke', other:'dukes' },
        duchess:{ one:'duchess', other:'duchesses' },
        king:{ one:'king', other:'kings' },
        queen:{ one:'queen', other:'queens' },
        emperor:{ one:'emperor', other:'emperors' },
        empress:{ one:'empress', other:'empresses' },
        alehouse:{ one:'ale-house', other:'ale-houses' },
        almoner:{ one:'almoner', other:'almoners', title:'Almoner' },
        bailiff:{ one:'bailiff', other:'bailiffs', title:'Bailiff' },
        barony:{ one:'barony', other:'baronies' },
        bishop:{ one:'bishop', other:'bishops', title:'Bishop' },
        boon_day:{ one:'boon-day', other:'boon-days' },
        chamberlain:{ one:'chamberlain', other:'chamberlains', title:'Chamberlain' },
        chapel:{ one:'chapel', other:'chapels' },
        constable:{ one:'constable', other:'constables', title:'Constable' },
        count:{ one:'count', other:'counts', title:'Count' },
        demesne:{ one:'demesne', other:'demesnes' },
        enfeoffment:{ one:'enfeoffment', other:'enfeoffments' },
        exchequer:{ one:'exchequer', other:'exchequers', title:'Exchequer' },
        freehold:{ one:'freehold', other:'freeholds' },
        freeholder:{ one:'freeholder', other:'freeholders', title:'Freeholder' },
        furlong:{ one:'furlong', other:'furlongs' },
        gentry:{ one:'gentry', other:'gentry' },
        guild:{ one:'guild', other:'guilds', title:'Guild' },
        guildsman:{ one:'guildsman', other:'guildsmen' },
        herald:{ one:'herald', other:'heralds' },
        heraldic_arms:{ one:'arms', other:'arms' },
        joust:{ one:'joust', other:'jousts' },
        marshal:{ one:'marshal', other:'marshals' },
        minor_coin:{ one:'penny', other:'pennies' },
        moot:{ one:'moot', other:'moots' },
        parish:{ one:'parish', other:'parishes' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        plough:{ one:'plough', other:'ploughs' },
        plow:{ one:'plow', other:'plows' },
        prior:{ one:'prior', other:'priors' },
        reeve:{ one:'reeve', other:'reeves', title:'Reeve' },
        seneschal:{ one:'seneschal', other:'seneschals', title:'Seneschal' },
        sergeant:{ one:'sergeant', other:'sergeants', title:'Sergeant' },
        serjeant:{ one:'serjeant', other:'serjeants' },
        sheriff:{ one:'sheriff', other:'sheriffs' },
        skald:{ one:'skald', other:'skalds' },
        steward:{ one:'steward', other:'stewards' },
        tallage:{ one:'tallage', other:'tallages', title:'Tallage' },
        tithe:{ one:'tithe', other:'tithes', title:'Tithe' },
        tourney:{ one:'tourney', other:'tourneys', title:'Tourney' }
      }
    }
  },

  governments:{
    aristocratic_monarchy:{ rank:{
      m:['Dependent','Free Household','Officer','Court Notable','Provincial Governor','Senior Officer','King','King of Kings'],
      f:['Dependent','Free Household','Officer','Court Notable','Provincial Governor','Senior Officer','Queen','Queen of Queens']
    }, terms:{ vassal:{one:'client',other:'clients'}, fief:{one:'jurisdiction',other:'jurisdictions'},
      duchy:{one:'province',other:'provinces'}, council:{one:'magnate court',other:'magnate courts'} } },
    mobile_confederation:{ institutionalRanks:true, rank:{
      m:['Dependent','Householder','Trusted follower','Member principal','Coalition leader','Coalition leader','Coalition leader','Coalition leader'],
      f:['Dependent','Householder','Trusted follower','Member principal','Coalition leader','Coalition leader','Coalition leader','Coalition leader']
    }, terms:{council:{one:'member council',other:'member councils'},vassal:{one:'member following',other:'member followings'},
      kingdom:{one:'coalition',other:'coalitions'},empire:{one:'confederation',other:'confederations'}} },
    ecclesiastical_principality:{ institutionalRanks:true, rank:{
      m:['Dependent','Free Householder','Skilled Servant','Local Notable','Senior Servant','Senior Servant','Senior Servant','Senior Servant'],
      f:['Dependent','Free Householder','Skilled Servant','Local Notable','Senior Servant','Senior Servant','Senior Servant','Senior Servant']
    }, terms:{ council:{ one:'chapter',other:'chapters' },vassal:{ one:'temporal officer',other:'temporal officers' },
      fief:{ one:'temporal jurisdiction',other:'temporal jurisdictions' },duchy:{ one:'ecclesiastical lordship',other:'ecclesiastical lordships' },
      kingdom:{ one:'ecclesiastical principality',other:'ecclesiastical principalities' },empire:{ one:'ecclesiastical dominion',other:'ecclesiastical dominions' } } },
    city_republic:{ institutionalRanks:true, rank:{
      m:['Dependent','Citizen','Professional','Civic Notable','Senior Citizen','Senior Citizen','Senior Citizen','Senior Citizen'],
      f:['Dependent','Citizen','Professional','Civic Notable','Senior Citizen','Senior Citizen','Senior Citizen','Senior Citizen']
    }, terms:{ council:{ one:'civic council', other:'civic councils' }, estates:{ one:'civic interest', other:'civic interests' },
      vassal:{ one:'public officer', other:'public officers' }, fief:{ one:'public jurisdiction', other:'public jurisdictions' },
      duchy:{ one:'city polity', other:'city polities' }, kingdom:{ one:'civic polity', other:'civic polities' }, empire:{ one:'civic union', other:'civic unions' } } },
    assembly_polity:{ institutionalRanks:true, rank:{
      m:['Dependent','Householder','Trusted neighbor','Local servant','Senior householder','Senior householder','Senior householder','Senior householder'],
      f:['Dependent','Householder','Trusted neighbor','Local servant','Senior householder','Senior householder','Senior householder','Senior householder']
    }, terms:{ council:{ one:'local council', other:'local councils' },
      estates:{ one:'represented interest', other:'represented interests' },
      kingdom:{ one:'community', other:'communities' }, empire:{ one:'federation', other:'federations' } } },
    administrative_monarchy:{ rank:{
      m:['Dependent','Free Household','Clerk','Court Notable','Provincial Officer','Senior Officer','Sovereign','Imperial Sovereign'],
      f:['Dependent','Free Household','Clerk','Court Notable','Provincial Officer','Senior Officer','Sovereign','Imperial Sovereign']
    }, terms:{
      vassal:{ one:'subordinate', other:'subordinates' },
      fief:{ one:'jurisdiction', other:'jurisdictions' },
      duchy:{ one:'province', other:'provinces' }
    } },
    roman_civic:{ rank:{
      m:['Dependent','Free Citizen','Curialis','Decurion','Comes','Magister militum','Patrician','Augustus'],
      f:['Dependent','Free Citizen','Curialis','Decurion','Comitissa','Magistra militum','Patrician','Augusta']
    }, terms:{
      duchy:{ one:'province', other:'provinces' },
      kingdom:{ one:'diocese', other:'dioceses' },
      empire:{ one:'prefecture', other:'prefectures' }
    } },
    federate_polity:{ rank:{
      m:['Dependent','Free Citizen','Host Notable','Veteran','Comes','Dux','Rex','Augustus'],
      f:['Dependent','Free Citizen','Host Notable','Veteran','Comitissa','Ducissa','Regina','Augusta']
    } },
    regnum:{ terms:{ kingdom:{ one:'kingdom', other:'kingdoms' } } },
    elective_monarchy:{ terms:{ kingdom:{ one:'elective crown', other:'elective crowns' },
      vassal:{ one:'dependent ruler', other:'dependent rulers' } } },
    lineage_kingship:{ rank:{
      m:['Dependent','Free Householder','Notable','Local Elder','Local King','Regional King','King','Overking'],
      f:['Dependent','Free Householder','Notable','Local Elder','Local Queen','Regional Queen','Queen','Overqueen']
    }, terms:{ vassal:{ one:'dependent ruler', other:'dependent rulers' }, kingdom:{ one:'kingship', other:'kingships' } } }
  },

  faiths:{
    /* germanic_pagan descends from pagan, so it repeats the late antique
       ladder to keep it ahead of the pagan entry. */
    germanic_pagan:{
      rank:{
        m:['Dependent','Free Citizen','Curialis','Decurion','Comes','Dux','Rex','Augustus'],
        f:['Dependent','Free Citizen','Curialis','Decurion','Comitissa','Ducissa','Regina','Augusta']
      }
    },
    berber_traditional:{
      rank:{
        m:['Dependent','Free Citizen','Notable','Elder','Comes','Dux','Rex','Augustus'],
        f:['Dependent','Free Citizen','Notable','Elder','Comitissa','Ducissa','Regina','Augusta']
      }
    },
    muslim:{
      rank:{
        m:['Fellah','Freeman','Sayyid','Sheikh','Emir','Grand Emir','Sultan','Great Sultan'],
        f:['Fellaha','Freewoman','Sayyida','Sheikha','Emira','Grand Emira','Sultana','Great Sultana']
      }
    },
    pagan:{
      rank:{
        m:['Thrall','Karl','Huscarl','Hersir','Jarl','High Chief','King','High King'],
        f:['Thrall','Karl','Shieldmaiden','Lady','Jarl','High Chief','Queen','High Queen']
      }
    },
    zoroastrian:{
      rank:{
        m:['Bondman','Freeman','Dehqan','Azat','Marzban','Satrap','Shah','Shahanshah'],
        f:['Bondwoman','Freewoman','Dehqan','Azat','Marzban','Satrap','Banbishn','Banbishnan Banbishn']
      }
    },
    jewish:{
      rank:{
        m:['Serf','Freeholder','Gentry','Elder','Bek','Great Bek','Khagan','Khagan'],
        f:['Serf','Freeholder','Gentlewoman','Elder','Begum','Great Begum','Khatun','Khatun']
      }
    }
  },

  cultures:{}
};
