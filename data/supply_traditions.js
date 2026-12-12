/* Economy as data: supply traditions.

   Field provisioning (js/logistics.js) reads the reserve targets, the
   regional search depth, the dues split, the requisition consequences and
   the resupply search limit from the balance keys below. Every read goes
   through FB.balanceFor with the host's realm as the subject, so an era, a
   government form, a bookmark or a JSON mod's balance table can tune them.
   The daily drain keys (supplyDrainBase, supplyDrainTerrain,
   supplyWinterDrainMult) and the purchase keys (armyProvision...) stay in
   data/map_data.js. These values are today's supply.

   FBDATA.supplyTraditions holds supply traditions selected by culture,
   faith, government form or unit role: forage shares by terrain and season,
   pasture for mounted hosts, raid foraging, a drain multiplier and
   requisition consequences. FBDATA.supplyDepots makes a building role a
   depot with a daily capacity and a range. Supply trains are unit classes
   of the supply_train role (data/units.js) that carry supplyDays.
   js/logistics.js resolves a host's tradition when it musters or changes
   owner or composition, and again each season (culture, faith and
   government form are read then), and caches it on the host. The default
   row customary_supply reproduces today's drain, purchase and requisition
   and covers every host no other row matches. A JSON mod adds or replaces
   rows by id. docs/MODDING.md (Economy as data) records the shapes, ranges
   and the default row id. */
window.FBDATA = window.FBDATA || {};

Object.assign(FBDATA.balance, {
  /* The supply a host refills towards: AI hosts use supplyAITarget, the
     player's hosts the automation setting (supplyPlayerTargetFallback when it
     is unset), clamped between supplyTargetMin and supplyTargetMax. */
  supplyAITarget:85,
  supplyPlayerTargetFallback:75,
  supplyTargetMin:25,
  supplyTargetMax:100,
  /* A host at rest in a safe county also buys from counties this many safe
     overland steps away. */
  supplyRegionalDepth:2,
  /* Purchase dues: the direct holder keeps supplyDuesHolderShare and the
     sovereign receives supplyDuesSovereignShare when they differ. */
  supplyDuesHolderShare:0.8,
  supplyDuesSovereignShare:0.2,
  /* Requisition: the county's food shock is the taken share of demand, at
     most supplyRequisitionBurdenCap, severe from supplyRequisitionSevereBurden
     and lasting supplyRequisitionShockSeasons. Popular support falls by the
     taken share times supplyRequisitionLossFactor, at most
     supplyRequisitionLossCap, and so does a forced holder's Standing, which
     drops to at most supplyForcedStandingCeiling. */
  supplyRequisitionBurdenCap:0.35,
  supplyRequisitionSevereBurden:0.2,
  supplyRequisitionShockSeasons:2,
  supplyRequisitionLossFactor:40,
  supplyRequisitionLossCap:2,
  supplyForcedStandingCeiling:-25,
  /* Automatic resupply examines at most this many counties. */
  supplyResupplySearchLimit:60,
  /* Devastation by a tradition's raid foraging or requisition: the county
     loses supplyDevastationDevLoss development (never below 1) and suffers a
     severe market shock with these production, demand and flow terms for
     supplyDevastationShockSeasons seasons. Only rows that name a
     devastation chance reach it. */
  supplyDevastationDevLoss:1,
  supplyDevastationProductionShock:-0.2,
  supplyDevastationDemandShock:0.15,
  supplyDevastationFlowShock:-0.25,
  supplyDevastationShockSeasons:4
});

/* Default block: the tradition that reproduces the balance keys above. It
   names no selector and no effect, so every host it covers drains, buys and
   requisitions exactly as before. */
FBDATA.supplyTraditions = {
  customary_supply:{ drainMultiplier:1 }
};
FBDATA.supplyDepots = {};

/* Content block: authored traditions and depots join here. Empty. */
