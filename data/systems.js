/* Optional institutions. Defaults preserve the shared medieval engine;
   papal institutions additionally require an enabling faith. Eras, government
   forms, faiths, cultures and bookmarks switch systems on and off. */
window.FBDATA = window.FBDATA || {};

/* Whose faith and culture each system reads: the person, the ruler of the realm
   they live under, or the people of their county. Callings and church
   discipline are personal. A ruler decides which offices exist and what service
   is owed. A county keeps its own customs and bound dues. */
FBDATA.systemFollows = {
  papacy:'person', excommunication:'person', abbeys:'person', great_holy_wars:'person',
  event_religious_institutions:'person', event_religious_cases:'person', event_story_tracks:'person',
  public_offices:'ruler', roman_offices:'ruler', feudal_service:'ruler', scutage:'ruler',
  crown_bloc:'ruler', royal_council:'ruler', estates:'ruler', church_councils:'ruler',
  ruler_conversion:'ruler', tournaments:'ruler', event_governments:'ruler', event_authority:'ruler',
  event_federates:'ruler', event_mobile_confederations:'ruler', event_industry_laws:'ruler',
  event_works:'ruler',
  manorial_tenure:'county', colonate:'county', civic_institutions:'county',
  episcopal_sees:'county', guild_elections:'county', event_episcopal_claims:'county'
};

FBDATA.systems = {
  event_governments:{ id:'event_governments', eventReaderOwner:'governments', desc:'Government state conditions in events.', defaultEnabled:true, modules:['governments'] },
  event_authority:{ id:'event_authority', eventReaderOwner:'authority', desc:'Office and recognition state conditions in events.', defaultEnabled:true, modules:['authority'] },
  event_federates:{ id:'event_federates', eventReaderOwner:'federates', desc:'Federate contract state conditions in events.', defaultEnabled:true, modules:['federates'] },
  event_mobile_confederations:{ id:'event_mobile_confederations', eventReaderOwner:'mobile_confederations', desc:'Mobile coalition state conditions in events.', defaultEnabled:true, modules:['mobile_confederations'] },
  event_religious_institutions:{ id:'event_religious_institutions', eventReaderOwner:'religious_institutions', desc:'Institution membership state conditions in events.', defaultEnabled:true, modules:['religious_institutions'] },
  event_industry_laws:{ id:'event_industry_laws', eventReaderOwner:'industry_laws', desc:'Enterprise operating-law state conditions in events.', defaultEnabled:true, modules:['industry_laws'] },
  event_episcopal_claims:{ id:'event_episcopal_claims', eventReaderOwner:'episcopal_claims', desc:'Civil rent claim state conditions in events.', defaultEnabled:true, modules:['episcopal_claims'] },
  event_religious_cases:{ id:'event_religious_cases', eventReaderOwner:'religious_cases', desc:'Named religious case state conditions in events.', defaultEnabled:true, modules:['religious_cases'] },
  event_story_tracks:{ id:'event_story_tracks', eventReaderOwner:'story_tracks', desc:'Active story stage conditions in events.', defaultEnabled:true, modules:['stories'] },
  public_offices:{ id:'public_offices', desc:'Appointed public jurisdiction, audited receipts, service and sovereign recognition.', defaultEnabled:false, modules:['authority','treasury'] },
  roman_offices:{ id:'roman_offices', desc:'Scoped Roman offices, personal honors and contested imperial recognition.', defaultEnabled:false, modules:['authority'] },
  church_councils:{ id:'church_councils', desc:'Provincial gatherings of living bishops and protected congregations.', defaultEnabled:false, modules:['religion'] },
  ruler_conversion:{ id:'ruler_conversion', desc:'Public ruler conversion with court, church and community consequences.', defaultEnabled:false, modules:['religion','actions'] },
  civic_institutions:{ id:'civic_institutions', desc:'Site councils and senates with local bargains and consent.', defaultEnabled:false, modules:['institutions'] },
  episcopal_sees:{ id:'episcopal_sees', desc:'Local bishoprics and patriarchates with mediation and institutional standing.', defaultEnabled:false, modules:['institutions','model'], providesOrdination:true },
  manorial_tenure:{ id:'manorial_tenure', desc:'Customary dependent tenure and scheduled household duties.', defaultEnabled:true, modules:['events','actions','economy'], tenure:{} },
  colonate:{ id:'colonate', desc:'Roman land-bound tenancy, estate dues and release from registered dependency.', defaultEnabled:false, modules:['events','actions','economy'],
    tenure:{ estatePossessor:true, reviewDeedId:'review_colonate', blockedCareerRoles:['arms','clergy','cloister'],
      releaseRoutes:[
        { id:'military_service', careerId:'soldier', careerRank:'journeyman' },
        { id:'ordination', careerId:'priest', careerRank:'journeyman' },
        { id:'flight', eventId:'colonus_flight' }
      ] } },
  feudal_service:{ id:'feudal_service', desc:'Service charters and hereditary, life or fixed-term grants.', defaultEnabled:true, modules:['actions','lordships'] },
  scutage:{ id:'scutage', desc:'Silver in place of military service.', defaultEnabled:true, modules:['parliament','actions'] },
  crown_bloc:{ id:'crown_bloc', desc:'Political allegiance to the ruling house.', defaultEnabled:true, modules:['politics'] },
  papacy:{ id:'papacy', desc:'Papal obediences, investiture and the College of Cardinals.', defaultEnabled:false, modules:['papacy'] },
  excommunication:{ id:'excommunication', desc:'Religious sanctions and absolution.', defaultEnabled:true, modules:['papacy'] },
  abbeys:{ id:'abbeys', desc:'Endowed religious houses, their offices and residents.', defaultEnabled:true, modules:['abbeys'] },
  tournaments:{ id:'tournaments', desc:'Scheduled games and tournament invitations.', defaultEnabled:true, modules:['tournaments'] },
  great_holy_wars:{ id:'great_holy_wars', desc:'Religious-head calls and global holy-war campaigns.', defaultEnabled:true, modules:['holywar'] },
  guild_elections:{ id:'guild_elections', desc:'Fixed-term elections for guild leadership.', defaultEnabled:true, modules:['institutions'] },
  royal_council:{ id:'royal_council', desc:'Great officers and royal council decisions.', defaultEnabled:true, modules:['council','institutions'] },
  estates:{ id:'estates', desc:'The assembly of sworn lords and its motions.', defaultEnabled:true, modules:['parliament'] }
};

