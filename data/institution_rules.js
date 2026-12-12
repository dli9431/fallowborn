/* Economy as data: rules of the royal council and the Estates.

   The council (js/council.js) and the Estates (js/parliament.js) read their
   authority, thresholds, Standing and authority deltas, vote weights and
   motion length from the balance keys below. Every read goes through
   FB.institutionValue (js/council.js): the first institutionRules row that
   matches the realm's government form and ruler culture applies over
   FB.balanceFor, so a rule row, an era, a government form, a bookmark or a
   JSON mod's balance table can tune them. These values are the customary
   council and Estates; councilConsentBelow, councilCharterAbove and the
   parliamentAid, parliamentSessionChance, parliamentSubsidyGold and
   parliamentMotionCost keys stay with the other balance keys in
   data/map_data.js.

   The typed tables after the balance keys are live and JSON mods may add to
   them: rules per government form or culture (institutionRules), council
   holder eligibility kinds (councilEligibility), the motion and agenda effect
   vocabulary (institutionEffects), and period councils and assemblies
   (periodCouncils, periodAssemblies) that the regional files
   data/councils_west.js, data/councils_east.js and data/councils_south.js
   join and the availability rows of data/systems.js open. docs/MODDING.md
   (Economy as data, Council and Estates) records their shapes and the
   protected default row ids. */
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

/* Rules per government form or ruler culture. A row with governmentForms or
   cultures applies when every list it names holds the realm's value; the
   first such row in table order wins, and otherwise the institution's
   default row applies. A row's balance values replace the balance keys
   above for that realm; an Estates row's blocWeights multiply each bloc
   archetype's influence in the vote tally. The two default rows name no keys,
   so the customary council and Estates read the balance table unchanged. */
FBDATA.institutionRules = {
  customary_council:{ institution:'council', balance:{} },
  customary_estates:{ institution:'estates', balance:{} }
};

/* The seat bonus keys with their own consumers: taxes, levy, building cost,
   seasonal piety and plot speed (FB.councilBonus). Any other seat bonusKey
   must be a realm-scope key of the effect key registry (data/fx_keys.js); the
   council adds it to the player's realm effects (FB.realmModBonus). */
FBDATA.councilBonusConsumers = ['tax', 'levy', 'build', 'piety', 'plot'];

/* Council holder eligibility kinds. Every holder is a living realm sworn
   directly to the player; a kind may further require the ruler's culture or
   faith to match the player's (sameCulture, sameFaith) or to be listed
   (cultures, faiths), the realm's government form to be listed
   (governmentForms), the ruler to serve in one of the player's household
   offices (householdOffice) or to hold a household or public office of the
   player's realm (officeHolder). */
FBDATA.councilEligibility = {
  direct_vassal:{},
  household_officer:{ householdOffice:true },
  clerical_vassal:{ governmentForms:['ecclesiastical_principality'] },
  culture_match:{ sameCulture:true },
  faith_match:{ sameFaith:true },
  office_holder:{ officeHolder:true }
};

/* The motion and agenda effect vocabulary. Each row runs its steps in order
   when an event option names its handler (or its id) as a custom effect.
   Step kinds: aid (step or delta), scutage, set_term, standing, authority,
   prestige, add_modifier, remove_modifier, grant_privilege, set_law,
   clear_flag and news. An amount is a number or the name of a numeric
   balance key, read through FB.institutionValue. These default rows are the
   council and Estates outcomes the engine applied before they became data. */
