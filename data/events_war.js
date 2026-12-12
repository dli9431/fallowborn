/* =========================================================================
   Fallowborn — WAR EVENTS: councils, musters, and life on campaign.
   All carry `wartime:true`: while the player is personally at war (own
   war, soldiering in a realm at war, or riding with the liege’s host) the
   daily picker draws ONLY wartime events — ordinary life waits for peace.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.war = { eras:['late_antique','early_medieval','high_medieval'] };
  var eventEras = {
    ghw_pilgrims_under_arms:['early_medieval','high_medieval'],
    ghw_swords_seeking_banner:['early_medieval','high_medieval'],
    ghw_called:['early_medieval','high_medieval'],
    ghw_muster_complete:['early_medieval','high_medieval'],
    ghw_field_battle_won:['early_medieval','high_medieval'],
    ghw_field_battle_lost:['early_medieval','high_medieval'],
    ghw_expedition_service:['early_medieval','high_medieval'],
    ghw_expedition_danger:['early_medieval','high_medieval']
  };

FBDATA.events.push(

/* ---------- the ruler’s war (tier 4+, own banner) ---------- */
{ id:'war_peace_demand', title:'The {term:liege} demands peace', trigger:{ never:true }, wartime:true,
  contextValidator:'war_peace_demand_valid',
  text:'Your {term:liege} orders you to end the war against {enemy} by {peaceDeadline}. Refusal allows the {term:liege} to enforce the peace by war.',
  options:[
    { label:'Comply', require:{ custom:'war_peace_demand_valid' },
      desc:'End this campaign. No land changes hands; no withdrawal prestige cost. Other campaigns continue.',
      effects:{ custom:'war_peace_demand_comply' } },
    { label:'Refuse', require:{ custom:'war_peace_demand_valid' },
      desc:'Continue this campaign. The {term:liege} may wage an enforcement war against you.',
      effects:{ custom:'war_peace_demand_refuse' } }
  ]},
{ id:'war_muster', title:'The Banners Rise', trigger:{ never:true }, wartime:true,
  contextValidator:'war_event_context_valid',
  text:'War with {enemy}. Farmers, spears, and banners fill the muster yard. Your captains count the men answering your call, while the roads to {target} wait beyond the gates.',
  desc:'A host already in the field keeps its location; these preparations do not order a march. To take {target}, move a host there and maintain the siege through the required seasons.',
  options:[
    { label:'Hire mercenaries. ({money:20})', require:{ goldMin:20 }, desc:'A company of ~150 hard men, promptly paid ({money:4} a season while the host is raised).',
      effects:{ gold:-20, custom:'war_mercs', log:'Hired mercenaries for the war.' } },
    { label:'Call up every able man.', desc:'A greater {term:levy} — but the fields will miss them.',
      effects:{ custom:'war_mass', popularOpinion:-8, log:'Called a great {term:levy} to war.' } },
    { label:'Use the current muster.', desc:'Trust the spears that answered the first call.', effects:{ prestige:3, custom:'war_raise' } }
  ]},
{ id:'war_enforcement_defense', title:'The {Term:liege} Enforces the Peace', trigger:{ never:true }, wartime:true,
  contextValidator:'war_event_context_valid',
  text:'{enemy} declares war after your refusal to end an unlawful campaign. The {term:liege} marches on {target} to enforce the peace.',
  desc:'Defeat ends the offending campaign and costs you 50 prestige; it does not revoke your lands.',
  options:[
    { label:'Stand ready.', desc:'Raise a host if one can muster. An existing field host keeps its location and orders. Defeat costs 50 prestige and ends the offending campaign.', effects:{ custom:'war_raise' } }
  ]},
{ id:'war_defense_muster', title:'War Comes to You', trigger:{ never:true }, wartime:true,
  contextValidator:'war_event_context_valid',
  text:'{enemy} marches on your lands. Roads fill with carts and rumor; your captains stand in the yard, waiting for orders.',
  options:[
    { label:'Hire mercenaries. ({money:20})', require:{ goldMin:20 }, desc:'A company of ~150 hard men, promptly paid ({money:4} a season while the host is raised).',
      effects:{ gold:-20, custom:'war_mercs', log:'Hired mercenaries for the defense.' } },
    { label:'Call up every able man.', desc:'A greater {term:levy} — but the fields will miss them.',
      effects:{ custom:'war_mass', popularOpinion:-8, log:'Called a great {term:levy} to the defense.' } },
    { label:'Use the current muster.', desc:'Raise a host if one can muster. Use map orders or host automation to move it.', effects:{ prestige:2, custom:'war_raise' } }
  ]},
{ id:'war_council', title:'The War Council', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'war_event_context_valid',
  text:'Maps, candle-stubs, and hard-eyed captains. The war against {enemy} must be given its next move — and the men must see you certain of it.',
  options:[
    { label:'Hunt down their field host.', require:{ custom:'war_can_hunt' },
      desc:'Requires automatic host control, an idle host without a manual hold, and a route to the enemy. Forts may stop the march; battle begins when hostile hosts meet in one {term:county}.',
      effects:{ custom:'war_hunt' } },
    { label:'Reorganize the campaign.', desc:'Combat-effectiveness modifier: up to +15 percentage points for this campaign, capped at 110%, and +1 health. The host keeps its position, orders, and provisions.',
      effects:{ custom:'war_hold', health:1 } },
    { label:'Seek terms.', desc:'End the war now, at a price.', require:{ custom:'war_terms_affordable' },
      confirm:'war_end', effects:{ custom:'war_terms' } }
  ]},
{ id:'war_tribute_offer', title:'Envoys Under a White Flag', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'war_event_context_valid',
  text:'Beaten in the field again and again, {enemy} sends envoys under a white flag, offering peace and whatever tribute the treasury can spare. But {target} still stands untaken — and its walls will not fall to a purse.',
  options:[
    { label:'Accept peace.', desc:'Take the available tribute and end the war. An empty treasury means peace without silver.',
      confirm:'war_end', effects:{ custom:'war_accept_tribute', log:'Accepted peace and ended the war.' } },
    { label:'Press on for {target}.', desc:'Continue the war. This choice does not move your host: order it onto {target} and hold the siege. Fortifications may require more work and troops.',
      effects:{ prestige:2, custom:'war_press_on', log:'Refused tribute; the war goes on.' } }
  ]},

