FB.bookmarkSources.stage({"source":"data/mobile_confederations.js","bookmarks":["476"],"catalogs":["governmentForms","settlementSites","settlementLayouts","mobileProfiles"],"shared":["governmentForms","mobileProfiles"]}, function (FBDATA) {
/* Explicit political declarations. Locations, identities and starting stock
   are data; the engine never infers mobility from culture or date. */
(function () {
  'use strict';
  FBDATA.governmentForms.mobile_confederation = {
    holders:'coalition_holders', succession:'coalition_leadership', territory:'coalition_court',
    consent:'coalition_consent', levy:'following_levy', revenue:'coalition_receipts',
    council:'member_council', diplomacy:'coalition_diplomacy', ai:'coalition_decisions',
    ladder:'local_service', officeCatalogue:[],
    systems:{ disable:['feudal_service','roman_offices','public_offices','royal_council','estates','manorial_tenure'] }
  };
  ['hosted_following','expedition_command'].forEach(function (id) {
    FBDATA.governmentForms[id]=Object.assign({},FBDATA.governmentForms.mobile_confederation,{
      succession:id==='hosted_following' ? 'retained_principal' : 'superior_commission',
      consent:'command_consent',revenue:'command_receipts'
    });
  });
  FBDATA.mobileProfiles = {
    pontic_following:{ minAge:18, threshold:0.6, maxMembers:12, maxAgreements:12,
      recruitShare:0.2, recruitCost:0.02, foodPerPerson:0.01,
      pasturePerPerson:1.8, accessDays:360, accessPrice:4,
      starvationShare:0.001, defeatShare:0.02, settlementForm:'regnum',
      seasonalRound:{schema:1,automate:true,travelFoodRate:0.25,grounds:[
        {id:'northern_grounds',name:'Cherson grounds',countyId:'cherson',climateZone:'northern_temperate',
          seasonKinds:['spring','summer'],capacity:2700,offSeasonYield:0.15,
          access:{capacity:800,allowRecruit:false,price:4,duration:90},
          neighbors:[{groundId:'sheltered_grounds',distanceDays:24}]},
        {id:'sheltered_grounds',name:'Bosphorus grounds',countyId:'constantinople',climateZone:'mediterranean',
          seasonKinds:['autumn','mild_winter'],capacity:1800,offSeasonYield:0.4,
          access:{capacity:800,allowRecruit:false,price:6,duration:90},
          neighbors:[{groundId:'northern_grounds',distanceDays:24}]}
      ]},
      cohesionPolicy:{schema:1,initialSupport:65,victory:6,defeat:-12,receiptShare:24,
        scarcity:{days:7,support:-1},idle:{seasons:2,support:-8},standing:{target:0,factor:0.05},
        thresholds:{depart:15,withhold:35,rival:50},distribution:{mode:'weight',favorites:1}},
      extractionPolicy:{schema:1,demand:{kinds:['tribute','protection'],maxPayment:8,maxDays:90},
        raid:{maxGold:12,maxFood:120,stockShare:0.1,cooldownDays:90},hire:{templateIds:['paid_service']}},
      regions:['cherson','tomis','constantinople'], members:[
        { id:'elder_following', weight:3, pledge:0.2, population:1600 },
        { id:'younger_following', weight:2, pledge:0.15, population:1200 },
        { id:'route_following', weight:1, pledge:0.1, population:800 }
      ] },
    river_following:{ minAge:20, threshold:0.75, maxMembers:8, maxAgreements:8,
      recruitShare:0.15, recruitCost:0.03, foodPerPerson:0.01,
      pasturePerPerson:1.5, accessDays:270, accessPrice:6,
      starvationShare:0.001, defeatShare:0.03, settlementForm:'regnum',
      cohesionPolicy:{schema:1,initialSupport:70,victory:4,defeat:-8,receiptShare:16,
        scarcity:{days:10,support:-0.5},idle:{seasons:3,support:-6},standing:{target:0,factor:0.03},
        thresholds:{depart:10,withhold:30,rival:45},distribution:{mode:'keep',favorites:1}},
      extractionPolicy:{schema:1,hire:{templateIds:['paid_service']}},
      regions:[], members:[
        { id:'first_following', weight:2, pledge:0.15, population:900 },
        { id:'second_following', weight:2, pledge:0.1, population:700 }
      ] }
  };
  ['mobile_membership','mobile_leadership','mobile_following_recruitment',
    'mobile_seasonal_access','mobile_provisioning','mobile_recovery',
    'mobile_settlement','mobile_household_service'].forEach(function (id) {
    FBDATA.techImpactReviews.features[id] = { mode:'none',
      rationale:'Living consent, conserved people and available food or money govern this baseline capability. Existing unit and travel technology still applies.' };
  });
  FBDATA.techImpactReviews.features.mobile_seasonal_access.rationale =
    'Seasonal access depends on living consent, finite local capacity and conserved payments. A lawful subordinate holder may grant local access while its superior retains sovereignty; foreign occupation grants no such authority. Existing travel technology still applies.';
  FBDATA.techImpactReviews.features.mobile_seasonal_round={mode:'none',
    rationale:'Selecting seasonal grounds depends on local climate, finite shared grazing capacity, actual access and conserved food. Ordinary route, transport and unit technology remain authoritative; manual movement and access negotiations remain available.'};
  FBDATA.techImpactReviews.features.mobile_provisioning.rationale =
    'Baseline provisioning includes optional stock-aware ration targets for the camp and each column, affordable local market purchases and colocated stock transfers. Actual inventories, finite pasture, current access and public cash reserves remain binding; normal equipment and transport technology still applies.';
  FBDATA.techImpactReviews.features.mobile_opening_identity = {mode:'none',
    rationale:'Binding an existing living opening person creates no new office or military technology. Custody, age, location and incumbent generation remain authoritative.'};
  FBDATA.techImpactReviews.features.mobile_principal_start = {mode:'none',
    rationale:'Selecting an existing coalition member as a private protagonist requires no discovery. Current member selection, conserved people, public accounts, passage and ordinary unit gates retain their owners.'};
  FBDATA.techImpactReviews.features.mobile_member_cohesion={mode:'none',
    rationale:'Member support responds to real receipts, food, service, military outcomes and current leadership Standing. Political association needs no discovery; ordinary deployment, departure, consent and military gates remain binding.'};
  FBDATA.techImpactReviews.features.mobile_spoils_distribution={mode:'none',
    rationale:'Sharing already received public money and food with living members needs no discovery. Exact current resources, leadership and once-only receipt reviews remain binding.'};
  ['mobile_tribute_demand','mobile_bounded_raid','mobile_hired_service'].forEach(function (id) {
    FBDATA.techImpactReviews.features[id]={mode:'none',
      rationale:'Member assent, actual military strength, outside consent and conserved stocks govern this baseline operation. Existing equipment, crossing and service requirements remain binding.'};
  });
  FBDATA.techImpactReviews.features.mobile_civilian_camps = {mode:'none',
    rationale:'Partitioning existing civilians, resting fighters and finite food by actual locality needs no discovery. Hosting consent, exact population conservation and separate military locations remain binding.'};
  FBDATA.techImpactReviews.features.mobile_camp_transactions = {mode:'none',
    rationale:'Local purchases, personal paid service and partial settlement use existing market, treasury and population transactions. Actual access, private presence, owned land and command permissions remain binding; no transport or recruitment capability is added.'};
  FBDATA.techImpactReviews.features.mobile_opening_composition = {mode:'none',
    rationale:'An opening muster withdraws existing member people under their recruitment shares. Every authored unit retains its normal era, culture and technology eligibility.'};
  FBDATA.techImpactReviews.features.mobile_opening_reserves = {mode:'none',
    rationale:'An optional opening partition keeps existing unequipped people at the single civilian camp. It creates no people or host and does not waive later recruitment shares, equipment, payment or unit technology.'};
  FBDATA.techImpactReviews.features.mobile_command_continuity = {mode:'none',
    rationale:'A retained personal mandate or a living superior commissioning an eligible member is a political relationship. An office-conditioned landed command binds the same person to an existing home crown and finite nontransferable mandate. Death, custody, office loss, expiry, recall and issuer succession suspend authority without changing private station or bypassing ordinary military technology.'};
  FBDATA.techImpactReviews.features.mobile_command_scope = {mode:'none',
    rationale:'Explicit public operation permissions depend on a valid commission and canonical resources, local rights and outside consent. The commission provides no county revenue or technological exception.'};
  FBDATA.techImpactReviews.features.mobile_independent_sponsorship = {mode:'none',
    rationale:'An explicit independent command or elected coalition has no patron entitlement. Actual access, resources and separately consenting counterparts remain necessary, with ordinary unit and travel technology retained.'};
  FBDATA.techImpactReviews.features.mobile_external_commission = {mode:'none',
    rationale:'A finite generation-bound external warrant records political authority without creating a local person, income, land or passage rights. Expiry and ordinary command eligibility govern its scope, not an invented discovery.'};
  FBDATA.techImpactReviews.features.mobile_protective_guard = {mode:'none',
    rationale:'Protective guard and reviewed release depend on living people and lawful local authority, not research.'};
  FBDATA.techImpactReviews.features.mobile_separate_personal_party = {mode:'none',
    rationale:'Original personal identities and actual local presence need no discovery; ordinary travel gates remain binding.'};
  FBDATA.techImpactReviews.features.guarded_principal_start = {mode:'none',
    rationale:'Selecting an existing original guarded person and attaching a personal record requires no discovery. Guard, private resources, actual travel and effective public command keep their ordinary eligibility.'};
  FBDATA.techImpactReviews.features.mobile_hosted_opening = {mode:'none',
    rationale:'An already accepted opening concession records a political relationship under living parties, direct local possession and finite capacity. It grants no equipment, transport, personal safety or technological exception.'};
  FBDATA.techImpactReviews.features.personal_expedition_admission = {mode:'none',
    rationale:'Individual unpaid admission depends on current host consent, actual presence and finite named-person or existing combat-position capacity. It grants no troops, equipment, vow or family carriage. Ordinary road and military technology remain authoritative.'};
  FBDATA.techImpactReviews.features.mobile_column_ownership = {mode:'none',
    rationale:'A bounded column set partitions existing opening fighters and provisions under scoped commanders. Optional opening locations require real county/site membership and connected physical access or existing war; they create no completed journey. Normal unit eligibility, conserved people, finite stores and current command authority remain binding; the single-host fallback remains available.'};
  FBDATA.techImpactReviews.features.mobile_column_orders = {mode:'none',
    rationale:'Separate field orders and one camp escort express current command scope over existing hosts. Ordinary route, transport, access and war requirements remain binding.'};
  FBDATA.techImpactReviews.features.mobile_opening_campaigns = {mode:'none',
    rationale:'An existing opening conflict binds eligible original parties and conserved columns to ordinary campaigns. It grants no discovery, force, passage, payment or outcome; normal unit, authority and subsequent route rules remain binding.'};
  FBDATA.techImpactReviews.features.mobile_column_reorganization = {mode:'none',
    rationale:'Reassigning existing commanders and reorganizing conserved fighters creates no people or equipment. Optional recovery selects an eligible class and a camp-local column within one command-wide replacement target, living member pledges and available public funds; normal unit qualifications remain binding.'};
  FBDATA.techImpactReviews.features.mobile_column_settlement = {mode:'none',
    rationale:'Civilian settlement and final reunion use ordinary conserved population and lawful land transactions. Final settlement requires every surviving field host to return and demuster; no technology can substitute for their arrival.'};
  FBDATA.techImpactReviews.features.expedition_program_reviews = {mode:'none',
    rationale:'Bounded intent and pure reviews depend on actual command, living consent and existing resources. Canonical route, equipment, supply and war technology requirements remain binding; ordinary manual operations remain available.'};
  FBDATA.techImpactReviews.features.expedition_program_dispatch = {mode:'none',
    rationale:'Executing finite intent depends on the current mandate, consent, actual hosts and conserved public resources. Every canonical movement, supply, equipment and war gate remains binding; manual operations need no program.'};
  FBDATA.techImpactReviews.features.expedition_corridor_receipts = {mode:'none',
    rationale:'Retaining independent political passage decisions in bounded storage requires no discovery. Original consent, finite payment, capacity, resources, movement and manual command retain their existing gates.'};
  FBDATA.techImpactReviews.features.expedition_local_access = {mode:'none',
    rationale:'Requesting finite local passage and separately answering it depend on original living authority, current direct control, consent and actual payment. No discovery substitutes for permission; ordinary manual negotiations and all movement and supply gates remain available.'};
  FBDATA.techImpactReviews.features.expedition_program_control = {mode:'none',
    rationale:'Pausing, cancelling and selecting an eligible declared alternative depend on living command authority. Political intent has no credible discovery prerequisite and grants no route, money, outside acceptance or outcome.'};
  FBDATA.techImpactReviews.features.expedition_live_religious_objective = {mode:'none',
    rationale:'Observing the current religious campaign objective and issuing a scoped order to its existing vowed host depends on the actual campaign, original participant and command. Existing movement, access, equipment and war gates remain binding; manual orders remain available without a program.'};
  FBDATA.techImpactReviews.features.home_decision_presence = {mode:'none',
    rationale:'Local public decisions depend on actual presence and a living incumbent, without a credible discovery prerequisite. Existing commitments and ordinary private actions remain available.'};
  FBDATA.techImpactReviews.features.dated_home_authority_policy = {mode:'none',
    rationale:'Revision-scoped local presence and existing civil delegation are political rules, without a credible discovery prerequisite. Actual offices, consent, resources, equipment and movement retain their existing gates.'};
  FBDATA.techImpactReviews.features.home_decision_delegation = {mode:'none',
    rationale:'Exact delegation depends on an existing effective civil appointment, its scope, term and current issuer generation. Military command alone supplies no civil authority.'};
  FBDATA.techImpactReviews.features.expedition_public_funding = {mode:'none',
    rationale:'A public grant transfers available money between distinct existing public accounts under current lawful authority. It creates no income, credit or technological exception.'};
  FBDATA.techImpactReviews.features.expedition_private_contributions = {mode:'none',
    rationale:'A consenting household may contribute its actual private money to a distinct command account. No discovery gates this baseline voluntary transfer.'};
  FBDATA.techImpactReviews.features.expedition_preparation_sources = {mode:'none',
    rationale:'Reserving finite external cohorts or withdrawing actual local residents is conserved population accounting. Baseline participation has no credible discovery prerequisite.'};
  FBDATA.techImpactReviews.features.expedition_later_formation = {mode:'none',
    rationale:'Once-only formation requires the original living command, actual public funds, paid training and real local provisions. Existing unit eligibility remains binding.'};
  FBDATA.techImpactReviews.features.expedition_local_formation_authority = {mode:'none',
    rationale:'The original incumbent or exact existing civil deputy may authorize a finite formation under actual home authority and local jurisdiction. Political consent has no credible discovery prerequisite; command, resource and unit eligibility remain binding.'};
  FBDATA.techImpactReviews.features.expedition_household_formation_contribution = {mode:'none',
    rationale:'An explicitly consenting local household may give bounded actual private money toward formation. No discovery gates this ordinary voluntary gift; public grants, local consent, recruitment and command remain separate.'};
  FBDATA.techImpactReviews.features.expedition_story_composition = {mode:'none',
    rationale:'Finite intent observes existing preparation, command and canonical progress. No credible research prerequisite belongs to waiting or declining; all underlying formation, equipment, movement and access gates remain authoritative.'};
  FBDATA.techImpactReviews.features.retained_start_attachments = {mode:'none',
    rationale:'Preserving a campaign\u2019s original story commitments is a persistence rule. No discovery gates compatibility, and all original consent, authority, funding and movement requirements remain binding.'};
  FBDATA.techImpactReviews.features.revision_start_tracks = {mode:'none',
    rationale:'Selecting the original personal story commitments for an effective world requires no discovery. Existing source authority, consent, resources and movement gates remain binding.'};
  /* The fresh 476 opening inhabits Cherson and adds the Pontic following.
     Priscus attests displaced followings and Roman diplomacy, not a precise
     476 boundary or an identifiable incumbent at this simulated camp. */
  FBDATA.mobileScenarioPresentation = {mobile_household_476:{
    name:'Pontic Household',desc:'Farm a small free plot beside Cherson, where Roman walls meet the steppe. Nearby mobile households trade and bargain for pasture, and your own family must decide whether to deal with them, work for them or keep to its fields.',
    intro:'You are {name}, a free farmer of {province}. Nearby mobile households bargain for access and supplies. Open Mobile coalition in Deeds to review their following or seek local paid service.'
  }};
  var b = FBDATA.bookmarks['476'];
  /* A map grouping for the Roman-facing port, not a reconstructed province. */
  b.duchies.d_476_cherson = { name:'Cherson', kingdom:'k_476_thrace' };
  b.provinces = b.provinces.map(function (p) {
    return p.id === 'cherson' ? { id:p.id, name:'Cherson', realm:'byzantium', duchy:'d_476_cherson',
      culture:'greek', religion:'chalcedonian', dev:3,
      communities:[{ culture:'greek', religion:'chalcedonian', populationShare0:10000 }] } : p;
  });
  b.realms = b.realms.concat([{ id:'pontic_following_476', name:'Pontic Followings', color:'#ac8959',
    capital:'cherson', nonTerritorial:true, government:'mobile_confederation',
    culture:'turkic', religion:'tengri', rank:3,
    mobile:{ profileId:'pontic_following', patronRealmId:'byzantium', origin:'cherson',
      target:'cherson', food:7200, fighters:120, treasury:60 } }]);
  FBDATA.settlementSites.cherson_mobile_476 = { x:33.49, y:44.61 };
  FBDATA.settlementLayouts['476'].cherson = [{ site:'cherson_mobile_476', name:'Cherson', kind:'city' }];
  FBDATA.startScenarios.push(Object.assign({
    id:'mobile_household_476', fixedProvinceId:'cherson', startCulture:'greek', startReligion:'chalcedonian',
    bookmarkIds:['476'], alwaysUnlocked:true, tier:1, profession:'farmer', gold:20, prestige:5, piety:0,
    startEffects:{landPlots:1}
  },FBDATA.mobileScenarioPresentation.mobile_household_476));
})();
});
