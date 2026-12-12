/* Effect key registry: every key a modifier's fx may name, with the scopes
   it applies in, its unit and the engine module that reads it.
   FB.modifierCatalogFaults (js/modifiers.js) rejects a modifier whose fx
   names a key missing here or a key that does not apply in the record's
   scope, in shipped data and in JSON mods alike. A key needs engine code to
   read it, so this table is not a mod key. Record shape and the meaning of
   each key: docs/designs/modifiers.md (Local life as data). */
window.FBDATA = window.FBDATA || {};

FBDATA.fxKeys = {
  /* ----- registered effect keys ----- */
  tax:{ scopes:['county'], unit:'fraction', consumer:'js/actions.js' },
  levy:{ scopes:['county'], unit:'fraction', consumer:'js/actions.js' },
  buildingCost:{ scopes:['county'], unit:'fraction', consumer:'js/actions.js' },
  marketProduction:{ scopes:['county'], unit:'fraction', consumer:'js/market.js' },
  marketProvisions:{ scopes:['county'], unit:'fraction', consumer:'js/market.js' },
  marketFlow:{ scopes:['county'], unit:'fraction', consumer:'js/market.js' },
  commonVoice:{ scopes:['county'], unit:'flat', consumer:'js/modifiers.js' },
  famine:{ scopes:['county'], unit:'fraction', consumer:'js/modifiers.js', eventTag:true },
  unrest:{ scopes:['county'], unit:'fraction', consumer:'js/modifiers.js', eventTag:true },
  populationGrowth:{ scopes:['county', 'realm'], unit:'fraction', consumer:'js/population.js' },
  researchSpeed:{ scopes:['realm', 'character'], unit:'fraction', consumer:'js/technology.js' },
  /* The daily supply drain (FB.armyProvisionUse) reads it with the host's
     supply tradition; js/armies.js and js/treasury.js read it for upkeep. */
  supplyUse:{ scopes:['campaign'], unit:'fraction', consumer:'js/logistics.js' },
  contribution:{ scopes:['campaign'], unit:'fraction', consumer:'js/holywar.js' },
  withdrawalPenalty:{ scopes:['campaign'], unit:'fraction', consumer:'js/holywar.js' },
  marchSpeed:{ scopes:['campaign'], unit:'fraction', consumer:'js/armies.js' },
  battleOdds:{ scopes:['campaign'], unit:'fraction', consumer:'js/armies.js' },
  desertion:{ scopes:['campaign'], unit:'fraction', consumer:'js/armies.js' }
  /* ----- end registered effect keys ----- */
};
