/* Events of the Steppe rise paths (data/rise_steppe.js).
   cultureLineage keeps each event to the peoples of those paths; the followers
   condition also asks for a free household.
   Keep every event a literal object inside the one FBDATA.events.push call: the
   language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_steppe = { eras:['late_antique','early_medieval','high_medieval'] };

FBDATA.events.push(
{ id:'rise_steppe_captive_rides', title:'A Horse for the Raid',
  trigger:{ tierMax:0, minAge:16, realmAtWar:true,
    cultureLineage:['hunnic_451','avar_568','oghuric_476','central_steppe_476','magyar','turkic','khazar'] },
  wartime:true, weight:10, cooldown:6,
  text:'Your master is short of riders and holds out the reins of a horse to you. Even a bound servant may keep a share of the spoils. Others have paid for their freedom that way.',
  options:[
    { label:'Ride with them.', desc:'If you win, you bring home spoils, and your master will remember your courage. If you lose, you may be hurt.', chance:'battle',
      success:{ text:'You come home with a share of the spoils. Your master tells everyone at the fire how you fought.',
        effects:{ gold:15, prestige:4, opinion:{role:'lord', amt:10}, setFlag:'brave_for_master' } },
      failure:{ text:'A spear takes you in the side. The others carry you home with nothing.', effects:{ health:-2, opinion:{role:'lord', amt:3} } } },
    { label:'Ask to guard the camp instead.', desc:'You stay safe. Your master is pleased to leave the herds in good hands.', effects:{ opinion:{role:'lord', amt:3} } }
  ] },
{ id:'rise_steppe_lost_mare', title:'The Lost Mare',
  trigger:{ tierMax:0, minAge:16,
    cultureLineage:['hunnic_451','avar_568','oghuric_476','central_steppe_476','magyar','turkic','khazar'] },
  weight:6, cooldown:8,
  text:'One of your master’s mares is missing, and she is close to foaling. It is getting dark. You were the last one to see her.',
  options:[
    { label:'Search all night.', desc:'If you find her, your master thinks better of you. A night in the cold may make you ill.', chance:'skill_ste',
      success:{ text:'You find her in a dry stream bed with a foal already on its feet. Your master thanks you and gives you a few coins.',
        effects:{ gold:4, opinion:{role:'lord', amt:10} } },
      failure:{ text:'You come back at dawn with a fever and no mare.', effects:{ health:-1, opinion:{role:'lord', amt:-2} } } },
    { label:'Tell your master at once.', desc:'Your master is angry but sends riders to look.', effects:{ opinion:{role:'lord', amt:-3} } }
  ] },
{ id:'rise_steppe_winter_pasture', title:'Two Camps, One Valley',
  trigger:{ minAge:16, seasonKinds:['autumn'], followers:{ min:0 },
    cultureLineage:['hunnic_451','avar_568','oghuric_476','central_steppe_476','magyar','turkic','khazar'] },
  weight:7, cooldown:8,
  text:'You reach the sheltered valley where your animals spend the winter. Another camp is already there. Its elders say their grandparents used this grass. So did yours.',
  options:[
    { label:'Talk until you can share it.', desc:'If it goes well, people respect you and some of them join you. If it goes badly, you lose face.', chance:'followers_word',
      success:{ text:'You agree on a line of stones down the middle. Two young riders from the other camp ask to ride with you.',
        effects:{ prestige:5, followers:{ count:2, loyalty:2 } } },
      failure:{ text:'The talk ends in shouting, and you take the poorer side of the valley.', effects:{ prestige:-3, followers:{ loyalty:-3 } } } },
    { label:'Pay them to move on. ({money:10})', desc:'Pay {money:10}. Your people and animals are safe for the winter.', require:{ goldMin:10 },
      effects:{ gold:-10, followers:{ loyalty:4 } } },
    { label:'Find another place.', desc:'The long road is hard on everyone.', effects:{ health:-1, followers:{ loyalty:-2 } } }
  ] },
{ id:'rise_steppe_mares_milk', title:'The Mares’ Milk Feast',
  trigger:{ minAge:16, seasonKinds:['spring','summer'], followers:{ min:0 },
    cultureLineage:['hunnic_451','avar_568','oghuric_476','central_steppe_476','magyar','turkic','khazar'] },
  weight:6, cooldown:8,
  text:'The mares are in milk, and the neighboring camps are visiting each other. People look to see whose fire has the most guests.',
  options:[
    { label:'Feed everyone who comes. ({money:12})', desc:'Pay {money:12}. Some of the guests stay and serve you.', require:{ goldMin:12 },
      effects:{ gold:-12, prestige:4, followers:{ count:3, loyalty:4 } } },
    { label:'Hold horse races. ({money:4})', desc:'Pay {money:4} for the prizes. People enjoy it.', require:{ goldMin:4 },
      effects:{ gold:-4, prestige:3, followers:{ loyalty:3 } } },
    { label:'Visit other people’s fires.', desc:'It costs nothing, and nobody remembers it.', effects:{} }
  ] },
{ id:'rise_steppe_spoils', title:'Dividing the Spoils',
  trigger:{ minAge:16, realmAtWar:true, followers:{ min:3 },
    cultureLineage:['hunnic_451','avar_568','oghuric_476','central_steppe_476','magyar','turkic','khazar'] },
  wartime:true, weight:8, cooldown:6,
  text:'Your riders are back with silver, cloth and good harness. They pile it on a felt in front of you and sit down. By custom you divide it, and all of them are counting.',
  options:[
    { label:'Give nearly all of it away.', desc:'You keep {money:4}. Followers remember gifts.', effects:{ gold:4, prestige:4, followers:{ loyalty:10, gifts:5 } } },
    { label:'Share it equally.', desc:'You keep {money:10}. Nobody complains.', effects:{ gold:10, followers:{ loyalty:3 } } },
    { label:'Keep the best for your household.', desc:'You keep {money:20}. Your followers will not forget it.', effects:{ gold:20, prestige:-3, followers:{ loyalty:-12 } } }
  ] },
{ id:'rise_steppe_widows_camp', title:'The Widow’s Camp',
  trigger:{ minAge:16, followers:{ min:1 },
    cultureLineage:['hunnic_451','avar_568','oghuric_476','central_steppe_476','magyar','turkic','khazar'] },
  weight:6, cooldown:10,
  text:'A neighbor died last year, and his widow has led the camp since then. The herds are fat and her people have stayed. His brother wants the camp for himself. She asks you to stand beside her when he comes.',
  options:[
    { label:'Stand beside her.', desc:'If the brother gives way, she sends riders to serve you. If he does not, people get hurt.', chance:'followers_word',
      success:{ text:'The brother counts the riders behind you both and goes home. She sends three of her people to ride with you.',
        effects:{ prestige:6, followers:{ count:3, loyalty:3 } } },
      failure:{ text:'It comes to blows. She keeps her camp, but one of your followers leaves with a broken arm.',
        effects:{ prestige:2, health:-1, followers:{ count:-1 } } } },
    { label:'Send her food for the winter. ({money:8})', desc:'Pay {money:8}. People speak well of you.', require:{ goldMin:8 },
      effects:{ gold:-8, prestige:4 } },
    { label:'Stay out of it.', desc:'Your followers expected more of you.', effects:{ followers:{ loyalty:-3 } } }
  ] },
{ id:'rise_steppe_castle_offer', title:'A Message from the Castle',
  trigger:{ minAge:16, yearMin:1001, religionGroup:'christian', cultureLineage:['magyar'], followers:{ min:1 } },
  weight:6, cooldown:10,
  text:'A rider comes from the royal castle. The men who hold its land must serve it in war, and it is short of them this year. He looks at your horses and your people, and waits.',
  options:[
    { label:'Send riders for a season. ({money:6})', desc:'Pay {money:6} for their food. Your lord and your neighbors think better of you.', require:{ goldMin:6 },
      effects:{ gold:-6, prestige:6, opinion:{role:'lord', amt:8} } },
    { label:'Sell the castle some horses.', desc:'You earn {money:10}. Your followers wanted to ride, not trade.', effects:{ gold:10, followers:{ loyalty:-2 } } },
    { label:'Say that you are needed at home.', desc:'Your followers are glad. Your lord is not.', effects:{ opinion:{role:'lord', amt:-5}, followers:{ loyalty:3 } } }
  ] },
{ id:'rise_steppe_grant_talk', title:'Grass or Taxes',
  trigger:{ minAge:16, yearMin:946, religionGroup:'muslim', cultureLineage:['turkic'], followers:{ min:1 } },
  weight:6, cooldown:10,
  text:'A cousin has taken a grant from the ruler. He now lives on the taxes of two villages and sends riders when they are called. He says you should ask for one too. Your older followers say that a house with walls is a trap.',
  options:[
    { label:'Visit the ruler’s officers. ({money:8})', desc:'Pay {money:8} for gifts. Your lord hears good things about you.', require:{ goldMin:8 },
      effects:{ gold:-8, opinion:{role:'lord', amt:8}, followers:{ loyalty:-2 } } },
    { label:'Promise to stay with the herds.', desc:'Your followers are pleased.', effects:{ followers:{ loyalty:6 } } },
    { label:'Laugh and pour him another cup of milk.', desc:'Nothing changes.', effects:{} }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_steppe';
})();
