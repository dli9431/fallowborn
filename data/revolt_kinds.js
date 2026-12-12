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
  /* ----- end West revolt kinds ----- */

  /* ----- East revolt kinds ----- */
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
