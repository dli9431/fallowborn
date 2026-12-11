/* Regional wardrobes, East. Each entry is a wardrobe in the schema of
   data/wardrobes.js and joins FBDATA.wardrobes here; a wardrobe id that
   already exists is an error, never a replacement. Era and government
   costumes still choose among all wardrobes.

   These wardrobes dress the byzantine_caucasian, slavic_baltic, steppe and
   uralic cultures through their dresses entries (docs/MODDING.md, Period
   appearance, Dress follows culture, faith, period and court). Each
   culture's entries cover every year without a gap, so every bookmark
   finds a dated entry of the culture itself, and every wardrobe here
   declares garments, trim, fur and headwear, so no part of another period
   leaks in. The neck chain stays with the era wardrobe. Start-only
   cultures wear their parent's dress (the Isaurians of 476 the Greek, the
   Khitan court of 1204 the Turkic); the parentless steppe followings of
   476 wear the steppe tradition entries. Each entry is attested, or
   approximated from a named neighbour with a one-line reason. The shapes
   stand for the period's dress, not exact reconstructions: chlamys for a
   cloak pinned at the right shoulder, caftan and qaba for steppe and
   Iranian coats, templeRings for metal head ornaments at the temples,
   maphorion for a mantle veil. Orthodox bishops wear no mitre before the
   end of the period.

   Women, children and layers. Every wardrobe dresses the whole household,
   not only its men. Garment rules run in this order: the cloister and
   clergy, children (a richer garment for the gentle, a plain one for the
   rest, so a newborn heir no longer stands in court dress), the women of
   rank, the other women (a long gown, apron dress or wrap coat, never
   a man's knee-length tunic), then the men by rank and role. Declared
   figure kinds (data/figure_kinds.js) are named where one fits: gown,
   dalmatic, coat, ridingCoat, wrapCoat and robeOfHonour for the body, and
   each wardrobe's under, over and cloak lists name an under, over or cloak
   kind with an optional color, first match winning. The under layer is the
   linen chemise or undertunic of women and of the gentle; the cloak layer
   follows rank (a fur mantle for rulers, a pinned or half-round cloak for
   lords, a hooded cloak for the people, rolled per person so a street is
   not uniform); the over layer is named only where the dress had a
   separate outer garment. Children wear a single garment and no layers.
   Head coverings follow age as the stand-in for marital status, because
   wardrobe rules carry no marriage test: girls bareheaded or in a fillet,
   women from 22 years covered by the custom of the period and region.
   The Byzantine kamelaukion is the stemma-type imperial headdress and
   draws as the imperial crown; the skaranikon, the brimmed court hat of
   the twelfth century, draws as the brimmed cap on landed men. Painters
   for the two hats themselves are not registered yet. The ages and the
   rolls are game scale. */
window.FBDATA = window.FBDATA || {};

