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
     cultures     FBDATA.cultures id; a culture inherits its ancestors'
                  entries, nearest first
   A more specific layer overrides a less specific one: culture, then faith,
   then government, then era, then base.

   Each entry may hold:
     terms: termId -> { one, other, title? } noun forms. one is the singular,
       other the plural, title the capitalized standalone label (defaults to
       one with its first letter capitalized). An optional f object holds the
       same forms for a female viewer when the word changes with sex.
       Running text reaches a term with {term:id}, {term:id.other} or
       {term:id.title}; {Term:...} capitalizes the first letter.
     rank: { m:[8], f:[8] } the station ladder labels, tiers 0 to 7. On a
       culture, rank.faiths may list faith ids; the labels then name only
       people of those faiths and their branches.
     rulerTitles (cultures only): era id -> { m:[4], f:[4], notFaiths? }, the
       titles of landed rulers of ranks 4 to 7 in that era. They come before
       every rank ladder except a government's institutionalRanks. notFaiths
       lists faiths whose people keep their own titles.
     labels: kind -> id -> field path -> English. Display relabels for
       structured data text (FB.dataText). The unitRole kind names a unit
       role (FB.unitClassRole) and relabels that role's default class.

   Beside the layers, offices holds the title of an office that the ruler of
   one realm holds, such as Caliph: realm id -> { title, faiths? }. An office
   comes before every rank title.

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
        plough:{ one:'scratch plough', other:'scratch ploughs' },
        plow:{ one:'scratch plow', other:'scratch plows' },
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
        },
        tournament_tracks:{
          melee:{ name:'Mock battle' }
        },
        /* Whole sentences and titles the games screens replace by period. */
        tournament_text:{
          journey:{ name:'Journey to the games' },
          elite_entry:{ name:'Elite entry requires Curialis rank, or Soldiering training, Martial 8 and an open victory or 40 Standing with this host.' }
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

  /* Government words name lords, councils, courts and dues where the form
     names them differently. territorial and regnum add nothing, so 867 and
     1066 realms of those forms read the base words. A term whose indefinite
     article appears in event text (baron, county, herald, king, manor, serf,
     tourney, freehold) keeps a consonant-initial word in every form. */
  governments:{
    aristocratic_monarchy:{ rank:{
      m:['Dependent','Free Household','Officer','Court Notable','Provincial Governor','Senior Officer','King','King of Kings'],
      f:['Dependent','Free Household','Officer','Court Notable','Provincial Governor','Senior Officer','Queen','Queen of Queens']
    }, terms:{ vassal:{one:'client',other:'clients'}, fief:{one:'jurisdiction',other:'jurisdictions'},
      duchy:{one:'province',other:'provinces'}, council:{one:'magnate court',other:'magnate courts'},
      liege:{ one:'patron', other:'patrons' }, holding:{ one:'domain', other:'domains' },
      levy:{ one:'retinue call-up', other:'retinue call-ups' },
      crown_authority:{ one:'court authority', other:'court authority', title:'Court Authority' },
      estates:{ one:'magnates', other:'magnates', title:'Magnates' },
      manor:{ one:'country seat', other:'country seats' }, serf:{ one:'tied peasant', other:'tied peasants' },
      knight:{ one:'mounted noble', other:'mounted nobles' }, baron:{ one:'magnate', other:'magnates' },
      county:{ one:'district', other:'districts' },
      duke:{ one:'provincial governor', other:'provincial governors' },
      duchess:{ one:'provincial governor', other:'provincial governors' },
      emperor:{ one:'king of kings', other:'kings of kings' },
      empress:{ one:'queen of queens', other:'queens of queens' },
      bailiff:{ one:'agent', other:'agents', title:'Agent' },
      barony:{ one:'magnate domain', other:'magnate domains' },
      constable:{ one:'army commander', other:'army commanders', title:'Army Commander' },
      count:{ one:'provincial governor', other:'provincial governors', title:'Provincial Governor' },
      demesne:{ one:'home domain', other:'home domains' },
      enfeoffment:{ one:'grant of jurisdiction', other:'grants of jurisdiction' },
      exchequer:{ one:'court treasury', other:'court treasuries', title:'Court Treasury' },
      freeholder:{ one:'free householder', other:'free householders', title:'Free Householder' },
      gentry:{ one:'court notables', other:'court notables', title:'Court Notables' },
      herald:{ one:'court messenger', other:'court messengers' },
      heraldic_arms:{ one:'house emblems', other:'house emblems' },
      joust:{ one:'mounted contest', other:'mounted contests' },
      marshal:{ one:'court commander', other:'court commanders' },
      minor_coin:{ one:'copper coin', other:'copper coins' },
      moot:{ one:'court assembly', other:'court assemblies' },
      reeve:{ one:'village steward', other:'village stewards', title:'Village Steward' },
      seneschal:{ one:'court steward', other:'court stewards', title:'Court Steward' },
      sergeant:{ one:'drill master', other:'drill masters', title:'Drill Master' },
      serjeant:{ one:'drill master', other:'drill masters' },
      sheriff:{ one:'district governor', other:'district governors' },
      steward:{ one:'estate manager', other:'estate managers' },
      tallage:{ one:'emergency tax', other:'emergency taxes', title:'Emergency Tax' },
      tourney:{ one:'mounted contest', other:'mounted contests', title:'Mounted Contest' } } },
    mobile_confederation:{ institutionalRanks:true, rank:{
      m:['Dependent','Householder','Trusted follower','Member principal','Coalition leader','Coalition leader','Coalition leader','Coalition leader'],
      f:['Dependent','Householder','Trusted follower','Member principal','Coalition leader','Coalition leader','Coalition leader','Coalition leader']
    }, terms:{council:{one:'member council',other:'member councils'},vassal:{one:'member following',other:'member followings'},
      kingdom:{one:'coalition',other:'coalitions'},empire:{one:'confederation',other:'confederations'},
      liege:{ one:'coalition leader', other:'coalition leaders' }, holding:{ one:'grazing right', other:'grazing rights' },
      levy:{ one:'war summons', other:'war summonses' },
      crown_authority:{ one:'coalition authority', other:'coalition authority', title:'Coalition Authority' },
      estates:{ one:'member assembly', other:'member assemblies', title:'Member Assembly' },
      manor:{ one:'camp', other:'camps' }, serf:{ one:'bound herder', other:'bound herders' },
      knight:{ one:'mounted warrior', other:'mounted warriors' },
      baron:{ one:'member principal', other:'member principals' },
      county:{ one:'grazing ground', other:'grazing grounds' },
      duke:{ one:'senior principal', other:'senior principals' },
      duchess:{ one:'senior principal', other:'senior principals' },
      king:{ one:'khan', other:'khans' }, queen:{ one:'khatun', other:'khatuns' },
      emperor:{ one:'great khan', other:'great khans' }, empress:{ one:'great khatun', other:'great khatuns' },
      almoner:{ one:'gift-giver', other:'gift-givers', title:'Gift-giver' },
      barony:{ one:'member territory', other:'member territories' },
      chamberlain:{ one:'tent keeper', other:'tent keepers', title:'Tent Keeper' },
      constable:{ one:'war leader', other:'war leaders', title:'War Leader' },
      count:{ one:'coalition leader', other:'coalition leaders', title:'Coalition Leader' },
      demesne:{ one:'home pasture', other:'home pastures' },
      exchequer:{ one:'common store', other:'common stores', title:'Common Store' },
      freehold:{ one:'free pasture', other:'free pastures' },
      freeholder:{ one:'householder', other:'householders', title:'Householder' },
      furlong:{ one:'grazing stretch', other:'grazing stretches' },
      gentry:{ one:'trusted followers', other:'trusted followers', title:'Trusted Followers' },
      guild:{ one:'trader company', other:'trader companies', title:'Trader Company' },
      guildsman:{ one:'company trader', other:'company traders' },
      herald:{ one:'camp messenger', other:'camp messengers' },
      heraldic_arms:{ one:'tamgas', other:'tamgas' },
      joust:{ one:'riding contest', other:'riding contests' },
      marshal:{ one:'war chief', other:'war chiefs' },
      moot:{ one:'gathering', other:'gatherings' },
      parish:{ one:'camp circle', other:'camp circles' },
      reeve:{ one:'camp elder', other:'camp elders', title:'Camp Elder' },
      sergeant:{ one:'rider captain', other:'rider captains', title:'Rider Captain' },
      serjeant:{ one:'rider captain', other:'rider captains' },
      sheriff:{ one:'camp judge', other:'camp judges' },
      steward:{ one:'herd steward', other:'herd stewards' },
      tallage:{ one:'war contribution', other:'war contributions', title:'War Contribution' },
      tourney:{ one:'riding contest', other:'riding contests', title:'Riding Contest' }} },
    ecclesiastical_principality:{ institutionalRanks:true, rank:{
      m:['Dependent','Free Householder','Skilled Servant','Local Notable','Senior Servant','Senior Servant','Senior Servant','Senior Servant'],
      f:['Dependent','Free Householder','Skilled Servant','Local Notable','Senior Servant','Senior Servant','Senior Servant','Senior Servant']
    }, terms:{ council:{ one:'chapter',other:'chapters' },vassal:{ one:'temporal officer',other:'temporal officers' },
      fief:{ one:'temporal jurisdiction',other:'temporal jurisdictions' },duchy:{ one:'ecclesiastical lordship',other:'ecclesiastical lordships' },
      kingdom:{ one:'ecclesiastical principality',other:'ecclesiastical principalities' },empire:{ one:'ecclesiastical dominion',other:'ecclesiastical dominions' },
      liege:{ one:'prelate', other:'prelates' }, holding:{ one:'benefice', other:'benefices' },
      levy:{ one:'church muster', other:'church musters' },
      crown_authority:{ one:'church authority', other:'church authority', title:'Church Authority' },
      estates:{ one:'church orders', other:'church orders', title:'Church Orders' },
      manor:{ one:'church grange', other:'church granges' },
      serf:{ one:'church dependent', other:'church dependents' },
      knight:{ one:'armed retainer', other:'armed retainers' },
      baron:{ one:'church advocate', other:'church advocates' },
      county:{ one:'deanery', other:'deaneries' },
      duke:{ one:'ecclesiastical lord', other:'ecclesiastical lords' },
      duchess:{ one:'ecclesiastical lady', other:'ecclesiastical ladies' },
      king:{ one:'prince-bishop', other:'prince-bishops' },
      queen:{ one:'princess-abbess', other:'princess-abbesses' },
      bailiff:{ one:'advocate', other:'advocates', title:'Advocate' },
      barony:{ one:'advocacy', other:'advocacies' },
      boon_day:{ one:'church labor day', other:'church labor days' },
      chamberlain:{ one:'camerarius', other:'camerarii', title:'Camerarius' },
      count:{ one:'senior servant', other:'senior servants', title:'Senior Servant' },
      demesne:{ one:'church estate', other:'church estates' },
      enfeoffment:{ one:'benefice grant', other:'benefice grants' },
      exchequer:{ one:'chapter treasury', other:'chapter treasuries', title:'Chapter Treasury' },
      freeholder:{ one:'free householder', other:'free householders', title:'Free Householder' },
      gentry:{ one:'skilled servants', other:'skilled servants', title:'Skilled Servants' },
      guild:{ one:'confraternity', other:'confraternities', title:'Confraternity' },
      guildsman:{ one:'confrater', other:'confratres' },
      heraldic_arms:{ one:'seals', other:'seals' },
      moot:{ one:'chapter session', other:'chapter sessions' },
      reeve:{ one:'grange master', other:'grange masters', title:'Grange Master' },
      seneschal:{ one:'provost', other:'provosts', title:'Provost' },
      sheriff:{ one:'church magistrate', other:'church magistrates' },
      steward:{ one:'church steward', other:'church stewards' },
      tallage:{ one:'special subsidy', other:'special subsidies', title:'Special Subsidy' } } },
    city_republic:{ institutionalRanks:true, rank:{
      m:['Dependent','Citizen','Professional','Civic Notable','Senior Citizen','Senior Citizen','Senior Citizen','Senior Citizen'],
      f:['Dependent','Citizen','Professional','Civic Notable','Senior Citizen','Senior Citizen','Senior Citizen','Senior Citizen']
    }, terms:{ council:{ one:'civic council', other:'civic councils' }, estates:{ one:'civic interest', other:'civic interests' },
      vassal:{ one:'public officer', other:'public officers' }, fief:{ one:'public jurisdiction', other:'public jurisdictions' },
      duchy:{ one:'city polity', other:'city polities' }, kingdom:{ one:'civic polity', other:'civic polities' }, empire:{ one:'civic union', other:'civic unions' },
      liege:{ one:'senior magistrate', other:'senior magistrates' }, holding:{ one:'plot', other:'plots' },
      levy:{ one:'citizen muster', other:'citizen musters' },
      crown_authority:{ one:'civic authority', other:'civic authority', title:'Civic Authority' },
      manor:{ one:'country estate', other:'country estates' },
      serf:{ one:'bonded worker', other:'bonded workers' },
      knight:{ one:'citizen cavalryman', other:'citizen cavalrymen' },
      baron:{ one:'civic notable', other:'civic notables' }, county:{ one:'quarter', other:'quarters' },
      duke:{ one:'senior citizen', other:'senior citizens' }, duchess:{ one:'senior citizen', other:'senior citizens' },
      king:{ one:'chief magistrate', other:'chief magistrates' }, queen:{ one:'chief magistrate', other:'chief magistrates' },
      almoner:{ one:'relief warden', other:'relief wardens', title:'Relief Warden' },
      bailiff:{ one:'city officer', other:'city officers', title:'City Officer' },
      barony:{ one:'civic district', other:'civic districts' },
      boon_day:{ one:'public works day', other:'public works days' },
      chamberlain:{ one:'civic treasurer', other:'civic treasurers', title:'Civic Treasurer' },
      constable:{ one:'captain of the watch', other:'captains of the watch', title:'Captain of the Watch' },
      count:{ one:'senior citizen', other:'senior citizens', title:'Senior Citizen' },
      demesne:{ one:'public land', other:'public lands' },
      enfeoffment:{ one:'public concession', other:'public concessions' },
      exchequer:{ one:'civic treasury', other:'civic treasuries', title:'Civic Treasury' },
      freehold:{ one:'citizen holding', other:'citizen holdings' },
      freeholder:{ one:'citizen', other:'citizens', title:'Citizen' },
      gentry:{ one:'civic notables', other:'civic notables', title:'Civic Notables' },
      herald:{ one:'town crier', other:'town criers' },
      heraldic_arms:{ one:'civic banners', other:'civic banners' },
      marshal:{ one:'city captain', other:'city captains' },
      minor_coin:{ one:'small coin', other:'small coins' },
      moot:{ one:'civic assembly', other:'civic assemblies' },
      parish:{ one:'neighborhood', other:'neighborhoods' },
      reeve:{ one:'ward officer', other:'ward officers', title:'Ward Officer' },
      seneschal:{ one:'chief secretary', other:'chief secretaries', title:'Chief Secretary' },
      sergeant:{ one:'watch officer', other:'watch officers', title:'Watch Officer' },
      serjeant:{ one:'watch officer', other:'watch officers' },
      sheriff:{ one:'city magistrate', other:'city magistrates' },
      steward:{ one:'civic administrator', other:'civic administrators' },
      tallage:{ one:'forced loan', other:'forced loans', title:'Forced Loan' },
      tourney:{ one:'civic contest', other:'civic contests', title:'Civic Contest' } } },
    assembly_polity:{ institutionalRanks:true, rank:{
      m:['Dependent','Householder','Trusted neighbor','Local servant','Senior householder','Senior householder','Senior householder','Senior householder'],
      f:['Dependent','Householder','Trusted neighbor','Local servant','Senior householder','Senior householder','Senior householder','Senior householder']
    }, terms:{ council:{ one:'local council', other:'local councils' },
      estates:{ one:'represented interest', other:'represented interests' },
      kingdom:{ one:'community', other:'communities' }, empire:{ one:'federation', other:'federations' },
      liege:{ one:'chieftain', other:'chieftains' }, holding:{ one:'farmstead', other:'farmsteads' },
      levy:{ one:'local muster', other:'local musters' },
      crown_authority:{ one:'common authority', other:'common authority', title:'Common Authority' },
      manor:{ one:'great farm', other:'great farms' }, serf:{ one:'bondsman', other:'bondsmen' },
      knight:{ one:'sworn follower', other:'sworn followers' },
      baron:{ one:'local magnate', other:'local magnates' },
      county:{ one:'thing district', other:'thing districts' },
      king:{ one:'senior chieftain', other:'senior chieftains' },
      queen:{ one:'senior chieftain', other:'senior chieftains' },
      bailiff:{ one:'thing officer', other:'thing officers', title:'Thing Officer' },
      boon_day:{ one:'common-work day', other:'common-work days' },
      demesne:{ one:'home farm', other:'home farms' },
      exchequer:{ one:'common chest', other:'common chests', title:'Common Chest' },
      freehold:{ one:'free farm', other:'free farms' },
      freeholder:{ one:'householder', other:'householders', title:'Householder' },
      furlong:{ one:'field length', other:'field lengths' },
      gentry:{ one:'trusted neighbors', other:'trusted neighbors', title:'Trusted Neighbors' },
      guild:{ one:'craft association', other:'craft associations', title:'Craft Association' },
      guildsman:{ one:'association craftsman', other:'association craftsmen' },
      herald:{ one:'thing crier', other:'thing criers' },
      heraldic_arms:{ one:'house marks', other:'house marks' },
      moot:{ one:'thing', other:'things' },
      parish:{ one:'neighborhood', other:'neighborhoods' },
      sheriff:{ one:'lawman', other:'lawmen' },
      tallage:{ one:'common contribution', other:'common contributions', title:'Common Contribution' } } },
    administrative_monarchy:{ rank:{
      m:['Dependent','Free Household','Clerk','Court Notable','Provincial Officer','Senior Officer','Sovereign','Imperial Sovereign'],
      f:['Dependent','Free Household','Clerk','Court Notable','Provincial Officer','Senior Officer','Sovereign','Imperial Sovereign']
    }, terms:{
      vassal:{ one:'subordinate', other:'subordinates' },
      fief:{ one:'jurisdiction', other:'jurisdictions' },
      duchy:{ one:'province', other:'provinces' },
      liege:{ one:'superior', other:'superiors' }, holding:{ one:'assignment', other:'assignments' },
      levy:{ one:'conscription', other:'conscriptions' },
      crown_authority:{ one:'central authority', other:'central authority', title:'Central Authority' },
      estates:{ one:'official bodies', other:'official bodies', title:'Official Bodies' },
      manor:{ one:'service estate', other:'service estates' },
      serf:{ one:'registered peasant', other:'registered peasants' },
      knight:{ one:'cavalry officer', other:'cavalry officers' },
      baron:{ one:'regional officer', other:'regional officers' },
      county:{ one:'circuit', other:'circuits' },
      duke:{ one:'senior officer', other:'senior officers' },
      duchess:{ one:'senior officer', other:'senior officers' },
      king:{ one:'sovereign', other:'sovereigns' }, queen:{ one:'sovereign', other:'sovereigns' },
      emperor:{ one:'imperial sovereign', other:'imperial sovereigns' },
      empress:{ one:'imperial sovereign', other:'imperial sovereigns' },
      almoner:{ one:'welfare officer', other:'welfare officers', title:'Welfare Officer' },
      bailiff:{ one:'tax official', other:'tax officials', title:'Tax Official' },
      barony:{ one:'provincial post', other:'provincial posts' },
      boon_day:{ one:'labor-service day', other:'labor-service days' },
      chamberlain:{ one:'household minister', other:'household ministers', title:'Household Minister' },
      constable:{ one:'military governor', other:'military governors', title:'Military Governor' },
      count:{ one:'provincial officer', other:'provincial officers', title:'Provincial Officer' },
      demesne:{ one:'state land', other:'state lands' },
      enfeoffment:{ one:'appointment', other:'appointments' },
      exchequer:{ one:'imperial treasury', other:'imperial treasuries', title:'Imperial Treasury' },
      freehold:{ one:'registered holding', other:'registered holdings' },
      freeholder:{ one:'free subject', other:'free subjects', title:'Free Subject' },
      gentry:{ one:'court notables', other:'court notables', title:'Court Notables' },
      guild:{ one:'licensed trade', other:'licensed trades', title:'Licensed Trade' },
      guildsman:{ one:'licensed tradesman', other:'licensed tradesmen' },
      herald:{ one:'court usher', other:'court ushers' },
      heraldic_arms:{ one:'seals', other:'seals' },
      joust:{ one:'cavalry display', other:'cavalry displays' },
      marshal:{ one:'military minister', other:'military ministers' },
      minor_coin:{ one:'copper cash', other:'copper cash' },
      moot:{ one:'court hearing', other:'court hearings' },
      parish:{ one:'subdistrict', other:'subdistricts' },
      reeve:{ one:'village registrar', other:'village registrars', title:'Village Registrar' },
      seneschal:{ one:'chief minister', other:'chief ministers', title:'Chief Minister' },
      sergeant:{ one:'squad leader', other:'squad leaders', title:'Squad Leader' },
      serjeant:{ one:'squad leader', other:'squad leaders' },
      sheriff:{ one:'district magistrate', other:'district magistrates' },
      steward:{ one:'estate overseer', other:'estate overseers' },
      tallage:{ one:'supplementary assessment', other:'supplementary assessments',
        title:'Supplementary Assessment' },
      tourney:{ one:'cavalry review', other:'cavalry reviews', title:'Cavalry Review' }
    } },
    roman_civic:{ rank:{
      m:['Dependent','Free Citizen','Curialis','Decurion','Comes','Magister militum','Patrician','Augustus'],
      f:['Dependent','Free Citizen','Curialis','Decurion','Comitissa','Magistra militum','Patrician','Augusta']
    }, terms:{
      duchy:{ one:'province', other:'provinces' },
      kingdom:{ one:'diocese', other:'dioceses' },
      empire:{ one:'prefecture', other:'prefectures' },
      estates:{ one:'curia', other:'curiae', title:'Curia' },
      serf:{ one:'dependent', other:'dependents' },
      sheriff:{ one:'defensor', other:'defensores' }
    } },
    federate_polity:{ rank:{
      m:['Dependent','Free Citizen','Host Notable','Veteran','Comes','Dux','Rex','Augustus'],
      f:['Dependent','Free Citizen','Host Notable','Veteran','Comitissa','Ducissa','Regina','Augusta']
    }, terms:{
      liege:{ one:'host leader', other:'host leaders' },
      levy:{ one:'host muster', other:'host musters' },
      estates:{ one:'host assembly', other:'host assemblies', title:'Host Assembly' },
      knight:{ one:'hearth warrior', other:'hearth warriors' },
      baron:{ one:'host notable', other:'host notables' },
      constable:{ one:'host captain', other:'host captains', title:'Host Captain' },
      gentry:{ one:'host notables', other:'host notables', title:'Host Notables' },
      sergeant:{ one:'veteran', other:'veterans', title:'Veteran' },
      serjeant:{ one:'veteran', other:'veterans' },
      steward:{ one:'host quartermaster', other:'host quartermasters' },
      tallage:{ one:'host contribution', other:'host contributions', title:'Host Contribution' }
    } },
    regnum:{ terms:{ kingdom:{ one:'kingdom', other:'kingdoms' } } },
    elective_monarchy:{ terms:{ kingdom:{ one:'elective crown', other:'elective crowns' },
      vassal:{ one:'dependent ruler', other:'dependent rulers' },
      liege:{ one:'overlord', other:'overlords' },
      crown_authority:{ one:'elective authority', other:'elective authority', title:'Elective Authority' },
      estates:{ one:'electors', other:'electors', title:'Electors' },
      king:{ one:'chosen king', other:'chosen kings' }, queen:{ one:'chosen queen', other:'chosen queens' } } },
    lineage_kingship:{ rank:{
      m:['Dependent','Free Householder','Notable','Local Elder','Local King','Regional King','King','Overking'],
      f:['Dependent','Free Householder','Notable','Local Elder','Local Queen','Regional Queen','Queen','Overqueen']
    }, terms:{ vassal:{ one:'dependent ruler', other:'dependent rulers' }, kingdom:{ one:'kingship', other:'kingships' },
      liege:{ one:'overking', other:'overkings' }, holding:{ one:'kin land', other:'kin lands' },
      levy:{ one:'kin muster', other:'kin musters' },
      crown_authority:{ one:'royal authority', other:'royal authority', title:'Royal Authority' },
      estates:{ one:'kin assembly', other:'kin assemblies', title:'Kin Assembly' },
      manor:{ one:'kin steading', other:'kin steadings' }, serf:{ one:'bondsman', other:'bondsmen' },
      knight:{ one:'champion', other:'champions' }, baron:{ one:'local elder', other:'local elders' },
      county:{ one:'territory', other:'territories' },
      duke:{ one:'regional king', other:'regional kings' }, duchess:{ one:'regional queen', other:'regional queens' },
      emperor:{ one:'overking', other:'overkings' }, empress:{ one:'overqueen', other:'overqueens' },
      barony:{ one:'lordship', other:'lordships' },
      count:{ one:'local king', other:'local kings', title:'Local King' },
      demesne:{ one:'royal estate', other:'royal estates' },
      freehold:{ one:'kin farm', other:'kin farms' },
      freeholder:{ one:'free householder', other:'free householders', title:'Free Householder' },
      gentry:{ one:'notables', other:'notables', title:'Notables' },
      moot:{ one:'kin assembly', other:'kin assemblies' },
      reeve:{ one:'kin elder', other:'kin elders', title:'Kin Elder' },
      tallage:{ one:'kin tribute', other:'kin tributes', title:'Kin Tribute' } } }
  },

  faiths:{
    /* Terms below sit on the nearest ancestor that covers the tradition
       (muslim, jewish, samaritan, zoroastrian), so every child faith
       inherits them. Latin Christian words stay in base, so no Christian
       entry is needed. Words after "a" or "A" in event text (pilgrimage,
       sacred_emblem, wedding_livestock) are consonant-initial. faith_head
       and the abbot word for muslim stay on faith properties and base.
       The pagan and jain entries prefer neutral words where the tradition
       has no matching institution. pagan covers every pagan descendant.
       Faiths that dated bookmark sources declare follow the shared ones and
       move to FBDATA.faithLexicons at the end of this file. */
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
    jain:{
      terms:{
        abbot:{ one:'monastic leader', other:'monastic leaders' },
        alehouse:{ one:'marketplace', other:'marketplaces' },
        altar:{ one:'shrine', other:'shrines' },
        chapel:{ one:'temple', other:'temples' },
        clergy:{ one:'monastics', other:'monastics', title:'Monastics' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'buttermilk', other:'buttermilk' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'pilgrimage', other:'pilgrimages', title:'Pilgrimage' },
        prior:{ one:'senior monastic', other:'senior monastics' },
        pulpit:{ one:'teaching seat', other:'teaching seats' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'cow', other:'cows' }
      }
    },
    muslim:{
      terms:{
        alehouse:{ one:'bazaar', other:'bazaars' },
        altar:{ one:'prayer hall', other:'prayer halls' },
        chapel:{ one:'mosque', other:'mosques' },
        clergy:{ one:'ulama', other:'ulama', title:'Ulama' },
        count:{ one:'emir', other:'emirs', title:'Emir' },
        farm_sow:{ one:'ewe', other:'ewes' },
        hospitality_drink:{ one:'sherbet', other:'sherbets' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'quarter', other:'quarters' },
        pilgrim:{ one:'hajj pilgrim', other:'hajj pilgrims', title:'Hajj Pilgrim' },
        pilgrimage:{ one:'hajj', other:'hajjs', title:'Hajj' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'minbar', other:'minbars' },
        sacred_emblem:{ one:'banner', other:'banners' },
        tithe:{ one:'zakat', other:'zakat', title:'Zakat' },
        wedding_livestock:{ one:'lamb', other:'lambs' }
      },
      /* Sheikh is a word of respect for age, learning or leadership. No rank
         uses Sayyid or Sharif, which came to mean descent from the Prophet. */
      rank:{
        m:['Fellah','Freeman','Notable','Sheikh','Emir','Grand Emir','Sultan','Great Sultan'],
        f:['Fellaha','Freewoman','Notable','Sheikha','Emira','Grand Emira','Sultana','Great Sultana']
      }
    },
    /* pagan is the shared ancestor of the Germanic, Norse, Slavic, Baltic,
       Tengri, Amazigh, Harranian and Middle Niger faiths. */
    pagan:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' }
      },
      /* Neutral ranks for pagans whose culture, rise path or nearer faith
         names none of their own. */
      rank:{
        m:['Bondsman','Free Householder','Notable','Chief','Great Chief','High Chief','King','High King'],
        f:['Bondswoman','Free Householder','Notable','Chief','Great Chief','High Chief','Queen','High Queen']
      }
    },
    zoroastrian:{
      terms:{
        abbot:{ one:'mobed', other:'mobeds' },
        altar:{ one:'sacred fire', other:'sacred fires' },
        chapel:{ one:'fire temple', other:'fire temples' },
        clergy:{ one:'mobeds', other:'mobeds', title:'Mobeds' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'devotee', other:'devotees', title:'Devotee' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'fire keeper', other:'fire keepers' },
        pulpit:{ one:'fire temple porch', other:'fire temple porches' },
        sacred_emblem:{ one:'censer', other:'censers' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' }
      },
      rank:{
        m:['Bondman','Freeman','Dehqan','Azat','Marzban','Satrap','Shah','Shahanshah'],
        f:['Bondwoman','Freewoman','Dehqan','Azat','Marzban','Satrap','Banbishn','Banbishnan Banbishn']
      }
    },
    jewish:{
      terms:{
        abbot:{ one:'elder', other:'elders' },
        altar:{ one:'ark', other:'arks' },
        chapel:{ one:'synagogue', other:'synagogues' },
        clergy:{ one:'rabbis', other:'rabbis', title:'Rabbis' },
        farm_sow:{ one:'ewe', other:'ewes' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'festival pilgrim', other:'festival pilgrims', title:'Festival Pilgrim' },
        pilgrimage:{ one:'festival journey', other:'festival journeys', title:'Festival Journey' },
        prior:{ one:'elder', other:'elders' },
        pulpit:{ one:'bimah', other:'bimahs' },
        sacred_emblem:{ one:'scroll', other:'scrolls' },
        tithe:{ one:'maaser', other:'maaser', title:'Maaser' },
        wedding_livestock:{ one:'lamb', other:'lambs' }
      },
      rank:{
        m:['Serf','Freeholder','Gentry','Elder','Bek','Great Bek','Khagan','Khagan'],
        f:['Serf','Freeholder','Gentlewoman','Elder','Begum','Great Begum','Khatun','Khatun']
      }
    },
    samaritan:{
      terms:{
        abbot:{ one:'elder', other:'elders' },
        altar:{ one:'scroll cabinet', other:'scroll cabinets' },
        chapel:{ one:'synagogue', other:'synagogues' },
        clergy:{ one:'community elders', other:'community elders', title:'Community Elders' },
        farm_sow:{ one:'ewe', other:'ewes' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'festival pilgrim', other:'festival pilgrims', title:'Festival Pilgrim' },
        pilgrimage:{ one:'festival journey', other:'festival journeys', title:'Festival Journey' },
        prior:{ one:'elder', other:'elders' },
        pulpit:{ one:'reading platform', other:'reading platforms' },
        sacred_emblem:{ one:'scroll', other:'scrolls' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'lamb', other:'lambs' }
      }
    },

    /* Faiths declared by dated bookmark sources (see FBDATA.faithLexicons
       below). Most are root faiths, so each repeats its ritual words. Animals,
       quarry and drink follow the region. The Middle Niger faiths read their
       ritual words from pagan. */
    insular_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'ale', other:'ale' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'calf', other:'calves' }
      }
    },
    finnic_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'ale', other:'ale' },
        hunt_quarry:{ one:'elk', other:'elk' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'calf', other:'calves' }
      }
    },
    woodland_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'mead', other:'mead' },
        hunt_quarry:{ one:'elk', other:'elk' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'calf', other:'calves' }
      }
    },
    steppe_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'mare', other:'mares' },
        hospitality_drink:{ one:'mare’s milk', other:'mare’s milk' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'foal', other:'foals' }
      }
    },
    caucasian_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'ewe', other:'ewes' },
        hospitality_drink:{ one:'wine', other:'wine' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'lamb', other:'lambs' }
      }
    },
    nile_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'beer', other:'beer' },
        hunt_quarry:{ one:'antelope', other:'antelopes' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'calf', other:'calves' }
      }
    },
    horn_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'beer', other:'beer' },
        hunt_quarry:{ one:'antelope', other:'antelopes' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'goat', other:'goats' }
      }
    },
    arabian_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'ewe', other:'ewes' },
        hospitality_drink:{ one:'milk', other:'milk' },
        hunt_quarry:{ one:'oryx', other:'oryxes' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'lamb', other:'lambs' }
      }
    },
    iranian_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'ewe', other:'ewes' },
        hospitality_drink:{ one:'wine', other:'wine' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'lamb', other:'lambs' }
      }
    },
    sogdian_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'ewe', other:'ewes' },
        hospitality_drink:{ one:'wine', other:'wine' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'lamb', other:'lambs' }
      }
    },
    sahel_traditional_476:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'beer', other:'beer' },
        hunt_quarry:{ one:'antelope', other:'antelopes' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'goat', other:'goats' }
      }
    },
    ghana_local_practice_1066:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'beer', other:'beer' },
        hunt_quarry:{ one:'antelope', other:'antelopes' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'goat', other:'goats' }
      }
    },
    ghana_local_practice_1096:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'beer', other:'beer' },
        hunt_quarry:{ one:'antelope', other:'antelopes' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'goat', other:'goats' }
      }
    },
    sahel_local_practice_1241:{
      terms:{
        abbot:{ one:'ritual keeper', other:'ritual keepers' },
        altar:{ one:'offering place', other:'offering places' },
        chapel:{ one:'shrine', other:'shrines' },
        clergy:{ one:'ritual keepers', other:'ritual keepers', title:'Ritual Keepers' },
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'beer', other:'beer' },
        hunt_quarry:{ one:'antelope', other:'antelopes' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'sacred journey', other:'sacred journeys', title:'Sacred Journey' },
        prior:{ one:'shrine keeper', other:'shrine keepers' },
        pulpit:{ one:'speaking place', other:'speaking places' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'goat', other:'goats' }
      }
    },
    niger_traditional_1066:{
      terms:{
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'beer', other:'beer' },
        hunt_quarry:{ one:'antelope', other:'antelopes' },
        wedding_livestock:{ one:'goat', other:'goats' }
      }
    },
    niger_traditional_1096:{
      terms:{
        faith_head:{ one:'ritual elders', other:'ritual elders', title:'Ritual Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'beer', other:'beer' },
        hunt_quarry:{ one:'antelope', other:'antelopes' },
        wedding_livestock:{ one:'goat', other:'goats' }
      }
    },
    buddhist_476:{
      terms:{
        abbot:{ one:'abbot', other:'abbots', f:{ one:'abbess', other:'abbesses' } },
        altar:{ one:'shrine', other:'shrines' },
        chapel:{ one:'temple', other:'temples' },
        clergy:{ one:'monastics', other:'monastics', title:'Monastics' },
        faith_head:{ one:'senior monastics', other:'senior monastics', title:'Senior Monastics' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'buttermilk', other:'buttermilk' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'pilgrimage', other:'pilgrimages', title:'Pilgrimage' },
        prior:{ one:'senior monastic', other:'senior monastics' },
        pulpit:{ one:'teaching seat', other:'teaching seats' },
        sacred_emblem:{ one:'Buddha image', other:'Buddha images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'calf', other:'calves' }
      }
    },
    buddhist_711:{
      terms:{
        abbot:{ one:'abbot', other:'abbots', f:{ one:'abbess', other:'abbesses' } },
        altar:{ one:'shrine', other:'shrines' },
        chapel:{ one:'temple', other:'temples' },
        clergy:{ one:'monastics', other:'monastics', title:'Monastics' },
        faith_head:{ one:'senior monastics', other:'senior monastics', title:'Senior Monastics' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'buttermilk', other:'buttermilk' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'pilgrimage', other:'pilgrimages', title:'Pilgrimage' },
        prior:{ one:'senior monastic', other:'senior monastics' },
        pulpit:{ one:'teaching seat', other:'teaching seats' },
        sacred_emblem:{ one:'Buddha image', other:'Buddha images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'calf', other:'calves' }
      }
    },
    brahmanical_476:{
      terms:{
        abbot:{ one:'senior priest', other:'senior priests' },
        alehouse:{ one:'marketplace', other:'marketplaces' },
        altar:{ one:'shrine', other:'shrines' },
        chapel:{ one:'temple', other:'temples' },
        clergy:{ one:'priests', other:'priests', title:'Priests' },
        faith_head:{ one:'temple elders', other:'temple elders', title:'Temple Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'buttermilk', other:'buttermilk' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'pilgrimage', other:'pilgrimages', title:'Pilgrimage' },
        prior:{ one:'temple elder', other:'temple elders' },
        pulpit:{ one:'recitation platform', other:'recitation platforms' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'cow', other:'cows' }
      }
    },
    hindu_711:{
      terms:{
        abbot:{ one:'senior priest', other:'senior priests' },
        alehouse:{ one:'marketplace', other:'marketplaces' },
        altar:{ one:'shrine', other:'shrines' },
        chapel:{ one:'temple', other:'temples' },
        clergy:{ one:'priests', other:'priests', title:'Priests' },
        faith_head:{ one:'temple elders', other:'temple elders', title:'Temple Elders' },
        farm_sow:{ one:'cow', other:'cows' },
        hospitality_drink:{ one:'buttermilk', other:'buttermilk' },
        hunt_quarry:{ one:'stag', other:'stags' },
        parish:{ one:'community', other:'communities' },
        pilgrim:{ one:'pilgrim', other:'pilgrims', title:'Pilgrim' },
        pilgrimage:{ one:'pilgrimage', other:'pilgrimages', title:'Pilgrimage' },
        prior:{ one:'temple elder', other:'temple elders' },
        pulpit:{ one:'recitation platform', other:'recitation platforms' },
        sacred_emblem:{ one:'sacred image', other:'sacred images' },
        tithe:{ one:'offering', other:'offerings', title:'Offering' },
        wedding_livestock:{ one:'cow', other:'cows' }
      }
    }
  },

  cultures:{
    /* Norse people of the old religion. Their rise path (data/rise_norse.js)
       uses the same words for ranks 0 to 3. Christian Norse rulers keep the
       shared titles. */
    norse:{
      rank:{
        faiths:['norse_pagan'],
        m:['Thrall','Karl','Huscarl','Hersir','Jarl','High Chief','King','High King'],
        f:['Thrall','Free Woman','Great Householder','Lady','Jarl','High Chief','Queen','High Queen']
      },
      rulerTitles:{ late_antique:{
        m:['Jarl','High Chief','King','High King'],
        f:['Jarl','High Chief','Queen','High Queen'] } }
    },

    /* Rulers outside the Roman world in late antiquity. Without these rows
       they would carry the era's Latin titles. Peoples whose own courts wrote
       Latin or Greek (Franks, Goths, Vandals, Burgundians, Suebi, Lombards)
       keep those. The four labels name ranks 4 to 7. Muslim rulers keep the
       titles of their faith. */
    abyssinian:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Negus','Great Negus','High Negus','Negusa Nagast'],
      f:['Negist','Great Negist','High Negist','Negista Nagastat'] } } },
    arabic:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Sheikh','Amir','Malik','King of Kings'],
      f:['Sheikha','Amira','Malika','Queen of Queens'] } } },
    armenian:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Nakharar','Ishkhan','Arkay','King of Kings'],
      f:['Tikin','Great Tikin','Taguhi','Queen of Queens'] } } },
    basque:{ rulerTitles:{ late_antique:{
      m:['Jaun','Buruzagi','Errege','High King'],
      f:['Andere','Buruzagi','Erregina','High Queen'] } } },
    berber:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Amghar','Great Amghar','Agellid','Great Agellid'],
      f:['Tamghart','Great Tamghart','Tagellidt','Great Tagellidt'] } } },
    brezhon:{ rulerTitles:{ late_antique:{
      m:['Tywysog','Gwledig','Brenin','High King'],
      f:['Tywysoges','Great Tywysoges','Brenhines','High Queen'] } } },
    english:{ rulerTitles:{ late_antique:{
      m:['Ealdorman','Underking','King','High King'],
      f:['Lady','Underqueen','Queen','High Queen'] } } },
    gaelic:{ rulerTitles:{ late_antique:{
      m:['Rí','Ruirí','Rí Ruirech','Ard Rí'],
      f:['Rígain','Great Rígain','Over-Queen','High Queen'] } } },
    georgian:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Eristavi','Great Eristavi','Mepe','King of Kings'],
      f:['Eristavi','Great Eristavi','Queen','Queen of Queens'] } } },
    nubian:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Ourou','Great Ourou','High Ourou','King of Kings'],
      f:['Lady','Great Lady','Queen','Queen of Queens'] } } },

    /* Cultures declared by dated bookmark sources (see FBDATA.cultureLexicons
       at the end of this file). Child cultures inherit these rows too. */
    alamannic:{ rulerTitles:{ late_antique:{
      m:['Chieftain','Herzog','King','High King'],
      f:['Chieftain','Herzogin','Queen','High Queen'] } } },
    alan_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Aldar','Great Aldar','King','King of Kings'],
      f:['Lady','Great Lady','Queen','Queen of Queens'] } } },
    avar_568:{ rulerTitles:{ late_antique:{
      m:['Tudun','Great Tudun','Khagan','Great Khagan'],
      f:['Lady','Great Lady','Khatun','Great Khatun'] } } },
    bactrian_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Khar','Great Khar','Shah','Shah of Shahs'],
      f:['Lady','Great Lady','Queen','Queen of Queens'] } } },
    central_steppe_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Bek','Yabghu','Khan','Khagan'],
      f:['Lady','Great Lady','Khatun','Great Khatun'] } } },
    dnieper_476:{ rulerTitles:{ late_antique:{
      m:['Zhupan','Voivode','Knyaz','Great Knyaz'],
      f:['Lady','Great Lady','Knyaginya','Great Knyaginya'] } } },
    horn_coastal_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Garad','Great Garad','Boqor','High Boqor'],
      f:['Lady','Great Lady','Queen','High Queen'] } } },
    hunnic_451:{ rulerTitles:{ late_antique:{
      m:['Bek','Great Bek','King','King of Kings'],
      f:['Lady','Great Lady','Queen','Queen of Queens'] } } },
    indus_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Samanta','Mahasamanta','Raja','Maharaja'],
      f:['Lady','Great Lady','Rani','Maharani'] } } },
    makran_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Local Shah','Shah','Great Shah','Shah of Shahs'],
      f:['Lady','Great Lady','Queen','Queen of Queens'] } } },
    oghuric_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Bek','Great Bek','Khan','Khagan'],
      f:['Lady','Great Lady','Khatun','Great Khatun'] } } },
    sahelian_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Fama','Great Fama','Mansa','Great Mansa'],
      f:['Lady','Great Lady','Queen','High Queen'] } } },
    sogdian_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Khuv','Afshin','Ikhshid','King of Kings'],
      f:['Lady','Great Lady','Queen','Queen of Queens'] } } },
    south_arabian_476:{ rulerTitles:{ late_antique:{ notFaiths:['muslim'],
      m:['Qayl','Great Qayl','Malik','King of Kings'],
      f:['Lady','Great Lady','Malika','Queen of Queens'] } } },
    vistula_476:{ rulerTitles:{ late_antique:{
      m:['Zhupan','Voivode','Knyaz','Great Knyaz'],
      f:['Lady','Great Lady','Knyaginya','Great Knyaginya'] } } }
  },

  /* Offices that name a realm's ruler ahead of any rank word: the realm's id
     in its bookmark -> { title, faiths? }. The office is the ruler's own, so a
     consort keeps the rank word. With faiths, only a ruler of those faiths or
     their branches holds it. */
  offices:{
    rashidun_634:{ title:'Caliph', faiths:['muslim'] },
    fatimid_1066:{ title:'Caliph', faiths:['muslim'] },
    fatimid_1096:{ title:'Caliph', faiths:['muslim'] },
    abbasid_1204:{ title:'Caliph', faiths:['muslim'] },
    almohad_1204:{ title:'Caliph', faiths:['muslim'] },
    almohad_1241:{ title:'Caliph', faiths:['muslim'] },
    venice:{ title:'Doge' },
    venice_1066:{ title:'Doge' },
    venice_1096:{ title:'Doge' },
    venice_1204:{ title:'Doge' },
    venice_1241:{ title:'Doge' }
  }
};

