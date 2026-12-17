FB.bookmarkSources.stage({"source":"data/settlement_heads_476.js","bookmarks":["476"],"catalogs":["settlementLayouts"],"shared":[]}, function (FBDATA) {
/* =========================================================================
   Fallowborn - MAIN SETTLEMENT NAMES FOR THE CURRENT 476 WORLD
   =========================================================================
   Many 476 counties were authored with an English description ("Leine
   communities") that their main settlement repeated. The main settlement
   takes a place name here; data/county_names_476.js names the county. Only
   the name of the layout's first row changes: site, position, kind and every
   saved reference stay, and ownName keeps the row from taking the shared
   site's dated name. Other dates and the retained 476 baseline are untouched.

   No name here is invented. Prefer a recorded name, then a real site
   occupied around 476, then the county's own name.

   This file loads before data/settlements_ancient.js, which skips a place
   whose name a county already has. Where both name one place, spell it the
   same way here. */
'use strict';
var HEADS = {
  /* Recorded in an ancient or early medieval source in or near the county.
     Several identifications are debated, above all those of Ptolemy's places
     beyond the Rhine and Danube and in Ireland, and some names are older or
     first written down some centuries later than 476. */
  recorded:{
    /* Hispania */
    ourense:'Aurium', oviedo:'Lucus Asturum', zamora:'Ocelum Duri', burgos:'Deobrigula',
    santander:'Portus Victoriae', alava:'Suessatium', avila:'Obila', caceres:'Norba',
    logrono:'Vareia', aragon:'Iacca', almeria:'Turaniana', cuenca:'Valeria',
    guadalajara:'Arriaca', badajoz:'Budua', silves:'Cilpes', albacete:'Saltigi',
    tudela:'Cascantum', urgell:'Urgellum',
    /* Gaul and the Rhine */
    caen:'Aregenua', blois:'Blesae', quimper:'Aquilonia', le_puy:'Anicium',
    nancy:'Tullum', luxembourg:'Andethanna', liege:'Atuatuca', utrecht:'Traiectum',
    amsterdam:'Flevum', freiburg:'Tarodunum', munich:'Bratananium', frankfurt:'Nida',
    wurzburg:'Uburzis', bruges:'Portus Epatiaci', st_brieuc:'Reginca', ulm:'Guntia',
    /* Africa and Egypt */
    tahert:'Columnata', sale:'Sala', barqa:'Barke', rosetta:'Bolbitine',
    luxor:'Diospolis Magna', ghadames_oasis:'Cidamus', awjila_oasis:'Augila',
    siwa_oasis:'Ammon', dongola:'Tungul', zeila:'Avalites', soba:'Alwa',
    aghmat:'Aghmat', sijilmasa:'Sijilmasa',
    /* Danube, Balkans and Pontus */
    szekesfehervar:'Gorsium', moson:'Ad Flexum', ioannina:'Dodona', ras:'Arsa',
    bosna:'Aquae Sulphurae', bratislava:'Gerulata', gyula:'Apulum', cluj:'Napoca',
    tmutarakan:'Hermonassa', sukhumi:'Sebastopolis', etelkoz:'Turris', sarkel:'Tanais',
    magas:'Biraparach', samandar:'Balanjar',
    /* Britain and Ireland */
    cornwall:'Durocornavis', cardigan:'Bremia',
    tamworth:'Letocetum', nottingham:'Margidunum', worcester:'Vertis', warwick:'Alauna',
    northampton:'Bannaventa', bedford:'Magiovinium', cambridge:'Duroliponte',
    stamford:'Durobrivae', gwynedd:'Seguntium', cardiff:'Tamium', scarborough:'Delgovicia',
    bamburgh:'Din Guaire', durham:'Longovicium', lancaster:'Calunium', stirling:'Iudeu',
    glasgow:'Coria', whithorn:'Lucopibia', ipswich:'Combretovium', lewes:'Mutuantonis',
    scone:'Orrea', dundee:'Tameia', aberdeen:'Devana', elgin:'Tuesis',
    inverness:'Airchartdan', iona:'Hii',
    cashel:'Caisel', ulaid:'Dun Lethglaise', tir_eoghain:'Clochar', tara:'Temair',
    dublin:'Eblana', kilkenny:'Dunum', wexford:'Manapia', tuam:'Regia',
    roscommon:'Cruachain', limerick:'Macolicum',
    /* Germania and the north */
    bremen:'Fabiranum', hamburg:'Treva', hannover:'Tulifurdum', braunschweig:'Tulisurgium',
    magdeburg:'Mesuium', erfurt:'Bicurgium', leipzig:'Aregelia', meissen:'Lupfurdum',
    lubeck:'Marionis', veligrad:'Felicia', nitra:'Nitrava', plzen:'Marobudum',
    budejovice:'Meliodunum',
    olomouc:'Eburum', brno:'Eburodunum', praha:'Casurgis', mecklenburg:'Laciburgium',
    krakow:'Carrodunum', wroclaw:'Budorigum', gdansk:'Gothiscandza',
    gniezno:'Setidava', plock:'Ascaucalis', szczecin:'Viritium',
    kiev:'Azagarium', pereyaslavl:'Serimum', tartu:'Tarbatu',
    hedeby:'Sliesthorp', roskilde:'Hleidra',
    /* Mesopotamia, Iran, the Caucasus, the Indus and Arabia */
    samarra:'Charcha', kufa:'Aqola', basra:'Charax', wasit:'Kashkar',
    qazvin:'Shad Shapur', qom:'Goyman', ardabil:'Ardabil', shiraz:'Seraz', bam:'Bam',
    hormuz:'Harmozeia', rasht:'Cyropolis', derbent:'Darband', nishapur:'Nev-Shapur', bust:'Bust',
    eastern_iran_oases:'Tabas', ghor:'Ahangaran', shebar_valley:'Shibar',
    kandahar:'Arachotos', ghazni:'Gazaca', kabul:'Kophen', bamiyan:'Bamikan',
    bukhara:'Numijkat', usrushana:'Bunjikat', chach:'Chach', tiz:'Tesa',
    panjgur:'Rana', qusdar:'Bauterna', debal:'Barbarikon',
    mansura:'Bahmanabad', sarakhs_oasis:'Sarakhs', nurata_foothills:'Nur',
    van:'Tosp', ani:'Ani', kars:'Kars', tbilisi:'Mtskheta',
    mecca:'Makka', yamama:'Gawwan', qatif:'Khatt', sanaa:'Sanaa', shibam:'Shibam', sohar:'Sohar',
    muscat:'Cryptus', nizwa:'Izki'
  },
  /* No recorded name is known: the modern name of an excavated settlement,
     stronghold, cemetery or cult place in or near the county. Most were in
     use around 476; a few are dated only broadly. */
  excavated:{
    groningen:'Ezinge', nurnberg:'Houbirg', bamberg:'Reisberg',
    arhus:'Stavnsager', viborg:'Spangsdal', ribe:'Dankirke', skara:'Finnestorp',
    vaxjo:'Hamneda', kalmar:'Eketorp', birka:'Helgö', visby:'Vallhagar',
    agder:'Sosteli', stavanger:'Forsand', bergen:'Skåla', oslo:'Moer',
    tonsberg:'Rødbøl', trondheim:'Vik', halogaland:'Borg', norrland:'Högom',
    lewis:'Beirgh', galway:'Rathgurreen', cork:'Garranes',
    sambia:'Dollkeim', natangia:'Młoteczno', samogitia:'Plinkaigalis', vilnius:'Kernavė',
    riga:'Ķentes', jersika:'Asote', tallinn:'Proosa',
    turku:'Spurila', hame:'Rapola', kexholm:'Nukuttalahti',
    torne_district:'Rakanmäki', ladoga:'Lyubsha', rostov:'Sarskoye', suzdal:'Davydovskoye',
    smolensk:'Tushemlya', polotsk:'Polotsk', vitebsk:'Zaozerye', minsk:'Bantserov',
    poznan:'Konarzewo', chernigov:'Vyshenky', kursk:'Dalny', turov:'Snyadin',
    volodymyr:'Zymne', lutsk:'Ripniv',
    bolghar:'Staraya Maina', bilyar:'Imenkovo', upper_kama:'Mitino',
    vychegda_district:'Vanvizdino', atil:'Kirakle-Tobe',
    sarysu_corridor:'Atasu', lower_syr_darya:'Altyn-Asar',
    central_iran_oases:'Vigol', thar_margin:'Kahu-jo-Daro',
    lalibela:'Beta Samati', draa_oases:'Foum Larjam',
    jenne_district:'Jenne-jeno', gao_district:'Koima', chad_lakeshore:'Daima'
  },
  /* Neither is known. The settlement shares the county's name. */
  shared:{
    man:'Manavia', savo:'Saimaa', novgorod:'Ilmen', pskov:'Pleskov', beloozero:'Vas',
    onega_district:'Aunxis', gomal_valley:'Gomati'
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
