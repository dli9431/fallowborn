/* Economy as data: market profiles.

   County markets (js/market.js) read the terrain output table, the demand
   ratios, the coastal and building production increments, the war shock and
   the seasonal price smoothing from the balance keys below. Every read goes
   through FB.balanceFor with the county's owner as the subject, so an era, a
   government form, a bookmark or a JSON mod's balance table can tune them;
   a market season compiles one profile per realm. These values are today's
   markets.

   The tables after the balance keys hold typed rows, all read by
   js/market.js and all open to JSON mods: terrain output rows over the
   balance table (marketTerrainOutput), demand profiles by culture and faith
   (marketDemandProfiles), declared shocks (marketShocks) and the endowment
   tables of single bookmark worlds (marketEndowmentWorlds). The default
   block holds the rows that reproduce the balance keys; the content block,
   the authored rows. docs/MODDING.md (Market profiles) records the fields. */
window.FBDATA = window.FBDATA || {};

Object.assign(FBDATA.balance, {
  /* Output per good for each terrain, as a share of the county's base
     amount. A county whose terrain has no row uses marketTerrainFallback's
     row; a good a row leaves out uses marketTerrainGoodFallback. */
  marketTerrainBaseOutput:{
    farmland:{ provisions:1.20, wares:0.34, materials:0.34, transport:0.36, luxuries:0.10 },
    forest:{ provisions:0.76, wares:0.34, materials:1.12, transport:0.68, luxuries:0.07 },
    hills:{ provisions:0.84, wares:0.43, materials:0.83, transport:0.80, luxuries:0.09 },
    mountains:{ provisions:0.54, wares:0.29, materials:0.93, transport:0.79, luxuries:0.07 },
    desert:{ provisions:0.34, wares:0.24, materials:0.34, transport:0.81, luxuries:0.11 },
    steppe:{ provisions:0.74, wares:0.25, materials:0.34, transport:1.22, luxuries:0.05 },
    marsh:{ provisions:0.79, wares:0.30, materials:0.64, transport:0.46, luxuries:0.05 },
    tundra:{ provisions:0.44, wares:0.24, materials:0.74, transport:0.55, luxuries:0.04 }
  },
  marketTerrainFallback:'hills',
  marketTerrainGoodFallback:0.1,
  /* Civilian demand per good as a share of the county's base amount. Food
     demand follows population instead; the luxury share is
     marketLuxuryDemandBase plus development times marketLuxuryDemandPerDev,
     at most marketLuxuryDemandCap more. A good with no ratio uses
     marketDemandFallbackRatio. */
  marketDemandRatios:{ wares:0.28, materials:0.22, transport:0.18 },
  marketLuxuryDemandBase:0.045,
  marketLuxuryDemandPerDev:0.006,
  marketLuxuryDemandCap:0.075,
  marketDemandFallbackRatio:0.1,
  /* Production modifiers: each standing non-fort building, the realm's trade
     technology weight, and the coastal bonus to food and transport. Output
     scales by marketDevOutputBase plus development times
     marketDevOutputStep. */
  marketBuildingOutputStep:0.012,
  marketTradeTechWeight:0.35,
  marketCoastalProvisions:0.08,
  marketCoastalTransport:0.05,
  marketDevOutputBase:0.86,
  marketDevOutputStep:0.025,
  /* The war disruption shock a contested county takes when hosts draw no
     provisions of their own, and how many seasons it lasts. */
  marketWarShockProduction:-0.25,
  marketWarShockDemand:0.12,
  marketWarShockFlow:-0.35,
  marketWarShockSeasons:2,
  /* A good whose stock covers less than this share of its reserve prices
     as a crisis; each season moves this share of the way to the new price. */
  marketCrisisRatio:0.25,
  marketPriceSmoothing:0.5
});

/* Default block: rows that reproduce the balance keys above. The balance
   table is the default terrain output, so no terrain row is needed; no
   shock is declared and every world uses data/markets.js endowments. */
FBDATA.marketTerrainOutput = {};
FBDATA.marketDemandProfiles = {
  customary_demand:{
    goods:{ provisions:1, wares:1, materials:1, transport:1, luxuries:1 }
  }
};
FBDATA.marketShocks = {};
FBDATA.marketEndowmentWorlds = {};

/* Content block: authored demand profiles, declared shocks and endowment
   tables join here. */

/* Demand by culture and faith. A faith or culture covers its descendants, so
   muslim and christian reach every school and church. Seasons are 0 (Spring)
   to 3 (Winter). The Islamic fast follows the lunar year, which a calendar
   season cannot name, so no row declares it. */
