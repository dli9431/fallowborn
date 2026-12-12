/* =========================================================================
   Fallowborn — POLITICAL INSTITUTION EVENTS.
   Collective privilege demands are queued by js/institutions.js after their
   pressure gates are evaluated. Saved context carries only stable ids.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.politics = { eras:['late_antique','early_medieval','high_medieval'] };

FBDATA.events.push(

{ id:'commons_uprising_warning', title:'A final petition',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The commons of {county} demand {privilege}. You have {warningDays} days to grant it or restore Popular support above {recoverySupport}. Otherwise, {term:county} tax and {term:levy.other} fall by 25 to 100%. At -50 support or worse, rebels muster after the warning and fight for independence. Peace costs include 20% of your gold and 10% of your prestige; unjust-war penalties remain.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Take time to address the grievance.',
      effects:{ custom:'commons_uprising_defer' } }
  ]},

{ id:'commons_uprising_spread', title:'Unrest Reaches {spreadCounty}',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The commons of {spreadCounty} join the demand for {privilege}. They have not stopped collection or muster yet. Answer this warning to begin their {warningDays}-day grace period, or settle every affected {term:county} now. Restoring Popular support above {recoverySupport} clears outstanding warnings. Existing uprisings keep their own deadlines. Costs scale with the affected {term:county.other} and resentment, plus 20% of your gold and 10% of your prestige. Armed rebels keep fighting until defeated or settled.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Take time to address this {term:county}’s grievance.',
      effects:{ custom:'commons_uprising_spread_defer' } }
  ]},

{ id:'commons_uprising_local_negotiation', title:'Local Talks in {localCounty}',
  trigger:{ never:true }, contextValidator:'commons_uprising_local_valid',
  text:'Negotiate {privilege} in your affected directly held {term:county.other}: {localCounty}. Success ends their resistance and grants the demanded privilege there. Other holders remain responsible for their {term:county.other}. Failure leaves your existing warning and disruption deadlines unchanged. This is your one local negotiation attempt for this uprising.',
  options:[
    { label:'Negotiate locally. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance. Costs are spent even on failure. Success grants five-year concessions; unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The delegates accept local terms and end resistance in your directly held {term:county.other}.',
        effects:{ custom:'commons_uprising_local_settle' } },
      failure:{ text:'Local talks fail. The {term:county} deadlines remain unchanged.',
        effects:{ custom:'commons_uprising_local_failed' } } }
  ]},

{ id:'commons_uprising_begins', title:'The commons rise',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The commons of {county} resist your refusal of {privilege}. {Term:county} tax and {term:levy.other} are down {reduction}% for up to {uprisingDays} days. Unrest can spread every {spreadDays} days. Concessions or successful suppression settle all affected {term:county.other}. Armed rebels continue beyond ordinary disruption deadlines and can win independence by occupying the {term:county.other} that join them.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Negotiate a settlement. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance to settle all affected {term:county.other} with five-year concessions. Costs are spent even on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The delegates accept the concession and call their neighbors home.',
        effects:{ custom:'commons_uprising_concede' } },
      failure:{ text:'The delegates reject the talks. Collection and muster remain disrupted until the rising disperses.',
        effects:{ custom:'commons_uprising_endure' } } },
    { label:'Send the {term:county} officers. ({money:revoltSuppressionGold}; -{revoltPrestige} prestige)',
      desc:'{revoltSuppressionChance}% chance to end the uprising. Costs are spent even on failure. Every affected {term:county} loses 20 Popular support on success or 30 on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_suppression' }, chance:'revolt_suppression',
      success:{ text:'The officers reopen the roads and scatter the gatherings. The commons remember the force used.',
        effects:{ custom:'commons_uprising_suppress' } },
      failure:{ text:'The officers withdraw before the crowds. The failed suppression deepens resentment.',
        effects:{ custom:'commons_uprising_suppression_failed' } } },
    { label:'Endure the disruption.',
      effects:{ custom:'commons_uprising_endure' } }
  ]},

/* ----- RD09 South revolt warnings ----- */
/* The warning each South county grievance (data/revolt_kinds.js) queues in
   place of the shared final petition; the answers are the shared ones. */
{ id:'south_berber_warning', title:'The Clans Send Word',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The chiefs of {county} will not be taxed as a conquered people. They demand {privilege}. You have {warningDays} days to grant it or restore Popular support above {recoverySupport}. Otherwise, {term:county} tax and {term:levy.other} fall by 25 to 100%. At -50 support or worse, the clans muster after the warning and fight for independence. Peace costs include 20% of your gold and 10% of your prestige; unjust-war penalties remain.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Keep their envoys waiting.',
      effects:{ custom:'commons_uprising_defer' } }
  ]},

