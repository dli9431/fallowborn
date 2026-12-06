/* =========================================================================
   Fallowborn — COUNCIL EVENTS: the royal council at king/emperor tier.
   The great officers of the crown serve, flatter, and scheme. Triggers and
   effects named council_* live in js/council.js; the body itself forms in
   FB.councilEnsure. See docs/designs/council.md.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.council = { eras:['late_antique','early_medieval','high_medieval'] };

FBDATA.events.push(

/* ---- flattery & favor-seeking: the sycophants at the board ---- */
{ id:'council_flattery', systems:['royal_council'], title:'Honey at the {Term:council} Board',
  trigger:{ tierMin:6, custom:'council_has_sycophant', chance:0.14 }, weight:6, cooldown:6,
  text:'One of your councillors — all smiles and low bows — waylays you after the sitting with a small gift and large praise: your wisdom, your justice, your very profile on the coinage. He wants something, of course. They always do.',
  options:[
    { label:'Receive him graciously.', desc:'Flattery is cheap; let him feel heard.', effects:{ gold:8, prestige:2, custom:'council_flatter_kind' } },
    { label:'Send the flatterer off.', desc:'A {term:king} who feeds sycophants breeds them.', effects:{ custom:'council_flatter_cold' } }
  ]},
{ id:'council_gift', systems:['royal_council'], title:'A Token of Esteem',
  trigger:{ tierMin:6, custom:'council_has_sycophant', chance:0.12 }, weight:5, cooldown:8,
  text:'A devoted councillor sends a casket to your chamber: silver, and a letter protesting — at tedious length — that loyalty like his needs no reward. It is, of course, itemized.',
  options:[
    { label:'Accept with thanks.', desc:'Accept the offered {money:20}, whatever the motive.', effects:{ custom:'council_gift_take' } },
    { label:'Decline it with honor.', desc:'Some gifts cost more than they pay.', effects:{ prestige:3, custom:'council_gift_wave' } }
  ]},
{ id:'council_petition', systems:['royal_council'], title:'A Councillor’s Suit',
  trigger:{ tierMin:6, custom:'council_has_members', chance:0.13 }, weight:6, cooldown:6,
  text:'One of the great officers lingers after the business is done: his roof timbers are rotten, his second son needs a company of spears, his cousin’s widow — it hardly matters. Office, he hints, should carry some profit.',
  options:[
    { label:'Open the purse. ({money:20})', require:{ goldMin:20 }, desc:'A bought friend is still a friend.', effects:{ gold:-20, custom:'council_pet_grant' } },
    { label:'Sympathy, and nothing else.', desc:'The treasury is not a tit for officers.', effects:{ custom:'council_pet_deny' } }
  ]},
{ id:'council_demand_office', systems:['royal_council'], title:'The Empty Chair',
  trigger:{ tierMin:6, isLiege:true, custom:'council_has_unseated', chance:0.12 }, weight:6, cooldown:8,
  text:'An ambitious {term:vassal} makes his case in public, voice carrying: has he not served? Is his house not great? Every eye at court turns to see whether the crown rewards merit — or can be seen to refuse it.',
  options:[
    { label:'Raise him to the {term:council}.', desc:'Better a schemer watched at your board than whispering in his hall.', effects:{ custom:'council_seat_demand_yes' } },
    { label:'Refuse him, coldly.', desc:'The crown gives; it is not taken from.', effects:{ custom:'council_seat_demand_no', prestige:2 } }
  ]},

