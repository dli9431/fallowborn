/* Settlement kinds: each kind's routed name, rank, promotion and decline
   rules, founding capacity, market weight, local folk pool, building role
   affinities, eligibility and name pool. docs/designs/provinces.md (Local
   life as data) gives the record shape and docs/MODDING.md (Settlement
   kinds) the exact fields. The settlement code of js/world.js reads this
   table through the settlement kinds region of js/market.js. The default
   rows village, town and city reproduce the built-in ladder: the head
   settlement becomes a town at development 4 and a city at 7, the second
   a town at 6, and founding capacity grows at 3, 5, 7 and 9. Their market
   weights stay the FBDATA.balance settlementMarketWeights keys. Keep each
   definition a literal object so the translation extractor can read it. */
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