/* the loser’s homage (docs/designs/descent.md): queued once per war by
   FB.maybeOfferSubmission when a greater, much stronger victor has the war
   all but won — kneel and keep the land, buy the peace dear, or fight on */
{ id:'war_submission_offer', title:'Terms From the Victor’s Seat', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'war_submission_valid',
  text:'The {term:herald} of {enemy} does not gloat — greatness need not. His master’s offer is plain: kneel, swear the oaths, and this war dies here. Keep every acre, every tower, every man still breathing — held from a new lord. Or refuse, and lose them one by one.',
  options:[
    { label:'Bend the knee.', desc:'The war ends at once. Your lands remain yours — held now from {enemy}.',
      confirm:'war_end', effects:{ custom:'war_submit', log:'Swore the oaths to end a losing war.' } },
    { label:'Buy the peace with heavy tribute.', desc:'Silver where oaths would serve — {enemy} will name a conqueror’s price.',
      require:{ custom:'war_submission_tribute_affordable' },
      confirm:'war_end', effects:{ custom:'war_submission_tribute', log:'Bought off a conqueror.' } },
    { label:'Fight on.', desc:'Better a free fall than a kneeling survival.',
      effects:{ prestige:3, log:'Refused the enemy’s terms; the war goes on.' } }
  ]},

/* capture & ransom (docs/designs/descent.md): queued by FB.maybeCapturePlayer
   when the beaten player is taken in the rout. Pay, sign over a border
   county, or endure and trust to gaolers, seasons, and the war’s end */
{ id:'prison_ransom', title:'The Captor’s Price', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'A courteous letter and a heavy chain: {enemy} names the price of your freedom, and will wait — comfortably — while your household counts its silver. A prisoner of rank is an asset, and an asset can wait for its market.',
  options:[
    { label:'Pay the ransom.', require:{ custom:'prison_can_pay' }, desc:'Silver buys the key — the price scales with your dignity.',
      effects:{ custom:'prison_pay', log:'Paid a war ransom.' } },
    { label:'Offer land instead.', require:{ custom:'prison_can_cede' }, desc:'A border {term:county} signs the ransom roll. The war, mark you, goes on.',
      effects:{ custom:'prison_cede_land', log:'Ceded a {term:county} as ransom.' } },
    { label:'Rot a while.', desc:'Let them wait. Gaolers can be bribed, wars end, and chains are mortal things.',
      effects:{ prestige:-2, log:'Endured captivity.' } }
  ]},

/* ---------- riding with the liege’s host (vassals) ---------- */
{ id:'host_battle', systems:['feudal_service'], title:'The Banners Meet',
  trigger:{ flags:['with_liege_host'], isVassal:true, liegeAtWar:true, chance:0.6 }, wartime:true, weight:14, cooldown:2,
  text:'The {term:liege}’s war finds its field. Your banner has its place in the line, and great men are watching how you hold it.',
  options:[
    { label:'Fight where the press is thickest.', chance:'battle', desc:'Renown and ruin stand side by side in the press.',
      success:{ text:'Your part of the line holds, then breaks them. The {term:liege} marks it — and so does everyone else.',
        effects:{ prestige:10, opinionLiege:15, gold:4, skills:{mar:1}, warService:2 } },
      failure:{ text:'A mace finds your helm; your men drag you clear. You bled in the {term:liege}’s cause, and that too is remembered.',
        effects:{ health:-2, opinionLiege:8, prestige:2, addTrait:'scarred', warService:1,
          deathProvenance:{ kind:'battle', enemy:'liegeWar' } } } },
    { label:'Hold your ground and spend your men carefully.', desc:'A quiet day, well held, is remembered too.', effects:{ opinionLiege:5, prestige:2, skills:{mar:1}, warService:1 } }
  ]},
{ id:'host_camp', systems:['feudal_service'], title:'Fires of the Great Camp',
  trigger:{ flags:['with_liege_host'], isVassal:true, liegeAtWar:true, chance:0.5 }, wartime:true, weight:8, cooldown:2,
  text:'A war camp is a court under canvas: lords trade grievances, wagers, and promises between the watch-fires.',
  options:[
    { label:'Talk your house upward.', chance:0.6, desc:'Fine words may open doors — or close them.',
      success:{ text:'The right ears, the right words. Doors will open after this war.', effects:{ prestige:6, skills:{dip:1} } },
      failure:{ text:'You misjudge a jest at a great man’s expense. Cold looks follow you to your tent.', effects:{ prestige:-3 } } },
    { label:'Drill your men instead.', desc:'Sweat now buys blood saved later.', effects:{ skills:{mar:1}, opinionLiege:3 } },
    { label:'Rest while you can.', desc:'The war will not wait for you to wake.', effects:{ health:1 } }
  ]},
{ id:'liege_war_ends', title:'The Host Disbands',
  trigger:{ flags:['with_liege_host'], liegeAtWar:false }, wartime:true, weight:50,
  text:'The {term:liege}’s war is done. The great camp folds tent by tent, and the banners turn for home — yours among them, with honor.',
  options:[
    { label:'Home, to what waited.', desc:'The road home, with honor in your saddlebags.', effects:{ clearFlag:'with_liege_host', opinionLiege:10, prestige:8, gold:5, warService:2, log:'Came home from the {term:liege}’s war.' } }
  ]},

/* ---------- an extraordinary first-life command (newly gentle founder) ---------- */
{ id:'military_barony_victory', title:'A Banner Won in Blood',
  trigger:{ never:true }, wartime:true,
  text:'At {cname}, the contingent held to your command while the enemy host broke. Before the surviving banners, {rulername} calls the victory proof no pedigree can gainsay: the settlement of {grantSettlement} and its local works are offered to you. Each season: income {money:grantRevenue}, upkeep {money:grantUpkeep}, dues {money:grantDues}, net {money:grantNet}. You owe {grantTaxShare}% of local tax and {grantLevyShare}% of local troops. The {term:county} fort stays with the {term:count}.',
  options:[
    { label:'Accept the settlement.', desc:'Become its hereditary {term:baron} at no investiture cost. Gain 100 prestige and 20 Standing with the {term:count}. The grant is checked again before acceptance.',
      require:{ custom:'military_settlement_available' },
      effects:{ custom:'military_settlement_grant' } },
    { label:'Ask for the victor’s purse instead.', desc:'Take wealth and renown, but remain {term:gentry}.',
      effects:{ gold:100, prestige:25, standingRealm:-5, log:'Refused a battlefield {term:barony} for the victor’s purse.' } },
    { label:'Decline the reward.', desc:'Let the victory stand without changing your station.',
      effects:{ prestige:15, standingRealm:5 } }
  ]},

{ id:'military_victory_purse', title:'Victory Honored', trigger:{ never:true }, wartime:true,
  text:'Your victory earns thanks from your patron, but no eligible settlement remains to grant. Your station is unchanged.',
  options:[{ label:'Accept the victory purse.', desc:'Gain {money:100} and 25 prestige.',
    effects:{ gold:100, prestige:25 } },
    { label:'Decline the reward.', effects:{ prestige:15 } }] },

