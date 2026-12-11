/* Period looks, West: culture profiles for the romance, west_european and
   celtic traditions and the gothic-parent cultures. Entries are keyed by
   culture id and join FBDATA.lookCultures (data/looks.js) here; a culture
   another file already declares is an error. Keep each entry a literal so
   the translation extractor can read it.

   Each culture's profiles cover every year without gaps, so a subject of
   that culture finds a profile of its own at every bookmark and later in a
   long campaign. Profiles are a short corrections pass from art, coinage and
   writers of each period, not a census: basis 'attested' marks a profile
   that follows period evidence for that culture, and an approximation names
   the culture and year it follows. Weights are tendencies; about one subject
   in five draws instead from the whole tradition's profiles for the year
   (looks.typical). Clergy beard rules (looks.faithRules) and the cloister
   tonsure still apply on top of these tables.

   Beard kind and cut are drawn apart: a moustache cut with a short or
   longer kind is a moustache over a shaved chin, and kind none is clean-
   shaven whatever the cut. Chops and goatees stay out of generated looks.

   Bookmark-only cultures (gallo_roman, hispano_roman, alamannic, gepid,
   brittonic, saxon_476, frisian_476, north_germanic_476 and
   northern_british_867) have no record here: they wear their parent
   culture's profiles through the resolver's parent link. */
window.FBDATA = window.FBDATA || {};

