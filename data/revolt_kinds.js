/* Revolt kinds: what a revolt demands, who may rise, how it spreads, the
   rebel realm it raises and how each side may answer it, keyed by permanent
   kind id. The default kind is commons_tax, the commons revolt over tax
   privileges. js/rebellions.js compiles the table (FB.revoltKind); the
   commons uprising of js/institutions.js reads the same rows.
   docs/designs/war.md (Revolt kinds) gives the record shape and
   docs/MODDING.md (Revolt kinds) the fields a mod may set. Omitted thresholds
   read the revolt balance keys of data/map_data.js. */
window.FBDATA = window.FBDATA || {};

FBDATA.revoltKinds = {
  /* ----- Default revolt kind ----- */
  commons_tax:{
    name:'Commons revolt',
    desc:'The commons of a county refuse the tax burden and demand a remission. Pressed hard enough, they take up arms.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'tax_concession' }, mismatch:null,
      taxBurden:true, exempt:['confirmed_custom'] },
    eligibility:{},
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ government:null, culture:null, faith:null, color:'#a94032', independentColor:'#a96f42' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:0 },
    responses:{
      player:[ { id:'concede', cost:1 }, { id:'negotiate', cost:1, chance:0 }, { id:'suppress', cost:1, chance:0 } ],
      ai:{ negotiate:1, suppress:1, concede:0 }
    },
    events:{}
  },
  /* ----- end default revolt kind ----- */

  /* ----- West revolt kinds ----- */
  /* These are the risings behind the dated West uprisings of
     data/uprisings.js. The monthly scan opens one only in a county whose
     support has reached the floor of -100. musterSupport 20 lets a dated
     uprising take up arms in any county that is not well disposed. The year
     limits leave the 867 and 1066 openings to the commons revolt. A kind
     with an office victory needs a leader, so only a dated uprising (or
     FB.startRevolt) raises it. None demands a privilege the commons
     petition for. */
  bagaudae:{
    name:'Bagaudae rising',
    desc:'Country people of the failing Roman West drive off the collectors and the recruiters and look after their own valleys.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'levy_exemption' }, mismatch:null,
      taxBurden:true, exempt:['levy_exemption'] },
    eligibility:{ eras:['late_antique'], yearMin:452, yearMax:475, cultures:['roman', 'brezhon', 'basque'] },
    discoverySupport:-100, musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ government:null, culture:'county', faith:'county', color:'#8a6a2f', independentColor:'#9c8247' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-5 },
    responses:{
      player:[ { id:'concede', cost:1 }, { id:'negotiate', cost:1, chance:-0.05 }, { id:'suppress', cost:1.2, chance:0 } ],
      ai:{ negotiate:1, suppress:3, concede:0 }
    },
    events:{ begins:'bagaudae_begins' },
    news:{ muster:'Bagaudae gather in {county}: {men} armed country people defy {realm}.',
      independence:'The Bagaudae of {counties} hold their country under a leader of their own.' }
  },
  commune_rising:{
    name:'Commune rising',
    desc:'Townspeople swear a commune together and demand a charter for their market.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'market_charter' }, mismatch:null,
      taxBurden:true, exempt:['market_charter'] },
    eligibility:{ yearMin:1069,
      cultures:['roman', 'basque', 'iberian', 'occitan', 'italian', 'lombard', 'frankish', 'german', 'norman', 'english'] },
    discoverySupport:-100, musterSupport:20,
    spread:{ adjacent:false, support:0 },
    rebelRealm:{ government:null, culture:'county', faith:'county', color:'#3f7f8c', independentColor:'#52929f' },
    victory:{ kind:'privilege', id:'market_charter' },
    defeat:{ supportChange:-10 },
    responses:{
      player:[ { id:'concede', cost:0.8 }, { id:'negotiate', cost:1, chance:0.1 }, { id:'suppress', cost:1, chance:0 } ],
      ai:{ negotiate:2, suppress:1, concede:1 }
    },
    events:{ begins:'commune_begins' },
    news:{ muster:'The sworn commune of {county} arms {men} townspeople against {realm}.',
      granted:'The commune of {counties} wins its market charter from {realm}.' }
  },
  folk_rising:{
    name:'Folk rising',
    desc:'The free people of the villages rise to keep their old custom against new lords and new dues.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'levy_exemption' }, mismatch:null,
      taxBurden:true, exempt:['levy_exemption'] },
    eligibility:{ yearMin:801, yearMax:850, cultures:['german', 'english', 'brezhon', 'gaelic'] },
    discoverySupport:-100, musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ government:null, culture:'county', faith:'county', color:'#5f7a3a', independentColor:'#758f4f' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-10 },
    responses:{
      player:[ { id:'concede', cost:1 }, { id:'negotiate', cost:1, chance:-0.05 }, { id:'suppress', cost:1, chance:-0.05 } ],
      ai:{ negotiate:1, suppress:3, concede:0 }
    },
    events:{ begins:'folk_rising_begins' },
    news:{ muster:'The free people of {county} take up arms, {men} strong, against {realm}.' }
  },
  heretic_rising:{
    name:'Rising of the Good Men',
    desc:'Towns and lords of the south shelter the Good Men, whom the Church calls heretics, and turn out those sent to root them out.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'levy_exemption' }, mismatch:null,
      taxBurden:false, exempt:['levy_exemption'] },
    eligibility:{ yearMin:1209, yearMax:1255, cultures:['occitan'] },
    discoverySupport:-100, musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ government:null, culture:'county', faith:'county', color:'#7a4f86', independentColor:'#8e649a' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-15 },
    responses:{
      player:[ { id:'concede', cost:1 }, { id:'negotiate', cost:1.2, chance:-0.1 }, { id:'suppress', cost:1.3, chance:-0.05 } ],
      ai:{ negotiate:1, suppress:3, concede:0 }
    },
    events:{ begins:'heretic_begins' },
    news:{ muster:'The towns of {county} close ranks around the Good Men and arm {men} against {realm}.' }
  },
  jarl_rising:{
    name:'Jarls’ revolt',
    desc:'Jarls and great farmers refuse a king who would bind their land to him.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'levy_exemption' }, mismatch:null,
      taxBurden:false, exempt:['levy_exemption'] },
    eligibility:{ yearMin:870, cultures:['norse'] },
    discoverySupport:-100, musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ government:null, culture:'county', faith:'county', color:'#3d5f7d', independentColor:'#547693' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-5 },
    responses:{
      player:[ { id:'concede', cost:1 }, { id:'negotiate', cost:1, chance:0.05 }, { id:'suppress', cost:1.2, chance:0 } ],
      ai:{ negotiate:1, suppress:2, concede:0 }
    },
    events:{ begins:'jarl_begins' },
    news:{ muster:'The jarls of {county} gather {men} sworn followers against {realm}.' }
  },
  magnate_rising:{
    name:'Magnates’ revolt',
    desc:'A great family or a rival claimant gathers its clients and demands office and favour with arms in hand.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'levy_exemption' }, mismatch:null,
      taxBurden:false, exempt:['levy_exemption'] },
    eligibility:{},
    discoverySupport:-100, musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ government:null, culture:'leader', faith:'leader', color:'#8c3f5c', independentColor:'#a0566f' },
    victory:{ kind:'office', id:'public_governor' },
    defeat:{ supportChange:0 },
    responses:{
      player:[ { id:'concede', cost:1.2 }, { id:'negotiate', cost:1.2, chance:0.1 }, { id:'suppress', cost:1, chance:0 } ],
      ai:{ negotiate:2, suppress:2, concede:1 }
    },
    events:{ begins:'magnate_begins' },
    news:{ muster:'A great man’s clients muster {men} strong in {county} against {realm}.',
      granted:'The rebel leader of {counties} wins office and favour from {realm}.' }
  },
  /* ----- end West revolt kinds ----- */

  /* ----- East revolt kinds ----- */
  /* Byzantine, Caucasian, Slavic, Baltic, steppe and Uralic peoples.
     The dated kinds below ask for an office for their leader, so the monthly
     scan never raises them: they start from the East uprisings of
     data/uprisings.js. Their muster threshold lets a county rise at whatever
     support the uprising row accepts. east_ancestral_custom is the one East
     kind the monthly scan and a commons petition may also raise. */
  east_army_proclamation:{
    name:'Army proclamation',
    desc:'A provincial army proclaims against the court and holds its district for its own commander.',
    grievance:{ support:'county', demand:{ kind:'office', id:'patricius' }, taxBurden:true },
    eligibility:{ cultures:['greek'] },
    musterSupport:100, cooldownDays:1800,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'county', color:'#7a2e6b', independentColor:'#8a4a7c' },
    defeat:{ supportChange:-5 },
    responses:{ ai:{ negotiate:1, suppress:3, concede:0 } },
    news:{
      muster:'The army in {county} proclaims its own commander and musters {men} men against {realm}.',
      independence:'The soldiers hold {counties} for their commander, who rules it apart from the court.'
    }
  },
  east_faction_riot:{
    name:'Rising of the circus factions',
    desc:'The circus factions and the city crowd take the streets and demand that the hated officials give way to one of their own.',
    grievance:{ support:'county', demand:{ kind:'office', id:'urban_prefect' }, taxBurden:true },
    victory:{ kind:'office', id:'urban_prefect' },
    eligibility:{ cultures:['greek'] },
    musterSupport:100, activeDays:90, cooldownDays:1800,
    spread:{ adjacent:false },
    rebelRealm:{ culture:'county', faith:'county', color:'#2f6d5a', independentColor:'#3f7d6a' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:2, suppress:2, concede:1 } },
    news:{
      muster:'The circus factions of {county} arm {men} rioters against {realm}.',
      occupied:'The factions hold {county}. Collection and muster cease until the city is recovered.',
      granted:'The crowd of {counties} forces {realm} to accept its man as prefect.'
    }
  },
  east_highland_princes:{
    name:'Rising of the highland princes',
    desc:'The princely houses of the mountains throw off a distant overlord and answer to their own.',
    grievance:{ support:'county', demand:{ kind:'office', id:'patricius' }, taxBurden:true },
    eligibility:{ cultures:['armenian', 'georgian'] },
    musterSupport:100, cooldownDays:1800,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'county', color:'#8a5a24', independentColor:'#9b6c36' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:2, suppress:1, concede:1 } },
    news:{
      muster:'The princes of {county} gather {men} horse and foot against {realm}.',
      independence:'The highland houses of {counties} now rule themselves.'
    }
  },
  east_boyar_rising:{
    name:'Rising of the boyars',
    desc:'The great households refuse the ruler’s new order and take the field with their retainers.',
    grievance:{ support:'county', demand:{ kind:'office', id:'judicial_vicar' }, taxBurden:true },
    eligibility:{ cultures:['slavic', 'turkic'] },
    musterSupport:100, cooldownDays:1800,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'county', color:'#5c3a22', independentColor:'#73503a' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:1, suppress:2, concede:0 } },
    news:{
      muster:'The great households of {county} arm {men} retainers against {realm}.',
      independence:'The rebel households of {counties} set up a ruler of their own.'
    }
  },
  east_town_assembly:{
    name:'Rising of the town assembly',
    desc:'The bell calls the townsfolk together, and the assembly turns out the ruler’s men to choose its own.',
    grievance:{ support:'county', demand:{ kind:'office', id:'defensor_civitatis' }, taxBurden:true },
    eligibility:{ cultures:['rus'] },
    musterSupport:100, cooldownDays:1800,
    spread:{ adjacent:false },
    rebelRealm:{ culture:'county', faith:'county', color:'#2d5f8a', independentColor:'#40739d' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:2, suppress:1, concede:1 } },
    news:{
      muster:'The town assembly of {county} puts {men} townsfolk under arms against {realm}.',
      independence:'The assembly of {counties} turns out its ruler and takes another.'
    }
  },
  east_steppe_clans:{
    name:'Revolt of the steppe clans',
    desc:'Clans that pay tribute or serve under another house gather their herds and ride against it.',
    grievance:{ support:'county', demand:{ kind:'office', id:'judicial_vicar' }, taxBurden:true },
    eligibility:{ cultures:['turkic', 'khazar', 'magyar'] },
    musterSupport:100, cooldownDays:1800,
    spread:{ adjacent:true, support:10 },
    rebelRealm:{ culture:'county', faith:'county', color:'#9a7b1f', independentColor:'#ab8d33' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:2, suppress:2, concede:0 } },
    news:{
      muster:'The clans of {county} send {men} riders against {realm}.',
      independence:'The clans of {counties} ride under a chief of their own.'
    }
  },
  east_old_rites:{
    name:'Rising for the old gods',
    desc:'A people ruled by strangers of another faith casts out their priests and collectors and returns to its own rites.',
    grievance:{ support:'county', demand:{ kind:'office', id:'judicial_vicar' }, mismatch:'faith', taxBurden:true },
    eligibility:{ cultures:['baltic', 'finnic', 'sami', 'slavic'] },
    musterSupport:100, cooldownDays:1800,
    spread:{ adjacent:true, support:10 },
    rebelRealm:{ culture:'county', faith:'county', color:'#3f6b2f', independentColor:'#527d42' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:1, suppress:3, concede:0 } },
    news:{
      muster:'The villages of {county} gather {men} warriors for their old gods against {realm}.',
      independence:'The people of {counties} drive out the strangers and keep their own rites.'
    }
  },
  east_native_rising:{
    name:'Rising against foreign masters',
    desc:'The people of a county rise against a ruler of another faith and raise a government of their own.',
    grievance:{ support:'county', demand:{ kind:'office', id:'patricius' }, mismatch:'faith', taxBurden:true },
    eligibility:{ cultures:['greek', 'armenian', 'georgian', 'slavic', 'rus'] },
    musterSupport:100, cooldownDays:1800,
    spread:{ adjacent:true, support:10 },
    rebelRealm:{ culture:'county', faith:'county', color:'#1f6f7a', independentColor:'#33828d' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:1, suppress:3, concede:0 } },
    news:{
      muster:'The people of {county} muster {men} under arms against their foreign ruler, {realm}.',
      independence:'The people of {counties} restore a government of their own faith.'
    }
  },
  east_ancestral_custom:{
    name:'Rising for ancestral custom',
    desc:'A county that does not share its ruler’s faith demands that its ancestral custom be confirmed, and takes up arms if it is refused.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'confirmed_custom' }, mismatch:'faith',
      taxBurden:true, exempt:['confirmed_custom'] },
    eligibility:{ cultures:['greek', 'armenian', 'georgian', 'slavic', 'rus', 'baltic', 'finnic', 'sami',
      'turkic', 'khazar', 'magyar'] },
    spread:{ adjacent:true, support:-10 },
    rebelRealm:{ culture:'county', faith:'county', color:'#8c4f2b', independentColor:'#9d633f' },
    defeat:{ supportChange:-5 },
    responses:{ ai:{ negotiate:2, suppress:1, concede:1 } },
    events:{ warning:'east_custom_warning', begins:'east_custom_begins' },
    news:{
      warning:'The people of {county} give their ruler 90 days to confirm their ancestral custom.',
      ai_settlement:'The ruler of {county} confirms the ancestral custom rather than face a rising.'
    }
  },
  /* ----- end East revolt kinds ----- */

  /* ----- South revolt kinds ----- */
  /* County grievances: the monthly scan and the commons petition open these
     for South counties under a holder of another people or faith. The
     numbers left out read the revolt balance keys. */
  south_berber_rising:{
    name:'Berber rising',
    desc:'Berber communities refuse to be taxed and levied as a conquered people by strangers.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'tax_concession' }, mismatch:'culture',
      taxBurden:true, exempt:['confirmed_custom'] },
    eligibility:{ cultures:['berber'] },
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ government:'lineage_kingship', culture:'county', faith:'county',
      color:'#8a5a2b', independentColor:'#9c7442' },
    victory:{ kind:'independence' },
    responses:{ ai:{ negotiate:1, suppress:2, concede:0 } },
    events:{ warning:'south_berber_warning' },
    news:{
      warning:'The clans of {county} give their ruler a last chance to lift the burden laid on them as strangers’ subjects.',
      muster:'The clans of {county} muster {men} riders and spearmen against {realm}.',
      independence:'The clans of {counties} cast off their overlords and choose chiefs of their own.'
    }
  },
  south_nile_rising:{
    name:'Rising of the river and highland villages',
    desc:'Christian villages of the Nile and the highlands resist a lord of another faith and his collectors.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'tax_concession' }, mismatch:'faith',
      taxBurden:true, exempt:['confirmed_custom'] },
    eligibility:{ cultures:['coptic', 'nubian', 'abyssinian'] },
    spread:{ adjacent:true, support:-5 },
    rebelRealm:{ culture:'county', faith:'county', color:'#2f7a78', independentColor:'#418e8a' },
    victory:{ kind:'independence' },
    responses:{ ai:{ negotiate:1, suppress:1, concede:1 } },
    events:{ warning:'south_nile_warning' },
    news:{
      warning:'The villages of {county} withhold their dues and ask their ruler for relief.',
      muster:'The villagers of {county} raise {men} fighters against {realm} and close the waterways.',
      independence:'The villages of {counties} drive out the collectors and govern themselves.'
    }
  },
  south_andalusi_rising:{
    name:'Rising of the Andalusi towns',
    desc:'Muslim towns and farms of al-Andalus resist a lord of another faith who has set their custom aside.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'confirmed_custom' }, mismatch:'faith',
      exempt:['confirmed_custom'] },
    eligibility:{ cultures:['andalusi'] },
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'county', color:'#3d7a3a', independentColor:'#528f4e' },
    victory:{ kind:'independence' },
    responses:{ ai:{ negotiate:1, suppress:2, concede:0 } },
    events:{ warning:'south_andalusi_warning' },
    news:{
      warning:'The town elders of {county} demand that their old customs be honoured.',
      muster:'The towns of {county} arm {men} rebels against {realm}.',
      independence:'The towns of {counties} close their gates to their lords and rule themselves.'
    }
  },
  south_persian_rising:{
    name:'Rising of the Iranian countryside',
    desc:'Landholders and villagers of the Iranian lands resist governors who come from another people.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'confirmed_custom' }, mismatch:'culture',
      exempt:['confirmed_custom'] },
    eligibility:{ cultures:['persian'] },
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'county', color:'#6c4a8c', independentColor:'#80609e' },
    victory:{ kind:'independence' },
    responses:{ ai:{ negotiate:2, suppress:1, concede:0 } },
    events:{ warning:'south_persian_warning' },
    news:{
      warning:'The landholders of {county} ask for their old custom against the governor’s demands.',
      muster:'The villages of {county} gather {men} rebels against {realm}.',
      independence:'The landholders of {counties} expel the governors and raise a lord of their own.'
    }
  },
  south_syrian_rising:{
    name:'Rising of the faithful communities',
    desc:'Arab and Syriac communities resist a lord who does not share their faith and will not guard their custom.',
    grievance:{ support:'county', demand:{ kind:'privilege', id:'confirmed_custom' }, mismatch:'faith',
      exempt:['confirmed_custom'] },
    eligibility:{ cultures:['arabic', 'syriac'] },
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'county', color:'#a0782c', independentColor:'#b08c42' },
    victory:{ kind:'independence' },
    responses:{ ai:{ negotiate:2, suppress:2, concede:1 } },
    events:{ warning:'south_syrian_warning' },
    news:{
      warning:'The elders of {county} demand protection for their custom and worship.',
      muster:'The communities of {county} muster {men} rebels against {realm}.',
      independence:'The communities of {counties} renounce their lord and keep their own counsel.'
    }
  },
  /* Risings with a leader. The office demand keeps them out of the monthly
     scan, so only a historical uprising (or FB.startRevolt with a leader)
     raises them. Conceding one gives the leader a county office. */
  south_homeland_rising:{
    name:'Rising for the old lords',
    desc:'A local leader calls the country to arms against a rule it regards as foreign.',
    grievance:{ support:'county', demand:{ kind:'office', id:'public_governor' } },
    musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'county', color:'#7c5c3e', independentColor:'#927052' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:1, suppress:2, concede:0 } },
    news:{
      muster:'{men} fighters of {county} join the rising against {realm}.',
      independence:'The rising prevails: {counties} are free of their former rulers.'
    }
  },
  south_teaching_rising:{
    name:'Rising for a new teaching',
    desc:'A preacher gathers followers who mean to set the world right by force.',
    grievance:{ support:'county', demand:{ kind:'office', id:'public_governor' } },
    musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'leader', color:'#8c2f5a', independentColor:'#a04470' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-15, cooldownDays:1800 },
    responses:{ ai:{ negotiate:0, suppress:1, concede:0 } },
    news:{
      muster:'{men} believers of {county} take up arms against {realm}.',
      independence:'The preacher’s followers hold {counties} and found a state of their own.'
    }
  },
  south_kharijite_rising:{
    name:'Kharijite rising',
    desc:'Believers who hold that the worthiest should lead, whatever his birth, reject the ruling house.',
    grievance:{ support:'county', demand:{ kind:'office', id:'public_governor' } },
    musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'leader', color:'#33553f', independentColor:'#486c55' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-10 },
    responses:{ ai:{ negotiate:1, suppress:3, concede:0 } },
    news:{
      muster:'{men} Kharijite fighters of {county} declare that judgment belongs to God alone and march against {realm}.',
      independence:'The Kharijites hold {counties} and choose an imam of their own.'
    }
  },
  south_alid_rising:{
    name:'Rising for the Prophet’s family',
    desc:'A rising calls for rule to return to the family of the Prophet.',
    grievance:{ support:'county', demand:{ kind:'office', id:'public_governor' } },
    musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'leader', color:'#1f6b4a', independentColor:'#338060' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-10, cooldownDays:1080 },
    responses:{ ai:{ negotiate:1, suppress:2, concede:0 } },
    news:{
      muster:'{men} partisans of {county} rally to the Prophet’s family against {realm}.',
      independence:'The partisans of the Prophet’s family hold {counties}.'
    }
  },
  south_zanj_rising:{
    name:'Rising of the bondsmen',
    desc:'Enslaved labourers of the salt marshes rise against the estates that hold them.',
    grievance:{ support:'county', demand:{ kind:'office', id:'public_governor' } },
    musterSupport:20,
    spread:{ adjacent:true, support:0 },
    rebelRealm:{ culture:'county', faith:'leader', color:'#4b3b66', independentColor:'#60507c' },
    victory:{ kind:'independence' },
    defeat:{ supportChange:-20, cooldownDays:1800 },
    responses:{ ai:{ negotiate:0, suppress:1, concede:0 } },
    news:{
      muster:'{men} freed labourers and their allies gather in {county} to fight {realm}.',
      independence:'The bondsmen win {counties} and build a stronghold among the marshes.'
    }
  },
  south_army_mutiny:{
    name:'Mutiny of the soldiers',
    desc:'Unpaid and ambitious troops turn their arms on the government and demand command of its provinces.',
    grievance:{ support:'county', demand:{ kind:'office', id:'public_fiscal_officer' } },
    musterSupport:20,
    spread:{ adjacent:false, support:0 },
    rebelRealm:{ color:'#5a6068', independentColor:'#6e767e' },
    victory:{ kind:'office', id:'public_governor' },
    defeat:{ supportChange:0 },
    responses:{ ai:{ negotiate:2, suppress:1, concede:1 } },
    news:{
      muster:'{men} mutinous soldiers seize the roads of {county} and defy {realm}.',
      granted:'The soldiers hold {counties} until {realm} gives their commander the government there.'
    }
  },
  /* ----- end South revolt kinds ----- */
};
