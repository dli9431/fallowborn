/* =========================================================================
   Fallowborn — historical technology catalogue, 375–1300

   Technology is a prerequisite graph with soft historical timing. Definitions
   are expanded here from compact authored rows so every live entry exposes the
   same public data contract to the engine and runtime mods.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};

(function () {
  'use strict';

  /* The years the catalogue's attested and regional adoption windows are
     authored for. A bookmark dated outside them is rejected rather than
     seeded from windows nobody wrote; an earlier or later start needs its
     technologies authored first. Each era's technology window lies inside. */
  FBDATA.techCoverage = { from:375, to:1300 };

  FBDATA.techDomains = {
    agriculture:{ name:'Agriculture and animal power', icon:'🌾', order:0 },
    crafts:{ name:'Crafts, materials, and industry', icon:'⚒', order:1 },
    commerce:{ name:'Commerce, transport, and infrastructure', icon:'⚖', order:2 },
    learning:{ name:'Learning, medicine, and natural knowledge', icon:'📚', order:3 },
    governance:{ name:'Governance, law, and institutions', icon:'📜', order:4 },
    warfare:{ name:'Warfare and fortification', icon:'⚔', order:5 },
    seafaring:{ name:'Seafaring and navigation', icon:'⛵', order:6 }
  };

  FBDATA.techTraditions = {
    latin:{
      name:'Latin West',
      cultures:[
        'frankish','german','norman','english','gaelic','brezhon',
        'iberian','italian','lombard','occitan','basque'
      ],
      religions:['catholic']
    },
    byzantine:{
      name:'Byzantine',
      cultures:['greek','syriac'],
      religions:['orthodox']
    },
    islamic:{
      name:'Islamic Mediterranean',
      cultures:['arabic','andalusi','berber'],
      religions:['sunni','shia']
    },
    persianate:{ name:'Persianate', cultures:['persian'], religions:[] },
    slavic:{ name:'Slavic', cultures:['slavic','rus'], religions:['slavic_pagan'] },
    nordic:{ name:'Nordic', cultures:['norse'], religions:['norse_pagan'] },
    steppe:{ name:'Steppe', cultures:['magyar','turkic','khazar'], religions:['tengri'] },
    baltic_finnic:{
      name:'Baltic-Finnic', cultures:['baltic','finnic','sami'],
      religions:['baltic_pagan']
    },
    caucasian:{ name:'Caucasian', cultures:['armenian','georgian'], religions:[] },
    northeast_african:{
      name:'Northeast African', cultures:['nubian','coptic','abyssinian'], religions:[]
    }
  };

  /* All accumulated scalar effects are clamped by the engine. Inherited
     foundations deliberately carry few scalar bonuses: they describe the
     ordinary 867 baseline instead of inflating it. */
  FBDATA.techCaps = {
    tax:0.35, levy:0.35, battle:0.15, devCap:4, health:0.03,
    research:5, domain:2, siege:0.35, movement:0.25, seaMovement:0.40,
    education:0.20, finance:0.30, trade:0.30, supply:0.25,
    populationCapacity:0.35, populationCrisisProtection:0.10, migrationAttraction:3,
    costFloor:{ build:0.55, enterprise:0.55, training:0.65 },
    units:{ levy:250, arch:200, cav:160, ret:160 },
    aiUnits:{ arch:0.20, cav:0.20, ret:0.20 }
  };

  /* Capabilities are the other half of what technology does: techCaps caps
     numeric effect domains, while a capability names a feature a realm may
     use. A technology grants capabilities through its `capabilities` list;
     engine features ask for the capability (FB.hasCapability), never a
     technology id, so a regional technology granting an existing capability
     unlocks the same feature. A stacking capability's level
     (FB.capabilityLevel) counts each known technology that grants it.
     Capability ids never equal technology ids. */
  FBDATA.capabilities = {
    /* deep overseas and upriver raiding without a seafaring tradition */
    seafaring_raids:{},
    /* each grant extends sea raiding reach */
    oceanic_navigation:{ stacks:true },
    /* each grant extends overland raiding reach */
    mounted_reach:{ stacks:true },
    /* formal couched-lance jousting at tournaments */
    couched_lance:{},
    /* guild monopoly petitions and grants */
    chartered_guilds:{},
    /* coinage debasement and recoinage */
    assayed_coinage:{},
    /* written confirmation of custom before the Estates */
    customary_law_courts:{},
    /* town shops and, with sealed_documents, formal market charters */
    permanent_markets:{},
    sealed_documents:{},
    /* each grant opens one more research slot */
    parallel_research:{ stacks:true }
  };

  /* Forward-only design ledger. The v1.127.1 audit is the baseline: older
     capabilities do not need a metadata backfill. Every independently
     gateable core capability added or materially expanded after that audit
     records one hard/soft/none decision here. This is authoring metadata;
     live eligibility remains on the owning definition's `requiresTech` or
     consumed technology effect. */
  FBDATA.techImpactReviews = {
    baselineVersion:'1.127.1',
    features:{
      place_names:{ mode:'none', rationale:'Who rules a place is not a discovery. A county takes the name its ruler’s culture used after years of unbroken rule, and no technology speeds that up or prevents it.' },
      rise_paths:{ mode:'none', rationale:'The path a household rises by depends on its culture, its religion and the year. Rising in rank is a social matter that no discovery grants or blocks.' },
      rise_path_steps:{ mode:'none', rationale:'A step to the next rank asks for land, service, learning, wealth, patronage and the ruler’s consent. Discoveries grant none of these. Enterprises and commands that a route asks for keep their own technology gates.' },
      rise_path_heirs:{ mode:'none', rationale:'Whether a rank passes to an heir depends on the household’s people, its followers and the settlements it holds. Whether a child of a bound parent is free is a matter of custom. No discovery grants or ends either.' },
      sworn_followers:{ mode:'none', rationale:'Followers choose a leader for food, gifts, victories and good leadership. No discovery makes a person swear or leave. Followers who go to war use the household class that the realm already has.' },
      family_herds:{ mode:'none', rationale:'Herding is older than the whole span of the game. A household keeps, breeds, trades and loses animals by its way of life, the market and the weather, and no discovery opens or closes that.' },
      freedom_routes:{ mode:'none', rationale:'A way out of bondage depends on the household’s people, the lord’s Standing, money, service or a promise. No discovery frees a person or holds one back.' },
      patron_ties:{ mode:'none', rationale:'A tie to a former master is a personal bond of Standing, small duties and help. It needs no discovery to begin, continue or end.' },
      event_canonical_reviews:{ mode:'none', rationale:'Event choices review existing canonical transactions. Consent, payment, current authority and each underlying technology gate still belong to the original owner; opening or cancelling a review grants nothing.' },
      state_aware_events:{ mode:'none', rationale:'Events observe existing government, office, recognition, agreement, membership, law, case and story facts. Observation grants no authority or resources; every existing effect retains its own eligibility and technology gates.' },
      enforceable_guild_grants:{ mode:'hard', tech:['guild_charters'], fallback:'Ordinary enterprise ownership, careers and council operating-law proposals remain available without Guild Charters.', rationale:'Paid ruler-issued guild privileges reuse the established Guild Charters gate for new charters. Existing grants, exemptions, revocation, petitions and ordinary court enforcement survive research or ruler changes without a new gate.' },
      episcopal_rent_compositions:{ mode:'none', rationale:'Civil compositions of an existing institutional rent require actual property, living parties, competent temporal jurisdiction and conserved funds. Neither spiritual office nor a discovery supplies title or an unpaid debt.' },
      named_ecclesiastical_discipline:{ mode:'none', rationale:'Named discipline requires recorded conduct, a competent local Christian court, lawful custody and exact private assets. Technology supplies neither guilt nor jurisdiction; existing economic and military gates remain.' },
      synodal_settlement_fee:{ mode:'none', rationale:'The recognized bishop with competent temporal jurisdiction can enact or repeal the see’s settlement fee ceiling using the same local synod. These decisions depend on office and lawful jurisdiction.' },
      targeted_industry_laws:{ mode:'none', rationale:'Local operating permissions, residence, career-guild and existing local-office exemptions and prohibitions are political and economic obligations, independent of discovery. All ordinary household enterprises and their expansions retain their ordinary technology gates.' },
      affected_industry_law_consent:{ mode:'none', rationale:'Affected trading, civic and noble interests deliberate through current seats, territory and consent. Political membership and lawful access require no discovery; enterprise technology gates remain independent.' },
      industry_law_enforcement:{ mode:'none', rationale:'Compliance, relief petitions, evidence challenges, fines and business closure are baseline political and judicial remedies. Current custody, authority and enterprise technology remain with their existing owners.' },
      industry_law_relief:{ mode:'none', rationale:'Temporary exemptions and affected-owner repeal petitions depend on current court competence, declared terms and existing consent, not research.' },
      industry_law_closure:{ mode:'none', rationale:'Closing the named operation is a baseline judicial remedy that retains ownership. Fine payment, enterprise technology and lawful reopening keep their ordinary owners.' },
      industry_law_suspension:{ mode:'none', rationale:'A bounded suspension of the named operation is a baseline judicial remedy, independent of discovery. Existing court competence, physical custody, enterprise permissions and lawful reopening remain authoritative.' },
      expedition_local_passage_policy:{ mode:'none', rationale:'Outside willingness to review local passage is political policy, not a discovery. Actual government consent, original authority, finite capacity and payment remain binding; equipment, supply and physical movement retain their independent gates.' },
      adopted_dynastic_public_treasury:{ mode:'none', rationale:'Preserving an existing public account through ordinary ruler adoption is accounting and identity continuity. Household money stays private; government, military, market and construction gates retain their existing requirements.' },
      expedition_subordinate_formation_authority:{ mode:'none', rationale:'Exact direct-holder authority under an existing sovereign is political jurisdiction. Consent, command, funding, unit and finite resource gates remain authoritative.' },
      expedition_preparation_ration_target:{ mode:'none', rationale:'A finite purchase target uses existing people and current camp and field consumption. Supply technology still changes field use; ordinary unit, authority, funding, stock and carriage gates remain.' },
      existing_person_household_selection:{ mode:'none', rationale:'Selecting one existing person and preserving their genealogy requires no discovery. Ordinary careers, property, public authority, succession and travel retain their own eligibility.' },
      building_institution_binding:{ mode:'none', rationale:'Binding physical works to an existing lawful foundation, incumbent and consenting payer is an authority and occupancy rule rather than a discovery. No institution, property, person or public subsidy is created; optional building technologies remain independent.' },
      local_threat_incidents:{ mode:'none', rationale:'Local intent and incident accounting require living actors, exact physical presence and current scoped authority, not a discovery. Recorded attempts grant no combat result, injury, conversion, property, people or money.' },
      household_temporary_refuge:{ mode:'none', rationale:'Consented temporary shelter needs actual people, current local permission, finite capacity and lawful funding. Care-group release and one separately consented and funded additional term need no discovery. Ordinary custody, journey, public-account and property constraints remain authoritative.' },
      inherited_opening_infrastructure:{ mode:'none', rationale:'Inherited physical assets do not imply current knowledge or permission to reproduce them. The opening declaration validates stable sites and inventory limits; fresh application creates ordinary asset records without construction awards, purchases, new people or institutions. Restore preserves actual property without replay.' },
      construction_group_limits:{ mode:'none', rationale:'Shared physical construction capacity is a county occupancy rule, independent of discovery. Existing assets and repairs retain their ordinary effects and technology requirements.' },
      household_story_decisions:{ mode:'none', rationale:'Household decisions and local news require no discovery. Conversion and journey adapters retain their ordinary eligibility and costs.' },
      household_party_consent:{ mode:'none', rationale:'Named household association, adult consent and actual parent-care permission require no discovery. Association grants no carriage, admission, resources or change of residence; ordinary travel and custody rules remain authoritative.' },
      household_party_journeys:{ mode:'none', rationale:'Consenting named relatives use ordinary temporary journeys, truthful checkpoints, priced return and eligible residence changes without a discovery requirement. Existing road, transport, custody and settlement gates remain authoritative.' },
      water_operational_service:{ mode:'none', rationale:'Conserving water and paying once for finite baseline service require no discovery, including one allocation supplying a declared bundle of existing effect fields. Optional machinery technologies remain separate; storing water alone grants no operating effect.' },
      finite_production_exchange:{ mode:'none', rationale:'Conserved sale, owned transfer and diversion of actually staffed output require no discovery or monetary authority. Individual recipes retain their existing technology requirements.' },
      seasonal_building_commitments:{ mode:'none', rationale:'Local seasonal availability, finite conserved stock lifetime and already paid benefit windows require no discovery. Optional facilities and recipes retain their independent technology gates.' },
      conserved_production_batches:{ mode:'none', rationale:'Finite inventory accounting, paid ordinary work and changing an eligible output choice on a funded batch require no discovery. Optional advanced recipes keep explicit existing technology requirements and reviewed ordinary fallbacks. Batches create no passive building effect, money or people.' },
      household_party_camp_carriage:{ mode:'none', rationale:'Exact consenting companions can request finite civilian camp places from the current host without a discovery requirement. Separate personal admission, real capacity, custody, care and actual migration remain authoritative.' },
      household_party_survivor_recovery:{ mode:'none', rationale:'An already present named survivor can explicitly review a new paid personal recovery road after succession without a discovery requirement. Existing road, transport, custody, care, consent and affordability gates remain authoritative.' },
      site_resource_claims:{ mode:'none', rationale:'Baseline physical capacity, lawful reservation and conserved water storage need no discovery. Facility, transport and advanced operation technologies retain their own gates; a resource claim creates no building, goods or operating benefit.' },
      household_calendar_windows:{ mode:'none', rationale:'Ordinary calendar windows pace household decisions without proving any historical event. Work, travel and political transactions retain their existing eligibility.' },
      thegn_southern_journey:{ mode:'none', rationale:'A dated personal journey to seek ordinary work needs no discovery. Existing route prices, risks, worker eligibility and later residence rules remain authoritative.' },
      soldier_crossing_journey:{ mode:'none', rationale:'Considering a campaign and making an ordinary personal journey needs no discovery. Existing work, route, cost, travel and military-service eligibility remain authoritative.' },
      household_finite_jobs:{ mode:'none', rationale:'Choosing terms for voluntary short work and recovering a reserved fee require no invention. A living local payer, real treasury funds, free action days and the original contract govern every payment.' },
      household_story_expenses:{ mode:'none', rationale:'Buying basic household supplies from the private purse requires no discovery. Each stage charges its reviewed expense once and grants no property or income modifier.' },
      household_story_work:{ mode:'none', rationale:'Choosing and acknowledging ordinary paid vocational work requires no discovery. Existing focus eligibility, daily income and production technology remain authoritative.' },
      household_mobile_service:{ mode:'none', rationale:'Household access to existing camp work and court journeys requires no discovery. Living participants, actual presence, finite food, public funds and ordinary travel gates remain authoritative.' },
      toledo_refuge_journey:{ mode:'none', rationale:'Seeking a temporary northern foothold is an ordinary personal journey. Existing free-status, adulthood, route, cost and later settlement gates apply; no discovery authorizes flight or guarantees safety.' },
      constantinople_foothold_journey:{ mode:'none', rationale:'Seeking a temporary foothold at Nicaea is an ordinary personal journey. Actual routes, free status, funds, residence and local work retain their ordinary gates; no discovery grants reception or family evacuation.' },
      jewish_samaritan_lay_profiles:{ mode:'none', rationale:'Ordinary communal participation and household study do not require a discovery, wealth, land or religious office. Specialist qualification and local recognition remain separate institutional requirements.' },
      faith_catalogue_availability:{ mode:'none', rationale:'Religious identity has dated historical availability and consumer eligibility. Worship, profession and existing communities are baseline social conditions, independent of discovery.' },
      iranian_local_faith_contexts:{ mode:'none', rationale:'Dated court affiliation, local worship and existing legal context are social conditions. Distinguishing learners from fire custodians introduces no discovery requirement or automatic institutional office.' },
      germanic_household_rules:{ mode:'none', rationale:'Ordinary marriage and religious participation are household relationships, independent of discovery. Neutral vocabulary grants no specialist office or advancement.' },
      islamic_community_profiles:{ mode:'none', rationale:'Dated Muslim court and scholarly identities use existing household, legal and religious paths. Community membership and baseline practice do not require an invention; local recognition and historical placement remain separate conditions.' },
      buddhist_household_participation:{ mode:'none', rationale:'Ordinary household relationships and religious participation require no discovery. Study and participant vocabulary create no ordained status, institution or religious advancement.' },
      colonate_tenure:{ mode:'none', rationale:'Land-bound tenancy, estate obligations and paid release are legal and household conditions, independent of research.' },
      colonate_military_release:{ mode:'none', rationale:'Consented military release depends on a living possessor and personal fitness. The ordinary soldier career retains its existing training requirement.' },
      colonate_ordination_release:{ mode:'none', rationale:'Consented church release depends on a living possessor, personal piety and a local bishop. Legal status and worship require no discovery.' },
      colonate_flight:{ mode:'none', rationale:'Escape and pursuit are baseline personal risks. Flight creates no lawful charter and requires no discovery.' },
      period_476_british_region:{ mode:'none', rationale:'British and early settler households use existing livelihood, community, customary-right and local congregation rules. Regional membership and uncertain historical incumbency require no invention.' },
      period_476_northern_region:{ mode:'none', rationale:'Northern and North Sea communities use ordinary local bargains, households and existing sea-crossing rules. Their regional opening is not a research unlock; normal army and travel technology still applies.' },
      period_476_near_east_region:{ mode:'none', rationale:'Roman eastern provinces, Sasanian households and on-map Antioch extend existing county, court and congregation records. Baseline political jurisdiction and worship do not depend on discovery.' },
      historical_opening_households:{ mode:'none', rationale:'Authored living households and scoped starting offices reuse ordinary character and authority rules. Historical identity requires no invention.' },
      private_family_estates:{ mode:'none', rationale:'Inherited private property and evidence of a disputed land demand are baseline household rights. They grant no public command or county jurisdiction.' },
      non_episcopal_congregations:{ mode:'none', rationale:'A local monk or priest can represent a religious congregation and mediate through living church support without a bishopric or discovery prerequisite.' },
      tribute_cession_agreements:{ mode:'none', rationale:'Bilateral territorial cession and tribute require living courts, current direct control, independent consent and treasury funding. Ordinary diplomacy needs no invention.' },
      expedition_records_reviews:{ mode:'none', rationale:'Costless bilateral review of personal assurances or bounded restitution claims depends on exact living parties, current command and a finite opportunity, not discovery. Waiting for the original preparation to form uses the same baseline political review. Acknowledgment creates no enforceable obligation; formation, access, purchases and any lawful transfer retain their ordinary owners and gates.' },
      civilian_evacuation:{ mode:'none', rationale:'Civilian relocation uses conserved population cohorts, safe controlled destinations and the current court authorization. Basic escape and recovery must remain available without research.' },
      negotiated_historical_partition:{ mode:'none', rationale:'A prospective territorial partition depends on actual possession, living named beneficiaries and the consent of the controlling court, recipient and intended liege. Ordinary conquest and unpartitioned rule remain available without research.' },
      dated_holy_war_calls:{ mode:'none', rationale:'Dated and once-only opening calls are institutional opportunities using the existing religious head, authority, hostile objectives, cooldown and coalition rules. Preparation binds the current head and canonical campaign without a discovery requirement. Historical records do not grant territory or unlock an otherwise unavailable capability.' },
      holy_war_protector_causes:{ mode:'none', rationale:'Religious demands, costly submission and resistance are institutional choices. Ordinary military technology still governs hosts; no discovery creates an accusation, religious authority or a settlement right.' },
      mobile_religious_vows:{ mode:'none', rationale:'A voluntary religious commitment binds an existing war mandate, living commander and conserved host to the canonical campaign. Personal admission remains separate. Vow and muster accounting have no credible discovery prerequisite; ordinary unit qualifications, travel, access, supply and consent remain binding.' },
      mobile_captain_loyalty:{ mode:'none', rationale:'A column captain’s loyalty follows shared receipts, victories, defeats, hunger, idleness and how a relief request is answered. Relief reuses the ordinary reassignment, reunion and camp reviews, and departure reuses the ordinary member departure review with its fighter, commitment, access and population checks. No discovery makes a captain loyal or lets one leave.' },
      role_devotion_and_rest:{ mode:'none', rationale:'Prayer, a hunt, a retreat and rest in camp are as old as the game’s whole span. Gentry, rulers, clergy and leaders of a following keep their own versions of the daily devotion and rest by their place in society, and a saved focus passes to the version of the new role. No discovery opens or closes any of them.' },
      command_focus_readiness:{ mode:'none', rationale:'Riding among a following’s hosts steadies them for their next field battle, as leading the host does. The days the leader spends with the hosts at war give the benefit; no discovery grants or blocks it. Unit and fortification technology keep their own effects on battle.' },
      command_focus_council:{ mode:'none', rationale:'A council with the commanders and the heads of the households moves member support, the captains’ loyalty and Standing with the person who issued the commission. These are personal and political ties that no discovery grants or blocks.' },
      command_focus_guard:{ mode:'none', rationale:'Hunting and training with a personal guard is practice in arms that needs no discovery.' },
      period_800_conditional_campaigns:{ mode:'none', rationale:'The Barcelona, Danish coast, Anatolian frontier and Adriatic opportunities reuse living courts and ordinary wars. Historical timing and territorial conditions require no invention; existing army technology still applies.' },
      royal_succession_settlements:{ mode:'none', rationale:'Living family inheritance, adopted player court consent, subordinate regional government and negotiated partition depend on current kin and authority, not discovery. Existing army technology still governs any sibling war.' },
      period_800_diplomatic_agreements:{ mode:'none', rationale:'Court gifts, peace and recognition of an existing imperial title depend on living negotiating parties and their resources, not research.' },
      existing_ruler_starts:{ mode:'none', rationale:'Adopting a living authored ruler and the existing court changes initial identity, not discovery or political eligibility.' },
      ruler_agendas:{ mode:'none', rationale:'Personal political reviews and observation of existing decisions require no invention. Each delegated transaction retains its ordinary consent, jurisdiction, resources and technology requirements.' },
      opening_goals:{ mode:'none', rationale:'Optional personal goals observe ordinary completed work and public decisions without granting rewards. Their underlying transactions retain their existing requirements.' },
      opening_contacts:{ mode:'none', rationale:'Identifying an existing person requires no invention. Ordinary kinship, social access, rank, presence and travel remain authoritative.' },
      household_world_notices:{ mode:'none', rationale:'Observing local campaigns, foundations, grants, family settlements, diplomacy and religious calls needs no invention. Reviewing existing household records is baseline personal agency. Work, travel, service, relief and public payments retain their canonical owners and eligibility.' },
      household_locality_receipts:{ mode:'none', rationale:'Recording a committed local decision and observing it at its actual settlement require no discovery. Exact physical locality, current presence, source facts and expiry remain mandatory; no resource, travel or protection transaction is granted.' },
      western_claim_restoration:{ mode:'none', rationale:'Claimant recognition and restoration reuse living institutional support and ordinary military possession. A baseline political claim has no credible research dependency.' },
      provincial_church_councils:{ mode:'none', rationale:'Gathering living bishops with protected worship and treasury funding is baseline institutional negotiation, independent of discovery. Additional Balkan and Anatolian sees extend the existing living-participant pool without a research gate.' },
      public_ruler_conversion:{ mode:'none', rationale:'Public profession and court allegiance are personal and political decisions. Existing communities, churches, resources and support govern conversion without research.' },
      dated_ruler_conversion:{ mode:'none', rationale:'A court weighs its neighbors, marriages, trade, missionaries, subjects and overlord before it accepts another faith. The dates mark attested contact. No discovery creates or blocks the choice.' },
      gradual_court_conversion:{ mode:'none', rationale:'After a change of official religion, a court replaces its clergy, dues, laws, grants and offices over years. Rulers, subjects, wars and revolts decide the pace. No discovery starts, speeds or blocks it.' },
      court_conversion_lords:{ mode:'none', rationale:'Vassals and settlement lords follow, stay quiet or resist by their religion, people, Standing, strength and traits. Rebellion and a change of lord use the existing rules. No discovery changes the choice.' },
      local_institution_bargains:{ mode:'none', rationale:'Cities and congregations, including the authored Gallic and Iberian seats, bargain over existing courts, protection, provisioning and tax relief. Living counterparties, resources and local consent govern this baseline capability.' },
      episcopal_institution_mediation:{ mode:'none', rationale:'Mediation between existing congregations depends on a living bishop and guaranteed worship, not a researched technique. Regional eastern sees use the same protected-worship and scoped-recognition transaction.' },
      content_period_membership:{ mode:'none', rationale:'Content belongs to authored historical periods and dates. Period membership is not an invention; eligible events, careers, activities, fresh equipment and new unit recruitment retain their existing technology requirements. Owned equipment and materialized offers remain usable, and existing unit compositions remain intact.' },
      religious_head_appointment:{ mode:'none', rationale:'Religious office appointment is an institutional relationship, independent of research.' },
      religious_head_political_incumbent:{ mode:'none', rationale:'Binding an office to an existing recognized political incumbent is an identity and consent relationship, independent of research. Material capabilities retain their existing gates.' },
      religious_head_hereditary:{ mode:'none', rationale:'Hereditary religious office succession follows kinship and eligibility, independent of research.' },
      east_syriac_religious_progression:{ mode:'none', rationale:'East Syriac households use the existing lay, monastic and clerical standing paths. Faith eligibility and personal service require no discovery; ordinary career education requirements remain in force.' },
      optional_system_availability:{ mode:'none', rationale:'Institution membership follows authored campaign, government and faith rules. Availability is not a discovery; enabled institutions retain their existing technology requirements.' },
      live_rules:{ mode:'none', rationale:'Which institutions a person lives under follows their own, their ruler’s or their county’s religion and culture. That is a social matter no discovery grants or blocks. Enabled institutions keep their technology requirements.' },
      period_476_civic_career:{ mode:'none', rationale:'Late antique clerk, curial and decurional work and local judicial appointments depend on living council actors, service, county control and civic recognition. Qualified curiales can earn ordinary records-work income without a discovery or public appointment; learned Administration retains its own entry and examination requirements. Baseline civic work has no credible discovery gate.' },
      period_station_recognition:{ mode:'none', rationale:'Civic means, completed service, effective offices, political support and acclamation determine personal station. Recognition and county investiture are social and political acts, not inventions.' },
      period_tenant_work:{ mode:'none', rationale:'Agricultural tenant work is a baseline livelihood. Selecting this career changes neither legal freedom nor land tenure and requires no discovery.' },
      period_476_clerical_mediation:{ mode:'none', rationale:'Service within a local congregation and mediation between living bishops are social and religious choices. Existing education and faith progression still govern later rank.' },
      period_476_rugian_campaign:{ mode:'none', rationale:'The conditional Danube campaign uses the existing campaign story type, a living Odoacer court at Ravenna and ordinary armies. Frontier politics and conquest require no invention.' },
      period_476_conditional_campaigns:{ mode:'none', rationale:'Registered Frankish, Gothic, Suevic and eastern reconquest opportunities, including Iberian frontier and consolidation campaigns, use living courts, current territory, existing commissions, ordinary armies and settlements. Their political timing and interruption are not inventions.' },
      period_493_alamannic_campaign:{ mode:'none', rationale:'A regional challenge uses surviving courts, current possession and ordinary war. It does not force conversion; existing military technology still applies.' },
      period_493_burgundian_campaign:{ mode:'none', rationale:'Rival surviving courts and current possession constrain this political opportunity. No discovery governs an ordinary frontier war.' },
      period_493_visigothic_campaign:{ mode:'none', rationale:'A capital campaign uses living courts and actual conquest, without a dated death or territorial award. Ordinary military gates remain sufficient.' },
      period_493_sirmium_campaign:{ mode:'none', rationale:'The Sirmium frontier opportunity depends on current Italian and Gepid possession. Baseline territorial conflict needs no separate research prerequisite.' },
      period_493_african_campaign:{ mode:'none', rationale:'The African expedition uses existing armies, transport and supply. Its date window adds no separate gateable military capability.' },
      period_493_italian_campaign:{ mode:'none', rationale:'The Italian opportunity requires an actual eastern African foothold and ordinary conquest. Research cannot replace those territorial conditions.' },
      period_711_crossing:{ mode:'none', rationale:'The crossing uses existing coastal possession, ordinary armies and the registered campaign type. Its political opportunity requires no new discovery; normal army transport and supply rules remain.' },
      campaign_ordinary_admission:{ mode:'none', rationale:'Reviewing a conditional ordinary declaration requires no discovery. Living courts, public authority, consent, current frontier, war laws and ordinary declaration consequences remain binding.' },
      period_634_syrian_front:{ mode:'none', rationale:'A conditional Damascus district objective uses current courts and ordinary war. Political opportunity requires no invention; military technology retains its ordinary role.' },
      period_634_iraqi_front:{ mode:'none', rationale:'A separate Hira district opportunity depends on current control and lawful ordinary declaration. No discovery or Syrian outcome gates this political choice.' },
      period_711_toledo:{ mode:'none', rationale:'Contesting Toledo depends on a surviving coastal foothold, living courts and ordinary war. A capital campaign is a political opportunity, not an invention.' },
      period_711_septimania:{ mode:'none', rationale:'Contesting Narbonne depends on actual Iberian possession and a surviving northeastern Gothic court. Ordinary military and territorial rules remain sufficient.' },
      period_711_gaul:{ mode:'none', rationale:'An Aquitanian campaign depends on actual Septimanian possession, living rulers and ordinary armies. Regional political timing creates no credible research gate.' },
      conditional_polity_foundation:{ mode:'none', rationale:'A surviving local remnant or victorious county uprising can establish a court through actual control, political collapse and local faith support. Baseline independence has no credible discovery prerequisite; ordinary revolt, military and territorial rules remain in force.' },
      period_476_eastern_return:{ mode:'none', rationale:'Zeno returns through living claimants and commanders, a surviving capital and ordinary office recognition. Political defection and baseline restoration need no research gate.' },
      period_476_western_office:{ mode:'none', rationale:'Deposition, survival and restoration observe existing office mandates, civic recognition and actual county control. An imperial office claim grants no land and needs no invention.' },
      period_476_court_escort:{ mode:'none', rationale:'Moving the western court depends on an available route, a live escort and territorial control, not a discovery. Ordinary army path and supply rules remain in force.' },
      period_476_claimant_recognition:{ mode:'none', rationale:'Backing a living imperial claimant or petitioning a sitting ruler is a political choice. The issuer must hold the office and its recognition lapses on succession without research.' },
      period_476_city_settlement:{ mode:'none', rationale:'Civic agreement, church mediation and a reviewed Classis allotment use live authority and existing settlement grant rules. The people and site are already present, so no invention is needed.' },
      authority_appointments:{ mode:'none', rationale:'Ordinary political officeholding and removal depend on an appointer, a holder and a live scope, not research. A contested honor grants no power until confirmed.' },
      local_kin_recognition:{ mode:'none', rationale:'Recognized kin membership and local political assent are baseline relationships. Wealth and research do not purchase eligibility.' },
      elective_crown_nomination:{ mode:'none', rationale:'A free qualified person may be nominated by a living political interest, including before a vacancy when the procedure permits it. Admission and separate designation depend on legal status and relationships, not discovery; ordinary military and material gates remain.' },
      elective_crown_accession:{ mode:'none', rationale:'A declared constituency selects a living qualified sovereign after a lawful vacancy. Political assent and public continuity need no invention.' },
      elective_crown_obligations:{ mode:'none', rationale:'Negotiated service, revenue and reserved decisions depend on assent and actual funds. Payment cannot purchase eligibility or force recognition.' },
      elective_crown_property:{ mode:'none', rationale:'Private inheritance and the continuity of the public treasury are legal ownership boundaries, independent of research.' },
      local_kingship_succession:{ mode:'none', rationale:'Death, adult kin eligibility and living local recognition govern accession. A failed consensus retains local administration without a research gate.' },
      local_kingship_obligations:{ mode:'none', rationale:'Negotiated local levy and revenue duties depend on actual resources, scoped consent and current leadership rather than an invention.' },
      local_kingship_transformation:{ mode:'none', rationale:'A locally recognized ruler may review a change of political form while retaining existing rights, commitments and private property. This is a political transaction.' },
      local_kingship_enrollment:{ mode:'none', rationale:'Inviting a controlled community into a local constituency is ordinary political negotiation. Enrollment creates no tax entitlement and requires separate assent.' },
      local_commoner_standing:{ mode:'none', rationale:'Household work, crafts, religious and military service can establish local social standing without purchasing ancestry, land or public leadership. Baseline livelihoods need no invention.' },
      public_service_appointments:{ mode:'none', rationale:'Public appointments, confirmation, dismissal and personal service careers depend on living authority and qualifications, not discovery.' },
      public_fiscal_assignments:{ mode:'none', rationale:'Source-backed salaries, revenue assignments, assessment, remittance and audits are baseline administration. Existing output, prices and funds remain authoritative.' },
      public_military_obligations:{ mode:'none', rationale:'Funded commissioned service uses actual population, existing hosts, ordinary upkeep and existing equipment gates. Baseline public service has no additional research gate.' },
      public_sovereign_recognition:{ mode:'none', rationale:'Declared eligibility, designation and living political recognition decide accession. Neither appointment nor wealth purchases the sovereign office.' },
      roman_office_petitions:{ mode:'none', rationale:'Scoped civil and military appointments and personal honors use living courts, service qualifications and reviewed fees. No discovery controls baseline access to public service.' },
      imperial_claim_contestation:{ mode:'none', rationale:'Recognition and withdrawal of support for a living imperial claimant require an actual civic, army, church or court mandate. Competing sources and succession are political facts, not inventions.' },
      authority_command_commissions:{ mode:'none', rationale:'Command of an exact host by appointment is baseline military service. It does not grant the commander land, revenue or judicial jurisdiction.' },
      authority_recognition:{ mode:'none', rationale:'Army, imperial, dynastic, civic and church recognition are political relationships with explicit issuer continuity, not researched techniques.' },
      authority_federate_service:{ mode:'none', rationale:'Data-defined service, pay, land promises, recognition, AI renegotiation, renewal and breach are ordinary political commitments. Both current rulers consent and existing military and treasury constraints still apply.' },
      federate_moving_court:{ mode:'none', rationale:'A landless polity carries its existing court with an ordinary host and can seek paid service or land, or contest land through ordinary war. Travel, provisions, living rulers and exact consent constrain baseline migration without a research gate.' },
      federate_claims_settlement:{ mode:'none', rationale:'A consenting land award or a won county is settled through the existing claims engine. The territorial holding and researched government form follow occupation and agreement, not an invention; existing communities and private property remain intact.' },
      authority_customary_rights:{ mode:'none', rationale:'Rights based on tenure, judgment, recognition or possession accrue through social and legal practice rather than an invention.' },
      governing_identity:{ mode:'none', rationale:'An elite culture, faith and legal identity describe existing political rule, independently of community identity or research.' },
      dual_jurisdiction:{ mode:'none', rationale:'Personal law for Roman provincials and successor elites, including the Code of Euric and Basque local custom, and mixed-party jurisdiction with a Roman assessor are baseline court practices governed by the declared legal tradition.' },
      community_tolerance:{ mode:'none', rationale:'Protecting or restricting local worship is a baseline political decision, including recovery from persecution.' },
      community_taxation:{ mode:'none', rationale:'Equal or discriminatory treatment of communities uses existing revenue and Popular support, without advanced fiscal techniques.' },
      community_justice:{ mode:'none', rationale:'Respecting personal law or imposing elite law is baseline judicial policy, with existing custody and evidence requirements.' },
      customary_territorial_claims:{ mode:'none', rationale:'Recovery of effective customary county jurisdiction outside a title hierarchy is ordinary legal and military practice. Existing county war and aggression choices remain available without research.' },
      authority_civic_consent:{ mode:'none', rationale:'Consent to local acts follows political representation and scope without a research gate.' },
      authority_government_forms:{ mode:'none', rationale:'A realm government form identifies whether local civic consent is territorial or delegated. Choosing a form is a political fact rather than a researched technique.' },
      recurring_deed_automation:{ mode:'none', rationale:'Repeating existing immediate deeds is a player interface preference, without a credible research prerequisite. Ordinary rank, age, cost, technology and cooldown requirements still apply to each deed.' },
      settlement_ruin_repair:{ mode:'none', rationale:'Repair restores an existing settlement asset rather than unlocking a new building or fort tier. Rank, direct authority, funding and standing-copy limits still apply; inherited construction knowledge is grandfathered for recovery.' },
      construction_applicability:{ mode:'none', rationale:'Construction date, campaign era, physical county, resident identity and the payer’s national learning tradition are contextual permissions rather than discoveries. Ordinary activities remain available; inherited assets, repair and funded projects retain their existing rules.' },
      opening_landmarks:{ mode:'none', rationale:'A landmark that already stands, or lies in ruins, when a campaign opens is inherited property, not current knowledge. Fresh application adds ordinary records without construction awards, purchases, people or news; building a new copy keeps every landmark rule, and restore never replays the list.' },
      building_landmark:{ mode:'none', rationale:'A landmark’s single county and site, its one copy in the world and its builder’s rank are matters of place and standing, not discovery. Each landmark keeps its own listed technologies; ordinary buildings, repair and existing ruins keep their usual rules.' },
      building_special:{ mode:'none', rationale:'A special building’s unit, pilgrimage, gathering or school effect works only while that building stands and is active, so it rides on the building’s own technology requirement. A unit class keeps its own era and technology rules; buildings without the field, existing journeys, events and education keep their ordinary rules.' },
      building_affinity:{ mode:'none', rationale:'Whether a holder or a county’s residents share a building’s culture or faith is a matter of identity, not discovery. Each building keeps its own technology requirement; buildings without affinity, repair and existing assets keep their ordinary rules.' },
      scheduled_games:{ mode:'none', rationale:'Hosting civic and courtly games, annual intentions and regional capacity require peace, ownership and funding, not an invention.' },
      tournament_circuit_travel:{ mode:'none', rationale:'Targeted repeatable festival journeys are baseline personal travel with a reserved physical return.' },
      regional_open_games:{ mode:'none', rationale:'Martial exercises, archery and wrestling predate formal western tournaments and remain available from 867.' },
      late_antique_games:{ mode:'none', rationale:'Foot, horse and chariot races, wrestling, archery and mock battles rest on long-standing practice. Circus races need a city that keeps a circus, not a discovery.' },
      tournament_sponsorship:{ mode:'none', rationale:'Event-specific backing for a trained commoner is social patronage, not a research unlock or promotion.' },
      festival_livelihoods:{ mode:'none', rationale:'Performance, festival contracts, market trading and patronage reuse existing personal skills and career restrictions.' },
      gathering_programmes:{ mode:'none', rationale:'Feasts, fairs, assemblies, ranked races and wagers, their closing outcomes, circus faction standing and real competitors are forms of an existing gathering, not discoveries. Each programme keeps its own period and technology requirement, and the shipped programmes keep their games and gates unchanged.' },
      abbey_appointments:{ mode:'none', rationale:'Religious elections depend on competence, service and community support, without a research gate.' },
      abbey_foundations:{ mode:'none', rationale:'Founding a religious community is baseline patronage funded by private resources.' },
      abbey_endowments:{ mode:'none', rationale:'Donating owned unpledged property is baseline institutional patronage; property acquisition retains its gates.' },
      abbey_residents:{ mode:'none', rationale:'Temporary education, residence and refuge depend on consent and capacity rather than research.' },
      abbey_estate_management:{ mode:'none', rationale:'Managing institutional rents is ordinary estate administration.' },
      abbey_schooling:{ mode:'none', rationale:'Community teaching depends on the superior and pupils, not sovereign research.' },
      abbey_relief:{ mode:'none', rationale:'Local charitable relief is baseline social and religious play.' },
      abbey_mediation:{ mode:'none', rationale:'Mediating community disputes uses personal diplomacy and resources.' },
      abbey_patronage:{ mode:'none', rationale:'Soliciting support from connected families is baseline political patronage.' },
      abbey_privileges:{ mode:'none', rationale:'Royal protection and papal exemption are negotiated institutional rights.' },
      abbey_succession:{ mode:'none', rationale:'Elective office succession and family nominations are baseline institutional relationships.' },
      household_estate_service:{ mode:'none', rationale:'Serving a local household, maintaining stores and advancing to estate office are baseline personal relationships. Ability, role-specific trait fit, performed work and Standing govern appointment without national research.' },
      household_commercial_service:{ mode:'none', rationale:'Household delivery, purchasing and factor appointments use ordinary local exchange. Personal skills, role-specific trait fit and service govern advancement; existing guild and trade technologies remain separate.' },
      household_military_service:{ mode:'none', rationale:'Household watch and guard appointments are baseline personal service. Martial ability, role-specific trait fit and experience govern advancement without granting an independent army or bypassing equipment and field-command requirements.' },
      household_learned_service:{ mode:'none', rationale:'Tally assistance, household clerical work and private tutoring depend on personal learning, literacy and role-specific trait fit. They confer no professional license and do not bypass the technology requirements of learned careers.' },
      excess_land_grants:{ mode:'none', rationale:'Reserving holdings and reviewing a batch of ordinary county and settlement grants are baseline management shortcuts. Existing hereditary ownership and administrative limits apply without an additional research requirement.' },
      enterprise_batch_upgrades:{ mode:'none', rationale:'Grouping existing enterprise upgrades by settlement or type is a household management shortcut. Each individual upgrade retains its exact authored technology requirement; the batch adds no research prerequisite.' },
      enterprise_staff_exchange:{ mode:'none', rationale:'A voluntary exchange of two family work assignments uses the existing enterprise and worker qualifications without a separate research prerequisite.' },
      descendant_match_age_preferences:{ mode:'none', rationale:'Preferring nearby ages, the same age, strictly younger candidates or the youngest eligible descendant match are ordinary household decisions, without a research dependency. Existing marriage eligibility and accepted pledges remain unchanged.' },
      county_investiture:{ mode:'none', rationale:'Higher rulers can convey directly held non-seat counties through ordinary political investiture. Land, Standing and investiture resources govern eligibility, not technology.' },
      county_recognition:{ mode:'none', rationale:'A vassal can settle disputed county status through superior recognition without research. Investiture resources, diplomacy and cooldowns govern this recovery route.' },
      county_challenges:{ mode:'none', rationale:'County investiture, inherited claims, authorized challenges, rebellion, usurpation and recognition are ordinary political rights. Land, superior consent, military victory and disclosed political costs govern them without a research prerequisite.' },
      settlement_founding:{ mode:'none', rationale:'A funded Gentry household may charter an unused home-county site, and county rulers may found direct settlements in directly ruled counties, without research. Time, existing development capacity, conserved local population and investiture resources govern establishment; administrative technologies retain their separate soft capacity role.' },
      settlement_administration:{ mode:'soft', tech:['professional_bailiffs','royal_chancery'], rationale:'Baseline direct settlement government is available without research. Existing domain-capacity innovations expand both county and settlement capacity; excess holdings retain ownership with separate revenue and levy penalties.' },
      settlement_lordship:{ mode:'none', rationale:'Hereditary settlement ownership, concrete petitions and voluntary grants of personally held baronies under another count (including to free adult kin of Freeholder rank outside the household), military land rewards, explicit revocation and restoration, succession, and identification of the county ruler are baseline political relationships. AI delegation and development use these same rights and existing building gates. Administrative capacity has its separate soft review.' },
      judicial_religious_courts:{ mode:'none', rationale:'A religious court applies its faith legal tradition to existing custody and evidence. Legal authority and the declared procedures govern it without a research dependency.' },
      ruler_arrest:{ mode:'none', rationale:'Local arrest is baseline territorial authority; jurisdiction and physical capture, not research, limit it.' },
      judicial_custody:{ mode:'none', rationale:'Holding and inheriting prisoners is baseline ruler authority with existing escape and release paths.' },
      judicial_release:{ mode:'none', rationale:'Release and pardon are baseline recovery and mercy without a research dependency.' },
      judicial_fines:{ mode:'none', rationale:'Fines and compensation use ordinary coin and existing regional legal forms.' },
      judicial_penance:{ mode:'none', rationale:'Public penance is a personal religious sentence without a technology dependency.' },
      judicial_imprisonment:{ mode:'none', rationale:'Imprisonment requires custody and proportionate cause, not advanced technology.' },
      judicial_exile:{ mode:'none', rationale:'Exile is baseline territorial authority constrained by custody and political consequences.' },
      judicial_forfeiture:{ mode:'none', rationale:'Forfeiture uses existing feudal title authority rather than researched capabilities.' },
      judicial_monastic_exile:{ mode:'none', rationale:'Monastic exile follows a regional institution, not research.' },
      judicial_blinding:{ mode:'none', rationale:'Political mutilation is a regional sentencing form without an advanced technical dependency.' },
      judicial_execution:{ mode:'none', rationale:'Execution and homicide-specific qisas require physical custody and proportionate cause, not technology.' },
      family_personal_names:{ mode:'none', rationale:'Editing the personal name of the protagonist, a spouse, child or grandchild is cosmetic customization and has no research dependency.' },
      war_event_provisions:{ mode:'none', rationale:'Purchased or captured campaign provisions immediately refill an existing field host. Obtaining food is baseline recovery; ordinary local provisioning remains available without research.' },
      concurrent_campaigns:{ mode:'none', rationale:'Independent campaigns share existing troops and logistics; coordinating commitments is baseline military play.' },
      lawful_claim_packages:{ mode:'none', rationale:'Pressing several existing territorial rights is baseline diplomacy; each acquisition method retains its own eligibility.' },
      vassal_war_laws:{ mode:'none', rationale:'Sovereign peace, permission and deliberate defiance are political relationships rather than researched capabilities.' },
      peace_enforcement:{ mode:'none', rationale:'A liege can enforce the peace through ordinary military resources without a technology dependency.' },
      war_white_peace_offers:{ mode:'none', rationale:'Proposing an end without terms is baseline diplomacy. The visible war balance, war length and a refusal cooldown govern acceptance without a research dependency.' },
      war_victory_demands:{ mode:'none', rationale:'Demanding tribute or reparations from a losing enemy uses ordinary treasury transfers. War balance and the enemy treasury govern the terms; conquest still requires every objective.' },
      war_objective_concessions:{ mode:'none', rationale:'A defender may cede the contested objectives to end a war. It is a baseline recovery path with no research prerequisite and transfers only the named objectives.' },
      war_player_submission:{ mode:'none', rationale:'Offering homage to a much stronger victor reuses the existing submission rule as a player choice. Rank, relative strength and standing forts govern eligibility, not technology.' },
      historical_normandy:{ mode:'none', rationale:'Recognizing a Norse territorial foundation is baseline political progression, not a researched capability.' },
      historical_norway:{ mode:'none', rationale:'Recognizing Norwegian unification is baseline political progression, not a researched capability.' },
      historical_england:{ mode:'none', rationale:'Recognizing English unification is baseline political progression, not a researched capability.' },
      historical_sicily:{ mode:'none', rationale:'Recognizing a Sicilian island and mainland crown is baseline political progression, not a researched capability.' },
      local_folk_profiles:{ mode:'none', rationale:'Who lives in a settlement’s households, what they are called and where a neighbor can be met describe a place and its period, not a capability a household researches. Every county keeps the default households and the four default meetings without research.' },
      historical_ambition_contract:{ mode:'none', rationale:'Court life: an ambition’s requirements and rewards are political recognition of what a ruler already holds. A row may require a building, faith or government, and the technology behind those keeps its own gate; no discovery opens the ambition list.' },
      local_commons_uprisings:{
        mode:'none',
        rationale:'Local grievances, armed county revolts, rebel independence, AI responses, and overlord-backed concession, negotiation, or suppression are baseline ruler responsibilities. Recovery remains available without research; a previously demanded privilege retains its approved terms.'
      },
      local_commons_settlements:{
        mode:'none',
        rationale:'A direct holder can negotiate customary relief in their own counties without an overlord or research gate. Local recovery keeps the original demanded privilege available and does not bind other holders.'
      },
      /* ----- Revolts and descent: technology impact reviews -----
         The revolt kind, historical uprising, breakaway profile, descent
         path and captivity profile contracts record their reviews here. */
      revolt_kinds:{
        mode:'none',
        rationale:'A revolt kind describes why and how subjects rise against a holder: their grievance, demands, rebel realm and the answers open to each side. Revolts are consequences of rule, not researched capabilities, so no kind waits on technology; the commons revolt over tax keeps its earlier terms.'
      },
      historical_uprisings:{
        mode:'none',
        rationale:'A dated uprising is a consequence of its place and time that befalls rulers, not a capability anyone chooses. It starts an ordinary revolt, so the baseline responses stay available without research.'
      },
      breakaway_profiles:{
        mode:'none',
        rationale:'How a subject leaves its liege is a consequence of weak rule and local custom. Secession for tribute, a division among kin and a claim on the title need no research, and every government keeps a breakaway rule.'
      },
      descent_paths:{
        mode:'none',
        rationale:'Descent paths describe how a house falls, not a capability it gains: the lapse, submission, attainder, distraint, devastation and loss of all land apply in every era without research, and the clientage, tribute, tax-farm, colonate and exile falls a path names are consequences, not options to unlock.'
      },
      captivity_profiles:{
        mode:'none',
        rationale:'Capture, ransom, release and treatment are what befalls a beaten leader under the captor court’s law, not a capability a household researches. Profiles change the terms only, and a captive without a matching profile keeps the default terms.'
      },
      /* ----- end revolts and descent reviews ----- */
      /* ----- Court life as data: plot kind review ----- */
      plot_kinds:{
        mode:'none',
        rationale:'A hostile plot is a matter of people, money, nerve and opportunity at a court, not of research. Its outcome, severity and limits come from its row, and the eras, places and faiths it belongs to are its own eligibility.'
      },
      /* ----- end court life plot kind review ----- */
      /* ----- Economy as data: typed taxes and levies reviews ----- */
      typed_tax_sources:{ mode:'none', rationale:'How a realm assesses its tax, by land, people, a faith or culture community, trade or tribute, follows its government, culture, faith and era. Every realm keeps its customary revenue, and no discovery grants or ends a tax.' },
      extraordinary_levies:{ mode:'none', rationale:'A ruler may ask for an extraordinary levy with the consent its council or Estates require. Consent, Standing and popular support govern it; no discovery grants or blocks the asking.' },
      /* ----- end typed taxes and levies reviews ----- */
      /* ----- Economy as data: council and Estates vocabulary reviews ----- */
      council_estates_vocabulary:{ mode:'none', rationale:'Who may hold a great office, what a seat grants, how authority drifts, how heavily each bloc counts in the Estates and what a motion or agenda changes follow the government, culture and period of the realm, not a discovery. The customary council and Estates keep their terms in every era, and a period council or assembly opens by date, faith, culture or government alone.' },
      /* ----- end council and Estates vocabulary reviews ----- */
      /* ----- Economy as data: supply traditions reviews ----- */
      supply_traditions:{ mode:'none', rationale:'How a host forages, pastures its horses, raids for food and what its requisitions cost follows its culture, faith, government form and arms, not a discovery. Every host keeps the customary supply, and existing supply technology still reduces consumption and improves loading.' },
      supply_depots:{ mode:'none', rationale:'A depot is a duty of an existing building role: the building keeps its own construction and technology gates, and a depot only refills hosts in range from the finite stock of its county.' },
      supply_trains:{ mode:'none', rationale:'A supply train is a unit class of the supply_train role; any technology or culture it needs is the class’s own requiresTech or culture gate. The role itself grants nothing, and no shipped class has it.' },
      /* ----- end supply traditions reviews ----- */
      /* ----- Economy as data: market profiles review ----- */
      market_profiles:{ mode:'none', rationale:'What a county produces, asks for and suffers follows its land, weather, communities and dated events. Good roles, demand profiles, declared shocks and endowment tables describe those circumstances; no discovery grants or blocks them, and every county keeps its market.' },
      /* ----- end market profiles review ----- */
      /* ----- Local life: technology impact reviews ----- */
      conditional_modifiers:{
        mode:'none',
        rationale:'Conditions of land, climate, season, war, holder identity, communities, development, settlement, date and nearby sites attach and detach their modifiers without research. They describe local circumstances rather than a learned capability, and their population growth and research speed effects stack on the existing rates.'
      },
      /* ----- end local life reviews ----- */
      /* ----- Local life: settlement kinds technology impact review ----- */
      settlement_kinds:{
        mode:'none',
        rationale:'A settlement grows, shrinks and founds new places with its county’s development, wars and devastation, not with a discovery. Village, town and city need no research; a kind that names requiresTech is reached only once the county’s realm knows it, and until then the settlement keeps the kind it has.'
      },
      /* ----- end settlement kinds review ----- */
      equipment_mail_chausses:{
        mode:'hard', tech:['mail_hauberks'],
        fallback:'Turnshoe Boots and Nasal Helm remain available without technology.',
        rationale:'Advanced knightly equipment requires the matching armor technology for new production; existing possessions and materialized offers remain usable.'
      },
      equipment_plate_sabatons:{
        mode:'hard', tech:['plate_armor'],
        fallback:'Turnshoe Boots and Nasal Helm remain available without technology.',
        rationale:'Advanced knightly equipment requires the matching armor technology for new production; existing possessions and materialized offers remain usable.'
      },
      equipment_knightly_bascinet:{
        mode:'hard', tech:['plate_armor'],
        fallback:'Turnshoe Boots and Nasal Helm remain available without technology.',
        rationale:'Advanced knightly equipment requires the matching armor technology for new production; existing possessions and materialized offers remain usable.'
      },
      equipment_knightly_mail:{
        mode:'hard', tech:['mail_hauberks'],
        fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain available.',
        rationale:'New production of knightly mail hauberk requires mail_hauberks; existing objects and opened offers remain usable after knowledge or allegiance changes.'
      },
      equipment_lamellar_cuirass:{
        mode:'hard', tech:['scale_lamellar'],
        fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain available.',
        rationale:'New production of lamellar cuirass requires scale_lamellar; existing objects and opened offers remain usable after knowledge or allegiance changes.'
      },
      equipment_knights_plate:{
        mode:'hard', tech:['plate_armor'],
        fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain available.',
        rationale:'New production of knight’s plate armor requires plate_armor; existing objects and opened offers remain usable after knowledge or allegiance changes.'
      },
      equipment_mail_coif:{
        mode:'hard', tech:['mail_hauberks'],
        fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain available.',
        rationale:'New production of mail coif requires mail_hauberks; existing objects and opened offers remain usable after knowledge or allegiance changes.'
      },
      equipment_knightly_lance:{
        mode:'hard', tech:['cavalry_lances'],
        fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain available.',
        rationale:'New production of knightly lance requires cavalry_lances; existing objects and opened offers remain usable after knowledge or allegiance changes.'
      },
      equipment_steppe_bow:{
        mode:'hard', tech:['composite_bow'],
        fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain available.',
        rationale:'New production of steppe composite bow requires composite_bow; existing objects and opened offers remain usable after knowledge or allegiance changes.'
      },
      equipment_crucible_sword:{
        mode:'hard', tech:['crucible_steel'],
        fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain available.',
        rationale:'New production of crucible-steel sword requires crucible_steel; existing objects and opened offers remain usable after knowledge or allegiance changes.'
      },
      equipment_pattern_welded_sword:{
        mode:'hard', tech:['pattern_welding'],
        fallback:'Padded Jack, Nasal Helm, Ash Spear, Broad Sword, and Round Shield remain available.',
        rationale:'New production of pattern-welded sword requires pattern_welding; existing objects and opened offers remain usable after knowledge or allegiance changes.'
      },

      dynastic_alliance_negotiation:{
        mode:'none',
        rationale:'Close-family marriage diplomacy is baseline social negotiation with no credible research dependency.'
      },
      marriage_discovery:{
        mode:'none',
        rationale:'Browsing known courts does not expand marriage or travel permissions and has no research dependency.'
      },
      matrilineal_marriage:{ mode:'none',
        rationale:'Agreed maternal dynasty membership is a cultural and family custom with no credible technology dependency.' },
      marriage_prospect_culture_persuasion:{ mode:'none',
        rationale:'Inviting a marriage prospect to adopt a culture is baseline personal persuasion, independent of research.' },
      ordinary_war_truces:{
        mode:'none',
        rationale:'Mutual protection after settlement is baseline diplomacy and survives rulers without research.'
      },
      personal_vassal_campaigns:{
        mode:'none',
        rationale:'A personal campaign belongs to its actual opponents independently of their lieges; this is baseline political participation.'
      },
      territorial_recruitment_eligibility:{
        mode:'none',
        rationale:'Recruiting from accessible counties is a core military constraint. Relief restores eligibility without research.'
      },
      ai_dejure_expansion_planning:{
        mode:'none',
        rationale:'AI preference for compact de jure consolidation is baseline world strategy and must not depend on research controlled by those same simulated realms.'
      },
      rank_elevation_investiture:{
        mode:'none',
        rationale:'Recognition, investiture, and sacred legitimacy are core political progression rather than optional capabilities unlocked by sovereign research. Ordinary Gentry recognition requires inherited Freeholder standing from a later generation; ordinary barony petitions and new Gentry charters require inherited Gentry standing. These are family establishment gates, not technology gates.'
      },
      serf_freedom_petition:{
        mode:'none',
        rationale:'A serf asking an existing lord for terms is a baseline social and legal action, not a capability unlocked by sovereign research.'
      },
      recurring_local_event_participants:{
        mode:'none',
        rationale:'Remembering the exact local people involved in customary burdens, village disputes, and testimony is baseline social continuity, not a capability unlocked by sovereign research.'
      },
      persistent_settlement_folk_activities:{
        mode:'none',
        rationale:'Meeting ordinary resident households through daily work, worship, hospitality, and common life is baseline social play, not a capability unlocked by sovereign research.'
      },
      serf_freedom_advocacy:{
        mode:'none',
        rationale:'A known local officer or priest supporting a serf’s petition is a baseline personal and legal relationship, not an advanced capability unlocked by sovereign research.'
      },
      family_freedom_record:{
        mode:'none',
        rationale:'Remembering how a household first became free is family history and presentation, not a technology-gated capability.'
      },
      broad_family_succession:{
        mode:'none',
        rationale:'Choosing a living relative to continue the playable household and house is a baseline family and social decision, not a capability unlocked by sovereign research.'
      },
      // Individual and grouped deeds use the same baseline recovery capability.
      individual_family_manumission:{
        mode:'none',
        rationale:'Redeeming a named bound relative from an existing lord is a baseline personal and legal recovery action, not a capability unlocked by sovereign research.'
      },
      fiscal_crises:{ mode:'none', rationale:'Fiscal hardship and its political consequences are baseline conditions of landed rule.' },
      paid_hereditary_grants:{ mode:'none', rationale:'Selling hereditary land under existing service terms is ordinary patronage and financial recovery.' },
      fiscal_settlements:{ mode:'none', rationale:'Negotiated recovery from unpaid obligations must remain available regardless of research.' },
      negative_household_gold:{
        mode:'none',
        rationale:'Household cash shortfalls are a baseline consequence of losses, commitments, and incurred obligations, not an optional capability or a financial technique unlocked by sovereign research.'
      },
      expanded_pledged_collateral:{
        mode:'none',
        rationale:'Family land and higher-value durable household property expand what can secure the existing pledged-loan contract; this is not a separately gateable capability, while the contract retains its Standardized Coinage requirement.'
      },
      persistent_serf_tenure:{
        mode:'none',
        rationale:'Household tenure, customary service, and awareness of local obligations are baseline social conditions, not capabilities unlocked by sovereign research.'
      },
      regional_serf_tenure:{
        mode:'none',
        rationale:'Formation-time household and home context changes the description of baseline serf work and obligations; it is not an optional capability unlocked by sovereign research.'
      },
      place_and_year_serf_dues:{
        mode:'none',
        rationale:'The people and ground of a home, the household’s own faith and the year decide which old custom binds it. No research opens or closes these dues.'
      },
      house_garrison_workshop_service:{
        mode:'none',
        rationale:'Bound work in a house, at a garrison or in a workshop is as old as the settlements in the game and needs no discovery.'
      },
      yearly_serf_dues_review:{
        mode:'none',
        rationale:'Looking again at a household’s dues after it converts, moves or gets a new lord is ordinary custom, not a capability a realm discovers.'
      },
      serf_tenure_authority_review:{
        mode:'none',
        rationale:'A household responding when its existing local or political authority changes is a baseline social and customary consequence, not a capability unlocked by sovereign research.'
      },
      serf_desperate_measures:{
        mode:'none',
        rationale:'Trespass, poaching, theft, and robbery are baseline survival and resistance choices for a bound household, not capabilities unlocked by sovereign research.'
      },
      serf_harvest_conditions:{
        mode:'none',
        rationale:'The value and damage of a serf household’s ordinary harvest respond to local prices and warfare as baseline economic conditions, not as a capability unlocked by sovereign research.'
      },
      minor_household_standard_reduction:{
        mode:'none',
        rationale:'A child household head or landed ruler giving up an inherited household standard within the floor allowed by their station is a baseline recovery control; no innovation credibly unlocks abandoning an expense.'
      },
      household_shortfall_priority:{
        mode:'none',
        rationale:'A household can plan which expense to surrender first within the existing upkeep, rank and work rules.'
      },
      landed_household_standards:{
        mode:'none',
        rationale:'Ruler households maintaining the same living standards and work outfits as commoner households needs no separate innovation; every purchased level retains its existing authored technology requirement.'
      },
      ruler_household_establishments:{
        mode:'hard',
        tech:[
          'annual_fairs','bills_of_exchange','bureaucratic_offices','census_records',
          'double_entry_bookkeeping','mail_hauberks','martial_drill',
          'paved_causeways','professional_retinues','road_surveys','royal_chancery',
          'scholarly_networks','scriptoria','three_field','universities'
        ],
        fallback:'existing_household_standards',
        rationale:'The existing household catalogue remains available, while each optional ruler-grade living standard and guard, scholarly, or chancery establishment stays visible behind the specific practice needed to establish it and remains grandfathered once purchased.'
      },
      enterprise_child_labor:{
        mode:'none',
        rationale:'A child already old enough for their chosen apprenticeship may contribute half an adult staffing position to a family enterprise. This is ordinary household labor rather than an advanced capability controlled by national research; enterprise and upgrade requirements keep their authored technology gates.'
      },
      formative_education_stories:{
        mode:'none',
        rationale:'Each educated childâ€™s paced formative household decision is baseline family activity; the existing technology requirements on optional schools and masters remain unchanged.'
      },
      household_tuition_priority:{
        mode:'none',
        rationale:'Choosing whose existing tuition is considered first is ordinary household budgeting. Every school and personal master keeps its own requirements and seasonal fee.'
      },
      enterprise_hired_labor:{
        mode:'none',
        rationale:'Hiring a qualified local worker for an owned household enterprise is a baseline labor contract with recurring pay, not an advanced capability unlocked by national research. Work & Enterprises therefore remains available at every adult station, while individual enterprise requirements keep their authored technology gates.'
      },
      enterprise_upgrades:{
        mode:'hard',
        tech:[
          'annual_fairs','bills_of_exchange','double_entry_bookkeeping','dry_docks',
          'heavy_plough','improved_furnaces','improved_husbandry','letters_of_credit',
          'powered_mills','sternpost_rudder','three_field'
        ],
        fallback:'baseline_enterprise',
        rationale:'Each optional expansion represents a specific advanced practice or organization, remains visible with its exact requirement, preserves the working baseline enterprise, and grandfathers completed levels.'
      },
      county_population_demographics:{
        mode:'soft',
        tech:[
          'crop_rotation','manuring','irrigation_channels','seed_selection',
          'heavy_plough','open_field_system','three_field','water_meadows',
          'improved_husbandry','legume_rotation','herbals','hospitals',
          'medical_canons','road_surveys','paved_causeways'
        ],
        rationale:'Demographic capacity, attraction, and crisis resilience improve with agricultural, medical, and transport innovations, while baseline population functions without them.'
      },
      settlement_dynamic_rents:{
        mode:'soft',
        tech:[
          'undershot_watermill','urban_markets','harbor_works','stone_bridgebuilding',
          'standardized_coinage','tax_assessment','exchequer_accounts','scutage',
          'heavy_plough','three_field'
        ],
        rationale:'Baseline land rents and settlement values function universally, while agricultural innovations expand demographic carrying capacity, commerce tech unlocks advanced settlement buildings, and fiscal tech scales realm taxation.'
      },
      earned_starting_stations:{
        mode:'none',
        rationale:'Starting-station unlocks are browser-profile recognition of ranks earned in earlier lives, outside the simulated world; no historical innovation credibly governs them.'
      },
      estates_scutage:{
        mode:'hard', tech:['scutage'], fallback:'customary_service',
        rationale:'Advanced cash substitution for customary military service.'
      },
      estates_demographic_material_interests:{
        mode:'none',
        rationale:'Ruler age and territorial economic power refine baseline bloc interests; individual Estates motions retain their existing technology gates.'
      },
      formal_market_charters:{
        mode:'hard', tech:['urban_markets','authenticated_seals'],
        fallback:'ordinary_markets_and_toll_disputes',
        rationale:'Every source of a protected market charter requires both an urban market practice and an authenticated public seal.'
      },
      formal_confirmation_of_custom:{
        mode:'hard', tech:['customary_law'], fallback:'ordinary_custom_and_aid_redress',
        rationale:'Written confirmation is distinct from unwritten local custom and ordinary fiscal redress.'
      },
      consent_of_estates:{
        mode:'hard', tech:['representative_estates'], fallback:'ordinary_estates_motions',
        rationale:'Permanent assembly consent is an advanced representative rule, not a prerequisite for an Estates session.'
      },
      confirmation_of_great_offices:{
        mode:'hard', tech:['representative_estates'], fallback:'appointed_royal_council',
        rationale:'Confirmation votes formalize offices that otherwise remain crown appointments.'
      },
      direct_vassal_charter_of_liberties:{
        mode:'hard', tech:['customary_law','authenticated_seals'],
        fallback:'other_service_charters',
        rationale:'A durable liberties charter requires recorded law and an authenticated seal.'
      },
      family_land_grants:{
        mode:'none',
        rationale:'Enfeoffing an adult relative, adding demesne counties to an existing direct vassal, and recognizing a completed duchy at ducal rank are baseline dynastic and feudal patronage rather than advanced capabilities; optional service charters retain their own authored technology requirements.'
      },
      royal_religious_tolerance_policy:{
        mode:'none',
        rationale:'Tolerance and persecution are social and confessional prerogatives of the crown; no innovation credibly unlocks or improves proclaiming them.'
      },
      royal_settlement_policy:{
        mode:'none',
        rationale:'Closing or inviting settlement is a royal proclamation exercised through existing county modifiers, migration draw, and development; the baseline needs no research and no credible dependency belongs here.'
      },
      tournament_jousting:{
        mode:'hard', tech:['cavalry_lances'], fallback:'melee_attendance_patronage_or_wagers',
        rationale:'Formal couched-lance competition requires the venue sovereign to know cavalry_lances. Accepted entries are grandfathered; melee, open games and social attendance remain available.'
      },
      guild_smith_path:{
        mode:'none',
        rationale:'Smith is the baseline Craft guild path and inherits the Craft career’s existing ironworking requirement.'
      },
      guild_weaver_path:{
        mode:'hard', tech:['horizontal_loom'], fallback:'smith_or_cooper_guild_path',
        rationale:'A permanent weaving specialty depends on the horizontal loom while other Craft paths remain available.'
      },
      guild_cooper_path:{
        mode:'hard', tech:['cooperage'], fallback:'smith_or_weaver_guild_path',
        rationale:'A permanent cooperage specialty depends on its barrel-making practice while other Craft paths remain available.'
      },
      guild_broker_path:{
        mode:'none',
        rationale:'Broker is the baseline Trade guild path and inherits the Trade career’s public weights-and-measures requirement.'
      },
      guild_caravan_factor_path:{
        mode:'hard', tech:['trade_houses'], fallback:'broker_or_maritime_guild_path',
        rationale:'A permanent caravan-factor specialty depends on organized trade houses while other Trade paths remain available.'
      },
      guild_maritime_factor_path:{
        mode:'hard', tech:['coastal_piloting'], fallback:'broker_or_caravan_guild_path',
        rationale:'A maritime-factor specialty depends on coastal piloting without tying the path to one culture’s ship type.'
      },
      bounded_market_auctions:{
        mode:'none',
        rationale:'Immediate household bidding is broad market play; individual lot families keep their own requirements.'
      },
      county_community_identity:{
        mode:'none',
        rationale:'Choosing and preserving local culture-faith communities through ordinary demographic change is baseline identity, not a capability enabled by research.'
      },
      county_community_conversion:{
        mode:'none',
        rationale:'County-wide and settlement-specific communal conversion, assimilation, migration, event outcomes, and ruler sponsorship are baseline territorial and social processes throughout the period, not capabilities unlocked by sovereign research.'
      },
      local_marriage_prospect_identity:{
        mode:'none',
        rationale:'Drawing courtship prospects from live local culture-faith communities is baseline social behavior with no credible technology dependency.'
      },
      descendant_betrothal_replacement:{
        mode:'none',
        rationale:'Arranging a managed descendant’s pledge from birth or revising it later is baseline household and social authority, not a capability created by research.'
      },
      collateral_family_matches:{
        mode:'none',
        rationale:'Arranging or revising an unmarried niece or nephew\u2019s ordinary match is baseline family authority. It retains marriage, faith, close-kin, captivity and payment checks without expanding household work, education or royal-court authority.'
      },
      betrothal_release:{
        mode:'none',
        rationale:'Ending a living mutual pledge under the household’s authority is baseline family and social agency, not a capability created by research.'
      },
      player_initiated_royal_family_matches:{
        mode:'none',
        rationale:'Negotiating a pledge from birth between a managed descendant and an accessible royal family is baseline dynastic diplomacy, not a capability created by research.'
      },
      auction_item_lots:{
        mode:'none',
        rationale:'Item auctions add no blanket innovation; historical military lots inherit their own production technologies while existing fine and famed goods remain available.'
      },
      auction_enterprise_lots:{
        mode:'none',
        rationale:'Enterprise lots inherit the selected enterprise’s existing technology requirement instead of adding an auction-wide gate.'
      },
      auction_title_rights:{
        mode:'hard', tech:['notarial_contracts'], fallback:'fabricate_claim_or_use_existing_war_rights',
        rationale:'Selling a county title right requires durable notarial transfer, while ordinary claims and other auction lots remain available.'
      },
      fort_construction:{
        mode:'hard', tech:['ringworks'], fallback:'unfortified_settlement',
        rationale:'A route-blocking local strongpoint requires the earth-and-timber ringwork tradition; ordinary settlements remain available without one.'
      },
      towered_stronghold_upgrade:{
        mode:'hard', tech:['castle_towers'], fallback:'ringwork',
        rationale:'Flanking towers create a separately stronger obstacle while an existing ringwork remains fully usable.'
      },
      stone_castle_upgrade:{
        mode:'hard', tech:['stone_castles'], fallback:'towered_stronghold',
        rationale:'Masonry fortification is an advanced upgrade; the previous towered stronghold remains active during and after any technology loss.'
      },
      concentric_fortress_upgrade:{
        mode:'hard', tech:['concentric_defenses','fortified_gates'],
        fallback:'stone_castle',
        rationale:'The final independently gateable tier requires both layered defenses and advanced gates while the stone castle remains the fallback.'
      },
      rare_auction_invitations:{
        mode:'none',
        rationale:'The rare invitation is an alternate route into the same cooldown-controlled auction, not a separate advanced market institution.'
      },
      county_goods_markets:{
        mode:'soft', tech:['urban_markets','trade_houses'],
        rationale:'Ordinary local exchange is universal; established markets and trade houses improve distribution capacity without blocking access.'
      },
      item_shop:{
        mode:'soft', tech:['urban_markets'],
        rationale:'The town and city gear stall is available without research; established urban markets widen its seasonal stock and shift its quality upward.'
      },
      item_production_places:{
        mode:'none',
        rationale:'Where an item is made depends on the county, its people, the date and the realm that holds it, not on one discovery. Each item keeps its own technology requirements, plain everyday gear stays available everywhere, and owned equipment and open offers remain usable.'
      },
      item_trade_reach:{
        mode:'soft', tech:['urban_markets','trade_houses'],
        rationale:'Town and city shops receive goods from nearby counties without research. Permanent urban markets and distant trade houses let them draw on makers farther away.'
      },
      travel_market_shopping:{
        mode:'none',
        rationale:'Visiting a town or city market during a destination stay needs no discovery. The stall it opens keeps the item shop’s own technology interaction.'
      },
      regional_treasures:{
        mode:'none',
        rationale:'A named object turns up where it belongs, not where a discovery puts it. Cities inside its region offer it without research, any requirement of the item itself still applies, and an owned treasure stays usable and sellable everywhere.'
      },
      equipment_cloak_gloves_slots:{
        mode:'none',
        rationale:'Wearing a cloak or a pair of gloves in their own equipment slots needs no discovery. The two slots gate nothing; each cloak or glove keeps its own technology requirements through the existing item fields, and owned gear stays usable.'
      },
      buying_journeys:{
        mode:'none',
        rationale:'Learning where goods are made and traveling to buy them needs no discovery. An item’s own requirements still decide which counties make it, and household transport keeps its ordinary effect on the road.'
      },
      legendary_artifacts:{
        mode:'none',
        rationale:'Faith- and culture-gated legendary objects draw on myth and religious provenance; no technology credibly unlocks or improves them.'
      },
      artifact_quests:{
        mode:'none',
        rationale:'Songs and travelers carry a legend to distant households without any discovery. Distance alone makes such a rumor rarer, and household transport keeps its ordinary effect on the road.'
      },
      commodity_ventures:{
        mode:'none',
        rationale:'Selecting a commodity expands the existing venture and does not create a separately advanced form of exchange.'
      },
      chartered_trade_corridors:{
        mode:'hard', tech:['guild_charters'], fallback:'ordinary_commodity_ventures',
        rationale:'Exclusive route protection depends on formal guild charters while ordinary commodity ventures remain visible and available.'
      },
      trade_venture_return_cargo:{
        // The same review covers smaller stakes below the configured presets.
        mode:'none',
        rationale:'Baseline return cargo is an ordinary merchant commodity purchase at destination markets available to any accompanied trade traveler.'
      },
      soldier_command_assignments:{
        mode:'none',
        rationale:'Scouting, rearguard, and peacetime drill stories extend the existing Soldiering career, which already inherits its own spear-and-drill technology requirement; leading a small party needs no separate innovation.'
      },
      physician_practice_stories:{
        mode:'none',
        rationale:'Outbreaks, bedside calls, and the Book of Remedies ride the existing Medicine career and Physician specialty, which carry their own Herbals and Physicians gates; the stories add no separately gateable capability.'
      },
      learned_master_works:{
        mode:'none',
        rationale:'The Star Tables and commissioned treatises are reachable only through master specialties that already carry Scriptoria and Astrolabe gates; the durable works themselves add no new research dependency.'
      },
      mercenary_contracts:{
        mode:'none',
        rationale:'A sustained paid-service contract with a warring realm is personal military service extended over seasons; no innovation credibly unlocks or improves selling a sword.'
      },
      adventuring_expeditions:{
        mode:'none',
        rationale:'Foreign expeditions reuse ordinary travel, whose transport standards already carry the technology interaction; seeing foreign lands needs no separate research gate.'
      },
      commoner_frontier_settlement:{
        mode:'none',
        rationale:'Withdrawing into an empty wasteland and proving a homestead is a core recovery and life-path choice for freeholders and gentry; it rides ordinary travel, holdings, and the shared wasteland materialization, and no innovation credibly unlocks walking onto empty land.'
      },
      scenic_settlement_protection:{
        mode:'none',
        rationale:'Protecting a broad scenic representation from county conversion is a world-authoring boundary, independent of discoveries. Ordinary settlement, travel and holdings retain their existing gates.'
      },
      gentry_freehold_expansion:{
        mode:'none',
        rationale:'Continuing to buy ordinary family plots after declaring a manor or taking landed rank extends baseline private property accumulation; no innovation credibly gates buying land already offered in the home county. All free ranks retain the same prices, settlement caps, yields and inheritance.'
      },
      court_office_mandates:{
        mode:'none',
        rationale:'Personal delegation, favor, court accounts, dismissal and recognition govern court service. Ordinary military, financial, qualification and public succession requirements remain authoritative.'
      },
      building_university:{
        mode:'hard', tech:['universities'], fallback:'library',
        rationale:'Corporate university centers require organized universities knowledge; ordinary libraries remain available.'
      },
      building_cathedral:{
        mode:'hard', tech:['ribbed_vaulting'], fallback:'temple',
        rationale:'Monumental Gothic cathedrals and great mosques require ribbed vaulting; ordinary great temples remain available.'
      },
      building_guildhall:{
        mode:'hard', tech:['guild_charters'], fallback:'market',
        rationale:'Civic guildhalls require formal guild charters; ordinary markets remain available.'
      },
      building_arsenal:{
        mode:'hard', tech:['dry_docks'], fallback:'harbor',
        rationale:'Naval arsenals require dry dock engineering; ordinary harbors remain available.'
      },
      building_foundry:{
        mode:'hard', tech:['blast_furnace'], fallback:'barracks',
        rationale:'Foundry works require blast furnace technology; ordinary barracks and smiths remain available.'
      },
      building_windmill:{
        mode:'soft', tech:['windmill'],
        rationale:'Windmills expand mechanical milling to ridge and plain settlements while watermills remain available.'
      },
      building_hospital:{
        mode:'soft', tech:['hospitals'],
        rationale:'Endowed hospital buildings expand crisis and epidemic protection.'
      },
      building_exchange:{
        mode:'hard', tech:['bills_of_exchange'], fallback:'market',
        rationale:'Merchant exchanges require bills of exchange and international credit; ordinary markets remain available.'
      },
      late_medieval_warfare_gear:{
        mode:'soft', tech:['plate_armor','gunpowder_artillery'],
        rationale:'Plate harness and early bombards enhance battlefield shock and siege capability without replacing the unit taxonomy.'
      },
      late_medieval_crafts_commerce:{
        mode:'soft', tech:['spinning_wheel','marine_insurance','deep_shaft_mining'],
        rationale:'Spinning wheels, marine insurance, and deep mining improve productivity and risk management across late-game economies.'
      },
      overseas_raiding:{
        mode:'hard', tech:['longships'], fallback:'coastal_and_border_raiding',
        rationale:'For cultures without an established long-range seafaring tradition, trans-oceanic and upriver inland raiding requires specialized clinker longships; baseline coastal and overland border reaving remains available with basic transport.'
      },
      mounted_raiding:{
        mode:'soft', tech:['mounted_archery','cavalry_lances'],
        rationale:'Cavalry innovations expand overland raiding range, speed, and carry capacity.'
      },
      raiding_navigation:{
        mode:'soft', tech:['celestial_navigation','naval_logbooks','mariners_compass'],
        rationale:'Navigational arts extend maximum raid range across sea zones and reduce expedition hazards.'
      },
      raiding_party_scale:{
        mode:'soft', tech:['shield_walls','martial_drill','professional_retinues','logistics_magazines'],
        rationale:'Martial and logistics innovations improve raiding host discipline against garrisons and increase plunder capacity.'
      },
      faith_conversion:{
        mode:'none',
        rationale:'Deliberate conversion of self, household, or realm to another faith is a personal and political act; rulers and households converted throughout the period regardless of literacy or legal innovations, so no technology credibly gates or improves it.'
      },
      culture_adoption:{
        mode:'none',
        rationale:'Adopting another people’s language and customs is a personal and social act with no credible technology dependency; courts and households assimilated long before any researched practice.'
      },
      doctrine_reform:{
        mode:'none',
        rationale:'Reinterpreting religious law or cultural custom is a personal and communal act with no credible technology dependency; the new branch still has to spread through ordinary settlement conversion before territorial benefits take root.'
      },
      doctrine_communal_worship:{
        mode:'none', rationale:'Communal worship provides personal seasonal piety through an established social practice with no technology dependency.'
      },
      doctrine_organized_alms:{
        mode:'none', rationale:'Seasonal almsgiving exchanges affordable coin for popular goodwill without requiring an advanced institution or technology.'
      },
      doctrine_craft_mentorship:{
        mode:'none', rationale:'Sharing practical craft knowledge improves individual household wages without unlocking new production methods or replacing their technology gates.'
      },
      doctrine_mutual_care:{
        mode:'none', rationale:'Informal communal nursing provides modest household protection independently of professional medicine and its existing technology benefits.'
      },
      field_supply_attrition:{
        mode:'soft', tech:['pack_saddles','wheeled_carts','logistics_magazines'],
        rationale:'All field hosts automatically buy local provisions toward a reserve target and consume carried supplies when local food is unavailable. Pack, cart, and magazine innovations reduce consumption and improve loading; basic provisioning and its preferences remain available without research.'
      },
      regional_army_resupply:{
        mode:'none',
        rationale:'Stationary hosts may buy finite food from safe overland markets within two county connections in their sovereign realm. Regional recovery is baseline access; existing supply technology still improves consumption and loading.'
      },
      county_muster_selection:{
        mode:'none',
        rationale:'Calling a chosen share of existing county muster rolls, including remaining troops while hosts are fielded, and choosing an eligible rally county is basic command and budgeting. Existing hosts and replacement ranks count toward the target. Recruitment, technology, rearm and returned-veteran limits still determine available troops; full musters remain available.'
      },
      forced_army_provisions:{
        mode:'none',
        rationale:'Taking finite local food without payment is basic emergency coercion. It costs county support and direct-ruler Standing, retains stock and loading limits, and requires no research. Paid local and regional provisioning remains available.'
      },
      army_requisition:{
        mode:'none',
        rationale:'Automatic requisition in enemy counties is baseline warfare. Existing fort tiers protect stores and limit extraction until occupied; no new technology gates forced provisioning.'
      },
      public_distributions:{
        mode:'none',
        rationale:'Voluntary public distributions are baseline local governance for landed rulers. Player and AI use the same payment and temporary county-support rules without a research prerequisite.'
      },
      ai_realm_treasury:{
        mode:'none',
        rationale:'Persistent ruler accounts, territorial receipts, expense reserves, affordable levy defense and financial recovery are baseline accounting. Existing technology gates remain on buildings and military classes being funded.'
      },
      army_producer_receipts:{
        mode:'none',
        rationale:'Local producers selling food to marching hosts and losing goods to requisition are baseline market activity. Physical output and technology bonuses remain separate from cash receipts.'
      },
      terrain_combat_modifiers:{
        mode:'none',
        rationale:'Terrain battle factors, home-ground defense, and march costs apply to every host in every age; no credible period technology gates reading the ground, so no dependency is invented.'
      },
      new_unit_classes:{
        mode:'hard',
        tech:['crossbows','infantry_polearms','cataphract_armor'],
        fallback:'baseline_five_unit_classes',
        rationale:'Crossbow, pike, and cataphract companies join the muster only after their named innovations; every realm fields the baseline levy, archer, cavalry, retinue, and mercenary classes without them, and hosts already fielded keep their composition after any technology loss.'
      },
      culture_unit_classes:{
        mode:'none',
        rationale:'Horse-archer, huscarl, and camel-rider companies gate on the mustering population’s culture and local adoption rather than research; no period technology credibly blocks a people’s traditional arm, so no dependency is invented.'
      },
      war_justification_selection:{
        mode:'none',
        rationale:'Choosing among legal bases the ruler already holds is core declaration judgment; the rights retain their existing eligibility, and no technology credibly governs selecting which valid claim to press.'
      },
      host_splitting_encirclement:{
        mode:'none',
        rationale:'Splitting and merging field hosts, and the destruction of a host shattered while cut off, are core play available from the baseline; no credible period technology gates dividing an army or reading whether a road home remains, so no dependency is invented.'
      },
      unit_attack_defense_roles:{
        mode:'none',
        rationale:'Attack and defense values are intrinsic doctrine of each unit class in core battle resolution, available to every realm from the baseline; no period technology credibly blocks a class fighting differently on the attack than on the defense, so no dependency is invented.'
      },
      data_defined_deeds:{
        mode:'none',
        rationale:'The bounded mod-authoring facility, including its reviewed resource-choice picker, is not an in-world capability and has no credible technology dependency; individual declarative deeds and choices may retain their own explicit technology requirements.'
      },
      data_defined_focuses:{
        mode:'none',
        rationale:'The bounded mod-authoring facility, including explicit deterministic fallback selection, is not an in-world capability and has no credible technology dependency; individual declarative focuses may retain their own explicit technology requirements.'
      },
      declared_royal_succession:{
        mode:'none',
        rationale:'Authored starting kin is content. Selecting a declared succession policy is constrained by ancestry, survival and eligibility, with no credible technology prerequisite.'
      },
      professional_replacement_cohorts:{
        mode:'none',
        rationale:'Re-drilling slain professionals at a reinforcement premium is core war play owned by the realm; the unit classes themselves already carry their technology gates, so a second gate on replacing them would double-lock the same content.'
      },
      minor_ruler_limits:{
        mode:'none',
        rationale:'A ruler under 16 cannot start a war or levy an extra tax. The limit is the ruler’s age, and no discovery shortens or removes it.'
      }
    }
  };

  var TRADITIONS = [
    'latin','byzantine','islamic','persianate','slavic','nordic',
    'steppe','baltic_finnic','caucasian','northeast_african'
  ];
  var OFFSETS = {
    latin:20, byzantine:0, islamic:0, persianate:10, slavic:35,
    nordic:40, steppe:30, baltic_finnic:55, caucasian:25,
    northeast_african:35
  };
  var DOMAIN_SOURCE = {
    agriculture:['ASTILL','WHITE'],
    crafts:['GIES','SINGER'],
    commerce:['LOPEZ','SPUFFORD'],
    learning:['GRANT','LINDBERG'],
    governance:['BLOCH','BERMAN'],
    warfare:['DEVRIES','BACHRACH'],
    seafaring:['UNGER','PRYOR']
  };

  function spread(attestedFrom, emergence, widespread, leaders) {
    var adoption = {
      default:[
        Math.max(attestedFrom, emergence),
        Math.max(attestedFrom, widespread)
      ]
    };
    leaders = leaders || [];
    for (var i = 0; i < TRADITIONS.length; i++) {
      var id = TRADITIONS[i];
      var offset = OFFSETS[id] || 0;
      if (leaders.indexOf(id) >= 0) offset -= 70;
      var start = Math.max(attestedFrom, emergence + offset);
      adoption[id] = [start, Math.max(start, widespread + offset)];
    }
    return adoption;
  }

  function add(id, name, icon, domain, attested, adoption, req, desc, options) {
    options = options || {};
    var from = attested[0];
    var cost = options.cost;
    if (cost === undefined) {
      /* Completing the national catalogue should span several generations even
         for a wealthy realm that patronizes scholars continuously. Foundations
         stay cheapest, but every era contributes to the long campaign's pace. */
      cost = from < 476 ? 20 : from < 800 ? 50 :
        from < 1000 ? 100 : from < 1150 ? 150 : 200;
    }
    var def = {
      name:name,
      icon:icon,
      domain:domain,
      cost:cost,
      req:req ? (Array.isArray(req) ? req.slice() : [req]) : [],
      history:{
        attested:[attested[0],attested[1]],
        adoption:spread(attested[0], adoption[0], adoption[1], options.leaders)
      },
      desc:desc,
      confidence:options.confidence || 'high',
      sources:(options.sources || DOMAIN_SOURCE[domain]).slice(),
      unlocks:(options.unlocks || ['practice:' + id]).slice(),
      capabilities:(options.capabilities || []).slice(),
      fx:options.fx || {}
    };
    if (options.reqAny) def.reqAny = options.reqAny.slice();
    if (options.cultures) def.cultures = options.cultures.slice();
    if (options.notCultures) def.notCultures = options.notCultures.slice();
    FBDATA.tech[id] = def;
  }

  FBDATA.tech = {};

  /* Agriculture and animal power — 26. */
  add('scratch_plough','Scratch Plough','🌱','agriculture',[-1000,400],[-500,250],[],
    'A light plough opens dry soils without turning a deep furrow.',
    { leaders:TRADITIONS, unlocks:['practice:light_tillage','career:farmer','enterprise:field_strip'] });
  add('ard_plough','Ard Plough','🌾','agriculture',[-500,500],[500,720],['scratch_plough'],
    'A framed ard gives draft animals a steadier cut through cultivated ground.',
    { leaders:TRADITIONS, unlocks:['practice:ard_tillage'], fx:{ tax:0.005 } });
  add('crop_rotation','Two-Course Rotation','🌿','agriculture',[-400,600],[-100,400],['scratch_plough'],
    'Alternating crop and fallow protects exhausted soil.',
    { leaders:TRADITIONS, unlocks:['practice:crop_rotation'], fx:{ tax:0.005, populationCapacity:0.01 } });
  add('fallowing','Managed Fallow','🌱','agriculture',[-500,500],[-150,350],[],
    'Grazed fallow returns manure and fertility to worked land.',
    { leaders:TRADITIONS, unlocks:['practice:managed_fallow'], fx:{ tax:0.005 } });
  add('manuring','Systematic Manuring','🐂','agriculture',[-300,600],[500,720],['fallowing'],
    'Dung is gathered and spread where its fertility is most useful.',
    { leaders:TRADITIONS, unlocks:['practice:manuring'], fx:{ tax:0.005, populationCapacity:0.01 } });
  add('irrigation_channels','Irrigation Channels','💧','agriculture',[-1000,600],[-500,350],[],
    'Maintained channels carry water beyond the riverbank.',
    { leaders:['islamic','persianate','byzantine','northeast_african'], unlocks:['practice:irrigation'], fx:{ tax:0.005, populationCapacity:0.02 } });
  add('olive_press','Lever Oil Press','🏺','agriculture',[-500,500],[500,680],[],
    'Lever and screw presses extract more oil from each harvest.',
    { leaders:['byzantine','islamic','latin','northeast_african'], unlocks:['enterprise:press_business'] });
  add('wine_press','Screw Wine Press','🍇','agriculture',[-200,500],[500,680],[],
    'A screw press applies steady force to grapes and fruit.',
    { leaders:['latin','byzantine','caucasian'], unlocks:['practice:wine_pressing'] });
  add('iron_sickles','Iron Harvest Blades','🌾','agriculture',[-400,500],[-100,400],[],
    'Durable iron sickles shorten the dangerous work of harvest.',
    { leaders:TRADITIONS, unlocks:['practice:iron_harvest_tools'] });
  add('ox_yokes','Improved Ox Yokes','🐂','agriculture',[-500,500],[-100,400],[],
    'Well-fitted yokes let teams pull without choking or galling.',
    { leaders:TRADITIONS, unlocks:['practice:ox_teams'], fx:{ tax:0.005 } });
  add('water_lifting_devices','Water-Lifting Devices','💧','agriculture',[-300,700],[520,760],['irrigation_channels'],
    'Wheels and bucket chains raise water to higher fields.',
    { leaders:['islamic','persianate','byzantine','northeast_african'], unlocks:['practice:water_lifting'] });
  add('terrace_farming','Terrace Farming','⛰','agriculture',[-500,700],[520,780],[],
    'Stone-faced terraces hold soil and water on steep slopes.',
    { leaders:['byzantine','caucasian','islamic','northeast_african'], unlocks:['practice:terracing'] });
  add('seed_selection','Seed Selection','🌱','agriculture',[500,900],[600,850],['crop_rotation'],
    'Households reserve seed from the healthiest and most reliable plants.',
    { leaders:['byzantine','islamic','persianate'], unlocks:['practice:seed_selection'], fx:{ tax:0.01, populationCapacity:0.02 } });
  add('haymaking','Stored Hay','🌿','agriculture',[550,900],[650,900],['iron_sickles'],
    'Cut and dried grass carries more animals through winter.',
    { leaders:['latin','slavic','nordic'], unlocks:['practice:haymaking'], fx:{ levy:0.01 } });
  add('heavy_plough','Heavy Plough','🌾','agriculture',[650,900],[760,1030],['ard_plough','iron_sickles'],
    'Iron shares and mouldboards turn the wet, deep clays of northern fields.',
    { leaders:['slavic','latin','nordic'], unlocks:['practice:heavy_tillage'], fx:{ tax:0.025, populationCapacity:0.02 } });
  add('open_field_system','Open-Field Organization','🧺','agriculture',[650,1000],[800,1080],['crop_rotation','heavy_plough'],
    'Scattered strips and common decisions coordinate ploughing and pasture.',
    { leaders:['latin','slavic'], unlocks:['practice:open_fields'], fx:{ tax:0.015, populationCapacity:0.02 } });
  add('horse_collar','Horse Collar','🐴','agriculture',[600,1000],[800,1080],['ox_yokes'],
    'A rigid collar lets a horse pull hard without pressure on its throat.',
    { leaders:['steppe','byzantine','latin'], unlocks:['rule:horse_draft'], fx:{ movement:0.02 } });
  add('three_field','Three-Field Rotation','🌱','agriculture',[750,1100],[900,1180],['crop_rotation','open_field_system'],
    'Winter crop, spring crop, and fallow distribute labor and risk.',
    { leaders:['latin','byzantine'], unlocks:['practice:three_field'], fx:{ tax:0.025, devCap:1, populationCapacity:0.03 } });
  add('water_meadows','Managed Water Meadows','💧','agriculture',[900,1200],[1010,1240],['irrigation_channels','haymaking'],
    'Controlled winter flooding brings early grass and heavier hay.',
    { leaders:['latin','byzantine'], unlocks:['practice:water_meadows'], fx:{ tax:0.015, populationCapacity:0.02 } });
  add('improved_husbandry','Improved Husbandry','🐂','agriculture',[900,1250],[1040,1280],['haymaking','seed_selection'],
    'Deliberate feeding, culling, and breeding make herds more dependable.',
    { leaders:['latin','byzantine','islamic'], unlocks:['practice:husbandry'], fx:{ tax:0.015, populationCapacity:0.02 } });
  add('selective_stockbreeding','Selective Stockbreeding','🐑','agriculture',[1050,1300],[1160,1340],['improved_husbandry'],
    'Breeders keep lines for wool, milk, traction, or hardiness.',
    { leaders:['latin','islamic'], unlocks:['practice:selective_breeding'], fx:{ tax:0.015 } });
  add('legume_rotation','Legume Rotation','🌿','agriculture',[950,1250],[1080,1300],['three_field'],
    'Beans and peas restore soil while feeding people and animals.',
    { leaders:['islamic','byzantine','latin'], unlocks:['practice:legume_rotation'], fx:{ tax:0.015, populationCapacity:0.02 } });
  add('grafting_manuals','Grafting Manuals','🌳','agriculture',[850,1200],[980,1240],['seed_selection'],
    'Written grafting practice preserves valued fruit varieties.',
    { leaders:['islamic','byzantine','persianate'], unlocks:['practice:grafting'] });
  add('dovecotes','Dovecotes','🕊','agriculture',[850,1200],[980,1230],['improved_husbandry'],
    'Managed pigeon houses provide meat and concentrated manure.',
    { leaders:['islamic','latin','byzantine'], unlocks:['practice:dovecotes'] });
  add('rabbit_warrens','Managed Warrens','🐇','agriculture',[1050,1300],[1160,1340],['improved_husbandry'],
    'Enclosed warrens turn introduced rabbits into a controlled resource.',
    { leaders:['latin'], unlocks:['practice:warrens'], confidence:'medium', sources:['ASTILL','HOFFMANN'] });
  add('marling','Marling','⛏','agriculture',[1050,1300],[1160,1340],['heavy_plough','manuring'],
    'Mineral-rich earth is dug and spread to improve tired fields.',
    { leaders:['latin'], unlocks:['practice:marling'], fx:{ tax:0.015 } });

  /* Crafts, materials, and industry — 30. */
  add('bloomery_iron','Bloomery Ironworking','⚒','crafts',[-1000,500],[-500,300],[],
    'Charcoal-fired bloomeries produce workable iron from local ores.',
    { leaders:TRADITIONS, unlocks:['practice:ironworking','career:craftsman'] });
  add('lime_mortar','Lime Mortar','🧱','crafts',[-700,500],[-300,350],[],
    'Burned lime binds rubble and dressed stone into lasting walls.',
    { leaders:TRADITIONS, unlocks:['practice:masonry','building:temple'] });
  add('wheel_thrown_pottery','Wheel-Thrown Pottery','🏺','crafts',[-1000,500],[-500,300],[],
    'The potter’s wheel makes vessels quickly and to regular shapes.',
    { leaders:TRADITIONS, unlocks:['practice:pottery'] });
  add('glassblowing','Glassblowing','🧪','crafts',[-100,500],[500,650],[],
    'Inflated glass permits thin vessels, lamps, and window pieces.',
    { leaders:['byzantine','islamic','northeast_african'], unlocks:['practice:glasswork'], fx:{ trade:0.005 } });
  add('tanning','Vegetable Tanning','🐂','crafts',[-500,500],[-100,350],[],
    'Bark liquors turn hides into durable leather.',
    { leaders:TRADITIONS, unlocks:['practice:tanning'] });
  add('spindle_whorl','Spindle and Distaff','🧶','crafts',[-1000,500],[-500,250],[],
    'Portable spinning tools turn prepared fiber into consistent thread.',
    { leaders:TRADITIONS, unlocks:['practice:spinning'], fx:{ trade:0.005 } });
  add('warp_weighted_loom','Warp-Weighted Loom','🧵','crafts',[-800,600],[500,700],['spindle_whorl'],
    'Weighted warp threads keep broad cloth under even tension.',
    { leaders:TRADITIONS, unlocks:['practice:weaving'] });
  add('cooperage','Cooperage','🛢','crafts',[-300,500],[-50,400],[],
    'Hooped wooden vessels store and move liquids, grain, and salted food.',
    { leaders:TRADITIONS, unlocks:['practice:cooperage'] });
  add('quern_stones','Rotary Querns','⚙','crafts',[-500,500],[480,620],[],
    'Rotary stones grind grain more steadily than saddle querns.',
    { leaders:TRADITIONS, unlocks:['practice:rotary_grinding'], fx:{ tax:0.005 } });
  add('lost_wax_casting','Lost-Wax Casting','🔔','crafts',[-1000,600],[500,720],[],
    'Disposable wax models permit complex cast metal forms.',
    { leaders:TRADITIONS, unlocks:['practice:lost_wax_casting'], fx:{ costs:{ build:-0.01 } } });
  add('pattern_welding','Pattern-Welded Blades','🗡','crafts',[200,800],[450,760],['bloomery_iron'],
    'Twisted iron and steel bars combine toughness with a hard edge.',
    { leaders:['nordic','latin','slavic'], unlocks:['rule:pattern_welded_arms'] });
  add('crucible_steel','Crucible Steel','⚒','crafts',[300,900],[550,880],['bloomery_iron'],
    'Sealed crucibles produce exceptionally homogeneous high-carbon steel.',
    { leaders:['persianate','islamic','steppe'], unlocks:['rule:crucible_arms'], confidence:'medium', sources:['SINGER','FEUERBACH'] });
  add('horizontal_loom','Horizontal Loom','🧵','crafts',[500,900],[650,900],['warp_weighted_loom'],
    'A horizontal frame suits finer cloth and specialized workshop labor.',
    { leaders:['byzantine','islamic','latin'], unlocks:['practice:horizontal_weaving','enterprise:workshop_business'] });
  add('water_power','Water-Power Gearing','⚙','crafts',[100,700],[400,760],['quern_stones'],
    'Shafts and gears turn flowing water into useful rotary motion.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:water_power'], fx:{ costs:{ enterprise:-0.01 } } });
  add('undershot_watermill','Undershot Watermill','⚙','crafts',[100,700],[450,780],['water_power'],
    'A current striking low paddles drives millstones without a steep fall.',
    { leaders:['byzantine','latin','islamic'], unlocks:['building:mill'] });
  add('overshot_waterwheel','Overshot Waterwheel','⚙','crafts',[500,1000],[720,1020],['water_power'],
    'Water delivered above the wheel uses its weight as well as its speed.',
    { leaders:['islamic','byzantine','latin'], unlocks:['rule:overshot_power'], fx:{ costs:{ build:-0.025 } } });
  add('trip_hammer','Water-Powered Trip Hammer','🔨','crafts',[700,1100],[850,1110],['overshot_waterwheel','bloomery_iron'],
    'Cam-driven hammers deliver repeated heavy blows in forge and fullery.',
    { leaders:['islamic','byzantine','latin'], unlocks:['rule:trip_hammers'], fx:{ costs:{ enterprise:-0.025 } } });
  add('paper_making','Papermaking','📄','crafts',[650,950],[760,1010],[],
    'Pulped fibers formed in molds provide a cheaper writing surface.',
    { leaders:['islamic','persianate'], unlocks:['rule:paper_supply'], fx:{ research:0.1 }, sources:['BLOOM','SINGER'] });
  add('distillation','Alembic Distillation','⚗','crafts',[700,1050],[820,1080],['glassblowing'],
    'Controlled heating and condensation separate volatile substances.',
    { leaders:['islamic','persianate','byzantine'], unlocks:['practice:distillation'], fx:{ health:0.002 }, sources:['PORMANN','SINGER'] });
  add('soap_boiling','Hard Soap Boiling','🧼','crafts',[600,1000],[760,1020],['olive_press'],
    'Measured alkali and fats produce soap suited to trade and workshops.',
    { leaders:['islamic','byzantine','latin'], unlocks:['practice:soap_boiling'] });
  add('glazed_pottery','Glazed Pottery','🏺','crafts',[600,1050],[760,1080],['wheel_thrown_pottery','glassblowing'],
    'Vitrified glazes seal pottery and carry durable color.',
    { leaders:['islamic','persianate','byzantine'], unlocks:['practice:glazed_pottery'] });
  add('improved_furnaces','Improved Furnace Draft','🔥','crafts',[800,1150],[940,1170],['bloomery_iron'],
    'Taller stacks and stronger draft sustain hotter, more regular fires.',
    { leaders:['islamic','persianate','latin'], unlocks:['rule:high_heat_furnaces'] });
  add('bell_casting','Large Bell Casting','🔔','crafts',[750,1100],[900,1120],['lost_wax_casting','improved_furnaces'],
    'Purpose-built pits and molds allow great bronze bells to be cast.',
    { leaders:['latin','byzantine'], unlocks:['practice:large_bronze_casting'], fx:{ costs:{ build:-0.01 } } });
  add('stone_sawing','Water-Powered Stone Sawing','⚒','crafts',[600,1100],[820,1120],['water_power','lime_mortar'],
    'Reciprocating saws driven by water cut stone for major works.',
    { leaders:['byzantine','islamic'], unlocks:['rule:powered_stonework'], fx:{ costs:{ build:-0.025 } } });
  add('fulling_mill','Fulling Mill','🧵','crafts',[950,1200],[1050,1230],['trip_hammer','horizontal_loom'],
    'Water-driven stocks scour and thicken wool cloth at workshop scale.',
    { leaders:['latin','islamic'], unlocks:['rule:fulling_mill'], fx:{ trade:0.015 } });
  add('windmill','Post Windmill','🌬','crafts',[850,1200],[1030,1240],['water_power'],
    'A rotating mill body turns sails toward the wind.',
    { leaders:['persianate','islamic','latin'], unlocks:['rule:wind_power','building:windmill'], fx:{ costs:{ enterprise:-0.015 } }, confidence:'medium', sources:['GIES','HILL'] });
  add('powered_mills','Powered Mills','⚙','crafts',[700,1200],[980,1240],['overshot_waterwheel'],
    'Specialized gearing applies water and wind power beyond grain grinding.',
    { leaders:['islamic','byzantine','latin'], reqAny:['trip_hammer','windmill'], unlocks:['rule:powered_industry'], fx:{ costs:{ build:-0.04, enterprise:-0.04 }, devCap:1 } });
  add('treadle_loom','Treadle Loom','🧵','crafts',[1000,1250],[1120,1280],['horizontal_loom'],
    'Foot treadles free both hands and speed the control of complex sheds.',
    { leaders:['islamic','byzantine','latin'], unlocks:['rule:treadle_weaving'], fx:{ trade:0.015 } });
  add('blast_furnace','Early Blast Furnace','🔥','crafts',[1150,1350],[1260,1400],['improved_furnaces','water_power'],
    'Water-powered bellows sustain temperatures that produce liquid iron.',
    { leaders:['latin'], unlocks:['rule:cast_iron','building:foundry'], fx:{ costs:{ build:-0.01, training:-0.02 } }, confidence:'medium', sources:['SINGER','GIES'] });
  add('mechanical_clock','Mechanical Escapement','🕰','crafts',[1270,1330],[1300,1420],['bell_casting','improved_furnaces'],
    'Weight-driven mechanisms divide motion into regular measured beats.',
    { leaders:['latin'], unlocks:['rule:mechanical_timekeeping'], fx:{ research:0.25 }, confidence:'medium', sources:['CIPOLLA','LANDES'] });
  add('ribbed_vaulting','Ribbed Vaulting','🏛','crafts',[1080,1350],[1150,1350],['lime_mortar','geometry'],
    'Skeletal stone ribs concentrate vault loads, enabling taller walls and expansive stained glass.',
    { leaders:['latin','byzantine'], unlocks:['building:cathedral','rule:monumental_masonry'], fx:{ devCap:1, costs:{ build:-0.025 } }, sources:['GIES','SINGER'] });
  add('spinning_wheel','Spinning Wheel','🧶','crafts',[1000,1350],[1150,1350],['spindle_whorl','horizontal_loom'],
    'Continuous belt-driven spindles multiply yarn output for weaving workshops.',
    { leaders:['islamic','persianate','latin'], unlocks:['rule:spun_yarn_trade'], fx:{ trade:0.02, costs:{ enterprise:-0.02 } }, sources:['SINGER','GIES'] });
  add('deep_shaft_mining','Deep-Shaft Mining','⛏','crafts',[1100,1400],[1200,1400],['bloomery_iron','water_power'],
    'Timber-shored shafts, windlasses, and gravity drainage adits open deeper ore veins.',
    { leaders:['latin','persianate'], unlocks:['rule:deep_mining'], fx:{ tax:0.015, trade:0.01 }, sources:['GIES','SINGER'] });

  /* Commerce, transport, and infrastructure — 24. */
  add('road_surveys','Surveyed Roads','🛣','commerce',[-500,500],[500,720],[],
    'Measured grades, drainage, and chosen alignments make roads durable.',
    { leaders:TRADITIONS, unlocks:['rule:surveyed_roads'], fx:{ movement:0.005, migrationAttraction:0.5 } });
  add('stone_bridgebuilding','Stone Bridgebuilding','🌉','commerce',[-500,600],[520,760],['lime_mortar'],
    'Masonry piers and arches carry roads over dangerous crossings.',
    { leaders:TRADITIONS, unlocks:['building:bridge'] });
  add('standardized_coinage','Standardized Coinage','💰','commerce',[-600,500],[-150,350],[],
    'Recognizable weights and types let coined metal circulate beyond one market.',
    { leaders:TRADITIONS, unlocks:['rule:coinage'] });
  add('weights_measures','Public Weights and Measures','⚖','commerce',[-500,500],[-100,350],[],
    'Public standards make bargains and dues easier to compare.',
    { leaders:TRADITIONS, unlocks:['rule:weights_measures','career:merchant'] });
  add('market_tolls','Regulated Market Tolls','🏪','commerce',[-300,600],[500,700],['weights_measures'],
    'Known tolls and protected market days regularize local exchange.',
    { leaders:TRADITIONS, unlocks:['rule:regulated_tolls'], fx:{ tax:0.005 } });
  add('pack_saddles','Pack Saddles','🐴','commerce',[-500,600],[-100,400],[],
    'Balanced frames let animals carry bulky loads over poor roads.',
    { leaders:TRADITIONS, unlocks:['rule:pack_transport'], fx:{ supply:0.05 } });
  add('wheeled_carts','Iron-Tired Carts','⚙','commerce',[-500,600],[500,700],['bloomery_iron'],
    'Iron fittings and durable wheels extend the useful life of carts.',
    { leaders:TRADITIONS, unlocks:['rule:wheeled_transport'], fx:{ supply:0.05 } });
  add('warehouses','Warehouses','🏚','commerce',[-300,600],[500,720],['cooperage'],
    'Dedicated stores gather goods safely between harvest, voyage, and sale.',
    { leaders:TRADITIONS, unlocks:['rule:warehousing','building:granary'] });
  add('river_landings','Improved River Landings','🛶','commerce',[500,900],[650,900],['warehouses'],
    'Quays, ramps, and storeyards connect river traffic to inland roads.',
    { leaders:['byzantine','islamic','slavic','latin'], unlocks:['rule:river_trade'], fx:{ trade:0.01 } });
  add('caravanserais','Caravanserais','🐫','commerce',[500,950],[650,930],['pack_saddles','warehouses'],
    'Walled roadside inns protect merchants, animals, and cargo.',
    { leaders:['persianate','islamic','caucasian'], unlocks:['rule:caravan_network'], fx:{ trade:0.015 } });
  add('urban_markets','Permanent Urban Markets','🏪','commerce',[600,1000],[760,1010],['market_tolls','warehouses'],
    'Permanent stalls and oversight concentrate exchange in growing towns.',
    { leaders:['islamic','byzantine','latin'], unlocks:['enterprise:market_stall_business','building:market'], capabilities:['permanent_markets'], fx:{ tax:0.01 } });
  add('merchant_guilds','Merchant Guilds','🤝','commerce',[750,1100],[880,1120],['urban_markets'],
    'Sworn merchant associations defend privileges and enforce trust.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:merchant_guilds'], fx:{ trade:0.015 } });
  add('annual_fairs','Chartered Annual Fairs','🎪','commerce',[850,1150],[980,1170],['merchant_guilds'],
    'Protected fairs draw distant traders on a predictable calendar.',
    { leaders:['latin','islamic'], unlocks:['rule:annual_fairs'], fx:{ trade:0.015 } });
  add('commercial_arithmetic','Commercial Arithmetic','➗','commerce',[800,1100],[930,1130],['weights_measures','arithmetic'],
    'Practical calculation makes shares, exchange, and compound obligations manageable.',
    { leaders:['islamic','persianate','byzantine'], unlocks:['rule:commercial_arithmetic'], fx:{ finance:0.02 } });
  add('notarial_contracts','Notarial Contracts','✒','commerce',[800,1150],[950,1170],['diplomatic_correspondence','market_tolls'],
    'Authenticated written instruments let bargains outlive their witnesses.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:notarial_contracts'], fx:{ finance:0.02 } });
  add('sea_loans','Maritime Loans','⚓','commerce',[750,1150],[930,1180],['notarial_contracts','warehouses'],
    'Risk-priced loans finance voyages whose loss may cancel repayment.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:maritime_credit'], fx:{ finance:0.02 } });
  add('letters_of_credit','Letters of Credit','📨','commerce',[900,1200],[1040,1220],['notarial_contracts','merchant_guilds'],
    'Trusted correspondents settle obligations without moving every coin.',
    { leaders:['islamic','persianate','latin'], unlocks:['rule:letters_of_credit'], fx:{ finance:0.02 } });
  add('bills_of_exchange','Bills of Exchange','📃','commerce',[1100,1300],[1200,1330],['letters_of_credit','commercial_arithmetic'],
    'Transferable paper combines payment, exchange, and short-term credit.',
    { leaders:['latin','islamic'], unlocks:['rule:bills_of_exchange','building:exchange'], fx:{ finance:0.025 } });
  add('marine_insurance','Marine Insurance','📜','commerce',[1250,1450],[1300,1450],['sea_loans','notarial_contracts'],
    'Underwritten policies separate sea hazard risk from loan capital and merchant voyages.',
    { leaders:['latin','islamic'], unlocks:['rule:marine_insurance'], fx:{ finance:0.025 }, sources:['SPUFFORD','LOPEZ'] });
  add('mint_assay','Mint Assaying','💰','commerce',[800,1150],[940,1170],['standardized_coinage','weights_measures'],
    'Touchstones, balances, and cupellation test the fineness of coin.',
    { leaders:['islamic','byzantine','latin'], unlocks:['rule:mint_assay'], capabilities:['assayed_coinage'], fx:{ finance:0.015 } });
  add('paved_causeways','Paved Causeways','🛣','commerce',[850,1200],[1010,1230],['road_surveys','stone_bridgebuilding'],
    'Raised and drained roadbeds keep important routes usable in wet seasons.',
    { leaders:['byzantine','latin','islamic'], unlocks:['rule:paved_routes'], fx:{ movement:0.025, migrationAttraction:1.0 } });
  add('postal_relays','Mounted Relay Posts','📯','commerce',[700,1150],[900,1170],['pack_saddles','road_surveys'],
    'Fresh mounts and prepared stations carry official news rapidly.',
    { leaders:['steppe','persianate','islamic','byzantine'], unlocks:['rule:relay_posts'], fx:{ movement:0.02 } });
  add('toll_exemptions','Negotiated Toll Exemptions','📜','commerce',[950,1250],[1080,1280],['merchant_guilds','annual_fairs'],
    'Corporate privileges reduce repeated charges along established routes.',
    { leaders:['latin','byzantine','islamic'], unlocks:['rule:toll_exemptions'], fx:{ trade:0.02 } });
  add('trade_houses','Distant Trade Houses','🏛','commerce',[950,1250],[1090,1290],['letters_of_credit','merchant_guilds'],
    'Resident agents and permanent stores support business far from home.',
    { leaders:['islamic','byzantine','latin'], unlocks:['enterprise:trade_house_business','rule:trade_partnerships'], fx:{ trade:0.02 } });
  add('double_entry_bookkeeping','Double-Entry Bookkeeping','📒','commerce',[1250,1400],[1320,1450],['bills_of_exchange','commercial_arithmetic'],
    'Paired debit and credit entries expose errors across complex accounts.',
    { leaders:['latin'], unlocks:['rule:double_entry'], fx:{ finance:0.02 }, confidence:'medium', sources:['SPUFFORD','DE_ROOVER'] });

  /* Learning, medicine, and natural knowledge — 25. */
  add('manuscript_codex','Manuscript Codex','📕','learning',[100,500],[250,430],[],
    'Bound leaves permit indexing, annotation, and compact libraries.',
    { leaders:TRADITIONS, unlocks:['practice:codex_books','career:monk','career:scholar','schooling:charity'] });
  add('parchment_making','Parchment Making','📜','learning',[-200,500],[480,650],[],
    'Prepared skins provide a durable surface for books and records.',
    { leaders:TRADITIONS, unlocks:['practice:parchment'] });
  add('classical_grammar','Classical Grammar','✒','learning',[-500,600],[-100,430],[],
    'Formal grammar preserves learned languages across generations.',
    { leaders:TRADITIONS, unlocks:['practice:learned_literacy'], fx:{ education:0.005 } });
  add('arithmetic','Written Arithmetic','➗','learning',[-500,600],[-100,430],[],
    'Written procedures make calculation teachable and repeatable.',
    { leaders:TRADITIONS, unlocks:['practice:arithmetic','schooling:merchant'] });
  add('geometry','Practical Geometry','📐','learning',[-500,600],[500,700],['arithmetic'],
    'Rules of measure guide surveyors, builders, and astronomers.',
    { leaders:TRADITIONS, unlocks:['practice:geometry'], fx:{ research:0.1 } });
  add('herbals','Materia Medica','🌿','learning',[-400,600],[-50,430],[],
    'Catalogues of substances preserve recipes and warnings for healers.',
    { leaders:TRADITIONS, unlocks:['practice:herbal_medicine','career:physician'], fx:{ health:0.001, populationCrisisProtection:0.01 } });
  add('surgical_instruments','Surgical Instruments','🩺','learning',[-300,600],[520,740],['bloomery_iron'],
    'Purpose-made probes, knives, forceps, and cauteries support manual treatment.',
    { leaders:TRADITIONS, unlocks:['practice:surgery'] });
  add('astronomical_observation','Astronomical Observation','🌙','learning',[-500,600],[500,720],['geometry'],
    'Long observation links the movements of the sky to calendars and seasons.',
    { leaders:TRADITIONS, unlocks:['practice:astronomy'], fx:{ research:0.1 } });
  add('scriptoria',{ default:'Scriptoria', muslim:'Paper Workshops' },'📜','learning',[500,850],[570,850],['manuscript_codex'],
    'Organized copying communities preserve and multiply difficult texts.',
    { leaders:['byzantine','latin','islamic'], unlocks:['rule:scriptoria'], fx:{ research:0.25 } });
  add('translation_schools','Translation Schools','🌐','learning',[650,1050],[760,1070],['classical_grammar','scriptoria'],
    'Teams working across languages move knowledge between learned traditions.',
    { leaders:['islamic','persianate','byzantine'], unlocks:['rule:translations'], fx:{ research:0.25 } });
  add('paper_scholarship','Paper Scholarship','📄','learning',[750,1050],[830,1080],['paper_making','scriptoria'],
    'Abundant paper makes correspondence, drafts, and working libraries cheaper.',
    { leaders:['islamic','persianate'], unlocks:['building:library'], fx:{ research:0.25 } });
  add('algebra','Algebraic Methods','➗','learning',[800,1100],[850,1100],['arithmetic','translation_schools'],
    'General procedures solve classes of numerical and geometric problems.',
    { leaders:['islamic','persianate'], unlocks:['rule:algebra'], fx:{ research:0.15 }, sources:['GRANT','RASHED'] });
  add('astrolabe','Planispheric Astrolabe','🧭','learning',[600,1000],[760,1030],['geometry','astronomical_observation'],
    'A portable model of the sky answers problems of time, latitude, and observation.',
    { leaders:['islamic','byzantine','persianate'], unlocks:['rule:astrolabe'], fx:{ research:0.15 } });
  add('hospitals','Endowed Hospitals','🏥','learning',[650,1100],[800,1120],['herbals'],
    'Endowed institutions gather wards, practitioners, medicines, and teaching.',
    { leaders:['byzantine','islamic','persianate'], unlocks:['rule:hospitals','building:hospital'], fx:{ health:0.002, populationCrisisProtection:0.03 } });
  add('physicians','Court Physicians','🌿','learning',[700,1100],[850,1130],['herbals','scriptoria'],
    'Rulers retain learned practitioners for diagnosis, regimen, and treatment.',
    { leaders:['islamic','persianate','byzantine'], unlocks:['rule:court_physicians'], fx:{ health:0.003 } });
  add('medical_canons','Medical Canons','📚','learning',[850,1150],[980,1170],['translation_schools','physicians'],
    'Large synthetic medical works organize theory, substances, and practice.',
    { leaders:['islamic','persianate'], unlocks:['rule:medical_canons'], fx:{ health:0.003, populationCrisisProtection:0.02 }, sources:['PORMANN','GRANT'] });
  add('optics','Geometrical Optics','🔍','learning',[900,1200],[1020,1220],['geometry','translation_schools'],
    'Experiment and geometry explain reflection, refraction, and vision.',
    { leaders:['islamic','persianate'], unlocks:['rule:optics'], fx:{ research:0.15 }, sources:['LINDBERG','GRANT'] });
  add('scholarly_networks','Scholarly Networks','🤝','learning',[750,1150],[930,1160],['scriptoria'],
    'Correspondence, travel, and patronage connect learned communities across realms.',
    { leaders:['islamic','byzantine','latin'], unlocks:['research_slot:2','schooling:master'], capabilities:['parallel_research'], fx:{ research:0.25 } });
  add('universities',{ default:'Universities', muslim:'Madrasas and Colleges' },'🎓','learning',[1000,1250],[1100,1270],['scholarly_networks','paper_scholarship'],
    'Corporate schools secure teachers, curricula, privileges, and durable communities.',
    { leaders:['islamic','latin'], unlocks:['research_slot:3','building:university'], capabilities:['parallel_research'], fx:{ research:0.35, education:0.03 }, sources:['RASHDALL','MAKDISI'] });
  add('scholastic_method','Scholastic Method','❓','learning',[1050,1250],[1150,1280],['universities','translation_schools'],
    'Ordered questions and disputation expose contradictions and sharpen argument.',
    { leaders:['latin','islamic'], unlocks:['rule:scholastic_method'], fx:{ research:0.2, education:0.02 } });
  add('legal_studies','Professional Legal Studies','⚖','learning',[1000,1250],[1120,1280],['universities','written_law'],
    'Specialized teachers train practitioners to interpret large bodies of law.',
    { leaders:['latin','byzantine','islamic'], unlocks:['rule:legal_studies'], fx:{ education:0.015 } });
  add('anatomy_texts','Illustrated Anatomy Texts','📖','learning',[1050,1300],[1180,1320],['medical_canons','paper_scholarship'],
    'Organized anatomical descriptions guide teaching and surgical memory.',
    { leaders:['islamic','persianate','latin'], unlocks:['rule:anatomy_texts'], fx:{ health:0.002 } });
  add('pharmacology','Compound Pharmacology','⚗','learning',[950,1250],[1080,1280],['medical_canons','distillation'],
    'Measured compounds and formularies expand the practiced materia medica.',
    { leaders:['islamic','persianate','byzantine'], unlocks:['rule:compound_medicines'], fx:{ health:0.002 } });
  add('zero_numeral','Positional Zero','0️⃣','learning',[600,1100],[820,1130],['arithmetic'],
    'A positional zero makes long calculation compact and systematic.',
    { leaders:['persianate','islamic'], unlocks:['rule:positional_numerals'], fx:{ finance:0.015 }, sources:['IFRA','RASHED'] });
  add('experimental_natural_philosophy','Experimental Natural Philosophy','🔬','learning',[1150,1350],[1260,1380],['optics','scholastic_method'],
    'Deliberate trials join reasoned argument to repeatable observation.',
    { leaders:['islamic','latin'], unlocks:['rule:experimental_inquiry'], fx:{ research:0.25 }, confidence:'medium', sources:['LINDBERG','GRANT'] });

  /* Governance, law, and institutions — 25. */
  add('written_law','Written Law Codes','⚖','governance',[-600,600],[-100,430],[],
    'Promulgated texts make some rules portable beyond a judge’s memory.',
    { leaders:TRADITIONS, unlocks:['practice:written_law'], fx:{ tax:0.005 } });
  add('census_records','Census Records','📋','governance',[-500,600],[500,700],['written_law'],
    'Enumerations connect households and land to public obligations.',
    { leaders:TRADITIONS, unlocks:['practice:census'], fx:{ tax:0.005 } });
  add('land_registers','Land Registers','📜','governance',[-500,600],[500,700],['written_law'],
    'Written surveys preserve boundaries, tenures, and assessed holdings.',
    { leaders:TRADITIONS, unlocks:['practice:land_records'], fx:{ tax:0.005 } });
  add('tax_assessment','Regular Tax Assessment','💰','governance',[-500,600],[520,740],['census_records'],
    'Recorded categories and schedules make revenue less dependent on ad hoc taking.',
    { leaders:TRADITIONS, unlocks:['practice:tax_assessment'], fx:{ tax:0.01 } });
  add('diplomatic_correspondence','Diplomatic Correspondence','📨','governance',[-500,600],[-50,430],['classical_grammar'],
    'Formal letters preserve negotiation across distance and succession.',
    { leaders:TRADITIONS, unlocks:['practice:diplomatic_letters'], fx:{ research:0.1 } });
  add('bureaucratic_offices','Bureaucratic Offices','🏛','governance',[-400,600],[500,720],['written_law'],
    'Named offices divide recurring public work among accountable servants.',
    { leaders:TRADITIONS, unlocks:['practice:public_offices','career:administration'], fx:{ tax:0.005 } });
  add('capitularies','Royal Capitularies','📜','governance',[650,900],[760,920],['written_law','diplomatic_correspondence'],
    'Chaptered royal orders circulate policy among assemblies and local officers.',
    { leaders:['latin'], unlocks:['rule:capitularies'], fx:{ levy:0.01 } });
  add('diwan_administration','Diwan Administration','📋','governance',[600,950],[700,950],['tax_assessment','bureaucratic_offices'],
    'Specialized registers and departments organize pay, revenue, and correspondence.',
    { leaders:['islamic','persianate'], unlocks:['rule:diwan'], fx:{ tax:0.015 } });
  add('themata_administration','Thematic Administration','🛡','governance',[600,950],[720,960],['land_registers','bureaucratic_offices'],
    'Territorial commands link military obligation to provincial government.',
    { leaders:['byzantine'], unlocks:['rule:themata'], fx:{ levy:0.015 } });
  add('feudal_oaths','Feudal Oaths','🤝','governance',[700,1050],[850,1070],['written_law'],
    'Personal homage and sworn service articulate layered political obligations.',
    { leaders:['latin','caucasian'], unlocks:['rule:feudal_oaths'], fx:{ levy:0.01 } });
  add('manorial_courts','Manorial Courts','⚖','governance',[750,1100],[900,1110],['land_registers','feudal_oaths'],
    'Regular estate courts order local custom, labor, and minor disputes.',
    { leaders:['latin'], unlocks:['rule:manorial_courts'], fx:{ tax:0.01 } });
  add('customary_law','Recorded Customary Law','📖','governance',[800,1150],[950,1170],['written_law'],
    'Written statements stabilize customs once carried mainly by memory.',
    { leaders:['latin','slavic','nordic'], unlocks:['rule:recorded_custom'], capabilities:['customary_law_courts'], fx:{ tax:0.005 } });
  add('royal_judges','Itinerant Royal Judges','⚖','governance',[900,1200],[1030,1220],['customary_law','diplomatic_correspondence'],
    'Delegated judges carry royal pleas and procedure into the provinces.',
    { leaders:['latin','byzantine'], unlocks:['rule:itinerant_justice'], fx:{ tax:0.01 } });
  add('guild_charters','Guild Charters','📯','governance',[900,1200],[1030,1220],['merchant_guilds','written_law'],
    'Public charters define corporate privileges and monopolies: guildmasters may petition a superior, while barons and greater rulers may grant one local Craft or Trade monopoly.',
    { leaders:['latin','byzantine','islamic'], unlocks:['rule:guild_charters','building:guildhall'], capabilities:['chartered_guilds'], fx:{ costs:{ enterprise:-0.04, training:-0.03 } } });
  add('authenticated_seals','Authenticated Seals','🕯','governance',[750,1100],[900,1120],['diplomatic_correspondence'],
    'Recognized seals authenticate commands and agreements without the issuer present.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:documentary_seals'], capabilities:['sealed_documents'], fx:{ finance:0.01 } });
  add('royal_catalogue','Royal Catalogue','📚','governance',[950,1200],[1080,1230],['authenticated_seals','land_registers'],
    'A central catalogue makes charters and obligations retrievable.',
    { leaders:['byzantine','latin','islamic'], unlocks:['rule:royal_archive'], fx:{ research:0.2 } });
  add('exchequer_accounts','Exchequer Accounts','🧮','governance',[1050,1250],[1140,1280],['tax_assessment','commercial_arithmetic'],
    'Audited central accounts compare what officers owe with what they deliver.',
    { leaders:['latin','islamic'], unlocks:['rule:exchequer'], fx:{ tax:0.015, finance:0.015 } });
  add('common_law','Royal Common Law','⚖','governance',[1050,1250],[1160,1290],['royal_judges','customary_law'],
    'Repeated central remedies begin to form a realm-wide body of precedent.',
    { leaders:['latin'], unlocks:['rule:common_law'], fx:{ tax:0.01 } });
  add('canon_law_collections','Systematic Canon Law','⛪','governance',[1000,1250],[1130,1280],['legal_studies','scriptoria'],
    'Concordances organize ecclesiastical rules for courts and schools.',
    { leaders:['latin','byzantine'], unlocks:['rule:canon_law'], fx:{ research:0.15 } });
  add('urban_communes','Urban Communes','🏙','governance',[1000,1250],[1120,1280],['guild_charters','urban_markets'],
    'Sworn towns negotiate collective jurisdiction and public responsibilities.',
    { leaders:['latin','byzantine'], unlocks:['rule:urban_communes'], fx:{ tax:0.01 } });
  add('scutage','Scutage','💰','governance',[1100,1250],[1180,1300],['feudal_oaths','exchequer_accounts'],
    'Cash payments commute some personal military service into royal revenue.',
    { leaders:['latin'], unlocks:['rule:scutage'], fx:{ tax:0.01 } });
  add('cadastral_surveys','Cadastral Surveys','📐','governance',[1000,1300],[1150,1320],['land_registers','geometry'],
    'Systematic description of parcels and values supports taxation and judgment.',
    { leaders:['byzantine','latin','islamic'], unlocks:['rule:cadastral_surveys'], fx:{ tax:0.015 } });
  add('professional_bailiffs','Professional Bailiffs','🗝','governance',[1050,1300],[1170,1320],['manorial_courts','exchequer_accounts'],
    'Paid estate officers turn accounts, collection, and supervision into a career.',
    { leaders:['latin','islamic'], unlocks:['rule:professional_bailiffs'], fx:{ domain:1 } });
  add('representative_estates','Representative Estates','🏛','governance',[1150,1350],[1260,1380],['urban_communes','feudal_oaths'],
    'Clergy, nobles, and towns send authorized speakers to negotiate collective grants.',
    { leaders:['latin'], unlocks:['rule:representative_estates'], fx:{ tax:0.01 } });
  add('royal_chancery','Royal Chancery','📜','governance',[1000,1250],[1120,1280],['royal_catalogue','authenticated_seals'],
    'A permanent writing office carries the crown beyond one household.',
    { leaders:['byzantine','latin','islamic'], unlocks:['rule:royal_chancery'], fx:{ research:0.25, domain:1 } });

  /* Warfare and fortification — 33. */
  add('spear_shield_drill','Spear and Shield Drill','🛡','warfare',[-1000,500],[-500,300],[],
    'Repeated formation practice coordinates ordinary infantry.',
    { leaders:TRADITIONS, unlocks:['unit:levy','career:soldier'] });
  add('composite_bow','Composite Bow','🏹','warfare',[-1000,700],[-400,400],[],
    'Laminated horn, sinew, and wood store great power in a short bow.',
    { leaders:['steppe','persianate','islamic','byzantine'], unlocks:['unit:archers'], fx:{ units:{ arch:10 }, aiUnits:{ arch:0.01 } } });
  add('iron_weaponry','Iron Weaponry','⚔','warfare',[-1000,500],[-500,300],['bloomery_iron'],
    'Reliable iron spearheads, blades, and tools equip organized forces.',
    { leaders:TRADITIONS, unlocks:['rule:iron_arms'] });
  add('scale_lamellar','Scale and Lamellar Armor','🛡','warfare',[-800,700],[500,720],['iron_weaponry'],
    'Small overlapping plates protect warriors while preserving movement.',
    { leaders:['steppe','persianate','byzantine','islamic'], unlocks:['rule:lamellar_armor'] });
  add('torsion_artillery','Torsion Artillery','🎯','warfare',[-400,600],[520,760],['geometry'],
    'Twisted skeins drive engines that cast bolts or stones against troops and walls.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:torsion_engines'], fx:{ siege:0.01 } });
  add('fortified_camps','Fortified Camps','⛺','warfare',[-500,600],[500,700],['spear_shield_drill'],
    'Ditches, banks, and ordered camp streets protect armies at rest.',
    { leaders:TRADITIONS, unlocks:['rule:fortified_camps'], fx:{ movement:0.005 } });
  add('cavalry_saddles','Framed Cavalry Saddles','🐎','warfare',[100,700],[350,650],[],
    'Rigid saddles stabilize mounted fighters and spread a rider’s weight.',
    { leaders:['steppe','persianate','byzantine'], unlocks:['unit:cavalry'], fx:{ units:{ cav:10 }, aiUnits:{ cav:0.01 } } });
  add('stirrups','Stirrup Cavalry','🐎','warfare',[400,800],[520,820],['cavalry_saddles'],
    'Paired stirrups improve mounted control, archery, and close combat.',
    { leaders:['steppe','persianate','byzantine'], notCultures:['greek'], unlocks:['rule:stirrup_cavalry'], fx:{ units:{ cav:20 }, aiUnits:{ cav:0.025 } } });
  add('tagmata','Tagmata','🐎','warfare',[750,950],[760,930],['cavalry_saddles','bureaucratic_offices'],
    'Permanent imperial regiments maintain a trained core of horse and foot.',
    { leaders:['byzantine'], cultures:['greek'], unlocks:['unit:retinue'], fx:{ units:{ cav:10, ret:15 }, aiUnits:{ cav:0.015, ret:0.02 } } });
  add('shield_walls','Shield-Wall Tactics','🛡','warfare',[450,900],[600,880],['spear_shield_drill'],
    'Overlapping shields and practiced cohesion strengthen close-order infantry.',
    { leaders:['nordic','latin','slavic','byzantine'], unlocks:['rule:shield_wall'], fx:{ battle:0.01 } });
  add('ringworks','Ringworks','🛡','warfare',[500,950],[700,960],['fortified_camps'],
    'Earth-and-timber circuits provide quickly raised local strongholds.',
    { leaders:['latin','slavic','nordic'], unlocks:['rule:ringworks'], fx:{ levy:0.015 } });
  add('mail_hauberks','Mail Hauberks','⛓','warfare',[300,1000],[620,980],['iron_weaponry'],
    'Long shirts of linked iron rings protect the professional warrior.',
    { leaders:['latin','nordic','byzantine','islamic'], unlocks:['rule:mail_armor'], fx:{ units:{ ret:15 }, aiUnits:{ ret:0.02 }, battle:0.01 } });
  add('mounted_archery','Mounted Archery','🏹','warfare',[200,900],[450,850],['composite_bow','cavalry_saddles'],
    'Riders train to maneuver and loose arrows as a coordinated arm.',
    { leaders:['steppe','persianate','islamic','byzantine'], unlocks:['rule:mounted_archery'], capabilities:['mounted_reach'], fx:{ units:{ cav:10, arch:10 }, aiUnits:{ cav:0.015, arch:0.01 } } });
  add('cavalry_lances','Couched Cavalry Lance','🐎','warfare',[850,1150],[980,1160],['stirrups','mail_hauberks'],
    'A braced lance focuses horse and rider into a disciplined shock charge.',
    { leaders:['latin','byzantine'], unlocks:['rule:lance_charge'], capabilities:['mounted_reach','couched_lance'], fx:{ battle:0.012 } });
  add('castle_towers','Flanking Castle Towers','🏰','warfare',[750,1100],[900,1120],['ringworks','lime_mortar'],
    'Projecting towers cover walls and gates with crossing fire.',
    { leaders:['byzantine','islamic','latin','caucasian'], unlocks:['rule:flanking_towers'], fx:{ battle:0.005 } });
  add('stone_castles','Stone Castles','🏰','warfare',[850,1150],[980,1170],['castle_towers','lime_mortar'],
    'Masonry keeps and curtains turn elite residences into durable fortresses.',
    { leaders:['byzantine','islamic','latin','caucasian'], unlocks:['building:keep'], fx:{ siege:0.03 } });
  add('crossbows','Military Crossbows','🏹','warfare',[500,1100],[850,1100],['iron_weaponry'],
    'Mechanical bows trade shooting speed for power and modest training demands.',
    { leaders:['byzantine','islamic','latin'], unlocks:['building:archery_butts','rule:crossbow_levies','unit:crossbow'], fx:{ units:{ arch:15 }, aiUnits:{ arch:0.02 } } });
  add('siege_engineering','Siege Engineering','🎯','warfare',[650,1100],[850,1120],['torsion_artillery','geometry'],
    'Specialists calculate engines, earthworks, approaches, and bombardment.',
    { leaders:['byzantine','islamic','persianate','latin'], unlocks:['rule:siege_engineers'], fx:{ siege:0.04 } });
  add('sapper_corps','Organized Sappers','⛏','warfare',[750,1150],[920,1160],['siege_engineering'],
    'Protected miners and labor gangs attack foundations and fill defenses.',
    { leaders:['byzantine','islamic','persianate'], unlocks:['rule:sappers'], fx:{ siege:0.03 } });
  add('martial_drill','Martial Drill','⚔','warfare',[750,1100],[900,1120],['shield_walls'],
    'Seasonal musters rehearse commands, formations, and weapon handling.',
    { leaders:['byzantine','islamic','latin','nordic'], unlocks:['building:barracks'], fx:{ battle:0.012, levy:0.01 } });
  add('longbow_tactics','Massed Longbow Tactics','🏹','warfare',[1050,1300],[1160,1330],['shield_walls'],
    'Strong self bows employed in mass reward practiced communal archery.',
    { leaders:['latin'], unlocks:['rule:massed_longbows'], fx:{ units:{ arch:20 }, aiUnits:{ arch:0.025 } }, confidence:'medium', sources:['DEVRIES','STRICKLAND'] });
  add('pavise_formations','Pavise Formations','🛡','warfare',[1050,1250],[1160,1280],['crossbows','martial_drill'],
    'Large portable shields shelter missile troops while they reload.',
    { leaders:['byzantine','latin','islamic'], unlocks:['rule:pavise_formations'], fx:{ battle:0.008 } });
  add('counterweight_trebuchet','Counterweight Trebuchet','🎯','warfare',[1050,1250],[1130,1280],['siege_engineering'],
    'Gravity-powered throwing arms hurl heavy stones with repeatable force.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:counterweight_trebuchet'], fx:{ siege:0.07 }, confidence:'medium', sources:['DEVRIES','HILL'] });
  add('concentric_defenses','Concentric Defenses','🏰','warfare',[1050,1300],[1180,1320],['stone_castles','castle_towers'],
    'Layered curtains and controlled approaches force attackers through repeated killing grounds.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:concentric_castles'], fx:{ siege:0.04 } });
  add('infantry_polearms','Infantry Polearms','🔱','warfare',[1050,1300],[1170,1320],['iron_weaponry','martial_drill'],
    'Long hafted weapons give ordered infantry reach against riders and armor.',
    { leaders:['latin','byzantine','slavic'], unlocks:['rule:polearm_blocks','unit:pike'], fx:{ battle:0.008 } });
  add('cataphract_armor','Cataphract Barding','♞','warfare',[400,950],[550,1000],['scale_lamellar','cavalry_saddles'],
    'Full armor for horse and rider creates a slow, near-untouchable shock cavalry.',
    { leaders:['byzantine','caucasian'], unlocks:['unit:cataphract'] });
  add('combined_arms','Combined Arms','⚔','warfare',[1050,1300],[1190,1330],['martial_drill'],
    'Bow, horse, and armored foot coordinate their different strengths.',
    { reqAny:['cavalry_lances','mounted_archery'], leaders:['byzantine','islamic','latin','steppe'], unlocks:['rule:combined_arms'], fx:{ battle:0.015, units:{ arch:10, cav:10 }, aiUnits:{ arch:0.01, cav:0.01 } } });
  add('professional_retinues','Professional Retinues','🛡','warfare',[950,1250],[1100,1280],['martial_drill','tax_assessment'],
    'Regular pay and household organization maintain troops beyond a short levy.',
    { leaders:['byzantine','islamic','latin'], unlocks:['unit:retinue'], fx:{ units:{ ret:25 }, aiUnits:{ ret:0.03 } } });
  add('naval_levies','Organized Naval Levies','⚓','warfare',[800,1200],[980,1230],['harbor_works'],
    'Ports assess ships, crews, and service for planned royal fleets.',
    { leaders:['byzantine','nordic','islamic','latin'], unlocks:['rule:naval_levies'], fx:{ levy:0.005, seaTransport:4000 } });
  add('incendiary_weapons','Incendiary Weapons','🔥','warfare',[600,1100],[780,1120],['distillation','siege_engineering'],
    'Prepared combustible mixtures attack ships, engines, and wooden defenses.',
    { leaders:['byzantine','islamic'], unlocks:['rule:incendiaries'], fx:{ siege:0.025 }, confidence:'medium', sources:['PRYOR','DEVRIES'] });
  add('fortified_gates','Advanced Gate Defenses','🚪','warfare',[850,1200],[1010,1230],['castle_towers'],
    'Bent entries, towers, portcullises, and murder holes reinforce the weakest wall.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:fortified_gates'] });
  add('logistics_magazines','Military Magazines','📦','warfare',[900,1250],[1050,1280],['warehouses','tax_assessment'],
    'Designated stores and requisition records sustain forces away from harvest-time supply.',
    { leaders:['byzantine','islamic','persianate'], unlocks:['rule:military_magazines'], fx:{ movement:0.02, supply:0.1 } });
  add('gunpowder_knowledge','Gunpowder Knowledge','💥','warfare',[1200,1320],[1270,1380],['algebra','distillation'],
    'Recipes for saltpeter mixtures open a new field of incendiary and explosive experiment.',
    { leaders:['islamic','persianate'], unlocks:['rule:gunpowder_experiment'], confidence:'medium', sources:['NEEDHAM','DEVRIES'] });
  add('plate_armor','Plate Armor','🛡','warfare',[1250,1450],[1300,1450],['mail_hauberks','blast_furnace'],
    'Articulated steel plates provide formidable protection against lance, sword, and missile.',
    { leaders:['latin','byzantine'], unlocks:['rule:plate_harness'], fx:{ battle:0.02, units:{ ret:20 }, aiUnits:{ ret:0.02 } }, sources:['DEVRIES','BACHRACH'] });
  add('gunpowder_artillery','Gunpowder Artillery','💥','warfare',[1280,1450],[1320,1450],['gunpowder_knowledge','bell_casting'],
    'Cast bronze and wrought-iron bombards project heavy balls against fortifications.',
    { leaders:['islamic','persianate','latin'], unlocks:['rule:siege_bombards'], fx:{ siege:0.06 }, sources:['NEEDHAM','DEVRIES'] });

  /* Seafaring and navigation — 18. */
  add('mortise_tenon_shipbuilding','Mortise-and-Tenon Shipbuilding','⛵','seafaring',[-1000,600],[480,650],[],
    'Interlocking planks create strong shell-built hulls.',
    { leaders:TRADITIONS, unlocks:['practice:shell_built_hulls'], fx:{ trade:0.005 } });
  add('square_sail','Square Sails','⛵','seafaring',[-1000,600],[-400,350],[],
    'Broad square sails drive cargo and war craft efficiently before the wind.',
    { leaders:TRADITIONS, unlocks:['practice:square_sails'], fx:{ seaMovement:0.005, seaTransport:400 } });
  add('steering_oars','Quarter Steering Oars','🛶','seafaring',[-700,700],[480,680],[],
    'Large side-mounted oars give helmsmen leverage over substantial hulls.',
    { leaders:TRADITIONS, unlocks:['practice:steering_oars'] });
  add('coastal_piloting','Coastal Piloting','🗺','seafaring',[-1000,700],[480,650],[],
    'Remembered landmarks, winds, currents, and anchorages guide coastal voyages.',
    { leaders:TRADITIONS, unlocks:['practice:coastal_piloting'], fx:{ seaMovement:0.005, seaTransport:500 } });
  add('sounding_lead','Sounding Lead','⚓','seafaring',[-500,700],[520,700],['coastal_piloting'],
    'A weighted line measures depth and samples the seabed near hidden hazards.',
    { leaders:TRADITIONS, unlocks:['practice:soundings'] });
  add('harbor_works','Harbor Works','⚓','seafaring',[-500,700],[500,720],['lime_mortar'],
    'Quays, moles, slips, and beacons shelter vessels and speed their loading.',
    { leaders:TRADITIONS, unlocks:['building:harbor'], fx:{ seaTransport:750 } });
  add('clinker_shipbuilding','Clinker Shipbuilding','🛶','seafaring',[300,850],[500,850],['mortise_tenon_shipbuilding'],
    'Overlapping planks make light, flexible hulls suited to northern seas.',
    { leaders:['nordic','latin','slavic','baltic_finnic'], unlocks:['rule:clinker_hulls'], fx:{ trade:0.005, seaTransport:1000 } });
  add('lateen_sail','Lateen Sail','⛵','seafaring',[200,850],[500,850],['square_sail'],
    'A fore-and-aft triangular sail improves control across variable winds.',
    { leaders:['byzantine','islamic','northeast_african'], unlocks:['rule:lateen_rig'], fx:{ seaMovement:0.015, seaTransport:1000 } });
  add('dhow_construction','Dhow Construction','⛵','seafaring',[400,950],[600,940],['lateen_sail'],
    'Sewn and later fastened ocean-going hulls serve monsoon trade routes.',
    { leaders:['islamic','persianate','northeast_african'], unlocks:['rule:dhow_routes'], fx:{ trade:0.015, seaTransport:1500 } });
  add('longships','Longships','🛶','seafaring',[650,1000],[730,990],['clinker_shipbuilding','square_sail'],
    'Shallow, double-ended hulls combine oars, sail, speed, and beach landings.',
    { leaders:['nordic','baltic_finnic'], unlocks:['rule:longships'], capabilities:['seafaring_raids'], fx:{ seaMovement:0.02, seaTransport:1500 } });
  add('knarrs','Ocean-Going Knarrs','⛵','seafaring',[750,1050],[830,1040],['clinker_shipbuilding','square_sail'],
    'Deep-bellied sailing ships carry cargo and livestock across northern oceans.',
    { leaders:['nordic','latin'], unlocks:['enterprise:fishing_boat_business','rule:knarr_trade'], fx:{ trade:0.015, seaTransport:1500 } });
  add('celestial_navigation','Celestial Navigation','🌟','seafaring',[700,1100],[850,1120],['astronomical_observation','coastal_piloting'],
    'Observed stars and solar height extend direction finding beyond sight of land.',
    { leaders:['islamic','nordic','byzantine'], unlocks:['rule:celestial_navigation'], capabilities:['oceanic_navigation'], fx:{ seaMovement:0.015 } });
  add('naval_logbooks','Sailing Directions','📖','seafaring',[850,1200],[1000,1230],['scriptoria','coastal_piloting'],
    'Written routes preserve distances, hazards, winds, and harbor approaches.',
    { leaders:['islamic','byzantine','latin'], unlocks:['rule:sailing_directions'], capabilities:['oceanic_navigation'], fx:{ seaMovement:0.01 } });
  add('convoy_systems','Merchant Convoys','🛡','seafaring',[850,1200],[1010,1230],['merchant_guilds','naval_levies'],
    'Scheduled group sailings share protection and information.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:merchant_convoys'], fx:{ trade:0.015, seaTransport:8000 } });
  add('sternpost_rudder','Sternpost Rudder','⛵','seafaring',[1050,1250],[1150,1280],['clinker_shipbuilding'],
    'A centerline hinged rudder controls larger sailing ships from the stern.',
    { leaders:['latin','islamic'], unlocks:['rule:sternpost_rudder'], fx:{ seaMovement:0.02 } });
  add('mariners_compass','Mariner’s Compass','🧭','seafaring',[1050,1250],[1160,1280],['celestial_navigation'],
    'A magnetized direction indicator gives a heading in cloud or poor visibility.',
    { leaders:['islamic','latin'], unlocks:['rule:mariners_compass'], capabilities:['oceanic_navigation'], fx:{ seaMovement:0.02 }, confidence:'medium', sources:['UNGER','NEEDHAM'] });
  add('portolan_charts','Portolan Charts','🗺','seafaring',[1200,1320],[1270,1380],['naval_logbooks','mariners_compass'],
    'Coastline charts and rhumb networks turn accumulated sailing directions into a graphic tool.',
    { leaders:['latin','islamic'], unlocks:['rule:portolan_charts'], fx:{ seaMovement:0.02 }, confidence:'medium', sources:['UNGER','CAMPBELL'] });
  add('dry_docks','Graving Docks','⚓','seafaring',[900,1250],[1070,1280],['harbor_works','stone_bridgebuilding'],
    'Drainable basins expose hulls for inspection and major repair.',
    { leaders:['byzantine','islamic','latin'], unlocks:['rule:dry_docks','building:arsenal'], fx:{ seaMovement:0.01 } });

  /* Earlier contact with inherited foundations. These are emergence dates,
     not universal adoption or permission to create an institution or asset.
     Keep the relative order of whole regional pairs and every widespread date.
     See docs/research/technology-before-476.md for evidence and retained limits. */
  var foundationEmergence = {
    quern_stones:{
      latin:230, byzantine:210, islamic:210, persianate:220, slavic:245,
      nordic:250, steppe:240, baltic_finnic:265, caucasian:235, northeast_african:245
    },
    surgical_instruments:{
      latin:270, byzantine:250, islamic:250, persianate:260, caucasian:275
    },
    census_records:{
      latin:250, byzantine:230, islamic:230, persianate:240, slavic:265,
      nordic:270, steppe:260, caucasian:255, northeast_african:265
    },
    land_registers:{
      latin:250, byzantine:230, islamic:230, persianate:240, slavic:265,
      nordic:270, steppe:260, caucasian:255, northeast_african:265
    },
    tax_assessment:{
      latin:270, byzantine:250, islamic:250, persianate:260, caucasian:275
    },
    bureaucratic_offices:{
      latin:250, byzantine:230, islamic:230, persianate:240, slavic:265,
      nordic:270, steppe:260, caucasian:255, northeast_african:265
    },
    torsion_artillery:{ latin:270, byzantine:250, islamic:250 }
  };
  var foundationSources = {
    quern_stones:'VITRUVIUS_X_5', surgical_instruments:'CELSUS_VII_4_5',
    census_records:'CODEX_THEODOSIANUS_XI', land_registers:'CODEX_THEODOSIANUS_XI',
    tax_assessment:'CODEX_THEODOSIANUS_XI', bureaucratic_offices:'CODEX_THEODOSIANUS_XI',
    torsion_artillery:'AMMIANUS_XXIII_4'
  };
  for (var foundationId in foundationEmergence) {
    var foundation = FBDATA.tech[foundationId];
    for (var traditionId in foundationEmergence[foundationId]) {
      foundation.history.adoption[traditionId][0] = foundationEmergence[foundationId][traditionId];
    }
    foundation.sources.push(foundationSources[foundationId]);
  }
})();
