/* Events of the Anglo-Saxon, Gaelic and Brythonic rise paths (data/rise_insular.js).
   Each pack follows the years of its path, and each trigger names its people.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var eras = ['late_antique', 'early_medieval', 'high_medieval'];
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_anglo_saxon = { eras:eras.slice(), yearMax:FBDATA.risePaths_insular.anglo_saxon.selector.yearMax };
  FBDATA.eventPacks.rise_after_conquest = {
    eras:eras.slice(), yearMin:FBDATA.risePaths_insular.english_after_conquest.selector.yearMin
  };
  FBDATA.eventPacks.rise_gaelic = { eras:eras.slice() };
  FBDATA.eventPacks.rise_brythonic = { eras:eras.slice() };
  FBDATA.eventChances = FBDATA.eventChances || {};
  // How well the head of the house argues from memory and custom.
  FBDATA.eventChances.rise_insular_plea = { base:0.3, min:0.1, max:0.9, steps:[
    { kind:'skill', id:'dip', factor:0.025 }, { kind:'skill', id:'lea', factor:0.025 }] };
  // How well the head of the house leads a chase after stolen cattle.
  FBDATA.eventChances.rise_insular_raid = { base:0.35, min:0.15, max:0.85, steps:[{ kind:'skill', id:'mar', factor:0.025 }] };

FBDATA.events.push(
{ id:'rise_anglo_five_hides', pack:'rise_anglo_saxon', title:'What Makes a Thegn',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['english'] }, weight:14, once:true,
  text:'An old reeve counts on his fingers what makes a thegn: five hides of your own land, a church, a kitchen, a bell house, a gate and a duty in the king’s hall. Another man says the land must stay in the family into the third generation. The reeve admits that he has seldom seen it happen.',
  options:[
    { label:'Ask how a household runs that much land.', desc:'Learn from the reeve.', effects:{ skills:{ ste:1 } } },
    { label:'Ask what the king’s hall wants of a newcomer.', desc:'Learn how people there are won over.', effects:{ skills:{ dip:1 } } },
    { label:'Go back to your own work.', desc:'Earn a little instead.', effects:{ gold:2 } }
  ] },
{ id:'rise_anglo_sea_crossing', pack:'rise_anglo_saxon', title:'Across the Open Sea',
  trigger:{ minAge:16, tierMin:1, tierMax:2, careerRoles:['trading'], coastal:true, cultureLineage:['english'], chance:0.5 },
  weight:8, cooldown:8,
  text:'A ship is loading for a crossing of the open sea. Traders say that three such crossings, each at your own cost, can win a thegn’s right.',
  options:[
    { label:'Pay your own passage and cargo. ({money:12})', desc:'Pay {money:12}. A good voyage pays it back twice over. A bad one does not.',
      require:{ goldMin:12 }, chance:0.65,
      success:{ text:'The cargo sells well, and people at home hear where you have been.', effects:{ gold:12, prestige:6 } },
      failure:{ text:'A storm spoils the cargo. You come home with an empty hold.', effects:{ gold:-12 } } },
    { label:'Send a little cargo with another trader. ({money:4})', desc:'Pay {money:4} and learn the prices.',
      require:{ goldMin:4 }, effects:{ gold:-4, skills:{ ste:1 } } },
    { label:'Stay on this shore.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_anglo_shire_army', pack:'rise_anglo_saxon', title:'The Shire Army',
  trigger:{ careerRoles:['arms'], realmAtWar:true, cultureLineage:['english'], chance:0.5 }, wartime:true, weight:10, cooldown:4,
  text:'The army of the shire is called out. {lord} wants those who can fight at the front of the line, where a name is made or lost.',
  options:[
    { label:'Stand at the front.', desc:'A victory counts as a battle won in service. A defeat may wound you.', chance:'war_battle',
      success:{ text:'The line holds, and {lord} saw where you stood.',
        effects:{ gold:6, prestige:10, opinion:{ role:'lord', amt:10 }, skills:{ mar:1 } } },
      failure:{ text:'You are carried back with a wound.', effects:{ health:-3, prestige:3 } } },
    { label:'Keep to the rear.', desc:'You stay safe. People notice.', effects:{ prestige:-4 } }
  ] },
{ id:'rise_anglo_court_errand', pack:'rise_anglo_saxon', title:'A Message for the King',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['english'], chance:0.4 }, weight:7, cooldown:8,
  text:'{lord} needs someone steady to ride to the king’s court with a message and wait there for the answer. It is a long way, and you will lose weeks of work.',
  options:[
    { label:'Take the message.', desc:'You lose some income and win your lord’s trust.',
      effects:{ gold:-3, prestige:5, opinion:{ role:'lord', amt:12 }, skills:{ dip:1 } } },
    { label:'Name a neighbor instead.', desc:'Stay with your own work.', effects:{ gold:2 } }
  ] },
{ id:'rise_anglo_church_door', pack:'rise_anglo_saxon', title:'Free at the Church Door',
  trigger:{ minAge:16, tierMax:0, cultureLineage:['english'], chance:0.4 }, weight:6, cooldown:12,
  text:'At the church door a neighbor is declared free before witnesses, and the priest writes their names in the margin of a gospel book. Some pay for their own freedom with years of savings. Others are freed by a dead master’s will.',
  options:[
    { label:'Ask the priest how it is done.', desc:'The priest will remember your interest.',
      effects:{ opinion:{ role:'priest', amt:8 }, skills:{ lea:1 } } },
    { label:'Start putting coins aside.', desc:'Save a little.', effects:{ gold:3 } },
    { label:'Walk on.', desc:'Nothing changes.', effects:{} }
  ] },

{ id:'rise_conquest_new_lords', pack:'rise_after_conquest', title:'French in the Hall',
  trigger:{ minAge:16, tierMax:3, cultureLineage:['english'] }, weight:14, once:true,
  text:'The new lords speak French in the hall. The reeve says that what a family held in King Edward’s day now matters less than what its new lord will allow.',
  options:[
    { label:'Learn enough French to be understood.', desc:'It takes patience.', effects:{ skills:{ dip:1 } } },
    { label:'Keep close to neighbors who remember your rights.', desc:'They are glad of your company.',
      effects:{ prestige:2, popularOpinion:2 } },
    { label:'Keep your head down.', desc:'Earn a little and draw no notice.', effects:{ gold:2 } }
  ] },
{ id:'rise_conquest_buy_back', pack:'rise_after_conquest', title:'Paying for Your Own Land', yearMax:1090,
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['english'], chance:0.4 }, weight:8, once:true,
  text:'The new lord will let your family keep a holding it already works, for a price. Other English households have paid to have their own land back.',
  options:[
    { label:'Pay. ({money:15})', desc:'Pay {money:15}. Your lord thinks better of you.', require:{ goldMin:15 },
      effects:{ gold:-15, prestige:8, opinion:{ role:'lord', amt:10 } } },
    { label:'Offer service instead.', desc:'Some call it bending the knee.',
      effects:{ prestige:-2, opinion:{ role:'lord', amt:5 } } },
    { label:'Say the land is yours already.', desc:'Your neighbors admire it. Your lord does not.',
      effects:{ prestige:4, opinion:{ role:'lord', amt:-10 } } }
  ] },
{ id:'rise_conquest_inquest', pack:'rise_after_conquest', title:'The Sworn Inquest',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['english'], chance:0.4 }, weight:6, cooldown:12,
  text:'Men of the neighborhood are sworn to say who held each field and by what right. French and English sit on the same bench, and what they say will be written down.',
  options:[
    { label:'Speak for your family’s claim.', desc:'This depends on how well you speak and what you know.', chance:'rise_insular_plea',
      success:{ text:'The jurors agree with you, and it is written so.', effects:{ gold:4, prestige:6 } },
      failure:{ text:'A French claim is preferred to yours.', effects:{ prestige:-3 } } },
    { label:'Stay out of it.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_conquest_lords_war', pack:'rise_after_conquest', title:'Riding for a New Lord',
  trigger:{ careerRoles:['arms'], realmAtWar:true, cultureLineage:['english'], chance:0.5 }, wartime:true, weight:10, cooldown:4,
  text:'{lord} is short of experienced fighters and does not much care which language they grew up with. English soldiers who serve well can make their way.',
  options:[
    { label:'Ride in the front.', desc:'A victory counts as a battle won in service. A defeat may wound you.', chance:'war_battle',
      success:{ text:'You bring your lord safely through. It is noticed.',
        effects:{ gold:8, prestige:8, opinion:{ role:'lord', amt:12 }, skills:{ mar:1 } } },
      failure:{ text:'Your horse goes down, and you with it.', effects:{ health:-3, prestige:2 } } },
    { label:'Guard the baggage.', desc:'You stay safe and earn little.', effects:{ gold:2 } }
  ] },

{ id:'rise_gaelic_client', pack:'rise_gaelic', title:'A Client Asks for Cattle',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['gaelic'], followers:{ min:0 } }, weight:8, cooldown:6,
  text:'A free neighbor asks to take cattle from you and become your client. Each year your client would owe you food and support, and you would owe your protection.',
  options:[
    { label:'Grant the cattle. ({money:12})', desc:'Pay {money:12}. New clients stand with your house.', require:{ goldMin:12 },
      effects:{ gold:-12, prestige:4, followers:{ count:2, loyalty:4 } } },
    { label:'Give a meal and a promise. ({money:3})', desc:'Pay {money:3}. Your name for open hands grows.', require:{ goldMin:3 },
      effects:{ gold:-3, prestige:2, followers:{ loyalty:2 } } },
    { label:'Refuse.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_gaelic_cattle_raid', pack:'rise_gaelic', title:'Tracks Over the Boundary',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['gaelic'], followers:{ min:3 }, chance:0.4 }, weight:6, cooldown:8,
  text:'Cattle are missing from the high pasture, and the tracks lead into another people’s land. Your clients look to you.',
  options:[
    { label:'Ride after them.', desc:'Win back the cattle and your clients’ trust, or come home hurt.', chance:'rise_insular_raid',
      success:{ text:'You drive them home before dark.', effects:{ gold:10, prestige:8, followers:{ loyalty:5 } } },
      failure:{ text:'An ambush waits at the ford.', effects:{ health:-2, followers:{ loyalty:-5 } } } },
    { label:'Bring the case to a judge.', desc:'This depends on how well you speak and what you know.', chance:'rise_insular_plea',
      success:{ text:'The judge sets a fair payment, and it is paid.', effects:{ gold:8, prestige:4 } },
      failure:{ text:'The case drags on, and the judge’s fee is lost.', effects:{ gold:-3 } } },
    { label:'Let them go.', desc:'Your clients think less of your protection.', effects:{ prestige:-4, followers:{ loyalty:-4 } } }
  ] },
{ id:'rise_gaelic_poets', pack:'rise_gaelic', title:'A Winter Among Poets',
  trigger:{ minAge:16, maxAge:40, tierMin:1, tierMax:2, cultureLineage:['gaelic'], chance:0.4 }, weight:6, cooldown:10,
  text:'A family of poets takes pupils through the dark months. The work is all memory: tales, descent and the old verse forms. They say a poet whose father and grandfather were poets stands highest.',
  options:[
    { label:'Pay for a winter there. ({money:8})', desc:'Pay {money:8}. You come home better taught.', require:{ goldMin:8 },
      effects:{ gold:-8, prestige:3, skills:{ lea:1 } } },
    { label:'Pay for a poem in praise of your house. ({money:5})', desc:'Pay {money:5}. It is recited far from home.',
      require:{ goldMin:5 }, effects:{ gold:-5, prestige:8 } },
    { label:'Stay with your herds.', desc:'Earn a little instead.', effects:{ gold:2 } }
  ] },
{ id:'rise_gaelic_judge', pack:'rise_gaelic', title:'Cows in the Grain',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['gaelic'], chance:0.4 }, weight:6, cooldown:10,
  text:'A neighbor’s cows have eaten your grain. A judge will hear both sides and set the payment by the old rules.',
  options:[
    { label:'Plead your own case.', desc:'This depends on how well you speak and what you know.', chance:'rise_insular_plea',
      success:{ text:'You name the right rule, and the payment is generous.', effects:{ gold:8, prestige:5, skills:{ lea:1 } } },
      failure:{ text:'Your neighbor knows the rules better.', effects:{ prestige:-3 } } },
    { label:'Settle it over a meal. ({money:2})', desc:'Pay {money:2}. The neighbors are glad of the peace.',
      require:{ goldMin:2 }, effects:{ gold:-2, popularOpinion:2 } },
    { label:'Let it pass.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_gaelic_three_generations', pack:'rise_gaelic', title:'Three Generations on the Land',
  trigger:{ minAge:16, tierMax:0, cultureLineage:['gaelic'], chance:0.4 }, weight:8, once:true,
  text:'The old people say your family has worked this land since before their parents. The law holds that a household that stays on a lord’s land for three generations can be bound to it for good.',
  options:[
    { label:'Ask a judge what can still be done.', desc:'Learn the rules.', effects:{ skills:{ lea:1 } } },
    { label:'Work to stand well with your lord.', desc:'Your lord notices.', effects:{ opinion:{ role:'lord', amt:6 } } },
    { label:'Keep what you can.', desc:'Save a little.', effects:{ gold:2 } }
  ] },

{ id:'rise_briton_shares', pack:'rise_brythonic', title:'The Kindred Shares the Land',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['brezhon'], chance:0.4 }, weight:7, cooldown:12,
  text:'A cousin has died without an heir, and the kindred meets to share out the land. An uncle says your branch has no claim to the best field.',
  options:[
    { label:'Recite your descent and press the claim.', desc:'This depends on how well you speak and what you know.',
      chance:'rise_insular_plea',
      success:{ text:'The elders follow your count of the generations.', effects:{ gold:8, prestige:8 } },
      failure:{ text:'Your uncle’s count is believed.', effects:{ prestige:-3 } } },
    { label:'Give way for the peace of the kindred.', desc:'People speak well of it.', effects:{ piety:2, popularOpinion:2 } }
  ] },
{ id:'rise_briton_blood_price', pack:'rise_brythonic', title:'A Debt of Blood',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['brezhon'], followers:{ min:0 } }, weight:7, cooldown:8,
  text:'A young kinsman killed someone in a quarrel and owes the dead one’s family a payment he cannot meet. By custom his kindred pays with him, and he comes to you first.',
  options:[
    { label:'Pay your share and more. ({money:8})', desc:'Pay {money:8}. Kinsmen come to stand with your house.', require:{ goldMin:8 },
      effects:{ gold:-8, prestige:4, followers:{ count:2, loyalty:4 } } },
    { label:'Pay what custom asks. ({money:3})', desc:'Pay {money:3}. Nobody can complain.', require:{ goldMin:3 },
      effects:{ gold:-3, followers:{ loyalty:1 } } },
    { label:'Pay nothing.', desc:'Your kin will remember it.', effects:{ prestige:-6, followers:{ loyalty:-4 } } }
  ] },
{ id:'rise_briton_war_band', pack:'rise_brythonic', title:'Holding the Ford',
  trigger:{ careerRoles:['arms'], realmAtWar:true, cultureLineage:['brezhon'], chance:0.5 }, wartime:true, weight:10, cooldown:4,
  text:'The war band rides home with enemies close behind. Its captain wants a few to hold the ford while the others get the cattle away.',
  options:[
    { label:'Hold the ford.', desc:'A victory counts as a battle won in service. A defeat may wound you.', chance:'war_battle',
      success:{ text:'Nobody gets across. The captain tells {lord} who stood there.',
        effects:{ gold:8, prestige:10, opinion:{ role:'lord', amt:10 }, skills:{ mar:1 } } },
      failure:{ text:'They force the crossing, and you are left wounded on the bank.', effects:{ health:-3, prestige:3 } } },
    { label:'Ride with the cattle.', desc:'You stay safe. People notice.', effects:{ gold:2, prestige:-3 } }
  ] },
{ id:'rise_briton_poet', pack:'rise_brythonic', title:'A Poet by the Fire',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['brezhon'], chance:0.4 }, weight:6, cooldown:8,
  text:'A travelling poet asks for a place by your fire and offers a song that names your forebears many steps back.',
  options:[
    { label:'Give a place and a gift. ({money:5})', desc:'Pay {money:5}. The song travels.', require:{ goldMin:5 },
      effects:{ gold:-5, prestige:8 } },
    { label:'Give a place by the fire.', desc:'It is a good evening.', effects:{ prestige:2 } },
    { label:'Send the poet on.', desc:'Poets remember that too.', effects:{ prestige:-2 } }
  ] },
{ id:'rise_briton_smith', pack:'rise_brythonic', title:'The Smith Down the Valley',
  trigger:{ minAge:16, tierMax:0, cultureLineage:['brezhon'], chance:0.4 }, weight:8, once:true,
  text:'A bondman’s son down the valley learned a smith’s work, and the lord raised no objection before the young smith had a forge of his own. The law says nobody can bind him now. A clerk or a poet is freed the same way.',
  options:[
    { label:'Ask the smith how he did it.', desc:'Learn something of the work.', effects:{ skills:{ ste:1 } } },
    { label:'Try to please your lord first.', desc:'Your lord notices.', effects:{ opinion:{ role:'lord', amt:8 } } },
    { label:'Think no more of it.', desc:'Nothing changes.', effects:{} }
  ] }
);
})();
