/* =========================================================================
   Fallowborn — RULERSHIP EVENTS (tier 3+: bishops, barons, counts, dukes, kings)
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.noble = { eras:['late_antique','early_medieval','high_medieval'] };
  var eventEras = {
    vassal_tenure_renewal:['early_medieval','high_medieval']
  };

FBDATA.events.push(

{ id:'vassal_tenure_renewal', systems:['feudal_service'], title:'A Term Nears Its End', trigger:{ never:true },
  contextValidator:'feudal_renewal_valid',
  text:'{ruler} of {realm} reminds you that the grant expires in {days} days. The charter is unchanged; only the tenure is in question.',
  options:[
    { label:'Renew the grant for ten years.', desc:'Keep this ruler and service charter in place for another 3,600 days.',
      effects:{ custom:'feudal_renewal_accept' } },
    { label:'Let the term run its course.', desc:'The {term:fief.other} will revert to your hand when the remaining ninety days end.',
      effects:{ custom:'feudal_renewal_decline' } }
  ]},
{ id:'hold_court_event', title:'Petitioners at the Gate', trigger:{ never:true },
  text:'Court day. Two farmers claim one cow; a widow begs relief of taxes; a merchant accuses your {term:reeve} of taking bribes.',
  options:[
    { label:'Judge with care and patience.', desc:'Wisdom at the bench is remembered in the villages.', effects:{ prestige:5, skills:{dip:1}, popularOpinion:5 } },
    { label:'Judge swiftly and harshly.', desc:'Quick judgments are feared more than loved.', effects:{ prestige:3, skills:{int:1}, popularOpinion:-5 } },
    { label:'Let the {term:reeve} sort it out.', desc:'Small troubles, small minds — and a small fee.', effects:{ popularOpinion:-3, gold:2 } }
  ]},
{ id:'peasant_revolt', title:'The Commons Rise', tags:['unrest'],
  trigger:{ tierMin:3, popularOpinionBelow:-30, chance:0.3 }, weight:12, cooldown:8,
  text:'Torches in the night. Your taxmen beaten, your granary seized — the peasants of {province} have risen, led by a man they call the Ploughman King.',
  options:[
    { label:'Crush them with steel.', desc:'Iron ends rebellions — or feeds them martyrs.', chance:'battle',
      success:{ text:'The revolt breaks against your armed men. The Ploughman King hangs at the crossroads.', effects:{ prestige:8, popularOpinion:-10, log:'Crushed a peasant revolt.' } },
      failure:{ text:'Pitchforks in the dark defeat proud steel. You flee your own lands for a season, humiliated.', effects:{ prestige:-20, gold:-20, health:-1 } } },
    { label:'Hear their grievances.', desc:'A listening lord risks being thought a weak one.', chance:0.6,
      success:{ text:'You remit the worst taxes; the crowd disperses, grudging but calm. Wise lords bend.', effects:{ gold:-10, popularOpinion:25, prestige:3, log:'Settled a revolt with mercy.' } },
      failure:{ text:'They take patience for weakness and demand more, emboldened.', effects:{ gold:-15, popularOpinion:5, prestige:-8 } } }
  ]},
{ id:'cultural_backlash', title:'The Old Ways Defended', tags:['unrest'],
  trigger:{ tierMin:3, hasModifier:'cultural_unrest', chance:0.25 }, weight:10, cooldown:8,
  text:'Armed traditionalists and local headmen assemble in {province}, denouncing foreign customs and demanding you govern by ancestral ways.',
  options:[
    { label:'Put down the traditionalists by force.', desc:'Iron will teach them who rules this hall.', chance:'battle',
      success:{ text:'Your soldiers disperse the gathering. The rebel leaders are paraded in chains.', effects:{ prestige:10, popularOpinion:-5, log:'Crushed a cultural revolt.' } },
      failure:{ text:'The traditionalists ambush your retainers at the narrows, forcing an ignominious retreat.', effects:{ prestige:-15, gold:-15, popularOpinion:-10 } } },
    { label:'Confirm local rights and customs.', desc:'A concession to ancestral tradition may calm the {term:county}.',
      effects:{ gold:-12, popularOpinion:20, prestige:-5, log:'Conceded traditional rights to quell revolt.' } }
  ]},
{ id:'vassal_demand', systems:['feudal_service'], title:'A {Term:baron} Grows Bold',
  trigger:{ tierMin:4, isLiege:true, chance:0.2 }, weight:8, cooldown:10,
  text:'One of your sworn men arrives with too many retainers and too few courtesies, demanding lower dues and a seat at your right hand.',
  options:[
    { label:'Grant a little, graciously.', desc:'A small gift buys a large peace.', effects:{ gold:-5, prestige:2 } },
    { label:'Refuse him flatly.', desc:'A firm no may cow him — or spur his riders.', chance:0.6,
      success:{ text:'He blusters, bows, and yields. The hall takes note.', effects:{ prestige:8 } },
      failure:{ text:'He storms out. Soon his men raid your borderlands.', effects:{ gold:-12, prestige:-4 } } },
    { label:'Refuse — and humiliate him.', desc:'Break him before the court, or make an enemy.', chance:0.4,
      success:{ text:'Broken before the court, he will never trouble you again.', effects:{ prestige:12, skills:{int:1} } },
      failure:{ text:'You make an enemy for life, and other {term:vassal.other} mutter.', effects:{ prestige:-6, popularOpinion:-5 } } }
  ]},
{ id:'court_feast', title:'A Feast to Remember', trigger:{ never:true },
  text:{ default:'Your hall blazes with candles. Neighbors, {term:vassal.other}, and rivals eat your meat and drink your mead — and measure you all the while.',
    muslim:'Your hall blazes with lamps. Neighbors, {term:vassal.other}, and rivals eat your meat and drink your chilled sherbet — and measure you all the while.' },
  options:[
    { label:'Spare no expense.', desc:'They will talk of this table for years.', effects:{ gold:-15, prestige:20, popularOpinion:10 } },
    { label:'Generous but shrewd.', desc:'Enough to impress, not enough to beggar.', effects:{ gold:-8, prestige:10, popularOpinion:5 } },
    { label:'Water the wine.', desc:'A cheap trick — if no tongue catches it.', require:{ notFaithProps:{ abstentions:'alcohol' } }, chance:0.5,
      success:{ text:'No one notices. Profitably done.', effects:{ gold:-3, prestige:6 } },
      failure:{ text:'Everyone notices. “The Watered Cup,” they toast, snickering.', effects:{ gold:-3, prestige:-8 } } },
    { label:'Thin the sherbet.', desc:'Sweetened water, if no one tastes the difference.', require:{ faithProps:{ abstentions:'alcohol' } }, chance:0.5,
      success:{ text:'No one notices. Profitably done.', effects:{ gold:-3, prestige:6 } },
      failure:{ text:'Everyone notices. “The Watered Cup,” they murmur, snickering.', effects:{ gold:-3, prestige:-8 } } }
  ]},
{ id:'assassin_night', title:'A Step on the Stair',
  trigger:{ tierMin:3, hasRole:'rival', rivalHeatMin:80, chance:0.06 }, weight:5, cooldown:16,
  text:'You wake to a floorboard’s groan. A shadow crosses your chamber — and moonlight finds the knife.',
  options:[
    { label:'Fight for your life.', desc:'Grapple the blade and hope the dark is kind.', chance:'battle',
      success:{ text:'You wrestle the blade away and pin the assassin, roaring for guards.', effects:{ prestige:10, queue:'assassin_caught', log:'Survived an assassin!' } },
      failure:{ text:'Steel bites before help comes. You survive — barely.', effects:{ health:-4, addTrait:'scarred', log:'Wounded by an assassin.' } } },
    { label:'Roll away and shout for the guard.', desc:'Distance first, questions later.', chance:0.7,
      success:{ text:'Guards burst in; the assassin dives through the window into the night.', effects:{ } },
      failure:{ text:'The knife finds you as you scramble.', effects:{ health:-3 } } }
  ]},
{ id:'assassin_caught', title:'The Question', trigger:{ never:true },
  text:'The assassin hangs in your dungeon. Under hard questioning, a name is finally spat out — a rival hand paid for your death.',
  options:[
    { label:'Justice, publicly.', desc:'Let the crowd watch the law work.', effects:{ prestige:8, opinion:{role:'rival', amt:-30}, rivalHeat:15 } },
    { label:'Turn the blade back on its buyer.', desc:'A quiet death answers a quiet death.', effects:{ skills:{int:2}, killRole:'rival', kinslayer:true, prestige:-5, log:'Repaid an assassin in kind.' } },
    { label:'Mercy — and a message.', desc:'Spare the tool to shame the hand.', effects:{ piety:8, prestige:4, rivalHeat:-10 } }
  ]},
{ id:'build_opportunity', title:'The Master Builder',
  trigger:{ tierMin:3, chance:0.2, notFlags:['mason_visit'] }, weight:6, cooldown:12,
  text:{ default:'A wandering master mason, {term:temple}-trained and road-worn, offers to oversee your works before moving on to richer courts.',
    muslim:'A wandering master mason, schooled on the great mosques and road-worn, offers to oversee your works before moving on to richer courts.' },
  options:[
    { label:'Engage him.', desc:'Your next building costs a quarter less.', effects:{ setFlag:'mason_visit', log:'A master mason directs the works.' } },
    { label:'Send him on his way.', desc:'Some roofs leak a while longer.', effects:{ } }
  ]},
{ id:'wandering_scholar', title:'A Scholar Seeks Patronage',
  trigger:{ tierMin:3, chance:0.15 }, weight:5, cooldown:8,
  text:'A traveling scholar — threadbare, sharp-eyed, trailing manuscripts — asks leave to work beneath your roof for a season.',
  options:[
    { label:'Fund his work. ({money:10})', require:{ goldMin:10 }, desc:'Coin for ink may come back as wisdom.', effects:{ gold:-10, research:15, skills:{lea:1}, prestige:2 } },
    { label:'A meal and a bed for the night.', require:{ goldMin:1 }, desc:'Small charity, small return.', effects:{ gold:-1, research:3 } },
    { label:'Turn him away.', desc:'Books find other roofs.', effects:{ } }
  ]},
{ id:'famine_relief', title:'Empty Granaries', tags:['famine'],
  trigger:{ tierMin:3, seasonKinds:['winter','mild_winter','cool_season'], chance:0.12 }, weight:8, cooldown:12,
  text:'The harvest failed across {province}, and now the roads fill with hollow-eyed families drifting toward your keep.',
  options:[
    { label:'Open the granary reserves.', desc:'Full barns were built for days like this.', require:{ buildingRoles:['food_store'] },
      effects:{ popularOpinion:25, piety:10, prestige:10,
        addModifier:{id:'granaries_opened'},
        log:'The granary fed {province} through the famine.' } },
    { label:'Buy grain to give out. ({money:20})', require:{ goldMin:20 }, desc:'Bread bought dear is loyalty bought cheap.',
      effects:{ gold:-20, popularOpinion:25, piety:10, prestige:10, log:'Fed the hungry in famine.' } },
    { label:'Sell grain at famine prices.', desc:'Hunger pays well, and remembers longer.', effects:{ gold:25, popularOpinion:-25, piety:-10 } },
    { label:'Guard the stores and wait.', desc:'Spears on the granary door say enough.', effects:{ popularOpinion:-10 } }
  ]},
{ id:'church_relations', title:'The {holy} Comes Calling',
  trigger:{ tierMin:3, notFlags:['bishop'], chance:0.15 }, weight:6, cooldown:10,
  text:'The local {holy} arrives in state, praising your piety at length — and, at greater length, the leaking roof of the great {temple}.',
  options:[
    { label:'Fund the roof handsomely.', require:{ goldMin:15 }, desc:'Dry {term:cleric.other} preach kindly of their patrons.', effects:{ gold:-15, piety:15, opinion:{role:'priest', amt:20} } },
    { label:'Promise prayers instead.', desc:'Words cost nothing and are spent as fast.', effects:{ piety:-2, opinion:{role:'priest', amt:-8} } }
  ]},
{ id:'heir_question', title:'The Succession',
  trigger:{ tierMin:3, notFlags:['bishop'], minAge:45, hasChildren:true, chance:0.15 }, weight:5, once:true,
  text:'Your counselors raise it delicately: you will not live forever, and unsettled successions drown realms in blood.',
  options:[
    { label:'Name your heir plainly, now.', desc:'Choose who inherits, before witnesses.', effects:{ pickHeir:true, log:'Settled the succession.' } },
    { label:'Let them compete for it.', desc:'Ambition sharpens some heirs and buries others.', effects:{ skills:{int:1}, prestige:-3 } },
    { label:'“I do not intend to die.”', desc:'Death, surely, will make an exception.', effects:{ prestige:2 } }
  ]},
{ id:'border_raid', title:'Smoke on the Border',
  trigger:{ tierMin:3, notFlags:['bishop'], chance:0.15, atWar:false }, weight:8, cooldown:8,
  text:'Riders from over the border have burned two of your hamlets and driven off cattle. Your people look to you for an answer.',
  options:[
    { label:'Raid them back, twice as hard.', desc:'Answer smoke with smoke — if your riders are lucky.', chance:'battle',
      success:{ text:'Your riders return laden, leaving mirrored smoke on their horizon.', effects:{ gold:12, prestige:10, popularOpinion:8, log:'Repaid a border raid.' } },
      failure:{ text:'An ambush awaits. You lose men and face.', effects:{ gold:-8, prestige:-8 } } },
    { label:'Fortify the border farms.', desc:'Stone, ditch, and paid road patrols speak quieter than reprisal.',
      effects:{ gold:-10, popularOpinion:5, addModifier:{id:'roads_patrolled'} } },
    { label:'Swallow it — this time.', desc:'Patience looks much like fear from the border.', effects:{ prestige:-6, popularOpinion:-5 } }
  ]},
{ id:'liege_summons', systems:['feudal_service'], title:'The {Term:liege}’s Banner Call',
  trigger:{ tierMin:3, tierMax:4, minAge:16, isVassal:true, liegeAtWar:true, notFlags:['with_liege_host'], chance:0.5 }, weight:12, cooldown:6,
  text:'A {term:herald} in your {term:liege}’s colors: war is declared, and your banner is called to muster with all your strength.',
  options:[
    { label:'Ride to the muster.', desc:'Join the {term:liege}’s host for the length of the war.',
      effects:{ setFlag:'with_liege_host', focusSet:'lead_host', opinionLiege:10, prestige:4, log:'Rode to the {term:liege}’s war.' } },
    { label:'Send coin in your stead.', require:{ goldMin:20 }, desc:'Silver marches for you, and is noted.', effects:{ gold:-20, opinionLiege:-5 } },
    { label:'Pay scutage, by the {term:estates}’ charter. ({money:8})', systems:['scutage'], require:{ systems:['scutage'], goldMin:8, custom:'parliament_has_scutage' }, desc:'The {term:estates} voted silver for service — the {term:liege} must take the coin.', effects:{ gold:-8, opinionLiege:-2 } },
    { label:'Claim episcopal immunity.', systems:['papacy'], require:{ systems:['papacy'], flags:['bishop'], notFaithProps:{ head:null } },
      desc:'Appeal to the {term:temple}’s liberties; gain piety and Standing with the {term:faith_head}, but deeply offend the {term:liege}.',
      effects:{ piety:6, papalOpinion:5, opinionLiege:-15 } },
    { label:'Ignore the summons.', desc:'A lord forgives many things — absence is not one.', effects:{ opinionLiege:-30, prestige:-8, setFlag:'felony_mark' } }
  ]},
{ id:'title_request', systems:['feudal_service'], title:'A Word With the {Term:liege}',
  trigger:{ never:true }, /* fired from action */
  text:'You stand before your {term:liege}’s seat and ask, with every courtesy, for greater lands and title.',
  options:[
    { label:'Make your case.', desc:'The {term:liege}’s ear is open; his hand is another matter.', chance:'liege_grant',
      success:{ text:'Your {term:liege} grants you new lands in return for your payment.', effects:{ custom:'liege_land_grant', prestige:25, opinionLiege:-15, gold:-50, log:'Won new lands from the {term:liege}.' } },
      failure:{ text:'Your {term:liege} refuses to grant you more land.', effects:{ prestige:-5, opinionLiege:-8 } } }
  ]},
{ id:'rank_elevation_offer', title:'A Higher Dignity',
  trigger:{ never:true }, contextValidator:'rank_elevation_context_valid',
  text:{ forms:{ select:'value', param:'usesPiety', cases:{
    yes:'Your lands support the style of {newtitle}. The treasury must sustain its ceremony and administration, your renown must persuade the great households, and your faith must recognize its sacred legitimacy.',
    other:'Your lands and service support the style of {newtitle}. Establishing the household at that dignity requires gifts, ceremony, administration, and recognized renown.'
  } } },
  options:[
    { label:'Accept the investiture.', desc:{ forms:{ select:'value', param:'usesPiety', cases:{
      yes:'Spend {money:goldCost}, {prestigeCost} prestige, and {pietyCost} piety. Every crossed rank is included.',
      other:'Spend {money:goldCost} and {prestigeCost} prestige. Every crossed rank is included.'
    } } }, effects:{ custom:'rank_elevation_claim' } },
    { label:'Not yet.', desc:'Keep your resources and claim the dignity another day.', effects:{} }
  ]},
{ id:'rank_elevation_result', title:'Investiture Complete',
  trigger:{ never:true },
  text:{ forms:{ select:'value', param:'usesPiety', cases:{
    yes:'The gifts are given, the oaths heard, and the sacred rites completed. Your house is now recognized as {newtitle}.',
    other:'The gifts are given, the seals set, and the oaths heard. Your house is now recognized as {newtitle}.'
  } } },
  options:[
    { label:'Let the new style be known.', desc:'The household begins life at its new dignity.', effects:{} }
  ]},
{ id:'rank_elevation_refused', title:'Petition Refused',
  trigger:{ never:true },
  text:'The petition is heard and refused. The quoted investiture cost is not charged, but the disclosed refusal penalty still applies.',
  options:[
    { label:'Withdraw for now.', desc:'The household remains at its current station.', effects:{} }
  ]},
{ id:'county_petition', systems:['feudal_service'], title:'A Suit Against a Neighbor',
  trigger:{ never:true }, /* fired from action */
  text:'You kneel before your {term:liege} with a recital of the lord of {cname}’s failures — some real, some invented — and humbly suggest the {term:fief} would serve the realm better in your hand.',
  options:[
    { label:'Press the suit.', desc:'A neighbor’s {term:fief} hangs on the {term:liege}’s mood.', chance:'county_petition',
      success:{ text:'Your {term:liege} grants you the {term:fief} of {cname}.', effects:{ custom:'county_petition_grant', opinionLiege:-20, prestige:10, log:'Won a neighbor’s {term:fief} by petition.' } },
      failure:{ text:'Your {term:liege} refuses your claim to {cname}.', effects:{ prestige:-5, opinionLiege:-8 } } }
  ]},
{ id:'spouse_council', title:'A Voice Behind the Throne',
  trigger:{ tierMin:3, married:true, chance:0.15 }, weight:5, cooldown:10,
  text:'{spouse} speaks quietly after the hall empties: a shrewd reading of your rivals, your coffers, and your next move.',
  options:[
    { label:'Heed the counsel.', desc:'Two pairs of eyes miss fewer knives.', effects:{ skills:{ste:1}, opinion:{role:'spouse', amt:10}, gold:4, traitProgress:{id:'hearth_steady'} } },
    { label:'Rule alone.', desc:'Pride keeps poor company at night.', effects:{ opinion:{role:'spouse', amt:-10}, prestige:1 } }
  ]},
{ id:'independence_offer', systems:['feudal_service'], title:'Whispers of a Crown',
  trigger:{ tierMin:4, tierMax:4, notFlags:['bishop'], isVassal:true, liegeAtWar:false, prestigeMin:200, chance:0.1 }, weight:5, cooldown:20,
  text:'Discontented lords gather in your hall when the candles burn low. “Why kneel at all?” they murmur. “Your own banner. Your own crown.”',
  options:[
    { label:'Declare independence!', desc:'A crown of your own — and a war to keep it.', effects:{ declareIndependence:true, log:'Declared independence!' } },
    { label:'Report the plotters to the {term:liege}.', desc:'Loyalty proven with other men’s heads.', effects:{ opinionLiege:25, prestige:-5, popularOpinion:-8 } },
    { label:'Say nothing. Remember everything.', desc:'Treason heard and kept is treason half-owned.', effects:{ skills:{int:1} } }
  ]},
