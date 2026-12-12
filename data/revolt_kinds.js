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
  /* ----- end South revolt kinds ----- */
};