/* Words for faiths that dated bookmark sources declare: faith id -> { terms }.
   A dated faith is published only with a world that uses it, so its words stay
   outside FBDATA.lexicons, whose ids must all exist in every world. The
   resolver reads this table after a faith's own lexicon entry and properties,
   and validation checks an entry once its faith is published. The entries are
   written in the faiths layer above, where the text catalog finds them. A
   dated source can also add entries in the staged callback that declares its
   faiths (data/bookmark_451_composition.js). */
FBDATA.faithLexicons = {};
Object.keys(FBDATA.lexicons.faiths).forEach(function (id) {
  if (Object.prototype.hasOwnProperty.call(FBDATA.religions || {}, id)) return;
  FBDATA.faithLexicons[id] = FBDATA.lexicons.faiths[id];
  delete FBDATA.lexicons.faiths[id];
});

/* Ruler titles of cultures that dated bookmark sources declare: culture id ->
   { rulerTitles }, kept apart for the same reason. The resolver reads this
   table when the culture's own lexicon entry has no rulerTitles. */
FBDATA.cultureLexicons = {};
Object.keys(FBDATA.lexicons.cultures).forEach(function (id) {
  if (Object.prototype.hasOwnProperty.call(FBDATA.cultures || {}, id)) return;
  FBDATA.cultureLexicons[id] = FBDATA.lexicons.cultures[id];
  delete FBDATA.lexicons.cultures[id];
});
