/* =========================================================================
   Fallowborn — WORLD EVENTS: raids, plagues, portents, the levy.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.world = { eras:['late_antique','early_medieval','high_medieval'] };
  var eventEras = {
    raiders_come:['early_medieval','high_medieval'],
    historic_raid:['early_medieval','high_medieval'],
    historic_raid_pursuit:['early_medieval','high_medieval'],
    historic_raid_captive:['early_medieval','high_medieval'],
    wandering_skald:['early_medieval','high_medieval'],
    papal_absolution_petition:['early_medieval','high_medieval']
  };

FBDATA.events.push(

{ id:'raiders_come', title:'Sails on the Horizon',
  trigger:{ tierMax:2, coastal:true, religionGroup:'christian', yearMin:790, yearMax:1000, chance:0.12 }, childhood:true, weight:8, cooldown:8,
  text:'Dragon-prowed ships ground on the shingle and armed men pour out, moving with terrible practice toward the village and its {term:temple}.',
  options:[
    { label:'Flee to the woods with what you can carry.', desc:'Better a lighter purse than a shallow grave.', effects:{ gold:-5, health:0, log:'Survived a raid by hiding.' } },
    { label:'Stand with the {term:levy} at the bridge.', require:{ minAge:16 }, desc:'Glory if the line holds; a wound and ashes if it breaks.', chance:0.45,
      success:{ text:'Against all odds the bridge holds. The raiders take their dead and go. You are a hero.', effects:{ prestige:15, skills:{mar:2}, addTrait:'brave', log:'Helped repel northmen raiders!' } },
      failure:{ text:'The line breaks in moments. You wake wounded among the ashes.', effects:{ health:-3, gold:-8, addTrait:'scarred' } } },
    { label:'Hide in the {term:temple} and pray.', desc:'{god} may shield the {term:altar} — or the raiders may look there first.', chance:0.5,
      success:{ text:'The raiders, laden elsewhere, pass the {term:temple} by. A miracle, plainly.', effects:{ piety:8 } },
      failure:{ text:'The {term:temple} is exactly where they went first.', effects:{ gold:-10, health:-2 } } }
  ]},

/* ---------- extraordinary captive raid: rare, portable, and personal -----
   The opening selector freezes both the historically flavored attacker and a
   captor county. Clean escape, escape after plunder, captivity/serfdom, and a
   final lethal gamble all remain explicit player outcomes across the chain. */
{ id:'historic_raid', once:true, childhood:true,
  title:{ forms:{ select:'value', param:'raidProfile', cases:{
    northmen:'The Wolf-Sails',
    cross_banners:'Crosses in the Dust',
    saxon_host:'Men from the March',
    steppe_riders:'Hooves at Dawn',
    rus_raiders:'Oars on the River',
    rival_raiders:'The Enemy Comes',
    other:'Raiders at Dawn'
  }}},
  trigger:{ tierMax:2, chance:0.035 }, weight:2, cooldown:32,
  contextSelector:'historic_raider',
  text:{ forms:{ select:'value', param:'raidProfile', cases:{
    northmen:'A horn sounds from the shore road. Northmen are already among the outlying roofs, driving livestock toward their ships and binding whoever cannot outrun them.',
    cross_banners:'Cross-bannered riders break from the frontier road — Greek and Frankish steel moving faster than any {term:levy}. They strip the fields and rope captives behind the remounts.',
    saxon_host:'Mail-shirted men from the Christian marches pour across the boundary behind a cross and a lord’s pennon. They burn the shrine, seize cattle, and bind the living for labor.',
    steppe_riders:'Mounted raiders fan across the fields before sunrise. Arrows drive the village from cover while rawhide loops wait for anyone run down in the open.',
    rus_raiders:'Long river-boats grind into the reeds. Rus raiders come ashore with axes, ropes, and merchants’ weights — plunder for the boats, captives for the road east.',
    rival_raiders:'An enemy war-band falls upon the settlement at dawn. They came for portable wealth and living hands, and they mean to leave before any lord can gather men.',
    other:'Raiders reach the settlement at dawn, taking portable wealth and binding anyone too slow to flee.'
  }}},
  options:[
    { label:'Take the old paths into cover.',
      desc:'Move quietly before panic fills every lane.', chance:'skill_int',
      success:{ text:'You lie still while the search passes within speaking distance. At dusk the household slips home with every person and possession intact.',
        effects:{ log:'Escaped a slave raid without loss.' } },
      failure:{ text:'A dog barks, a child cries out, or a branch moves at the wrong moment. The raiders turn toward you and the quiet flight becomes a chase.',
        effects:{ queue:'historic_raid_pursuit' } } },
    { label:'Leave the cart and every heavy thing.',
      desc:'The household may escape if its property is made easier to catch.',
      effects:{ custom:'raid_plunder', log:'Escaped a slave raid after abandoning household wealth.' } },
    { label:'Break through before the ring closes.',
      desc:'Speed and violence may win a clean road — or draw every pursuer.', chance:'battle',
      success:{ text:'One hard rush opens a gap. The raiders close too late, and the household reaches cover without leaving so much as a bundle behind.',
        effects:{ prestige:4, log:'Broke through a raiding line and escaped without loss.' } },
      failure:{ text:'The first line gives, but a second closes behind it. You are driven away from the settlement with the raiders at your heels.',
        effects:{ queue:'historic_raid_pursuit' } } }
  ]},

