FB.bookmarkSources.stage({"source":"data/county_names_476.js","bookmarks":["476"],"catalogs":["aristocraticProfiles"],"shared":[]}, function (FBDATA) {
/* =========================================================================
   Fallowborn - COUNTY AND REALM NAMES FOR THE CURRENT 476 WORLD
   =========================================================================
   Replaces authored descriptions ("Leine communities") with names from the
   period. Only the current 476 revision changes: ids, owners, sites and every
   saved reference stay. The counties and realms of the retained 476 baseline,
   the jewish_samaritan_v3 revision and other dates keep their own names.

   A county may take a town, a people, a river or a region, as Parisii and
   Arverni already do. A realm that only repeated its capital county's
   description follows that county's new name. This file loads after
   data/settlement_heads_476.js, whose main settlements name the councils and
   congregations that used to repeat the county's description. */
'use strict';
var COUNTIES = {
  /* In use in a span that includes 476, or recorded by AD 650, mostly from
     Pleiades (https://pleiades.stoa.org, CC BY 3.0). Peoples and rivers have
     coarse positions and some placements are debated. */
  period:{
    /* Hispania, Gaul and the Rhine */
    ourense:'Aurium', oviedo:'Asturia', zamora:'Ocelum Duri', burgos:'Turmogidi',
    santander:'Cantabri', alava:'Veleia', avila:'Avila', caceres:'Norba',
    logrono:'Vareia', aragon:'Iacca', almeria:'Turaniana', cuenca:'Celtiberia',
    guadalajara:'Arriaca', badajoz:'Plagiaria', silves:'Cuneus', albacete:'Saltigi',
    tudela:'Cascantum', urgell:'Urgellum',
    caen:'Viducasses', blois:'Blesum', bruges:'Menapii', ghent:'Tornacum', quimper:'Osismii',
    st_brieuc:'Coriosolites', le_puy:'Anicium', nancy:'Leuci', luxembourg:'Andethanna',
    liege:'Tungri', utrecht:'Traiectum', groningen:'Frisii', bremen:'Angrivarii',
    hamburg:'Saxones', frankfurt:'Bucinobantes', nurnberg:'Raetovarii', bamberg:'Armalausi',
    ulm:'Piniana', freiburg:'Brisigavi', magdeburg:'Albis', erfurt:'Thuringi',
    /* Africa and Egypt */
    sirte:'Macomades', tahert:'Bavares', barqa:'Berenice', rosetta:'Bolbitine', luxor:'Thebae',
    sale:'Sala', draa_oases:'Daras', ghadames_oasis:'Cidamus', awjila_oasis:'Augila',
    siwa_oasis:'Ammon', dongola:'Makouria', soba:'Alodia', lalibela:'Agau',
    /* Italy, the Danube and the Balkans */
    foggia:'Arpi', moson:'Ad Flexum', ioannina:'Epirus', ras:'Dardania', bosna:'Hedum',
    olomouc:'Quadi', bratislava:'Gerulata', wroclaw:'Silingae', plock:'Vistula', gdansk:'Vidivarii',
    /* Britain and Ireland */
    cornwall:'Dumnonii', tamworth:'Letocetum', nottingham:'Margidunum', worcester:'Dobunni',
    warwick:'Alauna', northampton:'Bannaventa', bedford:'Catuvellauni', cambridge:'Duroliponte',
    stamford:'Corieltauvi', gwynedd:'Venedotia', cardigan:'Demetae', cardiff:'Tamium',
    bamburgh:'Votadini', durham:'Vedra', stirling:'Bodotria', glasgow:'Clota',
    ipswich:'Combretovium', lewes:'Anderida', dundee:'Tava', elgin:'Loxa', iona:'Malaios',
    man:'Manavia', wexford:'Laigin',
    /* Scandinavia, mostly Jordanes */
    viborg:'Iutae', hedeby:'Angli', roskilde:'Dani', skara:'Gautoi', vaxjo:'Finnaithae',
    kalmar:'Theustes', visby:'Vagoth', birka:'Suehans', agder:'Augandzi', bergen:'Arochi',
    oslo:'Raumarici', tonsberg:'Grannii', halogaland:'Adogit', torne_district:'Screrefennae',
    /* The Baltic, the forest and the steppe */
    sambia:'Aestii', natangia:'Galindae', tartu:'Thiudos', hame:'Finni', smolensk:'Neuri',
    minsk:'Venethi', rostov:'Merens', suzdal:'Mordens', beloozero:'Vas', onega_district:'Aunxis',
    kiev:'Borysthenes', pereyaslavl:'Antes', chernigov:'Geloni', kursk:'Melanchlaeni',
    volodymyr:'Oium', lutsk:'Sclaveni', bolghar:'Rha', bilyar:'Rogas', sarkel:'Tanais',
    tmutarakan:'Hermonassa', atil:'Onoguri', samandar:'Sabiri',
    /* The Caucasus, Mesopotamia and Iran */
    magas:'Alani', derbent:'Tzur', sukhumi:'Sebastopolis', tbilisi:'Mtskheta', van:'Tosp', kars:'Kars',
    samarra:'Charcha', kufa:'Hirta', wasit:'Kashkar', qazvin:'Shad Shapur', qom:'Goyman',
    ardabil:'Ardabil', shiraz:'Pars', bam:'Bam', hormuz:'Harmozia', rasht:'Gelae',
    central_iran_oases:'Kashan', nishapur:'Nev-Shapur', bust:'Erymandros',
    /* Central Asia, the Indus and Arabia */
    kandahar:'Arachosia', ghazni:'Gazaca', kabul:'Kabul', shebar_valley:'Paropamisadae',
    bamiyan:'Bamikan', usrushana:'Ustrushana', chach:'Chach', nurata_foothills:'Abii',
    lower_syr_darya:'Iaxartes', tiz:'Makran', panjgur:'Gedrosia', qusdar:'Turan',
    mansura:'Sindhu', debal:'Patalene', mecca:'Macoraba', yamama:'Yamama', qatif:'Qatif',
    sanaa:'Sanaa', muscat:'Mazun', sohar:'Sohar'
  },
  /* Recorded earlier in antiquity, or in Pleiades without a date. Some may
     have been out of use by 476, and several placements are loose. */
  earlier:{
    szekesfehervar:'Valeria', scarborough:'Gabrantovices', lancaster:'Setantii', whithorn:'Novantae',
    scone:'Venicones', aberdeen:'Taexali', inverness:'Decantae', lewis:'Dumna',
    dublin:'Eblani', cork:'Iverni', galway:'Auteini',
    arhus:'Charudes', ribe:'Sabalingii', amsterdam:'Flevum', hannover:'Cherusci',
    braunschweig:'Dulgubnii', wurzburg:'Moenus', munich:'Isara', leipzig:'Salas', meissen:'Sudeta',
    mecklenburg:'Varini', lubeck:'Reudigni', veligrad:'Marus', nitra:'Granua', brno:'Eburodunum',
    praha:'Boihaemum', plzen:'Marcomanni', budejovice:'Campi', gyula:'Apulum', cluj:'Napoca',
    poznan:'Lugii', gniezno:'Helvecones', krakow:'Carrodunum', szczecin:'Viadua',
    samogitia:'Chronos', vilnius:'Rudon', riga:'Chesinos', jersika:'Turuntus',
    tallinn:'Carbones', turku:'Aeningia', kexholm:'Careotae', turov:'Amadoca',
    etelkoz:'Axiaces', upper_kama:'Thyssagetae', sarysu_corridor:'Kangju',
    ani:'Shirak', eastern_iran_oases:'Tabikene', ghor:'Parautoi', bukhara:'Bukhara',
    sarakhs_oasis:'Sarakhs', gomal_valley:'Gomati', thar_margin:'Maru',
    shibam:'Hadramawt', nizwa:'Omana', zeila:'Avalites', aghmat:'Atlas', sijilmasa:'Ger',
    jenne_district:'Nigritae', chad_lakeshore:'Agisymba'
  },
  /* First recorded later than 650, the oldest local name found. */
  later:{
    cashel:'Caisel', ulaid:'Ulaid', tir_eoghain:'Ailech', tara:'Temair', kilkenny:'Osraige',
    tuam:'Connachta', roscommon:'Cruachain', limerick:'Luimnech',
    stavanger:'Holmrygir', trondheim:'Throwend', norrland:'Haelsings',
    savo:'Saimaa', novgorod:'Ilmen', ladoga:'Aldeigja', pskov:'Pleskov', polotsk:'Vaina',
    vitebsk:'Luchesa', vychegda_district:'Beormas', gao_district:'Kawkaw'
  }
};
var REALMS = {
  /* Britain and Ireland */
  dumnonia_476:'Dumnonia', british_interior_476:'Midland Britons', welsh_britons_476:'Western Britons',
  northern_britons_476:'Northern Britons', kentish_settlers_476:'Kentish Jutes',
  eastern_settlers_476:'East Angles', southern_settlers_476:'South Saxons',
  tay_476:'Venicones', dee_476:'Taexali', moray_476:'Decantae', hebrides_476:'Ebudes', man_476:'Manavia',
  ulaid_local_476:'Ulaid', tir_eoghain_local_476:'Ailech', tara_local_476:'Temair',
  dublin_local_476:'Eblani', kilkenny_local_476:'Osraige', wexford_local_476:'Laigin',
  galway_local_476:'Auteini', tuam_local_476:'Connachta', roscommon_local_476:'Cruachain',
  cork_local_476:'Iverni', limerick_local_476:'Luimnech',
  /* Gaul, Hispania and Africa */
  basques_476:'Vascones', cantabri_476:'Cantabri', armorica_476:'Armoricans', tingitana_476:'Tingitana',
  atlas_476:'Atlas', bouregreg_476:'Sala', tafilalt_476:'Ger',
  /* The north */
  danes_476:'Danes', geats_476:'Geats', svear_476:'Svear', gotland_476:'Vagoth',
  norwegian_coast_476:'Arochi', halogaland_476:'Adogit', norrland_476:'Haelsings',
  /* Germania and the Danube */
  frisian_coast_476:'Frisians', saxon_coast_476:'Old Saxons', main_476:'Bucinobantes',
  middle_rhine_476:'Mogontiacum', upper_alamannic_476:'Upper Alamanni', raetian_476:'Raetians',
  thuringian_districts_476:'Thuringians', morava_476:'Quadi', middle_danube_476:'Danubian Suebi',
  bohemian_476:'Boihaemum', baltic_coast_476:'Varini', warta_476:'Lugii', middle_vistula_476:'Vistula',
  upper_vistula_476:'Carrodunum', southern_baltic_476:'Vidivarii',
  /* The Baltic, the forest and the steppe */
  sambia_communities_476:'Aestii', natangia_communities_476:'Galindae', samogitia_communities_476:'Chronos',
  vilnius_communities_476:'Rudon', riga_communities_476:'Chesinos', jersika_communities_476:'Turuntus',
  north_coast_476:'Carbones', ilmen_476:'Ilmen', upper_volga_476:'Merens', upper_dnieper_476:'Neuri',
  middle_dnieper_476:'Antes', pripet_476:'Sclaveni', lower_dnieper_476:'Axiaces', lower_don_476:'Tanais',
  lower_volga_476:'Onoguri', middle_volga_476:'Rha', taman_coast_476:'Hermonassa',
  /* The Caucasus and the east */
  kartli_476:'Kartli', lazica_476:'Lazica', abazgia_476:'Abazgia', caucasus_passes_476:'Alans',
  hephthalite_bactria_476:'Hephthalites', ghor_476:'Parautoi', arghandab_476:'Arachosia',
  kabul_476:'Kabul', bukhara_court_476:'Bukhara', samarkand_court_476:'Samarkand',
  usrushana_court_476:'Ustrushana', chach_court_476:'Chach', makran_476:'Makran', lower_indus_476:'Sindhu',
  /* Arabia and the Nile */
  western_arabia_476:'Macoraba', yathrib_476:'Yathrib', yamama_476:'Yamama', eastern_arabia_476:'Qatif',
  himyar_476:'Himyar', oman_coast_476:'Mazun', oman_inland_476:'Omana', middle_nile_476:'Makouria',
  blue_nile_476:'Alodia', aksum_476:'Aksum', horn_highlands_476:'Agau', gulf_aden_476:'Avalites'
};
var wider = FBDATA.bookmarkWider476, revision = FBDATA.bookmarks['476'].revisions[wider.revision];
var layout = FBDATA.settlementLayouts[wider.layoutId];
var names = {}, described = {}, used = {};
Object.keys(COUNTIES).forEach(function (group) {
  Object.keys(COUNTIES[group]).forEach(function (pid) {
    if (names[pid]) throw new Error('476 county named twice: ' + pid);
    names[pid] = COUNTIES[group][pid];
  });
});
revision.provinces = revision.provinces.map(function (p) {
  var name = names[p.id];
  if (!name) return p;
  if (p.wasteland) throw new Error('Named 476 county is not inhabited: ' + p.id);
  used[p.id] = 1;
  described[p.id] = p.name;
  return Object.assign({}, p, { name:name,
    names:[{ from:wider.nameWindow.from, to:wider.nameWindow.to, name:name }] });
});
Object.keys(names).forEach(function (pid) {
  if (!used[pid]) throw new Error('Unknown 476 county name: ' + pid);
});
var renamed = {};
revision.realms = revision.realms.map(function (realm) {
  var name = REALMS[realm.id];
  if (name) renamed[realm.id] = 1;
  else if (realm.capital && described[realm.capital] === realm.name) name = names[realm.capital];
  return name ? Object.assign({}, realm, { name:name }) : realm;
});
Object.keys(REALMS).forEach(function (id) {
  if (!renamed[id]) throw new Error('Unknown 476 realm name: ' + id);
});
/* Councils and congregations are named for the settlement where they meet. */
var institutions = Object.assign({}, revision.localInstitutions);
Object.keys(institutions).forEach(function (id) {
  var row = institutions[id], pid = row && row.provinceId;
  if (pid && described[pid] && row.city === described[pid]) {
    institutions[id] = Object.assign({}, row, { city:layout[pid][0].name });
  }
});
revision.localInstitutions = institutions;
/* A generated magnate house takes its county's name. The jewish_samaritan_v3
   revision shares these actors and this profile, whose houses must agree, so
   both change together. Existing campaigns keep the house they saved. */
var magnates = wider.aristocracy.magnates, profile = FBDATA.aristocraticProfiles[wider.aristocracy.id];
magnates.counties.forEach(function (pid) {
  if (!names[pid]) return;
  [magnates.actorSuffix, magnates.actorSuffix + magnates.heirSuffix].forEach(function (suffix) {
    revision.opening.actors[pid + suffix].dyn = names[pid];
  });
});
FBDATA.aristocraticProfiles[wider.aristocracy.id] = Object.assign({}, profile, {
  interests:profile.interests.map(function (row) {
    return magnates.counties.indexOf(row.provinceId) >= 0 && names[row.provinceId]
      ? Object.assign({}, row, { name:names[row.provinceId], dynasty:names[row.provinceId] }) : row;
  })
});
});
