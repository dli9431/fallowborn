/* Regional wardrobes, South. Each entry is a wardrobe in the schema of
   data/wardrobes.js and joins FBDATA.wardrobes here; a wardrobe id that
   already exists is an error, never a replacement. Era and government
   costumes still choose among all wardrobes.

   The dresses entries (docs/MODDING.md, Period appearance) name the
   cultures each wardrobe dresses and the years it covers. Every culture of
   the middle_eastern and african traditions, with the Moorish and
   Chorasmian children, has entries whose years join without a gap, so each
   bookmark from 451 to 1241 meets a wardrobe of the subject's own culture.
   The periods follow the grooming profiles in data/looks_south.js where
   the evidence allows. Every wardrobe sets all five parts (garments, trim,
   fur, headwear, chain), so no part falls through to the era wardrobe or
   to another period.

   Women, children and the layers. Women below the ruling class wear a
   woman's long dress of their own period: the declared gown kind for
   commoners, the period's robe or dalmatica for the gentle and landed.
   Children wear a child's tunic (boys) or gown (girls) in plain cloth, or
   in finer cloth in a gentle house, and no headwear; royal children keep
   the court dress and circlet. Adult women's head coverings follow age as
   the stand-in for marital status, since a wardrobe cannot read a
   marriage: a woman from twenty wears the covering of her place and
   period, and a younger woman goes bareheaded. The faith rules still come
   first, so Muslim women wear their faith's veil at every age from
   thirteen. Every wardrobe also sets an under layer (a linen shirt, finer
   in a gentle house) and, where the period's dress shows one, an over
   layer (the Arab cloak ('aba) and the Berber burnous) and a cloak layer
   by station or career. These layers name kinds declared in
   FBDATA.figureKinds; commoner women and children carry no cloak.

   Faith covers stay faith rules: the faithCover rows put the turban and
   veil of the muslim faith attire on Muslim subjects, and Christian clergy
   and monks are matched by the clergyPendant attire flag, so the same
   culture dresses its Christian, Jewish, Zoroastrian and Muslim members
   by their own faith. Andalusi men after Ziryab wear the turban mostly as
   jurists and scholars, as Andalusi writers remark.

   Basis: attested entries rest on period images, textiles or descriptions
   (named in the comment above each wardrobe); approximated entries name
   the culture and year they follow. Garments with no exact shape use the
   nearest painted one (shamma for wrapped mantles, qalansuwa for the
   turban wound on a tall cap, pointedCap for the felt kolah and sharbush,
   maphorion for the Eastern Christian mantle veil). Head coverings with
   no shape of their own stand in the same way: the isaba, the jewelled
   brow band of Abbasid women, is the fillet; the netela, the white cotton
   shawl of Ethiopian and Aksumite women, is the veil, and the plain
   women's head-wraps of Copts, Nubians, Ethiopians and Berbers are the
   kerchief; the taylasan, the scholar's shawl, is the cape of the cloak
   layer. The Almoravid litham has no shape and is not drawn. These are
   game-scale tendencies, not claims about any person's dress. */
window.FBDATA = window.FBDATA || {};

