/* =========================================================================
   Fallowborn — AUTHORED START BOOKMARKS
   =========================================================================
   The top-level FBDATA world remains the public 867 mod API. Each bookmark is
   an atomic world definition; activation swaps one definition into those
   legacy top-level fields before the raster or political state is created.

   Coastline, inland seas, rivers, projection bounds, seeds, and sites belong
   to the geography base each bookmark names (data/geographies.js). The 1066
   definition owns separate province, hierarchy, realm, strait, and scripted
   objects so activating or replacing it never mutates the 867 source.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

(function () {
  'use strict';

  function copyMap(source) {
    var out = {};
    for (var id in source) {
      if (!Object.prototype.hasOwnProperty.call(source, id)) continue;
      var item = source[id], copy = {};
      for (var key in item) {
        if (Object.prototype.hasOwnProperty.call(item, key)) copy[key] = item[key];
      }
      out[id] = copy;
    }
    return out;
  }

  function copyPairs(source) {
    return (source || []).map(function (pair) { return [pair[0], pair[1]]; });
  }

  function copyValues(source) {
    var out = {};
    for (var key in (source || {})) {
      if (Object.prototype.hasOwnProperty.call(source, key)) out[key] = source[key];
    }
    return out;
  }

  function profile(name, culture, born, mar, trait, sex) {
    return {
      name:name, sex:sex || 'm', culture:culture, born:born, mar:mar, trait:trait
    };
  }

  /* Authored sovereign profiles are intentionally lightweight. Names are
     historical proper names and never enter the localization catalog. Where
     the record does not preserve a ruler for a tribal polity, the research
     note records the conventional or representative identification used. */
  var RULERS_867 = {
    west_francia:profile('Charles the Bald','frankish',823,8,'ambitious'),
    aquitaine:profile('Louis the Stammerer','frankish',846,5,'patient'),
    brittany:profile('Salomon','brezhon',810,9,'ambitious'),
    lotharingia:profile('Lothair II','german',835,7,'deceitful'),
    east_francia:profile('Louis the German','german',806,10,'patient'),
    italy:profile('Louis II','italian',825,11,'proud'),
    burgundy:profile('Boso','frankish',841,8,'ambitious'),
    papacy:profile('Nicholas I','italian',800,4,'zealous'),
    benevento:profile('Adelchis','lombard',820,10,'patient'),
    venice:profile('Orso I Participazio','italian',820,7,'greedy'),
    sardinia:profile('Torchitorio of Cagliari','italian',822,6,'content'),
    asturias:profile('Alfonso III','iberian',848,10,'ambitious'),
    navarra:profile('García Íñiguez','basque',810,8,'patient'),
    cordoba:profile('Muhammad I','andalusi',823,9,'patient'),
    wessex:profile('Æthelred I','english',847,11,'brave'),
    mercia:profile('Burgred','english',810,7,'patient'),
    east_anglia:profile('Edmund','english',841,8,'zealous'),
    northumbria:profile('Osberht','english',830,9,'proud'),
    york:profile('Halfdan Ragnarsson','norse',820,13,'ambitious'),
    gwynedd:profile('Rhodri ap Merfyn','brezhon',820,12,'brave'),
    alba:profile('Constantine mac Cináeda','gaelic',836,10,'patient'),
    strathclyde:profile('Artgal ap Dyfnwal','brezhon',825,7,'content'),
    isles:profile('Ketill Flatnose','norse',810,11,'ambitious'),
    ulaid:profile('Lethlobar mac Loingsig','gaelic',820,8,'patient'),
    connacht:profile('Conchobar mac Taidg','gaelic',825,8,'proud'),
    leinster:profile('Dúnlaing mac Muiredaig','gaelic',825,7,'content'),
    munster:profile('Cenn Fáelad hua Mugthigirn','gaelic',820,8,'patient'),
    dublin:profile('Amlaíb Conung','norse',820,12,'ambitious'),
    denmark:profile('Horik II','norse',820,10,'proud'),
    sweden:profile('Erik Anundsson','norse',820,9,'ambitious'),
    geats:profile('Ring of Götaland','norse',825,8,'proud'),
    vestfold:profile('Harald Fairhair','norse',850,13,'ambitious'),
    trondelag:profile('Håkon Grjotgardsson','norse',838,11,'ambitious'),
    moravia:profile('Rastislav','slavic',820,11,'patient'),
    bohemia:profile('Bořivoj','slavic',852,8,'zealous'),
    polans:profile('Siemowit','slavic',835,9,'ambitious'),
    vistulans:profile('Wysław','slavic',830,8,'proud'),
    pomerania:profile('Siemomysł of Pomerania','slavic',830,8,'content'),
    wends:profile('Dobromir','slavic',825,9,'patient'),
    pannonia:profile('Carloman of Bavaria','german',830,10,'ambitious'),
    prussia:profile('Widewuto of Sambia','baltic',820,9,'zealous'),
    lithuania:profile('Kukovaitis','baltic',825,9,'ambitious'),
    livonia:profile('Daugirutis','baltic',825,8,'content'),
    finland:profile('Kauko of Suomi','finnic',825,8,'patient'),
    karelia:profile('Väinö of Karelia','finnic',825,8,'content'),
    rus_novgorod:profile('Rurik','norse',830,12,'ambitious'),
    rus_kiev:profile('Askold','norse',820,11,'ambitious'),
    polotsk:profile('Rogvolod','slavic',830,9,'proud'),
    turov:profile('Tur of Turov','slavic',830,7,'content'),
    chernigov:profile('Oleg of Chernigov','slavic',830,10,'ambitious'),
    volhynia:profile('Volodar of Volhynia','slavic',830,8,'patient'),
    magyars:profile('Álmos','magyar',820,13,'ambitious'),
    bulgaria:profile('Boris I','slavic',826,11,'zealous'),
    serbia:profile('Mutimir','slavic',830,9,'patient'),
    croatia:profile('Domagoj','slavic',810,11,'wrathful'),
    georgia:profile('Bagrat I','georgian',822,9,'patient'),
    alania:profile('Saros of Alania','turkic',825,9,'proud'),
    byzantium:profile('Basil I','greek',811,14,'ambitious'),
    khazaria:profile('Benjamin','khazar',820,10,'patient'),
    volga_bulgaria:profile('Aydar','turkic',820,9,'ambitious'),
    abbasid:profile('al-Mu’tazz','arabic',847,7,'proud'),
    tahirids:profile('Muhammad ibn Tahir','persian',824,7,'content'),
    aghlabids:profile('Muhammad II ibn Ahmad','arabic',840,8,'greedy'),
    armenia:profile('Ashot Bagratuni','armenian',820,10,'patient'),
    saffarids:profile('Ya’qub ibn al-Layth','persian',840,14,'ambitious'),
    kabul_shahi:profile('Lagaturman','persian',820,9,'patient'),
    habbarids:profile('Umar ibn Abd al-Aziz','arabic',820,8,'content'),
    makran:profile('Isa ibn Ma’dan','persian',820,8,'patient'),
    tabaristan:profile('Hasan ibn Zayd','persian',830,10,'ambitious'),
    yemen:profile('Ibrahim ibn Muhammad','arabic',825,8,'content'),
    oman:profile('al-Salt ibn Malik','arabic',820,8,'patient'),
    idrisids:profile('Yahya ibn Muhammad','berber',830,8,'generous'),
    rustamids:profile('Aflah ibn Abd al-Wahhab','berber',820,8,'patient'),
    barghawata:profile('Yunus ibn Ilyas','berber',820,8,'zealous'),
    sijilmasa:profile('Maymun ibn Midrar','berber',825,7,'greedy'),
    makuria:profile('Georgios I','nubian',820,8,'zealous'),
    abyssinia:profile('Degna Djan','abyssinian',820,9,'zealous'),
    crete:profile('Shu’ayb I','arabic',820,10,'ambitious')
  };

  for (var realm867Index = 0; realm867Index < FBDATA.realms.length; realm867Index++) {
    var realm867 = FBDATA.realms[realm867Index];
    realm867.ruler = RULERS_867[realm867.id];
  }

  function ruler1066(name, culture, born, mar, trait, sex) {
    return profile(name, culture, born, mar, trait, sex);
  }

  var COURTS_1066 = {
    england_1066:{
      dynasty:'Godwin', founderId:'godwin',
      rulerFatherId:'godwin', rulerMotherId:'gytha',
      spouseId:'ealdgyth', rulerAdditionalSpouseIds:['edith_swanneck'], rulerMarriageLawException:true,
      members:[
        { id:'wulfnoth_cild', name:'Wulfnoth Cild', sex:'m', born:970, culture:'english', religion:'catholic', alive:false, died:1014 },
        { id:'godwin', name:'Godwin', sex:'m', born:1001, culture:'english', religion:'catholic', fatherId:'wulfnoth_cild', alive:false, died:1053 },
        { id:'thorkel', name:'Thorkel Sprakling', sex:'m', born:970, culture:'norse', religion:'catholic', alive:false, died:1010 },
        { id:'gytha', name:'Gytha', sex:'f', born:997, culture:'norse', religion:'catholic', fatherId:'thorkel', homeProvinceId:'exeter' },
        { id:'ulf', name:'Ulf Jarl', sex:'m', born:993, culture:'norse', religion:'catholic', fatherId:'thorkel', alive:false, died:1026 },
        { id:'sweyn_godwinson', name:'Sweyn', sex:'m', born:1020, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', alive:false, died:1052 },
        { id:'edith', name:'Edith', sex:'f', born:1025, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', spouseId:null, homeProvinceId:'winchester' },
        { id:'tostig', name:'Tostig', sex:'m', born:1026, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', mar:11, trait:'wrathful', homeProvinceId:'bruges' },
        { id:'gyrth', name:'Gyrth', sex:'m', born:1032, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', mar:10, homeProvinceId:'norwich' },
        { id:'leofwine', name:'Leofwine', sex:'m', born:1035, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', mar:9, homeProvinceId:'canterbury' },
        { id:'gunhild_sister', name:'Gunhild', sex:'f', born:1036, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', homeProvinceId:'winchester' },
        { id:'wulfnoth', name:'Wulfnoth', sex:'m', born:1040, culture:'english', religion:'catholic', fatherId:'godwin', motherId:'gytha', homeProvinceId:'rouen' },
        { id:'ealdgyth', name:'Ealdgyth', sex:'f', born:1038, culture:'english', religion:'catholic', spouseId:'ruler', homeProvinceId:'london' },
        { id:'edith_swanneck', name:'Edith Swanneck', sex:'f', born:1025, culture:'english', religion:'catholic', spouseId:'ruler', homeProvinceId:'cambridge' },
        { id:'godwin_son', name:'Godwin', sex:'m', born:1049, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' },
        { id:'edmund', name:'Edmund', sex:'m', born:1051, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' },
        { id:'magnus', name:'Magnus', sex:'m', born:1053, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' },
        { id:'gytha_daughter', name:'Gytha', sex:'f', born:1053, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' },
        { id:'gunhild', name:'Gunhild', sex:'f', born:1055, culture:'english', religion:'catholic', fatherId:'ruler', motherId:'edith_swanneck', homeProvinceId:'london' }
      ]
    },
    denmark_1066:{
      dynasty:'Estridsen', founderId:'ulf', rulerFatherId:'ulf',
      members:[
        { id:'ulf', link:{ realmId:'england_1066', memberId:'ulf' } }
      ]
    },
    normandy:{
      dynasty:'Normandy', founderId:'rollo',
      rulerFatherId:'robert_i', rulerMotherId:'herleva',
      spouseId:'matilda',
      members:[
        { id:'rollo', name:'Rollo', sex:'m', born:860, culture:'norse', religion:'catholic', alive:false, died:930 },
        { id:'william_longsword', name:'William Longsword', sex:'m', born:905, culture:'norman', religion:'catholic', fatherId:'rollo', alive:false, died:942 },
        { id:'richard_i', name:'Richard I', sex:'m', born:933, culture:'norman', religion:'catholic', fatherId:'william_longsword', alive:false, died:996 },
        { id:'richard_ii', name:'Richard II', sex:'m', born:963, culture:'norman', religion:'catholic', fatherId:'richard_i', alive:false, died:1026 },
        { id:'hawise', name:'Hawise', sex:'f', born:977, culture:'norman', religion:'catholic', fatherId:'richard_i', alive:false, died:1034 },
        { id:'alan_iii', name:'Alan III', sex:'m', born:997, culture:'brezhon', religion:'catholic', motherId:'hawise', alive:false, died:1040 },
        { id:'robert_i', name:'Robert I', sex:'m', born:1000, culture:'norman', religion:'catholic', fatherId:'richard_ii', alive:false, died:1035 },
        { id:'herleva', name:'Herleva', sex:'f', born:1010, culture:'norman', religion:'catholic', alive:false, died:1050 },
        { id:'herluin', name:'Herluin de Conteville', sex:'m', born:1001, culture:'norman', religion:'catholic', homeProvinceId:'evreux' },
        { id:'adelaide', name:'Adelaide', sex:'f', born:1030, culture:'norman', religion:'catholic', fatherId:'robert_i', motherId:'herleva', homeProvinceId:'rouen' },
        { id:'odo', name:'Odo of Bayeux', sex:'m', born:1032, culture:'norman', religion:'catholic', fatherId:'herluin', motherId:'herleva', mar:10, homeProvinceId:'bayeux' },
        { id:'robert_mortain', name:'Robert of Mortain', sex:'m', born:1036, culture:'norman', religion:'catholic', fatherId:'herluin', motherId:'herleva', mar:11, homeProvinceId:'caen' },
        { id:'matilda', name:'Matilda of Flanders', sex:'f', born:1031, culture:'frankish', religion:'catholic', spouseId:'ruler', homeProvinceId:'rouen' },
        { id:'robert_curthose', name:'Robert', sex:'m', born:1051, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'rouen' },
        { id:'richard_son', name:'Richard', sex:'m', born:1054, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'rouen' },
        { id:'william_rufus', name:'William', sex:'m', born:1056, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'rouen' },
        { id:'cecilia', name:'Cecilia', sex:'f', born:1056, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'caen' },
        { id:'adela', name:'Adela', sex:'f', born:1062, culture:'norman', religion:'catholic', fatherId:'ruler', motherId:'matilda', homeProvinceId:'rouen' }
      ]
    },
    brittany_1066:{
      dynasty:'Rennes', founderId:'alan_iii', rulerFatherId:'alan_iii',
      members:[
        { id:'alan_iii', link:{ realmId:'normandy', memberId:'alan_iii' } }
      ]
    },
    norway_1066:{
      dynasty:'Hardrada', founderId:'harald_fairhair',
      rulerFatherId:'sigurd_syr', rulerMotherId:'asta',
      spouseId:'elisiv', rulerAdditionalSpouseIds:['tora'], rulerMarriageLawException:true,
      members:[
        { id:'harald_fairhair', name:'Harald Fairhair', sex:'m', born:850, culture:'norse', religion:'norse_pagan', alive:false, died:932 },
        { id:'sigurd_rise', name:'Sigurd Rise', sex:'m', born:890, culture:'norse', religion:'norse_pagan', fatherId:'harald_fairhair', alive:false, died:940 },
        { id:'halfdan_hadafylki', name:'Halfdan', sex:'m', born:930, culture:'norse', religion:'norse_pagan', fatherId:'sigurd_rise', alive:false, died:970 },
        { id:'sigurd_syr', name:'Sigurd Syr', sex:'m', born:970, culture:'norse', religion:'catholic', fatherId:'halfdan_hadafylki', alive:false, died:1018 },
        { id:'asta', name:'Åsta', sex:'f', born:975, culture:'norse', religion:'catholic', alive:false, died:1025 },
        { id:'harald_grenske', name:'Harald Grenske', sex:'m', born:970, culture:'norse', religion:'norse_pagan', alive:false, died:995 },
        { id:'olaf_ii', name:'Olaf II', sex:'m', born:995, culture:'norse', religion:'catholic', fatherId:'harald_grenske', motherId:'asta', alive:false, died:1030 },
        { id:'yaroslav', link:{ realmId:'kiev_1066', memberId:'yaroslav' } },
        { id:'ingegerd', link:{ realmId:'kiev_1066', memberId:'ingegerd' } },
        { id:'elisiv', name:'Elisiv', sex:'f', born:1025, culture:'rus', religion:'orthodox', fatherId:'yaroslav', motherId:'ingegerd', spouseId:'ruler', homeProvinceId:'trondheim' },
        { id:'tora', name:'Tora', sex:'f', born:1025, culture:'norse', religion:'catholic', spouseId:'ruler', homeProvinceId:'bergen' },
        { id:'ingegerd_daughter', name:'Ingegerd', sex:'f', born:1046, culture:'norse', religion:'catholic', fatherId:'ruler', motherId:'elisiv', homeProvinceId:'trondheim' },
        { id:'maria', name:'Maria', sex:'f', born:1048, culture:'norse', religion:'catholic', fatherId:'ruler', motherId:'elisiv', homeProvinceId:'trondheim' },
        { id:'magnus', name:'Magnus', sex:'m', born:1049, culture:'norse', religion:'catholic', fatherId:'ruler', motherId:'tora', mar:8, homeProvinceId:'trondheim' },
        { id:'olaf', name:'Olaf', sex:'m', born:1050, culture:'norse', religion:'catholic', fatherId:'ruler', motherId:'tora', homeProvinceId:'trondheim' }
      ]
    },
    kiev_1066:{
      dynasty:'Rurikid', founderId:'rurik',
      rulerFatherId:'yaroslav', rulerMotherId:'ingegerd',
      members:[
        { id:'rurik', name:'Rurik', sex:'m', born:830, culture:'norse', religion:'norse_pagan', alive:false, died:879 },
        { id:'igor', name:'Igor', sex:'m', born:878, culture:'rus', religion:'slavic_pagan', fatherId:'rurik', alive:false, died:945 },
        { id:'sviatoslav_i', name:'Sviatoslav I', sex:'m', born:942, culture:'rus', religion:'slavic_pagan', fatherId:'igor', alive:false, died:972 },
        { id:'vladimir', name:'Vladimir', sex:'m', born:958, culture:'rus', religion:'orthodox', fatherId:'sviatoslav_i', alive:false, died:1015 },
        { id:'yaroslav', name:'Yaroslav', sex:'m', born:978, culture:'rus', religion:'orthodox', fatherId:'vladimir', alive:false, died:1054 },
        { id:'ingegerd', name:'Ingegerd', sex:'f', born:1001, culture:'norse', religion:'orthodox', alive:false, died:1050 },
        { id:'anne', name:'Anne', sex:'f', born:1030, culture:'rus', religion:'orthodox', fatherId:'yaroslav', motherId:'ingegerd', homeProvinceId:'paris' }
      ]
    },
    chernigov_1066:{
      dynasty:'Rurikid', founderId:'yaroslav',
      rulerFatherId:'yaroslav', rulerMotherId:'ingegerd',
      members:[
        { id:'yaroslav', link:{ realmId:'kiev_1066', memberId:'yaroslav' } },
        { id:'ingegerd', link:{ realmId:'kiev_1066', memberId:'ingegerd' } }
      ]
    },
    pereyaslavl_1066:{
      dynasty:'Rurikid', founderId:'yaroslav',
      rulerFatherId:'yaroslav', rulerMotherId:'ingegerd',
      members:[
        { id:'yaroslav', link:{ realmId:'kiev_1066', memberId:'yaroslav' } },
        { id:'ingegerd', link:{ realmId:'kiev_1066', memberId:'ingegerd' } }
      ]
    },
    novgorod_1066:{
      dynasty:'Rurikid', founderId:'iziaslav', rulerFatherId:'iziaslav',
      members:[
        { id:'iziaslav', link:{ realmId:'kiev_1066', memberId:'ruler' } }
      ]
    },
    turov_1066:{
      dynasty:'Rurikid', founderId:'iziaslav', rulerFatherId:'iziaslav',
      members:[
        { id:'iziaslav', link:{ realmId:'kiev_1066', memberId:'ruler' } }
      ]
    },
    france:{
      dynasty:'Capet', founderId:'henry_i',
      rulerFatherId:'henry_i', rulerMotherId:'anne', spouseId:null,
      members:[
        { id:'henry_i', name:'Henry I', sex:'m', born:1008, culture:'frankish', religion:'catholic', alive:false, died:1060 },
        { id:'anne', link:{ realmId:'kiev_1066', memberId:'anne' } }
      ]
    }
  };

  function realm(id, name, color, capital, aggression, rank, ruler, liege) {
    var out = {
      id:id, name:name, color:color, capital:capital,
      aggression:aggression, rank:rank, ruler:ruler
    };
    if (liege) out.liege = liege;
    if (COURTS_1066[id]) out.royalCourt = COURTS_1066[id];
    return out;
  }

  var REALMS_1066 = [
    /* Francia and the Empire */
    realm('france','Kingdom of France','#4f7fd0','paris',1,3,
      ruler1066('Philip I','frankish',1052,5,'patient')),
    realm('normandy','Duchy of Normandy','#6f91c8','rouen',2,2,
      ruler1066('William the Bastard','norman',1028,14,'ambitious'),'france'),
    realm('aquitaine_1066','Duchy of Aquitaine','#4f9fd0','bordeaux',1,2,
      ruler1066('William VIII','frankish',1025,10,'proud'),'france'),
    realm('brittany_1066','Duchy of Brittany','#a8a8b8','rennes',0,2,
      ruler1066('Conan II','brezhon',1033,10,'proud')),
    realm('hre','Holy Roman Empire','#6f7d8c','frankfurt',1,4,
      ruler1066('Henry IV','german',1050,8,'proud')),
    realm('lorraine_1066','Duchy of Lower Lorraine','#8994a4','metz',1,2,
      ruler1066('Godfrey the Bearded','german',997,11,'wrathful'),'hre'),
    realm('saxony_1066','Duchy of Saxony','#84909c','magdeburg',1,2,
      ruler1066('Ordulf','german',1022,9,'patient'),'hre'),
    realm('bavaria_1066','Duchy of Bavaria','#788996','munich',1,2,
      ruler1066('Otto of Nordheim','german',1020,12,'ambitious'),'hre'),
    realm('bohemia_1066','Duchy of Bohemia','#af5f2f','praha',1,2,
      ruler1066('Vratislav II','slavic',1032,11,'ambitious'),'hre'),
    realm('tuscany_1066','March of Tuscany','#8daa62','firenze',0,2,
      ruler1066('Beatrice of Lorraine','italian',1017,7,'patient','f'),'hre'),
    realm('papacy_1066','The Papacy','#e8e0b0','roma',0,3,
      ruler1066('Alexander II','italian',1010,4,'zealous')),
    realm('venice_1066','Republic of Venice','#2f8f8f','venezia',0,2,
      ruler1066('Domenico Contarini','italian',985,6,'patient')),
    realm('benevento_1066','Principality of Benevento','#c98f4a','benevento',0,2,
      ruler1066('Landulf VI','lombard',1030,8,'patient')),
    realm('apulia_1066','Duchy of Apulia','#b87945','foggia',2,2,
      ruler1066('Robert Guiscard','norman',1015,14,'ambitious')),
    realm('sicily_1066','Emirates of Sicily','#5f9f72','palermo',1,2,
      ruler1066('Ibn al-Hawas','arabic',1020,10,'proud')),
    realm('sardinia_1066','Judgedoms of Sardinia','#8fae7f','cagliari',0,2,
      ruler1066('Torchitorio I','italian',1010,8,'patient')),

    /* Iberia */
    realm('leon_1066','Kingdom of León','#d9dfea','leon',1,3,
      ruler1066('Alfonso VI','iberian',1040,11,'ambitious')),
    realm('castile_1066','Kingdom of Castile','#c58d45','burgos',2,3,
      ruler1066('Sancho II','iberian',1038,13,'ambitious')),
    realm('galicia_1066','Kingdom of Galicia','#9fbad5','santiago',1,3,
      ruler1066('García II','iberian',1042,8,'proud')),
    realm('navarre_1066','Kingdom of Pamplona','#c04070','pamplona',1,3,
      ruler1066('Sancho IV','basque',1039,9,'patient')),
    realm('aragon_1066','Kingdom of Aragon','#be7650','aragon',1,3,
      ruler1066('Sancho Ramírez','iberian',1042,10,'ambitious')),
    realm('barcelona_1066','County of Barcelona','#ba8e4d','barcelona',1,2,
      ruler1066('Ramon Berenguer I','iberian',1023,10,'patient')),
    realm('zaragoza_1066','Taifa of Zaragoza','#4d9b63','zaragoza',1,2,
      ruler1066('al-Muqtadir','andalusi',1015,9,'ambitious')),
    realm('toledo_1066','Taifa of Toledo','#408e5b','toledo',1,2,
      ruler1066('al-Mamun','andalusi',1020,9,'deceitful')),
    realm('badajoz_1066','Taifa of Badajoz','#579e69','badajoz',1,2,
      ruler1066('al-Muzaffar','andalusi',1004,8,'patient')),
    realm('sevilla_1066','Taifa of Sevilla','#3f9f5f','sevilla',2,2,
      ruler1066('al-Mu’tadid','andalusi',1012,11,'ambitious')),
    realm('granada_1066','Taifa of Granada','#518c55','granada',1,2,
      ruler1066('Badis ibn Habus','berber',995,9,'proud')),
    realm('valencia_1066','Taifa of Valencia','#4a9668','valencia',1,2,
      ruler1066('Abd al-Malik al-Muzaffar','andalusi',1030,8,'content')),

    /* Britain, Ireland, and Scandinavia */
    realm('england_1066','Kingdom of England','#d0a03f','london',2,3,
      ruler1066('Harold Godwinson','english',1022,13,'brave')),
    realm('gwynedd_1066','Gwynedd and Powys','#cf6f4f','gwynedd',1,2,
      ruler1066('Bleddyn ap Cynfyn','brezhon',1025,11,'patient')),
    realm('deheubarth_1066','Deheubarth','#b6654e','carmarthen',1,2,
      ruler1066('Maredudd ab Owain','brezhon',1030,9,'ambitious')),
    realm('glamorgan_1066','Morgannwg','#a85d4f','cardiff',1,2,
      ruler1066('Caradog ap Gruffydd','brezhon',1030,10,'ambitious')),
    realm('scotland_1066','Kingdom of Scotland','#5f5fc0','scone',1,3,
      ruler1066('Malcolm III','gaelic',1031,12,'ambitious')),
    realm('isles_1066','Kingdom of the Isles','#4f7f9f','man',1,2,
      ruler1066('Godred Sitricsson','norse',1020,10,'proud')),
    realm('ulaid_1066','Ulaid','#d08f4f','ulaid',0,2,
      ruler1066('Donn Sléibe mac Echdacha','gaelic',1020,8,'patient')),
    realm('connacht_1066','Connacht','#9fbf4f','galway',0,2,
      ruler1066('Áed in Gai Bernaig','gaelic',1020,9,'proud')),
    realm('leinster_1066','Leinster','#5f9f6f','kilkenny',1,2,
      ruler1066('Diarmait mac Máel na mBó','gaelic',1000,11,'ambitious')),
    realm('munster_1066','Munster','#3f7f5f','cashel',1,2,
      ruler1066('Toirdelbach Ua Briain','gaelic',1009,11,'ambitious')),
    realm('dublin_1066','Dublin','#4fb0d0','dublin',1,2,
      ruler1066('Murchad mac Diarmata','gaelic',1025,10,'proud')),
    realm('denmark_1066','Kingdom of Denmark','#c03f5f','roskilde',1,3,
      ruler1066('Sweyn II','norse',1019,11,'ambitious')),
    realm('norway_1066','Kingdom of Norway','#668fc4','trondheim',2,3,
      ruler1066('Harald Hardrada','norse',1015,15,'ambitious')),
    realm('sweden_1066','Kingdom of Sweden','#e8d84f','uppsala',1,3,
      ruler1066('Stenkil','norse',1030,9,'patient')),

    /* Central and eastern Europe */
    realm('wends_1066','Obotrite Confederation','#7f4f6f','mecklenburg',1,2,
      ruler1066('Gottschalk','slavic',1000,11,'zealous')),
    realm('pomerania_1066','Pomerania','#b85f7f','gdansk',1,2,
      ruler1066('Siemomysł','slavic',1000,9,'patient')),
    realm('poland_1066','Kingdom of Poland','#d87f9f','krakow',1,3,
      ruler1066('Bolesław II','slavic',1042,12,'ambitious')),
    realm('hungary_1066','Kingdom of Hungary','#d05f3f','szekesfehervar',1,3,
      ruler1066('Solomon','magyar',1053,8,'proud')),
    realm('croatia_1066','Kingdom of Croatia','#4f9fbf','split',1,3,
      ruler1066('Petar Krešimir IV','slavic',1015,10,'ambitious')),
    realm('serbia_1066','Duklja and Serbia','#7f6fbf','kotor',1,2,
      ruler1066('Mihailo Vojislavljević','slavic',1020,10,'ambitious')),
    realm('byzantium_1066','Byzantine Empire','#a04fb0','constantinople',1,4,
      ruler1066('Constantine X Doukas','greek',1006,7,'patient')),
    realm('georgia_1066','Kingdom of Georgia','#cf4f8f','kutaisi',1,3,
      ruler1066('Bagrat IV','georgian',1018,11,'ambitious')),
    realm('alania_1066','Alania','#a08f5f','magas',0,2,
      ruler1066('Durgulel','turkic',1020,9,'proud')),
    realm('kiev_1066','Kiev Rus','#c05f1f','kiev',1,3,
      ruler1066('Iziaslav I','rus',1024,10,'patient')),
    realm('novgorod_1066','Novgorod','#d06f2f','novgorod',1,2,
      ruler1066('Mstislav Izyaslavich','rus',1043,8,'proud'),'kiev_1066'),
    realm('chernigov_1066','Chernigov','#b07f3f','chernigov',1,2,
      ruler1066('Sviatoslav II','rus',1027,12,'ambitious'),'kiev_1066'),
    realm('pereyaslavl_1066','Pereyaslavl','#ad7650','pereyaslavl',1,2,
      ruler1066('Vsevolod I','rus',1030,11,'patient'),'kiev_1066'),
    realm('polotsk_1066','Polotsk','#a06f4f','polotsk',1,2,
      ruler1066('Vseslav','rus',1039,11,'ambitious')),
    realm('turov_1066','Turov and Volhynia','#907f5f','turov',0,2,
      ruler1066('Yaropolk Izyaslavich','rus',1043,8,'patient'),'kiev_1066'),
    realm('prussia_1066','Old Prussians','#6f6f4f','sambia',0,2,
      ruler1066('Skomantas of Sambia','baltic',1020,9,'zealous')),
    realm('lithuania_1066','Lithuanians','#8f6f2f','vilnius',1,2,
      ruler1066('Živinbudas','baltic',1020,10,'ambitious')),
    realm('livonia_1066','Livonians','#7f5f3f','riga',0,2,
      ruler1066('Daugirutis','baltic',1020,8,'content')),
    realm('finland_1066','Suomi','#9fb8c8','turku',0,2,
      ruler1066('Kauko of Suomi','finnic',1020,8,'patient')),
    realm('karelia_1066','Karelians','#8fa8b8','kexholm',0,2,
      ruler1066('Väinö of Karelia','finnic',1020,8,'content')),
    realm('cumans_1066','Cuman Confederation','#9f8753','sarkel',2,3,
      ruler1066('Sharukan','turkic',1010,13,'ambitious')),
    realm('volga_bulgaria_1066','Volga Bulgaria','#7f6f3f','bolghar',1,2,
      ruler1066('Ibrahim ibn Muhammad','turkic',1010,10,'patient')),

    /* The Mediterranean, Islam, Africa, and the east */
    realm('seljuk_1066','Great Seljuk Empire','#8b7544','rayy',2,4,
      ruler1066('Alp Arslan','turkic',1029,15,'ambitious')),
    realm('abbasid_1066','Abbasid Caliphate','#4a4a52','baghdad',0,3,
      ruler1066('al-Qa’im','arabic',1001,4,'zealous'),'seljuk_1066'),
    realm('mosul_1066','Uqaylid Mosul','#67605b','mosul',1,2,
      ruler1066('Muslim ibn Quraysh','arabic',1035,10,'ambitious'),'seljuk_1066'),
    realm('aleppo_1066','Mirdasid Aleppo','#756a55','aleppo',1,2,
      ruler1066('Mahmud ibn Nasr','arabic',1030,10,'ambitious')),
    realm('fatimid_1066','Fatimid Caliphate','#6f9348','fustat',1,4,
      ruler1066('al-Mustansir Billah','arabic',1029,9,'patient')),
    realm('ghaznavid_1066','Ghaznavid Sultanate','#d0b03f','ghazni',1,3,
      ruler1066('Ibrahim of Ghazna','persian',1033,11,'patient')),
    realm('sindh_1066','Soomra Sindh','#6f8f3f','mansura',0,2,
      ruler1066('al-Khafif Soomro','persian',1020,8,'content')),
    realm('makran_1066','Emirate of Makran','#9f8f5f','tiz',0,2,
      ruler1066('Isa ibn Ma’dan','persian',1020,8,'patient')),
    realm('sistan_1066','Nasrid Sistan','#b99b45','zaranj',1,2,
      ruler1066('Abu al-Fadl Nasr','persian',1020,9,'patient'),'seljuk_1066'),
    realm('karakhanid_1066','Western Karakhanids','#9b8245','samarkand',1,3,
      ruler1066('Ibrahim Tamghach Khan','turkic',1000,11,'patient')),
    realm('yemen_1066','Sulayhid Yemen','#9f8f6f','sanaa',1,3,
      ruler1066('Ali al-Sulayhi','arabic',1000,11,'ambitious')),
    realm('oman_1066','Imamate of Oman','#6f9f8f','muscat',0,2,
      ruler1066('Rashid ibn Sa’id','arabic',1010,8,'patient')),
    realm('zirid_1066','Zirid Ifriqiya','#b8b04f','kairouan',1,3,
      ruler1066('Tamim ibn al-Mu’izz','berber',1000,10,'proud')),
    realm('hammadid_1066','Hammadid Emirate','#6fae8f','constantine',1,3,
      ruler1066('al-Nasir ibn Alnas','berber',1010,11,'ambitious')),
    realm('almoravid_1066','Almoravid Confederation','#2f6f4f','aghmat',2,3,
      ruler1066('Abu Bakr ibn Umar','berber',1010,13,'zealous')),
    realm('barghawata_1066','Barghawata','#8fae4f','sale',0,2,
      ruler1066('Abu Hafs Abdallah','berber',1010,8,'zealous')),
    realm('makuria_1066','Makuria','#6fcfcf','dongola',0,3,
      ruler1066('Georgios III','nubian',1010,8,'zealous')),
    realm('abyssinia_1066','Abyssinia','#4f9f9f','axum',0,3,
      ruler1066('Jan Seyum','abyssinian',1010,9,'zealous'))
  ];

  var DUCHY_OWNER = {};
  function assign(owner, ids) {
    for (var i = 0; i < ids.length; i++) DUCHY_OWNER[ids[i]] = owner;
  }

  assign('galicia_1066',['galicia']);
  assign('leon_1066',['asturias','salamanca']);
  assign('castile_1066',['castilla']);
  assign('navarre_1066',['navarra']);
  assign('sevilla_1066',['sevilla','algarve']);
  assign('granada_1066',['granada']);
  assign('toledo_1066',['toledo','lisboa']);
  assign('badajoz_1066',['badajoz']);
  assign('valencia_1066',['valencia']);
  assign('zaragoza_1066',['zaragoza','tortosa','baleares']);
  assign('barcelona_1066',['barcelona']);

  assign('france',['ile','anjou','blois','champagne','vermandois',
    'flanders','burgundy']);
  assign('normandy',['normandy']);
  assign('brittany_1066',['brittany','penthievre']);
  assign('aquitaine_1066',['aquitaine','poitou','toulouse','auvergne',
    'gascogne','narbonne']);
  assign('hre',['lyonnais','provence','savoy','alsace','luxembourg',
    'frisia','franconia','swabia','ostmark','carantania','thuringia',
    'rhineland','piedmont','lombardy','verona','friuli','emilia']);
  assign('lorraine_1066',['lorraine']);
  assign('saxony_1066',['saxony']);
  assign('bavaria_1066',['bavaria']);
  assign('tuscany_1066',['tuscany']);
  assign('venice_1066',['veneto']);
  assign('papacy_1066',['spoleto','roma']);
  assign('benevento_1066',['benevento']);
  assign('apulia_1066',['apulia']);
  assign('apulia_1066',['calabria']);
  assign('sicily_1066',['sicily']);
  assign('sardinia_1066',['sardinia','corsica']);

  assign('england_1066',['wessex','devon','kent','essex','sussex',
    'mercia','hwicce','east_anglia','lindsey','northampton','york',
    'northumbria','chester']);
  assign('gwynedd_1066',['gwynedd']);
  assign('deheubarth_1066',['deheubarth']);
  assign('glamorgan_1066',['glamorgan']);
  assign('scotland_1066',['alba','moray','lothian','strathclyde','galloway']);
  assign('isles_1066',['isles']);
  assign('ulaid_1066',['ulster']);
  assign('dublin_1066',['meath']);
  assign('leinster_1066',['leinster']);
  assign('connacht_1066',['connacht']);
  assign('munster_1066',['munster']);
  assign('norway_1066',['agder','vestland','oppland','trondelag']);
  assign('sweden_1066',['svealand','gotaland','smaland','gotland','norrland']);
  assign('denmark_1066',['jylland','sjaelland','scania']);

  assign('bohemia_1066',['bohemia']);
  assign('poland_1066',['moravia','slovakia','poland','mazovia','krakow','silesia']);
  assign('pomerania_1066',['pomerania']);
  assign('wends_1066',['wendland']);
  assign('hungary_1066',['transdanubia','syrmia','transylvania','etelkoz']);
  assign('novgorod_1066',['novgorod','rostov','beloozero','smolensk']);
  assign('kiev_1066',['kiev']);
  assign('chernigov_1066',['chernigov']);
  assign('polotsk_1066',['polotsk']);
  assign('turov_1066',['turov','volhynia']);
  assign('prussia_1066',['prussia']);
  assign('lithuania_1066',['samogitia','lithuania']);
  assign('livonia_1066',['latvia','estonia']);
  assign('finland_1066',['finland','savo']);
  assign('karelia_1066',['karelia']);
  assign('cumans_1066',['itel','sarkel','tmutarakan','samandar']);
  assign('byzantium_1066',['cherson']);
  assign('volga_bulgaria_1066',['bulgar']);

  assign('byzantium_1066',['thrace','macedonia','thessaly','hellas',
    'peloponnese','epirus','crete','bithynia','opsikion','thrakesion',
    'kibyrrhaiot','lykaonia','cappadocia','armeniac','chaldia',
    'paphlagonia','cilicia','cyprus','moesia','thrace_bulg','skopje']);
  assign('serbia_1066',['rascia','zeta','bosnia']);
  assign('croatia_1066',['croatia','slavonia']);
  assign('seljuk_1066',['vaspurakan','ani','ararat']);
  assign('georgia_1066',['kartli','abkhazia']);
  assign('alania_1066',['alania']);

  assign('zirid_1066',['tunis','tripoli']);
  assign('fatimid_1066',['barqa','delta','cairo','fayyum','upper_egypt',
    'damascus','jerusalem','jordan','hejaz']);
  assign('almoravid_1066',['fes','tlemcen','oran','morocco','sous','sijilmasa']);
  assign('hammadid_1066',['tahert','algiers']);
  assign('aleppo_1066',['aleppo','antioch']);
  assign('mosul_1066',['mosul','diyarbakir','edessa']);
  assign('abbasid_1066',['baghdad','kufa']);
  assign('seljuk_1066',['basra','najd','bahrain','rayy','hamadan','isfahan',
    'fars','kerman','nishapur','merv','herat','balkh','tabaristan','gilan']);
  assign('yemen_1066',['sanaa','aden','hadhramaut']);
  assign('oman_1066',['oman']);
  assign('makran_1066',['makran']);
  assign('sindh_1066',['sindh']);
  assign('seljuk_1066',['azerbaijan']);
  assign('sistan_1066',['sistan']);
  assign('karakhanid_1066',['transoxiana']);
  assign('ghaznavid_1066',['kabul','zabulistan']);
  assign('makuria_1066',['makuria','alodia']);
  assign('abyssinia_1066',['axum','amhara']);

  var PROVINCE_OWNER = {
    aragon:'aragon_1066', huesca:'aragon_1066',
    venezia:'venice_1066', siracusa:'sicily_1066',
    bari:'byzantium_1066', messina:'apulia_1066', sale:'barghawata_1066',
    pereyaslavl:'pereyaslavl_1066',
    dublin:'dublin_1066', meath:'dublin_1066',
    baghdad:'abbasid_1066', basra:'abbasid_1066'
  };

  var CATHOLIC_DUCHIES = {};
  var ORTHODOX_DUCHIES = {};
  function mark(target, ids) {
    for (var i = 0; i < ids.length; i++) target[ids[i]] = 1;
  }
  mark(CATHOLIC_DUCHIES,[
    'agder','vestland','oppland','trondelag','svealand','gotaland',
    'smaland','gotland','jylland','sjaelland','scania','moravia',
    'slovakia','bohemia','poland','mazovia','krakow','silesia',
    'pomerania','wendland','transdanubia','syrmia','transylvania'
  ]);
  mark(ORTHODOX_DUCHIES,[
    'novgorod','rostov','beloozero','smolensk','kiev','chernigov',
    'polotsk','turov','volhynia','moesia','thrace_bulg','skopje',
    'rascia','zeta','bosnia'
  ]);

  var DEV_1066 = {
    london:8, paris:7, rouen:6, constantinople:10, roma:8, venezia:8,
    cordoba:9, sevilla:8, toledo:7, granada:7, palermo:7, bari:6,
    kiev:6, novgorod:5, baghdad:10, fustat:10, alexandria:9, aleppo:7,
    damascus:8, jerusalem:6, mosul:7, nishapur:7, merv:7, rayy:7,
    kairouan:7, tunis:6, fes:6, ghazni:5
  };

  function province1066(source) {
    var out = {
      id:source.id, name:source.name, x:source.x, y:source.y,
      terrain:source.terrain
    };
    if (source.wasteland) {
      out.wasteland = true;
      return out;
    }
    out.duchy = source.duchy;
    out.realm = PROVINCE_OWNER[source.id] || DUCHY_OWNER[source.duchy];
    out.culture = source.culture;
    out.religion = source.religion;
    out.dev = DEV_1066[source.id] || Math.min(10, (source.dev || 1) + 1);

    if (source.duchy === 'normandy') out.culture = 'norman';

    if (CATHOLIC_DUCHIES[source.duchy]) out.religion = 'catholic';
    if (ORTHODOX_DUCHIES[source.duchy]) out.religion = 'orthodox';
    if (out.realm === 'kiev_1066' || out.realm === 'novgorod_1066' ||
        out.realm === 'chernigov_1066' || out.realm === 'pereyaslavl_1066' ||
        out.realm === 'polotsk_1066' || out.realm === 'turov_1066') {
      out.culture = 'rus';
      out.religion = 'orthodox';
    }
    if (out.realm === 'hungary_1066') {
      out.culture = 'magyar';
      out.religion = 'catholic';
    }
    if (out.realm === 'england_1066') {
      out.culture = 'english';
      out.religion = 'catholic';
    }
    if (out.realm === 'norway_1066' || out.realm === 'sweden_1066' ||
        out.realm === 'denmark_1066' || out.realm === 'isles_1066') {
      out.culture = 'norse';
      out.religion = 'catholic';
    }
    if (out.realm === 'cumans_1066' || out.realm === 'volga_bulgaria_1066') {
      out.culture = 'turkic';
      out.religion = out.realm === 'volga_bulgaria_1066' ? 'sunni' : 'tengri';
    }
    if (out.realm === 'seljuk_1066' || out.realm === 'ghaznavid_1066') {
      if (source.x > 45) out.culture = 'persian';
      out.religion = 'sunni';
    }
    if (out.realm === 'fatimid_1066') out.religion = 'shia';
    if (out.realm === 'apulia_1066') {
      out.culture = 'italian';
      out.religion = 'catholic';
    }
    return out;
  }

  /* County communities are bookmark-local opening data. The first pair is
     the principal county identity and is copied back onto culture/religion so
     existing world mechanics keep using it until live identity integration. */
  function communityList() {
    var out = [];
    for (var i = 0; i < arguments.length;) {
      if (arguments[i] && typeof arguments[i] === 'object') {
        out.push(arguments[i]);
        i++;
      } else {
        out.push({ culture:arguments[i], religion:arguments[i + 1] });
        i += 2;
      }
    }
    return out;
  }

  function pairedCommunity(culture, religion) {
    return { culture:culture, religion:religion, paired:true };
  }

  function applyCommunityManifest(provinces, manifest) {
    var byId = {};
    for (var i = 0; i < provinces.length; i++) byId[provinces[i].id] = provinces[i];
    for (var id in manifest) {
      if (!Object.prototype.hasOwnProperty.call(manifest, id)) continue;
      var province = byId[id];
      if (!province) throw new Error('data/bookmarks.js: community county missing ' + id);
      var source = manifest[id];
      province.communities = source.map(function (entry) {
        var community = { culture:entry.culture, religion:entry.religion };
        if (entry.paired === true) community.paired = true;
        if (entry.populationShare0 !== undefined) {
          community.populationShare0 = entry.populationShare0;
        }
        return community;
      });
      province.culture = province.communities[0].culture;
      province.religion = province.communities[0].religion;
    }
  }

  var COMMUNITIES_867 = {
    halogaland:communityList('norse','norse_pagan',pairedCommunity('sami','norse_pagan')),
    norrland:communityList(pairedCommunity('sami','norse_pagan'),'norse','norse_pagan'),
    iona:communityList('gaelic','catholic','norse','norse_pagan'),
    man:communityList('norse','norse_pagan','gaelic','catholic'),
    lewis:communityList('norse','norse_pagan','gaelic','catholic'),
    dublin:communityList('norse','norse_pagan','gaelic','catholic'),
    york:communityList('english','catholic','norse','norse_pagan'),
    scarborough:communityList('english','catholic','norse','norse_pagan'),
    cordoba:communityList('andalusi','sunni','iberian','catholic'),
    sevilla:communityList('andalusi','sunni','iberian','catholic'),
    ecija:communityList('andalusi','sunni','iberian','catholic'),
    niebla:communityList('andalusi','sunni','iberian','catholic'),
    toledo:communityList('andalusi','sunni','iberian','catholic'),
    granada:communityList('andalusi','sunni','iberian','catholic'),
    malaga:communityList('andalusi','sunni','iberian','catholic'),
    almeria:communityList('andalusi','sunni','iberian','catholic'),
    badajoz:communityList('andalusi','sunni','iberian','catholic'),
    merida:communityList('andalusi','sunni','iberian','catholic'),
    evora:communityList('andalusi','sunni','iberian','catholic'),
    lisboa:communityList('andalusi','sunni','iberian','catholic'),
    santarem:communityList('andalusi','sunni','iberian','catholic'),
    coimbra:communityList('andalusi','sunni','iberian','catholic'),
    silves:communityList('andalusi','sunni','iberian','catholic'),
    beja:communityList('andalusi','sunni','iberian','catholic'),
    valencia:communityList('andalusi','sunni','iberian','catholic'),
    murcia:communityList('andalusi','sunni','iberian','catholic'),
    denia:communityList('andalusi','sunni','iberian','catholic'),
    tortosa:communityList('andalusi','sunni','iberian','catholic'),
    tarragona:communityList('andalusi','sunni','iberian','catholic'),
    lerida:communityList('andalusi','sunni','iberian','catholic'),
    zaragoza:communityList('andalusi','sunni','iberian','catholic'),
    huesca:communityList('andalusi','sunni','iberian','catholic'),
    tudela:communityList('andalusi','sunni','iberian','catholic'),
    pamplona:communityList('basque','catholic','iberian','catholic'),
    alava:communityList('iberian','catholic','basque','catholic'),
    logrono:communityList('iberian','catholic','basque','catholic'),
    aragon:communityList('iberian','catholic','basque','catholic'),
    bayonne:communityList('frankish','catholic','basque','catholic'),
    palermo:communityList('arabic','sunni','greek','orthodox'),
    messina:communityList('greek','orthodox','arabic','sunni'),
    novgorod:communityList('slavic','slavic_pagan','norse','norse_pagan',
      pairedCommunity('rus','slavic_pagan'),pairedCommunity('finnic','baltic_pagan')),
    ladoga:communityList('slavic','slavic_pagan','norse','norse_pagan',
      pairedCommunity('rus','slavic_pagan'),pairedCommunity('finnic','baltic_pagan')),
    beloozero:communityList('slavic','slavic_pagan',
      pairedCommunity('finnic','baltic_pagan')),
    kiev:communityList('slavic','slavic_pagan','norse','norse_pagan',
      pairedCommunity('rus','slavic_pagan')),
    atil:communityList(pairedCommunity('khazar','jewish'),
      'khazar','tengri','turkic','tengri'),
    tunis:communityList('berber','sunni','arabic','sunni'),
    kairouan:communityList('berber','sunni','arabic','sunni'),
    split:communityList('italian','catholic','slavic','catholic'),
    zadar:communityList('italian','catholic','slavic','catholic'),
    kotor:communityList('italian','catholic','slavic','orthodox'),
    tbilisi:communityList('georgian','orthodox','arabic','sunni'),
    edinburgh:communityList('english','catholic','gaelic','catholic'),
    glasgow:communityList('brezhon','catholic','gaelic','catholic'),
    dumbarton:communityList('brezhon','catholic','gaelic','catholic'),
    rennes:communityList('brezhon','catholic','frankish','catholic'),
    nantes:communityList('brezhon','catholic','frankish','catholic'),
    thessaloniki:communityList('greek','orthodox','slavic','orthodox'),
    serres:communityList('greek','orthodox','slavic','orthodox'),
    serdica:communityList('slavic','orthodox','greek','orthodox'),
    philippopolis:communityList('slavic','orthodox','greek','orthodox'),
    caesarea:communityList('greek','orthodox','armenian','eastern'),
    sebasteia:communityList('greek','orthodox','armenian','eastern'),
    alexandria:communityList('arabic','sunni',pairedCommunity('coptic','eastern')),
    rosetta:communityList('arabic','sunni',pairedCommunity('coptic','eastern')),
    fustat:communityList('arabic','sunni',pairedCommunity('coptic','eastern')),
    fayyum:communityList('arabic','sunni',pairedCommunity('coptic','eastern')),
    asyut:communityList('arabic','sunni',pairedCommunity('coptic','eastern')),
    luxor:communityList('arabic','sunni',pairedCommunity('coptic','eastern')),
    aswan:communityList('arabic','sunni',pairedCommunity('coptic','eastern')),
    mosul:communityList('arabic','sunni',pairedCommunity('syriac','eastern')),
    amida:communityList('arabic','sunni',pairedCommunity('syriac','eastern')),
    edessa:communityList('arabic','sunni',pairedCommunity('syriac','eastern'))
  };

  var COMMUNITIES_1066 = {
    halogaland:communityList('norse','catholic',pairedCommunity('sami','norse_pagan')),
    norrland:communityList('norse','catholic',pairedCommunity('sami','norse_pagan')),
    metz:communityList('frankish','catholic',pairedCommunity('ashkenazi','jewish')),
    trier:communityList('frankish','catholic',pairedCommunity('ashkenazi','jewish')),
    troyes:communityList('frankish','catholic',pairedCommunity('ashkenazi','jewish')),
    cologne:communityList('german','catholic',pairedCommunity('ashkenazi','jewish')),
    mainz:communityList('german','catholic',pairedCommunity('ashkenazi','jewish')),
    worms:communityList('german','catholic',pairedCommunity('ashkenazi','jewish')),
    regensburg:communityList('german','catholic',pairedCommunity('ashkenazi','jewish')),
    iona:communityList('gaelic','catholic','norse','catholic'),
    man:communityList('norse','catholic','gaelic','catholic'),
    lewis:communityList('norse','catholic','gaelic','catholic'),
    dublin:communityList('gaelic','catholic','norse','catholic'),
    wexford:communityList('gaelic','catholic','norse','catholic'),
    cork:communityList('gaelic','catholic','norse','catholic'),
    limerick:communityList('gaelic','catholic','norse','catholic'),
    york:communityList('english','catholic','norse','catholic'),
    scarborough:communityList('english','catholic','norse','catholic'),
    lincoln:communityList('english','catholic','norse','catholic'),
    stamford:communityList('english','catholic','norse','catholic'),
    norwich:communityList('english','catholic','norse','catholic'),
    ipswich:communityList('english','catholic','norse','catholic'),
    cordoba:communityList('andalusi','sunni','iberian','catholic'),
    sevilla:communityList('andalusi','sunni','iberian','catholic'),
    ecija:communityList('andalusi','sunni','iberian','catholic'),
    niebla:communityList('andalusi','sunni','iberian','catholic'),
    toledo:communityList('andalusi','sunni','iberian','catholic'),
    granada:communityList('andalusi','sunni','berber','sunni','iberian','catholic'),
    malaga:communityList('andalusi','sunni','iberian','catholic'),
    almeria:communityList('andalusi','sunni','iberian','catholic'),
    badajoz:communityList('andalusi','sunni','berber','sunni','iberian','catholic'),
    merida:communityList('andalusi','sunni','iberian','catholic'),
    evora:communityList('andalusi','sunni','iberian','catholic'),
    lisboa:communityList('andalusi','sunni','iberian','catholic'),
    santarem:communityList('andalusi','sunni','iberian','catholic'),
    coimbra:communityList('andalusi','sunni','iberian','catholic'),
    silves:communityList('andalusi','sunni','iberian','catholic'),
    beja:communityList('andalusi','sunni','iberian','catholic'),
    valencia:communityList('andalusi','sunni','iberian','catholic'),
    murcia:communityList('andalusi','sunni','iberian','catholic'),
    denia:communityList('andalusi','sunni','iberian','catholic'),
    tortosa:communityList('andalusi','sunni','iberian','catholic'),
    tarragona:communityList('andalusi','sunni','iberian','catholic'),
    lerida:communityList('andalusi','sunni','iberian','catholic'),
    zaragoza:communityList('andalusi','sunni','iberian','catholic'),
    huesca:communityList('andalusi','sunni','iberian','catholic'),
    tudela:communityList('andalusi','sunni','iberian','catholic'),
    pamplona:communityList('basque','catholic','iberian','catholic'),
    alava:communityList('iberian','catholic','basque','catholic'),
    logrono:communityList('iberian','catholic','basque','catholic'),
    aragon:communityList('iberian','catholic','basque','catholic'),
    bayonne:communityList('frankish','catholic','basque','catholic'),
    palermo:communityList('arabic','sunni','greek','orthodox'),
    siracusa:communityList('arabic','sunni','greek','orthodox'),
    messina:communityList('greek','orthodox','arabic','sunni','italian','catholic'),
    bari:communityList('italian','catholic','greek','orthodox'),
    taranto:communityList('greek','orthodox','italian','catholic'),
    brindisi:communityList('greek','orthodox','italian','catholic'),
    reggio:communityList('greek','orthodox','italian','catholic'),
    cosenza:communityList('greek','orthodox','italian','catholic'),
    foggia:communityList('italian','catholic','norman','catholic'),
    tunis:communityList('berber','sunni','arabic','sunni'),
    kairouan:communityList('berber','sunni','arabic','sunni'),
    split:communityList('slavic','catholic','italian','catholic'),
    zadar:communityList('slavic','catholic','italian','catholic'),
    kotor:communityList('slavic','orthodox','italian','catholic'),
    szekesfehervar:communityList('magyar','catholic','slavic','catholic'),
    moson:communityList('magyar','catholic','slavic','catholic'),
    sirmium:communityList('slavic','catholic','magyar','catholic'),
    osijek:communityList('slavic','catholic','magyar','catholic'),
    tbilisi:communityList('georgian','orthodox','arabic','sunni'),
    van:communityList('armenian','eastern','turkic','sunni'),
    ani:communityList('armenian','eastern','turkic','sunni'),
    kars:communityList('armenian','eastern','turkic','sunni'),
    dvin:communityList('armenian','eastern','turkic','sunni'),
    rayy:communityList('persian','sunni','turkic','sunni'),
    hamadan:communityList('persian','sunni','turkic','sunni'),
    isfahan:communityList('persian','sunni','turkic','sunni'),
    merv:communityList('persian','sunni','turkic','sunni'),
    nishapur:communityList('persian','sunni','turkic','sunni'),
    herat:communityList('persian','sunni','turkic','sunni'),
    bukhara:communityList('persian','sunni','turkic','sunni'),
    samarkand:communityList('persian','sunni','turkic','sunni'),
    edinburgh:communityList('english','catholic','gaelic','catholic'),
    glasgow:communityList('brezhon','catholic','gaelic','catholic'),
    dumbarton:communityList('brezhon','catholic','gaelic','catholic'),
    rennes:communityList('frankish','catholic','brezhon','catholic'),
    nantes:communityList('frankish','catholic','brezhon','catholic'),
    thessaloniki:communityList('greek','orthodox','slavic','orthodox'),
    serres:communityList('greek','orthodox','slavic','orthodox'),
    serdica:communityList('slavic','orthodox','greek','orthodox'),
    philippopolis:communityList('slavic','orthodox','greek','orthodox'),
    caesarea:communityList('greek','orthodox','armenian','eastern'),
    sebasteia:communityList('armenian','eastern','greek','orthodox'),
    tarsos:communityList('greek','orthodox','armenian','eastern','arabic','sunni'),
    adana:communityList('greek','orthodox','armenian','eastern','arabic','sunni'),
    novgorod:communityList('rus','orthodox',pairedCommunity('finnic','baltic_pagan')),
    ladoga:communityList('rus','orthodox',pairedCommunity('finnic','baltic_pagan')),
    beloozero:communityList('rus','orthodox',pairedCommunity('finnic','baltic_pagan')),
    atil:communityList('turkic','tengri','khazar','tengri',
      pairedCommunity('khazar','jewish')),
    alexandria:communityList('arabic','shia',pairedCommunity('coptic','eastern')),
    rosetta:communityList('arabic','shia',pairedCommunity('coptic','eastern')),
    fustat:communityList('arabic','shia',pairedCommunity('coptic','eastern')),
    fayyum:communityList('arabic','shia',pairedCommunity('coptic','eastern')),
    asyut:communityList('arabic','shia',pairedCommunity('coptic','eastern')),
    luxor:communityList('arabic','shia',pairedCommunity('coptic','eastern')),
    aswan:communityList('arabic','shia',pairedCommunity('coptic','eastern')),
    mosul:communityList('arabic','sunni',pairedCommunity('syriac','eastern')),
    amida:communityList('arabic','sunni',pairedCommunity('syriac','eastern')),
    edessa:communityList('arabic','sunni',pairedCommunity('syriac','eastern'))
  };

  /* Editorial opening shares, in basis points. These are deliberately broad
     regional estimates rather than false-precision census claims; the source
     and uncertainty review lives in docs/research/county-communities.md. */
  function assignCommunityShares(manifest, countyIds, shares) {
    var ids = countyIds.split(' ');
    for (var i = 0; i < ids.length; i++) {
      var communities = manifest[ids[i]];
      if (!communities || communities.length !== shares.length) {
        throw new Error('data/bookmarks.js: invalid community share profile for ' + ids[i]);
      }
      for (var ci = 0; ci < communities.length; ci++) {
        communities[ci].populationShare0 = shares[ci];
      }
    }
  }

  assignCommunityShares(COMMUNITIES_867, 'halogaland', [7000,3000]);
  assignCommunityShares(COMMUNITIES_867, 'norrland', [6500,3500]);
  assignCommunityShares(COMMUNITIES_867, 'iona', [8000,2000]);
  assignCommunityShares(COMMUNITIES_867, 'man lewis', [6500,3500]);
  assignCommunityShares(COMMUNITIES_867, 'dublin', [5500,4500]);
  assignCommunityShares(COMMUNITIES_867, 'york scarborough', [7500,2500]);
  assignCommunityShares(COMMUNITIES_867,
    'cordoba sevilla ecija niebla toledo granada malaga almeria badajoz merida evora lisboa santarem coimbra silves beja valencia murcia denia tortosa tarragona lerida zaragoza huesca tudela',
    [6000,4000]);
  assignCommunityShares(COMMUNITIES_867, 'pamplona', [7000,3000]);
  assignCommunityShares(COMMUNITIES_867, 'alava logrono aragon', [6000,4000]);
  assignCommunityShares(COMMUNITIES_867, 'bayonne', [6500,3500]);
  assignCommunityShares(COMMUNITIES_867, 'palermo messina', [6000,4000]);
  assignCommunityShares(COMMUNITIES_867, 'novgorod ladoga', [4500,2000,2000,1500]);
  assignCommunityShares(COMMUNITIES_867, 'beloozero', [5500,4500]);
  assignCommunityShares(COMMUNITIES_867, 'kiev', [5500,2500,2000]);
  assignCommunityShares(COMMUNITIES_867, 'atil', [4000,3500,2500]);
  assignCommunityShares(COMMUNITIES_867, 'tunis kairouan', [7000,3000]);
  assignCommunityShares(COMMUNITIES_867, 'split zadar', [6000,4000]);
  assignCommunityShares(COMMUNITIES_867, 'kotor', [5500,4500]);
  assignCommunityShares(COMMUNITIES_867, 'tbilisi', [7500,2500]);
  assignCommunityShares(COMMUNITIES_867, 'edinburgh', [7000,3000]);
  assignCommunityShares(COMMUNITIES_867, 'glasgow dumbarton', [6500,3500]);
  assignCommunityShares(COMMUNITIES_867, 'rennes nantes', [6500,3500]);
  assignCommunityShares(COMMUNITIES_867, 'thessaloniki serres', [6500,3500]);
  assignCommunityShares(COMMUNITIES_867, 'serdica philippopolis', [6000,4000]);
  assignCommunityShares(COMMUNITIES_867, 'caesarea sebasteia', [6500,3500]);
  assignCommunityShares(COMMUNITIES_867,
    'alexandria rosetta fustat fayyum asyut luxor aswan', [5500,4500]);
  assignCommunityShares(COMMUNITIES_867, 'mosul amida edessa', [6500,3500]);

  assignCommunityShares(COMMUNITIES_1066, 'halogaland norrland', [8500,1500]);
  assignCommunityShares(COMMUNITIES_1066,
    'metz trier troyes cologne mainz worms regensburg', [9800,200]);
  assignCommunityShares(COMMUNITIES_1066, 'iona', [8500,1500]);
  assignCommunityShares(COMMUNITIES_1066, 'man lewis', [7000,3000]);
  assignCommunityShares(COMMUNITIES_1066, 'dublin wexford cork limerick', [7500,2500]);
  assignCommunityShares(COMMUNITIES_1066,
    'york scarborough lincoln stamford norwich ipswich', [8500,1500]);
  assignCommunityShares(COMMUNITIES_1066,
    'cordoba sevilla ecija niebla toledo malaga almeria merida evora lisboa santarem coimbra silves beja valencia murcia denia tortosa tarragona lerida zaragoza huesca tudela',
    [7500,2500]);
  assignCommunityShares(COMMUNITIES_1066, 'granada badajoz', [6500,2000,1500]);
  assignCommunityShares(COMMUNITIES_1066, 'pamplona', [7500,2500]);
  assignCommunityShares(COMMUNITIES_1066, 'alava logrono aragon', [6500,3500]);
  assignCommunityShares(COMMUNITIES_1066, 'bayonne', [7500,2500]);
  assignCommunityShares(COMMUNITIES_1066, 'palermo siracusa', [6000,4000]);
  assignCommunityShares(COMMUNITIES_1066, 'messina', [5500,2500,2000]);
  assignCommunityShares(COMMUNITIES_1066, 'bari', [6000,4000]);
  assignCommunityShares(COMMUNITIES_1066,
    'taranto brindisi reggio cosenza', [6500,3500]);
  assignCommunityShares(COMMUNITIES_1066, 'foggia', [8500,1500]);
  assignCommunityShares(COMMUNITIES_1066, 'tunis kairouan', [6000,4000]);
  assignCommunityShares(COMMUNITIES_1066, 'split zadar', [6500,3500]);
  assignCommunityShares(COMMUNITIES_1066, 'kotor', [7000,3000]);
  assignCommunityShares(COMMUNITIES_1066, 'szekesfehervar moson', [7500,2500]);
  assignCommunityShares(COMMUNITIES_1066, 'sirmium osijek', [7000,3000]);
  assignCommunityShares(COMMUNITIES_1066, 'tbilisi', [8000,2000]);
  assignCommunityShares(COMMUNITIES_1066, 'van ani kars dvin', [7000,3000]);
  assignCommunityShares(COMMUNITIES_1066,
    'rayy hamadan isfahan merv nishapur herat bukhara samarkand', [8000,2000]);
  assignCommunityShares(COMMUNITIES_1066, 'edinburgh', [7500,2500]);
  assignCommunityShares(COMMUNITIES_1066, 'glasgow dumbarton', [6000,4000]);
  assignCommunityShares(COMMUNITIES_1066, 'rennes nantes', [6500,3500]);
  assignCommunityShares(COMMUNITIES_1066, 'thessaloniki serres', [7000,3000]);
  assignCommunityShares(COMMUNITIES_1066, 'serdica philippopolis', [7000,3000]);
  assignCommunityShares(COMMUNITIES_1066, 'caesarea', [6500,3500]);
  assignCommunityShares(COMMUNITIES_1066, 'sebasteia', [5500,4500]);
  assignCommunityShares(COMMUNITIES_1066, 'tarsos adana', [5000,3500,1500]);
  assignCommunityShares(COMMUNITIES_1066, 'novgorod ladoga beloozero', [8000,2000]);
  assignCommunityShares(COMMUNITIES_1066, 'atil', [6000,2500,1500]);
  assignCommunityShares(COMMUNITIES_1066,
    'alexandria rosetta fustat fayyum asyut luxor aswan', [6500,3500]);
  assignCommunityShares(COMMUNITIES_1066, 'mosul amida edessa', [7000,3000]);

  var empires1066 = copyMap(FBDATA.empires);
  var kingdoms1066 = copyMap(FBDATA.kingdoms);
  var duchies1066 = copyMap(FBDATA.duchies);
  kingdoms1066.asturias.name = 'León and Castile';
  kingdoms1066.west_francia.name = 'France';
  kingdoms1066.east_francia.name = 'Germany';
  kingdoms1066.pannonia.name = 'Hungary';
  kingdoms1066.rus.name = 'Kievan Rus';

  /* Most technology traditions derive from capital culture and faith. These
     authored overlaps record courts whose working knowledge plainly crossed
     those broad regional labels; techSeed remains available for narrower
     complete/expose/omit bookmark exceptions. */
  function setTechTraditions(realms, map) {
    for (var i = 0; i < realms.length; i++) {
      if (map[realms[i].id]) realms[i].techTraditions = map[realms[i].id].slice();
    }
  }
  setTechTraditions(FBDATA.realms, {
    venice:['latin','byzantine'],
    cordoba:['islamic','latin'],
    byzantium:['byzantine'],
    khazaria:['steppe','persianate'],
    abbasid:['islamic','persianate'],
    makuria:['northeast_african','byzantine']
  });
  setTechTraditions(REALMS_1066, {
    venice_1066:['latin','byzantine'],
    byzantium_1066:['byzantine'],
    seljuk_1066:['steppe','persianate','islamic'],
    abbasid_1066:['islamic','persianate'],
    fatimid_1066:['islamic','northeast_african'],
    makuria_1066:['northeast_african','byzantine'],
    abyssinia_1066:['northeast_african','caucasian']
  });

  var provinces1066 = FBDATA.provinces.map(province1066);
  applyCommunityManifest(FBDATA.provinces, COMMUNITIES_867);
  applyCommunityManifest(provinces1066, COMMUNITIES_1066);

  var bookmark867 = {
    id:'867',
    systems:{ enable:['manorial_tenure','feudal_service','scutage','crown_bloc',
      'excommunication','abbeys','tournaments','great_holy_wars','guild_elections','royal_council','estates'] },
    name:'The Viking Age',
    desc:'The old kingdoms stand divided while raiders, caliphs, and emperors contend.',
    date:{ year:867, season:0, day:1 },
    era:'early_medieval',
    geography:'europe_regional',
    religiousHeads:{ catholic:'papacy', sunni:'abbasid' },
    provinces:FBDATA.provinces,
    realms:FBDATA.realms,
    duchies:FBDATA.duchies,
    kingdoms:FBDATA.kingdoms,
    empires:FBDATA.empires,
    straits:FBDATA.straits,
    crossingClasses:FBDATA.crossingClasses,
    scripted:FBDATA.scripted
  };

  var bookmark1066 = {
    id:'1066',
    systems:{ enable:['manorial_tenure','feudal_service','scutage','crown_bloc',
      'excommunication','abbeys','tournaments','great_holy_wars','guild_elections','royal_council','estates'] },
    name:'The Three Claimants',
    desc:'Harold wears England’s crown; Normandy and Norway have not yet crossed the sea.',
    date:{ year:1066, season:0, day:1 },
    era:'high_medieval',
    geography:'europe_regional',
    religiousHeads:{ catholic:'papacy_1066', sunni:'abbasid_1066' },
    provinces:provinces1066,
    realms:REALMS_1066,
    duchies:duchies1066,
    kingdoms:kingdoms1066,
    empires:empires1066,
    straits:copyPairs(FBDATA.straits),
    crossingClasses:copyValues(FBDATA.crossingClasses),
    scripted:[]
  };

  FBDATA.defaultBookmark = '867';
  FBDATA.bookmarks = {
    '867':bookmark867,
    '1066':bookmark1066
  };
})();
