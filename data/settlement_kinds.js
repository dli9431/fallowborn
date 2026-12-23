/* Settlement kinds: each kind's routed name, rank, promotion and decline
   rules, founding capacity, market weight, local folk pool, building role
   affinities, eligibility and name pool. docs/designs/provinces.md (Local
   life as data) gives the record shape and docs/MODDING.md (Settlement
   kinds) the exact fields. The settlement code of js/world.js reads this
   table through the settlement kinds region of js/market.js. The default
   rows village, town and city reproduce the built-in ladder: the head
   settlement becomes a town at development 4 and a city at 7, the second
   a town at 6, and founding capacity grows at 3, 5, 7 and 9. Their market
   weights stay the FBDATA.balance settlementMarketWeights keys. A kind
   without its own icon shows the village, town or city icon of its rank.
   Keep each definition a literal object so the translation extractor can
   read it. */
window.FBDATA = window.FBDATA || {};

FBDATA.settlementKinds = {
  /* ----- default kinds ----- */
  village:{
    name:'Village', rank:0,
    promote:[{ slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }],
    founding:[3, 5, 7, 9]
  },
  town:{
    name:'Town', rank:1,
    promote:[{ slot:0, dev:7, to:'city' }],
    founding:[3, 5, 7, 9]
  },
  city:{
    name:'City', rank:2,
    founding:[3, 5, 7, 9]
  },
  /* ----- end default kinds ----- */

  /* ----- period kinds ----- */
  /* The sites of data/bookmark_settlement_kinds.js were plain villages before
     these kinds, and several services read only the ids town and city. So a
     kind of rank 0 grows exactly as a village does, to town, and a kind of
     rank 1 becomes a city at development 4: a tagged site never offers less
     than the village did. A promotion into a rank 1 kind happens at
     development 3, below the village's own first promotion. */

  /* A late Roman city territory and its seat. War and devastation reduce a
     western one that has not grown into a city to its walls. */
  civitas:{
    name:'Civitas', icon:'🏛', rank:1, marketWeight:1,
    promote:[{ slot:0, dev:4, to:'city' }],
    decline:[{ devastated:true, to:'castrum' }, { warDays:360, to:'castrum' }],
    founding:[3, 5, 7, 9]
  },
  /* A walled Roman fort or refuge. The culture limit keeps the decline of a
     civitas to the West. */
  castrum:{
    name:'Castrum', icon:'🏰', rank:0, marketWeight:0.7,
    promote:[{ slot:0, dev:3, to:'burh' }, { slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }],
    eligible:{ cultures:['roman', 'gallo_roman', 'hispano_roman', 'brittonic', 'gothic', 'vandal',
      'burgundian', 'suevic', 'frankish', 'alamannic', 'german', 'saxon_476', 'elbegermanic_476',
      'frisian_476', 'english', 'brezhon', 'italian', 'lombard', 'langobard_568', 'occitan',
      'iberian', 'basque', 'norman', 'moorish'] },
    founding:[3, 5, 7, 9]
  },
  minster:{
    name:'Monastery', icon:'⛪', rank:0, marketWeight:0.7,
    promote:[{ slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }],
    founding:[3, 5, 7, 9]
  },
  stronghold:{
    name:'Castle', icon:'🏰', rank:0, marketWeight:0.9,
    promote:[{ slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }],
    founding:[3, 5, 7, 9]
  },
  /* A landing place. Among the northern seafaring and trading peoples of the
     early medieval era it grows into an emporium. */
  harbor:{
    name:'Port', icon:'⚓', rank:0, marketWeight:0.8,
    promote:[{ slot:0, dev:3, to:'emporium' }, { slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }],
    founding:[3, 5, 7, 9]
  },
  /* A northern trading town. Raids and long wars send its traders back to a
     bare landing place. */
  emporium:{
    name:'Emporium', icon:'⚓', rank:1, marketWeight:1.25,
    promote:[{ slot:0, dev:4, to:'city' }],
    decline:[{ devastated:true, to:'harbor' }, { warDays:360, to:'harbor' }],
    eligible:{ eras:['early_medieval'], cultures:['english', 'saxon_476', 'frisian_476', 'frankish', 'norse'] },
    founding:[3, 5, 7, 9]
  },
  /* An English fortified borough, often inside older walls. */
  burh:{
    name:'Burh', rank:1, marketWeight:1,
    promote:[{ slot:0, dev:4, to:'city' }],
    eligible:{ eras:['early_medieval'], cultures:['english', 'saxon_476'] },
    founding:[3, 5, 7, 9]
  },
  ribat:{
    name:'Ribat', icon:'🕌', rank:0, marketWeight:0.6,
    promote:[{ slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }],
    founding:[3, 5, 7, 9]
  },
  madina:{
    name:'Madina', icon:'🕌', rank:1, marketWeight:1.25,
    promote:[{ slot:0, dev:4, to:'city' }],
    // A faith limit matches exact ids, so each dated Muslim community is named.
    eligible:{ faiths:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi',
      'imami_pre_occultation', 'imami_twelver', 'ismaili_fatimid', 'ismaili_nizari_1204',
      'ismaili_tayyibi_1204', 'early_islam_634', 'medinan_court_634', 'umayyad_sunni_711'] },
    founding:[3, 5, 7, 9]
  },
  /* A moving camp of herders or soldiers. Where Islam prevails a growing one
     settles as a garrison city, elsewhere as a town. */
  encampment:{
    name:'Camp', icon:'⛺', rank:0, marketWeight:0.45,
    promote:[{ slot:0, dev:3, to:'madina' }, { slot:0, dev:4, to:'town' }, { slot:1, dev:6, to:'town' }],
    founding:[3, 5, 7, 9]
  }
  /* ----- end period kinds ----- */
};

/* Worlds whose settlements keep a fixed set of kinds, by bookmark id. The
   released 867 and 1066 worlds keep the village, town and city ladder in
   every revision, so a period kind added above, and any step into one,
   never reaches them. revisions may give one world revision its own list,
   or null for every kind. A bookmark not listed here may use every kind. */
FBDATA.settlementKindWorlds = {
  '867':{ kinds:['village', 'town', 'city'] },
  '1066':{ kinds:['village', 'town', 'city'] }
};
