/* Economy as data: taxes, levies and the treasury.

   The player's tax (FB.playerTaxParts in js/actions.js), the daily host
   upkeep quote (js/treasury.js) and the fiscal crisis (js/fiscal.js) read the
   balance keys below through FB.balanceFor, so an era, a government form, a
   bookmark or a JSON mod's balance table can tune them. These values are
   today's customary revenue; the fiscal crisis stages keep their own
   fiscalCrisis key in data/map_data.js.

   FBDATA.taxSources rows say how a realm assesses its seasonal tax: a basis,
   a rate, who may levy it, and its Standing, support and collection costs.
   js/treasury.js compiles one table per realm from the rows its government
   form, culture, faith and era admit; that table feeds the AI fiscal
   snapshot, a direct vassal's dues and the player's tax alike. The default
   row customary_revenue is the settlement assessment at rate 1, so it
   reproduces the customary tax exactly. FBDATA.extraordinaryLevies rows are
   one-off collections a ruler imposes through a deed routine
   (operation extraordinary_levy); the base game authors none. The regional
   files data/taxes_west.js, data/taxes_east.js and data/taxes_south.js join
   further rows. docs/MODDING.md (Typed taxes and levies) records the
   shapes. */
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
    'ghw_recruit_adventurers'],
  /* What each fiscal crisis stage costs. An entry's effect is support
     (popular support in the counties the player holds), standing (with the
     targets listed: the liege and the player's direct vassals) or authority
     (crown authority). Once the stage reaches fromStage (default 0), an
     entry changes its effect by perStage times the stage; without perStage
     it costs the matching fiscalCrisis step (supportStep, standingStep or
     authorityStep) times the stage. This default list is that cost. */
  fiscalCrisisConsequences:[
    { effect:'support' },
    { effect:'standing', targets:['liege', 'vassals'] },
    { effect:'authority' }
  ],
  /* An extraordinary levy that needs the consent of the Estates the player
     sits in is refused while their vote chance is below this share. */
  extraordinaryLevyEstatesConsent:0.5
});

FBDATA.taxSources = {
  /* The customary settlement assessment: development, settlements and
     population at the county tax rates (FB.settlementActorFiscal). */
  customary_revenue:{ name:'Customary revenue', basis:'development', rate:1 }
};
FBDATA.extraordinaryLevies = {};