{ id:'historic_raid_pursuit', trigger:{ never:true }, childhood:true,
  contextValidator:'historic_raid_context_valid',
  title:{ forms:{ select:'value', param:'raidProfile', cases:{
    northmen:'The Hunt Inland',
    cross_banners:'Riders on the Track',
    saxon_host:'Hounds of the March',
    steppe_riders:'No Shelter from Hooves',
    rus_raiders:'Axes in the Reeds',
    rival_raiders:'The Hunt Closes',
    other:'The Hunt Closes'
  }}},
  text:{ forms:{ select:'value', param:'raidProfile', cases:{
    northmen:'The Northmen spread through the woods in practiced pairs, reading broken fern and mud while the ship horns answer behind them.',
    cross_banners:'The frontier riders trade horses and keep coming. Their scouts point out every fresh print while the captive column gathers on the road.',
    saxon_host:'March hounds take the scent and mail rings behind them. The raiders shout that the living are worth more than the dead.',
    steppe_riders:'The riders loose arrows beside your feet, herding rather than killing. Fresh ponies wait beyond the ridge; they can hunt longer than you can run.',
    rus_raiders:'The Rus beat through the reeds toward you while their companions pole loaded boats upstream. Rope collars hang ready from their belts.',
    rival_raiders:'The war-band divides to sweep both sides of the track. You hear captives being counted behind them.',
    other:'The raiders divide to sweep both sides of the track. You hear captives being counted behind them.'
  }}},
  options:[
    { label:'Scatter and leave the bundles in the track.',
      desc:'Give the hunters property to gather while people vanish separately.',
      effects:{ custom:'raid_plunder', log:'Escaped raiders by sacrificing household wealth.' } },
    { label:'Crawl under the deadfall and wait for dark.',
      desc:'Stillness against men trained to find frightened people.', chance:'skill_int',
      success:{ text:'Boots pass, return, and finally fade. Darkness gives you a clean road home, and the household has lost nothing but daylight.',
        effects:{ log:'Outwaited raiders and escaped without loss.' } },
      failure:{ text:'A spear probes the leaves. Hands drag you into the open and drive you toward the other captives.',
        effects:{ queue:'historic_raid_captive' } } },
    { label:'Turn on the nearest pursuer.',
      desc:'Break one link in the chain before the others reach you.', chance:'battle',
      success:{ text:'The nearest pursuer falls. By the time the others understand, you are beyond their cordon and carrying everything you began with.',
        effects:{ prestige:5, log:'Fought free of raiders without loss.' } },
      failure:{ text:'The blow is caught. A club drops you to your knees, and when sight returns your wrists are bound with the rest.',
        effects:{ queue:'historic_raid_captive' } } }
  ]},

{ id:'historic_raid_captive', trigger:{ never:true }, childhood:true,
  contextValidator:'historic_raid_context_valid',
  title:{ forms:{ select:'value', param:'raidProfile', cases:{
    northmen:'Bound for the Ships',
    cross_banners:'Bound for the Frontier',
    saxon_host:'Bound for the March',
    steppe_riders:'Bound Behind the Herd',
    rus_raiders:'Bound for the River',
    rival_raiders:'Bound for a Foreign {Term:county}',
    other:'Bound for a Foreign {Term:county}'
  }}},
  text:{ forms:{ select:'value', param:'raidProfile', cases:{
    northmen:'A rope joins your wrists to the captive file. The Northmen say those who reach the ships alive will work fields in {destination}; anyone who cannot keep pace will be left beside the road.',
    cross_banners:'The captive line turns toward the frontier. The riders speak of estates in {destination} that need hands, and of no road back once your name enters a master’s tally.',
    saxon_host:'The march-men bind the household into their column. Beyond the boundary, they say, the fields of {destination} will have new laborers before winter.',
    steppe_riders:'A rawhide thong fixes you behind the remounts. The riders point toward {destination}, where captives are divided among tents, farms, and buyers.',
    rus_raiders:'The captives are packed beside the plunder and turned toward the boats. At {destination}, the Rus say, labor and living bodies both have a price.',
    rival_raiders:'The captives are bound for {destination}, where the victorious will divide property and people together.',
    other:'The captives are bound for {destination}, where the victorious will divide property and people together.'
  }}},
  options:[
    { label:'Submit to the rope and keep the household alive.',
      desc:'Captivity, dispossession, and bondage in {destination} — but survival.',
      effects:{ custom:'raid_enslave', log:'Was carried away in a raid and bound to the land.' } },
    { label:'Run when the column crosses broken ground.',
      desc:'One last chance at freedom. Failure is a killing blow.', chance:0.25,
      success:{ text:'You wrench free in the confusion. The guards take what falls from you, but darkness and rough ground hide the living.',
        effects:{ custom:'raid_plunder', log:'Escaped a captive column after losing household wealth.' } },
      failure:{ text:'The guard catches you before the slope ends. The blow is deliberate, final, and meant as a lesson to every captive still standing.',
        effects:{ health:-10, deathProvenance:{ kind:'raid', province:'context' },
          log:'Died attempting to escape a raiding column.' } } },
    { label:'Show the dealers how well you ride and fight.',
      desc:'They sell you to a Muslim ruler’s guard. You lose all you own and train as a bound recruit. You can win your freedom there and rise. Relatives who live with you are bound in the same city.',
      require:{ custom:'captive_sale_open' }, manualOnly:true,
      effects:{ custom:'captive_sold', log:'Was taken by raiders and sold to a ruler’s guard.' } }
  ]},