/* ---------- life on campaign (soldiers and levied men) ---------- */
{ id:'camp_forage', title:'Empty Wagons',
  trigger:{ careerRoles:['arms'], realmAtWar:true, chance:0.4 }, wartime:true, weight:8, cooldown:2,
  text:'The supply wagons are late again, and the host eats the countryside as it goes. A farmstead ahead has full cribs and frightened eyes.',
  options:[
    { label:'Take what the host needs.', desc:'Their hunger against yours — and yours is armed.', effects:{ gold:2, piety:-4, popularOpinion:-3 } },
    { label:'Pay for what you take.', require:{ goldMin:2 }, desc:'A clear conscience, at market price.', effects:{ gold:-2, piety:5 } },
    { label:'March hungry.', desc:'An empty belly, but a clean one.', effects:{ health:-1, piety:2 } }
  ]},
{ id:'night_sortie', title:'Volunteers for the Night',
  trigger:{ careerRoles:['arms'], realmAtWar:true, flags:['seen_battle'], chance:0.3 }, wartime:true, weight:7, cooldown:3,
  text:'The captain wants men for a night raid on the enemy pickets — quiet feet, quick knives, and no promises about the morning.',
  options:[
    { label:'Step forward.', chance:'battle', desc:'Loot and stories favor the bold — if the dark allows.',
      success:{ text:'Fires in the dark, cut ropes, panicked horses. You are back before dawn with loot and a story.',
        effects:{ gold:5, prestige:6, skills:{mar:1} } },
      failure:{ text:'A sentry’s cry, a running fight in the dark. You crawl back to the lines bleeding.',
        effects:{ health:-2, addTrait:'scarred', prestige:2 } } },
    { label:'Let braver fools go.', desc:'The cautious live to be levied again.', effects:{ } }
  ]},
{ id:'camp_fires', title:'The Long Wait',
  trigger:{ careerRoles:['arms'], realmAtWar:true, chance:0.4 }, wartime:true, weight:6, cooldown:2,
  text:'Armies are mostly waiting. Around the fires the veterans dice, wrestle, and retell battles that grow with every telling.',
  options:[
    { label:'Dice with the veterans.', require:{ notFaithProps:{ abstentions:'gambling' } }, chance:0.5, desc:'The bones care nothing for your purse.',
      success:{ text:'The bones favor you tonight.', effects:{ gold:3, skills:{int:1} } },
      failure:{ text:'The bones do not.', effects:{ gold:-3 } } },
    { label:'Wrestle for the camp’s honor.', chance:0.5, desc:'Win a name, or eat the mud.',
      success:{ text:'You pin a man twice your size while the fires roar approval.', effects:{ prestige:4, skills:{mar:1} } },
      failure:{ text:'You eat mud to great applause.', effects:{ health:-1 } } },
    { label:'Listen, and learn the old tricks.', desc:'Old soldiers’ tales are lessons in disguise.', effects:{ skills:{mar:1} } }
  ]},
{ id:'campaign_fear_before_dawn', title:'Before the Horns',
  trigger:{ careerRoles:['arms'], realmAtWar:true, flags:['seen_battle'], chance:0.3 }, wartime:true, weight:7, cooldown:4,
  text:'Before dawn the word passes down the line: battle today. Your hands will not stop shaking. No one speaks of fear, which leaves it everywhere.',
  options:[
    { label:'Name the fear, then master it.', desc:'Courage is what remains after fear is admitted.', effects:{ prestige:3, skills:{mar:1} } },
    { label:'Ask for the most dangerous place.', chance:'battle', desc:'Valor may burn the fear out — or burn you with it.',
      success:{ text:'You are first across the ditch and still standing when the line follows.', effects:{ prestige:9, skills:{mar:1}, warService:1 } },
      failure:{ text:'A spear finds the gap beneath your arm. The line advances over you.', effects:{ health:-2, prestige:2, warService:1, deathProvenance:{kind:'battle',enemy:'realmWar'} } } },
    { label:'Find duty with the baggage.', desc:'Safer work, if the others let you forget why you chose it.', effects:{ prestige:-3 } }
  ]},
{ id:'campaign_wound_watch', title:'The Wound Will Not Close',
  trigger:{ careerRoles:['arms'], realmAtWar:true, flags:['seen_battle'], healthMax:7, chance:0.25 }, wartime:true, weight:6, cooldown:4,
  text:'The old wound has opened beneath sweat and mail. The surgeon says one quiet week may close it; the captain says the line is already short.',
  options:[
    { label:'Report to the surgeon.', desc:'Protect your health and accept the muttering.', effects:{ health:1, prestige:-2 } },
    { label:'Bind it tight and stay in line.', chance:0.65, desc:'Your reputation rises if the body holds.',
      success:{ text:'The binding holds through the march. The veterans begin to use your name.', effects:{ prestige:6, warService:1 } },
      failure:{ text:'Blood soaks the binding before noon.', effects:{ health:-2, prestige:2 } } }
  ]},
{ id:'campaign_orders_in_mud', title:'Two Orders in the Rain',
  trigger:{ careerRoles:['arms'], realmAtWar:true, flags:['sergeant'], chance:0.25 }, wartime:true, weight:6, cooldown:4,
  text:'One officer orders your file to the ford; another shouts for it at the ridge. Rain eats both voices while the soldiers wait for yours.',
  options:[
    { label:'Choose the ford and take the blame.', chance:0.6, desc:'A clear wrong order can be better than two right ones.',
      success:{ text:'The ford holds. By dusk even the angry officer calls it judgment.', effects:{ prestige:7, skills:{mar:1}, warService:1 } },
      failure:{ text:'The ford becomes a trap, and your name travels back with the wounded.', effects:{ prestige:-5, health:-1 } } },
    { label:'Hold until the officers agree.', desc:'Discipline preserved; opportunity surrendered.', effects:{ prestige:-1, skills:{int:1} } }
  ]},
{ id:'campaign_camp_fever', title:'Heat Beneath the Blanket',
  trigger:{ careerRoles:['arms'], realmAtWar:true, chance:0.22 }, wartime:true, weight:6, cooldown:5,
  text:'A sour fever moves from tent to tent. Men who marched yesterday cannot stand today, and tonight your own skin feels too hot.',
  options:[
    { label:'Go to the infirmary before it worsens.', desc:'Lose a little standing and perhaps save your life.', effects:{ health:-1, setFlag:'ill', prestige:-1 } },
    { label:'Keep the watch and say nothing.', chance:0.55, desc:'The body may master it. The camp may remember.',
      success:{ text:'By dawn the fever breaks and you are still at your post.', effects:{ prestige:5, health:-1 } },
      failure:{ text:'You collapse against the spear-rack before relief comes.', effects:{ health:-2, setFlag:'ill' } } }
  ]},
{ id:'campaign_name_on_the_roll', title:'A Name the Captain Knows',
  trigger:{ careerRoles:['arms'], realmAtWar:true, flags:['seen_battle'], prestigeMin:25, chance:0.2 }, wartime:true, weight:5, cooldown:6,
  text:'The captain reads the night-watch roll, pauses at your name, and looks up. Around you, strangers now know whom he means.',
  options:[
    { label:'Use the name to steady the new men.', desc:'Reputation becomes responsibility.', effects:{ prestige:5, skills:{dip:1}, warService:1 } },
    { label:'Use it to claim a better share.', desc:'A famous hand can reach deeper into the purse.', effects:{ gold:4, prestige:-1 } }
  ]},