FBDATA.looks_west = {
  /* ----- romance ----- */
  roman:{ profiles:[
    /* Late Roman civilians and officials: short cropped or fringed hair and
       mostly shaven faces, as on consular diptychs and mosaics. */
    { basis:'attested', yearMax:649,
      hairStyles:{ m:{ crop:5, shortFringe:4, sidePart:1 },
        f:{ bun:3, crownBraid:2, lowBun:2, braids:1 } },
      beardKinds:{ m:{ none:55, stubble:15, short:18, full:12 } },
      beardCuts:{ m:{ full:3, square:2, spade:1 } } },
    { basis:{ from:'italian', year:800,
        reason:'Romance-speaking subjects after the western empire follow the early medieval Italian look.' },
      yearMin:650,
      hairStyles:{ m:{ crop:4, shortFringe:2, sidePart:2, bowl:1 },
        f:{ bun:2, lowBun:3, braids:2, crownBraid:1 } },
      beardKinds:{ m:{ none:30, stubble:20, short:25, full:20, long:5 } },
      beardCuts:{ m:{ full:3, square:2, stache:1, spade:1 } } }
  ] },
  italian:{ lookFrom:['roman'], profiles:[
    { basis:{ from:'roman', year:634,
        reason:'Italians before the Ottonian age follow late Roman cropped hair with more beards.' },
      yearMax:949,
      hairStyles:{ m:{ crop:4, shortFringe:2, sidePart:2, bowl:1 },
        f:{ bun:2, lowBun:3, braids:2, crownBraid:1 } },
      beardKinds:{ m:{ none:30, stubble:20, short:25, full:20, long:5 } },
      beardCuts:{ m:{ full:3, square:2, stache:1, spade:1 } } },
    { basis:{ from:'frankish', year:1096,
        reason:'Eleventh-century Italian towns and courts share the short hair and mixed beards of the Latin West.' },
      yearMin:950, yearMax:1149,
      hairStyles:{ m:{ crop:3, bowl:2, sidePart:2, partedLoose:2, curly:1 },
        f:{ braids:3, lowBun:2, singlePlait:2, longLoose:1 } },
      beardKinds:{ m:{ none:35, stubble:15, short:22, full:23, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1, stache:1 } } },
    /* Thirteenth-century Italian painting: young men clean-shaven with a
       rounded bob, older and learned men bearded. */
    { basis:'attested', yearMin:1150,
      hairStyles:{ m:{ roundBob:4, curledLocks:2, crop:2, partedLoose:1 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:50, stubble:15, short:15, full:15, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1 } } }
  ] },
  lombard:{ lookFrom:['italian'], profiles:[
    /* Paul the Deacon describes Lombards with the neck shaved and long hair
       parted at the brow; the Agilulf plate shows a full beard. */
    { basis:'attested', yearMax:949,
      hairStyles:{ m:{ partedLoose:5, longLoose:2, crop:1, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:8, stubble:8, short:24, full:35, long:25 } },
      beardCuts:{ m:{ full:3, spade:2, pointedBeard:1, flowingBeard:1, moustacheLong:2 } } },
    { basis:{ from:'italian', year:1096,
        reason:'By the eleventh century Lombard-descended Italians share the Italian look.' },
      yearMin:950, yearMax:1149,
      hairStyles:{ m:{ crop:3, bowl:2, sidePart:2, partedLoose:2, curly:1 },
        f:{ braids:3, lowBun:2, singlePlait:2, longLoose:1 } },
      beardKinds:{ m:{ none:35, stubble:15, short:22, full:23, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1, stache:1 } } },
    { basis:{ from:'italian', year:1204,
        reason:'Lombard-descended northern Italians follow the communal Italian fashion.' },
      yearMin:1150,
      hairStyles:{ m:{ roundBob:4, curledLocks:2, crop:2, partedLoose:1 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:50, stubble:15, short:15, full:15, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1 } } }
  ] },
  iberian:{ lookFrom:['gothic'], profiles:[
    { basis:{ from:'gothic', year:634,
        reason:'Asturian and Navarrese courts keep the late Visigothic look of moustaches and longer hair.' },
      yearMax:949,
      hairStyles:{ m:{ crop:3, longLoose:2, sidePart:2, tiedBack:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:12, stubble:10, short:38, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:4, full:3, square:2, stache:1 } } },
    { basis:{ from:'frankish', year:1096,
        reason:'Leon, Castile and Aragon take up the French court fashion brought by Cluny and Frankish settlers.' },
      yearMin:950, yearMax:1149,
      hairStyles:{ m:{ crop:3, sidePart:2, bowl:2, partedLoose:1, curly:2 },
        f:{ braids:3, lowBun:2, singlePlait:2, longLoose:1 } },
      beardKinds:{ m:{ none:25, stubble:15, short:25, full:30, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1, stache:1 } } },
    { basis:{ from:'iberian', year:1280,
        reason:'Follows the Cantigas miniatures of later in the century: young men shaven with a bob, elders bearded.' },
      yearMin:1150,
      hairStyles:{ m:{ roundBob:3, curledLocks:2, crop:2, partedLoose:1, curly:1 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:40, stubble:15, short:20, full:20, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1 } } }
  ] },
  basque:{ lookFrom:['iberian'], profiles:[
    { basis:{ from:'roman', year:634,
        reason:'Little is recorded of Basque grooming; follows the Romanised neighbours with more moustaches.' },
      yearMax:949,
      hairStyles:{ m:{ crop:4, sidePart:2, longLoose:2, shortFringe:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:1 } },
      beardKinds:{ m:{ none:25, stubble:15, short:35, full:20, long:5 } },
      beardCuts:{ m:{ stache:3, moustacheLong:2, full:3, square:1 } } },
    { basis:{ from:'iberian', year:1096,
        reason:'Navarrese and Basque households share the Christian Iberian look of the period.' },
      yearMin:950, yearMax:1149,
      hairStyles:{ m:{ crop:3, sidePart:2, bowl:2, partedLoose:1, curly:2 },
        f:{ braids:3, lowBun:2, singlePlait:2, longLoose:1 } },
      beardKinds:{ m:{ none:25, stubble:15, short:25, full:30, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1, stache:1 } } },
    { basis:{ from:'iberian', year:1204,
        reason:'Navarre follows the later Iberian court fashion.' },
      yearMin:1150,
      hairStyles:{ m:{ roundBob:3, curledLocks:2, crop:2, partedLoose:1, curly:1 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:40, stubble:15, short:20, full:20, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1 } } }
  ] },
  occitan:{ lookFrom:['frankish'], profiles:[
    { basis:{ from:'frankish', year:800,
        reason:'Aquitaine and the Midi under the Carolingians share the Frankish moustache and short hair.' },
      yearMax:949,
      hairStyles:{ m:{ crop:5, sidePart:2, bowl:1, sweptBack:1, longLoose:1 },
        f:{ longLoose:2, braids:3, singlePlait:1, lowBun:2 } },
      beardKinds:{ m:{ none:15, stubble:10, short:40, full:30, long:5 } },
      beardCuts:{ m:{ moustacheLong:4, stache:3, full:2, square:1 } } },
    { basis:{ from:'frankish', year:1096,
        reason:'Southern French courts share the northern fashion, with the longer curled hair of the troubadour age.' },
      yearMin:950, yearMax:1149,
      hairStyles:{ m:{ crop:2, bowl:2, sidePart:2, partedLoose:2, curly:2 },
        f:{ braids:3, lowBun:2, singlePlait:2, longLoose:1 } },
      beardKinds:{ m:{ none:40, stubble:15, short:20, full:20, long:5 } },
      beardCuts:{ m:{ full:3, square:2, stache:2, forked:1, pointedBeard:1 } } },
    { basis:{ from:'frankish', year:1204,
        reason:'Troubadour-era courts share the French clean-shaven bob of the thirteenth century.' },
      yearMin:1150,
      hairStyles:{ m:{ roundBob:3, partedLoose:2, curledLocks:2, crop:2, sidePart:1 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:45, stubble:15, short:20, full:15, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1, stache:1 } } }
  ] },

  /* ----- west_european and gothic-parent ----- */
  /* Sidonius describes Theodoric II with the cheeks shaved daily and the
     moustache kept; Ostrogothic coinage shows moustaches. */
  gothic:{ profiles:[
    { basis:'attested', yearMax:649,
      hairStyles:{ m:{ longLoose:3, tiedBack:2, longTiedBack:1, crop:2, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:8, stubble:7, short:45, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:6, stache:3, full:2, square:1 } } },
    { basis:{ from:'gothic', year:634,
        reason:'Later Gothic-descended subjects keep the Visigothic look, cropping their hair like their Roman neighbours.' },
      yearMin:650,
      hairStyles:{ m:{ crop:3, longLoose:2, sidePart:2, tiedBack:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:12, stubble:10, short:38, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:4, full:3, square:2, stache:1 } } }
  ] },
  vandal:{ profiles:[
    { basis:{ from:'gothic', year:476,
        reason:'Vandal grooming is poorly recorded; follows the Gothic moustache, with hair cropped more often in Roman Africa.' },
      hairStyles:{ m:{ crop:3, longLoose:3, tiedBack:2, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:12, stubble:8, short:42, full:30, long:8 } },
      beardCuts:{ m:{ moustacheLong:6, stache:3, full:2, square:1 } } }
  ] },
  /* Sidonius mocks the long-haired Burgundians who grease their hair with
     butter. */
  burgundian:{ profiles:[
    { basis:'attested',
      hairStyles:{ m:{ longLoose:5, tiedBack:2, longTiedBack:2, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:8, stubble:7, short:45, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:6, stache:3, full:2, square:1 } } }
  ] },
  suevic:{ profiles:[
    { basis:{ from:'gothic', year:476,
        reason:'Suevic grooming in Gallaecia is poorly recorded; follows the Gothic look of the neighbouring kingdom.' },
      hairStyles:{ m:{ longLoose:3, tiedBack:2, longTiedBack:2, crop:1, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:8, stubble:7, short:45, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:6, stache:3, full:2, square:1 } } }
  ] },
  rugian:{ profiles:[
    { basis:{ from:'gothic', year:476,
        reason:'Rugian grooming is unrecorded; follows the Gothic peoples of the middle Danube.' },
      hairStyles:{ m:{ longLoose:3, tiedBack:2, longTiedBack:1, crop:2, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:8, stubble:7, short:45, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:6, stache:3, full:2, square:1 } } }
  ] },
  frankish:{ profiles:[
    /* Merovingian Franks: long-haired kings and the faces shaved but for
       the moustache that Sidonius describes. */
    { basis:'attested', yearMax:649,
      hairStyles:{ m:{ longLoose:3, tiedBack:2, longTiedBack:1, crop:2, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:1, lowBun:2 } },
      beardKinds:{ m:{ none:8, stubble:7, short:45, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:6, stache:3, full:2, square:1 } } },
    /* Carolingian coins and ruler portraits: short hair and the moustache. */
    { basis:'attested', yearMin:650, yearMax:949,
      hairStyles:{ m:{ crop:5, sidePart:2, bowl:1, sweptBack:1, longLoose:1 },
        f:{ longLoose:2, braids:3, singlePlait:1, lowBun:2 } },
      beardKinds:{ m:{ none:12, stubble:8, short:42, full:32, long:6 } },
      beardCuts:{ m:{ moustacheLong:5, stache:3, full:2, square:1 } } },
    /* Capetian France: short hair and many shaven faces, then the longer
       hair and beards churchmen condemned around 1100. */
    { basis:'attested', yearMin:950, yearMax:1149,
      hairStyles:{ m:{ crop:3, bowl:2, sidePart:2, partedLoose:2, longLoose:1 },
        f:{ braids:3, lowBun:2, singlePlait:2, longLoose:1 } },
      beardKinds:{ m:{ none:40, stubble:15, short:20, full:20, long:5 } },
      beardCuts:{ m:{ full:3, square:2, stache:2, forked:1, pointedBeard:1 } } },
    /* Thirteenth-century French art: courtiers and knights mostly shaven
       with a rounded or curled bob; older men bearded. */
    { basis:'attested', yearMin:1150,
      hairStyles:{ m:{ roundBob:3, partedLoose:2, curledLocks:2, crop:2, sidePart:1 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:45, stubble:15, short:20, full:15, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1, stache:1 } } }
  ] },
  german:{ lookFrom:['frankish'], profiles:[
    { basis:{ from:'frankish', year:800,
        reason:'East Frankish, Alemannic and Bavarian subjects share the Carolingian short hair and moustache.' },
      yearMax:949,
      hairStyles:{ m:{ crop:5, sidePart:2, bowl:1, sweptBack:1, longLoose:1 },
        f:{ longLoose:2, braids:3, singlePlait:1, lowBun:2 } },
      beardKinds:{ m:{ none:12, stubble:8, short:42, full:32, long:6 } },
      beardCuts:{ m:{ moustacheLong:5, stache:3, full:2, square:1 } } },
    /* Ottonian and Salian ruler portraits: bearded kings and nobles. */
    { basis:'attested', yearMin:950, yearMax:1149,
      hairStyles:{ m:{ crop:3, sidePart:2, bowl:1, partedLoose:2, longLoose:1 },
        f:{ braids:3, lowBun:2, singlePlait:2, longLoose:1 } },
      beardKinds:{ m:{ none:20, stubble:10, short:30, full:30, long:10 } },
      beardCuts:{ m:{ full:4, square:2, spade:1, forked:1, stache:1 } } },
    { basis:{ from:'frankish', year:1204,
        reason:'Hohenstaufen courts follow the French bob, with beards kept longer than in France.' },
      yearMin:1150,
      hairStyles:{ m:{ roundBob:3, partedLoose:2, curledLocks:2, crop:2 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:35, stubble:15, short:25, full:20, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1 } } }
  ] },
  norman:{ lookFrom:['frankish', 'norse'], profiles:[
    { basis:{ from:'norse', year:867,
        reason:'The settlers of Rouen keep the Norse look until they adopt Frankish ways.' },
      yearMax:949,
      hairStyles:{ m:{ longLoose:3, longTiedBack:3, tiedBack:2, singlePlait:1, sidePart:1 },
        f:{ longLoose:2, lowBun:3, braids:2, singlePlait:2, manyBraids:1 } },
      beardKinds:{ m:{ none:6, stubble:6, short:20, full:40, long:28 } },
      beardCuts:{ m:{ full:3, braidedBeard:3, forked:2, square:1, spade:1, moustacheLong:1 } } },
    /* The Bayeux Tapestry: Normans shaven, the back of the head cropped. */
    { basis:'attested', yearMin:950, yearMax:1149,
      hairStyles:{ m:{ bowl:6, crop:3, sidePart:1 },
        f:{ braids:3, longLoose:1, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:60, stubble:20, short:10, full:8, long:2 } },
      beardCuts:{ m:{ full:2, stache:2, square:1 } } },
    { basis:{ from:'frankish', year:1204,
        reason:'Anglo-Norman and Sicilian Norman courts follow French court fashion.' },
      yearMin:1150,
      hairStyles:{ m:{ roundBob:3, partedLoose:2, curledLocks:2, crop:2, sidePart:1 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:45, stubble:15, short:20, full:15, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1, stache:1 } } }
  ] },
  /* Medieval Ashkenazi men kept their beards; scissors, not the razor.
     Most stay bearded even when they vary. */
  ashkenazi:{ lookFrom:['german'], profiles:[
    { basis:'attested', typical:.9,
      hairStyles:{ m:{ crop:2, sidePart:2, curly:2, partedLoose:1, curledLocks:1 },
        f:{ braids:2, lowBun:3, bun:2, longLoose:1 } },
      beardKinds:{ m:{ short:15, full:45, long:40 } },
      beardCuts:{ m:{ full:4, spade:2, forked:2, pointedBeard:2, flowingBeard:1 } } }
  ] },
  english:{ lookFrom:['norman'], profiles:[
    /* The Sutton Hoo helmet's face and other early English art: moustaches
       over shaved chins, some full beards. */
    { basis:'attested', yearMax:649,
      hairStyles:{ m:{ longLoose:3, tiedBack:2, crop:2, sidePart:2 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:8, stubble:7, short:45, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:5, stache:3, full:2, forked:1 } } },
    /* Late Anglo-Saxon art and the Bayeux Tapestry's English: moustaches
       and longer hair beside a minority of full beards. */
    { basis:'attested', yearMin:650, yearMax:1079,
      hairStyles:{ m:{ sidePart:3, longLoose:2, crop:2, partedLoose:2, tiedBack:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:8, stubble:8, short:44, full:32, long:8 } },
      beardCuts:{ m:{ moustacheLong:5, stache:3, full:2, forked:1, square:1 } } },
    { basis:{ from:'norman', year:1096,
        reason:'After the Conquest the English nobility follows Norman fashion; commoners keep moustaches longer.' },
      yearMin:1080, yearMax:1149,
      hairStyles:{ m:{ bowl:2, crop:2, sidePart:2, longLoose:1, partedLoose:2 },
        f:{ braids:3, longLoose:1, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:35, stubble:15, short:25, full:20, long:5 } },
      beardCuts:{ m:{ stache:2, moustacheLong:2, full:3, square:1, forked:1 } } },
    { basis:{ from:'frankish', year:1204,
        reason:'Angevin and later English courts follow French court fashion.' },
      yearMin:1150,
      hairStyles:{ m:{ roundBob:3, partedLoose:2, curledLocks:2, crop:2, sidePart:1 },
        f:{ braids:3, lowBun:2, earCoils:2, crownBraid:2, longLoose:1 } },
      beardKinds:{ m:{ none:45, stubble:15, short:20, full:15, long:5 } },
      beardCuts:{ m:{ full:3, square:2, forked:1, pointedBeard:1, stache:1 } } }
  ] },
  /* Viking-age carvings and writers: long hair, often tied, and full or
     braided beards. */
  norse:{ profiles:[
    { basis:'attested', yearMax:1099,
      hairStyles:{ m:{ longLoose:3, longTiedBack:3, tiedBack:2, singlePlait:1, sidePart:1 },
        f:{ longLoose:2, lowBun:3, braids:2, singlePlait:2, manyBraids:1 } },
      beardKinds:{ m:{ none:6, stubble:6, short:20, full:40, long:28 } },
      beardCuts:{ m:{ full:3, braidedBeard:3, forked:2, square:1, spade:1, moustacheLong:1 } } },
    { basis:{ from:'norse', year:1066,
        reason:'Christian Scandinavia keeps Viking-age beards while shorter hair spreads from the south.' },
      yearMin:1100, yearMax:1199,
      hairStyles:{ m:{ longLoose:2, longTiedBack:2, sidePart:2, crop:2, partedLoose:1 },
        f:{ longLoose:2, lowBun:3, braids:3, singlePlait:2 } },
      beardKinds:{ m:{ none:12, stubble:10, short:25, full:35, long:18 } },
      beardCuts:{ m:{ full:4, forked:2, square:2, braidedBeard:1, spade:1 } } },
    { basis:{ from:'german', year:1204,
        reason:'Scandinavian courts follow German and French fashion, beards kept longer than in the south.' },
      yearMin:1200,
      hairStyles:{ m:{ partedLoose:2, roundBob:2, crop:2, longLoose:2, sidePart:1 },
        f:{ braids:3, lowBun:3, longLoose:1, crownBraid:1 } },
      beardKinds:{ m:{ none:25, stubble:15, short:25, full:25, long:10 } },
      beardCuts:{ m:{ full:4, square:2, forked:2, spade:1 } } }
  ] },

  /* ----- celtic ----- */
  /* Irish art and writers: long hair and long, often forked beards; Gerald
     of Wales still finds them so in the twelfth century. */
  gaelic:{ profiles:[
    { basis:'attested', yearMax:1149,
      hairStyles:{ m:{ longLoose:4, partedLoose:2, curledLocks:2, longTiedBack:1, sidePart:1 },
        f:{ longLoose:3, braids:3, singlePlait:2, manyBraids:1 } },
      beardKinds:{ m:{ none:8, stubble:8, short:24, full:35, long:25 } },
      beardCuts:{ m:{ forked:3, full:3, moustacheLong:2, pointedBeard:1, square:1 } } },
    { basis:'attested', yearMin:1150,
      hairStyles:{ m:{ longLoose:4, partedLoose:2, curledLocks:2, sidePart:1 },
        f:{ longLoose:3, braids:3, singlePlait:2, manyBraids:1 } },
      beardKinds:{ m:{ none:6, stubble:6, short:20, full:38, long:30 } },
      beardCuts:{ m:{ full:3, forked:2, flowingBeard:2, moustacheLong:2, pointedBeard:1 } } }
  ] },
  brezhon:{ lookFrom:['gaelic'], profiles:[
    { basis:{ from:'roman', year:476,
        reason:'Sub-Roman Britons keep Roman short hair; moustaches follow their Celtic and Saxon neighbours.' },
      yearMax:649,
      hairStyles:{ m:{ crop:3, shortFringe:2, longLoose:2, sidePart:2 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:25, stubble:15, short:30, full:25, long:5 } },
      beardCuts:{ m:{ stache:3, moustacheLong:2, full:3, square:1 } } },
    { basis:{ from:'brezhon', year:1188,
        reason:'Follows Gerald of Wales: hair cut close about the ears and the beard shaved but for the moustache.' },
      yearMin:650, yearMax:1099,
      hairStyles:{ m:{ crop:4, bowl:2, shortFringe:2, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:10, stubble:10, short:45, full:30, long:5 } },
      beardCuts:{ m:{ moustacheLong:5, stache:3, full:1, square:1 } } },
    /* Gerald of Wales describes the Welsh cutting their hair close round
       the ears and shaving all but the moustache. */
    { basis:'attested', yearMin:1100,
      hairStyles:{ m:{ crop:4, bowl:2, shortFringe:2, sidePart:1 },
        f:{ longLoose:2, braids:3, singlePlait:2, lowBun:2 } },
      beardKinds:{ m:{ none:10, stubble:10, short:45, full:30, long:5 } },
      beardCuts:{ m:{ moustacheLong:5, stache:3, full:1, square:1 } } }
  ] }
};

(function () {
  'use strict';
  Object.keys(FBDATA.looks_west).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.lookCultures, id))
      throw new Error('Duplicate period look culture: ' + id);
    FBDATA.lookCultures[id] = FBDATA.looks_west[id];
  });
})();