/* ---- the liege chain: taxes, appeals, and life between count and crown ---- */
{ id:'liege_tax', systems:['feudal_service'], title:'The {Term:liege}’s Aid',
  trigger:{ tierMin:4, isVassal:true, chance:0.2 }, weight:8, cooldown:8,
  text:'Collectors arrive from {liege} with tallies and wax: the lord calls an extraordinary aid upon all his {term:vassal.other} — your chest included.',
  options:[
    { label:'Pay without a murmur. ({money:12})', require:{ goldMin:12 }, desc:'Coin spent now buys quiet favor later.', effects:{ gold:-12, opinionLiege:8 } },
    { label:'Send a third, with apologies.', require:{ goldMin:4 }, desc:'A short purse, politely explained.', effects:{ gold:-4, opinionLiege:-5 } },
    { label:'Refuse outright.', desc:'Defiance is cheap until the tally comes due.', effects:{ opinionLiege:-20, prestige:-3 } }
  ]},
{ id:'liege_appeal', systems:['feudal_service'], title:'An Appeal Above Your {Term:liege}', trigger:{ never:true },
  text:'You kneel before {rulername} of {rname} and lay out your suit: your own lord is unjust, you say, and you would serve a worthier hand — his.',
  options:[
    { label:'Press the appeal.', desc:'A higher lord’s favor — or a letter home.', chance:'appeal_outcome',
      success:{ text:'The high lord strokes his beard. “No good sword should rust under a small master.” He takes your oath himself.', effects:{ custom:'appeal_win', prestige:8, log:'Won a higher lord’s favor.' } },
      failure:{ text:'“I do not poach another man’s {term:vassal.other}.” Worse — a letter about your visit rides back to your {term:liege}.', effects:{ custom:'appeal_lose' } } },
    { label:'Think better of it, and withdraw.', desc:'Some doors are better left unknocked.', effects:{ } }
  ]},