{ id:'south_nile_warning', title:'The Villages Withhold Their Dues',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The villagers of {county} say your collectors take more than the fields yield, from people who do not share your faith. They demand {privilege}. You have {warningDays} days to grant it or restore Popular support above {recoverySupport}. Otherwise, {term:county} tax and {term:levy.other} fall by 25 to 100%. At -50 support or worse, rebels muster after the warning and fight for independence. Peace costs include 20% of your gold and 10% of your prestige; unjust-war penalties remain.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Send word that the dues stand for now.',
      effects:{ custom:'commons_uprising_defer' } }
  ]},

{ id:'south_andalusi_warning', title:'The Town Elders’ Petition',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The elders of {county} remind you that their custom was older than your rule. They demand {privilege}. You have {warningDays} days to grant it or restore Popular support above {recoverySupport}. Otherwise, {term:county} tax and {term:levy.other} fall by 25 to 100%. At -50 support or worse, rebels muster after the warning and fight for independence. Peace costs include 20% of your gold and 10% of your prestige; unjust-war penalties remain.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Defer the petition.',
      effects:{ custom:'commons_uprising_defer' } }
  ]},

{ id:'south_persian_warning', title:'The Landholders’ Complaint',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The landholders of {county} say your governors know neither their speech nor their custom. They demand {privilege}. You have {warningDays} days to grant it or restore Popular support above {recoverySupport}. Otherwise, {term:county} tax and {term:levy.other} fall by 25 to 100%. At -50 support or worse, rebels muster after the warning and fight for independence. Peace costs include 20% of your gold and 10% of your prestige; unjust-war penalties remain.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Leave the complaint with your clerks.',
      effects:{ custom:'commons_uprising_defer' } }
  ]},

{ id:'south_syrian_warning', title:'A Delegation of Elders',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'Elders of {county} come before you: you do not pray as they do, and they will not trust their custom to your goodwill. They demand {privilege}. You have {warningDays} days to grant it or restore Popular support above {recoverySupport}. Otherwise, {term:county} tax and {term:levy.other} fall by 25 to 100%. At -50 support or worse, rebels muster after the warning and fight for independence. Peace costs include 20% of your gold and 10% of your prestige; unjust-war penalties remain.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Give them no answer yet.',
      effects:{ custom:'commons_uprising_defer' } }
  ]},
/* ----- end RD09 South revolt warnings ----- */

{ id:'collective_privilege_demand', title:'A Demand for {privilege}',
  trigger:{ never:true }, contextValidator:'collective_demand_valid',
  text:{ forms:{ select:'value', param:'constituency', cases:{
    commons:'Delegates from town and countryside arrive together, carrying seals, witness lists, and a demand for {privilege}. They say that custom has been pressed too far and ask for a written protection that will outlast this audience.',
    guild:'The {term:guild} benches speak with one voice. Their wardens lay accounts and petitions before you and demand {privilege}: not a private favor, but public terms for the market and everyone who works in it.',
    faith:'{Term:clergy} and lay wardens process to your hall behind a {term:sacred_emblem} and demand {privilege}. They speak of coercion against their community and insist that sacred protection be witnessed in law.',
    magnates:'The leading magnates arrive as a body, each careful to let the others speak first. Their common demand is {privilege}, binding the crown to nomination, confirmation, and protected terms.',
    other:'An organized constituency appears before you with witnesses and a written demand for {privilege}. Refusal will not dissolve them; it will give their opposition a common cause.'
  } } },
  options:[
    { label:'Grant {privilege}.',
      desc:'Record the holder, scope, obligations, protected term, and lawful route of revocation.',
      effects:{ custom:'collective_demand_accept', prestige:-2,
        log:'Granted a collective demand for {privilege}.' } },
    { label:'Negotiate the terms. ({money:20})', require:{ goldMin:20 },
      desc:'Spend on envoys, clerks, and concessions; Diplomacy may secure the same settlement without a public capitulation.',
      effects:{ gold:-20 }, chance:'skill_dip',
      success:{ text:'Both sides accept a settlement granting the demanded privilege.',
        effects:{ custom:'collective_demand_compromise' } },
      failure:{ text:'Negotiations fail, leaving the delegates divided and angry.',
        effects:{ custom:'collective_demand_negotiation_failed' } } },
    { label:'Refuse the demand.',
      desc:'The constituency organizes around the refusal. At low Popular support, a refused commons demand in a directly held {term:county} may lead to a final uprising warning.',
      effects:{ custom:'collective_demand_refuse', prestige:3,
        log:'Refused a collective demand for {privilege}.' } }
  ]},