{ id:'levy_call', title:'The {Term:levy} Is Called',
  trigger:{ tierMax:1, sex:'m', minAge:16, maxAge:45, realmAtWar:true, notFlags:['on_campaign'], careerRoles:['labor','craft','trading'], chance:0.35 }, weight:12, cooldown:8,
  text:'War. The {term:reeve} reads the summons at the {temple} door: every able man of {province} to muster with spear, shield, and three weeks’ bread.',
  options:[
    { label:'March with the {term:levy}.', desc:'Three weeks’ bread, and whatever the war leaves of you.', effects:{ setFlag:'on_campaign', profession:'soldier', setFlag2:'was_civilian', log:'Marched to war with the {term:levy}.' } },
    { label:'Pay a stranger to march in your place.', require:{ goldMin:10 }, desc:'Silver buys another man’s courage, and the village’s contempt.', effects:{ gold:-10, prestige:-2 } },
    { label:'Hide until the muster passes.', desc:'A hayloft is no fortress if the {term:reeve} knows his business.', chance:0.6,
      success:{ text:'You dodge the {term:levy} — and the war.', effects:{ prestige:-5 } },
      failure:{ text:'Dragged from the hayloft and marched off in a rope collar.', effects:{ setFlag:'on_campaign', profession:'soldier', setFlag2:'was_civilian', prestige:-8, popularOpinion:-5 } } }
  ]},
{ id:'campaign_ends', title:'The War Lets You Go',
  trigger:{ flags:['on_campaign'], realmAtWar:false }, wartime:true, weight:40,
  text:'Peace, or something shaped like it. The host disbands, and the survivors trudge home to their fields, changed.',
  options:[
    { label:'Home again.', desc:'The fields kept, and so did you.', effects:{ clearFlag:'on_campaign', restoreProfession:true, gold:4, log:'Came home from the war.' } }
  ]},
{ id:'pestilence_arrives', title:'The Pestilence',
  trigger:{ chance:0.02, notFlags:['plague_here'], yearMin:870 }, childhood:true, weight:6, cooldown:40,
  text:{ default:'It came with the traders, they say. First the fever, then the marks, then the bells. The pestilence has reached {province}.',
    muslim:'It came with the traders, they say. First the fever, then the marks, then the wailing. The pestilence has reached {province}.',
    pagan:'It came with the traders, they say. First the fever, then the marks, then the pyres. The pestilence has reached {province}.',
    jewish:'It came with the traders, they say. First the fever, then the marks, then the wailing. The pestilence has reached {province}.',
    zoroastrian:'It came with the traders, they say. First the fever, then the marks, then the wailing. The pestilence has reached {province}.',
    buddhist_476:'It came with the traders, they say. First the fever, then the marks, then the pyres. The pestilence has reached {province}.',
    buddhist_711:'It came with the traders, they say. First the fever, then the marks, then the pyres. The pestilence has reached {province}.',
    brahmanical_476:'It came with the traders, they say. First the fever, then the marks, then the pyres. The pestilence has reached {province}.',
    hindu_711:'It came with the traders, they say. First the fever, then the marks, then the pyres. The pestilence has reached {province}.',
    jain:'It came with the traders, they say. First the fever, then the marks, then the pyres. The pestilence has reached {province}.' },
  options:[
    { label:'{god} preserve us.', desc:'There is little to do now but bar the door and pray.',
      effects:{ setFlag:'plague_here', piety:3,
        marketShock:{ id:'pestilence', source:'pestilence', provinceId:'home',
          production:-0.18, demand:-0.10, flow:-0.30, severe:true, seasons:12 },
        log:'Pestilence reached {province}.' } }
  ]},
{ id:'pestilence_rages', title:'The Dying Time',
  trigger:{ flags:['plague_here'], chance:0.6 }, wartime:true, childhood:true, weight:20, cooldown:2,
  text:'Carts in the lanes, lime on the doors. Every family has a grave to dig; some have no one left to dig it.',
  options:[
    { label:'Shut your household away.', desc:'Hide from the sickness and hope it passes your door.', chance:0.75,
      success:{ text:'The sickness passes your door.', effects:{ gold:-3 } },
      failure:{ text:'It finds a crack. The fever takes you.', effects:{ health:-3, setFlag:'ill' } } },
    { label:'Help bury the dead.', require:{ societalRoles:['serf','commoner','gentry'] },
      desc:'The village will remember — if the fever does not claim you too.', chance:0.55,
      success:{ text:'Grim work, holy work. The village will not forget.', effects:{ piety:12, prestige:8, popularOpinion:10 } },
      failure:{ text:'The dead share their sickness with the living.', effects:{ piety:8, health:-3, setFlag:'ill' } } },
    { label:'Flee to another province.', require:{ societalRoles:['serf','commoner','gentry'] },
      desc:{ forms:{ select:'value', param:'faithFamily', cases:{
        muslim:'Somewhere the wailing is not heard. Perhaps.',
        jewish:'Somewhere the wailing is not heard. Perhaps.',
        zoroastrian:'Somewhere the wailing is not heard. Perhaps.',
        pagan:'Somewhere the pyres are not burning. Perhaps.',
        christian:'Somewhere the bells are not ringing. Perhaps.',
        other:'Somewhere the wailing is not heard. Perhaps.'
      }}}, effects:{ moveRandom:true, gold:-5, clearFlag:'plague_here', log:'Fled the pestilence.' } },
    { label:'Organize burial crews. ({money:10})',
      require:{ societalRoles:['lord','crowned'], goldMin:10 },
      desc:'Pay, protection, and firm orders can keep the dead from the lanes.',
      effects:{ gold:-10, piety:10, prestige:8, popularOpinion:10 } },
    { label:'Close the roads and isolate the sick.',
      require:{ societalRoles:['lord','crowned'] },
      desc:'Harsh boundaries may save the wider realm.',
      effects:{ popularOpinion:-6, prestige:5 } }
  ]},
{ id:'pestilence_ends',
  title:{ forms:{ select:'value', param:'faithFamily', cases:{
    muslim:'The Wailing Falls Silent',
    jewish:'The Wailing Falls Silent',
    zoroastrian:'The Wailing Falls Silent',
    pagan:'The Pyres Burn Low',
    christian:'The Bells Fall Silent',
    other:'The Wailing Falls Silent'
  }}},
  trigger:{ flags:['plague_here'], chance:0.3 }, wartime:true, childhood:true, weight:10,
  text:'A season passes with no new graves. Thin, wary, the survivors of {province} step into the sun and count who remains.',
  options:[ { label:'It is over.', desc:'Count the living and begin again.',
    effects:{ clearFlag:'plague_here', piety:5,
      marketShock:{ id:'pestilence', source:'plague_recovery',
        provinceId:'home', production:0.10, flow:0.15, seasons:8 },
      log:'The pestilence ended.' } } ]},
{ id:'comet', title:'A Hairy Star',
  trigger:{ chance:0.03 }, childhood:true, weight:3, cooldown:60,
  text:'A comet drags its burning hair across the night sky. Preachers cry doom; wise women sell charms; everyone looks up.',
  options:[
    { label:'An omen of my rise.', desc:'Let the heavens burn for you.', effects:{ prestige:5 } },
    { label:'A warning to repent.', desc:'Best to kneel while there is still time.', effects:{ piety:8 } },
    { label:'A rock in the sky.', desc:'Astronomers have written of stranger things.', effects:{ skills:{lea:1} } }
  ]},
{ id:'wandering_skald', title:'The Storyteller',
  trigger:{ chance:0.1 }, weight:4, cooldown:12,
  text:{ forms:{ select:'value', param:'societalRole', cases:{
    serf:'A traveling singer works the crowd by the fire — wars in far lands, {term:king.other} dead and crowned, and a rumor for every purse.',
    commoner:'A traveling singer draws a crowd in the square with wars, coronations, and rumors from distant roads.',
    gentry:'A traveling singer is admitted to the {term:manor} fire with songs from courts and battlefields beyond your ken.',
    lord:'A celebrated singer asks leave to perform in your hall, carrying news disguised as verse.',
    crowned:'A singer from distant courts performs before the throne, each polished verse trailing an unpolished rumor.',
    other:'A traveling singer brings songs and rumors from distant roads.'
  }}},
  options:[
    { label:'Buy him ale for the news.', require:{ goldMin:1, notFaithProps:{ abstentions:'alcohol' } }, desc:'A little silver, a lot of the world.', effects:{ gold:-1, skills:{dip:1}, worldNews:true } },
    { label:'Buy him supper for the news.', require:{ goldMin:1, faithProps:{ abstentions:'alcohol' } }, desc:'A full belly loosens any tongue.', effects:{ gold:-1, skills:{dip:1}, worldNews:true } },
    { label:'Tell him YOUR story.', desc:'Songs could carry your name — or bury it in his.', chance:0.4,
      success:{ text:'He weaves your deeds into his tale. Your name will travel roads you never will.', effects:{ prestige:8 } },
      failure:{ text:'He improves your story until it is no longer yours, then leaves.', effects:{ } } }
  ]},
{ id:'conversion_pressure', title:'The New Faith',
  trigger:{ religionGroup:'pagan', provinceReligionGroup:'christian', chance:0.15 }, weight:6, cooldown:12,
  text:'The missionaries grow bolder, and converts multiply around you. The old gods’ shrines stand quieter each year. To rise here may mean to kneel at their font.',
  options:[
    { label:'Take their baptism.', desc:'A new god, an old ambition — the font may open doors.', effects:{ convertToProvince:true, piety:0, prestige:5, log:'Converted to the local faith.' } },
    { label:'Keep the old ways.', desc:'The old gods remember those who remember them.', effects:{ piety:5, prestige:-3 } }
  ]},
{ id:'strange_bounty', title:'The Sea Gives',
  trigger:{ coastal:true, chance:0.08 }, weight:4, cooldown:16,
  text:{ forms:{ select:'value', param:'societalRole', cases:{
    serf:'A storm-tide leaves a broken ship on the strand — timbers, casks, and a drowned man with rings on his fingers. By law it is the lord’s. By dawn, it is whoever gets there first.',
    commoner:'A storm-tide leaves a broken ship on the strand. The lord’s claim is clear, but so are the casks lying unattended.',
    gentry:'A wreck scatters cargo across the strand. The coastal lord claims the wreck-right; local hands have already begun carrying.',
    lord:'A wreck lies upon your coast, its cargo caught between your lawful wreck-right and the customs of the shore.',
    crowned:'A foreign wreck lies on the royal coast. Salvage, diplomacy, and the rights of the crown arrive together.',
    other:'A storm-tide leaves a broken ship and valuable cargo upon the strand.'
  }}},
  options:[
    { label:'Take what the sea offers.', require:{ societalRoles:['serf','commoner','gentry'] },
      desc:'The sea pays no {term:tithe}, but the lord’s men keep accounts.', chance:0.7,
      success:{ text:{ default:'Casks of wine and a purse of foreign silver, safely hidden.',
        muslim:'Bolts of dyed cloth and a purse of foreign silver, safely hidden.' }, effects:{ gold:10, piety:-2 } },
      failure:{ text:'The lord’s men arrive while your arms are full.', effects:{ gold:-3, prestige:-4, opinion:{role:'lord', amt:-10} } } },
    { label:'Report it to the lord.', require:{ societalRoles:['serf','commoner','gentry'] },
      desc:'Honesty is cheaper than a whipping, and sometimes rewarded.', effects:{ opinion:{role:'lord', amt:8}, gold:2 } },
    { label:'Bury the drowned man properly.', desc:'The dead deserve better than gulls.', effects:{ piety:8 } },
    { label:'Claim the cargo by wreck-right.', require:{ societalRoles:['lord','crowned'] },
      desc:'Lawful salvage belongs to the authority that keeps the coast.',
      effects:{ gold:15, prestige:5, popularOpinion:-3 } },
    { label:'Return marked goods to their owners.', require:{ societalRoles:['lord','crowned'] },
      desc:'Costly honesty carries across the sea; their factors answer with a market compact.',
      requiresTech:['urban_markets','authenticated_seals'], showWhenTechLocked:true,
      effects:{ gold:-5, prestige:10, piety:5,
        addModifier:{id:'market_charter'} } }
  ]},

