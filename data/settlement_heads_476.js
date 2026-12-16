FB.bookmarkSources.stage({"source":"data/settlement_heads_476.js","bookmarks":["476"],"catalogs":["settlementLayouts"],"shared":[]}, function (FBDATA) {
/* =========================================================================
   Fallowborn - MAIN SETTLEMENT NAMES FOR THE CURRENT 476 WORLD
   =========================================================================
   Many 476 counties carry an English description ("Leine communities")
   because no county name is attested. The county keeps that description; its
   main settlement takes a place name here. Only the name of the layout's first
   row changes: site, position, kind and every saved reference stay, and
   ownName keeps the row from taking the shared site's dated name. Other dates
   and the retained 476 baseline are untouched.

   This file loads before data/settlements_ancient.js, which skips a place
   whose name a county already has. Where both name one place, spell it the
   same way here. */
'use strict';
var HEADS = {
  /* Recorded in an ancient or early medieval source, or the accepted name of
     a site in or near the county's main settlement. Several identifications
     are debated, above all those of Ptolemy's places beyond the Rhine and
     Danube, and some names are older or somewhat later than 476. */
  recorded:{
    /* Hispania */
    ourense:'Aurium', oviedo:'Lucus Asturum', zamora:'Ocelum Duri', burgos:'Deobrigula',
    santander:'Portus Victoriae', alava:'Suessatium', avila:'Avila', caceres:'Norba',
    logrono:'Vareia', aragon:'Iacca', almeria:'Turaniana', cuenca:'Valeria',
    guadalajara:'Arriaca', badajoz:'Budua', silves:'Cilpes', albacete:'Saltigi',
    tudela:'Cascantum', urgell:'Urgellum',
    /* Gaul and the Rhine */
    caen:'Aregenua', blois:'Blesae', quimper:'Aquilonia', le_puy:'Anicium',
    nancy:'Tullum', luxembourg:'Andethanna', liege:'Atuatuca', utrecht:'Traiectum',
    amsterdam:'Flevum', freiburg:'Tarodunum', munich:'Bratananium', frankfurt:'Nida',
    wurzburg:'Uburzis',
    /* Africa and Egypt */
    tahert:'Columnata', sale:'Sala', barqa:'Barke', rosetta:'Bolbitine',
    luxor:'Diospolis Magna', ghadames_oasis:'Cidamus', awjila_oasis:'Augila',
    siwa_oasis:'Ammon', dongola:'Tungul', zeila:'Avalites',
    /* Danube, Balkans and Pontus */
    szekesfehervar:'Gorsium', moson:'Ad Flexum', ioannina:'Dodona', ras:'Arsa',
    bosna:'Aquae Sulphurae', bratislava:'Gerulata', gyula:'Apulum', cluj:'Napoca',
    tmutarakan:'Hermonassa', sukhumi:'Sebastopolis',
    /* Britain and Ireland */
    tamworth:'Letocetum', nottingham:'Margidunum', worcester:'Vertis', warwick:'Alauna',
    northampton:'Bannaventa', bedford:'Magiovinium', cambridge:'Duroliponte',
    stamford:'Durobrivae', gwynedd:'Seguntium', cardiff:'Tamium', scarborough:'Delgovicia',
    bamburgh:'Din Guaire', durham:'Longovicium', lancaster:'Calunium', stirling:'Iudeu',
    glasgow:'Cathures', whithorn:'Lucopibia', ipswich:'Combretovium', lewes:'Mutuantonis',
    scone:'Orrea', aberdeen:'Devana', elgin:'Pinnata Castra', iona:'Hii',
    cashel:'Caisel', ulaid:'Rath Mor', tir_eoghain:'Ailech', tara:'Temair',
    dublin:'Ath Cliath', kilkenny:'Belach Gabrain', wexford:'Ferna', tuam:'Tuaim',
    roscommon:'Cruachan', limerick:'Inis Sibtonn', cork:'Corcach',
    /* Germania and the north */
    bremen:'Fabiranum', hamburg:'Treva', hannover:'Tulifurdum', braunschweig:'Tulisurgium',
    magdeburg:'Mesuium', erfurt:'Bicurgium', leipzig:'Aregelia', meissen:'Lupfurdum',
    olomouc:'Eburum', brno:'Eburodunum', praha:'Casurgis', mecklenburg:'Laciburgium',
    krakow:'Carrodunum', wroclaw:'Budorigum', gdansk:'Gothiscandza',
    hedeby:'Sliesthorp', roskilde:'Hleidra',
    /* Mesopotamia, Iran, the Caucasus and Arabia */
    samarra:'Charcha', kufa:'Aqola', basra:'Charax', wasit:'Kashkar',
    qazvin:'Shad Shapur', qom:'Goyman', ardabil:'Ardabil', shiraz:'Seraz', bam:'Bam',
    hormuz:'Harmozeia', derbent:'Darband', nishapur:'Nev-Shapur', bust:'Bust',
    kandahar:'Arachotos', ghazni:'Gazaca', kabul:'Kophen', bamiyan:'Bamikan',
    bukhara:'Numijkat', usrushana:'Bunjikat', chach:'Chach', tiz:'Tesa',
    mansura:'Bahmanabad', sarakhs_oasis:'Sarakhs', nurata_foothills:'Nur',
    van:'Tosp', ani:'Ani', kars:'Kars', tbilisi:'Mtskheta',
    mecca:'Makka', yamama:'Hajr', qatif:'Khatt', sanaa:'Sanaa', shibam:'Shibam', sohar:'Sohar'
  },
  /* Period-style inventions joined from the same elements as
     FBDATA.settlementNames, and names first recorded centuries later. They
     give a village a plausible sound and claim nothing about 476. */
  illustrative:{
    bruges:'Menapiacum', st_brieuc:'Corneliacum',
    cornwall:'Din Tagell', cardigan:'Aber Teivi', dundee:'Din Deru', inverness:'Aber Nes',
    lewis:'Dun Carloc', man:'Din Manau', galway:'Dun Medraige',
    groningen:'Aldawerth', lubeck:'Eburlar', nurnberg:'Adalwang', bamberg:'Rotaha',
    ulm:'Heriburg', veligrad:'Gundifeld', nitra:'Gundiwang', plzen:'Munibah', budejovice:'Adalfeld',
    arhus:'Aros', viborg:'Vibjorg', ribe:'Ripar', skara:'Skarar', vaxjo:'Varend',
    kalmar:'Eketorp', birka:'Helgo', visby:'Solvik', agder:'Sandnes', stavanger:'Ogvaldsnes',
    bergen:'Bjorgvin', oslo:'Anslo', tonsberg:'Borro', trondheim:'Hladir',
    halogaland:'Borg', norrland:'Hogom',
    sambia:'Kaupa', natangia:'Tuvangste', samogitia:'Ragaine', vilnius:'Kernava',
    riga:'Daugmale', jersika:'Jersika', smolensk:'Medgalis', polotsk:'Senlaukis',
    vitebsk:'Vilava', minsk:'Aukgalis',
    tallinn:'Lindanise', tartu:'Tarbatu', turku:'Kivimäki', hame:'Metsälahti',
    savo:'Suursaari', kexholm:'Käkisalmi', novgorod:'Vanhajoki', ladoga:'Aldeigja',
    pskov:'Kivikoski', rostov:'Järviranta', suzdal:'Metsäjoki', beloozero:'Saarijärvi',
    bolghar:'Suurjoki', bilyar:'Vanhasalo', upper_kama:'Cherdyn', vychegda_district:'Emva',
    onega_district:'Äänisranta', torne_district:'Guovjohka',
    poznan:'Dobragora', gniezno:'Velkapole', plock:'Staragora', szczecin:'Novabrod',
    kiev:'Velikagora', pereyaslavl:'Suhaluka', chernigov:'Belabereg', kursk:'Kamenabalka',
    turov:'Sosnabor', volodymyr:'Novapole', lutsk:'Malabrod',
    etelkoz:'Danakau', magas:'Urskau', sarkel:'Karatepe', atil:'Uluyurt', samandar:'Tuzkol',
    sarysu_corridor:'Sarybulak', lower_syr_darya:'Jankent',
    rasht:'Gelan', central_iran_oases:'Kashan', eastern_iran_oases:'Tabas',
    ghor:'Ahangaran', shebar_valley:'Shibar', panjgur:'Panjgur', qusdar:'Qusdar',
    debal:'Debal', gomal_valley:'Gomatipura', thar_margin:'Devasthala',
    muscat:'Masqat', nizwa:'Nizwa', lalibela:'Roha', soba:'Soba',
    aghmat:'Aghmat', sijilmasa:'Tizimi', draa_oases:'Tinzulin',
    jenne_district:'Jenne', gao_district:'Kukiya', chad_lakeshore:'Daima'
  }
};
var layout = FBDATA.settlementLayouts['476_wider_v2'];
if (!layout) throw new Error('Missing settlement layout for main settlement names: 476_wider_v2');
Object.keys(HEADS).forEach(function (group) {
  Object.keys(HEADS[group]).forEach(function (pid) {
    var rows = layout[pid];
    if (!rows || !rows.length || rows[0].ownName) throw new Error('Invalid 476 main settlement name: ' + pid);
    rows[0] = Object.assign({}, rows[0], { name:HEADS[group][pid], ownName:true });
  });
});
});