/* ---- station-specific life at court and on the demesne ---- */
{ id:'reeve_false_ledgers', title:'The {Term:reeve}’s Two Tallies',
  trigger:{ societalRoles:['lord','crowned'], minAge:16, chance:0.14 }, weight:7, cooldown:12,
  text:'Two copies of the {term:reeve}’s seasonal tally reach your table. They agree upon every rent except the silver that should have reached your chest.',
  options:[
    { label:'Audit every {term:holding}.', chance:'skill_ste',
      desc:'Patient figures may find where the coin vanished.',
      success:{ text:'A trail of small omissions leads to one very comfortable {term:reeve}.',
        effects:{ gold:12, prestige:5, skills:{ste:1} } },
      failure:{ text:'The figures multiply until suspicion outruns proof.',
        effects:{ prestige:-2 } } },
    { label:'Offer mercy for a full confession.', chance:'skill_dip',
      desc:'Truth may be worth more than punishment.',
      success:{ text:'The {term:reeve} names every partner and returns what remains.',
        effects:{ gold:7, popularOpinion:4, skills:{dip:1} } },
      failure:{ text:'He mistakes mercy for weakness and denies everything.',
        effects:{ popularOpinion:-3 } } },
    { label:'Dismiss him without spectacle.', desc:'End the loss and deny the court its entertainment.',
      effects:{ prestige:2 } }
  ]},
{ id:'poacher_before_bench', title:'The Poacher at the Bench',
  trigger:{ societalRoles:['lord','crowned'], minAge:16, chance:0.13 }, weight:7, cooldown:12,
  text:'A poacher stands before your bench with a thin hare, three hungry children, and a forester demanding the full penalty.',
  options:[
    { label:'Pardon the hunger, confiscate the bow.', desc:'Mercy without inviting every hunter into the wood.',
      effects:{ popularOpinion:7, prestige:2 } },
    { label:'Set labor in place of the fine.', desc:'Let the offense repay the {term:demesne}.',
      effects:{ gold:3, popularOpinion:2, skills:{ste:1} } },
    { label:'Uphold the forest law.', desc:'A right unenforced soon ceases to be a right.',
      effects:{ gold:6, prestige:4, popularOpinion:-6 } }
  ]},
{ id:'former_calling_petition', title:'Voices from the Old Life',
  trigger:{ societalRoles:['lord','crowned'], minAge:16, chance:0.12 }, weight:6, cooldown:16,
  text:{ forms:{ select:'value', param:'formerProfession', cases:{
    farmer:'Tenant farmers ask you to repair a neglected mill-race before the next harvest.',
    craftsman:'Masters of your old craft ask for a charter protecting honest measures and apprentices.',
    merchant:'Merchants who remember your bargaining days ask for guards and fair tolls upon the road.',
    soldier:'Veterans from the ranks ask pensions for the wounded and bread for soldiers’ widows.',
    monk:'A poor religious house asks the former brother at court to remember its leaking roof and empty pantry.',
    priest:'{Term:clergy} from a small {term:parish} ask their former fellow servant for books, lamps, and burial cloth.',
    noble:'Young household {term:knight.other} ask for a proper yard, mounts, and masters of arms.',
    other:'People from the work you once knew ask whether title has made you forget them.'
  }}},
  options:[
    { label:'Grant their petition. ({money:10})', require:{ goldMin:10 },
      desc:'Turn memory into patronage.',
      effects:{ gold:-10, popularOpinion:8, prestige:5, log:'Patronized the people of a former calling.' } },
    { label:'Hear them and grant what costs nothing.', desc:'Attention is cheaper than reform, but not worthless.',
      effects:{ popularOpinion:3, prestige:2 } },
    { label:'The old life has no claim upon this office.', desc:'Rule looks forward.',
      effects:{ prestige:5, popularOpinion:-5 } }
  ]},
{ id:'royal_progress', title:'The Royal Progress',
  trigger:{ societalRoles:['crowned'], minAge:16, chance:0.12, custom:'court_stays_home' }, weight:7, cooldown:16,
  text:'Councillors propose a progress through the realm: justice beneath open skies, feasts in loyal towns, and a royal household consuming supplies everywhere it passes.',
  options:[
    { label:'Travel in splendor. ({money:25})', require:{ goldMin:25 },
      desc:'Let distant subjects see the full weight of the crown.',
      effects:{ gold:-25, prestige:15, popularOpinion:8 } },
    { label:'Travel with a lean household. ({money:10})', require:{ goldMin:10 },
      desc:'Be seen without devouring every host’s stores.',
      effects:{ gold:-10, prestige:7, popularOpinion:10 } },
    { label:'Rule from the capital.', desc:'Roads waste time better spent governing.',
      effects:{ prestige:3 } }
  ]},
{ id:'crown_precedence', title:'Who Stands Nearest',
  trigger:{ societalRoles:['crowned'], minAge:16, chance:0.1 }, weight:6, cooldown:18,
  text:'At a great ceremony, two magnates claim the place nearest your throne. Genealogy, old privilege, and naked ambition have turned a pace of floor into a contest for the realm to watch.',
  options:[
    { label:'Judge by ancient right.', chance:'skill_lea',
      desc:'Let records settle what pride cannot.',
      success:{ text:'A forgotten precedent ends the quarrel cleanly.',
        effects:{ prestige:10, skills:{lea:1} } },
      failure:{ text:'Each side produces an older document than the last.',
        effects:{ prestige:-4 } } },
    { label:'Create a new order of precedence.', chance:'skill_dip',
      desc:'A crown may define the customs it inherits.',
      success:{ text:'Both magnates accept a rule that honors each without yielding to either.',
        effects:{ prestige:12, skills:{dip:1} } },
      failure:{ text:'The compromise gives both men a fresh grievance.',
        effects:{ prestige:-5, popularOpinion:-2 } } },
    { label:'Keep them both waiting.', desc:'Nearness to the throne is yours to grant or deny.',
      effects:{ prestige:6, popularOpinion:-3 } }
  ]},