/* ---- a deliberate plot against a foreign court ---- */
{ id:'plot_diplomatic_correspondence', title:'Letters Under a Broken Seal',
  trigger:{ never:true }, contextValidator:'plot_event_context_valid',
  text:'Your copyists finish before dawn. The letters of {rulername} of {rname} lie open: border reports, private courtesies, and the language used when courts prepare for peace or test the road to war.',
  options:[
    { label:'Keep the letters and use what they reveal.', chance:'plot',
      desc:'Learn the court’s present posture and move Standing sharply downward when the theft becomes suspected.',
      success:{ text:'The seals are remade perfectly. You keep the knowledge; {rulername} keeps only a growing suspicion.',
        effects:{ custom:'plot_correspondence_steal', skills:{int:1} } },
      failure:{ text:'The wax cracks twice. The returning packet carries proof of the hand that opened it.',
        effects:{ custom:'plot_correspondence_failure', prestige:-8 } } },
    { label:'Return the letters with a private warning.',
      desc:'Preserve the relationship, warm Standing, and modestly extend an active pact.',
      effects:{ custom:'plot_correspondence_preserve', prestige:-2 } },
    { label:'Insert an insult and send the packet onward.',
      desc:'Provoke a border incident and sour Standing without declaring a free war.',
      effects:{ custom:'plot_correspondence_provoke', piety:-3 } },
    { label:'Burn every copy.', desc:'Leave the foreign relationship untouched.',
      effects:{ custom:'plot_end' } }
  ]},