/* ---- royal policy stories (step 7: religious tolerance & settlement) ----
   Slot-day events gated by the standing crown policy levels maintained in
   js/institutions.js. They add narrative and ledger pressure on top of the
   policy's standing county modifiers; none of them rewrites a county's
   faith, moves a population record, or erases a local identity. */

{ id:'realm_policy_persecution_unrest', title:'The Burned Prayer-House',
  trigger:{ tierMin:6, custom:'realm_policy_persecution_due', chance:0.35 },
  weight:6, cooldown:6,
  text:'Word comes from a minority {term:parish}: your informers named a gathering, the {term:sheriff}’s men broke the doors, and the prayer-house burned with its scrolls inside. The survivors stand silent in the market square, and every hand in the crowd is watching yours.',
  options:[
    { label:'Let the {term:sheriff.other} loose.',
      desc:'Fines and examples fill the treasury and empty the streets. The persecuted will remember.',
      effects:{ gold:12, piety:3, popularOpinion:-6,
        custom:'realm_policy_persecution_noted',
        log:'Fined and harried a minority congregation.' } },
    { label:'Quietly restrain the zealots.',
      desc:'Protection costs clerical goodwill, but the square goes home unbloodied.',
      effects:{ piety:-4, popularOpinion:4,
        log:'Restrained the persecution’s zealots.' } }
  ]},
{ id:'realm_policy_settlers_arrive', title:'Newcomers at the Boundary Stones',
  trigger:{ tierMin:6, custom:'realm_policy_encouraged_settlement_due', chance:0.35 },
  weight:6, cooldown:6,
  text:'Drawn by your posted protections, a train of newcomers asks leave to settle: ditchers and thatchers, a lettered physician, and a merchant family with their weights and bales. Their ways are not wholly your ways, and the older villagers are counting heads.',
  options:[
    { label:'Grant them the waste plots.', desc:'Coin for seed and timber; new fields answer within the year.',
      effects:{ gold:-10, prestige:3, popularOpinion:3,
        custom:'realm_policy_settlers_welcome',
        log:'Settled newcomers on the waste plots.' } },
    { label:'Take their surety and put the specialists to work.', desc:'A fee for the license, and the learned among them copy and teach.',
      effects:{ gold:8, custom:'realm_policy_settlers_employ',
        log:'Licensed invited specialists and merchants.' } },
    { label:'Turn them away.', desc:'The villages approve; the roads learn to pass you by.',
      effects:{ popularOpinion:2, prestige:-2,
        log:'Turned newcomers away at the boundary stones.' } }
  ]},
{ id:'realm_policy_refugees_shelter', title:'Refugees Beg the Crown’s Peace',
  trigger:{ tierMin:6, custom:'realm_policy_protected_worship_due', chance:0.3 },
  weight:5, cooldown:8,
  text:'A ragged column reaches your seat: families of another faith, burned out by a harder lord across the border, who have heard that your written protection holds. Their {term:cleric.other} carry what books they saved. The foreign court that expelled them is watching what your charter is worth.',
  options:[
    { label:'Shelter them under the charter.', desc:'Feed and settle them; the letter of your protection becomes fact.',
      effects:{ gold:-5, popularOpinion:4, piety:2,
        custom:'realm_policy_refugees_welcome',
        log:'Sheltered faith refugees under the charter.' } },
    { label:'Turn them back at the border.', desc:'Their own lord’s problem remains his own; your neighbors note the charter’s worth.',
      effects:{ piety:-3, popularOpinion:-2,
        custom:'realm_policy_refugees_refused',
        log:'Turned faith refugees back at the border.' } }
  ]}

);