/* ---- the player as liege ---- */
{ id:'vassal_petition', systems:['feudal_service'], title:'A {Term:vassal}’s Suit',
  trigger:{ isLiege:true, chance:0.15 }, weight:6, cooldown:8,
  text:'One of your sworn men kneels at your gate: debts press him hard, and only your generosity stands between his family and ruin.',
  options:[
    { label:'Help him handsomely. ({money:15})', require:{ goldMin:15 }, desc:'Generosity now is a shield later.', effects:{ gold:-15, custom:'vassal_favor', prestige:3 } },
    { label:'Good words, empty hands.', desc:'Comfort costs nothing and is valued as such.', effects:{ custom:'vassal_snub' } }
  ]},
{ id:'vassal_feud', systems:['feudal_service'], title:'Knives Between {Term:vassal.other}',
  trigger:{ isLiege:true, chance:0.12 }, weight:5, cooldown:10,
  text:'Two of your sworn men feud over a boundary mill — each demands you judge for him, and each watches the other’s face at your board.',
  options:[
    { label:'Judge it yourself, fairly.', desc:'One ruling may please both — or neither.', chance:0.6,
      success:{ text:'Your Solomonic ruling pleases both; they leave as uneasy friends.', effects:{ custom:'vassal_favor', prestige:4 } },
      failure:{ text:'Both hear favoritism in your words. Both leave sulking.', effects:{ custom:'vassal_snub' } } },
    { label:'Let them tire of it.', desc:'Unjudged quarrels have a way of spreading.', effects:{ prestige:-2 } }
  ]},
{ id:'vassal_tax_refusal', systems:['feudal_service'], title:'The Empty Chest',
  trigger:{ isLiege:true, chance:0.12 }, weight:6, cooldown:8,
  text:'The season’s tallies come in — and one of your {term:vassal.other} has sent, instead of silver, a letter of excuses as long as your arm.',
  options:[
    { label:'Insist on payment, with interest.', desc:'Dues owed are dues collected, one way or another.', effects:{ custom:'vassal_insist' } },
    { label:'Let it pass — this once.', desc:'Mercy once becomes custom twice.', effects:{ prestige:-2 } }
  ]},
{ id:'vassal_revoke', systems:['feudal_service'], title:'Revocation of a {Term:fief}', trigger:{ never:true },
  text:'You summon {rulername} of {rname} and demand the {term:fief} back into your own hand. Such a demand is lawful — but law and gratitude are different things.',
  options:[
    { label:'Demand the surrender of the {term:fief}.', desc:'Lawful, yes — and he may still say no with spears.', chance:'vassal_comply',
      success:{ text:'He bows stiffly and yields. The court notes your firmness — and his restraint.', effects:{ custom:'vassal_reclaim', prestige:5 } },
      failure:{ text:'“Come and take it,” he answers, and rides home to raise his spears.', effects:{ custom:'vassal_refuse' } } },
    { label:'Think better of it.', desc:'A threat unmade is a war unfought.', effects:{ } }
  ]},
{ id:'vassal_revolt', systems:['feudal_service'], title:'A {Term:vassal} Renounces You', trigger:{ never:true },
  text:'{rulername} of {rname} sends back your oath-knot in pieces: he will pay no more, kneel no more. His spears are sharpening.',
  options:[
    { label:'Let him go in peace.', desc:'Lose a {term:vassal} quietly, keep the rest calm.', effects:{ custom:'vassal_release', prestige:-10 } },
    { label:'Answer rebellion with iron.', desc:'Broken oaths are answered at sword-point.', effects:{ custom:'vassal_crush' } }
  ]},