/* ---- Improve direction: authored openings around one exact court ---- */
{ id:'diplomacy_border_arbitration', title:'Stones at the Boundary',
  contextSelector:'foreign_policy_improve',
  trigger:{ tierMin:4, atWar:false, chance:0.12 }, weight:6, cooldown:12,
  text:'Surveyors from {rname} dispute three old boundary stones and one newer sheep-track. {rulername} offers joint arbitration before armed shepherds make law of their own.',
  options:[
    { label:'Fund a joint survey. ({money:10})', require:{ goldMin:10 },
      desc:'Coin and patience buy a durable improvement in Standing.',
      effects:{ gold:-10, standingRealm:12, prestige:3, skills:{dip:1} } },
    { label:'Concede the grazing strip.',
      desc:'Trade a little prestige for warmer relations and quiet fields.',
      effects:{ prestige:-5, standingRealm:16 } },
    { label:'Insist upon every stone.',
      desc:'Keep face at home and waste the work of Improve.',
      effects:{ prestige:4, standingRealm:-8 } }
  ]},
{ id:'diplomacy_safe_conduct', title:'A Road Under Two Seals',
  contextSelector:'foreign_policy_improve',
  trigger:{ tierMin:4, atWar:false, chance:0.12 }, weight:6, cooldown:12,
  text:'Merchants ask you and {rulername} of {rname} to recognize one another’s safe-conducts. Guards, compensation, and honest seals will cost both courts.',
  options:[
    { label:'Guarantee the road. ({money:8})', require:{ goldMin:8 },
      desc:'Pay the first claims and make the Improve direction concrete.',
      effects:{ gold:-8, standingRealm:10, prestige:4 } },
    { label:'Offer your seal, but no treasury.',
      desc:'Diplomacy may make a promise carry without coin.',
      chance:'skill_dip',
      success:{ text:'The merchants accept the narrow guarantee, and {rname} matches it.',
        effects:{ standingRealm:8, skills:{dip:1} } },
      failure:{ text:'Without compensation behind it, the seal impresses nobody.',
        effects:{ standingRealm:-3, prestige:-2 } } },
    { label:'Leave merchants to buy their own guards.',
      desc:'No commitment, and no goodwill.',
      effects:{ standingRealm:-4 } }
  ]},
{ id:'diplomacy_warm_opening', title:'The Open Door',
  contextSelector:'foreign_policy_improve',
  trigger:{ tierMin:4, atWar:false, chance:0.10 }, weight:5, cooldown:16,
  text:'Months of patient courtesies have opened a private door at {rname}. {rulername} will hear a concrete proposal while the mood remains warm.',
  options:[
    { label:'Propose a two-year peace pact. ({money:10})',
      require:{ goldMin:10, custom:'diplomacy_can_offer_pact' },
      chance:'skill_dip', effects:{ gold:-10 },
      desc:'Turn goodwill into the existing bounded pact, if your diplomacy carries it.',
      success:{ text:'The gifts are received and the oaths exchanged.',
        effects:{ custom:'diplomacy_make_pact', prestige:3 } },
      failure:{ text:'The court receives the gifts but avoids the oath.',
        effects:{ standingRealm:-3 } } },
    { label:'Propose a defensive alliance. ({money:25})',
      require:{ goldMin:25, custom:'diplomacy_can_offer_alliance' },
      chance:'skill_dip', effects:{ gold:-25 },
      desc:'Eligible crowns may use this opening for the existing generation-bound alliance.',
      success:{ text:'The crowns pledge mutual defense until either ruler changes.',
        effects:{ custom:'diplomacy_form_alliance', prestige:6 } },
      failure:{ text:'Warm words stop short of a military oath.',
        effects:{ standingRealm:-3 } } },
    { label:'Ask only for another exchange of envoys.',
      desc:'Take modest goodwill without adding a compact.',
      effects:{ standingRealm:6, prestige:2 } }
  ]},

