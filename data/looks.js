/* =========================================================================
   Fallowborn: PERIOD LOOKS
   =========================================================================
   Grooming and dress tendencies by culture, faith and campaign year for the
   portrait painter. The look resolver (js/portrait_looks.js) reads the
   general profile, trait weights and culture, tradition and faith profiles;
   the general profile alone reproduces the painter's built-in grooming.
   Schema: docs/MODDING.md, Period appearance.

   Culture profiles are declared by region in data/looks_west.js,
   data/looks_east.js and data/looks_south.js. Those files join
   FBDATA.lookCultures in load order; a culture declared twice is an error.
   Keep each value a literal so the translation extractor can read it.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

FBDATA.looks = {
  /* ----- Default profile and trait weights ----- */
  /* The general profile: the look of a subject no culture, tradition or
     faith profile reaches. Its tables reproduce the painter's built-in
     grooming draw for draw. A list gives each entry one share (repeat an id
     to weight it); an object maps ids to positive weights. */
  hairStyles:{
    m:['crop','sidePart','curly','longLoose','receding'],
    f:['longLoose','braids','bun','sidePart','curly']
  },
  /* Adults whose newer-cut byte clears above take one of these styles
     instead, unless their drawn style is listed in keep. */
  newerCuts:{ above:207, styles:['bowl','sweptBack','shoulderWaves','tiedBack','crownBraid'],
    keep:['tonsure','receding','bald'] },
  /* Beard kinds weighted out of 256 shares: the painter's beard-amount bands. */
  beardKinds:{ m:{ none:37, stubble:29, short:51, full:61, long:78 } },
  beardCuts:{ m:['full','square','spade','forked','goatee','square','chops','stache'] },
  /* Ageing: past the age, a recede roll above roll gives the style. */
  hairAges:[
    { sex:'m', above:42, roll:.62, style:'receding' },
    { sex:'m', above:52, roll:.87, style:'bald' }
  ],
  /* Men in these career roles whose faith attire declares a tonsure. */
  tonsureHair:{ roles:['cloister'], style:'tonsure' },
  /* The beard amount at which each kind begins, for faith beard floors. */
  beardAmounts:{ none:0, stubble:.06, short:.2, full:.45, long:.75 },
  /* Strong tendency: this share of a culture's subjects wear its typical
     tables; the rest draw from every profile of their tradition for the year. */
  typical:.8,
  /* How often the faith look outweighs the culture look, moved by traits. */
  faithWeight:.85,
  traitWeights:{
    cynical:{ faith:-.6 },
    zealous:{ faith:1 }
  },
  /* Culture hair tendencies moved from the appearance data of
     data/cultures.js. A regional record in FBDATA.lookCultures replaces one
     of these whole. */
  baseCultures:{
    vandal:{ profiles:[
      { basis:'attested', yearMax:649, hairTendency:{ m:{ style:'longLoose', above:120 } } },
      { basis:{ from:'vandal', year:649, reason:'The late antique tendency ends with its era.' },
        yearMin:650, hairTendency:{ m:null } }
    ] },
    burgundian:{ profiles:[
      { basis:'attested', yearMax:649, hairTendency:{ m:{ style:'longLoose', above:120 } } },
      { basis:{ from:'burgundian', year:649, reason:'The late antique tendency ends with its era.' },
        yearMin:650, hairTendency:{ m:null } }
    ] },
    suevic:{ profiles:[
      { basis:'attested', yearMax:649, hairTendency:{ m:{ style:'longLoose', above:120 } } },
      { basis:{ from:'suevic', year:649, reason:'The late antique tendency ends with its era.' },
        yearMin:650, hairTendency:{ m:null } }
    ] },
    gothic:{ profiles:[
      { basis:'attested', yearMax:649, hairTendency:{ m:{ style:'longLoose', above:120 } } },
      { basis:{ from:'gothic', year:649, reason:'The late antique tendency ends with its era.' },
        yearMin:650, hairTendency:{ m:null } }
    ] },
    frankish:{ profiles:[
      { basis:'attested', yearMax:649, hairTendency:{ m:{ style:'longLoose', above:120 } } },
      { basis:{ from:'frankish', year:649, reason:'The late antique tendency ends with its era.' },
        yearMin:650, hairTendency:{ m:null } }
    ] },
    roman:{ profiles:[
      { basis:'attested', yearMax:649, hairTendency:{ m:{ style:'crop', above:-1 } } },
      { basis:{ from:'roman', year:649, reason:'The late antique tendency ends with its era.' },
        yearMin:650, hairTendency:{ m:null } }
    ] },
    greek:{ profiles:[
      { basis:'attested', yearMax:649, hairTendency:{ m:{ style:'crop', above:-1 } } },
      { basis:{ from:'greek', year:649, reason:'The late antique tendency ends with its era.' },
        yearMin:650, hairTendency:{ m:null } }
    ] },
    moorish:{ profiles:[
      { basis:'attested', yearMax:649, hairTendency:{ m:{ style:'crop', above:120 } } },
      { basis:{ from:'moorish', year:649, reason:'The late antique tendency ends with its era.' },
        yearMin:650, hairTendency:{ m:null } }
    ] },
    norse:{ profiles:[
      { basis:'attested', hairTendency:{ m:{ style:'longLoose', above:120 } } }
    ] }
  },
  /* ----- end default profile and trait weights ----- */

  /* ----- Default beards ----- */
  /* The random beard roster: the cut a man takes when no culture, tradition
     or faith profile sets one. It replaces the general beardCuts.m slot for
     slot: the goatee slot takes the full beard and the chops slot a plain
     moustache, so every other identity keeps its cut. Goatee and chops stay
     barber choices and saved looks. */
  beardRoster:['full','square','spade','forked','full','square','stache','stache'],
  /* ----- end default beards ----- */

  /* ----- Hair style sex eligibility ----- */
  /* The sexes each generated hair style may be drawn for. A drawn style the
     sex may not wear is drawn again from the table's eligible styles, so an
     identity whose drawn style is already eligible keeps it. A style left
     out here may be drawn for either sex. Barber choices and authored
     portraits are not limited. */
  hairSex:{
    crop:['m'], sidePart:['m','f'], curly:['m','f'], longLoose:['m','f'],
    braids:['f'], bun:['f'],
    bowl:['m'], sweptBack:['m'], shoulderWaves:['f'], tiedBack:['m','f'], crownBraid:['f'],
    receding:['m'], bald:['m'], tonsure:['m']
  },
  /* ----- end hair style sex eligibility ----- */

  /* ----- Clergy faith rules ----- */
  /* Beard rules for men whose career has one of the roles, matched on the
     subject's faith and its parent faiths. Latin clergy, secular and
     cloistered, shave; Greek-rite clergy keep a full beard or longer, in
     the imperial church before the split (chalcedonian) and after it
     (orthodox). The cloister tonsure is tonsureHair above and is unchanged. */
  faithRules:[
    { faith:'catholic', roles:['clergy','cloister'], beard:{ max:'none' } },
    { faith:'orthodox', roles:['clergy','cloister'],
      beard:{ min:'full', cuts:['full','square','spade','forked'] } },
    { faith:'chalcedonian', roles:['clergy','cloister'],
      beard:{ min:'full', cuts:['full','square','spade','forked'] } }
  ],
  /* ----- end clergy faith rules ----- */

  /* ----- Court latitude ----- */
  /* At a foreign court (the residence holder's or liege's culture differs
     from the subject's), dress leans toward the court's wardrobes. The
     share of subjects free to keep their own culture's dress, by station
     tier from 0 (serf) to 7 (emperor): commoners and newcomers mostly fit
     in, a foreign-born queen or king consort keeps her own. Hair and beard
     never follow the court. */
  courtLatitude:[.1, .15, .25, .4, .6, .8, 1, 1],
  /* keepRoles: careers with these roles dress by their own culture and
     faith at any court while their faith dress holds. faithDress: the share
     of subjects who keep their faith's dress (covers, garment swaps, faith
     wardrobes), moved by the traitWeights faith weights above, so a cynical
     subject may set it aside. */
  courtDress:{ keepRoles:['clergy', 'cloister'], faithDress:1 },
  /* ----- end court latitude ----- */
};

/* Culture profiles joined from the regional files, keyed by culture id. */
FBDATA.lookCultures = {};

/* Tradition and faith look profiles, keyed by tradition and faith id. */
FBDATA.lookTraditions = {};
FBDATA.lookFaiths = {};