Object.assign(FBDATA.marketDemandProfiles, {
  muslim_wine_abstention:{ faiths:['muslim'], goods:{ luxuries:0.9 } },
  wine_lands_table:{
    cultures:['roman', 'greek', 'italian', 'occitan'], faiths:['christian', 'jewish'],
    goods:{ luxuries:1.1 }
  },
  lenten_fast:{ faiths:['christian'], seasons:[0], goods:{ provisions:0.95, luxuries:0.9 } },
  eastern_winter_fast:{
    faiths:['orthodox', 'chalcedonian', 'miaphysite', 'east_syriac', 'eastern',
      'aksumite_christian_476', 'caucasian_christian_476'],
    seasons:[3], goods:{ provisions:0.95 }
  },
  zoroastrian_spring_feasts:{ faiths:['zoroastrian'], seasons:[0], goods:{ provisions:1.05, luxuries:1.15 } },
  northern_yule_feasts:{ faiths:['germanic_pagan', 'norse_pagan'], seasons:[3],
    goods:{ provisions:1.05, wares:1.05 } },
  roman_town_wares:{ cultures:['roman'], goods:{ wares:1.1 } },
  byzantine_court_taste:{ cultures:['greek'], faiths:['orthodox', 'chalcedonian'], goods:{ luxuries:1.1 } },
  persian_luxury_taste:{ cultures:['persian'], goods:{ wares:1.05, luxuries:1.15 } },
  arab_cloth_taste:{ cultures:['arabic', 'andalusi', 'arabian_476'], goods:{ wares:1.1 } },
  steppe_remounts:{
    cultures:['turkic', 'magyar', 'khazar', 'central_steppe_476', 'oghuric_476', 'alan_476'],
    goods:{ materials:0.9, transport:1.2 }
  },
  northern_timber_building:{
    cultures:['norse', 'rus', 'finnic', 'sami', 'baltic'], goods:{ materials:1.1, luxuries:0.9 }
  }
});

/* Declared shocks. Places are county ids, which worlds share; a county a
   world lacks is inert. A row without places reaches every county. No row
   uses climate zones, which the later worlds do not assign by region. A dated
   row begins in each named season of its years and lasts duration seasons
   from there. */
