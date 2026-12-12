/* Economy as data: taxes, levies and the treasury.

   The player's tax (FB.playerTaxParts in js/actions.js), the daily host
   upkeep quote (js/treasury.js) and the fiscal crisis (js/fiscal.js) read the
   balance keys below through FB.balanceFor, so an era, a government form, a
   bookmark or a JSON mod's balance table can tune them. These values are
   today's customary revenue; the fiscal crisis stages keep their own
   fiscalCrisis key in data/map_data.js.

   FBDATA.taxSources and FBDATA.extraordinaryLevies are reserved for typed
   rows: tax sources by basis and eligibility, and extraordinary levies with
   their consent. The regional files data/taxes_west.js, data/taxes_east.js
   and data/taxes_south.js join them. They are empty, nothing reads them yet,
   and a mod cannot add to them yet. docs/MODDING.md (Economy as data)
   records their shapes and the default row ids. */
window.FBDATA = window.FBDATA || {};

Object.assign(FBDATA.balance, {
  /* A baron's castellany adds this rent each season, scaled by the home
     county's tax modifiers. */
  castellanyRent:6,
  /* The daily host upkeep quote prices these goods at the host's county, and
     prices every host's base basket (goods to shares) at them. A good the
     list leaves out is priced at 1. */
  hostUpkeepPricedGoods:['materials', 'transport', 'wares', 'luxuries'],
  hostUpkeepBaseBasket:{ materials:0.25, transport:0.2 },
  /* While a fiscal settlement or land sale is active, these event customs
     check the revocation refund, and these the hiring restriction. */
  fiscalCrisisRevocationCustoms:['vassal_reclaim', 'vassal_refuse'],
  fiscalCrisisRecruitCustoms:['war_mercs', 'ghw_recruit_mercenaries', 'ghw_recruit_knights',
    'ghw_recruit_adventurers']
});

FBDATA.taxSources = {};
FBDATA.extraordinaryLevies = {};
