/* Regional wardrobes, West. Each entry is a wardrobe in the schema of
   data/wardrobes.js and joins FBDATA.wardrobes here; a wardrobe id that
   already exists is an error, never a replacement. Era and government
   costumes still choose among all wardrobes.

   The wardrobes dress the romance, west_european and celtic traditions and
   the gothic-parent cultures by period, through their dresses entries
   (docs/MODDING.md, Period appearance). Each culture's entries join with no
   gap and the outer ones are open, so a subject of that culture finds dress
   of its own at every bookmark and later in a long campaign. Bookmark-only
   cultures (gallo_roman, hispano_roman, alamannic, gepid, brittonic,
   saxon_476, frisian_476, north_germanic_476, northern_british_867) have no
   entry: they wear their parent culture's dress through the parent link.

   Every wardrobe declares all five parts, so no part of one period leaks
   into another. Basis 'attested' marks dress that follows period evidence
   for that culture (mosaics, manuscripts, grave goods, sculpture and
   writers of the time); an approximation names the culture and year it
   follows. This is a short corrections pass, not a census: colours are
   tendencies and rolls keep rows of portraits varied. Faith covers come
   first in every headwear list, so a faith that expects one still wears it.

   Women's and children's dress, layers. A woman below the royal rank wears
   a long gown (the declared figure kind gown), or the Germanic and Norse
   apron dress where the grave finds put it, never the man's tunic; a girl
   wears a gown and a boy a tunic. Women's head coverings follow age as the
   stand-in for marital status, which the rules cannot read: from twenty a
   woman wears the veil or mantle veil of her wardrobe, a commoner from
   fourteen the kerchief, and only girls of rank under twenty may go with a
   fillet. The under, over and cloak lists dress the layers by station from
   the declared kinds: the linen undertunic (the shift or undergown of every
   woman, the undertunic of rank and of free men, nothing for a serf man or
   a commoner child), the sideless surcoat of landed and gentry women and
   knights from the twelfth century, and the cloak by rank (hooded for a
   freeholder, pinned for gentry, semicircular for barons, fur-lined for
   counts, dukes and kings, pinned at the shoulder for Germanic, Norse and
   Gaelic dress). Men whose garment is already a mantle or chlamys (Roman
   and Gaelic landed men, counts and dukes of the early Middle Ages) have no
   cloak layer, so the mantle is not drawn twice. Layer rules without a
   matching row draw nothing, so a serf has no cloak. The dress follows the
   attested evidence cited per wardrobe: Roman and Byzantine women's tunica
   and palla (Ravenna mosaics, Egyptian burials), Anglo-Saxon and Frankish
   linen undergown with a headrail or veil (grave finds, Bede, Aldhelm),
   Viking smokkr over a linen shift with a kerchief (Birka, Hedeby), Gaelic
   léine and brat (law tracts) and the cote, sideless surcoat and kerchief
   of twelfth and thirteenth century manuscripts (Winchester Bible, Maciejowski
   Bible, the Manesse codex).

   Garments and headwear from js/portrait_garments.js used here: chlamys
   (late Roman officials and courts, Germanic and later emperors in Roman
   style), dalmatica (bishops' and deacons' vestment, late Roman and
   Romanized women), apronDress (the Germanic peplos with paired shoulder
   brooches, and the Norse strap dress with oval brooches), maphorion (the
   mantle veil of late Roman, Italian and early medieval women) and
   pointedCap (the brimmed Jewish hat of the twelfth and thirteenth
   centuries). */
window.FBDATA = window.FBDATA || {};