(function () {
  const AUTUMN = 2, SUMMER = 1, SPRING = 0;
  const FRANKS = ['paris', 'chartres', 'sens', 'orleans', 'reims', 'troyes', 'chalons', 'tours',
    'amiens', 'rouen', 'aachen', 'cologne', 'mainz', 'trier', 'frankfurt'];
  const ENGLAND = ['winchester', 'salisbury', 'dorset', 'bath', 'london', 'canterbury', 'norwich',
    'ipswich', 'cambridge', 'lincoln', 'york'];
  const EGYPT = ['alexandria', 'rosetta', 'fustat', 'fayyum', 'asyut', 'luxor', 'aswan'];
  const NORTHWEST = FRANKS.concat(ENGLAND, ['bruges', 'ghent', 'arras', 'boulogne', 'utrecht',
    'amsterdam', 'bremen', 'hamburg', 'hannover', 'braunschweig', 'magdeburg', 'cashel', 'cork',
    'dublin', 'gwynedd', 'powys', 'scone', 'aberdeen', 'arhus', 'ribe', 'lund']);

  /* Harvest failures strike the food basket from autumn to the next summer. */
  function harvest(yearMin, yearMax, places, production, severe) {
    const row = { name:'Harvest failure', kind:'dated', yearMin:yearMin, yearMax:yearMax,
      seasons:[AUTUMN], duration:4, goods:['provisions'], production:production };
    if (places) row.places = places;
    if (severe) row.severe = true;
    return row;
  }
  /* A plague window slows work, buying and carriage in every good. */
  function plague(yearMin, yearMax, season, duration, where) {
    return Object.assign({ name:'Plague', kind:'dated', yearMin:yearMin, yearMax:yearMax,
      seasons:[season], duration:duration, production:-0.2, demand:-0.1, flow:-0.3 }, where);
  }
  /* A fair season draws cloth and valued goods along the roads each year. */
  function fair(name, season, yearMin, yearMax, places) {
    const row = { name:name, kind:'seasonal', seasons:[season], yearMin:yearMin, duration:1,
      places:places, goods:['wares', 'luxuries'], demand:0.1, flow:0.3 };
    if (yearMax !== null) row.yearMax = yearMax;
    return row;
  }

  Object.assign(FBDATA.marketShocks, {
    edessa_famine_500:harvest(500, 501, ['edessa', 'amida', 'harran'], -0.4, true),
    dimmed_sun_536:harvest(536, 537, null, -0.3, false),
    gaul_famine_585:harvest(585, 585, FRANKS.concat(['dijon', 'besancon', 'auxerre', 'bordeaux']), -0.35, false),
    year_of_ashes_638:{ name:'Drought of the Year of Ashes', kind:'dated', yearMin:638, seasons:[SUMMER],
      duration:4, places:['medina', 'mecca', 'yamama'], goods:['provisions'], production:-0.5, severe:true },
    frankish_famine_792:harvest(792, 793, FRANKS, -0.35, false),
    frankish_famine_805:harvest(805, 806, FRANKS, -0.3, false),
    frankish_famine_868:harvest(868, 868, FRANKS.concat(['dijon', 'besancon', 'auxerre']), -0.4, true),
    frankish_famine_873:harvest(873, 873, FRANKS, -0.3, false),
    hard_winter_927:harvest(927, 928,
      ['constantinople', 'adrianople', 'thessaloniki', 'smyrna', 'sardis', 'ephesos', 'caesarea'], -0.35, false),
    low_nile_967:harvest(967, 968, EGYPT, -0.4, true),
    western_famine_1005:harvest(1005, 1006, FRANKS.concat(ENGLAND), -0.35, false),
    low_nile_1065:harvest(1065, 1071, EGYPT, -0.3, false),
    western_famine_1094:harvest(1094, 1095,
      FRANKS.concat(['bruges', 'ghent', 'boulogne', 'arras', 'rennes', 'nantes']), -0.35, false),
    low_nile_1200:harvest(1200, 1201, EGYPT, -0.45, true),
    novgorod_famine_1230:harvest(1230, 1231, ['novgorod', 'ladoga', 'pskov'], -0.45, true),
    english_dearth_1258:harvest(1258, 1258, ENGLAND, -0.35, false),
    great_famine_1315:harvest(1315, 1316, NORTHWEST, -0.4, true),

    justinian_plague_541:plague(541, 543, SUMMER, 3, {}),
    amwas_plague_639:plague(639, 639, SPRING, 3,
      { places:['damascus', 'homs', 'jerusalem', 'acre', 'aleppo', 'antioch', 'mosul', 'kufa', 'basra'] }),
    yellow_plague_664:plague(664, 665, SUMMER, 3,
      { places:ENGLAND.concat(['cashel', 'cork', 'dublin']) }),
    byzantine_plague_746:plague(746, 747, SUMMER, 3,
      { places:['constantinople', 'athens', 'korinth', 'sparta', 'reggio', 'palermo'] }),
    english_pestilence_1087:plague(1087, 1087, SUMMER, 3, { places:ENGLAND }),
    black_death_1347:plague(1347, 1349, AUTUMN, 4, {}),

    st_denis_fair:fair('St Denis fair', AUTUMN, 630, 1400, ['paris']),
    thessaloniki_fair:fair('St Demetrios fair', AUTUMN, 900, null, ['thessaloniki']),
    winchester_fair:fair('St Giles fair', AUTUMN, 1096, null, ['winchester']),
    champagne_summer_fairs:fair('Champagne fair', SUMMER, 1150, 1300, ['troyes', 'reims', 'chalons']),
    champagne_autumn_fairs:fair('Champagne fair', AUTUMN, 1150, 1300, ['troyes', 'reims', 'chalons']),
    frankfurt_fair:fair('Frankfurt fair', AUTUMN, 1240, null, ['frankfurt'])
  });
})();

/* Endowment tables for the worlds whose duchy ids differ from those of
   data/markets.js (451 to 711). County ids are shared, so each county takes
   the regional advantages of its later duchy, without the trade and cloth
   centres that did not yet exist. Each entry replaces the county's
   data/markets.js entry in that world. */