/* A subject's renunciation for courts without feudal service. Never fires on
   its own: a breakaway profile names it to stand in for vassal_revolt. */
{ id:'subject_renounces', title:'A Subject Turns Away', trigger:{ never:true },
  text:'{rulername} of {rname} returns your gifts and will answer your summons no more. Their warriors are gathering.',
  options:[
    { label:'Let them go in peace.', desc:'Lose a subject quietly, and keep the rest calm.', effects:{ custom:'vassal_release', prestige:-10 } },
    { label:'Bring them back by force.', desc:'Broken promises are answered at sword-point.', effects:{ custom:'vassal_crush' } }
  ]},
/* ---- the hollow crown (docs/designs/descent.md): queued by the title-lapse
   machinery in checkTierPromotions when a tier-5+ dignity has rested below
   its de jure substance (or its independence) for titleLapseWarnDays. The
   escapes buy a fresh window; ignoring it lets the lapse run to demotion. */
{ id:'hc_hollow_crown', title:'A Style That Rings Hollow', trigger:{ never:true },
  text:'Envoys bring it back from every court you once outshone: in their chanceries your scribes are corrected, in their halls your {term:herald.other} are made to wait. The letters still style you as of old — but fewer mouths do, and the land no longer answers for it. A great style without its substance is only noise.',
  options:[
    { label:'Remind them with silver and steel. ({money:40})', require:{ goldMin:40 }, desc:'A progress, a feast, gifts to the wavering — recognition is bought anew.',
      effects:{ gold:-40, prestige:6, custom:'hc_defy', log:'Bought recognition for the house’s style.' } },
    { label:'Answer with a progress through the heartland.', desc:'Show the banners where the land is still yours — the wavering may remember themselves.', chance:0.6,
      success:{ text:'Bells and bonfires at every ford. For a while longer, the world keeps your style.', effects:{ prestige:4, custom:'hc_defy' } },
      failure:{ text:'Thin crowds and closed gates. The whispers only grow.', effects:{ prestige:-6 } } },
    { label:'Let them whisper.', desc:'A style is a style — until the day it is not.', effects:{} }
  ]},