/* ----- RD07 West revolt kind events ----- */
/* The "begins" event of each West revolt kind (data/revolt_kinds.js), with
   the answers of commons_uprising_begins. The kinds' other moments use the
   shared commons uprising events. */
FBDATA.events.push(

{ id:'bagaudae_begins', title:'The Bagaudae take the hills',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'Country people around {county} have driven off the collectors and call themselves Bagaudae. They demand {privilege}. {Term:county} tax and {term:levy.other} are down {reduction}% for up to {uprisingDays} days. Concessions or successful suppression settle all affected {term:county.other}. Armed bands fight on and can win independence by occupying the {term:county.other} that join them.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Negotiate a settlement. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance to settle all affected {term:county.other} with five-year concessions. Costs are spent even on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The delegates accept the concession and call their neighbors home.',
        effects:{ custom:'commons_uprising_concede' } },
      failure:{ text:'The delegates reject the talks. Collection and muster remain disrupted until the rising disperses.',
        effects:{ custom:'commons_uprising_endure' } } },
    { label:'Send the {term:county} officers. ({money:revoltSuppressionGold}; -{revoltPrestige} prestige)',
      desc:'{revoltSuppressionChance}% chance to end the uprising. Costs are spent even on failure. Every affected {term:county} loses 20 Popular support on success or 30 on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_suppression' }, chance:'revolt_suppression',
      success:{ text:'The officers reopen the roads and scatter the gatherings. The commons remember the force used.',
        effects:{ custom:'commons_uprising_suppress' } },
      failure:{ text:'The officers withdraw before the crowds. The failed suppression deepens resentment.',
        effects:{ custom:'commons_uprising_suppression_failed' } } },
    { label:'Endure the disruption.',
      effects:{ custom:'commons_uprising_endure' } }
  ]},

{ id:'commune_begins', title:'The town swears a commune',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The townspeople of {county} have sworn an oath to one another and barred the gates to your officers. They demand {privilege}. {Term:county} tax and {term:levy.other} are down {reduction}% for up to {uprisingDays} days. Concessions or successful suppression settle all affected {term:county.other}. An armed commune that holds the {term:county} wins its charter.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Negotiate a settlement. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance to settle all affected {term:county.other} with five-year concessions. Costs are spent even on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The delegates accept the concession and call their neighbors home.',
        effects:{ custom:'commons_uprising_concede' } },
      failure:{ text:'The delegates reject the talks. Collection and muster remain disrupted until the rising disperses.',
        effects:{ custom:'commons_uprising_endure' } } },
    { label:'Send the {term:county} officers. ({money:revoltSuppressionGold}; -{revoltPrestige} prestige)',
      desc:'{revoltSuppressionChance}% chance to end the uprising. Costs are spent even on failure. Every affected {term:county} loses 20 Popular support on success or 30 on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_suppression' }, chance:'revolt_suppression',
      success:{ text:'The officers reopen the roads and scatter the gatherings. The commons remember the force used.',
        effects:{ custom:'commons_uprising_suppress' } },
      failure:{ text:'The officers withdraw before the crowds. The failed suppression deepens resentment.',
        effects:{ custom:'commons_uprising_suppression_failed' } } },
    { label:'Endure the disruption.',
      effects:{ custom:'commons_uprising_endure' } }
  ]},

{ id:'folk_rising_begins', title:'The villages take up arms',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The free people of {county} have met at their old assembly place and renounced the new dues. They demand {privilege}. {Term:county} tax and {term:levy.other} are down {reduction}% for up to {uprisingDays} days. Concessions or successful suppression settle all affected {term:county.other}. Armed rebels fight on and can win independence by occupying the {term:county.other} that join them.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Negotiate a settlement. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance to settle all affected {term:county.other} with five-year concessions. Costs are spent even on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The delegates accept the concession and call their neighbors home.',
        effects:{ custom:'commons_uprising_concede' } },
      failure:{ text:'The delegates reject the talks. Collection and muster remain disrupted until the rising disperses.',
        effects:{ custom:'commons_uprising_endure' } } },
    { label:'Send the {term:county} officers. ({money:revoltSuppressionGold}; -{revoltPrestige} prestige)',
      desc:'{revoltSuppressionChance}% chance to end the uprising. Costs are spent even on failure. Every affected {term:county} loses 20 Popular support on success or 30 on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_suppression' }, chance:'revolt_suppression',
      success:{ text:'The officers reopen the roads and scatter the gatherings. The commons remember the force used.',
        effects:{ custom:'commons_uprising_suppress' } },
      failure:{ text:'The officers withdraw before the crowds. The failed suppression deepens resentment.',
        effects:{ custom:'commons_uprising_suppression_failed' } } },
    { label:'Endure the disruption.',
      effects:{ custom:'commons_uprising_endure' } }
  ]},

