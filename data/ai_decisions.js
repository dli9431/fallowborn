/* Declared AI decision defaults; consumers retain their canonical transactions. */
window.FBDATA = window.FBDATA || {};
FBDATA.aiDecisionPolicies = {
  ordinary_war:{ family:'war', mode:'first', parameters:{ chance:0.025,
    bellicoseChance:0.08, minimumStrengthRatio:1.2, maximumCommitments:2,
    aggressionAppetite:1, bellicoseAppetite:1.5 }, order:[], weights:{}, bias:0, tieBreak:'input', adjustments:[
      {kind:'trait',id:'ambitious',multiply:{chance:1.5,aggressionAppetite:1.25}},
      {kind:'trait',id:'wrathful',multiply:{chance:1.75,aggressionAppetite:1.4}},
      {kind:'trait',id:'content',multiply:{chance:0.5,aggressionAppetite:0.6}},
      {kind:'trait',id:'kind',multiply:{chance:0.7,aggressionAppetite:0.7}},
      {kind:'trait',id:'patient',multiply:{chance:0.75,aggressionAppetite:0.8}},
      {kind:'aim',id:'expand_realm',multiply:{minimumStrengthRatio:0.9}},
      {kind:'aim',id:'keep_peace',multiply:{minimumStrengthRatio:1.25}},
      {kind:'aim',id:'amass_wealth',multiply:{minimumStrengthRatio:1.1}}
    ] },
  ordinary_expansion:{ family:'expansion', mode:'ordered', parameters:{},
    order:[{metric:'aggression',direction:'asc'}], weights:{}, bias:0, tieBreak:'id', adjustments:[] },
  strategic_expansion:{ family:'expansion', mode:'ordered', parameters:{},
    order:[{metric:'consolidationBand',direction:'asc'},{metric:'core',direction:'asc'},
      {metric:'remaining',direction:'asc'},{metric:'contacts',direction:'desc'},
      {metric:'defensiveStrength',direction:'asc'},{metric:'development',direction:'desc'}],
    weights:{}, bias:0, tieBreak:'id', adjustments:[], aimOrders:{
      strengthen_crown:[{metric:'core',direction:'asc'},{metric:'consolidationBand',direction:'asc'},
        {metric:'remaining',direction:'asc'},{metric:'contacts',direction:'desc'},
        {metric:'defensiveStrength',direction:'asc'},{metric:'development',direction:'desc'}],
      amass_wealth:[{metric:'development',direction:'desc'},{metric:'defensiveStrength',direction:'asc'},
        {metric:'consolidationBand',direction:'asc'},{metric:'core',direction:'asc'},
        {metric:'remaining',direction:'asc'},{metric:'contacts',direction:'desc'}],
      keep_peace:[{metric:'defensiveStrength',direction:'asc'},{metric:'contacts',direction:'desc'},
        {metric:'core',direction:'asc'},{metric:'consolidationBand',direction:'asc'},
        {metric:'remaining',direction:'asc'},{metric:'development',direction:'desc'}]
    } },
  ordinary_tactics:{ family:'tactics', mode:'first', parameters:{ engagementMargin:1.1, objectiveFirst:0 },
    order:[], weights:{}, bias:0, tieBreak:'input', adjustments:[
      {kind:'trait',id:'brave',multiply:{engagementMargin:0.9}},
      {kind:'trait',id:'craven',multiply:{engagementMargin:1.2}}
    ] },
  ordinary_investment:{ family:'investment', mode:'first', parameters:{capitalPriority:0,frontierPriority:1,
    interiorPriority:2,developmentWeight:0,fortDevelopmentWeight:1,buildOrderWeight:1,
    benefitWeight:0,costWeight:0,upkeepWeight:0,profileScoreWeight:1,baronPreference:0,operationSpending:1},
    order:[], weights:{}, bias:0, tieBreak:'input', adjustments:[] },
  ruler_investment:{ family:'investment', mode:'first', parameters:{capitalPriority:0,frontierPriority:1,
    interiorPriority:2,developmentWeight:0,fortDevelopmentWeight:1,buildOrderWeight:1,
    benefitWeight:0,costWeight:0,upkeepWeight:0,profileScoreWeight:1,baronPreference:0,operationSpending:1},
    order:[], weights:{}, bias:0, tieBreak:'input', adjustments:[
      {kind:'trait',id:'greedy',multiply:{},buildingRoleWeights:{marketplace:16,banking:16,milling:12,port:12}},
      {kind:'trait',id:'literate',multiply:{},buildingRoleWeights:{scholarship:24}},
      {kind:'trait',id:'quick',multiply:{},buildingRoleWeights:{scholarship:12}},
      {kind:'trait',id:'genius',multiply:{},buildingRoleWeights:{scholarship:24}},
      {kind:'trait',id:'zealous',multiply:{},buildingRoleWeights:{worship:24}},
      {kind:'trait',id:'craven',multiply:{},buildingRoleWeights:{stronghold:24,fortification:24},benefitWeights:{garrison:0.5}},
      {kind:'trait',id:'brave',multiply:{},buildingRoleWeights:{garrison:24,training:24}},
      {kind:'trait',id:'wrathful',multiply:{},buildingRoleWeights:{garrison:16,training:16}},
      {kind:'aim',id:'amass_wealth',multiply:{},benefitWeights:{tax:16}},
      {kind:'aim',id:'defend_faith',multiply:{},benefitWeights:{piety:16,communityFaithPressure:8}},
      {kind:'aim',id:'expand_realm',multiply:{},benefitWeights:{levy:16,retinue:16,archers:16,siege:16}},
      {kind:'aim',id:'keep_peace',multiply:{frontierPriority:0},benefitWeights:{defense:100,siegeDelay:16}},
      {kind:'aim',id:'strengthen_crown',multiply:{},benefitWeights:{garrison:0.5}},
      {kind:'aim',id:'secure_dynasty',multiply:{},benefitWeights:{populationCapacity:0.01}}
    ] },
  ordinary_research:{ family:'research', mode:'weighted', parameters:{ baseScore:10, exposureMultiplier:2.25,
    historicalBase:1.5, historicalSlope:0.18, historicalFloor:0.25,
    horizonFloor:0.35, horizonCap:2, horizonMultiplier:3, futureThreshold:4,
    futureMultiplier:0.12, timelyMultiplier:1.35, aggressionMultiplier:0.4,
    wartimeMultiplier:2, rankMultiplier:0.2, commerceCoastalMultiplier:1.2,
    seaCoastalMultiplier:1.8, seaInlandMultiplier:0.45, priorityMultiplier:6,
    transportCoastalMultiplier:1.25,transportInlandMultiplier:0.5,slotUnlockMultiplier:1.8,
    economyUnlockMultiplier:1.35,unitUnlockMultiplier:1.25,ruleUnlockMultiplier:1.1,practiceUnlockMultiplier:1.03 },
    order:[], weights:{score:1}, bias:0, tieBreak:'input', adjustments:[] },
  ordinary_intrigue:{ family:'intrigue', mode:'first', parameters:{ baseWeight:1,
    chanceRate:0.25, maximumChance:0.8, minimumWeight:0.25 }, order:[], weights:{}, bias:0, tieBreak:'input', adjustments:[] },
  ordinary_diplomacy:{ family:'diplomacy', mode:'first', parameters:{ allianceChance:0.08,
    cultivationMultiplier:1,peerCultivationMultiplier:1,rebelSupportCap:3,relationshipDivisor:6,
    relationshipCap:15,courtAmbitionMultiplier:1,courtMartialCenter:6,courtMartialCap:12,
    courtAgeCenter:40,courtAgeScale:10,courtAgeCap:8,courtEconomicCap:8 },
    order:[], weights:{}, bias:0, tieBreak:'input', adjustments:[] },
  ordinary_religion:{ family:'religion', mode:'first', parameters:{ minimumTargetRatio:0.5,
    participantRankWeight:100,participationTraitWeight:1,guaranteedAttackers:2,attackerJoinChance:0.55,
    defenderJoinChance:0.3,failureMemoryYears:80,failureDefeatWeight:1,failureCollapseWeight:0.5,
    targetHolyWeight:2,targetRatioCap:2,targetFailureWeight:2,longVowChance:0.67,shortVowChance:0.4,
    landDesireChance:0.5,duchyDesireChance:0.55,papalInvestitureChance:0.2,papalSanctionChance:0.15,
    papalLegationChance:0.2,investitureAcceptThreshold:45,investitureUncertainty:20,investitureCompromiseChance:0.35,
    absolutionPetitionChance:0.3,electionRelationshipWeight:0.65,electionLearningWeight:1.8,
    electionDiplomacyWeight:1.1,electionPietyDivisor:100,electionPrestigeDivisor:200,
    electionCultureBonus:6,electionBlocBonus:12,electionUncertainty:7,electionLeaderWeight:2,electionCompromiseWeight:5,
    conversionShareWeight:40,conversionBishopWeight:8,conversionSpouseWeight:12 },
    order:[], weights:{}, bias:0, tieBreak:'input', adjustments:[] },
  ordinary_government:{ family:'government', mode:'first', parameters:{agreementWillingness:1,serviceWillingness:1,
    settlementWillingness:1,officeWillingness:1,negotiationWillingness:1,recruitWillingness:1,
    mobileTradeCount:100,mobileRecruitCount:60,mobileBuyDays:90,mobileSellDays:180,mobileShortageDays:30,
    provincialConcession:0.1,candidateDiplomacyWeight:1,candidateMartialWeight:0,
    civicReserveMultiplier:2,civicAidAmount:5,civicAidDays:90,civicPeaceSeasons:4},
    demandResponse:{reserve:0,maxPaymentShare:0.25,tributeThreatRatio:1.25,protectionThreatRatio:0.5},
    order:[], weights:{}, bias:0, tieBreak:'input', adjustments:[] }
};
Object.assign(FBDATA.balance, {
  aiRaidTargetDevelopmentWeight:0,
  /* Weather planning (js/wars.js, js/armies.js): a campaign waits when its
     target's forecast costs at least aiWeatherHoldCost (supply weight times
     march factor; a hard season is 1.4), and an AI host's route search
     weighs each land leg's days by 1 + aiWeatherRouteWeight * (supply
     weight - 1), the supply weight of an average day of this season there.
     Zero turns either off. */
  aiWeatherHoldCost:1.4, aiWeatherRouteWeight:1,
  aiWarPolicy:'ordinary_war', aiExpansionPolicy:'strategic_expansion', aiTacticsPolicy:'ordinary_tactics',
  aiInvestmentPolicy:'ruler_investment', aiResearchPolicy:'ordinary_research',
  aiIntriguePolicy:'ordinary_intrigue', aiDiplomacyPolicy:'ordinary_diplomacy',
  aiReligionPolicy:'ordinary_religion', aiGovernmentPolicy:'ordinary_government'
});