/* ---------- the ruler’s camp (random wartime happenings) ---------- */
{ id:'host_discipline', systems:['feudal_service'], title:'Plunder in the Baggage',
  trigger:{ flags:['with_liege_host'], isVassal:true, liegeAtWar:true, chance:0.4 }, wartime:true, weight:7, cooldown:2,
  text:'Two of your men are dragged before you with a farmwife’s silver in their packs. The camp watches to see what your banner is worth.',
  options:[
    { label:'Hang them before the tents.', desc:'Order at the end of a rope.', effects:{ opinionLiege:8, prestige:2, popularOpinion:-2 } },
    { label:'Flog them and repay the woman.', desc:'Justice, with mercy and a little silver.', effects:{ gold:-2, opinionLiege:4, piety:3 } },
    { label:'“Spoils of war.” Look away.', desc:'The camp remembers what you forgive.', effects:{ piety:-4, prestige:-2 } }
  ]},
{ id:'war_deserters', title:'Empty Bedrolls',
  trigger:{ tierMin:3, atWar:true, custom:'war_deserters_due', chance:0.35 }, wartime:true, warStatus:true, weight:9, cooldown:2,
  text:'After a recent defeat and {warLosses} recorded campaign losses, the morning count wavers. {hostMen} soldiers still stand beneath the banner, but men are slipping home to harvests, wives, and unfinished lives.',
  options:[
    { label:'Hunt them down and hang one.', desc:'Combat-effectiveness modifier: up to +4 percentage points for this campaign, capped at 110%. No troops return or leave.', effects:{ custom:'war_discipline_deserters', prestige:3, popularOpinion:-5 } },
    { label:'Clear the arrears. ({money:deserterPay})', require:{ custom:'war_can_pay_deserters' }, desc:'Pay the displayed arrears for up to +8 percentage points of combat effectiveness, capped at 110%. Troop count and provisions stay unchanged.', effects:{ custom:'war_pay_deserters' } },
    { label:'Let the faint-hearted go.', desc:'Between {deserterMinPercent}% and {deserterMaxPercent}% of the field host desert. Campaign condition stays unchanged.', effects:{ custom:'war_desert', prestige:-2 } }
  ]},
{ id:'war_grain_seller', title:'Grain for the Host',
  trigger:{ tierMin:3, atWar:true, custom:'war_live_host', chance:0.2 }, wartime:true, warStatus:true, weight:7, cooldown:4,
  text:'A merchant brings loaded grain wagons to the camp. Behind him, the drivers watch your hungry soldiers and wait for the bargaining to begin.',
  desc:'Buying or seizing the cargo refills this campaign’s largest field host’s carried provisions immediately. A full reserve cannot hold more; each choice shows the actual refill available.',
  options:[
    { label:'Pay him. ({money:8})', require:{ goldMin:8 }, desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ gold:-8, custom:'war_supply' } },
    { label:'Seize the grain wagons.', chance:0.6, desc:'Success grants +{warProvisions} provisions immediately. Failure lowers the campaign combat-effectiveness modifier by up to 10 percentage points.',
      success:{ text:'The captured grain fills the host’s supply carts; the merchant curses your name in three ports.', effects:{ custom:'war_supply', prestige:-2, piety:-3 } },
      failure:{ text:'His men refuse, and the quarrel leaves the camp in greater disorder.', effects:{ custom:'war_thin', prestige:-3 } } },
    { label:'Refuse the offer.', desc:'Combat-effectiveness modifier: up to -10 percentage points for this campaign, with a minimum of 50%. No troops or food are removed.', effects:{ custom:'war_thin' } }
  ]},
{ id:'war_pay_chest', title:'The Pay Chest Is Light',
  trigger:{ tierMin:3, atWar:true, custom:'war_host_under_pressure', chance:0.28 }, wartime:true, warStatus:true, weight:7, cooldown:3,
  text:'The paymaster opens a chest that should be heavy and is not. The host has already suffered; another promise may sound like an insult.',
  options:[
    { label:'Pay for the quartermaster’s provisions. ({money:10})', require:{ goldMin:10 }, desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ gold:-10, custom:'war_supply', prestige:2 } },
    { label:'Put the officers before the ranks.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', prestige:1 } },
    { label:'Issue another promise.', desc:'Combat-effectiveness modifier: up to -8 percentage points for this campaign, with a minimum of 50%. No troops are removed.', effects:{ custom:'war_disorder', prestige:-2 } }
  ]},
{ id:'war_camp_discipline', title:'A Knife Between Companies',
  trigger:{ tierMin:3, atWar:true, custom:'war_live_host', chance:0.22 }, wartime:true, warStatus:true, weight:6, cooldown:3,
  text:'A quarrel between two companies ends with a knife in the mud and both sides reaching for spears. The whole camp waits on the judgment.',
  options:[
    { label:'Judge the killers in public.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', prestige:3, popularOpinion:-2 } },
    { label:'Make both companies drill together.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', skills:{mar:1} } },
    { label:'Let their captains settle it.', desc:'Combat-effectiveness modifier: up to -8 percentage points for this campaign, with a minimum of 50%. No troops are removed.', effects:{ custom:'war_disorder', prestige:-2 } }
  ]},
{ id:'war_officers_divided', title:'Captains at Cross Purposes',
  trigger:{ tierMin:3, atWar:true, custom:'war_campaign_deep', chance:0.2 }, wartime:true, warStatus:true, weight:6, cooldown:4,
  text:'The senior captains no longer argue about roads. They argue about who will be blamed for the road already taken.',
  options:[
    { label:'Set one command and own it.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', prestige:3, skills:{mar:1} } },
    { label:'Balance every grievance.', chance:0.55, desc:'Diplomacy may reconcile them; failure deepens campaign disorder.',
      success:{ text:'Each captain leaves heard, and all leave with the same written order.', effects:{ custom:'war_discipline', skills:{dip:1} } },
      failure:{ text:'Each hears a different promise and distrusts the others more.', effects:{ custom:'war_disorder', prestige:-2 } } }
  ]},
{ id:'war_camp_followers', title:'The Road Behind the Host',
  trigger:{ tierMin:3, atWar:true, custom:'war_live_host', chance:0.18 }, wartime:true, warStatus:true, weight:5, cooldown:4,
  text:'Smiths, laundresses, traders, children, gamblers, and wounded men stretch the camp into a second army. They feed the host and slow it in equal measure.',
  options:[
    { label:'License the camp market.', desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ gold:3, custom:'war_supply', popularOpinion:1 } },
    { label:'Drive away everyone without a spear.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', prestige:-2, popularOpinion:-2 } },
    { label:'Leave the road to govern itself.', desc:'Combat-effectiveness modifier: up to -8 percentage points for this campaign, with a minimum of 50%. No troops are removed.', effects:{ custom:'war_disorder' } }
  ]},
{ id:'war_local_requisition', title:'The Villages Bar Their Doors',
  trigger:{ tierMin:3, atWar:true, custom:'war_host_abroad', chance:0.25 }, wartime:true, warStatus:true, weight:7, cooldown:3,
  text:'The host stands on enemy soil and the nearby villages hide grain, carts, and livestock. Your foragers ask how much law follows a banner across the border.',
  options:[
    { label:'Pay for every sack. ({money:6})', require:{ goldMin:6 }, desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ gold:-6, custom:'war_supply', piety:2 } },
    { label:'Raid the village stores.', desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ custom:'war_supply', gold:3, piety:-3, prestige:-2 } },
    { label:'Leave the villages in peace.', desc:'Combat-effectiveness modifier: up to -10 percentage points for this campaign, with a minimum of 50%. No troops or food are removed.', effects:{ custom:'war_thin', piety:2 } }
  ]},

