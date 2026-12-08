/* Events of the Islamic world rise paths (data/rise_islamic.js). Culture,
   religion and year keep each event to the people of those paths, so a
   household sees four to eight of them at one time. A win in a wartime event
   counts as a battle won in service.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_islamic = { eras:['late_antique','early_medieval','high_medieval'] };
  FBDATA.eventChances = FBDATA.eventChances || {};
  // How well the head of the house reads, remembers and argues a point.
  FBDATA.eventChances.rise_isl_letters = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'lea', factor:0.04 }] };
  // How well the head of the house speaks to neighbors and officials.
  FBDATA.eventChances.rise_isl_word = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'dip', factor:0.04 }] };
  // How well the head of the house judges goods, weights and accounts.
  FBDATA.eventChances.rise_isl_accounts = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'ste', factor:0.04 }] };

FBDATA.events.push(
/* ---------- Arab kin, of any religion ---------- */
{ id:'rise_isl_tent_fire', title:'The Signal Fire',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['arabic'], yearMax:641, chance:0.5 }, weight:7, cooldown:8,
  text:'You keep the fire that guides travelers to your owner’s tents. Tonight the wind is strong and the wood is nearly gone.',
  options:[
    { label:'Go out and find more wood.', desc:'Your owner is pleased. The cold may make you ill.', chance:0.7,
      success:{ text:'Two lost riders see the fire and come in. Your owner tells them who kept it burning.', effects:{ gold:2, opinion:{ role:'lord', amt:8 } } },
      failure:{ text:'You keep the fire alive, but you shiver for days.', effects:{ health:-1, opinion:{ role:'lord', amt:4 } } } },
    { label:'Let it burn down.', desc:'You sleep. Your owner notices.', effects:{ opinion:{ role:'lord', amt:-3 } } }
  ] },
{ id:'rise_isl_well', title:'Two Herds at One Well',
  trigger:{ minAge:16, cultureLineage:['arabic'], yearMax:749, followers:{ min:0 }, chance:0.5 }, weight:7, cooldown:8,
  text:'Another kin has brought its camels to the well your people use. The water is low. Both sides look to you to speak first.',
  options:[
    { label:'Settle whose turn it is.', desc:'If they listen, people respect you and one of them joins you. If not, you lose face.', chance:'rise_isl_word',
      success:{ text:'The herds drink in turn, and nobody is thirsty. A young man from the other kin asks to stay with you.',
        effects:{ prestige:6, followers:{ count:1, loyalty:2 } } },
      failure:{ text:'Both sides shout over you, and the strongest drink first.', effects:{ prestige:-3 } } },
    { label:'Pay to have the well dug deeper. ({money:10})', desc:'Pay {money:10}. Everyone gains, and they know who paid.', require:{ goldMin:10 },
      effects:{ gold:-10, prestige:6, popularOpinion:4 } },
    { label:'Let the other kin drink first.', desc:'It is a kindness, but your own people grumble.', effects:{ popularOpinion:2, followers:{ loyalty:-2 } } }
  ] },
{ id:'rise_isl_guest', title:'A Guest for Three Days',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['arabic'], yearMax:749, followers:{ min:0 }, chance:0.5 }, weight:6, cooldown:8,
  text:'A stranger comes to your door at dusk and asks for shelter. Custom gives a guest three days. Your stores are not full, and people will hear how you treated him.',
  options:[
    { label:'Kill a sheep and call the neighbors. ({money:6})', desc:'Pay {money:6}. Your name travels, and somebody may come to serve you.', require:{ goldMin:6 },
      effects:{ gold:-6, prestige:5, followers:{ count:1, loyalty:3 } } },
    { label:'Share what you have.', desc:'It is plain food, honestly given.', effects:{ prestige:1 } },
    { label:'Send him to a richer house.', desc:'You save your food. People hear of it.', effects:{ prestige:-4 } }
  ] },
{ id:'rise_isl_night_raid', title:'Riders Before Dawn',
  trigger:{ careerRoles:['arms'], cultureLineage:['arabic'], yearMax:749, realmAtWar:true, chance:0.4 }, wartime:true, weight:9, cooldown:4,
  text:'Enemy riders have taken camels from the edge of the camp. They are tired and slow with the herd, and you know the dry valley they must use.',
  options:[
    { label:'Cut them off in the valley.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'They leave the herd and run. You are home by noon with every camel.', effects:{ gold:6, prestige:8, skills:{ mar:1 }, log:'Won back stolen camels.' } },
      failure:{ text:'They were waiting for you. You come home hurt and without the herd.', effects:{ health:-3, prestige:2 } } },
    { label:'Follow them and send word.', desc:'A safe and useful job.', effects:{ prestige:2 } }
  ] },

