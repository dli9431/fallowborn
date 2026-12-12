/* Economy as data: rules of the royal council and the Estates.

   The council (js/council.js) and the Estates (js/parliament.js) read their
   authority, thresholds, Standing and authority deltas, vote weights and
   motion length from the balance keys below. Every read goes through
   FB.balanceFor, so an era, a government form, a bookmark or a JSON mod's
   balance table can tune them. These values are the customary council and
   Estates; councilConsentBelow, councilCharterAbove and the parliamentAid,
   parliamentSessionChance, parliamentSubsidyGold and parliamentMotionCost
   keys stay with the other balance keys in data/map_data.js.

   The tables after the balance keys are reserved for typed rows: rules per
   government form or culture (institutionRules), the motion and agenda effect
   vocabulary (institutionEffects), and period councils and assemblies
   (periodCouncils, periodAssemblies) that the regional files
   data/councils_west.js, data/councils_east.js and data/councils_south.js
   join. They are empty, nothing reads them yet, and a mod cannot add to them
   yet. docs/MODDING.md (Economy as data) records their shapes and the
   default row ids. */
window.FBDATA = window.FBDATA || {};

Object.assign(FBDATA.balance, {
  /* Crown authority runs from 0 to 100. A fresh council starts at
     councilAuthorityStart; each year it falls by councilAuthorityYearlyFall
     towards councilAuthorityRest from above and rises by
     councilAuthorityYearlyRise from below. */
  councilAuthorityStart:60,
  councilAuthorityRest:50,
  councilAuthorityYearlyFall:2,
  councilAuthorityYearlyRise:1,
  /* A seat grants its bonus while its holder's Standing is above this. */
  councilSeatEffectiveAbove:-50,
  /* Temper bands: a member with a schemer trait schemes at or below
     councilSchemerStandingAtMost; any member at or above
     councilSycophantStandingFrom flatters. */
  councilSchemerStandingAtMost:-1,
  councilSycophantStandingFrom:20,
  /* The charter fires at councilCharterAbove authority while the board's
     average Standing is below this. */
  councilCharterStandingBelow:-5,
  /* Appointment and dismissal. */
  councilAppointStanding:10,
  councilAppointReplacedStanding:-8,
  councilAppointAuthority:-2,
  councilDismissStanding:-15,
  councilDismissAuthority:4,
  /* Council event outcomes: Standing for the member or members named by the
     outcome, authority for the crown. */
  councilFlatterKindStanding:8,
  councilFlatterColdStanding:-8,
  councilFlatterColdAuthority:2,
  councilPetGrantStanding:12,
  councilPetDenyStanding:-8,
  councilSeatDemandYesStanding:5,
  councilSeatDemandYesAuthority:-1,
  councilSeatDemandNoStanding:-12,
  councilSeatDemandNoAuthority:2,
  councilSchemePunishStanding:-10,
  councilSchemePunishAuthority:3,
  councilSchemeMercyStanding:12,
  councilSchemeFestStanding:-10,
  councilCharterSealAuthority:-25,
  councilCharterSealStanding:15,
  councilDefyHoldAuthority:5,
  councilDefyHoldStanding:-5,
  councilDefyFailStanding:-25,
  councilGiftTakeGold:20,
  councilGiftTakeStanding:5,
  councilGiftWaveStanding:-3,
  /* A feud: one member gains councilFeudSideStanding and the other loses
     it; peace and failure reach the first councilFeudMembers members. */
  councilFeudSideStanding:10,
  councilFeudMembers:3,
  councilFeudPeaceStanding:8,
  councilFeudFailStanding:-6,
  /* The council counter-plot. */
  councilPlotExposeStanding:-10,
  councilPlotExposeAuthority:3,
  councilPlotMercyStanding:12,
  councilPlotMercyAuthority:-6,
  councilPlotManufacturePrestige:5,
  councilPlotFailureStanding:-10,
  councilPlotFailureAuthority:6,
  councilPlotDiscoveryStanding:-6,
  councilPlotDiscoveryAuthority:4,
  /* Seat decisions (market, muster and almonry seats) and board decisions
     (every member): authority for the crown, Standing for the seat holder or
     each member. */
  councilMarketConcessionAuthority:-3,
  councilMarketConcessionStanding:5,
  councilMarketPrerogativeAuthority:4,
  councilMarketPrerogativeStanding:8,
  councilTollRefusalAuthority:2,
  councilTollRefusalStanding:-5,
  councilMusterImposeAuthority:3,
  councilMusterImposeStanding:6,
  councilMusterConcedeAuthority:-4,
  councilMusterConcedeStanding:-6,
  councilMusterSupplyAuthority:-1,
  councilMusterSupplyStanding:2,
  councilDomainPrepareAuthority:-4,
  councilDomainPrepareStanding:3,
  councilDomainCustomAuthority:-2,
  councilDomainCustomStanding:1,
  councilDomainRefuseAuthority:4,
  councilDomainRefuseStanding:-5,
  councilSanctuaryConfirmAuthority:-3,
  councilSanctuaryConfirmStanding:6,
  councilSanctuaryTaxAuthority:3,
  councilSanctuaryTaxStanding:-8,
  councilSanctuaryReliefAuthority:-1,
  councilSanctuaryReliefStanding:4,
  /* The war chest: each member pays councilWarChestGold (one payment when
     the board is empty). */
  councilWarChestGold:10,
  councilWarChestAuthority:-6,
  councilWarChestStanding:-5,

  /* The player's voice in the Estates: base, a rank weight indexed by the
     player's tier, diplomacy per point, prestige and Standing with the liege
     divided by their divisors, and the evidence of an obligation plot, then
     clamped between parliamentVoteMin and parliamentVoteMax. */
  parliamentVoteBase:0.30,
  parliamentVoteRankByTier:[0, 0, 0, 0.05, 0.12, 0.20],
  parliamentVoteDiplomacyPer:0.02,
  parliamentVotePrestigeDivisor:1200,
  parliamentVoteStandingDivisor:400,
  parliamentVoteEvidence:0.15,
  parliamentVoteMin:0.1,
  parliamentVoteMax:0.85,
  /* A campaigned motion lasts this many days. */
  parliamentMotionDays:90,
  /* Estates outcomes: Standing with the liege, the aid scutage adds, and
     the prestige an obligation plot's evidence brings. */
  parliamentScutageAidRise:0.02,
  parliamentAidHikeRebuffStanding:-12,
  parliamentRedressWonStanding:-5,
  parliamentRedressLostStanding:-8,
  parliamentTradeRedressStanding:-5,
  parliamentScutagePassStanding:5,
  parliamentSubsidyPayStanding:12,
  parliamentPlotEvidencePrestige:5,
  parliamentPlotReliefStanding:-12,
  parliamentPlotFailureStanding:-12
});

FBDATA.institutionRules = {};
FBDATA.institutionEffects = {};
FBDATA.periodCouncils = {};
FBDATA.periodAssemblies = {};