/* Economy as data: period council and assembly availability. A row makes a
   period council or assembly (FBDATA.periodCouncils, FBDATA.periodAssemblies)
   available for the player's realm by date, faith, culture or government
   form; the royal_council and estates systems above keep today's council and
   Estates. Each region keeps one block. FB.periodInstitution (js/council.js)
   opens the first matching row; none ships yet, and docs/MODDING.md (Economy
   as data) records the row shape. */
FBDATA.institutionAvailability = {
  /* West: councils and assemblies of data/councils_west.js. The first matching
     row of a kind wins, so the narrower dates and peoples come first. Council
     rows name the government forms that keep the royal council. Assembly rows
     name only the territorial form of 711 and later (and the assembly polity
     for the Althing): late antique realms seat no one in the Estates, and a
     motion begun by a lord their ladder does not seat is dropped. From 650,
     Anglo-Saxon, Norse and Celtic crowns keep the customary royal council;
     from 867 to 1095 the Latin and English assemblies keep the customary
     vote. */
  west_late_roman_court_row:{ institution:'west_late_roman_court', kind:'council', yearMax:649,
    cultures:['roman', 'gallo_roman', 'hispano_roman'],
    governmentForms:['territorial', 'regnum', 'roman_civic', 'federate_polity'] },
  west_successor_palace_row:{ institution:'west_successor_palace', kind:'council', yearMax:866,
    cultures:['gothic', 'vandal', 'burgundian', 'suevic', 'rugian', 'gepid', 'lombard', 'langobard_568'],
    governmentForms:['territorial', 'regnum', 'roman_civic', 'federate_polity'] },
  west_asturian_palace_row:{ institution:'west_successor_palace', kind:'council', yearMax:999,
    cultures:['iberian', 'basque'],
    governmentForms:['territorial', 'regnum', 'roman_civic', 'federate_polity'] },
  west_royal_hall_row:{ institution:'west_royal_hall', kind:'council', yearMax:649,
    cultures:['english', 'saxon_476', 'frisian_476', 'norse', 'north_germanic_476', 'gaelic',
      'brezhon', 'brittonic', 'pictish_476', 'northern_british_867'],
    governmentForms:['territorial', 'regnum', 'roman_civic', 'federate_polity'] },
  west_imperial_household_row:{ institution:'west_imperial_household', kind:'council', yearMin:1000,
    cultures:['german'],
    governmentForms:['territorial', 'regnum', 'roman_civic', 'federate_polity'] },
  west_iberian_household_row:{ institution:'west_iberian_household', kind:'council', yearMin:1000,
    cultures:['iberian', 'basque'],
    governmentForms:['territorial', 'regnum', 'roman_civic', 'federate_polity'] },
  west_high_household_row:{ institution:'west_high_household', kind:'council', yearMin:1000,
    cultures:['frankish', 'norman', 'occitan', 'italian'],
    governmentForms:['territorial', 'regnum', 'roman_civic', 'federate_polity'] },
  west_frankish_palace_row:{ institution:'west_frankish_palace', kind:'council', yearMax:999,
    cultures:['frankish', 'alamannic', 'elbegermanic_476', 'german', 'occitan', 'italian', 'norman',
      'ashkenazi'],
    governmentForms:['territorial', 'regnum', 'roman_civic', 'federate_polity'] },

  west_althing_row:{ institution:'west_althing', kind:'assembly', yearMin:930,
    cultures:['norse', 'north_germanic_476'], governmentForms:['assembly_polity'] },
  west_thing_row:{ institution:'west_thing', kind:'assembly',
    cultures:['norse', 'north_germanic_476'], governmentForms:['territorial'] },
  west_oenach_row:{ institution:'west_oenach', kind:'assembly',
    cultures:['gaelic', 'brezhon', 'brittonic', 'pictish_476', 'northern_british_867'],
    governmentForms:['territorial'] },
  west_wiec_row:{ institution:'west_wiec', kind:'assembly',
    cultures:['slavic'], faiths:['catholic'], governmentForms:['territorial'] },
  west_golden_bull_row:{ institution:'west_golden_bull_diet', kind:'assembly', yearMin:1222,
    cultures:['magyar'], faiths:['catholic'], governmentForms:['territorial'] },
  west_hungarian_council_row:{ institution:'west_hungarian_council', kind:'assembly', yearMax:1221,
    cultures:['magyar'], faiths:['catholic'], governmentForms:['territorial'] },
  west_cortes_row:{ institution:'west_cortes', kind:'assembly', yearMin:1188,
    cultures:['iberian', 'basque'], governmentForms:['territorial'] },
  west_great_council_row:{ institution:'west_great_council', kind:'assembly', yearMin:1096,
    cultures:['english', 'saxon_476', 'frisian_476'], governmentForms:['territorial'] },
  west_imperial_diet_row:{ institution:'west_imperial_diet', kind:'assembly', yearMin:1096,
    cultures:['german'], governmentForms:['territorial'] },
  west_parlamento_row:{ institution:'west_parlamento', kind:'assembly', yearMin:1096,
    cultures:['italian'], governmentForms:['territorial'] },
  west_royal_court_row:{ institution:'west_royal_court', kind:'assembly', yearMin:1096,
    cultures:['frankish', 'alamannic', 'elbegermanic_476', 'norman', 'occitan', 'iberian', 'basque',
      'ashkenazi'],
    governmentForms:['territorial'] },
  west_field_assembly_row:{ institution:'west_field_assembly', kind:'assembly', yearMax:866,
    cultures:['frankish', 'alamannic', 'elbegermanic_476'], governmentForms:['territorial'] },
  west_host_assembly_row:{ institution:'west_host_assembly', kind:'assembly', yearMax:866,
    cultures:['gothic', 'vandal', 'burgundian', 'suevic', 'rugian', 'gepid', 'lombard', 'langobard_568'],
    governmentForms:['territorial'] },
  west_early_witan_row:{ institution:'west_early_witan', kind:'assembly', yearMax:866,
    cultures:['english', 'saxon_476', 'frisian_476'], governmentForms:['territorial'] },
  west_witan_row:{ institution:'west_witan', kind:'assembly', yearMax:1095,
    cultures:['english', 'saxon_476', 'frisian_476'], governmentForms:['territorial'] },
  west_placitum_row:{ institution:'west_placitum', kind:'assembly',
    cultures:['roman', 'gallo_roman', 'hispano_roman', 'gothic', 'vandal', 'burgundian', 'suevic',
      'rugian', 'gepid', 'lombard', 'langobard_568', 'frankish', 'alamannic', 'elbegermanic_476',
      'german', 'norman', 'occitan', 'italian', 'iberian', 'basque', 'ashkenazi'],
    governmentForms:['territorial'] },

  /* East: councils and assemblies of data/councils_east.js. A council row
     reads the player's realm and an assembly row the liege's. The first match
     wins. Assemblies start at 650, when the Estates themselves do. Muslim
     rulers are left to other rows. */
  east_greek_consistory:{ institution:'east_consistory', kind:'council', yearMax:649,
    cultures:['greek'], faiths:['chalcedonian', 'nicene', 'miaphysite', 'orthodox', 'eastern'] },
  east_greek_court:{ institution:'east_byzantine_court', kind:'council', yearMin:650,
    cultures:['greek'], faiths:['chalcedonian', 'nicene', 'miaphysite', 'orthodox', 'eastern'] },
  east_georgian_eristavis:{ institution:'east_eristavi_council', kind:'council', yearMax:799,
    cultures:['georgian'] },
  east_georgian_darbazi_court:{ institution:'east_darbazi', kind:'council', yearMin:800,
    cultures:['georgian'] },
  east_armenian_council:{ institution:'east_nakharar_council', kind:'council', cultures:['armenian'] },
  east_rus_council:{ institution:'east_prince_council', kind:'council', cultures:['rus'] },
  east_varangian_council:{ institution:'east_prince_council', kind:'council', yearMax:1099,
    cultures:['norse'], faiths:['slavic_pagan', 'orthodox'] },
  east_slavic_early_council:{ institution:'east_prince_council', kind:'council', yearMax:649,
    cultures:['slavic'] },
  east_slavic_boyar_council:{ institution:'east_boyar_council', kind:'council',
    cultures:['slavic'], faiths:['orthodox'] },
  east_slavic_pagan_council:{ institution:'east_prince_council', kind:'council',
    cultures:['slavic'], faiths:['slavic_pagan'] },
  east_slavic_ducal_council:{ institution:'east_ducal_council', kind:'council',
    cultures:['slavic'], faiths:['catholic'] },
  east_northern_chiefs:{ institution:'east_chiefs_council', kind:'council',
    cultures:['baltic', 'finnic', 'sami'] },
  /* Sky worship is the steppe's own, whatever the ruler's culture. */
  east_steppe_sky_council:{ institution:'east_kurultai', kind:'council', faiths:['tengri'] },
  east_steppe_early_council:{ institution:'east_kurultai', kind:'council', yearMax:899,
    cultures:['turkic', 'khazar'] },
  east_steppe_later_council:{ institution:'east_kurultai', kind:'council',
    cultures:['turkic', 'khazar'], faiths:['jewish', 'orthodox'] },

  east_darbazi_sitting:{ institution:'east_darbazi_assembly', kind:'assembly', yearMin:650,
    cultures:['georgian'] },
  east_armenian_assembly:{ institution:'east_nakharar_assembly', kind:'assembly', yearMin:650,
    cultures:['armenian'] },
  east_rus_veche:{ institution:'east_veche', kind:'assembly', yearMin:650, cultures:['rus'] },
  east_varangian_veche:{ institution:'east_veche', kind:'assembly', yearMin:650, yearMax:1099,
    cultures:['norse'], faiths:['slavic_pagan', 'orthodox'] },
  east_slavic_boyar_assembly:{ institution:'east_boyar_assembly', kind:'assembly', yearMin:650,
    cultures:['slavic'], faiths:['orthodox'] },
  east_slavic_veche:{ institution:'east_veche', kind:'assembly', yearMin:650,
    cultures:['slavic'], faiths:['slavic_pagan'] },
  east_slavic_wiec:{ institution:'east_wiec', kind:'assembly', yearMin:650,
    cultures:['slavic'], faiths:['catholic'] },
  east_northern_assembly:{ institution:'east_folk_assembly', kind:'assembly', yearMin:650,
    cultures:['baltic', 'finnic', 'sami'] },
  east_steppe_sky_assembly:{ institution:'east_kurultai_assembly', kind:'assembly', yearMin:650,
    faiths:['tengri'] },
  east_steppe_early_assembly:{ institution:'east_kurultai_assembly', kind:'assembly', yearMin:650,
    yearMax:899, cultures:['turkic', 'khazar'] },
  east_steppe_later_assembly:{ institution:'east_kurultai_assembly', kind:'assembly', yearMin:650,
    cultures:['turkic', 'khazar'], faiths:['jewish', 'orthodox'] },

  /* South: councils and assemblies of data/councils_south.js. Muslim rulers of
     any people read the diwan and the majlis (the Fatimid offices come first
     for their own imams, and from 1096, a date that records the Fatimid
     caliphate only as Shia, for Arab Shia courts until the dynasty ends in
     1171); Zoroastrian Persian kings keep the Sasanian offices and great
     houses; Ethiopian rulers of another faith than Islam hold their own court.
     Faiths are matched by exact id, so every dated variant is listed. */
  south_fatimid_council:{ institution:'fatimid_diwan', kind:'council',
    faiths:['ismaili_fatimid'], yearMin:909, yearMax:1171 },
  south_fatimid_shia_council:{ institution:'fatimid_diwan', kind:'council',
    faiths:['shia'], cultures:['arabic'], yearMin:1096, yearMax:1171 },
  south_diwan_council:{ institution:'islamic_diwan', kind:'council',
    faiths:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi',
      'imami_pre_occultation', 'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204',
      'ismaili_tayyibi_1204', 'umayyad_sunni_711', 'early_islam_634', 'medinan_court_634'] },
  south_sasanian_council:{ institution:'sasanian_offices', kind:'council',
    faiths:['zoroastrian', 'zoroastrian_sasanian_476', 'zoroastrian_sasanian_scaffold_451',
      'zoroastrian_sasanian_634'], cultures:['persian'] },
  south_ethiopian_council:{ institution:'ethiopian_court', kind:'council',
    cultures:['abyssinian', 'aksumite_476'] },
  south_majlis_assembly:{ institution:'islamic_majlis', kind:'assembly',
    faiths:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi',
      'imami_pre_occultation', 'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204',
      'ismaili_tayyibi_1204', 'umayyad_sunni_711', 'early_islam_634', 'medinan_court_634'] },
  south_sasanian_assembly:{ institution:'sasanian_grandees', kind:'assembly',
    faiths:['zoroastrian', 'zoroastrian_sasanian_476', 'zoroastrian_sasanian_scaffold_451',
      'zoroastrian_sasanian_634'], cultures:['persian'] },
  south_ethiopian_assembly:{ institution:'ethiopian_gathering', kind:'assembly',
    cultures:['abyssinian', 'aksumite_476'] }
};