FBDATA.institutionEffects = {
  /* ----- council ----- */
  council_flattery_kind:{ institution:'council', handler:'council_flatter_kind', steps:[
    { kind:'standing', target:'member', amount:'councilFlatterKindStanding', source:'flatter_kind' }] },
  council_flattery_cold:{ institution:'council', handler:'council_flatter_cold', steps:[
    { kind:'standing', target:'member', amount:'councilFlatterColdStanding', source:'flatter_cold' },
    { kind:'authority', amount:'councilFlatterColdAuthority' }] },
  council_favour_granted:{ institution:'council', handler:'council_pet_grant', steps:[
    { kind:'standing', target:'random_member', amount:'councilPetGrantStanding', source:'pet_grant' }] },
  council_favour_denied:{ institution:'council', handler:'council_pet_deny', steps:[
    { kind:'standing', target:'random_member', amount:'councilPetDenyStanding', source:'pet_deny' }] },
  council_seat_refused:{ institution:'council', handler:'council_seat_demand_no', ensureCouncil:true, steps:[
    { kind:'standing', target:'unseated_schemer', amount:'councilSeatDemandNoStanding', source:'seat_demand_no' },
    { kind:'authority', amount:'councilSeatDemandNoAuthority' }] },
  council_scheme_forgiven:{ institution:'council', handler:'council_scheme_mercy', steps:[
    { kind:'standing', target:'schemer', amount:'councilSchemeMercyStanding', source:'scheme_mercy' }] },
  council_scheme_festers:{ institution:'council', handler:'council_scheme_fest', steps:[
    { kind:'standing', target:'random_member', amount:'councilSchemeFestStanding', source:'scheme_fest' }] },
  council_charter_sealed:{ institution:'council', handler:'council_charter_seal', steps:[
    { kind:'authority', amount:'councilCharterSealAuthority' },
    { kind:'standing', target:'vassals', amount:'councilCharterSealStanding', source:'charter_seal' },
    { kind:'grant_privilege', privilege:'office_confirmation', sourceType:'charter', sourceId:'council_charter' },
    { kind:'news', message:'charter_sealed' }] },
  council_defiance_held:{ institution:'council', handler:'council_defy_hold', steps:[
    { kind:'authority', amount:'councilDefyHoldAuthority' },
    { kind:'standing', target:'vassals', amount:'councilDefyHoldStanding', source:'defy_hold' }] },
  council_gift_waved:{ institution:'council', handler:'council_gift_wave', steps:[
    { kind:'standing', target:'member', amount:'councilGiftWaveStanding', source:'gift_wave' }] },
  council_feud_settled:{ institution:'council', handler:'council_feud_peace', steps:[
    { kind:'standing', target:'board_first', count:'councilFeudMembers', amount:'councilFeudPeaceStanding', source:'feud_peace' }] },
  council_feud_unsettled:{ institution:'council', handler:'council_feud_fail', steps:[
    { kind:'standing', target:'board_first', count:'councilFeudMembers', amount:'councilFeudFailStanding', source:'feud_fail' }] },
  council_market_conceded:{ institution:'council', handler:'council_market_concession', steps:[
    { kind:'authority', amount:'councilMarketConcessionAuthority' },
    { kind:'standing', target:'seat', role:'market', amount:'councilMarketConcessionStanding', source:'market_concession' }] },
  council_market_reserved:{ institution:'council', handler:'council_market_prerogative', steps:[
    { kind:'authority', amount:'councilMarketPrerogativeAuthority' },
    { kind:'standing', target:'seat', role:'market', amount:'councilMarketPrerogativeStanding', source:'market_prerogative' }] },
  council_tolls_refused:{ institution:'council', handler:'council_toll_refusal', steps:[
    { kind:'authority', amount:'councilTollRefusalAuthority' },
    { kind:'standing', target:'seat', role:'market', amount:'councilTollRefusalStanding', source:'toll_refusal' }] },
  council_muster_imposed:{ institution:'council', handler:'council_muster_impose', steps:[
    { kind:'authority', amount:'councilMusterImposeAuthority' },
    { kind:'standing', target:'seat', role:'muster', amount:'councilMusterImposeStanding', source:'muster_impose' }] },
  council_muster_conceded:{ institution:'council', handler:'council_muster_concede', steps:[
    { kind:'authority', amount:'councilMusterConcedeAuthority' },
    { kind:'standing', target:'seat', role:'muster', amount:'councilMusterConcedeStanding', source:'muster_concede' }] },
  council_muster_supplied:{ institution:'council', handler:'council_muster_supply', steps:[
    { kind:'authority', amount:'councilMusterSupplyAuthority' },
    { kind:'standing', target:'seat', role:'muster', amount:'councilMusterSupplyStanding', source:'muster_supply' }] },
  council_domain_prepared:{ institution:'council', handler:'council_domain_prepare', steps:[
    { kind:'authority', amount:'councilDomainPrepareAuthority' },
    { kind:'standing', target:'board', amount:'councilDomainPrepareStanding', source:'domain_prepare' }] },
  council_domain_customary:{ institution:'council', handler:'council_domain_custom', steps:[
    { kind:'authority', amount:'councilDomainCustomAuthority' },
    { kind:'standing', target:'board', amount:'councilDomainCustomStanding', source:'domain_custom' }] },
  council_domain_refused:{ institution:'council', handler:'council_domain_refuse', steps:[
    { kind:'authority', amount:'councilDomainRefuseAuthority' },
    { kind:'standing', target:'board', amount:'councilDomainRefuseStanding', source:'domain_refuse' }] },
  council_sanctuary_confirmed:{ institution:'council', handler:'council_sanctuary_confirm', steps:[
    { kind:'authority', amount:'councilSanctuaryConfirmAuthority' },
    { kind:'standing', target:'seat', role:'almonry', amount:'councilSanctuaryConfirmStanding', source:'sanctuary_confirm' }] },
  council_sanctuary_taxed:{ institution:'council', handler:'council_sanctuary_tax', steps:[
    { kind:'authority', amount:'councilSanctuaryTaxAuthority' },
    { kind:'standing', target:'seat', role:'almonry', amount:'councilSanctuaryTaxStanding', source:'sanctuary_tax' }] },
  council_sanctuary_relieved:{ institution:'council', handler:'council_sanctuary_relief', steps:[
    { kind:'authority', amount:'councilSanctuaryReliefAuthority' },
    { kind:'standing', target:'seat', role:'almonry', amount:'councilSanctuaryReliefStanding', source:'sanctuary_relief' }] },

  /* ----- Estates ----- */
  estates_aid_granted:{ institution:'estates', handler:'parliament_aid_up', steps:[
    { kind:'aid', step:1, required:true },
    { kind:'news', message:'aid_up' }] },
  estates_aid_rebuffed:{ institution:'estates', handler:'parliament_aid_hike_rebuff', steps:[
    { kind:'standing', target:'liege', amount:'parliamentAidHikeRebuffStanding', source:'aid_hike_rebuff' }] },
  estates_redress_carried:{ institution:'estates', handler:'parliament_redress_won', finishMotion:true, steps:[
    { kind:'aid', step:-1, required:true },
    { kind:'clear_flag', flag:'plot_obligation_evidence' },
    { kind:'add_modifier', modifier:'custom_confirmed', at:'location', when:'motion_customary_law' },
    { kind:'standing', target:'liege', amount:'parliamentRedressWonStanding', source:'redress_won' },
    { kind:'news', message:'aid_down' }] },
  estates_redress_defeated:{ institution:'estates', handler:'parliament_redress_lost', finishMotion:true, steps:[
    { kind:'clear_flag', flag:'plot_obligation_evidence' },
    { kind:'standing', target:'liege', amount:'parliamentRedressLostStanding', source:'redress_lost' }] },
  estates_redress_traded:{ institution:'estates', handler:'parliament_trade_redress', steps:[
    { kind:'aid', step:-1, required:true },
    { kind:'standing', target:'liege', amount:'parliamentTradeRedressStanding', source:'trade_redress' },
    { kind:'news', message:'trade_redress' }] },
  estates_scutage_carried:{ institution:'estates', handler:'parliament_scutage_pass', requiresSystem:'scutage', finishMotion:true, steps:[
    { kind:'scutage', value:true, required:true },
    { kind:'aid', delta:'parliamentScutageAidRise' },
    { kind:'standing', target:'liege', amount:'parliamentScutagePassStanding', source:'scutage_pass' },
    { kind:'news', message:'scutage' }] },
  estates_scutage_defeated:{ institution:'estates', handler:'parliament_scutage_lost', finishMotion:true, steps:[] },
  estates_motion_closed:{ institution:'estates', handler:'parliament_motion_done', finishMotion:true, steps:[] },
  estates_levy_relief_carried:{ institution:'estates', handler:'parliament_levy_relief_won', finishMotion:true, steps:[
    { kind:'add_modifier', modifier:'levy_exemption', at:'location_or_home' },
    { kind:'aid', step:1 },
    { kind:'news', message:'levy_relief' }] },
  estates_revocation_consent_carried:{ institution:'estates', handler:'parliament_revocation_consent_pass', finishMotion:true, steps:[
    { kind:'set_term', term:'revocationConsent', value:true },
    { kind:'news', message:'revocation_consent' }] }
};

FBDATA.periodCouncils = {};
FBDATA.periodAssemblies = {};
