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

/* Content block: authored traditions and depots.

   A row selects by culture, faith and government form only, so it follows
   those identities through every start date. Selectors name ids that every
   world's catalogue carries. A people who exist in one dated world alone is
   reached only where its faith is a shared one (the Mongols of 1241 by
   their sky worship); the Hunnic and Oghur hosts of late antiquity, whose
   culture and faith are both dated, keep the default row. Where more than
   one row matches a host, the highest priority wins. The shares are
   game-scale abstractions, not measured rations. */
Object.assign(FBDATA.supplyTraditions, {
  /* Steppe pasture: the horses of a mounted host live on the grass, best in
     spring and summer. Winter grazing only spares what the mounted share of
     the host saves. */
  steppe_pasture:{ cultures:['magyar', 'turkic', 'khazar'], priority:50,
    pasture:{ terrains:['steppe'], mountedShare:0.8 },
    forage:{ steppe:{ spring:0.2, summer:0.2, winter:0, any:0.1 } } },
  /* The same for steppe peoples who keep the old sky worship. */
  tengri_pasture:{ faiths:['tengri'], priority:45,
    pasture:{ terrains:['steppe'], mountedShare:0.8 },
    forage:{ steppe:{ spring:0.2, summer:0.2, winter:0, any:0.1 } } },
  /* Frontier depots of a Muslim public administration (the Abbasid
     thughur): stocked in advance, and requisition is answerable. */
  islamic_frontier_depots:{
    faiths:['muslim', 'sunni', 'ashari', 'maturidi', 'shia', 'ibadi', 'zaydi',
      'imami_pre_occultation', 'imami_twelver', 'ismaili_fatimid',
      'ismaili_nizari_1204', 'ismaili_tayyibi_1204'],
    governmentForms:['administrative_monarchy'], priority:40,
    drainMultiplier:0.9, requisition:{ standing:0.75, support:0.75 } },
  /* The military annona of late Rome and Byzantium: rations raised as a tax
     and carried to stores on the line of march. */
  military_annona:{ cultures:['roman', 'greek'], priority:30,
    drainMultiplier:0.9, requisition:{ standing:0.75, support:0.75 } },
  /* Norse raiding armies live off the country they cross. */
  norse_raid_foraging:{ cultures:['norse'], priority:30,
    raidForage:{ share:0.35, devastationChance:0.01 } },
  /* Arab, Berber and Andalusi summer raiding: light columns that strip
     hostile ground and are at home in dry country. */
  arab_raid_foraging:{ cultures:['arabic', 'berber', 'andalusi'], priority:20,
    forage:{ desert:{ any:0.1 } },
    raidForage:{ share:0.3, devastationChance:0.005 } },
  /* Frankish war carts carry the host's food with it. */
  frankish_carts:{ cultures:['frankish', 'german'], priority:20,
    drainMultiplier:0.9 },
  /* Latin hosts of the crusading age supplied by ship: the Normans, the
     Italians and the Provencals buy and are sent more than they seize. */
  latin_sea_supply:{ cultures:['norman', 'italian', 'occitan'], faiths:['catholic'],
    priority:10, drainMultiplier:0.95, requisition:{ standing:0.75, support:0.75 } }
});

/* A depot is a building role, so it serves whichever sovereign holds the
   county. Each refills hosts in that county and one overland step away from
   its stock. */
Object.assign(FBDATA.supplyDepots, {
  /* Granaries and other food stores: the horrea of the annona. */
  annona_granaries:{ buildingRole:'food_store', capacity:1, range:1 },
  /* Garrison stores: the arsenals and ribats of a fortified frontier. */
  frontier_arsenals:{ buildingRole:'garrison', capacity:0.6, range:1 },
  /* Harbours: convoys land provisions for a host operating near the coast. */
  sea_convoys:{ buildingRole:'port', capacity:1, range:1 }
});