/* ---------- the whole war: objectives, allies, exhaustion, and peace ---------- */
{ id:'war_objective_council', title:'What Is This War For?',
  trigger:{ tierMin:3, atWar:true, custom:'war_objective_under_debate', chance:0.2 }, wartime:true, warStatus:true, weight:6, cooldown:4,
  text:'The captains point at {target}; the treasurer points at the empty columns beside it. What began as one clean objective now carries a dozen private ambitions.',
  options:[
    { label:'Name {target}, and nothing beyond it.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', prestige:3 } },
    { label:'Promise the host whatever it can take.', desc:'Combat-effectiveness modifier: up to -8 percentage points for this campaign, with a minimum of 50%. No troops are removed.', effects:{ gold:4, custom:'war_disorder', piety:-3 } },
    { label:'Gather provisions before pressing on.', desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ custom:'war_supply', popularOpinion:2, prestige:-3 } }
  ]},
{ id:'war_allied_hesitation', title:'An Ally Counts the Cost',
  trigger:{ tierMin:3, atWar:true, custom:'war_has_allied_host', chance:0.22 }, wartime:true, warStatus:true, weight:7, cooldown:4,
  text:'Your ally’s captain says {alliedMen} spears were promised for defense, not for every road the campaign might choose. Their camp is already packing.',
  options:[
    { label:'Pay their disputed costs. ({money:8})', require:{ goldMin:8 }, desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ gold:-8, custom:'war_supply' } },
    { label:'Call on the honor of their oath.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', prestige:3 } },
    { label:'Let them march home.', desc:'Their men leave the live host and campaign condition falls; both losses appear in the outcome.', effects:{ custom:'war_allied_withdrawal', prestige:-2 } }
  ]},
{ id:'war_enemy_concessions', title:'A Lesser Offer from the Enemy',
  trigger:{ tierMin:3, atWar:true, custom:'war_enemy_offer_possible', chance:0.18 }, wartime:true, warStatus:true, weight:5, cooldown:4,
  text:'Enemy envoys offer prisoners, wagons, and a purse — not peace, and not {target}, but enough to test whether the war’s purpose is still worth its price.',
  options:[
    { label:'Exchange prisoners and take the wagons.', desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ gold:5, custom:'war_supply', piety:2 } },
    { label:'Take only the wounded home.', desc:'Mercy helps public resolve without altering either army ledger.', effects:{ popularOpinion:3, piety:3 } },
    { label:'Send them back unheard.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', prestige:2 } }
  ]},
{ id:'war_public_exhaustion', title:'The Roll Counts Empty Houses',
  trigger:{ tierMin:3, atWar:true, custom:'war_campaign_exhausted', chance:0.28 }, wartime:true, warStatus:true, weight:8, cooldown:3,
  text:'Four seasons and more have passed. At home, rents arrive late, fields go short of hands, and every household tally seems to count someone beneath your banner.',
  options:[
    { label:'Buy provisions from households at home. ({money:8})', require:{ goldMin:8 }, desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ gold:-8, popularOpinion:5, custom:'war_supply' } },
    { label:'Demand one more effort.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', popularOpinion:-7, prestige:2 } },
    { label:'Acknowledge the cost in public.', desc:'Combat-effectiveness modifier: up to -10 percentage points for this campaign, with a minimum of 50%. No troops or food are removed.', effects:{ popularOpinion:3, custom:'war_thin', prestige:-2 } }
  ]},
{ id:'war_occupation_policy', title:'Under Your Banner',
  trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'war_event_context_valid',
  text:'The siege works bite into {target}. Farms and streets behind your lines now answer to soldiers who ask whether they are conquerors, guests, or thieves.',
  options:[
    { label:'Protect market, shrine, and field.', require:{ goldMin:4 }, desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ gold:-4, custom:'war_discipline', piety:4, popularOpinion:2 } },
    { label:'Requisition under written receipts.', desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ custom:'war_supply', prestige:-1 } },
    { label:'Let fear shorten the siege.', desc:'Combat-effectiveness modifier: up to -8 percentage points for this campaign, with a minimum of 50%. No troops are removed.', effects:{ gold:7, custom:'war_disorder', piety:-6, popularOpinion:-4 } }
  ]},
{ id:'war_negotiated_withdrawal', title:'A Road Out of the War',
  trigger:{ tierMin:3, atWar:true, custom:'war_negotiation_possible', chance:0.24 }, wartime:true, warStatus:true, weight:7, cooldown:3,
  text:'A neutral household offers safe conduct, an exchange of captives, and an end without triumph. The road home is open now; another defeat may close it.',
  options:[
    { label:'Negotiate the withdrawal.', desc:'End the war now with a smaller prestige loss than abandoning it unilaterally.', confirm:'war_end', effects:{ custom:'war_negotiated_withdrawal' } },
    { label:'Use the talks to obtain provisions.', desc:'Immediate provisions +{warProvisions} points for this campaign’s largest field host, capped at 100%.', effects:{ custom:'war_supply', prestige:-1 } },
    { label:'Break off the talks.', desc:'Combat-effectiveness modifier: up to +6 percentage points for this campaign, capped at 110%. Later events can change it.', effects:{ custom:'war_discipline', prestige:2 } }
  ]},

