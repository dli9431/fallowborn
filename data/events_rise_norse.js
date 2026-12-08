/* Events of the Norse rise paths (data/rise_norse.js).
   Keep every event a literal object inside the one FBDATA.events.push call: the
   language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_norse = { eras:['late_antique','early_medieval','high_medieval'] };
  FBDATA.eventChances = FBDATA.eventChances || {};
  FBDATA.eventChances.norse_stand = { base:0.35, min:0.1, max:0.85, steps:[{ kind:'skill', id:'mar', factor:0.04 }] };
  FBDATA.eventChances.norse_voyage = { base:0.45, min:0.2, max:0.85, steps:[{ kind:'skill', id:'ste', factor:0.03 }] };
  FBDATA.eventChances.norse_assembly = { base:0.3, min:0.1, max:0.85, steps:[
    { kind:'skill', id:'lea', factor:0.03 }, { kind:'skill', id:'dip', factor:0.02 }] };

FBDATA.events.push(
{ id:'rise_norse_evening_work', title:'The Evening Is Yours',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['norse'], religionGroups:['pagan','christian'], yearMax:1279, hasRole:'lord' }, weight:7, cooldown:5,
  text:'The day’s task is done before dark. On this farm, what a thrall earns after the task is the thrall’s own.',
  options:[
    { label:'Work until you cannot see.', desc:'Costs 1 health and earns {money:6}.', effects:{ gold:6, health:-1 } },
    { label:'Do a little and sleep.', desc:'Earns {money:2}.', effects:{ gold:2 } },
    { label:'Help with {lord}’s work instead.', desc:'Your master thinks better of you.',
      effects:{ opinion:{ role:'lord', amt:6 } } }
  ] },
{ id:'rise_norse_raiders', title:'Raiders at the Farm',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['norse'], religionGroups:['pagan','christian'], freedomRoutes:['brave_act'],
    hasRole:'lord', notFlags:['brave_for_master'] }, weight:5, cooldown:12,
  text:'Strangers with axes come to the farm before dawn. The free people of the farm run for their shields. Nobody has told the thralls what to do.',
  options:[
    { label:'Pick up an axe and stand with them.',
      desc:'If it goes well, your master remembers it and you can ask for your freedom. If it goes badly, you lose 2 health.', chance:'norse_stand',
      success:{ text:'You hold the door until the strangers give up. {lord} has seen it, and so has everyone else.',
        effects:{ setFlag:'brave_for_master', opinion:{ role:'lord', amt:15 }, prestige:5 } },
      failure:{ text:'You are struck down at once. The raiders take what they came for.', effects:{ health:-2, opinion:{ role:'lord', amt:5 } } } },
    { label:'Get the children into the woods.', desc:'Everyone you lead away is safe.', effects:{ opinion:{ role:'lord', amt:8 } } },
    { label:'Hide until it is over.', desc:'People notice who was missing.', effects:{ opinion:{ role:'lord', amt:-5 } } }
  ] },
{ id:'rise_norse_ship_share', title:'A Share in a Ship',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['norse'], religionGroups:['pagan','christian'], coastal:true }, weight:6, cooldown:6,
  text:'Partners are loading a ship with furs, whetstones and dried fish. Each puts in goods and each takes a share of what comes home. There is room for one more.',
  options:[
    { label:'Put in a share. ({money:20})', desc:'Pay {money:20}. A good voyage brings back {money:50}. A bad one brings back nothing.',
      require:{ goldMin:20 }, chance:'norse_voyage',
      success:{ text:'The ship comes home low in the water. Your share is weighed out in silver.', effects:{ gold:30, prestige:3, skills:{ ste:1 } } },
      failure:{ text:'The ship comes home late and empty, with two of the partners missing.', effects:{ gold:-20 } } },
    { label:'Sell them food for the crossing.', desc:'Earns {money:5}.', effects:{ gold:5 } },
    { label:'Wish them a good wind.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_norse_new_land', title:'Land Nobody Farms',
  trigger:{ tierMin:1, tierMax:2, minAge:16, cultureLineage:['norse'], religionGroups:['pagan','christian'], yearMax:1279 }, weight:5, cooldown:8,
  text:'There is good ground beyond the last farm, under birch and stone. Custom says it belongs to whoever clears it and keeps it. Younger sons and daughters from other farms are looking for a place too.',
  options:[
    { label:'Clear it with them. ({money:10})', desc:'Pay {money:10} and lose 1 health. People talk of the new farm, and two of the helpers choose to follow you.',
      require:{ goldMin:10 }, effects:{ gold:-10, health:-1, prestige:10, followers:{ count:2, loyalty:3 } } },
    { label:'Clear a small piece alone.', desc:'Costs 1 health. The first hay sells for {money:8}.', effects:{ gold:8, health:-1 } },
    { label:'You have enough to do.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_norse_assembly', title:'A Case at the Assembly',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['norse'], religionGroups:['pagan','christian'], seasonKinds:['spring','summer'] }, weight:6, cooldown:6,
  text:'A neighbor’s fence has moved again, and now both families have brought their friends to the assembly. Someone has to say what the law is.',
  options:[
    { label:'Say the law as you learned it.', desc:'Only men speak the law here. Good learning and good words help. If it goes well, people remember you.', require:{ sex:'m' }, chance:'norse_assembly',
      success:{ text:'The old people nod. The fence goes back, and nobody draws a knife.', effects:{ prestige:10, skills:{ lea:1 } } },
      failure:{ text:'You lose the thread halfway through. Somebody laughs.', effects:{ prestige:-3 } } },
    { label:'Make peace between the families. ({money:6})', desc:'Pay {money:6} toward the settlement. Both families thank you.',
      require:{ goldMin:6 }, effects:{ gold:-6, prestige:5, skills:{ dip:1 } } },
    { label:'Listen and learn.', desc:'Adds 1 Learning.', effects:{ skills:{ lea:1 } } }
  ] },
{ id:'rise_norse_hall_seat', title:'A Seat in the Hall',
  trigger:{ tierMin:1, tierMax:2, minAge:16, cultureLineage:['norse'], religionGroups:['pagan','christian'], yearMax:1279, hasRole:'lord' }, weight:6, cooldown:6,
  text:'{lord} holds a feast, and you are shown to a seat near the door. The seats near the fire belong to people who have done something. Everyone in the hall knows how far it is from one to the other.',
  options:[
    { label:'Bring a good gift. ({money:12})', desc:'Pay {money:12}. {lord} thinks better of you, and people see it.', require:{ goldMin:12 },
      effects:{ gold:-12, opinion:{ role:'lord', amt:12 }, prestige:4 } },
    { label:'Offer to fight for the hall.', desc:'{lord} thinks better of you. Training costs you 1 health.',
      effects:{ opinion:{ role:'lord', amt:8 }, health:-1, skills:{ mar:1 } } },
    { label:'Eat, drink and go home.', desc:'{lord} is glad you came.', effects:{ opinion:{ role:'lord', amt:2 } } }
  ] },
{ id:'rise_norse_great_farm', title:'The Keys of the Farm',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['norse'], religionGroups:['pagan','christian'], seasonKinds:['autumn','winter','mild_winter','cool_season'], followers:{ min:0 } }, weight:6, cooldown:6,
  text:'The snow comes early. Whoever holds the keys to the storehouse decides how the farm lives until spring, and on this farm you hold them. A ship’s crew with nowhere to go asks for shelter.',
  options:[
    { label:'Open the stores. ({money:14})', desc:'Pay {money:14} for food. Three of the crew stay and follow you.', require:{ goldMin:14 },
      effects:{ gold:-14, prestige:4, followers:{ count:3, loyalty:3 } } },
    { label:'Let them work for their food.', desc:'Their work earns {money:6}. One of them stays and follows you.', effects:{ gold:6, followers:{ count:1 } } },
    { label:'Keep the door shut.', desc:'Word gets around.', effects:{ prestige:-4, followers:{ loyalty:-2 } } }
  ] },
{ id:'rise_norse_kings_messenger', title:'The King’s Messenger',
  trigger:{ tierMin:1, tierMax:2, minAge:16, cultureLineage:['norse'], religionGroups:['christian'], yearMax:1279, hasRole:'lord',
    followers:{ min:0 } }, weight:5, cooldown:10,
  text:'A messenger comes from {lord} with a fine cloak and a question. The ruler wants sworn men and sworn households in this district, and such people may one day be given land to hold.',
  options:[
    { label:'Swear, and bring gifts. ({money:15})', desc:'Pay {money:15}. {lord} thinks much better of you. Your followers grumble a little.', require:{ goldMin:15 },
      effects:{ gold:-15, opinion:{ role:'lord', amt:15 }, followers:{ loyalty:-2 } } },
    { label:'Say that your neighbors come first.', desc:'Your neighbors are proud of you. {lord} is not pleased.',
      effects:{ prestige:8, opinion:{ role:'lord', amt:-8 }, followers:{ loyalty:3 } } },
    { label:'Ask for time.', desc:'Nothing changes.', effects:{} }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_norse';
})();