/* ---- felony & attainder (docs/designs/descent.md) ------------------------
   Ignoring the banner call or flatly refusing the estates’ aid leaves a
   felony_mark; while Standing with the liege runs cold his court prosecutes
   it. Pay, plead the customs, or defy and face the sentence of forfeiture. */
{ id:'attainder_summons', systems:['feudal_service'], title:'Called to Answer for Felony',
  trigger:{ tierMin:3, tierMax:5, minAge:16, isVassal:true, flags:['felony_mark'], notFlags:['felony_doom'], custom:'attainder_risk', chance:0.25 }, weight:10, cooldown:2,
  text:'Two of your {term:liege}’s serjeants wait in the yard with a sealed writ: you are called to answer for felony — service refused, aid denied, the oath stretched past breaking. The escort’s patience is as short as the court’s: come willingly, or be brought.',
  options:[
    { label:'Submit and pay the mercy-price.', require:{ custom:'attainder_can_pay' }, desc:'Coin and renewed oaths bury the matter — the price scales with your dignity.',
      effects:{ custom:'attainder_pay', log:'Paid the {term:liege}’s fine for refused service.' } },
    { label:'Argue the ancient customs before the court.', desc:'The old charters say what a lord may ask — if the court can be made to hear them.', chance:0.5,
      success:{ text:'Grey heads in the court nod at the old precedents. The writ is withdrawn, with as much grace as a court can manage.', effects:{ clearFlag:'felony_mark', opinionLiege:5, prestige:3, log:'Pled the customs and beat a felony writ.' } },
      failure:{ text:'The court listens politely — and finds for its lord. Now there is a second writ, with a harder word on it.', effects:{ setFlag:'felony_doom', opinionLiege:-5, prestige:-4 } } },
    { label:'Defy the summons.', desc:'Let the lord come and take what his writ claims.', effects:{ setFlag:'felony_doom', opinionLiege:-10, prestige:2, log:'Defied the {term:liege}’s court.' } }
  ]},
{ id:'attainder_sentence', systems:['feudal_service'], title:'The Sentence of Forfeiture',
  trigger:{ tierMin:3, tierMax:5, minAge:16, isVassal:true, flags:['felony_doom'], custom:'attainder_risk', chance:0.35 }, weight:12, cooldown:2, wartime:true,
  text:'The judgment comes under seal and proclamation: for felony proven, your {term:fief} is forfeit to the lord who gave it. His officers are already riding to take seizin of the towers. What a court has taken with parchment, only iron can argue back.',
  options:[
    { label:'Yield the {term:fief} and beg mercy.', desc:'The lands return to the lord who gave them; the family keeps its coffers and its name.',
      effects:{ custom:'attainder_yield', log:'{Term:fief} attainted and yielded to the {term:liege}.' } },
    { label:'Resist with steel.', desc:'Deny the judgment, raise your banner, and let the field decide between you and your lord.',
      effects:{ custom:'attainder_resist', log:'Answered attainder with rebellion.' } }
  ]},

