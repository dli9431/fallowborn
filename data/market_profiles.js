/* Economy as data: market profiles.

   County markets (js/market.js) read the terrain output table, the demand
   ratios, the coastal and building production increments, the war shock and
   the seasonal price smoothing from the balance keys below. Every read goes
   through FB.balanceFor with the county's owner as the subject, so an era, a
   government form, a bookmark or a JSON mod's balance table can tune them;
   a market season compiles one profile per realm. These values are today's
   markets.

   The tables after the balance keys hold typed rows, all read by
   js/market.js and all open to JSON mods: terrain output rows over the
   balance table (marketTerrainOutput), demand profiles by culture and faith
   (marketDemandProfiles), declared shocks (marketShocks) and the endowment
   tables of single bookmark worlds (marketEndowmentWorlds). The default
   block holds the rows that reproduce the balance keys; the content block,
   the authored rows. docs/MODDING.md (Market profiles) records the fields. */
window.FBDATA = window.FBDATA || {};

Object.assign(FBDATA.balance, {
  /* Output per good for each terrain, as a share of the county's base
     amount. A county whose terrain has no row uses marketTerrainFallback's
     row; a good a row leaves out uses marketTerrainGoodFallback. */
  marketTerrainBaseOutput:{
    farmland:{ provisions:1.20, wares:0.34, materials:0.34, transport:0.36, luxuries:0.10 },
    forest:{ provisions:0.76, wares:0.34, materials:1.12, transport:0.68, luxuries:0.07 },
    hills:{ provisions:0.84, wares:0.43, materials:0.83, transport:0.80, luxuries:0.09 },
    mountains:{ provisions:0.54, wares:0.29, materials:0.93, transport:0.79, luxuries:0.07 },
    desert:{ provisions:0.34, wares:0.24, materials:0.34, transport:0.81, luxuries:0.11 },
    steppe:{ provisions:0.74, wares:0.25, materials:0.34, transport:1.22, luxuries:0.05 },
    marsh:{ provisions:0.79, wares:0.30, materials:0.64, transport:0.46, luxuries:0.05 },
    tundra:{ provisions:0.44, wares:0.24, materials:0.74, transport:0.55, luxuries:0.04 }
  },
  marketTerrainFallback:'hills',
  marketTerrainGoodFallback:0.1,
  /* Civilian demand per good as a share of the county's base amount. Food
     demand follows population instead; the luxury share is
     marketLuxuryDemandBase plus development times marketLuxuryDemandPerDev,
     at most marketLuxuryDemandCap more. A good with no ratio uses
     marketDemandFallbackRatio. */
  marketDemandRatios:{ wares:0.28, materials:0.22, transport:0.18 },
  marketLuxuryDemandBase:0.045,
  marketLuxuryDemandPerDev:0.006,
  marketLuxuryDemandCap:0.075,
  marketDemandFallbackRatio:0.1,
  /* Production modifiers: each standing non-fort building, the realm's trade
     technology weight, and the coastal bonus to food and transport. Output
     scales by marketDevOutputBase plus development times
     marketDevOutputStep. */
  marketBuildingOutputStep:0.012,
  marketTradeTechWeight:0.35,
  marketCoastalProvisions:0.08,
  marketCoastalTransport:0.05,
  marketDevOutputBase:0.86,
  marketDevOutputStep:0.025,
  /* The war disruption shock a contested county takes when hosts draw no
     provisions of their own, and how many seasons it lasts. */
  marketWarShockProduction:-0.25,
  marketWarShockDemand:0.12,
  marketWarShockFlow:-0.35,
  marketWarShockSeasons:2,
  /* A good whose stock covers less than this share of its reserve prices
     as a crisis; each season moves this share of the way to the new price. */
  marketCrisisRatio:0.25,
  marketPriceSmoothing:0.5
});

/* Default block: rows that reproduce the balance keys above. The balance
   table is the default terrain output, so no terrain row is needed; no
   shock is declared and every world uses data/markets.js endowments. */
FBDATA.marketTerrainOutput = {};
FBDATA.marketDemandProfiles = {
  customary_demand:{
    goods:{ provisions:1, wares:1, materials:1, transport:1, luxuries:1 }
  }
};
FBDATA.marketShocks = {};
FBDATA.marketEndowmentWorlds = {};

/* Content block: authored demand profiles, declared shocks and endowment
   tables join here. Empty. */