FBDATA.wardrobes_east = {
  /* East Roman dress of the Justinianic age, as the Ravenna mosaics show
     it: purple and white chlamydes with a tablion for emperor and court,
     clavi tunics below, women in long tunics under a mantle veil. */
  east_roman_greek:{
    dresses:[
      { culture:'greek', yearMax:599, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[74,64,52] },
      { role:'clergy', garment:'lateVestment', color:[218,209,180] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[150,72,92] },
      { child:true, station:'isGentle', garment:'dalmatic', color:[132,64,92] },
      { child:true, female:true, garment:'gown', color:[158,134,104] },
      { child:true, garment:'tunic', color:[160,146,112] },
      { station:'isImperial', garment:'chlamys', color:[92,43,103] },
      { station:'isRoyal', garment:'chlamys', color:[125,65,103] },
      { female:true, station:'isGentle', garment:'dalmatica', color:[124,52,74] },
      { female:true, station:'isSerf', garment:'gown', color:[148,126,98] },
      { female:true, garment:'gown', color:[134,112,92] },
      { station:'isLanded', garment:'chlamys', color:[214,204,180] },
      { roles:['arms'], garment:'lateMilitary', color:[142,111,80] },
      { roles:['civic'], garment:'lateCivil', color:[216,206,177] },
      { station:'isGentle', garment:'lateCivil', color:[190,173,144] },
      { roles:['trading'], garment:'lateTunic', color:[84,111,100] },
      { roles:['craft'], garment:'lateTunic', color:[113,109,87] },
      { station:'isSerf', garment:'lateTunic', color:[125,107,80] },
      { garment:'lateTunic', color:[129,117,91] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[230,224,208] },
      { child:false, station:'isGentle', kind:'undertunic', color:[220,206,178] }
    ],
    cloak:[
      { female:false, child:false, station:'isGentle', notStation:'isLanded',
        notRoles:['cloister', 'clergy'], kind:'tablionCloak', color:[210,200,176] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[110,98,78] }
    ],
    trim:[
      { station:'isImperial', color:[211,180,99] },
      { station:'isLanded', color:[112,48,92] },
      { roles:['clergy'], color:[165,96,79] },
      { station:'isGentle', color:[134,72,91] },
      { color:[146,126,92] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { color:[122,104,84] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { child:true, female:true, station:'isGentle', headwear:'fillet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'diadem' },
      { station:'isRoyal', headwear:'circlet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:128 },
        headwear:'ridgeHelm' },
      { female:true, child:false, minAge:22, station:'isGentle', headwear:'maphorion' },
      { female:true, child:false, minAge:22, roll:{ salt:'wardrobe-head', index:1, above:110 },
        headwear:'maphorion' },
      { female:true, child:false, minAge:22, headwear:'veil' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'fillet' }
    ]
  },
  /* Middle Byzantine court dress from the Heraclian emperors to the
     Doukai: the jeweled loros of emperors on coins and mosaics, the
     chlamys of court rank, dalmatica-cut silk tunics, the closed crown
     (stemma) and black monastic habits. */
  east_byzantine_middle:{
    dresses:[
      { culture:'greek', yearMin:600, yearMax:1080, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[44,40,40] },
      { role:'clergy', garment:'lateVestment', color:[210,200,176] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[148,66,88] },
      { child:true, station:'isGentle', garment:'dalmatic', color:[84,92,128] },
      { child:true, female:true, garment:'gown', color:[154,132,102] },
      { child:true, garment:'tunic', color:[156,142,108] },
      { station:'isImperial', garment:'loros', color:[118,42,72] },
      { station:'isRoyal', garment:'chlamys', color:[104,48,96] },
      { female:true, station:'isGentle', garment:'dalmatica', color:[122,40,70] },
      { female:true, station:'isSerf', garment:'gown', color:[146,124,96] },
      { female:true, garment:'gown', color:[128,108,90] },
      { station:'isLanded', garment:'chlamys', color:[150,44,52] },
      { roles:['arms'], garment:'gambeson', color:[120,98,70] },
      { station:'isGentle', garment:'dalmatica', color:[70,86,120] },
      { roles:['trading'], garment:'tunic', color:[80,106,96] },
      { roles:['craft'], garment:'tunic', color:[96,92,74] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[112,98,70] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[232,226,210] },
      { child:false, station:'isGentle', kind:'undertunic', color:[222,208,180] }
    ],
    cloak:[
      { female:false, child:false, station:'isGentle', notStation:'isLanded',
        notRoles:['cloister', 'clergy'], kind:'tablionCloak', color:[196,188,166] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[108,96,76] }
    ],
    trim:[
      { station:'isImperial', color:[214,182,92] },
      { station:'isLanded', color:[196,164,80] },
      { station:'isGentle', color:[150,120,70] },
      { color:[140,120,90] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { color:[122,104,84] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { child:true, female:true, station:'isGentle', headwear:'fillet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'circlet' },
      { station:'rulesRealm', headwear:'circlet' },
      { female:true, child:false, minAge:22, station:'isGentle', headwear:'maphorion' },
      { female:true, child:false, minAge:22, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'maphorion' },
      { female:true, child:false, minAge:22, headwear:'veil' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'fillet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:96 },
        headwear:'helm' },
      { any:[{ roles:['trading'] }, { roles:['craft'] }], female:false, child:false,
        roll:{ salt:'wardrobe-head', index:2, above:150 }, headwear:'cap' }
    ]
  },
  /* Komnenian and later Byzantine dress, worn also at the Georgian court of
     David IV and Tamar (Gelati and Vardzia portraits): loros for the
     sovereign, the caftan-like kabbadion of the court, silk dalmatica for
     women, mantle veils. The skaranikon, the brimmed hat of court
     dignitaries in the twelfth-century portraits, draws as the cap. */
  east_byzantine_komnenian:{
    dresses:[
      { culture:'greek', yearMin:1081, basis:'attested' },
      { culture:'georgian', yearMin:1081, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[44,40,40] },
      { role:'clergy', garment:'lateVestment', color:[210,200,176] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[146,60,84] },
      { child:true, station:'isGentle', garment:'dalmatic', color:[72,92,124] },
      { child:true, female:true, garment:'gown', color:[152,130,100] },
      { child:true, garment:'tunic', color:[154,140,106] },
      { station:'isImperial', garment:'loros', color:[124,38,64] },
      { station:'isRoyal', garment:'loros', color:[110,44,88] },
      { female:true, station:'isGentle', garment:'dalmatica', color:[118,36,66] },
      { female:true, station:'isSerf', garment:'gown', color:[146,124,96] },
      { female:true, garment:'gown', color:[130,108,90] },
      { station:'isLanded', garment:'caftan', color:[128,40,52] },
      { roles:['arms'], garment:'caftan', color:[116,96,68] },
      { station:'isGentle', garment:'caftan', color:[64,88,110] },
      { roles:['trading'], garment:'tunic', color:[80,106,96] },
      { roles:['craft'], garment:'tunic', color:[96,92,74] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[112,98,70] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[232,226,210] },
      { child:false, station:'isGentle', kind:'undertunic', color:[224,210,182] }
    ],
    cloak:[
      { female:false, child:false, station:'isLanded', notStation:'isRoyal',
        notRoles:['cloister', 'clergy'], kind:'semicircularCloak', color:[96,50,62] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[108,96,76] }
    ],
    trim:[
      { station:'isImperial', color:[220,186,90] },
      { station:'isLanded', color:[198,166,82] },
      { station:'isGentle', color:[152,122,72] },
      { color:[140,120,90] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { color:[118,98,78] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { child:true, female:true, station:'isGentle', headwear:'fillet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { female:true, child:false, minAge:22, station:'isGentle', headwear:'maphorion' },
      { female:true, child:false, minAge:22, roll:{ salt:'wardrobe-head', index:1, above:90 },
        headwear:'maphorion' },
      { female:true, child:false, minAge:22, headwear:'veil' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'fillet' },
      { female:false, child:false, station:'isLanded', notRoles:['arms'], headwear:'cap' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:96 },
        headwear:'helm' },
      { female:false, child:false, station:'isGentle',
        roll:{ salt:'wardrobe-extra', index:0, above:140 }, headwear:'cap' }
    ]
  },
  /* Armenian and Iberian dress before the Bagratid kingdoms: the noble
     houses dressed in the Sasanian manner, in belted coats crossed over
     the chest and tall caps. */
  east_caucasus_early:{
    dresses:[
      { culture:'armenian', yearMax:884,
        basis:{ from:'persian', year:600,
          reason:'Armenian noble houses dressed in the Sasanian manner, in belted coats and tall caps.' } },
      { culture:'georgian', yearMax:887,
        basis:{ from:'armenian', year:800,
          reason:'Iberian princes shared the Iranian-style court dress of their Armenian neighbours.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[58,50,46] },
      { role:'clergy', garment:'lateVestment', color:[206,196,170] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[140,58,76] },
      { child:true, station:'isGentle', garment:'coat', color:[110,58,76] },
      { child:true, female:true, garment:'gown', color:[148,126,98] },
      { child:true, garment:'tunic', color:[150,136,104] },
      { female:true, station:'isRoyal', garment:'robeOfHonour', color:[128,44,62] },
      { station:'isRoyal', garment:'qaba', color:[120,40,56] },
      { female:true, station:'isGentle', garment:'robe', color:[112,52,70] },
      { station:'isLanded', garment:'qaba', color:[96,54,70] },
      { female:true, garment:'robe', color:[132,108,84] },
      { roles:['arms'], garment:'qaba', color:[118,96,70] },
      { station:'isGentle', garment:'qaba', color:[70,84,104] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[110,96,70] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[230,222,204] },
      { child:false, station:'isGentle', kind:'undertunic', color:[218,204,176] }
    ],
    cloak:[
      { child:false, station:'isRoyal', kind:'furMantle', color:[120,60,64] },
      { female:false, child:false, station:'isLanded', notRoles:['cloister', 'clergy'],
        kind:'semicircularCloak', color:[92,58,72] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[120,108,86] }
    ],
    trim:[
      { station:'isRoyal', color:[208,176,86] },
      { station:'isLanded', color:[186,154,76] },
      { color:[142,122,90] }
    ],
    fur:[
      { station:'isRoyal', color:[226,220,206] },
      { color:[118,98,78] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { child:true, female:true, station:'isGentle', headwear:'fillet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { female:false, child:false, station:'isLanded', headwear:'qalansuwa' },
      { female:true, child:false, minAge:22, headwear:'veil' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'fillet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:110 },
        headwear:'helm' },
      { female:false, child:false, station:'isGentle',
        roll:{ salt:'wardrobe-extra', index:0, above:120 }, headwear:'qalansuwa' }
    ]
  },
  /* Bagratid Armenia and the Tao-Klarjeti princes: the Aght'amar reliefs
     of Gagik Artsruni and the Gospel of Gagik of Kars show long silk coats
     with roundels, crowns and wrapped tall headdresses. */
  east_caucasus_bagratid:{
    dresses:[
      { culture:'armenian', yearMin:885, basis:'attested' },
      { culture:'georgian', yearMin:888, yearMax:1080,
        basis:{ from:'armenian', year:950,
          reason:'The Georgian Bagratids shared the court dress of their Armenian Bagratid kin.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[52,46,44] },
      { role:'clergy', garment:'lateVestment', color:[206,196,170] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[142,56,72] },
      { child:true, station:'isGentle', garment:'coat', color:[104,60,72] },
      { child:true, female:true, garment:'gown', color:[150,126,98] },
      { child:true, garment:'tunic', color:[150,136,104] },
      { female:true, station:'isRoyal', garment:'robeOfHonour', color:[140,44,56] },
      { station:'isRoyal', garment:'qaba', color:[140,40,48] },
      { female:true, station:'isGentle', garment:'dalmatica', color:[120,44,60] },
      { station:'isLanded', garment:'qaba', color:[112,48,60] },
      { female:true, garment:'robe', color:[136,104,80] },
      { roles:['arms'], garment:'caftan', color:[118,96,70] },
      { station:'isGentle', garment:'qaba', color:[66,86,100] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[110,96,70] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[230,222,204] },
      { child:false, station:'isGentle', kind:'undertunic', color:[220,206,178] }
    ],
    cloak:[
      { child:false, station:'isRoyal', kind:'furMantle', color:[128,56,60] },
      { female:false, child:false, station:'isLanded', notRoles:['cloister', 'clergy'],
        kind:'semicircularCloak', color:[100,56,66] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[120,108,86] }
    ],
    trim:[
      { station:'isRoyal', color:[214,180,88] },
      { station:'isLanded', color:[192,160,80] },
      { color:[146,124,90] }
    ],
    fur:[
      { station:'isRoyal', color:[226,220,206] },
      { color:[118,98,78] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { child:true, female:true, station:'isGentle', headwear:'fillet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { female:false, child:false, station:'isLanded', headwear:'qalansuwa' },
      { female:true, child:false, minAge:22, roll:{ salt:'wardrobe-head', index:1, above:110 },
        headwear:'maphorion' },
      { female:true, child:false, minAge:22, headwear:'veil' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'fillet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:110 },
        headwear:'helm' },
      { female:false, child:false, station:'isGentle',
        roll:{ salt:'wardrobe-extra', index:0, above:120 }, headwear:'qalansuwa' }
    ]
  },
  /* Early Slavic dress, known mostly from later graves: linen shirts and
     wool cloaks, fur caps, and the first temple rings of Great Moravian
     women. Women wore the long linen shirt; Moravian court women took up
     Byzantine dalmatica and pinned cloaks. */
  east_slavic_early:{
    dresses:[
      { culture:'slavic', yearMax:899,
        basis:{ from:'slavic', year:950,
          reason:'Early Slavic dress is known mainly from tenth-century graves; it follows their shirts, cloaks and caps.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[76,66,54] },
      { role:'clergy', garment:'cassock', color:[60,56,62] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[126,64,86] },
      { child:true, station:'isGentle', garment:'coat', color:[96,70,110] },
      { child:true, female:true, garment:'gown', color:[200,190,160] },
      { child:true, garment:'tunic', color:[190,178,144] },
      { female:true, station:'isRoyal', garment:'dalmatica', color:[122,46,66] },
      { station:'isRoyal', garment:'caftan', color:[110,44,48] },
      { female:true, station:'isLanded', garment:'gown', color:[92,60,100] },
      { station:'isLanded', garment:'caftan', color:[86,70,110] },
      { female:true, garment:'gown', color:[196,186,156] },
      { roles:['arms'], garment:'tunic', color:[118,100,74] },
      { station:'isSerf', garment:'tunic', color:[170,158,124] },
      { garment:'tunic', color:[160,148,116] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[232,226,210] },
      { child:false, station:'isGentle', kind:'undertunic', color:[224,212,186] }
    ],
    cloak:[
      { child:false, station:'isLanded', notRoles:['cloister', 'clergy'],
        kind:'pinnedCloak', color:[96,76,100] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[112,98,76] }
    ],
    trim:[
      { station:'isLanded', color:[176,150,82] },
      { color:[132,92,70] }
    ],
    fur:[
      { station:'isRoyal', color:[212,204,190] },
      { color:[104,82,62] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { child:true, female:true, station:'isGentle', headwear:'fillet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { female:false, station:'rulesRealm', headwear:'furHat' },
      { female:true, station:'isRoyal', headwear:'circlet' },
      { female:true, child:false, minAge:22, roll:{ salt:'wardrobe-head', index:1, above:140 },
        headwear:'templeRings' },
      { female:true, child:false, minAge:22, headwear:'kerchief' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:90 },
        headwear:'fillet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:150 },
        headwear:'helm' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:120 },
        headwear:'furHat' }
    ]
  },
  /* Slavic and Kievan Rus dress of the tenth to thirteenth centuries:
     temple rings and veils for women in the grave finds; for princes the
     long coat and the cloak pinned at the right shoulder of the Izbornik
     of 1073 and the Saint Sophia frescoes, with fur-trimmed caps. */
  east_slavic_high:{
    dresses:[
      { culture:'slavic', yearMin:900, basis:'attested' },
      { culture:'rus', yearMin:988, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[48,44,44] },
      { role:'clergy', garment:'cassock', color:[56,52,58] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[122,60,84] },
      { child:true, station:'isGentle', garment:'coat', color:[96,72,106] },
      { child:true, female:true, garment:'gown', color:[200,190,160] },
      { child:true, garment:'tunic', color:[186,174,140] },
      { station:'isImperial', garment:'loros', color:[118,42,72] },
      { female:true, station:'isRoyal', garment:'dalmatica', color:[122,46,66] },
      { station:'isRoyal', garment:'chlamys', color:[118,44,60] },
      { female:true, station:'isLanded', garment:'dalmatica', color:[92,60,100] },
      { station:'isLanded', garment:'caftan', color:[90,66,104] },
      { female:true, garment:'gown', color:[198,188,158] },
      { roles:['arms'], garment:'caftan', color:[110,90,66] },
      { roles:['trading'], garment:'caftan', color:[78,100,90] },
      { station:'isSerf', garment:'tunic', color:[170,158,124] },
      { garment:'tunic', color:[156,144,112] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[232,226,210] },
      { child:false, station:'isGentle', kind:'undertunic', color:[224,212,186] }
    ],
    cloak:[
      { female:true, child:false, station:'isRoyal', kind:'furMantle', color:[96,60,60] },
      { child:false, station:'isLanded', notStation:'isRoyal', notRoles:['cloister', 'clergy'],
        kind:'pinnedCloak', color:[86,70,104] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[112,98,76] }
    ],
    trim:[
      { station:'isRoyal', color:[208,176,86] },
      { station:'isLanded', color:[184,154,80] },
      { color:[140,86,66] }
    ],
    fur:[
      { station:'isRoyal', color:[90,70,56] },
      { station:'isLanded', color:[104,82,62] },
      { color:[112,92,72] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { child:true, female:true, station:'isGentle', headwear:'fillet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { female:false, station:'rulesRealm', headwear:'furHat' },
      { female:true, station:'isRoyal', headwear:'maphorion' },
      { female:true, child:false, minAge:22, roll:{ salt:'wardrobe-head', index:1, above:150 },
        headwear:'templeRings' },
      { female:true, child:false, minAge:22, station:'isGentle', headwear:'maphorion' },
      { female:true, child:false, minAge:22, headwear:'kerchief' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:90 },
        headwear:'fillet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:128 },
        headwear:'helm' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:110 },
        headwear:'furHat' }
    ]
  },
  /* The Rus before the conversion: Ibn Fadlan saw their men wear a cloak
     covering one side and leaving one arm free, and Rus women of Gnezdovo
     and Kyiv were buried in strap dresses with oval brooches. */
  east_rus_varangian:{
    dresses:[
      { culture:'rus', yearMax:987, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[76,66,54] },
      { role:'clergy', garment:'robe', color:[96,82,64] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[124,52,60] },
      { child:true, station:'isGentle', garment:'coat', color:[110,56,60] },
      { child:true, female:true, garment:'gown', color:[164,148,116] },
      { child:true, garment:'tunic', color:[156,140,106] },
      { female:true, child:false, station:'isRoyal', garment:'apronDress', color:[118,44,52] },
      { female:true, child:false, station:'isLanded', garment:'apronDress', color:[66,84,108] },
      { female:true, child:false, garment:'apronDress', color:[120,100,72] },
      { station:'isRoyal', garment:'chlamys', color:[112,40,52] },
      { station:'isLanded', garment:'chlamys', color:[70,84,104] },
      { roles:['arms'], garment:'chlamys', color:[104,90,68] },
      { roles:['trading'], garment:'caftan', color:[78,100,90] },
      { station:'isSerf', garment:'tunic', color:[150,136,104] },
      { garment:'tunic', color:[140,126,96] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[228,222,204] },
      { child:false, station:'isGentle', kind:'undertunic', color:[220,208,182] }
    ],
    cloak:[
      { female:true, child:false, station:'isLanded', notRoles:['cloister', 'clergy'],
        kind:'pinnedCloak', color:[96,60,64] },
      { female:true, child:false, notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:80 }, kind:'pinnedCloak', color:[100,86,68] },
      { female:false, child:false, notStation:'isLanded', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:60 }, kind:'pinnedCloak', color:[104,90,68] }
    ],
    trim:[
      { station:'isLanded', color:[196,164,82] },
      { color:[136,104,74] }
    ],
    fur:[
      { station:'isRoyal', color:[96,74,58] },
      { color:[110,88,66] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { female:false, station:'rulesRealm', headwear:'furHat' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:110 },
        headwear:'helm' },
      { female:true, child:false, minAge:22, headwear:'kerchief' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:120 },
        headwear:'furHat' }
    ]
  },
  /* Steppe dress of the Hunnic and khaganate ages: the Turkic stone
     statues and Sogdian murals show belted caftans with lapels for men and
     women, pointed caps and the khagan's crown. The Khazars and the
     Conquest-period Magyars wore the same coats and belt sets. Boys rode
     from childhood in the crossover riding coat; women of the people wore
     the long wrap coat. */
  east_steppe_early:{
    dresses:[
      { culture:'turkic', yearMax:999, basis:'attested' },
      { culture:'khazar',
        basis:{ from:'turkic', year:700,
          reason:'The Khazars ruled as a Turkic khaganate and wore its caftans and caps.' } },
      { culture:'magyar', yearMax:999,
        basis:{ from:'turkic', year:850,
          reason:'Conquest-period Magyar graves show belted steppe caftans and belt sets like their Turkic neighbours.' } },
      { tradition:'steppe', yearMax:999,
        basis:{ from:'turkic', year:600,
          reason:'Steppe peoples without dress of their own follow the Turkic caftans of the khaganate ages.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[90,74,58] },
      { role:'clergy', garment:'robe', color:[96,80,64] },
      { child:true, female:true, station:'isGentle', garment:'wrapCoat', color:[128,50,70] },
      { child:true, station:'isGentle', garment:'ridingCoat', color:[132,48,50] },
      { child:true, female:true, garment:'wrapCoat', color:[140,114,84] },
      { child:true, garment:'ridingCoat', color:[124,104,76] },
      { station:'isImperial', garment:'caftan', color:[140,40,40] },
      { station:'isRoyal', garment:'caftan', color:[124,46,52] },
      { female:true, station:'isGentle', garment:'caftan', color:[118,48,72] },
      { female:true, garment:'wrapCoat', color:[130,104,76] },
      { station:'isLanded', garment:'caftan', color:[76,92,110] },
      { roles:['arms'], garment:'caftan', color:[110,92,66] },
      { roles:['trading'], garment:'caftan', color:[84,104,92] },
      { garment:'caftan', color:[118,100,72] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[226,218,200] },
      { child:false, station:'isGentle', kind:'undertunic', color:[216,202,176] }
    ],
    cloak:[
      { child:false, station:'isRoyal', kind:'furMantle', color:[96,52,46] },
      { child:false, station:'isLanded', notStation:'isRoyal', notRoles:['cloister', 'clergy'],
        kind:'cape', color:[84,70,60] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[118,104,82] }
    ],
    trim:[
      { station:'isRoyal', color:[212,178,84] },
      { station:'isLanded', color:[186,156,80] },
      { color:[150,112,72] }
    ],
    fur:[
      { station:'isRoyal', color:[220,210,190] },
      { color:[116,92,66] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'crown' },
      { station:'isRoyal', headwear:'crown' },
      { female:false, station:'rulesRealm', headwear:'pointedCap' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:150 },
        headwear:'helm' },
      { female:true, child:false, minAge:22, station:'isGentle', headwear:'pointedCap' },
      { female:true, child:false, minAge:22, headwear:'kerchief' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:80 },
        headwear:'pointedCap' },
      { child:false, roll:{ salt:'wardrobe-extra', index:0, above:40 },
        headwear:'furHat' }
    ]
  },
  /* Steppe dress of the Seljuk and Cuman age: Seljuk court figures in silk
     qaba coats with armbands, the tall caps of the Cuman stone statues,
     caftans for riders and herders, riding coats for boys and wrap coats
     for women of the people. */
  east_steppe_late:{
    dresses:[
      { culture:'turkic', yearMin:1000, basis:'attested' },
      { tradition:'steppe', yearMin:1000,
        basis:{ from:'turkic', year:1100,
          reason:'Steppe peoples without dress of their own follow the Turkic dress of the Seljuk and Cuman age.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[90,74,58] },
      { role:'clergy', garment:'robe', color:[96,80,64] },
      { child:true, female:true, station:'isGentle', garment:'wrapCoat', color:[124,52,76] },
      { child:true, station:'isGentle', garment:'ridingCoat', color:[128,46,54] },
      { child:true, female:true, garment:'wrapCoat', color:[142,114,86] },
      { child:true, garment:'ridingCoat', color:[126,106,78] },
      { station:'isImperial', garment:'qaba', color:[136,36,44] },
      { station:'isRoyal', garment:'qaba', color:[130,40,52] },
      { female:true, station:'isGentle', garment:'qaba', color:[112,48,78] },
      { female:true, garment:'wrapCoat', color:[132,104,78] },
      { station:'isLanded', garment:'qaba', color:[62,90,104] },
      { roles:['arms'], garment:'caftan', color:[110,92,66] },
      { roles:['trading'], garment:'qaba', color:[84,104,92] },
      { garment:'caftan', color:[118,100,72] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[226,218,200] },
      { child:false, station:'isGentle', kind:'undertunic', color:[216,202,176] }
    ],
    cloak:[
      { child:false, station:'isRoyal', kind:'furMantle', color:[96,52,46] },
      { child:false, station:'isLanded', notStation:'isRoyal', notRoles:['cloister', 'clergy'],
        kind:'cape', color:[80,72,64] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[118,104,82] }
    ],
    trim:[
      { station:'isRoyal', color:[214,180,86] },
      { station:'isLanded', color:[190,160,82] },
      { color:[150,112,72] }
    ],
    fur:[
      { station:'isRoyal', color:[220,210,190] },
      { color:[116,92,66] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'crown' },
      { station:'isRoyal', headwear:'crown' },
      { female:false, station:'rulesRealm', headwear:'pointedCap' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:128 },
        headwear:'helm' },
      { female:true, child:false, minAge:22, station:'isGentle', headwear:'pointedCap' },
      { female:true, child:false, minAge:22, headwear:'kerchief' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:70 },
        headwear:'pointedCap' },
      { child:false, roll:{ salt:'wardrobe-extra', index:0, above:40 },
        headwear:'furHat' }
    ]
  },
  /* The Christian kingdom of Hungary: the court took up Latin court dress
     after Stephen's coronation, while warriors kept the steppe caftan and
     pointed cap. Women of rank wore a long gown under a sleeveless
     surcoat and a half-round mantle. */
  east_magyar_kingdom:{
    dresses:[
      { culture:'magyar', yearMin:1000,
        basis:{ from:'german', year:1000,
          reason:'After Stephen the Hungarian court wore Latin Christian court dress; riders kept steppe coats.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', garment:'cassock', color:[60,56,62] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[110,64,120] },
      { child:true, station:'isGentle', garment:'coat', color:[126,60,58] },
      { child:true, female:true, garment:'gown', color:[152,130,102] },
      { child:true, garment:'tunic', color:[146,128,96] },
      { station:'isRoyal', garment:'royal', color:[106,58,126] },
      { station:'isLanded', garment:'court', color:[134,56,54] },
      { female:true, station:'isGentle', garment:'gown', color:[100,60,110] },
      { female:true, garment:'gown', color:[150,128,100] },
      { roles:['arms'], garment:'caftan', color:[110,92,66] },
      { station:'isGentle', garment:'cote', color:[76,91,119] },
      { roles:['trading'], garment:'doublet', color:[70,108,96] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[108,98,68] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[230,224,208] },
      { child:false, station:'isGentle', kind:'undertunic', color:[220,208,180] }
    ],
    over:[
      { female:true, child:false, station:'isGentle', notStation:'isRoyal', kind:'surcoat',
        color:[96,56,60] }
    ],
    cloak:[
      { child:false, station:'isRoyal', kind:'furMantle', color:[100,56,120] },
      { child:false, station:'isGentle', notRoles:['arms', 'cloister', 'clergy'],
        kind:'semicircularCloak', color:[88,56,70] },
      { child:false, notStation:'isGentle', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:100 }, kind:'hoodedCloak', color:[112,98,76] }
    ],
    trim:[
      { station:'isLanded', color:[192,162,78] },
      { color:[146,126,92] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { color:[118,96,72] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { roles:['clergy'], station:'isGentle', headwear:'mitre' },
      { female:true, minAge:46, roll:{ salt:'wardrobe-head', index:1, above:84 },
        headwear:'wimple' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:120 },
        headwear:'veil' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:110 },
        headwear:'pointedCap' },
      { female:true, notStation:'isLanded', child:false,
        roll:{ salt:'wardrobe-extra', index:0, above:88 }, headwear:'kerchief' },
      { female:true, child:false, minAge:22, headwear:'veil' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'fillet' },
      { female:false, notStation:'isGentle', child:false,
        roll:{ salt:'wardrobe-extra', index:0, above:150 }, headwear:'furHat' }
    ]
  },
  /* Baltic dress from Latvian, Lithuanian and Prussian graves: wool
     shawls pinned with bronze, bronze spiral head wreaths for women, and
     men's cloaks pinned at the shoulder. */
  east_baltic:{
    dresses:[
      { culture:'baltic', basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', garment:'robe', color:[92,80,62] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[60,80,112] },
      { child:true, station:'isGentle', garment:'tunic', color:[96,106,80] },
      { child:true, female:true, garment:'gown', color:[110,122,150] },
      { child:true, garment:'tunic', color:[150,136,104] },
      { female:true, child:false, station:'isLanded', garment:'robe', color:[52,72,104] },
      { female:true, child:false, garment:'robe', color:[70,84,112] },
      { station:'isRoyal', garment:'chlamys', color:[112,46,50] },
      { station:'isLanded', garment:'chlamys', color:[72,90,74] },
      { roles:['arms'], garment:'tunic', color:[108,94,70] },
      { station:'isSerf', garment:'tunic', color:[150,136,104] },
      { garment:'tunic', color:[140,126,96] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[230,224,206] },
      { child:false, station:'isGentle', kind:'undertunic', color:[220,208,180] }
    ],
    cloak:[
      { female:true, child:false, station:'isLanded', notRoles:['cloister', 'clergy'],
        kind:'pinnedCloak', color:[74,92,120] },
      { female:true, child:false, notRoles:['cloister', 'clergy'], kind:'pinnedCloak',
        color:[96,100,116] },
      { female:false, child:false, notStation:'isLanded', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:80 }, kind:'pinnedCloak', color:[104,92,70] }
    ],
    trim:[
      { station:'isLanded', color:[196,160,82] },
      { color:[176,138,72] }
    ],
    fur:[
      { station:'isRoyal', color:[96,74,58] },
      { color:[110,88,66] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:90 },
        headwear:'templeRings' },
      { female:true, child:false, minAge:22, headwear:'kerchief' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:150 },
        headwear:'helm' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:120 },
        headwear:'furHat' }
    ]
  },
  /* Finnic dress after the Eura and Luistari graves: an apron and dress
     held by a pair of brooches, a bronze spiral head ornament for women,
     and men's cloaks pinned with a penannular brooch. */
  east_finnic:{
    dresses:[
      { culture:'finnic', yearMax:799,
        basis:{ from:'finnic', year:1000,
          reason:'Earlier Finnic dress is little known; it follows the Viking-age grave costume.' } },
      { culture:'finnic', yearMin:800, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', garment:'robe', color:[92,80,62] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[58,80,112] },
      { child:true, station:'isGentle', garment:'tunic', color:[92,104,80] },
      { child:true, female:true, garment:'gown', color:[112,126,152] },
      { child:true, garment:'tunic', color:[146,130,100] },
      { female:true, child:false, station:'isLanded', garment:'apronDress', color:[50,70,100] },
      { female:true, child:false, garment:'apronDress', color:[64,80,104] },
      { station:'isLanded', garment:'chlamys', color:[86,96,70] },
      { roles:['arms'], garment:'tunic', color:[108,94,70] },
      { garment:'tunic', color:[132,118,90] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[230,224,206] },
      { child:false, station:'isGentle', kind:'undertunic', color:[220,208,180] }
    ],
    cloak:[
      { female:true, child:false, station:'isLanded', notRoles:['cloister', 'clergy'],
        kind:'pinnedCloak', color:[70,86,112] },
      { female:true, child:false, notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:80 }, kind:'pinnedCloak', color:[98,100,116] },
      { female:false, child:false, notStation:'isLanded', notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:80 }, kind:'pinnedCloak', color:[104,92,70] }
    ],
    trim:[
      { station:'isLanded', color:[192,158,82] },
      { color:[176,138,72] }
    ],
    fur:[
      { station:'isRoyal', color:[220,214,200] },
      { color:[108,86,64] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'templeRings' },
      { female:true, child:false, minAge:22, headwear:'kerchief' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:150 },
        headwear:'helm' },
      { child:false, roll:{ salt:'wardrobe-extra', index:0, above:110 },
        headwear:'furHat' }
    ]
  },
  /* Sami dress: little survives from the period, so it follows Finnic
     tunics and furs, with fur caps against the northern cold. Women wore
     the belted coat of the gakti where men wore the shorter tunic. */
  east_sami:{
    dresses:[
      { culture:'sami',
        basis:{ from:'finnic', year:1000,
          reason:'Early Sami dress is little attested; tunics, furs and caps follow neighbouring Finnic dress.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', garment:'robe', color:[92,80,62] },
      { child:true, female:true, station:'isGentle', garment:'coat', color:[76,86,124] },
      { child:true, station:'isGentle', garment:'tunic', color:[84,92,124] },
      { child:true, female:true, garment:'coat', color:[104,110,132] },
      { child:true, garment:'tunic', color:[124,106,84] },
      { female:true, station:'isLanded', garment:'coat', color:[70,82,122] },
      { female:true, garment:'coat', color:[92,98,122] },
      { station:'isLanded', garment:'tunic', color:[70,80,116] },
      { garment:'tunic', color:[118,100,78] }
    ],
    under:[
      { female:true, child:false, kind:'undertunic', color:[226,220,204] },
      { child:false, station:'isGentle', kind:'undertunic', color:[216,204,180] }
    ],
    cloak:[
      { child:false, station:'isLanded', notRoles:['cloister', 'clergy'], kind:'hoodedCloak',
        color:[150,136,116] },
      { child:false, notRoles:['cloister', 'clergy'],
        roll:{ salt:'wardrobe-cloak', index:0, above:60 }, kind:'hoodedCloak', color:[132,118,98] }
    ],
    trim:[
      { station:'isLanded', color:[170,52,46] },
      { color:[150,64,52] }
    ],
    fur:[
      { station:'isRoyal', color:[226,222,212] },
      { color:[150,136,116] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isRoyal', headwear:'circlet' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:110 },
        headwear:'kerchief' },
      { child:false, roll:{ salt:'wardrobe-extra', index:0, above:50 },
        headwear:'furHat' },
      { female:true, child:false, minAge:22, headwear:'kerchief' },
      { female:false, child:false, headwear:'pointedCap' }
    ]
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.wardrobes_east).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.wardrobes, id))
      throw new Error('Duplicate regional wardrobe: ' + id);
    FBDATA.wardrobes[id] = FBDATA.wardrobes_east[id];
  });
})();