(function () {
  const ENDOWED = [
    ['grain', 'paris chartres sens orleans fustat fayyum asyut luxor aswan qasr_ibrim kath_district'],
    ['grain wine_oil', 'reims troyes chalons bordeaux agen perigueux verona trento padova bari taranto ' +
      'foggia brindisi messina siracusa adrianople smyrna sardis ephesos tarsos adana valencia murcia ' +
      'denia albacete kairouan sanaa'],
    ['grain fisheries', 'rouen caen evreux bayeux lund rosetta basra wasit jenne_district'],
    ['grain fisheries luxury_entrepot', 'alexandria'],
    ['grain wool_textiles', 'ghent boulogne arras milano pavia brescia winchester salisbury dorset bath ' +
      'norwich ipswich cambridge isfahan qom mansura debal baghdad samarra'],
    ['grain wool_textiles fisheries', 'bruges'],
    ['grain pastoral', 'parma modena bologna ravenna kiev pereyaslavl kufa axum eastern_iran_oases ' +
      'gurganj_district najran_oasis'],
    ['grain pastoral wool_textiles', 'scarborough mosul hama manbij herat ghor'],
    ['grain pastoral wool_textiles luxury_entrepot', 'york aleppo'],
    ['grain pastoral fisheries', 'arhus viborg hedeby ribe'],
    ['grain pastoral wine_oil', 'shiraz istakhr'],
    ['grain timber metalworking', 'hamburg hannover braunschweig magdeburg praha plzen budejovice'],
    ['grain timber', 'amol gorgan'],
    ['grain metalworking', 'wroclaw'],
    ['grain horse_breeding wool_textiles', 'usrushana chach'],
    ['grain horse_breeding wool_textiles luxury_entrepot', 'samarkand bukhara'],
    ['grain wine_oil horse_breeding', 'sevilla cordoba ecija niebla'],
    ['grain wine_oil wool_textiles', 'homs'],
    ['grain wine_oil wool_textiles luxury_entrepot', 'damascus constantinople'],
    ['grain wine_oil luxury_entrepot', 'tunis palermo antioch'],
    ['grain salt_trade', 'garama'],
    ['wine_oil timber', 'dijon besancon auxerre'],
    ['wine_oil fisheries', 'arles marseille avignon nice athens thebes candia'],
    ['wine_oil', 'korinth sparta'],
    ['wine_oil wool_textiles', 'firenze pisa siena lucca'],
    ['wine_oil pastoral', 'reggio cosenza granada malaga almeria guadix fes'],
    ['wine_oil pastoral luxury_entrepot', 'tangier'],
    ['pastoral', 'awjila_oasis draa_oases ghadames_oasis gomal_valley nurata_foothills sarakhs_oasis ' +
      'shebar_valley tayma_oasis thar_margin'],
    ['pastoral fisheries', 'rennes nantes vannes scone dundee aberdeen cashel cork limerick visby zeila ' +
      'chad_lakeshore gao_district lower_syr_darya'],
    ['pastoral fisheries luxury_entrepot', 'aden'],
    ['pastoral fisheries wool_textiles', 'utrecht amsterdam groningen bremen'],
    ['pastoral fisheries horse_breeding', 'atil muscat nizwa sohar'],
    ['pastoral timber', 'skara'],
    ['pastoral timber metalworking', 'munich regensburg passau'],
    ['pastoral timber metalworking salt_trade', 'salzburg'],
    ['pastoral metalworking', 'gwynedd powys'],
    ['pastoral metalworking salt_trade', 'gyula cluj cagliari sassari'],
    ['pastoral horse_breeding', 'etelkoz bolghar bilyar caesarea medina yamama sarysu_corridor'],
    ['pastoral horse_breeding luxury_entrepot', 'mecca'],
    ['pastoral horse_breeding salt_trade', 'sijilmasa'],
    ['pastoral horse_breeding wool_textiles luxury_entrepot', 'merv'],
    ['pastoral wool_textiles', 'kerman bam'],
    ['pastoral wool_textiles luxury_entrepot', 'hormuz'],
    ['pastoral salt_trade', 'kumbi_district'],
    ['pastoral luxury_entrepot', 'palmyra_district'],
    ['timber metalworking fisheries', 'uppsala birka'],
    ['timber fisheries', 'novgorod ladoga pskov onega_district torne_district'],
    ['timber', 'upper_kama vychegda_district'],
    ['fisheries salt_trade', 'venezia'],
    ['salt_trade', 'siwa_oasis timbuktu_district']
  ];
  /* Umayyad Egypt and lower Iraq have their new garrison cities by 711. */
  const CHANGES_711 = {
    fustat:['grain', 'wool_textiles', 'luxury_entrepot'],
    basra:['grain', 'fisheries', 'luxury_entrepot']
  };
  function table(changes) {
    const counties = {};
    ENDOWED.forEach(function (row) {
      const types = row[0].split(' ');
      row[1].split(' ').forEach(function (id) { counties[id] = { add:types.slice() }; });
    });
    Object.keys(changes).forEach(function (id) { counties[id] = { add:changes[id].slice() }; });
    return { counties:counties };
  }
  ['451', '476', '493', '568', '634'].forEach(function (id) {
    FBDATA.marketEndowmentWorlds[id] = table({});
  });
  FBDATA.marketEndowmentWorlds['711'] = table(CHANGES_711);
})();