{ id:'heretic_begins', title:'The towns shelter the Good Men',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The people of {county} refuse to give up the Good Men and have turned on those sent to seize them. They demand {privilege}. {Term:county} tax and {term:levy.other} are down {reduction}% for up to {uprisingDays} days. Concessions or successful suppression settle all affected {term:county.other}. Armed rebels fight on and can win independence by occupying the {term:county.other} that join them.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Negotiate a settlement. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance to settle all affected {term:county.other} with five-year concessions. Costs are spent even on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The delegates accept the concession and call their neighbors home.',
        effects:{ custom:'commons_uprising_concede' } },
      failure:{ text:'The delegates reject the talks. Collection and muster remain disrupted until the rising disperses.',
        effects:{ custom:'commons_uprising_endure' } } },
    { label:'Send the {term:county} officers. ({money:revoltSuppressionGold}; -{revoltPrestige} prestige)',
      desc:'{revoltSuppressionChance}% chance to end the uprising. Costs are spent even on failure. Every affected {term:county} loses 20 Popular support on success or 30 on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_suppression' }, chance:'revolt_suppression',
      success:{ text:'The officers reopen the roads and scatter the gatherings. The commons remember the force used.',
        effects:{ custom:'commons_uprising_suppress' } },
      failure:{ text:'The officers withdraw before the crowds. The failed suppression deepens resentment.',
        effects:{ custom:'commons_uprising_suppression_failed' } } },
    { label:'Endure the disruption.',
      effects:{ custom:'commons_uprising_endure' } }
  ]},

{ id:'jarl_begins', title:'The jarls close their halls',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The jarls and great farmers of {county} have sent your messengers home without tribute. They demand {privilege}. {Term:county} tax and {term:levy.other} are down {reduction}% for up to {uprisingDays} days. Concessions or successful suppression settle all affected {term:county.other}. Armed followers fight on and can win independence by occupying the {term:county.other} that join them.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Negotiate a settlement. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance to settle all affected {term:county.other} with five-year concessions. Costs are spent even on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The delegates accept the concession and call their neighbors home.',
        effects:{ custom:'commons_uprising_concede' } },
      failure:{ text:'The delegates reject the talks. Collection and muster remain disrupted until the rising disperses.',
        effects:{ custom:'commons_uprising_endure' } } },
    { label:'Send the {term:county} officers. ({money:revoltSuppressionGold}; -{revoltPrestige} prestige)',
      desc:'{revoltSuppressionChance}% chance to end the uprising. Costs are spent even on failure. Every affected {term:county} loses 20 Popular support on success or 30 on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_suppression' }, chance:'revolt_suppression',
      success:{ text:'The officers reopen the roads and scatter the gatherings. The commons remember the force used.',
        effects:{ custom:'commons_uprising_suppress' } },
      failure:{ text:'The officers withdraw before the crowds. The failed suppression deepens resentment.',
        effects:{ custom:'commons_uprising_suppression_failed' } } },
    { label:'Endure the disruption.',
      effects:{ custom:'commons_uprising_endure' } }
  ]},

