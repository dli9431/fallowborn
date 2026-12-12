/* Economy as data: supply traditions.

   Field provisioning (js/logistics.js) reads the reserve targets, the
   regional search depth, the dues split, the requisition consequences and
   the resupply search limit from the balance keys below. Every read goes
   through FB.balanceFor with the host's realm as the subject, so an era, a
   government form, a bookmark or a JSON mod's balance table can tune them.
   The daily drain keys (supplyDrainBase, supplyDrainTerrain,
   supplyWinterDrainMult) and the purchase keys (armyProvision...) stay in
   data/map_data.js. These values are today's supply.

   FBDATA.supplyTraditions and FBDATA.supplyDepots are reserved for typed
   rows: supply traditions by culture, faith, government form or unit role,
   and depots as a building role with capacity and range. The default block
   will hold the tradition that reproduces today's supply; the content block,
   the authored traditions and depots. They are empty, nothing reads them
   yet, and a mod cannot add to them yet. docs/MODDING.md (Economy as data)
   records their shapes and the default row ids. */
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
  supplyResupplySearchLimit:60
});

/* Default block: the tradition that reproduces the balance keys above.
   Empty. */
FBDATA.supplyTraditions = {};
FBDATA.supplyDepots = {};

/* Content block: authored traditions and depots join here. Empty. */
