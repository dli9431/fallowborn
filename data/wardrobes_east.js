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
   end of the period. */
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
      { station:'isImperial', garment:'chlamys', color:[92,43,103] },
      { station:'isRoyal', garment:'chlamys', color:[125,65,103] },
      { female:true, station:'isGentle', garment:'dalmatica', color:[124,52,74] },
      { station:'isLanded', garment:'chlamys', color:[214,204,180] },
      { roles:['arms'], garment:'lateMilitary', color:[142,111,80] },
      { roles:['civic'], garment:'lateCivil', color:[216,206,177] },
      { station:'isGentle', garment:'lateCivil', color:[190,173,144] },
      { roles:['trading'], garment:'lateTunic', color:[84,111,100] },
      { roles:['craft'], garment:'lateTunic', color:[113,109,87] },
      { station:'isSerf', garment:'lateTunic', color:[125,107,80] },
      { garment:'lateTunic', color:[129,117,91] }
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
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'diadem' },
      { station:'isRoyal', headwear:'circlet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:128 },
        headwear:'ridgeHelm' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:110 },
        headwear:'maphorion' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:60 },
        headwear:'veil' }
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
      { station:'isImperial', garment:'loros', color:[118,42,72] },
      { station:'isRoyal', garment:'chlamys', color:[104,48,96] },
      { female:true, station:'isGentle', garment:'dalmatica', color:[122,40,70] },
      { station:'isLanded', garment:'chlamys', color:[150,44,52] },
      { roles:['arms'], garment:'gambeson', color:[120,98,70] },
      { station:'isGentle', garment:'dalmatica', color:[70,86,120] },
      { roles:['trading'], garment:'tunic', color:[80,106,96] },
      { roles:['craft'], garment:'tunic', color:[96,92,74] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[112,98,70] }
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
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'circlet' },
      { station:'rulesRealm', headwear:'circlet' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:100 },
        headwear:'maphorion' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:50 },
        headwear:'veil' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:96 },
        headwear:'helm' },
      { any:[{ roles:['trading'] }, { roles:['craft'] }], female:false, child:false,
        roll:{ salt:'wardrobe-head', index:2, above:150 }, headwear:'cap' }
    ]
  },
  /* Komnenian and later Byzantine dress, worn also at the Georgian court of
     David IV and Tamar (Gelati and Vardzia portraits): loros for the
     sovereign, the caftan-like kabbadion of the court, silk dalmatica for
     women, mantle veils. */
  east_byzantine_komnenian:{
    dresses:[
      { culture:'greek', yearMin:1081, basis:'attested' },
      { culture:'georgian', yearMin:1081, basis:'attested' }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[44,40,40] },
      { role:'clergy', garment:'lateVestment', color:[210,200,176] },
      { station:'isImperial', garment:'loros', color:[124,38,64] },
      { station:'isRoyal', garment:'loros', color:[110,44,88] },
      { female:true, station:'isGentle', garment:'dalmatica', color:[118,36,66] },
      { station:'isLanded', garment:'caftan', color:[128,40,52] },
      { roles:['arms'], garment:'caftan', color:[116,96,68] },
      { station:'isGentle', garment:'caftan', color:[64,88,110] },
      { roles:['trading'], garment:'tunic', color:[80,106,96] },
      { roles:['craft'], garment:'tunic', color:[96,92,74] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[112,98,70] }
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
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:90 },
        headwear:'maphorion' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:50 },
        headwear:'veil' },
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
      { station:'isRoyal', garment:'qaba', color:[120,40,56] },
      { female:true, station:'isGentle', garment:'robe', color:[112,52,70] },
      { station:'isLanded', garment:'qaba', color:[96,54,70] },
      { roles:['arms'], garment:'qaba', color:[118,96,70] },
      { station:'isGentle', garment:'qaba', color:[70,84,104] },
      { female:true, garment:'robe', color:[132,108,84] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[110,96,70] }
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
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { female:false, child:false, station:'isLanded', headwear:'qalansuwa' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:70 },
        headwear:'veil' },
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
      { station:'isRoyal', garment:'qaba', color:[140,40,48] },
      { female:true, station:'isGentle', garment:'dalmatica', color:[120,44,60] },
      { station:'isLanded', garment:'qaba', color:[112,48,60] },
      { roles:['arms'], garment:'caftan', color:[118,96,70] },
      { station:'isGentle', garment:'qaba', color:[66,86,100] },
      { female:true, garment:'robe', color:[136,104,80] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[110,96,70] }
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
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { female:false, child:false, station:'isLanded', headwear:'qalansuwa' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:110 },
        headwear:'maphorion' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:60 },
        headwear:'veil' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:110 },
        headwear:'helm' },
      { female:false, child:false, station:'isGentle',
        roll:{ salt:'wardrobe-extra', index:0, above:120 }, headwear:'qalansuwa' }
    ]
  },
  /* Early Slavic dress, known mostly from later graves: linen shirts and
     wool cloaks, fur caps, and the first temple rings of Great Moravian
     women. */
  east_slavic_early:{
    dresses:[
      { culture:'slavic', yearMax:899,
        basis:{ from:'slavic', year:950,
          reason:'Early Slavic dress is known mainly from tenth-century graves; it follows their shirts, cloaks and caps.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[76,66,54] },
      { role:'clergy', garment:'cassock', color:[60,56,62] },
      { station:'isRoyal', garment:'caftan', color:[110,44,48] },
      { station:'isLanded', garment:'caftan', color:[86,70,110] },
      { roles:['arms'], garment:'tunic', color:[118,100,74] },
      { female:true, garment:'tunic', color:[196,186,156] },
      { station:'isSerf', garment:'tunic', color:[170,158,124] },
      { garment:'tunic', color:[160,148,116] }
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
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { female:false, station:'rulesRealm', headwear:'furHat' },
      { female:true, station:'isRoyal', headwear:'circlet' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:140 },
        headwear:'templeRings' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:60 },
        headwear:'kerchief' },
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
      { station:'isImperial', garment:'loros', color:[118,42,72] },
      { female:true, station:'isRoyal', garment:'dalmatica', color:[122,46,66] },
      { station:'isRoyal', garment:'chlamys', color:[118,44,60] },
      { female:true, station:'isLanded', garment:'dalmatica', color:[92,60,100] },
      { station:'isLanded', garment:'caftan', color:[90,66,104] },
      { roles:['arms'], garment:'caftan', color:[110,90,66] },
      { roles:['trading'], garment:'caftan', color:[78,100,90] },
      { female:true, garment:'tunic', color:[198,188,158] },
      { station:'isSerf', garment:'tunic', color:[170,158,124] },
      { garment:'tunic', color:[156,144,112] }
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
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { female:false, station:'rulesRealm', headwear:'furHat' },
      { female:true, station:'isRoyal', headwear:'maphorion' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:150 },
        headwear:'templeRings' },
      { female:true, child:false, station:'isGentle', roll:{ salt:'wardrobe-head', index:1, above:60 },
        headwear:'maphorion' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:60 },
        headwear:'kerchief' },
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
      { female:true, station:'isRoyal', garment:'apronDress', color:[118,44,52] },
      { female:true, station:'isLanded', garment:'apronDress', color:[66,84,108] },
      { female:true, garment:'apronDress', color:[120,100,72] },
      { station:'isRoyal', garment:'chlamys', color:[112,40,52] },
      { station:'isLanded', garment:'chlamys', color:[70,84,104] },
      { roles:['arms'], garment:'chlamys', color:[104,90,68] },
      { roles:['trading'], garment:'caftan', color:[78,100,90] },
      { station:'isSerf', garment:'tunic', color:[150,136,104] },
      { garment:'tunic', color:[140,126,96] }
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
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:150 },
        headwear:'kerchief' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:120 },
        headwear:'furHat' }
    ]
  },
  /* Steppe dress of the Hunnic and khaganate ages: the Turkic stone
     statues and Sogdian murals show belted caftans with lapels for men and
     women, pointed caps and the khagan's crown. The Khazars and the
     Conquest-period Magyars wore the same coats and belt sets. */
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
      { station:'isImperial', garment:'caftan', color:[140,40,40] },
      { station:'isRoyal', garment:'caftan', color:[124,46,52] },
      { female:true, station:'isGentle', garment:'caftan', color:[118,48,72] },
      { station:'isLanded', garment:'caftan', color:[76,92,110] },
      { roles:['arms'], garment:'caftan', color:[110,92,66] },
      { roles:['trading'], garment:'caftan', color:[84,104,92] },
      { female:true, garment:'caftan', color:[130,104,76] },
      { garment:'caftan', color:[118,100,72] }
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
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:110 },
        headwear:'kerchief' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:80 },
        headwear:'pointedCap' },
      { child:false, roll:{ salt:'wardrobe-extra', index:0, above:40 },
        headwear:'furHat' }
    ]
  },
  /* Steppe dress of the Seljuk and Cuman age: Seljuk court figures in silk
     qaba coats with armbands, the tall caps of the Cuman stone statues,
     caftans for riders and herders. */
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
      { station:'isImperial', garment:'qaba', color:[136,36,44] },
      { station:'isRoyal', garment:'qaba', color:[130,40,52] },
      { female:true, station:'isGentle', garment:'qaba', color:[112,48,78] },
      { station:'isLanded', garment:'qaba', color:[62,90,104] },
      { roles:['arms'], garment:'caftan', color:[110,92,66] },
      { roles:['trading'], garment:'qaba', color:[84,104,92] },
      { female:true, garment:'caftan', color:[132,104,78] },
      { garment:'caftan', color:[118,100,72] }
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
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:110 },
        headwear:'kerchief' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:70 },
        headwear:'pointedCap' },
      { child:false, roll:{ salt:'wardrobe-extra', index:0, above:40 },
        headwear:'furHat' }
    ]
  },
  /* The Christian kingdom of Hungary: the court took up Latin court dress
     after Stephen's coronation, while warriors kept the steppe caftan and
     pointed cap. */
  east_magyar_kingdom:{
    dresses:[
      { culture:'magyar', yearMin:1000,
        basis:{ from:'german', year:1000,
          reason:'After Stephen the Hungarian court wore Latin Christian court dress; riders kept steppe coats.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', garment:'cassock', color:[60,56,62] },
      { station:'isRoyal', garment:'royal', color:[106,58,126] },
      { station:'isLanded', garment:'court', color:[134,56,54] },
      { roles:['arms'], garment:'caftan', color:[110,92,66] },
      { station:'isGentle', garment:'cote', color:[76,91,119] },
      { roles:['trading'], garment:'doublet', color:[70,108,96] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[108,98,68] }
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
      { female:true, station:'isLanded', garment:'robe', color:[52,72,104] },
      { female:true, garment:'robe', color:[70,84,112] },
      { station:'isRoyal', garment:'chlamys', color:[112,46,50] },
      { station:'isLanded', garment:'chlamys', color:[72,90,74] },
      { roles:['arms'], garment:'tunic', color:[108,94,70] },
      { station:'isSerf', garment:'tunic', color:[150,136,104] },
      { garment:'tunic', color:[140,126,96] }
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
      { female:true, roll:{ salt:'wardrobe-head', index:1, above:90 },
        headwear:'templeRings' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:40 },
        headwear:'kerchief' },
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
      { female:true, station:'isLanded', garment:'apronDress', color:[50,70,100] },
      { female:true, garment:'apronDress', color:[64,80,104] },
      { station:'isLanded', garment:'chlamys', color:[86,96,70] },
      { roles:['arms'], garment:'tunic', color:[108,94,70] },
      { garment:'tunic', color:[132,118,90] }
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
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:40 },
        headwear:'kerchief' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:150 },
        headwear:'helm' },
      { child:false, roll:{ salt:'wardrobe-extra', index:0, above:110 },
        headwear:'furHat' }
    ]
  },
  /* Sami dress: little survives from the period, so it follows Finnic
     tunics and furs, with fur caps against the northern cold. */
  east_sami:{
    dresses:[
      { culture:'sami',
        basis:{ from:'finnic', year:1000,
          reason:'Early Sami dress is little attested; tunics, furs and caps follow neighbouring Finnic dress.' } }
    ],
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', garment:'robe', color:[92,80,62] },
      { station:'isLanded', garment:'tunic', color:[70,80,116] },
      { female:true, garment:'tunic', color:[92,98,122] },
      { garment:'tunic', color:[118,100,78] }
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