/* ---------- battles on the map (hosts meeting in a province, js/armies.js) ---------- */
{ id:'field_battle_won', title:'Battle — the Field Is Yours', trigger:{ never:true }, wartime:true,
  text:'Steel and shouting at {cname} — and when the lines part it is their banner that falls back, their dead that thicken the ground. Your host holds the field.',
  options:[
    { label:'Tend the wounded, and count the spoils.', desc:'Savor it; the crows already do.', effects:{ prestige:8, skills:{mar:1} } }
  ]},
{ id:'field_battle_lost', title:'Battle — the Day Is Lost', trigger:{ never:true }, wartime:true,
  text:'The line bent, then broke at {cname}. You are borne away with the remnant of your host — bloodied, beaten, but breathing.',
  options:[
    { label:'Rally who you can in the dark.', desc:'Live now; be avenged later.', effects:{ gold:-4, health:-1, prestige:-4,
      deathProvenance:{ kind:'battle', province:'context', enemy:'war' } } }
  ]},
/* variants for a host with men-at-arms: the hard core earns a mention */
{ id:'field_battle_won_steel', title:'Battle — the Field Is Yours', trigger:{ never:true }, wartime:true,
  text:'Steel and shouting at {cname} — the {term:levy} wavered, but your men-at-arms stood like a wall and it was their banner that fell back, their dead that thickened the ground. Your host holds the field.',
  options:[
    { label:'Tend the wounded, and count the spoils.', desc:'Savor it; the crows already do.', effects:{ prestige:8, skills:{mar:1} } }
  ]},
{ id:'field_battle_lost_steel', title:'Battle — the Day Is Lost', trigger:{ never:true }, wartime:true,
  text:'The {term:levy} broke first at {cname}, as {term:levy} will. Your men-at-arms sold their ground dearly and formed the rearguard that bore you off — bloodied, beaten, but breathing.',
  options:[
    { label:'Rally who you can in the dark.', desc:'Live now; be avenged later.', effects:{ gold:-4, health:-1, prestige:-4,
      deathProvenance:{ kind:'battle', province:'context', enemy:'war' } } }
  ]},

/* ---------- holy wars: field offers and queued campaign reports ---------- */
{ id:'ghw_pilgrims_under_arms', systems:['great_holy_wars'], title:'{Term:pilgrim.other} Under Arms',
  trigger:{ custom:'ghw_has_field_host', chance:0.01 },
  wartime:true, weight:2, cooldown:36,
  text:'{Term:pilgrim.other}, penitents, and younger sons come straggling beneath the sacred banners. They have brought their own spears and little else, asking only for a place in the line.',
  options:[
    { label:'Give them a place in the line.',
      desc:'120 volunteers join as {term:levy} without a recruitment fee. Their supplies still add about {money:0.6} to seasonal logistics.',
      effects:{ custom:'ghw_recruit_volunteers',
        log:'Accepted armed {term:pilgrim.other} into the holy war host.' } }
  ]},
{ id:'ghw_swords_seeking_banner', systems:['great_holy_wars'], title:'Swords Seeking a Banner',
  trigger:{ custom:'ghw_has_field_host', goldMin:15, chance:0.25 },
  wartime:true, weight:10, cooldown:4,
  text:'The great camp draws fighting men who own no banner of their own. Three companies send captains to your fire, each naming a different price for service in the holy war.',
  options:[
    { label:'Hire the mercenary company. ({money:15})',
      require:{ goldMin:15 },
      desc:'150 mercenaries join the current host; their contract adds {money:4} to seasonal logistics.',
      effects:{ gold:-15, custom:'ghw_recruit_mercenaries',
        log:'Hired a mercenary company for the holy war.' } },
    { label:{
        default:'Take the landless {term:knight.other} into service. ({money:20})',
        muslim:'Take the landless horsemen into service. ({money:20})',
        pagan:'Take the landless champions into service. ({money:20})'
      },
      require:{ goldMin:20 },
      desc:'75 seasoned cavalry join the current host, adding about {money:1.5} to seasonal logistics.',
      effects:{ gold:-20, custom:'ghw_recruit_knights',
        log:{
          default:'Took landless {term:knight.other} into service for the holy war.',
          muslim:'Took landless horsemen into service for the holy war.',
          pagan:'Took landless champions into service for the holy war.'
        } } },
    { label:'Take on the adventurers. ({money:25})',
      require:{ goldMin:25 },
      desc:'100 men-at-arms join the current host, adding about {money:2} to seasonal logistics.',
      effects:{ gold:-25, custom:'ghw_recruit_adventurers',
        log:'Took a band of adventurers into service for the holy war.' } },
    { label:'Send them in search of another banner.',
      desc:'Keep your coin and the host you already have.',
      effects:{} }
  ]},
{ id:'ghw_called', systems:['great_holy_wars'],
  title:{ forms:{ select:'value', param:'campaignType', cases:{
    crusade:'A Crusade Is Called',
    jihad:'The Caliph Calls a Jihad',
    sacred:'A Sacred War Is Called',
    other:'A Holy War Is Called'
  }}},
  trigger:{ never:true }, wartime:true,
  text:{ forms:{ select:'value', param:'campaignType', cases:{
    crusade:'{caller} calls the Christian faithful to a Crusade for {kingdom}. Preachers carry the summons and rulers take the cross. The banners have 180 days to gather.',
    jihad:'The Caliph calls the faithful to Jihad for {kingdom}. Across the Muslim realms, preachers carry the summons and rulers take the vow. The armies have 180 days to gather.',
    sacred:'{caller} calls a Sacred War for {kingdom}. Sacred oaths pass from shrine to hall as warriors gather beneath their banners. The hosts have 180 days to gather.',
    other:'{caller} calls the faithful to a holy war for {kingdom}. Preachers carry the summons from court to court, and the armies have 180 days to gather.'
  }}},
  options:[
    { label:'The summons is heard.',
      desc:'Eligible {term:freeholder.other} and rulers can answer from the Deeds tab during the 180-day gathering.',
      effects:{} }
  ]},
{ id:'ghw_muster_complete', systems:['great_holy_wars'],
  title:{ forms:{ select:'value', param:'campaignType', cases:{
    crusade:'The Crusade Begins',
    jihad:'The Jihad Begins',
    sacred:'The Sacred War Begins',
    other:'The Holy War Begins'
  }}},
  trigger:{ never:true }, wartime:true,
  text:{ forms:{ select:'value', param:'campaignType', cases:{
    crusade:'The 180 days of preaching and preparation are ended. The crusading hosts stand beneath their banners, and {leader} takes command for the march on {kingdom}.',
    jihad:'The 180 days of preaching and preparation are ended. The armies of the jihad stand beneath their banners, and {leader} takes command for the march on {kingdom}.',
    sacred:'The 180 days of oaths and preparation are ended. The hosts of the Sacred War stand beneath their banners, and {leader} takes command for the march on {kingdom}.',
    other:'The 180 days of preaching and preparation are ended. The gathered hosts stand beneath their banners, and {leader} takes command for the march on {kingdom}.'
  }}},
  options:[
    { label:'Let the armies march.',
      desc:'The campaign is active and the gathered hosts are now in the field.',
      effects:{} }
  ]},
{ id:'ghw_field_battle_won', systems:['great_holy_wars'], title:'A Victory for the Faith', trigger:{ never:true }, wartime:true,
  text:'The opposing host breaks at {cname}. Your banner remains among the victorious ranks, and every campfire carries the tale before nightfall.',
  options:[
    { label:'Give thanks, then tend the wounded.', desc:'Your service is written into the campaign’s reckoning.',
      effects:{ prestige:8, piety:4, skills:{mar:1} } }
  ]},
{ id:'ghw_field_battle_lost', systems:['great_holy_wars'], title:'The Faithful Are Driven Back', trigger:{ never:true }, wartime:true,
  text:'Your camp’s line buckles at {cname}. You escape with the remnant while the enemy holds the field.',
  options:[
    { label:'Rally beneath the nearest banner.', desc:'The campaign is not decided by one bloody day.',
      effects:{ health:-1, prestige:-3, deathProvenance:{ kind:'battle', province:'context' } } }
  ]},
{ id:'ghw_expedition_service', systems:['great_holy_wars'], title:'A Season Beneath the Banners',
  trigger:{ never:true }, wartime:true,
  text:'You pass a season in the great host: dusty marches, cold watches, and the endless labor that keeps an army together.',
  options:[
    { label:'Continue your service.', desc:'Quiet duty still counts when the spoils are divided.',
      effects:{ custom:'ghw_service_safe', piety:1 } }
  ]},
{ id:'ghw_expedition_danger', systems:['great_holy_wars'], title:'Beyond the Campfires',
  trigger:{ never:true }, wartime:true,
  text:'Scouts need volunteers to cross dangerous ground before dawn. Success would bring useful intelligence; failure may leave no road home.',
  options:[
    { label:'Go with the scouts.', chance:'battle', desc:'Risk blood for a larger share of the campaign’s honor.',
      success:{ text:'You return with prisoners and a sure account of the enemy road.',
        effects:{ custom:'ghw_service_danger', prestige:5, skills:{mar:1} } },
      failure:{ text:'The patrol is discovered. You crawl back after a running fight in the dark.',
        effects:{ custom:'ghw_service_safe', health:-2, prestige:1,
          deathProvenance:{ kind:'battle', province:'player' } } } },
    { label:'Remain with the baggage.', desc:'Safe service is service nonetheless.',
      effects:{ custom:'ghw_service_safe', piety:1 } }
  ]},