FBDATA.wardrobes_south = {
  /* The late Roman East: Coptic textiles (clavi and roundel tunics), the
     Fayum and Bawit paintings, the Rabbula Gospels (586) and Syrian floor
     mosaics. Officials wear the chlamys, women the long dalmatica or tunic
     under a mantle veil, children a short tunic or a plain gown. The hooded
     birrus and the pinned cloak are the cloaks. */
  south_late_roman:{
    dresses:[
      { culture:'syriac', yearMax:633, basis:'attested' },
      { culture:'coptic', yearMax:640, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[52,44,40] },
      { role:'clergy', garment:'lateVestment', color:[220,211,186] },
      { station:'isImperial', garment:'loros', color:[96,42,100] },
      { station:'isRoyal', garment:'chlamys', color:[118,58,104] },
      { female:true, child:false, station:'isLanded', garment:'dalmatica', color:[142,64,96] },
      { female:true, child:false, station:'isGentle', garment:'dalmatica', color:[196,130,110] },
      { female:true, child:false, garment:'gown', color:[176,124,98] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[208,164,132] },
      { child:true, station:'isGentle', garment:'lateTunic', color:[214,200,168] },
      { child:true, female:true, garment:'gown', color:[190,152,124] },
      { child:true, garment:'lateTunic', color:[190,174,142] },
      { station:'isLanded', garment:'chlamys', color:[214,204,178] },
      { roles:['arms'], garment:'lateMilitary', color:[140,108,76] },
      { roles:['civic'], garment:'lateCivil', color:[218,208,180] },
      { station:'isGentle', garment:'dalmatica', color:[206,190,156] },
      { roles:['trading'], garment:'lateTunic', color:[96,112,98] },
      { station:'isSerf', garment:'lateTunic', color:[150,132,100] },
      { garment:'lateTunic', color:[196,182,150] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[238,232,216] },
      { kind:'undertunic', color:[222,214,192] }
    ],
    cloak:[
      { station:'isGentle', child:false, kind:'pinnedCloak', color:[196,182,146] },
      { roles:['arms','trading'], child:false, kind:'hoodedCloak', color:[126,104,76] }
    ],
    trim:[
      { station:'isImperial', color:[211,180,99] },
      { station:'isLanded', color:[120,52,92] },
      { roles:['clergy'], color:[150,84,70] },
      { station:'isGentle', color:[104,60,96] },
      { color:[82,64,90] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { color:[122,104,84] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'diadem' },
      { station:'isRoyal', headwear:'circlet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:128 },
        headwear:'ridgeHelm' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'maphorion' },
      { female:true, child:false, minAge:20, headwear:'veil' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* The Mauri of late antique Africa: Corippus (Iohannis) describes short
     tunics, mantles and bare heads; Procopius (Wars 3.25) lists the
     insignia the empire gave Moorish rulers: a white cloak with a gold
     brooch, a tunic and a gilded crown. Women wear the long pinned gown
     (approximated from the Roman provincial dress of Africa) and cover the
     hair with a head-wrap from twenty. */
  south_mauri:{
    dresses:[
      { culture:'berber', yearMax:699, basis:'attested' },
      { culture:'moorish', yearMax:649, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[70,58,46] },
      { role:'clergy', garment:'lateVestment', color:[214,204,178] },
      { station:'rulesRealm', garment:'chlamys', color:[226,220,204] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[184,138,100] },
      { female:true, child:false, garment:'gown', color:[164,112,78] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[200,160,120] },
      { child:true, station:'isGentle', garment:'lateTunic', color:[196,172,134] },
      { child:true, female:true, garment:'gown', color:[176,136,98] },
      { child:true, garment:'lateTunic', color:[170,146,108] },
      { station:'isLanded', garment:'lateMantle', color:[168,128,86] },
      { roles:['arms'], garment:'lateMilitary', color:[150,118,82] },
      { station:'isGentle', garment:'lateCivil', color:[196,178,140] },
      { garment:'lateTunic', color:[176,150,112] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[232,224,204] },
      { kind:'undertunic', color:[214,202,176] }
    ],
    cloak:[
      { station:'rulesRealm', child:false, kind:'pinnedCloak', color:[236,232,220] },
      { station:'isGentle', child:false, kind:'pinnedCloak', color:[168,128,86] },
      { roles:['arms','trading'], child:false, kind:'hoodedCloak', color:[128,108,80] }
    ],
    trim:[
      { station:'rulesRealm', color:[206,170,84] },
      { station:'isGentle', color:[128,70,52] },
      { color:[110,84,60] }
    ],
    fur:[
      { station:'isRoyal', color:[226,214,190] },
      { color:[118,96,72] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'rulesRealm', headwear:'circlet' },
      { female:true, child:false, minAge:20, headwear:'kerchief' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* Arabia before Islam: poetry and the early reports name the shirt
     (qamis), the waist wrap and mantle (izar and rida'), the sleeveless
     cloak ('aba), the turban ('imama), the woman's long dress and her
     headcloth (khimar), and the robes of the Lakhmid and Ghassanid courts. */
  south_arabia:{
    dresses:[
      { culture:'arabic', yearMax:633, basis:'attested' }
    ],
    garments:[
      { role:'cloister', faith:'clergyPendant', garment:'habit', color:[60,50,42] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[214,204,178] },
      { role:'cloister', garment:'robe', color:[188,172,140] },
      { role:'clergy', garment:'robe', color:[226,218,198] },
      { station:'rulesRealm', garment:'qaba', color:[142,48,44] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[170,84,86] },
      { female:true, child:false, garment:'gown', color:[188,166,128] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[204,150,124] },
      { child:true, station:'isGentle', garment:'tunic', color:[214,196,158] },
      { child:true, female:true, garment:'gown', color:[196,170,132] },
      { child:true, garment:'tunic', color:[186,164,124] },
      { station:'isLanded', garment:'robe', color:[164,92,52] },
      { roles:['arms'], garment:'qaba', color:[150,116,74] },
      { roles:['labor'], female:false, garment:'shamma', color:[216,206,180] },
      { station:'isGentle', garment:'robe', color:[196,170,120] },
      { roles:['trading'], garment:'robe', color:[120,98,68] },
      { garment:'tunic', color:[186,164,124] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[240,234,216] },
      { kind:'undertunic', color:[226,218,194] }
    ],
    over:[
      { station:'isGentle', child:false, kind:'burnous', color:[110,92,70] }
    ],
    trim:[
      { station:'rulesRealm', color:[206,170,84] },
      { station:'isGentle', color:[120,52,46] },
      { color:[98,80,60] }
    ],
    fur:[
      { station:'isRoyal', color:[222,210,186] },
      { color:[112,92,70] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, roll:{ salt:'wardrobe-head', index:2, above:72 },
        headwear:'turban' },
      { female:true, child:false, minAge:20, headwear:'veil' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* Sasanian Iran: the Taq-e Bostan reliefs, silver plates and seals show
     open riding coats (caftans) over trousers, tight coats crossed at the
     breast, pointed felt caps, ribboned diadems and ridged helmets. Women
     of rank wear the long robe and a veil over the hair; other women a
     gown and head-wrap (approximated from the plates and seals). */
  south_sasanian:{
    dresses:[
      { culture:'persian', yearMax:650, basis:'attested' },
      { culture:'chorasmian', yearMax:711, basis:{ from:'persian', year:600,
        reason:'Khwarazmian dress is thinly recorded; the Sasanian riding coat and felt cap stand for it.' } }
    ],
    garments:[
      { role:'cloister', faith:'clergyPendant', garment:'habit', color:[52,44,40] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[214,204,180] },
      { roles:['clergy','cloister'], garment:'robe', color:[230,224,206] },
      { station:'isRoyal', garment:'caftan', color:[118,46,86] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[134,58,74] },
      { female:true, child:false, garment:'gown', color:[170,142,108] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[190,110,110] },
      { child:true, station:'isGentle', garment:'tunic', color:[176,142,100] },
      { child:true, female:true, garment:'gown', color:[172,144,112] },
      { child:true, garment:'tunic', color:[150,126,92] },
      { station:'isLanded', garment:'caftan', color:[56,82,110] },
      { roles:['arms'], garment:'caftan', color:[128,96,62] },
      { station:'isGentle', garment:'qaba', color:[148,104,64] },
      { roles:['trading'], garment:'qaba', color:[90,104,84] },
      { garment:'tunic', color:[150,124,90] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,228,210] },
      { kind:'undertunic', color:[218,208,184] }
    ],
    cloak:[
      { station:'isLanded', child:false, kind:'cape', color:[96,70,100] }
    ],
    trim:[
      { station:'isRoyal', color:[212,178,92] },
      { station:'isLanded', color:[196,160,80] },
      { station:'isGentle', color:[154,62,52] },
      { color:[104,84,60] }
    ],
    fur:[
      { station:'isRoyal', color:[226,214,192] },
      { station:'isGentle', color:[150,120,84] },
      { color:[112,92,70] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'diadem' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:128 },
        headwear:'ridgeHelm' },
      { female:false, child:false, notRoles:['cloister'], roll:{ salt:'wardrobe-head', index:2, above:64 },
        headwear:'pointedCap' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'kerchief' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* Aksum and its neighbours: Aksumite coins and inscriptions show kings
     in wrapped robes with a headcloth crown; later highland practice keeps
     the white cotton wrap (shamma) for everyone and the turban for clergy.
     Women wear a long white cotton dress and cover the head with the
     netela shawl (the veil) or a head-wrap (the kerchief). */
  south_aksum:{
    dresses:[
      { culture:'abyssinian', yearMax:959, basis:'attested' },
      { culture:'nubian', yearMax:542, basis:{ from:'abyssinian', year:500,
        reason:'Pre-Christian Nubian dress is little shown; the neighbouring Aksumite wrap stands for it.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[176,140,82] },
      { role:'clergy', garment:'lateVestment', color:[226,218,196] },
      { station:'isRoyal', garment:'court', color:[150,52,48] },
      { female:true, child:false, station:'isGentle', garment:'gown', color:[226,214,188] },
      { female:true, child:false, garment:'gown', color:[230,224,208] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[226,216,196] },
      { child:true, station:'isGentle', garment:'tunic', color:[226,216,196] },
      { child:true, female:true, garment:'gown', color:[226,220,204] },
      { child:true, garment:'tunic', color:[224,214,188] },
      { station:'isLanded', garment:'court', color:[214,206,182] },
      { roles:['arms'], garment:'tunic', color:[176,150,108] },
      { garment:'shamma', color:[226,220,204] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[240,236,222] },
      { kind:'undertunic', color:[228,220,198] }
    ],
    trim:[
      { station:'isRoyal', color:[210,174,84] },
      { station:'isGentle', color:[150,62,48] },
      { color:[96,84,74] }
    ],
    fur:[
      { station:'isRoyal', color:[214,196,150] },
      { color:[150,118,70] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { roles:['clergy'], female:false, headwear:'turban' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'kerchief' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* The Umayyad caliphate: the standing caliph coins, the Qusayr 'Amra
     paintings and the Khirbat al-Mafjar statue show long robes, coats
     crossed at the breast (qaba) and the turban; the dynasty's colour was
     white. Women wear the long gown and headcloth; the gentle wear a robe
     and the cloak ('aba) over it. */
  south_umayyad:{
    dresses:[
      { culture:'arabic', yearMin:634, yearMax:749, basis:'attested' },
      { culture:'andalusi', yearMax:821, basis:{ from:'arabic', year:740,
        reason:'The emirate of Cordoba kept the Syrian Umayyad court dress until Ziryab.' } }
    ],
    garments:[
      { role:'cloister', faith:'clergyPendant', garment:'habit', color:[52,44,40] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[214,204,180] },
      { role:'cloister', garment:'robe', color:[184,170,140] },
      { role:'clergy', garment:'durraa', color:[230,224,208] },
      { station:'isImperial', garment:'durraa', color:[236,230,214] },
      { station:'isRoyal', garment:'qaba', color:[196,170,104] },
      { station:'rulesRealm', garment:'qaba', color:[150,60,48] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[172,84,90] },
      { female:true, child:false, garment:'gown', color:[186,164,128] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[206,150,128] },
      { child:true, station:'isGentle', garment:'tunic', color:[220,206,170] },
      { child:true, female:true, garment:'gown', color:[196,172,136] },
      { child:true, garment:'tunic', color:[190,170,130] },
      { station:'isLanded', garment:'durraa', color:[218,208,184] },
      { roles:['arms'], garment:'qaba', color:[150,118,76] },
      { roles:['civic'], garment:'durraa', color:[208,198,170] },
      { station:'isGentle', garment:'robe', color:[190,166,120] },
      { roles:['trading'], garment:'robe', color:[118,100,72] },
      { garment:'tunic', color:[180,160,122] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[240,234,218] },
      { kind:'undertunic', color:[226,216,192] }
    ],
    over:[
      { station:'isGentle', child:false, kind:'burnous', color:[102,90,74] }
    ],
    trim:[
      { station:'isRoyal', color:[208,172,88] },
      { station:'isLanded', color:[176,140,72] },
      { station:'isGentle', color:[120,58,48] },
      { color:[100,84,62] }
    ],
    fur:[
      { station:'isRoyal', color:[226,214,190] },
      { color:[118,96,72] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, roll:{ salt:'wardrobe-head', index:2, above:96 },
        headwear:'turban' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'maphorion' },
      { female:true, child:false, minAge:20, headwear:'veil' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* The Abbasid caliphate: Samarra wall paintings and the court reports
     (black as the dynasty's colour, the tall qalansuwa ordered for
     officials under al-Mansur, tiraz robes of honour) show the durra'a of
     secretaries and judges, the soldier's qaba and the turban. Gentle
     women wear the jewelled brow band (isaba, the fillet) over a veil; the
     scholar's shawl (taylasan) is the cape of the cloak layer. */
  south_abbasid:{
    dresses:[
      { culture:'arabic', yearMin:750, yearMax:1037, basis:'attested' }
    ],
    garments:[
      { role:'cloister', faith:'clergyPendant', garment:'habit', color:[52,44,40] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[214,204,180] },
      { role:'cloister', garment:'robe', color:[180,166,136] },
      { role:'clergy', garment:'durraa', color:[40,38,42] },
      { station:'isImperial', garment:'durraa', color:[34,32,36] },
      { station:'isRoyal', garment:'qaba', color:[60,46,70] },
      { station:'rulesRealm', garment:'qaba', color:[128,44,50] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[150,70,92] },
      { female:true, child:false, garment:'gown', color:[176,158,124] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[190,110,120] },
      { child:true, station:'isGentle', garment:'tunic', color:[200,182,140] },
      { child:true, female:true, garment:'gown', color:[184,166,134] },
      { child:true, garment:'tunic', color:[176,158,120] },
      { station:'isLanded', garment:'durraa', color:[70,62,74] },
      { roles:['arms'], garment:'qaba', color:[138,106,70] },
      { roles:['civic'], garment:'durraa', color:[46,44,50] },
      { station:'isGentle', garment:'durraa', color:[178,152,110] },
      { roles:['trading'], garment:'robe', color:[110,100,80] },
      { garment:'tunic', color:[176,158,120] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[238,232,216] },
      { kind:'undertunic', color:[224,214,190] }
    ],
    over:[
      { station:'isGentle', child:false, kind:'burnous', color:[52,48,54] }
    ],
    cloak:[
      { female:false, child:false, roles:['civic','clergy'], notRoles:['cloister'], kind:'cape',
        color:[232,226,208] }
    ],
    trim:[
      { station:'isRoyal', color:[208,172,88] },
      { station:'isLanded', color:[186,150,76] },
      { station:'isGentle', color:[154,60,52] },
      { color:[96,80,60] }
    ],
    fur:[
      { station:'isRoyal', color:[226,214,190] },
      { color:[118,96,72] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, any:[{ roles:['civic'] }, { roles:['clergy'] }],
        notRoles:['cloister'], headwear:'qalansuwa' },
      { female:false, child:false, station:'isLanded', notStation:'isRoyal',
        roll:{ salt:'wardrobe-head', index:2, above:96 }, headwear:'qalansuwa' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, roll:{ salt:'wardrobe-head', index:2, above:96 },
        headwear:'turban' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'fillet' },
      { female:true, child:false, minAge:20, headwear:'veil' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* Iran and Khwarazm under the caliphs: the dihqan gentry kept the
     Sasanian riding coat and felt cap while officials took up the
     caliphal durra'a and qalansuwa. Approximated from the Sasanian
     record and the Abbasid court; women keep the long robe or gown and the
     veil or head-wrap, and landed men the fur-lined mantle. */
  south_dihqan:{
    dresses:[
      { culture:'persian', yearMin:651, yearMax:999, basis:{ from:'persian', year:650,
        reason:'The dihqan gentry kept the Sasanian coat and cap while officials took caliphal dress.' } },
      { culture:'chorasmian', yearMin:712, yearMax:999, basis:{ from:'persian', year:800,
        reason:'Khwarazm under the caliphs follows the dress of neighbouring Khurasan.' } }
    ],
    garments:[
      { role:'cloister', faith:'clergyPendant', garment:'habit', color:[52,44,40] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[214,204,180] },
      { roles:['clergy','cloister'], garment:'robe', color:[222,214,194] },
      { station:'isRoyal', garment:'caftan', color:[96,40,72] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[128,64,76] },
      { female:true, child:false, garment:'gown', color:[164,140,104] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[184,106,112] },
      { child:true, station:'isGentle', garment:'tunic', color:[170,138,100] },
      { child:true, female:true, garment:'gown', color:[168,142,108] },
      { child:true, garment:'tunic', color:[152,128,94] },
      { station:'isLanded', garment:'caftan', color:[64,86,104] },
      { roles:['civic'], garment:'durraa', color:[56,52,58] },
      { roles:['arms'], garment:'qaba', color:[130,98,64] },
      { station:'isGentle', garment:'qaba', color:[150,108,70] },
      { roles:['trading'], garment:'robe', color:[104,102,80] },
      { garment:'tunic', color:[160,134,98] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,228,210] },
      { kind:'undertunic', color:[220,210,186] }
    ],
    cloak:[
      { station:'isLanded', child:false, kind:'furMantle', color:[88,62,76] }
    ],
    trim:[
      { station:'isRoyal', color:[208,174,90] },
      { station:'isLanded', color:[190,154,78] },
      { station:'isGentle', color:[146,66,54] },
      { color:[100,82,60] }
    ],
    fur:[
      { station:'isRoyal', color:[226,214,192] },
      { station:'isGentle', color:[146,116,82] },
      { color:[112,92,70] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, roles:['civic'], headwear:'qalansuwa' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], roll:{ salt:'wardrobe-head', index:2, above:80 },
        headwear:'pointedCap' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'kerchief' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* Syriac and Coptic Christians under Islam: Islamic-period Coptic
     textiles keep the clavus and roundel tunic, and the Syriac lectionaries
     and Coptic manuscripts show laymen in robes and turbans, clergy in
     their vestments and women in the long dalmatica or gown under the
     mantle veil. */
  south_dhimmi:{
    dresses:[
      { culture:'syriac', yearMin:634, basis:'attested' },
      { culture:'coptic', yearMin:641, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[44,40,40] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[220,212,190] },
      { role:'clergy', garment:'durraa', color:[60,56,62] },
      { station:'isRoyal', garment:'durraa', color:[92,52,76] },
      { female:true, child:false, station:'isGentle', garment:'dalmatica', color:[188,126,104] },
      { female:true, child:false, garment:'gown', color:[162,116,92] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[204,150,124] },
      { child:true, station:'isGentle', garment:'tunic', color:[210,196,164] },
      { child:true, female:true, garment:'gown', color:[184,146,120] },
      { child:true, garment:'tunic', color:[190,174,140] },
      { station:'isLanded', garment:'durraa', color:[72,78,96] },
      { roles:['civic'], garment:'durraa', color:[84,80,88] },
      { roles:['arms'], garment:'qaba', color:[128,100,70] },
      { station:'isGentle', garment:'dalmatica', color:[200,186,152] },
      { roles:['trading'], garment:'robe', color:[92,98,92] },
      { garment:'tunic', color:[184,168,134] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[238,230,212] },
      { kind:'undertunic', color:[222,212,188] }
    ],
    cloak:[
      { station:'isGentle', child:false, kind:'pinnedCloak', color:[94,84,106] },
      { roles:['arms','trading'], child:false, kind:'hoodedCloak', color:[112,98,80] }
    ],
    trim:[
      { station:'isRoyal', color:[204,170,88] },
      { station:'isGentle', color:[112,56,84] },
      { roles:['clergy'], color:[150,84,70] },
      { color:[70,74,104] }
    ],
    fur:[
      { station:'isRoyal', color:[226,214,190] },
      { color:[118,96,72] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister','clergy'],
        roll:{ salt:'wardrobe-head', index:2, above:88 }, headwear:'turban' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'maphorion' },
      { female:true, child:false, minAge:20, headwear:'veil' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* The Islamic Maghrib: al-Bakri and Ibn Hawqal describe wool mantles and
     hooded cloaks over long shirts; the Almoravid Sanhaja wore dark blue
     and the veil. The coat crossed at the breast stands for riders. Men
     wear the burnous over the robe, white wool for the gentle and brown for
     others; women wear a long gown or robe and a head-wrap or veil. */
  south_maghrib:{
    dresses:[
      { culture:'berber', yearMin:700, basis:'attested' },
      { culture:'moorish', yearMin:650, basis:{ from:'berber', year:1050,
        reason:'The Moorish lowlands follow the dress of the Islamic Berber Maghrib.' } }
    ],
    garments:[
      { role:'cloister', faith:'clergyPendant', garment:'habit', color:[60,50,42] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[214,204,180] },
      { role:'cloister', garment:'robe', color:[206,196,170] },
      { role:'clergy', garment:'durraa', color:[222,214,194] },
      { station:'isRoyal', garment:'durraa', color:[44,52,74] },
      { station:'rulesRealm', garment:'durraa', color:[208,200,180] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[64,76,112] },
      { female:true, child:false, garment:'gown', color:[176,154,118] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[84,98,132] },
      { child:true, station:'isGentle', garment:'tunic', color:[214,204,176] },
      { child:true, female:true, garment:'gown', color:[184,164,130] },
      { child:true, garment:'tunic', color:[168,148,112] },
      { station:'isLanded', garment:'durraa', color:[188,170,132] },
      { roles:['arms'], garment:'qaba', color:[58,66,86] },
      { station:'isGentle', garment:'robe', color:[206,194,164] },
      { roles:['trading'], garment:'robe', color:[132,108,76] },
      { garment:'robe', color:[176,154,118] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,228,208] },
      { kind:'undertunic', color:[216,206,180] }
    ],
    over:[
      { female:false, child:false, station:'isGentle', kind:'burnous', color:[232,224,202] },
      { female:false, child:false, kind:'burnous', color:[132,110,82] }
    ],
    trim:[
      { station:'isRoyal', color:[200,166,86] },
      { station:'isGentle', color:[120,72,52] },
      { color:[92,76,58] }
    ],
    fur:[
      { station:'isRoyal', color:[222,210,186] },
      { color:[116,94,70] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, roll:{ salt:'wardrobe-head', index:2, above:104 },
        headwear:'turban' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'kerchief' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* Al-Andalus after Ziryab came to Cordoba (822): the caliphal ivories
     (the al-Mughira pyxis, 968) show coats and robes in bright silks, and
     Andalusi writers note that men other than jurists rarely wore the
     turban. Jurists and scholars add the shawl (taylasan, the cape of the
     cloak layer); women wear the long robe or gown and the veil. */
  south_andalus:{
    dresses:[
      { culture:'andalusi', yearMin:822, basis:'attested' }
    ],
    garments:[
      { role:'cloister', faith:'clergyPendant', garment:'habit', color:[60,50,42] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[214,204,180] },
      { role:'cloister', garment:'robe', color:[200,190,164] },
      { role:'clergy', garment:'durraa', color:[226,220,204] },
      { station:'isImperial', garment:'durraa', color:[232,226,210] },
      { station:'isRoyal', garment:'qaba', color:[52,102,90] },
      { station:'rulesRealm', garment:'qaba', color:[140,50,58] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[118,72,104] },
      { female:true, child:false, garment:'gown', color:[158,122,108] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[158,98,128] },
      { child:true, station:'isGentle', garment:'tunic', color:[186,150,110] },
      { child:true, female:true, garment:'gown', color:[170,136,118] },
      { child:true, garment:'tunic', color:[166,146,112] },
      { station:'isLanded', garment:'durraa', color:[62,92,120] },
      { roles:['arms'], garment:'qaba', color:[136,104,70] },
      { roles:['civic'], garment:'durraa', color:[214,206,186] },
      { station:'isGentle', garment:'robe', color:[168,84,66] },
      { roles:['trading'], garment:'robe', color:[96,108,90] },
      { garment:'tunic', color:[178,158,122] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[240,234,218] },
      { kind:'undertunic', color:[226,216,192] }
    ],
    cloak:[
      { female:false, child:false, roles:['civic','clergy'], notRoles:['cloister'], kind:'cape',
        color:[236,230,212] },
      { roles:['arms','trading'], child:false, kind:'hoodedCloak', color:[118,102,82] }
    ],
    trim:[
      { station:'isRoyal', color:[210,174,88] },
      { station:'isLanded', color:[196,160,80] },
      { station:'isGentle', color:[58,96,82] },
      { color:[98,82,62] }
    ],
    fur:[
      { station:'isRoyal', color:[226,214,190] },
      { color:[118,96,72] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, roles:['clergy','cloister','civic'], faithCover:true },
      { female:false, child:false, roll:{ salt:'wardrobe-head', index:2, above:176 },
        faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notStation:'isGentle', roll:{ salt:'wardrobe-head', index:2, above:120 },
        headwear:'cap' },
      { female:true, child:false, minAge:20, headwear:'veil' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* The Seljuk and Ayyubid age: Kashan mina'i and lustre wares and the
     al-Wasiti Maqamat (1237) show patterned coats crossed at the breast,
     Turkic riding coats, fur-brimmed caps (sharbush) on soldiers and
     amirs, and turbans on scholars and townsmen. Women wear the long robe
     or gown and the veil or head-wrap; landed men a fur-lined mantle and
     scholars the shawl (taylasan, the cape of the cloak layer). */
  south_seljuk:{
    dresses:[
      { culture:'arabic', yearMin:1038, basis:'attested' },
      { culture:'persian', yearMin:1000, basis:'attested' },
      { culture:'chorasmian', yearMin:1000, basis:{ from:'persian', year:1150,
        reason:'The Khwarazmshahs ruled in the Seljuk manner and dressed like their Persian neighbours.' } }
    ],
    garments:[
      { role:'cloister', faith:'clergyPendant', garment:'habit', color:[52,44,40] },
      { role:'clergy', faith:'clergyPendant', garment:'lateVestment', color:[214,204,180] },
      { role:'cloister', garment:'robe', color:[178,164,134] },
      { role:'clergy', garment:'durraa', color:[52,50,56] },
      { station:'isImperial', garment:'durraa', color:[36,34,40] },
      { station:'isRoyal', garment:'caftan', color:[120,42,52] },
      { station:'rulesRealm', garment:'caftan', color:[60,92,110] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[136,70,88] },
      { female:true, child:false, garment:'gown', color:[168,144,110] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[176,100,118] },
      { child:true, station:'isGentle', garment:'tunic', color:[96,120,138] },
      { child:true, female:true, garment:'gown', color:[174,150,118] },
      { child:true, garment:'tunic', color:[160,140,106] },
      { station:'isLanded', garment:'qaba', color:[150,64,48] },
      { roles:['arms'], garment:'caftan', color:[140,104,64] },
      { roles:['civic'], garment:'durraa', color:[92,84,96] },
      { station:'isGentle', garment:'qaba', color:[64,98,120] },
      { roles:['trading'], garment:'robe', color:[118,108,80] },
      { garment:'tunic', color:[170,150,114] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[238,230,212] },
      { kind:'undertunic', color:[222,212,188] }
    ],
    cloak:[
      { female:false, child:false, roles:['civic','clergy'], notRoles:['cloister'], kind:'cape',
        color:[232,226,208] },
      { station:'isLanded', child:false, kind:'furMantle', color:[120,52,60] },
      { roles:['arms','trading'], child:false, kind:'hoodedCloak', color:[116,100,78] }
    ],
    trim:[
      { station:'isRoyal', color:[212,178,92] },
      { station:'isLanded', color:[200,164,82] },
      { station:'isGentle', color:[196,160,84] },
      { color:[100,82,60] }
    ],
    fur:[
      { station:'isRoyal', color:[226,214,192] },
      { station:'isLanded', color:[156,124,86] },
      { color:[118,96,72] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, roles:['arms'], roll:{ salt:'wardrobe-head', index:2, above:72 },
        headwear:'pointedCap' },
      { female:false, child:false, station:'rulesRealm', notStation:'isImperial',
        roll:{ salt:'wardrobe-head', index:2, above:128 }, headwear:'pointedCap' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'crown' },
      { female:false, child:false, roll:{ salt:'wardrobe-head', index:2, above:88 },
        headwear:'turban' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'kerchief' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* Christian Nubia: the Faras cathedral paintings show kings and eparchs
     in Byzantine court dress with the jewelled collar and panel, officials
     in the pinned cloak, bishops in their vestments and royal women in the
     mantle veil. Women of rank wear the decorated robe, other women a
     plain cotton gown and a head-wrap; children a short tunic or gown. */
  south_nubia:{
    dresses:[
      { culture:'nubian', yearMin:543, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[60,52,46] },
      { role:'clergy', garment:'lateVestment', color:[226,218,196] },
      { station:'isRoyal', garment:'loros', color:[104,46,70] },
      { station:'rulesRealm', garment:'chlamys', color:[216,206,180] },
      { female:true, child:false, station:'isGentle', garment:'robe', color:[150,64,84] },
      { female:true, child:false, garment:'gown', color:[214,204,180] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[190,110,120] },
      { child:true, station:'isGentle', garment:'tunic', color:[222,212,186] },
      { child:true, female:true, garment:'gown', color:[220,210,186] },
      { child:true, garment:'tunic', color:[214,204,176] },
      { station:'isLanded', garment:'chlamys', color:[178,128,84] },
      { roles:['arms'], garment:'tunic', color:[186,160,116] },
      { station:'isGentle', garment:'dalmatica', color:[214,204,178] },
      { garment:'tunic', color:[214,204,180] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[240,234,218] },
      { kind:'undertunic', color:[228,220,198] }
    ],
    cloak:[
      { station:'isGentle', female:false, child:false, kind:'pinnedCloak', color:[170,126,88] }
    ],
    trim:[
      { station:'isRoyal', color:[212,178,92] },
      { station:'isLanded', color:[150,52,52] },
      { station:'isGentle', color:[132,70,60] },
      { color:[104,84,66] }
    ],
    fur:[
      { station:'isRoyal', color:[222,210,186] },
      { color:[140,112,76] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'crown' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'maphorion' },
      { female:true, child:false, minAge:20, headwear:'kerchief' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  },

  /* Zagwe and early Solomonic Ethiopia: the white cotton wrap with a woven
     border for all ranks, coloured court robes, the turban of the clergy
     and the women's head-wrap. Women wear a long white cotton dress with
     the netela shawl (the veil) or a head-wrap (the kerchief). Approximated
     from Aksum: the church paintings of the period are few. */
  south_ethiopia:{
    dresses:[
      { culture:'abyssinian', yearMin:960, basis:{ from:'abyssinian', year:900,
        reason:'Zagwe-period images are few; the Aksumite wrap and clergy turban carry on.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[170,132,76] },
      { role:'clergy', garment:'lateVestment', color:[228,220,198] },
      { station:'isRoyal', garment:'court', color:[140,40,46] },
      { station:'rulesRealm', garment:'court', color:[62,74,112] },
      { female:true, child:false, station:'isGentle', garment:'gown', color:[228,220,200] },
      { female:true, child:false, garment:'gown', color:[232,226,210] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[228,220,202] },
      { child:true, station:'isGentle', garment:'tunic', color:[228,220,200] },
      { child:true, female:true, garment:'gown', color:[230,224,208] },
      { child:true, garment:'tunic', color:[226,218,196] },
      { station:'isLanded', garment:'shamma', color:[228,222,206] },
      { roles:['arms'], garment:'tunic', color:[180,152,108] },
      { garment:'shamma', color:[230,224,208] }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[242,238,224] },
      { kind:'undertunic', color:[230,222,200] }
    ],
    trim:[
      { station:'isRoyal', color:[212,176,86] },
      { station:'isGentle', color:[146,52,48] },
      { color:[70,80,112] }
    ],
    fur:[
      { station:'isRoyal', color:[214,196,150] },
      { color:[150,118,70] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { roles:['clergy','cloister'], female:false, headwear:'turban' },
      { female:true, child:false, station:'isGentle', minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'kerchief' }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ]
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.wardrobes_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.wardrobes, id))
      throw new Error('Duplicate regional wardrobe: ' + id);
    FBDATA.wardrobes[id] = FBDATA.wardrobes_south[id];
  });
})();