/* ---- the schemers: ambition with a grievance ---- */
{ id:'council_scheme_discovered', systems:['royal_council'], title:'The {Term:chamberlain}’s Whisper',
  trigger:{ tierMin:6, custom:'council_scheme_watched', chance:0.12 }, weight:7, cooldown:6,
  text:'Your {Term:chamberlain} asks for a private word, and lays it out with a clerk’s calm: letters intercepted, retainers quietly paid, a seat at your board measuring you for a shroud. One of your own great officers weaves against the crown.',
  options:[
    { label:'Drag him from the board in disgrace.', desc:'Let every magnate watch what becomes of plotters.', effects:{ custom:'council_scheme_punish', prestige:2 } },
    { label:'Show him you know — and spare him.', desc:'A forgiven traitor is a debtor for life. Usually.', effects:{ custom:'council_scheme_mercy', prestige:-2 } }
  ]},
{ id:'council_scheme_strikes', systems:['royal_council'], title:'Knives in the Dark',
  trigger:{ tierMin:6, custom:'council_scheme_ripe', chance:0.12 }, weight:7, cooldown:6,
  text:'It begins with small things: a tax convoy that never arrives, your orders mysteriously delayed, a song about the {term:king}’s weakness in the {term:alehouse.other} of your own capital. Somewhere on your {term:council}, ambition has stopped waiting.',
  options:[
    { label:'Hunt the spider yourself.', desc:'Your own agents against his — intrigue answers intrigue.', chance:'skill_int',
      success:{ text:'Your agents bring you names, letters, witnesses. The spider sits at your own board — and now the whole court knows it.', effects:{ custom:'council_scheme_rooted', prestige:3 } },
      failure:{ text:'Your agents find only dead ends and dead witnesses. The whispers grow bolder, and the treasury lighter.', effects:{ gold:-25, prestige:-6 } } },
    { label:'Endure it.', desc:'A crown that jumps at shadows looks afraid of everything.', effects:{ gold:-20, prestige:-5, custom:'council_scheme_fest' } }
  ]},

/* ---- the charter: how barons limit a king ---- */
{ id:'council_charter', systems:['royal_council'], title:'The Charter of Liberties',
  trigger:{ tierMin:6, custom:'council_charter_due', chance:0.4 }, weight:9, cooldown:12,
  text:'They come to you together — the whole {term:council}, unsmiling, with a parchment already drafted. Extraordinary taxes without consent. Revocations without judgment. They ask — the word "ask" doing heavy work — that the crown bind itself by charter to govern with its great officers, as {term:king.other} are meant to govern.',
  options:[
    { label:'Seal the charter.', desc:'Yield a little power now, keep the crown and their love.',
      requiresTech:'representative_estates', showWhenTechLocked:true,
      effects:{ custom:'council_charter_seal', prestige:-5, log:'Sealed a charter of liberties for the great {term:council}.' } },
    { label:'Tear it up before their faces.', desc:'The crown answers to {term:deity}, not to its own servants.', chance:0.5,
      success:{ text:'The {term:council} submits, and you retain your authority without a charter.', effects:{ custom:'council_defy_hold', prestige:5 } },
      failure:{ text:'Your refusal drives a councillor into armed rebellion.', effects:{ custom:'council_defy_fail' } } }
  ]},

/* ---- the working council ---- */
{ id:'council_feud', systems:['royal_council'], title:'Quarrel at the Board',
  trigger:{ tierMin:6, custom:'council_two_members', chance:0.12 }, weight:5, cooldown:8,
  text:'Two of your great officers have not spoken in a month, and today the quarrel spills onto the {term:council} table — an old boundary, an older insult, voices rising. Both look to you. Both will remember who you favored.',
  options:[
    { label:'Side with the one in the right.', desc:'Justice first; the loser must swallow it.', effects:{ custom:'council_feud_side' } },
    { label:'Make them shake hands like children.', desc:'A {term:king}’s patience, firmly applied.', chance:'skill_dip',
      success:{ text:'You talk them around the table and out the far side of it. They leave laughing — at you, a little, but together.', effects:{ custom:'council_feud_peace', prestige:3 } },
      failure:{ text:'Your mediation convinces each that you favor the other. Masterful.', effects:{ custom:'council_feud_fail' } } }
  ]},
{ id:'council_war_chest', systems:['royal_council'], title:'A Subsidy for the War',
  trigger:{ tierMin:6, atWar:true, custom:'council_has_members', chance:0.3 }, wartime:true, weight:7, cooldown:3,
  text:'The great officers sit in council on the war: the realm bleeds, they say, and the realm’s silver should bleed with it. They offer a subsidy from their own coffers — for the duration, and not, they make clear, as a precedent. It is absolutely a precedent.',
  options:[
    { label:'Take the subsidy gratefully.', desc:'Their coin, their strings — but the war needs both.', effects:{ custom:'council_war_chest' } },
    { label:'Refuse: the crown funds its own wars.', desc:'Independence is bought one refusal at a time.', effects:{ prestige:3 } }
  ]},