/* ----- RD12: captivity profile events ----- */
{ id:'prison_ransom_byzantine', title:'The Imperial Cage', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'{enemy} holds you under guard while imperial clerks weigh your rank against the border truces. Gold, a border {term:county}, or a child sent as surety may open the gate.',
  options:[
    { label:'Pay the ransom.', require:{ custom:'prison_can_pay' }, desc:'Coin buys your freedom at the court’s fixed tariff.',
      effects:{ custom:'prison_pay', log:'Paid an imperial war ransom.' } },
    { label:'Give a child as hostage.', require:{ custom:'prison_can_hostage' }, desc:'Your youngest eligible child stays at the captor’s court as surety.',
      effects:{ custom:'prison_give_hostage', log:'Left a child as hostage for release.' } },
    { label:'Cede a border county.', require:{ custom:'prison_can_cede' }, desc:'Sign over a frontier {term:county} to buy your liberty.',
      effects:{ custom:'prison_cede_land', log:'Ceded a {term:county} for freedom.' } },
    { label:'Endure the cell.', desc:'Wait out the war and watch for an exchange.',
      effects:{ prestige:-2, log:'Endured imperial captivity.' } }
  ]},
{ id:'prison_treatment_cloister', title:'The Tonsure Offered', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'Envoys from {enemy} bring a quiet offer: lay down your claim to arms, take monastic vows, and walk out of the prison gate.',
  options:[
    { label:'Take the vows and go free.', desc:'Quit captivity without paying coin, at the cost of your standing.',
      effects:{ custom:'prison_release', prestige:-8, piety:4, log:'Took monastic vows to leave captivity.' } },
    { label:'Refuse the cowl.', desc:'Remain a prisoner of war rather than bow to the cloister.',
      effects:{ prestige:2, log:'Refused monastic confinement.' } }
  ]},
{ id:'prison_treatment_mutilation', title:'The Emperor’s Mark', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'Guards enter your cell with iron and brazier. {enemy} intends to make sure you never again command a rival host.',
  options:[
    { label:'Endure the blade.', desc:'Survive the punishment and keep your life.',
      effects:{ health:-2, prestige:-10, addTrait:'scarred', log:'Suffered mutilation in captivity.' } }
  ]},
{ id:'prison_ransom_muslim', title:'The Ransom Roll', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'{enemy} keeps you in honorable custody while envoys negotiate an exchange. Silver, a child of your house as surety, or a border {term:county} will settle the account.',
  options:[
    { label:'Pay the ransom.', require:{ custom:'prison_can_pay' }, desc:'Count out the silver agreed for your station.',
      effects:{ custom:'prison_pay', log:'Paid ransom for release.' } },
    { label:'Send a hostage.', require:{ custom:'prison_can_hostage' }, desc:'Leave a child as pledge while truces are sworn.',
      effects:{ custom:'prison_give_hostage', log:'Gave a hostage for release.' } },
    { label:'Cede a border county.', require:{ custom:'prison_can_cede' }, desc:'Yield a {term:county} to close the account.',
      effects:{ custom:'prison_cede_land', log:'Ceded a {term:county} as ransom.' } },
    { label:'Wait for the exchange.', desc:'Trust to seasonal prisoner exchanges and redemption.',
      effects:{ prestige:-1, log:'Awaited prisoner exchange.' } }
  ]},
{ id:'prison_treatment_redemption', title:'The Mediators of Redemption', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'Merchants and pious mediators arrive at {enemy}’s camp with funds raised for the redemption of captives. They offer to include your name in the exchange.',
  options:[
    { label:'Accept redemption and ride home.', desc:'Leave captivity free without paying from your own chest.',
      effects:{ custom:'prison_release', log:'Redeemed from captivity through mediators.' } },
    { label:'Decline and wait on your own house.', desc:'Refuse charity and remain under guard.',
      effects:{ prestige:2, log:'Refused charitable redemption.' } }
  ]},
{ id:'prison_release_exchange', title:'A Truce on the Frontier', trigger:{ never:true }, wartime:true,
  text:'Messengers ride in under white banners: your name has been called in a seasonal exchange of captives, and the gate stands open.',
  options:[
    { label:'Return to your banners.', desc:'Take the road home.',
      effects:{ prestige:1, log:'Returned home in a prisoner exchange.' } }
  ]},
{ id:'prison_ransom_customary', title:'Wergild and Surety', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'{enemy}’s elders and war-leaders name the price of your blood and liberty: silver, a child kept as surety for your oath, or border land.',
  options:[
    { label:'Pay the wergild.', require:{ custom:'prison_can_pay' }, desc:'Settle the captor’s price in coin.',
      effects:{ custom:'prison_pay', log:'Paid wergild for release.' } },
    { label:'Give a child as surety.', require:{ custom:'prison_can_hostage' }, desc:'Your youngest eligible child stays until the peace holds.',
      effects:{ custom:'prison_give_hostage', log:'Gave a hostage as surety.' } },
    { label:'Yield a border county.', require:{ custom:'prison_can_cede' }, desc:'Surrender a {term:county} to satisfy the kin-price.',
      effects:{ custom:'prison_cede_land', log:'Ceded a {term:county} as surety.' } },
    { label:'Bide your time.', desc:'Endure the hall’s watch and wait for an opening.',
      effects:{ prestige:-2, log:'Endured captivity.' } }
  ]},
{ id:'prison_ransom_steppe', title:'Herds and Tribute', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'At {enemy}’s camp the khagan’s stewards reckon your worth in tribute, horses, and oaths. Pay the equivalent in silver, leave a child as hostage, or yield border grazing.',
  options:[
    { label:'Pay the tribute in silver.', require:{ custom:'prison_can_pay' }, desc:'Settle the tribute owed for herds and liberty.',
      effects:{ custom:'prison_pay', log:'Paid tribute for release.' } },
    { label:'Leave a child as hostage.', require:{ custom:'prison_can_hostage' }, desc:'Send a child to the camp as surety for your word.',
      effects:{ custom:'prison_give_hostage', log:'Left a hostage at the steppe camp.' } },
    { label:'Cede a border county.', require:{ custom:'prison_can_cede' }, desc:'Yield a {term:county} as tribute.',
      effects:{ custom:'prison_cede_land', log:'Ceded a {term:county} as tribute.' } },
    { label:'Wait for a chance to slip away.', desc:'Watch the horse lines for a moonless night.',
      effects:{ prestige:-2, log:'Endured captivity in the camp.' } }
  ]},
{ id:'prison_treatment_sale', title:'The Slave Dealers', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'Traders bound for distant garrisons inspect the captives in {enemy}’s camp. Without kin or household to stand for you, they bid for your service.',
  options:[
    { label:'Be led away with the coffle.', require:{ custom:'prison_sale_open' }, desc:'Lose your holdings and enter service abroad.',
      effects:{ custom:'prison_sell', log:'Sold from war captivity into distant service.' } },
    { label:'Refuse and endure the irons.', desc:'Remain in the camp’s custody.',
      effects:{ health:-1, prestige:-3, log:'Refused sale and endured captivity.' } }
  ]},
{ id:'prison_ransom_late_roman', title:'The Commander’s Surety', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'{enemy} holds you under military guard. Their officers demand coin for your ransom, a child as hostage for the peace, or a frontier {term:county}.',
  options:[
    { label:'Pay the ransom.', require:{ custom:'prison_can_pay' }, desc:'Pay the fixed sum for your release.',
      effects:{ custom:'prison_pay', log:'Paid military ransom.' } },
    { label:'Deliver a hostage.', require:{ custom:'prison_can_hostage' }, desc:'Leave a child as surety for the peace.',
      effects:{ custom:'prison_give_hostage', log:'Delivered a hostage for release.' } },
    { label:'Cede a border county.', require:{ custom:'prison_can_cede' }, desc:'Sign over a frontier {term:county}.',
      effects:{ custom:'prison_cede_land', log:'Ceded a {term:county} for release.' } },
    { label:'Wait under guard.', desc:'Endure custody and await exchange or escape.',
      effects:{ prestige:-2, log:'Endured military custody.' } }
  ]},
{ id:'prison_ransom_gothic', title:'Oath and Kin-Price', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'{enemy}’s court demands a formal composition: silver for your freedom, a child of your blood as hostage, or a border {term:county}.',
  options:[
    { label:'Pay the composition.', require:{ custom:'prison_can_pay' }, desc:'Pay the price set by custom.',
      effects:{ custom:'prison_pay', log:'Paid composition for release.' } },
    { label:'Give a child as hostage.', require:{ custom:'prison_can_hostage' }, desc:'Your child remains as surety for your oath.',
      effects:{ custom:'prison_give_hostage', log:'Gave a hostage for release.' } },
    { label:'Cede a border county.', require:{ custom:'prison_can_cede' }, desc:'Yield a {term:county} to settle the claim.',
      effects:{ custom:'prison_cede_land', log:'Ceded a {term:county} as composition.' } },
    { label:'Wait out the war.', desc:'Endure the hall’s custody.',
      effects:{ prestige:-2, log:'Endured captivity.' } }
  ]},
{ id:'prison_ransom_sasanian', title:'The Shah’s Ward', trigger:{ never:true }, wartime:true, warStatus:true,
  contextValidator:'prison_still',
  text:'{enemy}’s officials keep you in guarded quarters while envoys settle your worth. Gold, a child as surety, or a frontier {term:county} will secure your release.',
  options:[
    { label:'Pay the ransom.', require:{ custom:'prison_can_pay' }, desc:'Pay the court’s assessed ransom.',
      effects:{ custom:'prison_pay', log:'Paid ransom to the court.' } },
    { label:'Leave a child as hostage.', require:{ custom:'prison_can_hostage' }, desc:'Your child stays at court as surety.',
      effects:{ custom:'prison_give_hostage', log:'Left a child as hostage.' } },
    { label:'Cede a border county.', require:{ custom:'prison_can_cede' }, desc:'Yield a frontier {term:county}.',
      effects:{ custom:'prison_cede_land', log:'Ceded a {term:county} for freedom.' } },
    { label:'Wait in custody.', desc:'Endure guarded confinement until peace or exchange.',
      effects:{ prestige:-2, log:'Endured guarded confinement.' } }
  ]}
/* ----- end RD12 ----- */
);


  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'war';
    if (eventEras[FBDATA.events[i].id]) FBDATA.events[i].eras = eventEras[FBDATA.events[i].id];
  }
})();