FBDATA.wardrobes_west = {
  /* Late Roman provincials. Officials and courtiers in the white chlamys
     with a purple tablion and rulers in the purple one, as in the Ravenna
     mosaics; bishops in the dalmatic; women of rank in the dalmatica with
     the palla drawn over the head. */
  west_late_roman:{
    garments:[
      { role:'cloister', garment:'lateVestment', color:[105,99,79] },
      { role:'clergy', station:'isGentle', garment:'dalmatica', color:[226,218,196] },
      { role:'clergy', garment:'lateVestment', color:[218,209,180] },
      { station:'isImperial', garment:'chlamys', color:[92,43,103] },
      { government:'roman_civic', station:'isRoyal', garment:'chlamys', color:[125,65,103] },
      { station:'isRoyal', garment:'chlamys', color:[104,65,118] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[158,98,104] },
      { child:true, female:true, garment:'gown', color:[160,138,104] },
      { child:true, station:'isGentle', garment:'lateTunic', color:[196,184,150] },
      { child:true, garment:'lateTunic', color:[132,116,86] },
      { female:true, child:false, station:'isLanded', garment:'dalmatica', color:[150,84,92] },
      { female:true, child:false, station:'isGentle', garment:'dalmatica', color:[176,150,124] },
      { female:true, child:false, station:'isSerf', garment:'gown', color:[148,130,100] },
      { female:true, child:false, garment:'gown', color:[118,128,104] },
      { station:'isLanded', garment:'chlamys', color:[214,204,178] },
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
      { station:'isLanded', color:[120,52,96] },
      { role:'clergy', color:[165,96,79] },
      { station:'isGentle', color:[134,72,91] },
      { color:[146,126,92] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { color:[122,104,84] }
    ],
    headwear:[
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'diadem' },
      { government:'roman_civic', station:'isRoyal', headwear:'none' },
      { station:'isRoyal', headwear:'circlet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:128 },
        headwear:'ridgeHelm' },
      { female:true, child:false, station:'isGentle', roll:{ salt:'wardrobe-head', index:1, above:120 },
        headwear:'maphorion' },
      { female:true, child:false, minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:14, notStation:'isGentle', headwear:'kerchief' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:150 },
        headwear:'veil' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,230,212] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    cloak:[
      { female:true, station:'isGentle', kind:'semicircularCloak', color:[134,78,96] },
      { station:'isGentle', notStation:'isLanded', kind:'pinnedCloak', color:[170,150,116] },
      { station:'isFreeholder', child:false, kind:'hoodedCloak', color:[128,112,84] }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ],
    dresses:[
      { culture:'roman', yearMax:599, basis:'attested' },
      { culture:'italian', yearMax:567,
        basis:{ from:'roman', year:476, reason:'Italians before the Lombard arrival dress as late Roman provincials.' } },
      { culture:'iberian', yearMax:599,
        basis:{ from:'roman', year:476, reason:'Hispano-Roman provincials keep late Roman civil dress under Gothic and Suevic kings.' } },
      { culture:'occitan', yearMax:599,
        basis:{ from:'roman', year:476, reason:'The Gallo-Roman south keeps late Roman civil dress under Gothic and Frankish kings.' } },
      { culture:'basque', yearMax:599,
        basis:{ from:'roman', year:476, reason:'No distinct Basque dress is known for the period; the provinces of the western Pyrenees wore late Roman dress.' } }
    ]
  },

  /* Germanic peoples of the migration period. Men in the belted tunic,
     trousers and the cloak pinned at the shoulder; kings in Roman consular
     style, as Theodoric and Clovis were; women in the peplos fastened with
     paired brooches at the shoulders, as the grave finds lay them out. */
  west_germanic_migration:{
    garments:[
      { role:'cloister', garment:'lateVestment', color:[105,99,79] },
      { role:'clergy', station:'isGentle', garment:'dalmatica', color:[222,212,188] },
      { role:'clergy', garment:'lateVestment', color:[210,200,170] },
      { station:'isImperial', garment:'chlamys', color:[96,44,100] },
      { female:false, station:'isRoyal', garment:'chlamys', color:[112,52,70] },
      { female:true, station:'isRoyal', garment:'dalmatica', color:[120,58,96] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[96,112,136] },
      { child:true, female:true, garment:'gown', color:[150,128,92] },
      { child:true, station:'isGentle', garment:'lateTunic', color:[110,104,128] },
      { child:true, garment:'lateTunic', color:[138,120,88] },
      { female:true, child:false, station:'isLanded', garment:'apronDress', color:[128,62,52] },
      { female:true, child:false, station:'isGentle', garment:'apronDress', color:[70,92,120] },
      { female:true, child:false, garment:'apronDress', color:[140,118,84] },
      { station:'isLanded', garment:'lateMantle', color:[110,70,58] },
      { roles:['arms'], garment:'lateMilitary', color:[128,104,72] },
      { station:'isGentle', garment:'lateTunic', color:[92,98,122] },
      { roles:['trading'], garment:'lateTunic', color:[84,104,90] },
      { roles:['craft'], garment:'lateTunic', color:[110,102,80] },
      { station:'isSerf', garment:'lateTunic', color:[124,106,78] },
      { garment:'lateTunic', color:[132,114,84] }
    ],
    trim:[
      { station:'isRoyal', color:[200,164,72] },
      { station:'isLanded', color:[168,52,44] },
      { station:'isGentle', color:[150,120,70] },
      { color:[140,120,86] }
    ],
    fur:[
      { station:'isRoyal', color:[226,218,204] },
      { color:[118,98,76] }
    ],
    headwear:[
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'diadem' },
      { station:'isRoyal', headwear:'circlet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:110 },
        headwear:'ridgeHelm' },
      { female:true, child:false, minAge:20, roll:{ salt:'wardrobe-head', index:1, above:140 },
        headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:14, notStation:'isGentle', headwear:'kerchief' },
      { female:true, child:false, roll:{ salt:'wardrobe-extra', index:0, above:200 },
        headwear:'fillet' },
      { female:false, child:false, notStation:'isGentle', roll:{ salt:'wardrobe-extra', index:0, above:216 },
        headwear:'cap' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,230,212] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    cloak:[
      { female:true, station:'isRoyal', kind:'semicircularCloak', color:[96,48,92] },
      { female:true, station:'isGentle', kind:'pinnedCloak', color:[96,98,70] },
      { station:'isGentle', notStation:'isLanded', kind:'pinnedCloak', color:[104,92,112] },
      { station:'isFreeholder', child:false, kind:'pinnedCloak', color:[112,98,74] }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ],
    dresses:[
      { culture:'gothic', yearMax:649, basis:'attested' },
      { culture:'frankish', yearMax:599, basis:'attested' },
      { culture:'lombard', yearMax:649, basis:'attested' },
      { culture:'english', yearMax:649, basis:'attested' },
      { culture:'vandal', yearMax:649,
        basis:{ from:'gothic', year:476, reason:'Vandal grave dress and court ways follow the Gothic peoples they migrated with.' } },
      { culture:'burgundian', yearMax:649,
        basis:{ from:'gothic', year:476, reason:'Burgundian brooch dress and Roman-style kingship follow the Gothic kingdoms.' } },
      { culture:'suevic', yearMax:649,
        basis:{ from:'gothic', year:476, reason:'Suevic dress in Gallaecia is known only through its Gothic neighbours.' } },
      { culture:'rugian', yearMax:649,
        basis:{ from:'gothic', year:476, reason:'Rugian dress on the Danube follows the Gothic peoples they served beside.' } },
      { culture:'german', yearMax:599,
        basis:{ from:'frankish', year:476, reason:'Peoples east of the Rhine wear the Frankish and Alamannic migration dress.' } },
      { culture:'norse', yearMax:699,
        basis:{ from:'english', year:550, reason:'Vendel-period Scandinavian dress shares the paired-brooch peplos of early Anglo-Saxon women.' } }
    ]
  },

  /* Romance and Romanized kingdoms after Rome: Byzantine-influenced court
     dress (the chlamys of Lombard and Visigothic kings, the dalmatica of
     women of rank), bishops in the dalmatic and townsfolk in tunics. No
     mitre yet: it is a vestment of the eleventh century. */
  west_romance_early:{
    garments:[
      { role:'cloister', garment:'habit', color:[92,78,60] },
      { role:'clergy', station:'isGentle', garment:'dalmatica', color:[224,216,192] },
      { role:'clergy', garment:'cassock', color:[64,58,60] },
      { station:'isImperial', garment:'chlamys', color:[90,40,98] },
      { female:false, station:'isRoyal', garment:'chlamys', color:[118,48,72] },
      { station:'isRoyal', garment:'dalmatica', color:[116,52,92] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[148,92,100] },
      { child:true, female:true, garment:'gown', color:[154,132,98] },
      { child:true, station:'isGentle', garment:'tunic', color:[102,112,132] },
      { child:true, garment:'tunic', color:[128,108,76] },
      { female:true, child:false, station:'isLanded', garment:'dalmatica', color:[140,72,70] },
      { female:true, child:false, station:'isGentle', garment:'gown', color:[150,110,88] },
      { female:true, child:false, station:'isSerf', garment:'gown', color:[134,114,84] },
      { female:true, child:false, garment:'gown', color:[118,106,84] },
      { station:'isLanded', garment:'lateMantle', color:[118,76,64] },
      { roles:['arms'], garment:'lateMilitary', color:[132,106,76] },
      { roles:['trading'], garment:'tunic', color:[78,104,94] },
      { role:'labor', garment:'tunic', color:[114,94,64] },
      { role:'craft', garment:'tunic', color:[94,90,72] },
      { station:'isGentle', garment:'tunic', color:[96,106,84] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { garment:'tunic', color:[112,100,70] }
    ],
    trim:[
      { station:'isImperial', color:[211,180,99] },
      { station:'isLanded', color:[194,162,80] },
      { role:'clergy', color:[160,92,76] },
      { color:[146,126,92] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { color:[122,104,84] }
    ],
    headwear:[
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { child:true, station:'isRoyal', headwear:'circlet' },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:120 },
        headwear:'helm' },
      { female:true, child:false, station:'isGentle', roll:{ salt:'wardrobe-head', index:1, above:96 },
        headwear:'maphorion' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:150 },
        headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:14, notStation:'isGentle', headwear:'kerchief' },
      { female:true, notStation:'isLanded', child:false, roll:{ salt:'wardrobe-extra', index:0, above:120 },
        headwear:'kerchief' },
      { female:false, child:false, notStation:'isGentle', roll:{ salt:'wardrobe-extra', index:0, above:210 },
        headwear:'cap' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,230,212] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    cloak:[
      { female:true, station:'isRoyal', kind:'semicircularCloak', color:[104,46,96] },
      { female:true, station:'isLanded', kind:'semicircularCloak', color:[110,52,88] },
      { female:true, station:'isGentle', kind:'semicircularCloak', color:[96,86,112] },
      { station:'isGentle', notStation:'isLanded', kind:'pinnedCloak', color:[100,92,110] },
      { station:'isFreeholder', child:false, kind:'hoodedCloak', color:[108,96,72] }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ],
    dresses:[
      { culture:'roman', yearMin:600, yearMax:999,
        basis:{ from:'italian', year:800, reason:'Romance-speaking subjects after the western empire dress as early medieval Italians.' } },
      { culture:'italian', yearMin:568, yearMax:999, basis:'attested' },
      { culture:'lombard', yearMin:650, yearMax:999,
        basis:{ from:'italian', year:750, reason:'Lombard elites took Romance and Byzantine court dress by the seventh century.' } },
      { culture:'iberian', yearMin:600, yearMax:999,
        basis:{ from:'italian', year:700, reason:'Visigothic and Asturian courts wore Byzantine-style tunics and mantles, as in Italy.' } },
      { culture:'gothic', yearMin:650, yearMax:999,
        basis:{ from:'iberian', year:700, reason:'The Visigothic elite of Spain adopted Byzantine-style court dress, as Isidore records.' } },
      { culture:'occitan', yearMin:600, yearMax:999,
        basis:{ from:'italian', year:800, reason:'The Romance south of Gaul dresses like early medieval Italy rather than the Frankish north.' } },
      { culture:'basque', yearMin:600, yearMax:999,
        basis:{ from:'iberian', year:800, reason:'Basque dress is known only through the neighbouring Iberian and Aquitanian lowlands.' } }
    ]
  },

  /* Italy, Iberia and the Occitan south from the eleventh century: cotes
     and long court robes in vermilion and crimson, merchants in the
     doublet, women in the veil and the crespine net, bishops in the
     dalmatic and mitre. */
  west_romance_high:{
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', station:'isGentle', garment:'dalmatica', color:[228,220,198] },
      { role:'clergy', garment:'cassock', color:[60,56,62] },
      { child:true, female:true, station:'isRoyal', garment:'gown', color:[120,48,92] },
      { child:true, station:'isRoyal', garment:'cote', color:[110,52,120] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[142,76,96] },
      { child:true, female:true, garment:'gown', color:[160,136,100] },
      { child:true, station:'isGentle', garment:'tunic', color:[92,108,132] },
      { child:true, garment:'tunic', color:[126,106,76] },
      { female:true, child:false, station:'isBaron', garment:'gown', color:[138,58,86] },
      { female:true, child:false, station:'isGentry', garment:'gown', color:[76,104,118] },
      { female:true, child:false, station:'isSerf', garment:'gown', color:[128,108,78] },
      { female:true, child:false, station:'isFreeholder', garment:'gown', color:[112,100,72] },
      { roles:['arms'], garment:'gambeson', color:[132,112,82] },
      { roles:['trading'], garment:'doublet', color:[128,52,48] },
      { role:'labor', garment:'tunic', color:[116,94,62] },
      { role:'craft', garment:'tunic', color:[96,88,70] },
      { role:'noble', garment:'cote', color:[140,52,48] },
      { station:'isSerf', garment:'tunic', color:[124,104,72] },
      { station:'isFreeholder', garment:'tunic', color:[108,98,68] },
      { station:'isGentry', garment:'cote', color:[76,96,118] },
      { station:'isBaron', garment:'cote', color:[138,58,52] },
      { station:'isCount', garment:'court', color:[150,46,52] },
      { station:'isDuke', garment:'court', color:[120,40,60] },
      { station:'isKing', garment:'royal', color:[110,52,120] },
      { garment:'royal', color:[90,42,112] }
    ],
    trim:[
      { station:'isLanded', color:[198,166,82] },
      { color:[150,128,90] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { color:[126,108,86] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { roles:['clergy'], station:'isGentle', headwear:'mitre' },
      { female:true, minAge:46, roll:{ salt:'wardrobe-head', index:1, above:84 }, headwear:'wimple' },
      { female:true, child:false, station:'isGentle', roll:{ salt:'wardrobe-extra', index:0, above:120 },
        headwear:'crespine' },
      { female:true, child:false, minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:14, notStation:'isGentle', headwear:'kerchief' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:150 }, headwear:'veil' },
      { roles:['arms'], roll:{ salt:'wardrobe-head', index:2, above:96 }, headwear:'helm' },
      { any:[{ roles:['trading'] }, { tends:'cap' }], child:false,
        roll:{ salt:'wardrobe-head', index:2, above:96 }, headwear:'cap' },
      { notStation:'isGentle', female:false, child:false,
        roll:{ salt:'wardrobe-head', index:2, above:200 }, headwear:'coif' },
      { female:true, child:false, station:'isGentle', roll:{ salt:'wardrobe-extra', index:0, above:80 },
        headwear:'fillet' },
      { female:true, child:true, roll:{ salt:'wardrobe-extra', index:0, above:176 }, headwear:'garland' },
      { female:true, notStation:'isLanded', child:false,
        roll:{ salt:'wardrobe-extra', index:0, above:88 }, headwear:'kerchief' },
      { notStation:'isGentle', child:false, roll:{ salt:'wardrobe-extra', index:0, above:190 },
        headwear:'strawHat' },
      { notStation:'rulesRealm', female:false, child:false,
        roll:{ salt:'wardrobe-extra', index:0, below:48 }, headwear:'chaperon' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,230,212] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    over:[
      { station:'isBaron', child:false, kind:'surcoat', color:[96,60,52] },
      { station:'isGentry', child:false, female:true, kind:'surcoat', color:[84,104,92] },
      { station:'isGentry', child:false, roles:['arms'], kind:'surcoat', color:[150,140,118] }
    ],
    cloak:[
      { any:[{ station:'isRoyal' }, { station:'isCount' }, { station:'isDuke' }], kind:'furMantle', color:[110,52,120] },
      { station:'isBaron', kind:'semicircularCloak', color:[60,84,118] },
      { station:'isGentry', kind:'pinnedCloak', color:[96,90,64] },
      { station:'isFreeholder', child:false, kind:'hoodedCloak', color:[104,92,70] }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ],
    dresses:[
      { culture:'roman', yearMin:1000,
        basis:{ from:'italian', year:1100, reason:'Romance-speaking subjects of the later middle ages dress as Italians.' } },
      { culture:'italian', yearMin:1000, basis:'attested' },
      { culture:'lombard', yearMin:1000,
        basis:{ from:'italian', year:1100, reason:'Lombards of the communal age dress as other northern Italians.' } },
      { culture:'iberian', yearMin:1000, basis:'attested' },
      { culture:'gothic', yearMin:1000,
        basis:{ from:'iberian', year:1100, reason:'Descendants of the Goths in Spain dress as other Iberian Christians.' } },
      { culture:'occitan', yearMin:1000, basis:'attested' },
      { culture:'basque', yearMin:1000,
        basis:{ from:'iberian', year:1100, reason:'Basque dress of the period follows Navarre and Castile.' } }
    ]
  },

  /* Carolingian, Ottonian and Anglo-Saxon dress: the knee tunic with a
     mantle pinned at the shoulder, emperors in the chlamys as Ottonian
     painters show them, women in the mantle veil wrapped over head and
     shoulders, bishops in the dalmatic. */
  west_early_medieval:{
    garments:[
      { role:'cloister', garment:'habit', color:[92,80,62] },
      { role:'clergy', station:'isGentle', garment:'dalmatica', color:[222,214,190] },
      { role:'clergy', garment:'cassock', color:[62,58,62] },
      { station:'isImperial', garment:'chlamys', color:[96,42,104] },
      { child:true, female:true, station:'isRoyal', garment:'gown', color:[118,52,96] },
      { child:true, station:'isRoyal', garment:'cote', color:[106,58,126] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[132,88,104] },
      { child:true, female:true, garment:'gown', color:[156,134,98] },
      { child:true, station:'isGentle', garment:'tunic', color:[90,102,124] },
      { child:true, garment:'tunic', color:[126,106,76] },
      { female:true, child:false, station:'isDuke', garment:'gown', color:[118,46,70] },
      { female:true, child:false, station:'isCount', garment:'gown', color:[132,62,72] },
      { female:true, child:false, station:'isBaron', garment:'gown', color:[100,70,112] },
      { female:true, child:false, station:'isGentle', notStation:'rulesRealm', garment:'gown', color:[118,72,88] },
      { female:true, child:false, station:'isSerf', garment:'gown', color:[136,116,86] },
      { female:true, child:false, station:'isFreeholder', garment:'gown', color:[116,104,82] },
      { roles:['arms'], garment:'lateMilitary', color:[128,108,78] },
      { roles:['trading'], garment:'tunic', color:[74,104,92] },
      { role:'labor', garment:'tunic', color:[114,94,62] },
      { role:'craft', garment:'tunic', color:[92,88,72] },
      { role:'noble', garment:'cote', color:[80,92,118] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { station:'isFreeholder', garment:'tunic', color:[104,100,66] },
      { station:'isGentry', garment:'tunic', color:[88,104,66] },
      { station:'isBaron', garment:'cote', color:[72,96,130] },
      { station:'isCount', garment:'lateMantle', color:[132,62,56] },
      { station:'isDuke', garment:'lateMantle', color:[118,46,58] },
      { station:'isKing', garment:'royal', color:[106,58,126] },
      { station:'isGentle', notStation:'rulesRealm', garment:'cote', color:[72,96,130] },
      { garment:'royal', color:[88,44,116] }
    ],
    trim:[
      { station:'isLanded', color:[192,160,76] },
      { station:'isGentle', color:[150,92,70] },
      { color:[144,124,90] }
    ],
    fur:[
      { station:'isRoyal', color:[230,224,212] },
      { color:[120,102,82] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:112 },
        headwear:'helm' },
      { female:true, child:false, minAge:18, roll:{ salt:'wardrobe-head', index:1, above:70 },
        headwear:'maphorion' },
      { female:true, child:false, minAge:20, headwear:'maphorion' },
      { female:true, child:false, minAge:14, notStation:'isGentle', headwear:'kerchief' },
      { female:true, child:false, roll:{ salt:'wardrobe-extra', index:0, above:160 },
        headwear:'fillet' },
      { female:true, child:true, roll:{ salt:'wardrobe-extra', index:0, above:184 }, headwear:'garland' },
      { tends:'furHat', child:false, roll:{ salt:'wardrobe-extra', index:0, above:168 },
        headwear:'furHat' },
      { notStation:'isGentle', female:false, child:false,
        roll:{ salt:'wardrobe-extra', index:0, above:200 }, headwear:'cap' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,230,212] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    cloak:[
      { female:true, station:'isLanded', kind:'semicircularCloak', color:[104,60,92] },
      { female:true, station:'isGentle', kind:'pinnedCloak', color:[98,84,104] },
      { station:'isGentle', notStation:'isLanded', child:false, kind:'pinnedCloak', color:[92,100,70] },
      { station:'isBaron', child:false, kind:'semicircularCloak', color:[70,86,118] },
      { station:'isFreeholder', child:false, kind:'hoodedCloak', color:[108,96,72] }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ],
    dresses:[
      { culture:'frankish', yearMin:600, yearMax:999, basis:'attested' },
      { culture:'english', yearMin:650, yearMax:1065, basis:'attested' },
      { culture:'german', yearMin:600, yearMax:999,
        basis:{ from:'frankish', year:850, reason:'East Frankish and Ottonian dress follows the Carolingian court.' } },
      { culture:'norman', yearMax:999,
        basis:{ from:'frankish', year:911, reason:'The settlers of Normandy took Frankish dress with Frankish lordship.' } },
      { culture:'ashkenazi', yearMax:999,
        basis:{ from:'frankish', year:867, reason:'Jews of the Carolingian lands dressed like their Frankish neighbours before a distinct hat appears.' } },
      { culture:'vandal', yearMin:650, yearMax:999,
        basis:{ from:'frankish', year:800, reason:'Later Germanic peoples follow the Carolingian dress of the Latin West.' } },
      { culture:'burgundian', yearMin:650, yearMax:999,
        basis:{ from:'frankish', year:800, reason:'Burgundy under the Franks wears Carolingian dress.' } },
      { culture:'suevic', yearMin:650, yearMax:999,
        basis:{ from:'frankish', year:800, reason:'Later Germanic peoples follow the Carolingian dress of the Latin West.' } },
      { culture:'rugian', yearMin:650, yearMax:999,
        basis:{ from:'frankish', year:800, reason:'Later Germanic peoples follow the Carolingian dress of the Latin West.' } }
    ]
  },

  /* The Latin West north of the Alps from the eleventh century, as the
     Bayeux embroidery and later court art show it: cotes and long court
     robes, armed men in the gambeson, older women in the wimple, men in
     the coif, cap and chaperon, bishops in the dalmatic and mitre. */
  west_high_medieval:{
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', station:'isGentle', garment:'dalmatica', color:[226,218,194] },
      { role:'clergy', garment:'cassock', color:[60,56,62] },
      { station:'isImperial', garment:'chlamys', color:[88,40,104] },
      { child:true, female:true, station:'isRoyal', garment:'gown', color:[120,48,92] },
      { child:true, station:'isRoyal', garment:'cote', color:[110,52,120] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[140,84,100] },
      { child:true, female:true, garment:'gown', color:[158,134,98] },
      { child:true, station:'isGentle', garment:'tunic', color:[90,106,130] },
      { child:true, garment:'tunic', color:[124,104,74] },
      { female:true, child:false, station:'isBaron', garment:'gown', color:[130,60,84] },
      { female:true, child:false, station:'isGentry', garment:'gown', color:[88,104,66] },
      { female:true, child:false, station:'isSerf', garment:'gown', color:[126,106,76] },
      { female:true, child:false, station:'isFreeholder', garment:'gown', color:[104,100,66] },
      { roles:['arms'], garment:'gambeson', color:[128,110,80] },
      { roles:['trading'], garment:'doublet', color:[70,108,96] },
      { role:'labor', garment:'tunic', color:[112,92,61] },
      { role:'craft', garment:'tunic', color:[91,89,72] },
      { role:'noble', garment:'cote', color:[76,91,119] },
      { station:'isSerf', garment:'tunic', color:[122,102,72] },
      { station:'isFreeholder', garment:'tunic', color:[104,100,66] },
      { station:'isGentry', garment:'cote', color:[88,104,66] },
      { station:'isBaron', garment:'cote', color:[72,96,130] },
      { station:'isCount', garment:'court', color:[140,64,58] },
      { station:'isDuke', garment:'court', color:[126,48,56] },
      { station:'isKing', garment:'royal', color:[106,58,126] },
      { garment:'royal', color:[88,44,116] }
    ],
    trim:[
      { station:'isLanded', color:[190,160,78] },
      { color:[146,126,92] }
    ],
    fur:[
      { station:'isRoyal', color:[232,226,214] },
      { station:'isLanded', color:[196,198,204] },
      { color:[122,104,84] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { roles:['clergy'], station:'isGentle', headwear:'mitre' },
      { female:true, minAge:40, roll:{ salt:'wardrobe-head', index:1, above:84 }, headwear:'wimple' },
      { female:true, child:false, roll:{ salt:'wardrobe-head', index:1, above:150 }, headwear:'veil' },
      { roles:['arms'], roll:{ salt:'wardrobe-head', index:2, above:96 }, headwear:'helm' },
      { any:[{ roles:['trading'] }, { tends:'cap' }], child:false,
        roll:{ salt:'wardrobe-head', index:2, above:96 }, headwear:'cap' },
      { notStation:'isGentle', female:false, child:false,
        roll:{ salt:'wardrobe-head', index:2, above:192 }, headwear:'coif' },
      { female:true, child:false, station:'isGentle', roll:{ salt:'wardrobe-extra', index:0, above:150 },
        headwear:'crespine' },
      { female:true, child:false, minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:14, notStation:'isGentle', headwear:'kerchief' },
      { female:true, child:false, station:'isGentle', roll:{ salt:'wardrobe-extra', index:0, above:96 },
        headwear:'fillet' },
      { female:true, child:true, roll:{ salt:'wardrobe-extra', index:0, above:176 }, headwear:'garland' },
      { tends:'furHat', child:false, roll:{ salt:'wardrobe-extra', index:0, above:168 }, headwear:'furHat' },
      { female:true, notStation:'isLanded', child:false,
        roll:{ salt:'wardrobe-extra', index:0, above:88 }, headwear:'kerchief' },
      { notStation:'isGentle', child:false, roll:{ salt:'wardrobe-extra', index:0, above:200 },
        headwear:'strawHat' },
      { notStation:'rulesRealm', female:false, child:false,
        roll:{ salt:'wardrobe-extra', index:0, below:40 }, headwear:'chaperon' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,230,212] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    over:[
      { station:'isBaron', child:false, kind:'surcoat', color:[72,60,96] },
      { station:'isGentry', child:false, female:true, kind:'surcoat', color:[84,104,92] },
      { station:'isGentry', child:false, roles:['arms'], kind:'surcoat', color:[150,140,118] }
    ],
    cloak:[
      { any:[{ station:'isRoyal' }, { station:'isCount' }, { station:'isDuke' }], kind:'furMantle', color:[106,58,126] },
      { station:'isBaron', kind:'semicircularCloak', color:[60,84,118] },
      { station:'isGentry', kind:'pinnedCloak', color:[96,90,64] },
      { station:'isFreeholder', child:false, kind:'hoodedCloak', color:[104,92,70] }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ],
    dresses:[
      { culture:'frankish', yearMin:1000, basis:'attested' },
      { culture:'german', yearMin:1000, basis:'attested' },
      { culture:'norman', yearMin:1000, basis:'attested' },
      { culture:'english', yearMin:1066,
        basis:{ from:'norman', year:1066, reason:'After the Conquest English dress follows the Anglo-Norman court.' } },
      { culture:'norse', yearMin:1100,
        basis:{ from:'german', year:1150, reason:'Christian Scandinavian courts adopt German and English court dress.' } },
      { culture:'brezhon', yearMin:1000,
        basis:{ from:'frankish', year:1100, reason:'Breton, Welsh and Cornish elites adopt Frankish and Anglo-Norman dress.' } },
      { culture:'vandal', yearMin:1000,
        basis:{ from:'frankish', year:1100, reason:'Later Germanic peoples follow the high medieval dress of the Latin West.' } },
      { culture:'burgundian', yearMin:1000,
        basis:{ from:'frankish', year:1100, reason:'Burgundians of the later kingdom dress as the Franks around them.' } },
      { culture:'suevic', yearMin:1000,
        basis:{ from:'frankish', year:1100, reason:'Later Germanic peoples follow the high medieval dress of the Latin West.' } },
      { culture:'rugian', yearMin:1000,
        basis:{ from:'frankish', year:1100, reason:'Later Germanic peoples follow the high medieval dress of the Latin West.' } }
    ]
  },

  /* The Viking age: men in the kirtle with a cloak and fur, women of every
     rank in the strap dress held by paired oval brooches with a string of
     beads, as the Birka and Oseberg graves show; caps and fur hats. */
  west_norse:{
    garments:[
      { role:'cloister', garment:'habit', color:[94,80,60] },
      { role:'clergy', station:'isGentle', garment:'dalmatica', color:[222,214,190] },
      { role:'clergy', garment:'cassock', color:[62,58,60] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[84,108,140] },
      { child:true, female:true, garment:'gown', color:[134,116,84] },
      { child:true, station:'isGentle', garment:'tunic', color:[96,82,112] },
      { child:true, garment:'tunic', color:[122,108,80] },
      { female:true, child:false, station:'isLanded', garment:'apronDress', color:[146,52,46] },
      { female:true, child:false, station:'isGentle', garment:'apronDress', color:[62,88,126] },
      { female:true, child:false, garment:'apronDress', color:[128,110,76] },
      { station:'isRoyal', garment:'cote', color:[120,48,56] },
      { station:'isLanded', garment:'cote', color:[70,90,120] },
      { roles:['arms'], garment:'lateMilitary', color:[118,98,70] },
      { roles:['trading'], garment:'tunic', color:[78,100,88] },
      { station:'isGentle', garment:'tunic', color:[96,82,112] },
      { station:'isSerf', garment:'tunic', color:[126,108,80] },
      { garment:'tunic', color:[116,104,78] }
    ],
    trim:[
      { station:'isLanded', color:[186,156,74] },
      { station:'isGentle', color:[160,64,52] },
      { color:[140,122,88] }
    ],
    fur:[
      { station:'isGentle', color:[204,200,190] },
      { color:[110,92,70] }
    ],
    headwear:[
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'circlet' },
      { roles:['arms'], child:false, roll:{ salt:'wardrobe-head', index:2, above:140 },
        headwear:'helm' },
      { female:true, child:false, minAge:18, roll:{ salt:'wardrobe-head', index:1, above:110 },
        headwear:'kerchief' },
      { female:true, child:false, minAge:16, headwear:'kerchief' },
      { tends:'furHat', child:false, roll:{ salt:'wardrobe-extra', index:0, above:150 },
        headwear:'furHat' },
      { female:false, child:false, roll:{ salt:'wardrobe-extra', index:0, above:200 },
        headwear:'cap' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,230,212] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    cloak:[
      { station:'isRoyal', kind:'furMantle', color:[116,46,60] },
      { station:'isLanded', kind:'pinnedCloak', color:[60,82,118] },
      { station:'isGentle', kind:'pinnedCloak', color:[126,70,56] },
      { station:'isFreeholder', child:false, kind:'pinnedCloak', color:[96,86,66] }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ],
    dresses:[
      { culture:'norse', yearMin:700, yearMax:1099, basis:'attested' }
    ]
  },

  /* Gaelic and early Brittonic dress: the long linen léine under the brat,
     a wrapped mantle pinned with a ring brooch, its colour marking rank as
     the law tracts describe; kings with a gold band, men mostly bareheaded
     and unarmoured, as Gerald of Wales still found them. */
  west_celtic:{
    garments:[
      { role:'cloister', garment:'habit', color:[150,140,118] },
      { role:'clergy', station:'isGentle', garment:'dalmatica', color:[224,216,192] },
      { role:'clergy', garment:'cassock', color:[70,62,58] },
      { station:'isRoyal', garment:'lateMantle', color:[118,44,96] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[150,108,52] },
      { child:true, female:true, garment:'gown', color:[140,126,96] },
      { child:true, station:'isGentle', garment:'tunic', color:[134,110,70] },
      { child:true, garment:'tunic', color:[134,118,86] },
      { female:true, child:false, station:'isLanded', garment:'gown', color:[118,60,90] },
      { station:'isLanded', garment:'lateMantle', color:[52,98,84] },
      { female:true, child:false, station:'isGentle', garment:'gown', color:[150,108,52] },
      { station:'isGentle', garment:'lateMantle', color:[150,108,52] },
      { roles:['arms'], garment:'lateMilitary', color:[120,104,76] },
      { female:true, child:false, garment:'gown', color:[138,122,92] },
      { station:'isSerf', garment:'tunic', color:[128,112,84] },
      { garment:'tunic', color:[134,118,86] }
    ],
    trim:[
      { station:'isRoyal', color:[204,170,80] },
      { station:'isLanded', color:[176,140,64] },
      { color:[142,124,90] }
    ],
    fur:[
      { station:'isRoyal', color:[228,222,210] },
      { color:[118,100,80] }
    ],
    headwear:[
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'circlet' },
      { female:true, child:false, minAge:18, roll:{ salt:'wardrobe-head', index:1, above:140 },
        headwear:'veil' },
      { female:true, child:false, minAge:20, headwear:'veil' },
      { female:true, child:false, minAge:14, notStation:'isGentle', headwear:'kerchief' },
      { female:true, child:false, station:'isGentle', roll:{ salt:'wardrobe-extra', index:0, above:120 },
        headwear:'fillet' },
      { female:false, child:false, notStation:'isGentle', roll:{ salt:'wardrobe-extra', index:0, above:224 },
        headwear:'cap' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[214,184,104] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    cloak:[
      { female:true, station:'isRoyal', kind:'pinnedCloak', color:[118,44,96] },
      { female:true, station:'isLanded', kind:'pinnedCloak', color:[52,98,84] },
      { female:true, station:'isGentle', kind:'pinnedCloak', color:[170,120,56] },
      { station:'isFreeholder', child:false, kind:'pinnedCloak', color:[120,108,84] }
    ],
    chain:[
      { station:'rulesRealm' },
      { roles:['clergy','cloister'], faith:'clergyPendant' }
    ],
    dresses:[
      { culture:'gaelic', basis:'attested' },
      { culture:'brezhon', yearMax:999,
        basis:{ from:'gaelic', year:800, reason:'Welsh, Cornish and Breton dress shares the Gaelic linen tunic and pinned mantle.' } }
    ]
  },

  /* Ashkenazi communities from the eleventh century: Latin West dress with
     the brimmed pointed Jewish hat that German and French art of the twelfth
     and thirteenth centuries gives Jewish men, and married women's hair
     covered by the veil. */
  west_ashkenazi:{
    garments:[
      { role:'cloister', garment:'habit', color:[96,80,58] },
      { role:'clergy', garment:'robe', color:[60,62,74] },
      { child:true, female:true, station:'isGentle', garment:'gown', color:[120,76,92] },
      { child:true, female:true, garment:'gown', color:[128,110,84] },
      { child:true, station:'isGentle', garment:'tunic', color:[84,96,118] },
      { child:true, garment:'tunic', color:[110,96,68] },
      { female:true, child:false, station:'isLanded', garment:'gown', color:[110,56,64] },
      { female:true, child:false, station:'isGentle', garment:'gown', color:[112,70,84] },
      { female:true, child:false, station:'isSerf', garment:'gown', color:[118,100,72] },
      { female:true, child:false, garment:'gown', color:[98,92,72] },
      { roles:['arms'], garment:'gambeson', color:[124,108,80] },
      { roles:['trading'], garment:'doublet', color:[72,90,104] },
      { role:'labor', garment:'tunic', color:[110,92,64] },
      { role:'craft', garment:'tunic', color:[92,88,74] },
      { role:'noble', garment:'cote', color:[84,86,112] },
      { station:'isSerf', garment:'tunic', color:[118,100,72] },
      { station:'isGentle', garment:'cote', color:[70,84,108] },
      { station:'isLanded', garment:'court', color:[110,56,64] },
      { garment:'tunic', color:[100,96,74] }
    ],
    trim:[
      { station:'isLanded', color:[186,156,76] },
      { color:[140,124,94] }
    ],
    fur:[
      { station:'isRoyal', color:[230,224,212] },
      { color:[120,102,82] }
    ],
    headwear:[
      { child:true, station:'isRoyal', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], faithCover:true },
      { female:true, child:false, faithCover:true },
      { station:'isImperial', headwear:'imperial' },
      { station:'isRoyal', headwear:'crown' },
      { station:'rulesRealm', headwear:'circlet' },
      { female:false, child:false, notRoles:['cloister'], roll:{ salt:'wardrobe-head', index:2, above:48 },
        headwear:'pointedCap' },
      { female:true, child:false, minAge:18, roll:{ salt:'wardrobe-head', index:1, above:40 },
        headwear:'veil' },
      { female:true, child:false, minAge:16, headwear:'veil' },
      { female:true, child:false, roll:{ salt:'wardrobe-extra', index:0, above:120 }, headwear:'kerchief' },
      { female:false, child:false, headwear:'cap' }
    ],
    under:[
      { station:'isGentle', kind:'undertunic', color:[236,230,212] },
      { female:true, child:false, kind:'undertunic', color:[214,204,178] },
      { station:'isFree', child:false, kind:'undertunic', color:[206,196,170] }
    ],
    cloak:[
      { station:'isLanded', kind:'semicircularCloak', color:[92,70,96] },
      { station:'isGentle', kind:'semicircularCloak', color:[82,90,110] },
      { station:'isFree', child:false, kind:'hoodedCloak', color:[100,92,76] }
    ],
    chain:[
      { station:'rulesRealm' }
    ],
    dresses:[
      { culture:'ashkenazi', yearMin:1000, basis:'attested' }
    ]
  }
};

(function () {
  'use strict';
  Object.keys(FBDATA.wardrobes_west).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.wardrobes, id))
      throw new Error('Duplicate regional wardrobe: ' + id);
    FBDATA.wardrobes[id] = FBDATA.wardrobes_west[id];
  });
})();