{ id:'magnate_begins', title:'The great men withdraw their service',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'A great man of {county} has gathered clients and neighbors and refuses your summons. The rebels demand {privilege}. {Term:county} tax and {term:levy.other} are down {reduction}% for up to {uprisingDays} days. Concessions or successful suppression settle all affected {term:county.other}. If armed rebels occupy the {term:county.other} that join them, their leader wins office and favour.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Negotiate a settlement. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance to settle all affected {term:county.other} with five-year concessions. Costs are spent even on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The delegates accept the concession and call their neighbors home.',
        effects:{ custom:'commons_uprising_concede' } },
      failure:{ text:'The delegates reject the talks. Collection and muster remain disrupted until the rising disperses.',
        effects:{ custom:'commons_uprising_endure' } } },
    { label:'Send the {term:county} officers. ({money:revoltSuppressionGold}; -{revoltPrestige} prestige)',
      desc:'{revoltSuppressionChance}% chance to end the uprising. Costs are spent even on failure. Every affected {term:county} loses 20 Popular support on success or 30 on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_suppression' }, chance:'revolt_suppression',
      success:{ text:'The officers reopen the roads and scatter the gatherings. The commons remember the force used.',
        effects:{ custom:'commons_uprising_suppress' } },
      failure:{ text:'The officers withdraw before the crowds. The failed suppression deepens resentment.',
        effects:{ custom:'commons_uprising_suppression_failed' } } },
    { label:'Endure the disruption.',
      effects:{ custom:'commons_uprising_endure' } }
  ]}

);
/* ----- end RD07 West revolt kind events ----- */

  /* ----- RD08: East revolt events -----
     The warning and rising of the East kind east_ancestral_custom
     (data/revolt_kinds.js). Their answers are the shared commons uprising
     answers, so costs, odds and settlements follow the revolt's kind. */
FBDATA.events.push(

{ id:'east_custom_warning', title:'The custom of the fathers',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The people of {county}, who do not share your faith, demand {privilege}. You have {warningDays} days to confirm it or restore Popular support above {recoverySupport}. Otherwise, {term:county} tax and {term:levy.other} fall by 25 to 100%. At -50 support or worse, rebels muster after the warning and fight for independence. Peace costs include 20% of your gold and 10% of your prestige; unjust-war penalties remain.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Hear their elders later.',
      effects:{ custom:'commons_uprising_defer' } }
  ]},

{ id:'east_custom_begins', title:'They take up arms for their custom',
  trigger:{ never:true }, contextValidator:'commons_uprising_valid',
  text:'The elders of {county} answer your refusal of {privilege} with their sworn men. {Term:county} tax and {term:levy.other} are down {reduction}% for up to {uprisingDays} days. Unrest can spread every {spreadDays} days. Concessions or successful suppression settle all affected {term:county.other}. Armed rebels continue beyond ordinary disruption deadlines and can win independence by occupying the {term:county.other} that join them.',
  options:[
    { label:'Grant {privilege}. ({money:revoltConcessionGold}; -{revoltPrestige} prestige)',
      desc:'Settle every affected {term:county}. Five years of concessions reduce {term:county} tax and {term:levy} by 25% and give +10 Popular support. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_buy_concession' } },
    { label:'Negotiate a settlement. ({money:revoltNegotiationGold}; -{revoltPrestige} prestige)',
      desc:'{revoltNegotiationChance}% chance to settle all affected {term:county.other} with five-year concessions. Costs are spent even on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_negotiation' }, chance:'revolt_negotiation',
      success:{ text:'The elders take your oath to their custom and send their men home.',
        effects:{ custom:'commons_uprising_concede' } },
      failure:{ text:'The elders will not trust your word. Collection and muster remain disrupted until the rising disperses.',
        effects:{ custom:'commons_uprising_endure' } } },
    { label:'Send the {term:county} officers. ({money:revoltSuppressionGold}; -{revoltPrestige} prestige)',
      desc:'{revoltSuppressionChance}% chance to end the uprising. Costs are spent even on failure. Every affected {term:county} loses 20 Popular support on success or 30 on failure. Unjust-war penalties remain.',
      effects:{ custom:'commons_uprising_pay_suppression' }, chance:'revolt_suppression',
      success:{ text:'The officers break up the sworn bands. The families remember who sent them.',
        effects:{ custom:'commons_uprising_suppress' } },
      failure:{ text:'The officers are driven back to the road. Their failure hardens the county against you.',
        effects:{ custom:'commons_uprising_suppression_failed' } } },
    { label:'Endure the disruption.',
      effects:{ custom:'commons_uprising_endure' } }
  ]}

);
  /* ----- end RD08: East revolt events ----- */


  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'politics';
  }
})();