/* ---- Provoke direction: pressure without a free declaration of war ---- */
{ id:'diplomacy_insulted_envoy', title:'The Envoy at the Lower Bench',
  contextSelector:'foreign_policy_provoke',
  trigger:{ tierMin:4, atWar:false, chance:0.12 }, weight:6, cooldown:12,
  text:'Your {term:marshal} seats {rulername}’s envoy below a minor {term:abbot} and lets the hall laugh. {rname} demands an apology before the insult becomes policy.',
  options:[
    { label:'Apologize and send a cup of silver. ({money:6})',
      require:{ goldMin:6 },
      desc:'Repair some of the damage your Provoke direction invited.',
      effects:{ gold:-6, standingRealm:9, prestige:-3 } },
    { label:'Confirm that the seat was deliberate.',
      desc:'Gain face at court and sharpen hostility.',
      effects:{ prestige:6, standingRealm:-14 } },
    { label:'Blame the {term:marshal}.',
      desc:'A plausible denial may keep both pride and peace.',
      chance:'skill_int',
      success:{ text:'The envoy accepts the dismissal of one careless servant.',
        effects:{ standingRealm:3, prestige:2 } },
      failure:{ text:'The {term:marshal} produces your written order.',
        effects:{ standingRealm:-12, prestige:-5 } } }
  ]},
{ id:'diplomacy_disputed_tolls', title:'Toll Chains Across the Road',
  contextSelector:'foreign_policy_provoke',
  trigger:{ tierMin:4, atWar:false, chance:0.12 }, weight:6, cooldown:12,
  text:'Your officers chain the border road and tax carts from {rname} twice. {rulername} calls it theft under a banner; your treasurer calls it revenue.',
  options:[
    { label:'Keep the toll and the coin.',
      desc:'Profit from the dispute while Standing falls.',
      effects:{ gold:12, standingRealm:-12, prestige:3 } },
    { label:'Repay the merchants. ({money:10})', require:{ goldMin:10 },
      desc:'Reverse course and repair the foreign relationship.',
      effects:{ gold:-10, standingRealm:10 } },
    { label:'Submit the tariff to arbitration.',
      desc:'Learning may find an old lawful rate both courts can accept.',
      chance:'skill_lea',
      success:{ text:'An old schedule fixes a modest toll and saves both faces.',
        effects:{ gold:4, standingRealm:5, skills:{lea:1} } },
      failure:{ text:'Every archive contains a different rate.',
        effects:{ standingRealm:-6, prestige:-2 } } }
  ]},
{ id:'diplomacy_border_riders', title:'Riders in the Mist',
  contextSelector:'foreign_policy_provoke',
  trigger:{ tierMin:4, atWar:false, chance:0.10 }, weight:5, cooldown:16,
  text:'Armed riders cross from your side, scatter a patrol of {rname}, and return before the banners can be named. {rulername} sends the captured saddlecloth as an accusation.',
  options:[
    { label:'Pay restitution and recall the captains. ({money:12})',
      require:{ goldMin:12 },
      desc:'Repair the incident without pretending it began a lawful war.',
      effects:{ gold:-12, standingRealm:10, prestige:-4 } },
    { label:'Deny every thread and buckle.',
      desc:'Intrigue may preserve deniability; failure deepens the provocation.',
      chance:'skill_int',
      success:{ text:'The saddlecloth proves common enough to buy in three markets.',
        effects:{ prestige:4, standingRealm:-4, skills:{int:1} } },
      failure:{ text:'A captured rider names your captain and his orders.',
        effects:{ prestige:-6, standingRealm:-16 } } },
    { label:'Praise the riders before your hall.',
      desc:'Escalate hostility and prestige, but still gain no undeclared war.',
      effects:{ prestige:8, standingRealm:-18 } }
  ]},