/* ---- authored institution consequences: charter, service, domain, faith ---- */
{ id:'council_market_charter', systems:['royal_council'], title:'The Charter at the {Term:exchequer}',
  trigger:{ tierMin:6, custom:'council_market_charter_due', chance:0.12 },
  weight:6, cooldown:10,
  text:'The Treasurer lays two petitions beside the accounts. {Term:guild} masters ask for fixed tolls and protected stalls; their rivals offer ready silver for the same privileges without the inconvenient limits. The seal can make either bargain law.',
  options:[
    { label:'Publish a measured market charter. ({money:15})',
      require:{ goldMin:15 },
      requiresTech:['urban_markets','authenticated_seals'], showWhenTechLocked:true,
      desc:'Pay for clerks and enforcement; trade grows under rules everyone can read.',
      effects:{ gold:-15, popularOpinion:4,
        custom:'council_market_concession',
        addModifier:{id:'market_charter'} } },
    { label:'Sell the privilege to the highest {term:guild}.',
      requiresTech:['urban_markets','authenticated_seals'], showWhenTechLocked:true,
      desc:'The treasury gains at once; the villages pay for the favoritism.',
      effects:{ gold:25, popularOpinion:-10,
        custom:'council_market_prerogative',
        addModifier:{id:'market_charter'} } },
    { label:'Refuse both petitions and keep the old tolls.',
      desc:'No charter, no concession, and no agreement over who may collect.',
      effects:{ prestige:2, custom:'council_toll_refusal',
        addModifier:{id:'contested_tolls'} } }
  ]},
{ id:'council_muster_burden', systems:['royal_council'], title:'The {Term:constable}’s Muster Roll',
  trigger:{ tierMin:6, realmAtWar:true, custom:'council_muster_due', chance:0.22 },
  wartime:true, weight:8, cooldown:6,
  text:'The {Term:constable} spreads the muster roll across the board. One more {term:levy} from the crown {term:county} would stiffen the host, but the {Term:almoner} warns that {term:plough.other} already stand idle and every extra spear leaves a hungry household.',
  options:[
    { label:'Call the extraordinary muster.',
      desc:'More spears now; the burden and its duration are written plainly.',
      effects:{ popularOpinion:-5, custom:'council_muster_impose',
        addModifier:{id:'muster_burden'} } },
    { label:'Confirm a temporary {term:levy} exemption.',
      desc:'Keep the {term:county}’s hands at home and accept a smaller host.',
      effects:{ prestige:-2, custom:'council_muster_concede',
        addModifier:{id:'levy_exemption'} } },
    { label:'Fund patrols and supply officers instead. ({money:18})',
      require:{ goldMin:18 },
      desc:'Protect the roads feeding the host without another call on the fields.',
      effects:{ gold:-18, prestige:3, custom:'council_muster_supply',
        addModifier:{id:'roads_patrolled'} } }
  ]},
{ id:'council_domain_pressure', systems:['royal_council','feudal_service'], title:'Too Much in the Crown’s Hand',
  trigger:{ tierMin:6, custom:'council_domain_pressure_due', chance:0.18 },
  weight:7, cooldown:8,
  text:'The {term:council} returns to the {term:county.other} held in your own hand. The rolls are too long, the judgments late, and every magnate can count the {term:fief.other} the crown has not granted. They recommend that you prepare a {term:county} for {term:enfeoffment}.',
  options:[
    { label:'Open the grant rolls and prepare an orderly transfer. ({money:10})',
      require:{ goldMin:10 },
      desc:'No land changes hands here. The existing Governance grant flow remains the only way to name and confirm a recipient.',
      effects:{ gold:-10, prestige:3, custom:'council_domain_prepare',
        addModifier:{id:'roads_patrolled'},
        log:'Ordered the {term:council} to prepare an orderly grant.' } },
    { label:'Confirm the {term:county}’s customs while you consider.',
      desc:'A charter buys patience without pretending that a grant has already occurred.',
      requiresTech:'customary_law', showWhenTechLocked:true,
      effects:{ prestige:-3, custom:'council_domain_custom',
        addModifier:{id:'custom_confirmed'} } },
    { label:'The crown grants when the crown chooses.',
      desc:'Keep every {term:county} for now and let the refusal settle into local resentment.',
      effects:{ popularOpinion:-7, custom:'council_domain_refuse',
        addModifier:{id:'settlement_grudge'} } }
  ]},
{ id:'council_sanctuary_claim', systems:['royal_council'], title:'Sanctuary and Service',
  trigger:{ tierMin:6, custom:'council_sanctuary_due', chance:0.11 },
  weight:6, cooldown:12,
  text:'The {holy} asks the {Term:almoner} to confirm the {temple}’s old sanctuary from {term:levy} and toll. The {Term:chamberlain} calls the claim convenient invention; outside the doors, petitioners wait to learn whether sacred custom still restrains the crown.',
  options:[
    { label:'Confirm sanctuary from the muster.',
      desc:'Honor the sacred claim and write the local {term:levy} concession in full.',
      effects:{ piety:8, popularOpinion:5,
        custom:'council_sanctuary_confirm',
        addModifier:{id:'levy_exemption'} } },
    { label:'Tax the immunity and close the argument.',
      desc:'Ready coin for the crown, followed by a toll dispute no seal quite settles.',
      effects:{ gold:12, piety:-8,
        custom:'council_sanctuary_tax',
        addModifier:{id:'contested_tolls'} } },
    { label:'Fund alms and patrol the {term:pilgrim} roads. ({money:16})',
      require:{ goldMin:16 },
      desc:'Public relief and guarded roads answer both the {Term:almoner} and the market.',
      effects:{ gold:-16, piety:4,
        custom:'council_sanctuary_relief',
        addModifier:{id:'roads_patrolled'} } }
  ]},
{ id:'council_wise_counsel', systems:['royal_council'], title:'Good Counsel',
  trigger:{ tierMin:6, custom:'council_has_members', chance:0.10 }, weight:4, cooldown:8,
  text:{ forms:{ select:'value', param:'faithFamily', cases:{
    muslim:'For once, the {term:council} earns its keep: the {Term:seneschal}’s tidy ledgers, the {Term:almoner}’s quiet wisdom, a long evening of actual governance. It is almost pleasant. You understand why your grandfather trusted it.',
    other:'For once, the {term:council} earns its keep: the {Term:seneschal}’s tidy ledgers, the {Term:almoner}’s quiet wisdom, a long evening of actual governance. It is almost pleasant. You understand why your grandfather drank.'
  } } },
  options:[
    { label:'Note it, and them, with favor.', desc:'Good servants should know they are seen.', effects:{ prestige:3, research:5 } }
  ]},