/* ---------- Bound households whose path frees them for a brave act ---------- */
{ id:'rise_isl_camel_thieves', title:'Thieves in the Herd',
  trigger:{ tierMax:0, minAge:16, yearMax:749, freedomRoutes:['brave_act'], hasRole:'lord', notFlags:['brave_for_master'], chance:0.5,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian'] }, weight:5, cooldown:12,
  text:'You wake in the dark and hear men untying your owner’s camels. The guard is asleep, and the thieves have not seen you.',
  options:[
    { label:'Shout and go for them.', desc:'If you drive them off, your owner remembers it and you may later ask for freedom. If not, you may be badly hurt.', chance:0.6,
      success:{ text:'They run and leave the camels behind. Your owner tells every guest what you did.',
        effects:{ setFlag:'brave_for_master', opinion:{ role:'lord', amt:15 }, prestige:5 } },
      failure:{ text:'One of them has a knife. They are gone with the camels before help comes.', effects:{ health:-2, opinion:{ role:'lord', amt:3 } } } },
    { label:'Wake the guard.', desc:'You stay safe. Your owner is glad you raised the alarm.', effects:{ opinion:{ role:'lord', amt:3 } } }
  ] },

/* ---------- Muslims of every date ---------- */
{ id:'rise_isl_own_day', title:'A Day of Your Own',
  trigger:{ tierMax:0, minAge:16, religionGroup:'muslim', chance:0.5,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian'] }, weight:8, cooldown:6,
  text:'Your owner lets you work for yourself one day a week and keep what you earn. People here have saved the price of their freedom that way.',
  options:[
    { label:'Carry loads at the market.', desc:'You earn {money:5}. It is hard on your back.', effects:{ gold:5, health:-1 } },
    { label:'Learn to read and count.', desc:'You earn nothing today and learn something.', effects:{ skills:{ lea:1 } } },
    { label:'Work for your owner that day too.', desc:'Your owner thinks better of you.', effects:{ opinion:{ role:'lord', amt:8 } } }
  ] },
{ id:'rise_isl_raiders', title:'Smoke on the Road',
  trigger:{ careerRoles:['arms'], religionGroup:'muslim', realmAtWar:true, chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian'] }, wartime:true, weight:10, cooldown:4,
  text:'Enemy soldiers are burning farms along the road. Your officer has few men and asks who will hold the bridge until the villagers are across.',
  options:[
    { label:'Hold the bridge.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'The bridge holds. Your officer writes your name in his report.', effects:{ gold:6, prestige:8, skills:{ mar:1 }, log:'Held a bridge while villagers escaped.' } },
      failure:{ text:'They break through, and you are pulled out of the river bleeding.', effects:{ health:-3, prestige:2 } } },
    { label:'Lead the villagers away.', desc:'They will remember it.', effects:{ popularOpinion:3 } },
    { label:'Stay with the baggage.', desc:'You stay safe. People notice.', effects:{ prestige:-3 } }
  ] },
{ id:'rise_isl_caravan', title:'A Share in the Caravan',
  trigger:{ minAge:16, tierMin:1, tierMax:2, religionGroup:'muslim', goldMin:10, chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian'] }, weight:7, cooldown:8,
  text:'A widow in your street puts her money into caravans. She pays for the goods, a trader carries them, and they share the profit. She offers you a part in the next one.',
  options:[
    { label:'Put in some money. ({money:10})', desc:'Pay {money:10} now. You may get back twice as much, or nothing.', require:{ goldMin:10 }, chance:0.65,
      success:{ text:'The caravan comes home heavy. She counts your share into your hand.', effects:{ gold:10, prestige:2 } },
      failure:{ text:'Robbers met the caravan on the road. She lost more than you did.', effects:{ gold:-10 } } },
    { label:'Ask her how she chooses a trader.', desc:'Better sense with money and people.', effects:{ skills:{ ste:1 } } },
    { label:'Keep your money at home.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_isl_study_circle', title:'The Study Circle',
  trigger:{ minAge:16, tierMin:1, tierMax:2, careerRoles:['learned','cloister','clergy'], religionGroup:'muslim', chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian','turkic'] }, weight:8, cooldown:8,
  text:'A respected teacher sits by a pillar in the mosque with students around him. He reads out a hard question of law and looks at you.',
  options:[
    { label:'Answer him.', desc:'This depends on your learning.', chance:'rise_isl_letters',
      success:{ text:'He asks two more questions and then nods. The others move over to give you room.', effects:{ prestige:6, skills:{ lea:1 } } },
      failure:{ text:'He corrects you gently in front of everyone.', effects:{ prestige:-2 } } },
    { label:'Say that you do not know.', desc:'It is an honest answer. You listen and learn.', effects:{ piety:3 } },
    { label:'Pay for paper and ink for the poorer students. ({money:6})', desc:'Pay {money:6}. The circle is grateful.', require:{ goldMin:6 },
      effects:{ gold:-6, piety:5, opinion:{ role:'priest', amt:6 } } }
  ] },
{ id:'rise_isl_patron_table', title:'Who Speaks for You',
  trigger:{ minAge:16, tierMin:1, tierMax:2, religionGroup:'muslim', yearMax:749, chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian'] }, weight:7, cooldown:8,
  text:'A new family has come to town. They have no kin here and no patron to speak for them before the governor. They ask what they should do.',
  options:[
    { label:'Take them to a man of good name.', desc:'This depends on how well you speak.', chance:'rise_isl_word',
      success:{ text:'He agrees to stand as their patron, and he remembers who brought them.', effects:{ prestige:5, opinion:{ role:'lord', amt:6 } } },
      failure:{ text:'He says his house already has enough people to answer for.', effects:{ prestige:-2 } } },
    { label:'Help them yourself. ({money:5})', desc:'Pay {money:5} for food and a room.', require:{ goldMin:5 }, effects:{ gold:-5, piety:4, popularOpinion:3 } },
    { label:'Wish them luck.', desc:'Nothing changes.', effects:{} }
  ] },

/* ---------- Muslims of the cities ---------- */
{ id:'rise_isl_market_inspector', title:'The Market Inspector',
  trigger:{ minAge:16, tierMin:1, tierMax:2, careerRoles:['trading','craft'], religionGroup:'muslim', yearMin:750, chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian','turkic'] }, weight:8, cooldown:8,
  text:'The market inspector walks down your row with a set of weights. He stops at your stall and asks to see yours.',
  options:[
    { label:'Show him your weights and books.', desc:'This depends on how well you keep accounts.', chance:'rise_isl_accounts',
      success:{ text:'Everything is right to the last grain. He says so loudly, and customers hear it.', effects:{ gold:5, prestige:4 } },
      failure:{ text:'One weight is worn and too light. You pay a fine.', effects:{ gold:-4, prestige:-2 } } },
    { label:'Buy new weights first. ({money:5})', desc:'Pay {money:5}. Nobody can doubt you.', require:{ goldMin:5 }, effects:{ gold:-5, prestige:3 } },
    { label:'Offer him a gift to walk on.', desc:'He walks on. Your neighbors saw it.', require:{ goldMin:3 }, effects:{ gold:-3, popularOpinion:-3 } }
  ] },
{ id:'rise_isl_endowment', title:'A Fountain in the Street',
  trigger:{ minAge:16, tierMin:1, tierMax:3, religionGroup:'muslim', yearMin:750, chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian','turkic'] }, weight:6, cooldown:12,
  text:'A woman of your quarter has given the rent of two shops to keep a fountain running for good. The judge has recorded her gift. She asks who will add to it.',
  options:[
    { label:'Add to the gift. ({money:15})', desc:'Pay {money:15}. The whole quarter drinks from it.', require:{ goldMin:15 },
      effects:{ gold:-15, piety:10, prestige:5, popularOpinion:3 } },
    { label:'Help to carry the stone.', desc:'You give a day’s work.', effects:{ piety:3, health:-1 } },
    { label:'Admire the fountain.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_isl_tax_pledge', title:'The Tax Auction',
  trigger:{ minAge:16, tierMin:2, tierMax:3, religionGroup:'muslim', yearMin:750, yearMax:945, chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian'] }, weight:7, cooldown:10,
  text:'The treasury wants its money early. A man who pledges a fixed sum for a district may collect its taxes and keep what is left over. A friend wants partners.',
  options:[
    { label:'Join him, but check the figures. ({money:20})', desc:'Pay {money:20} now. This depends on how well you judge accounts.', require:{ goldMin:20 }, chance:'rise_isl_accounts',
      success:{ text:'The harvest is good and the figures were sound. You get your money back and more.', effects:{ gold:18, prestige:3 } },
      failure:{ text:'The river was low this year. The sum was still due.', effects:{ gold:-20 } } },
    { label:'Speak up for the farmers.', desc:'You ask for a lower sum. The officials are not pleased.', effects:{ popularOpinion:5, opinion:{ role:'lord', amt:-4 } } },
    { label:'Stay out of it.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_isl_iqta_holder', title:'The Officer’s District',
  trigger:{ minAge:16, tierMin:1, tierMax:3, religionGroup:'muslim', yearMin:946, chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian'] }, weight:7, cooldown:10,
  text:'An officer has been given the taxes of your district in place of his pay. The grant is called an iqta. He does not own the land, and he may be moved next year, so he is in a hurry to collect.',
  options:[
    { label:'Ask him to mend the canal first.', desc:'This depends on how well you speak.', chance:'rise_isl_word',
      success:{ text:'He sees that a dry field pays nothing. The canal is mended before the taxes are counted.', effects:{ prestige:6, popularOpinion:5 } },
      failure:{ text:'He says the next man can mend it.', effects:{ opinion:{ role:'lord', amt:-3 } } } },
    { label:'Send him a welcome gift. ({money:8})', desc:'Pay {money:8}. Men like him can speak for you.', require:{ goldMin:8 }, effects:{ gold:-8, opinion:{ role:'lord', amt:8 } } },
    { label:'Pay what you owe and say nothing.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_isl_woman_teacher', title:'Her Chain of Teachers',
  trigger:{ minAge:16, tierMin:1, tierMax:3, careerRoles:['learned','cloister','clergy'], religionGroup:'muslim', yearMin:946, chance:0.4,
    cultureLineage:['arabic','andalusi','persian','syriac','coptic','greek','armenian','georgian','iberian','italian','turkic'] }, weight:7, cooldown:10,
  text:'An old woman in the city heard a famous book read aloud when she was a child. Few people still living are so close to its author. Men and women travel far to read it with her and leave with her written permission to teach it.',
  options:[
    { label:'Read the whole book with her.', desc:'This depends on your learning.', chance:'rise_isl_letters',
      success:{ text:'She signs your copy. Your name now stands after hers in the chain.', effects:{ prestige:7, piety:4, skills:{ lea:1 } } },
      failure:{ text:'You lose your place too often, and she tells you to come back next year.', effects:{ piety:2 } } },
    { label:'Bring her firewood and listen.', desc:'A small kindness.', effects:{ piety:4 } }
  ] },

/* ---------- Other communities of Arab, Andalusi and Syriac culture ---------- */
{ id:'rise_isl_physicians_book', title:'The Physician’s Book',
  trigger:{ minAge:16, tierMin:1, tierMax:3, religionGroups:['christian','jewish','samaritan','zoroastrian','pagan'], yearMin:642, chance:0.4,
    cultureLineage:['arabic','andalusi','syriac'] }, weight:7, cooldown:10,
  text:'A physician of your community treats patients of every religion. She is too old to read her own notes now and asks for someone to read them back to her.',
  options:[
    { label:'Read to her every evening.', desc:'You learn as you read.', effects:{ skills:{ lea:1 } } },
    { label:'Pay for a clean copy. ({money:8})', desc:'Pay {money:8}. The sick will be glad of it, and so will she.', require:{ goldMin:8 }, effects:{ gold:-8, prestige:5, popularOpinion:3 } },
    { label:'Say that you are busy.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_isl_ledger', title:'A Clerk Who Can Count',
  trigger:{ minAge:16, tierMin:1, tierMax:2, religionGroups:['christian','jewish','samaritan','zoroastrian','pagan'], yearMin:642, chance:0.4,
    cultureLineage:['arabic','andalusi','syriac'] }, weight:7, cooldown:8,
  text:'The tax office has two ledgers that do not agree. The officer does not care how the clerk prays. He wants someone who can find the mistake by tomorrow.',
  options:[
    { label:'Find the mistake.', desc:'This depends on how well you keep accounts.', chance:'rise_isl_accounts',
      success:{ text:'A whole village was written down twice. The officer pays you and remembers your name.', effects:{ gold:6, prestige:3, opinion:{ role:'lord', amt:8 } } },
      failure:{ text:'At dawn the ledgers still do not agree.', effects:{ opinion:{ role:'lord', amt:-2 } } } },
    { label:'Send a friend who needs the work.', desc:'Your friend’s family is grateful.', effects:{ popularOpinion:3 } }
  ] },
{ id:'rise_isl_trade_letter', title:'A Letter from a Far Port',
  trigger:{ minAge:16, tierMin:1, tierMax:2, religionGroups:['christian','jewish','samaritan','zoroastrian','pagan'], yearMin:642, goldMin:8, chance:0.4,
    cultureLineage:['arabic','andalusi','syriac'] }, weight:7, cooldown:8,
  text:'A trader of your community writes from a far port. He has a place on a ship for a few more bales and will sell them for you. You have never met him, but your cousins trust him.',
  options:[
    { label:'Send him cloth to sell. ({money:8})', desc:'Pay {money:8} now. You may get back twice as much, or nothing.', require:{ goldMin:8 }, chance:0.65,
      success:{ text:'His next letter comes with a purse and a careful account.', effects:{ gold:8, prestige:2 } },
      failure:{ text:'The ship was lost, and his letter is full of grief.', effects:{ gold:-8 } } },
    { label:'Write back and ask about prices.', desc:'Better sense with money and goods.', effects:{ skills:{ ste:1 } } }
  ] },
{ id:'rise_isl_community_case', title:'Judged at Home',
  trigger:{ minAge:16, tierMin:1, tierMax:3, religionGroups:['christian','jewish','samaritan','zoroastrian','pagan'], yearMin:642, chance:0.4,
    cultureLineage:['arabic','andalusi','syriac'] }, weight:7, cooldown:10,
  text:'Two families of your community quarrel over a wall. The elders would like to settle it among themselves. One family says it will go to the city’s judge instead. They ask what you think.',
  options:[
    { label:'Help the elders settle it.', desc:'This depends on how well you speak.', chance:'rise_isl_word',
      success:{ text:'Each family gives up a hand’s width, and the wall stays. People say you would make a good elder.', effects:{ prestige:6, popularOpinion:3 } },
      failure:{ text:'Both families leave angrier than they came.', effects:{ prestige:-3 } } },
    { label:'Tell them to go to the judge.', desc:'The city’s officers are pleased. The elders are not.', effects:{ opinion:{ role:'lord', amt:5 }, popularOpinion:-2 } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_islamic';
})();