/* ---- the downfall chains: how great houses fall -------------------------
   Three slow cascades (the commons rise, a rival’s claim, the knife), each
   three flag-marked stages deep. Every stage offers a paid or skill escape;
   only sustained neglect or repeated bad luck reaches the final stage, whose
   failure calls FB.loseAllLand (df_fall / df_fall_flee) — the family keeps
   its gold, treasures, holdings and name, but not an acre. */
{ id:'df_murmurs', title:'Murmurs in the Villages',
  trigger:{ tierMin:4, popularOpinionBelow:-15, notFlags:['df_unrest'], custom:'commons_downfall_available', chance:0.12 }, weight:6, cooldown:10,
  text:'The {term:reeve.other} report it carefully, eyes down: the villages are sullen, the tax carts need armed escorts, and an old song about kinder lords is sung again in the taverns of {province}.',
  options:[
    { label:'Feast and gift the worst {term:parish.other}. ({money:15})', require:{ goldMin:15 }, desc:'A full belly sings no rebel songs.', effects:{ gold:-15, popularOpinion:15 } },
    { label:'A show of force on the roads.', desc:'Patrols may quiet the songs — or give them a martyr.', chance:0.6,
      success:{ text:'Patrols at every ford and fair. The songs quiet — for now.', effects:{ prestige:4 } },
      failure:{ text:'A patrol is stoned, an armsman killed. Now there is a martyr, and the murmurs have a name to gather around.', effects:{ setFlag:'df_unrest', popularOpinion:-5 } } },
    { label:'They will tire of it.', desc:'Neglect is a slow road downhill.', effects:{ setFlag:'df_unrest' } }
  ]},
{ id:'df_league', title:'The League of the Discontent',
  trigger:{ tierMin:4, flags:['df_unrest'], popularOpinionBelow:-10, chance:0.25 }, weight:8, cooldown:4, wartime:true,
  text:'It is no longer songs. Headmen from a dozen villages meet in barns, and a disgraced captain drills them at night. Your {term:bailiff} names it plainly: a league, sworn against your house.',
  options:[
    { label:'Buy the ringleaders, one by one. ({money:25})', require:{ goldMin:25 }, desc:'Silver unmakes oaths faster than steel.',
      effects:{ gold:-25, clearFlag:'df_unrest', popularOpinion:10, log:'Bought off a rising against the house.' } },
    { label:'Cow them before they march.', desc:'Strike the night-drill before it becomes an army.', chance:'battle',
      success:{ text:'Your men descend on the night-drill. The league scatters into the dark, leaderless and done.', effects:{ clearFlag:'df_unrest', prestige:6 } },
      failure:{ text:'They were ready, and your men come home bloody. Now every fence-sitter knows you can be stood against.', effects:{ setFlag:'df_league', prestige:-8 } } },
    { label:'Barns and talk. Let them meet.', desc:'Words in barns become banners in fields.', effects:{ setFlag:'df_league' } }
  ]},
{ id:'df_revolt', title:'The Realm Rises',
  trigger:{ tierMin:4, flags:['df_league'], chance:0.3 }, weight:10, cooldown:2, wartime:true,
  text:'Fire in the night, from one end of your lands to the other. The league marches under a harvest-king of its own making, and your garrisons yield their towers rather than fight their neighbors. This is no riot — it is a war for your seat.',
  options:[
    { label:'Fight for your seat.', desc:'Everything you hold rides on one field.', chance:'battle',
      success:{ text:'You defeat the uprising and retain your lands.', effects:{ clearFlag:'df_unrest', clearFlag2:'df_league', prestige:15, popularOpinion:-10, log:'Crushed the great rising of the commons.' } },
      failure:{ text:'The uprising defeats your host, and you flee without your lands or title.', effects:{ custom:'df_fall', log:'Cast down by a rising of the commons.' } } },
    { label:'Abdicate and slip away.', desc:'Yield the lands and flee abroad with what you can carry.',
      effects:{ custom:'df_fall_flee', log:'Fled a rising of the commons.' } },
    { label:'Beg your {term:liege}’s aid. ({money:20})', systems:['feudal_service'], require:{ systems:['feudal_service'], isVassal:true, goldMin:20 }, desc:'His swords end it — and his price follows.',
      effects:{ gold:-20, opinionLiege:-10, clearFlag:'df_unrest', clearFlag2:'df_league', log:'The {term:liege}’s host put down the rising — at a price.' } }
  ]},
{ id:'df_claim_whispers', title:'A Rival’s Quiet Work',
  trigger:{ tierMin:3, hasRole:'rival', roleOpinionBelow:{ role:'rival', value:-40 }, rivalHeatMin:70, notFlags:['df_claim'], chance:0.12 }, weight:5, cooldown:12,
  text:'{rival} dines your neighbors, remembers their sons’ names, and asks — always lightly — whether the land might not be better served. A spy in their household brings worse: parchments are being drawn up.',
  options:[
    { label:'Buy off the waverers. ({money:20})', require:{ goldMin:20 }, desc:'Loyalty, like cattle, can be purchased by the head.', effects:{ gold:-20, log:'Spent freely to keep the fence-sitters loyal.' } },
    { label:'Unmask the scheme at court.', desc:'Accuse {rival} openly, and hope the court believes.', chance:'plot',
      success:{ text:'You name names before the assembled court, and watch {rival}’s friends find urgent business elsewhere.', effects:{ prestige:6, opinion:{ role:'rival', amt:-10 } } },
      failure:{ text:'Your accusation rings hollow — half the court had already dined at {rival}’s table. They smile, and work faster.', effects:{ setFlag:'df_claim', prestige:-4 } } },
    { label:'Pay it no mind.', desc:'Whispers unattended grow into claims.', effects:{ setFlag:'df_claim' } }
  ]},
{ id:'df_claim_declared', title:'The Claim Declared',
  trigger:{ flags:['df_claim'], hasRole:'rival', chance:0.25 }, weight:7, cooldown:4, wartime:true,
  text:'It is done openly now: {rival} publishes a claim to everything you hold — a worm-eaten genealogy, a bought witness, and promises to every malcontent in the {term:county}, with foreign coin behind all of it. Men begin choosing which side to kneel to.',
  options:[
    { label:'Settle: coin for a renunciation. ({money:30})', require:{ goldMin:30 }, desc:'A heavy purse buys back a quiet name.',
      effects:{ gold:-30, prestige:-5, clearFlag:'df_claim', rivalHeat:-20, log:'Bought off a rival’s claim.' } },
    { label:'Answer with a counter-plot.', desc:'Unravel their witnesses before yours unravel.', chance:'plot',
      success:{ text:'Their bought witness recants, loudly, in the wrong company. The claim collapses into laughter.', effects:{ clearFlag:'df_claim', prestige:8, rivalHeat:-15, log:'Unraveled a rival’s claim.' } },
      failure:{ text:'Your agent is caught, and talks. Now the claim has a martyr’s righteousness about it — and backers with spears.', effects:{ setFlag:'df_claim2', prestige:-5 } } },
    { label:'Let them shout.', desc:'Shouts unanswered start to sound like truth.', effects:{ setFlag:'df_claim2' } }
  ]},
{ id:'df_usurp', title:'The Usurper’s Banners',
  trigger:{ flags:['df_claim2'], hasRole:'rival', chance:0.3 }, weight:10, cooldown:2, wartime:true,
  text:'{rival} has raised a banner, and half the countryside flocks to it — the malcontents, the bought, the bored. Riders in your own colors are seen changing cloaks at the crossroads. There is no more law in this, only spears — or surrender.',
  options:[
    { label:'Meet them in the field.', desc:'One battle decides whose name the gate bears.', chance:'battle',
      success:{ text:'You defeat the pretender and secure your rule.', effects:{ clearFlag:'df_claim', clearFlag2:'df_claim2', killRole:'rival', kinslayer:true, prestige:20, log:'Destroyed a pretender in open war.' } },
      failure:{ text:'Your army abandons you, and the rival claimant takes your lands and title.', effects:{ custom:'df_fall', log:'Overthrown by a rival claimant.' } } },
    { label:'Yield and beg terms.', desc:'Surrender the lands for your lives and your strongboxes.',
      effects:{ custom:'df_fall_flee', log:'Yielded everything to a rival claimant.' } }
  ]},
{ id:'df_omen', title:'An Omen of Knives',
  trigger:{ tierMin:3, hasRole:'rival', roleOpinionBelow:{ role:'rival', value:-50 }, rivalHeatMin:80, notFlags:['df_marked'], chance:0.1 }, weight:5, cooldown:16,
  text:'A dead dog at your threshold, its throat cut. A serving girl who knew your habits, gone in the night. Your spymaster — you pay him well — says the pattern points one way: {rival} is done waiting for you to die naturally.',
  options:[
    { label:'Double the guard, reward the loyal. ({money:15})', require:{ goldMin:15 }, desc:'Watched doors sleep better at night.', effects:{ gold:-15 } },
    { label:'Set a trap for their agent.', desc:'Catch the poisoner — or teach him your defenses.', chance:'plot',
      success:{ text:'The poisoner walks into it, and under questioning gives up a name. The knives stop — and {rival} knows that you know.', effects:{ prestige:6, skills:{int:1}, rivalHeat:-15 } },
      failure:{ text:'Your trap catches a scullion — innocent, probably. The real agent reports your defenses in detail.', effects:{ setFlag:'df_marked' } } },
    { label:'Omens are for old women.', desc:'Dead dogs do not cut their own throats.', effects:{ setFlag:'df_marked' } }
  ]},
{ id:'df_conspiracy', title:'The Conspiracy Ripens',
  trigger:{ flags:['df_marked'], hasRole:'rival', chance:0.25 }, weight:7, cooldown:4, wartime:true,
  text:'Your oldest armsman is found in the millrace, drowned in a foot of water — and he could swim. Someone inside your walls is paid. The household eats in silence and watches itself; the net is closing, and you cannot see its ropes.',
  options:[
    { label:'Purge the household.', desc:'Terror may find the knife — or blind your friends.', chance:'plot',
      success:{ text:'Three servants taken in the night; one talks. The paid knife flees your hall ahead of the rope, and the silence lifts.', effects:{ clearFlag:'df_marked', prestige:-5, piety:-3, log:'Purged a murderous conspiracy.' } },
      failure:{ text:'You seize the wrong people, and the true conspirators use the fear — half your servants flee, and the rest dare not warn you now.', effects:{ setFlag:'df_doom', prestige:-8 } } },
    { label:'Lie low at a kinsman’s hall. ({money:10})', require:{ goldMin:10 }, desc:'A season away cools even hot blood.',
      effects:{ gold:-10, prestige:-5, clearFlag:'df_marked', rivalHeat:-10 } },
    { label:'Trust your stars.', desc:'The stars have never yet held a shield.', effects:{ setFlag:'df_doom' } }
  ]},
{ id:'df_knife', title:'The Knife',
  trigger:{ flags:['df_doom'], chance:0.35 }, weight:10, cooldown:2, wartime:true,
  text:'You wake with a hand over your mouth and steel already moving. There are three of them, and they know the room — someone drew them a map. {god} help you, the guards are not coming.',
  options:[
    { label:'Fight for your life.', desc:'Three knives in the dark, and only your own arm.', chance:'battle',
      success:{ text:'You survive the conspiracy wounded, but keep your lands and title.', effects:{ clearFlag:'df_doom', health:-2, addTrait:'scarred', prestige:10, log:'Survived the great conspiracy.' } },
      failure:{ text:'You survive the attack, but your enemies seize your lands and title.', effects:{ health:-5, addTrait:'scarred', custom:'df_fall', log:'Left for dead; the house was cast down in the night.' } } },
    { label:'Beg sanctuary of the {temple}.', desc:'Throw yourself on the mercy of {god} — and flee.',
      effects:{ piety:-10, custom:'df_fall_flee', log:'Fled into sanctuary; the lands were seized behind you.' } }
  ]}
);


  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'noble';
    if (eventEras[FBDATA.events[i].id]) FBDATA.events[i].eras = eventEras[FBDATA.events[i].id];
  }
})();