/* ---- the protagonist’s deliberate counter-scheme ---- */
{ id:'plot_council_counter', systems:['royal_council'], title:'The Magnate’s Letters',
  trigger:{ never:true }, contextValidator:'plot_event_context_valid',
  text:'The intercepted letters name {rulername} of {rname}: payments to singers, promises to dissatisfied captains, careful guesses at how long your crown would survive a bad harvest. The evidence is real. How honestly you use it is another question.',
  options:[
    { label:'Expose the scheme before the full {Term:council}.', chance:'plot',
      desc:'Drive this exact scheming officer from the board if the evidence holds.',
      success:{ text:'Seal follows witness follows payment. {rulername} cannot explain the chain, and the chair is emptied in disgrace.',
        effects:{ custom:'plot_council_expose', prestige:4, skills:{int:1} } },
      failure:{ text:'The chain breaks at the final witness. {rulername} survives, and every magnate sees the crown reaching without proof.',
        effects:{ custom:'plot_council_failure', gold:-12, prestige:-8 } } },
    { label:'Show {rulername} the letters in private.',
      desc:'Trade leniency for warmer Standing and lower {term:crown_authority}.',
      effects:{ custom:'plot_council_mercy', prestige:-3 } },
    { label:'Add one letter that was never written.', chance:'skill_int',
      desc:'A manufactured charge may finish the case, or turn the whole board against the crown.',
      success:{ text:'The false link sits neatly among the true ones. Nobody questions the complete chain.',
        effects:{ custom:'plot_council_manufacture', piety:-5 } },
      failure:{ text:'The ink is too fresh. The true evidence is buried beneath the exposed forgery.',
        effects:{ custom:'plot_council_failure', gold:-12, prestige:-10, piety:-5 } } },
    { label:'Lock the letters away.', desc:'The ordinary {Term:council} crisis may still come.',
      effects:{ custom:'plot_end' } }
  ]}
);


  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'council';
  }
})();