/* ---- bounded pact and alliance tests ---- */
{ id:'diplomacy_pact_safe_conduct', title:'A Guest Under the Pact',
  contextSelector:'active_pact',
  trigger:{ tierMin:4, atWar:false, chance:0.14 }, weight:6, cooldown:14,
  text:'A disgraced officer of {rname} reaches your gate under safe conduct. {rulername} asks that the pact mean enough for you to send the fugitive home unharmed.',
  options:[
    { label:'Honor the request.',
      desc:'Preserve the pact’s spirit at a domestic cost.',
      effects:{ standingRealm:12, popularOpinion:-4, prestige:3 } },
    { label:'Offer asylum.',
      desc:'Gain Popular support and a useful defector while straining the pact.',
      effects:{ standingRealm:-14, popularOpinion:6, skills:{int:1} } },
    { label:'Send the officer onward, quietly.',
      desc:'Avoid the sharpest choice and satisfy neither side.',
      effects:{ standingRealm:-5, prestige:-2 } }
  ]},
{ id:'diplomacy_pact_renewal', title:'The Pact’s Wax Cools',
  contextSelector:'active_pact',
  trigger:{ tierMin:4, atWar:false, chance:0.12 }, weight:5, cooldown:18,
  text:'Envoys from {rname} ask whether today’s peace should outlive the current parchment. Renewal requires another concession, not merely warm prose.',
  options:[
    { label:'Renew for another year. ({money:8})',
      require:{ goldMin:8, custom:'diplomacy_pact_active' },
      desc:'Extend the existing pact through its authoritative expiry record.',
      effects:{ gold:-8, standingRealm:8, custom:'diplomacy_extend_pact' } },
    { label:'Keep the present term and promise nothing.',
      desc:'The pact remains valid until its existing end.',
      effects:{ standingRealm:-4, prestige:2 } },
    { label:'Let the pact lapse now.',
      require:{ custom:'diplomacy_pact_active' },
      desc:'Deliberately cool relations without creating a war.',
      effects:{ standingRealm:-12, prestige:5, custom:'diplomacy_end_pact' } }
  ]},
{ id:'diplomacy_alliance_subsidy', title:'The Ally’s Bounded Request',
  contextSelector:'active_alliance',
  trigger:{ tierMin:6, chance:0.14 }, weight:6, cooldown:14,
  text:'{rulername} of {rname} asks for silver to keep frontier companies under arms. The alliance promises defense, not command of your host, and the request is deliberately bounded.',
  options:[
    { label:'Send the subsidy. ({money:20})', require:{ goldMin:20 },
      desc:'Support the relationship without adding an alliance-command system.',
      effects:{ gold:-20, goldCounterparty:'context', standingRealm:14, prestige:4 } },
    { label:'Send arms worth less than coin. ({money:8})', require:{ goldMin:8 },
      desc:'Meet part of the request and preserve goodwill.',
      effects:{ gold:-8, standingRealm:6 } },
    { label:'Refuse: the oath is defensive, not tributary.',
      desc:'Keep the treasury and cool the alliance.',
      effects:{ standingRealm:-10, prestige:3 } }
  ]},
{ id:'diplomacy_alliance_concession', title:'Two Crowns, One Harbor',
  contextSelector:'active_alliance',
  trigger:{ tierMin:6, atWar:false, chance:0.12 }, weight:5, cooldown:18,
  text:'Merchants of {rname} ask privileged access to your harbor and invoke the alliance at every sentence. The concession would please {rulername} and anger domestic traders.',
  options:[
    { label:'Grant the privilege.',
      desc:'Warm the alliance at a domestic Popular support cost.',
      effects:{ standingRealm:14, popularOpinion:-8, gold:8 } },
    { label:'Offer equal treatment, not privilege.',
      desc:'Diplomacy may preserve both the alliance and domestic support.',
      chance:'skill_dip',
      success:{ text:'Both merchant benches accept the equal charter.',
        effects:{ standingRealm:7, popularOpinion:3, skills:{dip:1} } },
      failure:{ text:'Each side hears only what it was denied.',
        effects:{ standingRealm:-5, popularOpinion:-3 } } },
    { label:'End the alliance before it buys your law.',
      require:{ custom:'diplomacy_alliance_active' },
      desc:'A deliberate cooling of relations; the generation-bound compact ends cleanly.',
      effects:{ standingRealm:-18, prestige:8, custom:'diplomacy_break_alliance' } }
  ]},

