/* Settlement kinds: each kind's routed name, rank, promotion and decline
   rules, founding capacity, market weight, local folk pool, building role
   affinities, eligibility and name pool. docs/designs/provinces.md (Local
   life as data) gives the record shape and the default rows village, town
   and city. The registry is empty and nothing reads it yet: settlement
   rank, promotion, founding and naming keep their built-in rules, and the
   market weights are FBDATA.balance settlementMarketWeights. Keep each
   definition a literal object so the translation extractor can read it. */
window.FBDATA = window.FBDATA || {};

FBDATA.settlementKinds = {
  /* ----- default kinds ----- */
  /* ----- end default kinds ----- */

  /* ----- period kinds ----- */
  /* ----- end period kinds ----- */
};