/* ---- counterpart succession: queued by the exact generation transition ---- */
{ id:'diplomacy_succession_embassy', title:'A New Hand on the Seal',
  trigger:{ never:true }, contextValidator:'diplomacy_succession_valid',
  text:'{rulername} now rules {rname}. The predecessor’s Standing is gone with the predecessor; only regard already earned with this exact person can meet the new seal.',
  options:[
    { label:'Send a rich first gift. ({money:15})', require:{ goldMin:15 },
      desc:'Buy a strong beginning with the exact new ruler generation.',
      effects:{ gold:-15, goldCounterparty:'context', standingRealm:12, prestige:3 } },
    { label:'Send a formal embassy.',
      desc:'Build the new reign’s own Standing with courtesy rather than coin.',
      effects:{ standingRealm:6, prestige:2 } },
    { label:'Wait for the new ruler to write first.',
      desc:'Make no hidden inheritance of the old relationship.',
      effects:{} }
  ]},
{ id:'diplomacy_succession_compact', title:'The Compact After the Funeral',
  trigger:{ never:true }, contextValidator:'diplomacy_succession_valid',
  text:{ forms:{ select:'value', param:'formerAlliance', cases:{
    yes:'The old defensive alliance with {rname} ended when the ruler changed. {rulername} receives your envoys without assuming the predecessor’s oath or Standing.',
    no:'The ruler of {rname} has changed, while the state-level peace pact remains governed by its existing term. {rulername} receives your envoys with only personally earned Standing.',
    other:'The court of {rname} has changed hands. Existing compacts are judged only by their saved validity rules.'
  }}},
  options:[
    { label:'Offer a fresh two-year peace pact. ({money:10})',
      require:{ goldMin:10, custom:'diplomacy_can_offer_pact' },
      desc:'Use the existing pact record; do not revive an invalid alliance by prose.',
      effects:{ gold:-10, custom:'diplomacy_make_pact', prestige:3 } },
    { label:'Renew the surviving pact. ({money:8})',
      require:{ goldMin:8, custom:'diplomacy_pact_active' },
      desc:'Extend only a pact that remains valid in state.',
      effects:{ gold:-8, custom:'diplomacy_succession_pact', prestige:2 } },
    { label:'Send condolences and no compact.',
      desc:'Acknowledge the new reign without inheriting the old Standing.',
      effects:{ standingRealm:6 } }
  ]},

{ id:'papal_absolution_petition', systems:['papacy','excommunication'], title:'A Petition for Absolution',
  trigger:{ flags:['papal_event_only'] }, childhood:true, wartime:true, weight:0,
  text:'{target}, ruler of {realm}, asks you to lift a sentence of excommunication. The envoys claim the recorded offense has been remedied and offer submission to your judgment.',
  options:[
    { label:'Grant absolution.', desc:'The penitent returns to communion.',
      effects:{ custom:'papal_grant_absolution' } },
    { label:'Refuse the petition.', desc:'The sentence remains in force.',
      effects:{ custom:'papal_refuse_absolution' } }
  ]},

/* ---------- devastation & the protection bargain (docs/designs/descent.md)
   Queued by FB.devastationSeason while a hostile host lives off a commoner’s
   home province. Hide the goods or trust to luck; after a second burning
   the local lord offers his wall in exchange for the family’s freedom. */
{ id:'devastation_raiders', title:'Fire on the Home Road', trigger:{ never:true },
  text:{ forms:{ select:'value', param:'faithFamily', cases:{
    muslim:'Smoke on the home road, and the alarm horn blowing from the next village: a hostile host is living off this land, and your {term:holding} lies in its path. They take what burns slowest — grain, beasts, tools — and leave the rest to the crows.',
    jewish:'Smoke on the home road, and the alarm horn blowing from the next village: a hostile host is living off this land, and your {term:holding} lies in its path. They take what burns slowest — grain, beasts, tools — and leave the rest to the crows.',
    zoroastrian:'Smoke on the home road, and the alarm horn blowing from the next village: a hostile host is living off this land, and your {term:holding} lies in its path. They take what burns slowest — grain, beasts, tools — and leave the rest to the crows.',
    pagan:'Smoke on the home road, and the alarm horn blowing from the next village: a hostile host is living off this land, and your {term:holding} lies in its path. They take what burns slowest — grain, beasts, tools — and leave the rest to the crows.',
    christian:'Smoke on the home road, and the {term:temple} bell ringing backwards from the next village: a hostile host is living off this land, and your {term:holding} lies in its path. They take what burns slowest — grain, beasts, tools — and leave the rest to the crows.',
    other:'Smoke on the home road, and the alarm horn blowing from the next village: a hostile host is living off this land, and your {term:holding} lies in its path. They take what burns slowest — grain, beasts, tools — and leave the rest to the crows.'
  }}},
  options:[
    { label:'Cart the goods into the woods. ({money:10})', require:{ goldMin:10 }, desc:'A night’s work and a bribe for the guide — the household’s wealth waits out the raid in the greenwood.',
      effects:{ gold:-10, log:'Hid the household goods from raiders.' } },
    { label:'Trust to luck and locked doors.', desc:'Perhaps they pass by. Perhaps.', chance:0.5,
      success:{ text:'They pass down the valley — close enough to smell the smoke, not close enough to stop. This time.', effects:{ popularOpinion:-2 } },
      failure:{ text:'They do not pass. What cannot be carried is burned; what cannot be burned is broken.', effects:{ custom:'devastation_lose_holding', health:-1 } } }
  ]},
{ id:'devastation_protection', title:'The Lord’s Bargain', trigger:{ never:true },
  text:'The lord’s {term:steward} finds you among the ashes and is almost kind: “This will keep happening while the wars last. My lord’s wall is high and his men are many. Bring your household inside it, and no host will touch what is his. All he asks is what every protected man owes: service.” Freedom or safety — the old bargain.',
  options:[
    { label:'Commend the family to the lord.', desc:'His wall, his men, his protection — his {term:serf.other}. The free days end; the burnings end with them.',
      effects:{ custom:'devastation_commend', log:'Commended the family to the lord for protection.' } },
    { label:'Stay free and exposed.', desc:'Better a {term:freehold} in ashes than a warm cot in bondage.',
      effects:{ prestige:3, log:'Refused the lord’s protection.' } }
  ]}
);


  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'world';
    if (eventEras[FBDATA.events[i].id]) FBDATA.events[i].eras = eventEras[FBDATA.events[i].id];
  }
})();
