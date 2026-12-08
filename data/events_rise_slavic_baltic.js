/* Events of the Slavic, Baltic and Finnic rise paths (data/rise_slavic_baltic.js).
   Keep every event a literal object inside the one FBDATA.events.push call: the
   language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_slavic_baltic = { eras:['late_antique','early_medieval','high_medieval'] };
  FBDATA.eventChances = FBDATA.eventChances || {};
  FBDATA.eventChances.slavic_baltic_stand = { base:0.35, min:0.1, max:0.85, steps:[{ kind:'skill', id:'mar', factor:0.04 }] };
  FBDATA.eventChances.slavic_baltic_trade = { base:0.45, min:0.2, max:0.85, steps:[{ kind:'skill', id:'ste', factor:0.03 }] };
  FBDATA.eventChances.slavic_baltic_speak = { base:0.35, min:0.1, max:0.85, steps:[
    { kind:'skill', id:'lea', factor:0.02 }, { kind:'skill', id:'dip', factor:0.03 }] };

FBDATA.events.push(
{ id:'rise_east_set_years', title:'Counting the Years',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['slavic','rus'], religionGroups:['pagan','christian'], hasRole:'lord' }, weight:7, cooldown:5,
  text:'You cut another notch in the doorpost. One year more of working another household’s land. {lord} has noticed the notches and says nothing about them.',
  options:[
    { label:'Do more than you are asked.', desc:'Costs 1 health. {lord} thinks better of you.',
      effects:{ health:-1, opinion:{ role:'lord', amt:8 } } },
    { label:'Sell what you weave and carve.', desc:'Earns {money:5}.', effects:{ gold:5 } },
    { label:'Ask what the old people remember.', desc:'Adds 1 Learning.', effects:{ skills:{ lea:1 } } }
  ] },
{ id:'rise_slavic_baltic_raiders', title:'Smoke Before Dawn',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['slavic','rus','baltic','finnic'],
    religionGroups:['pagan','christian','finnic_traditional_476'], freedomRoutes:['brave_act'],
    hasRole:'lord', notFlags:['brave_for_master'] }, weight:5, cooldown:12,
  text:'Raiders come out of the trees while the village sleeps. They want grain, cattle and people to carry off. Nobody stops to ask who is bound and who is free.',
  options:[
    { label:'Take up a spear and stand with them.',
      desc:'If it goes well, your master remembers it and you can ask for your freedom. If it goes badly, you lose 2 health.',
      chance:'slavic_baltic_stand',
      success:{ text:'You hold the gap in the fence until help comes. {lord} saw all of it.',
        effects:{ setFlag:'brave_for_master', opinion:{ role:'lord', amt:15 }, prestige:5 } },
      failure:{ text:'A blow puts you on the ground. When you wake the raiders have gone.',
        effects:{ health:-2, opinion:{ role:'lord', amt:5 } } } },
    { label:'Lead the children to the marsh.', desc:'{lord} thinks better of you.', effects:{ opinion:{ role:'lord', amt:8 } } },
    { label:'Hide until it is quiet.', desc:'People notice who was missing.', effects:{ opinion:{ role:'lord', amt:-5 } } }
  ] },
{ id:'rise_east_commune_fine', title:'The Commune Must Answer',
  trigger:{ tierMin:1, tierMax:2, minAge:16, cultureLineage:['slavic','rus'], religionGroups:['pagan','christian'] }, weight:6, cooldown:8,
  text:'A stranger is found dead at the edge of the common land, and nobody will say who did it. The commune must answer together. Someone has to share out the payment, and every household thinks its share too large.',
  options:[
    { label:'Pay more than your share. ({money:10})', desc:'Pay {money:10}. Your neighbors remember it.',
      require:{ goldMin:10 }, effects:{ gold:-10, prestige:8 } },
    { label:'Argue for a fair division.', desc:'Good words and learning help. If it goes well, people look to you. If not, they think less of you.',
      chance:'slavic_baltic_speak',
      success:{ text:'The shares are counted out again, and this time everyone accepts them.', effects:{ prestige:10, skills:{ dip:1 } } },
      failure:{ text:'The meeting breaks up in shouting, and some of it is aimed at you.', effects:{ prestige:-4 } } },
    { label:'Pay your share and say nothing.', desc:'Pay {money:4}.', require:{ goldMin:4 }, effects:{ gold:-4 } },
    { label:'Stay away from the meeting.', desc:'Your neighbors think less of you.', effects:{ prestige:-3 } }
  ] },
{ id:'rise_east_winter_round', title:'The Winter Round',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['slavic','rus'], religionGroups:['pagan','christian'], yearMax:1199,
    hasRole:'lord', seasonKinds:['autumn','winter','mild_winter','cool_season'] }, weight:6, cooldown:6,
  text:'{lord} comes through with armed men to gather what the district owes: furs, honey and grain. The riders must be fed. A person who is useful to them now may be remembered later.',
  options:[
    { label:'Feed the riders well. ({money:12})', desc:'Pay {money:12}. {lord} thinks better of you, and people see it.',
      require:{ goldMin:12 }, effects:{ gold:-12, opinion:{ role:'lord', amt:12 }, prestige:3 } },
    { label:'Ride with them as a guide.', desc:'Costs 1 health. {lord} thinks better of you.',
      effects:{ health:-1, opinion:{ role:'lord', amt:8 }, skills:{ mar:1 } } },
    { label:'Speak up for your neighbors.', desc:'Your neighbors are grateful. {lord} is not.',
      effects:{ prestige:8, opinion:{ role:'lord', amt:-8 } } },
    { label:'Pay what is owed and no more.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_east_river_boats', title:'Boats on the River',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['slavic','rus'], religionGroups:['pagan','christian'],
    seasonKinds:['spring','summer'] }, weight:6, cooldown:6,
  text:'The ice is gone and traders are loading wax, honey and furs for the markets far downriver. They will carry goods for a partner who can pay for a share.',
  options:[
    { label:'Send goods with them. ({money:20})', desc:'Pay {money:20}. A good journey brings back {money:50}. A bad one brings back nothing.',
      require:{ goldMin:20 }, chance:'slavic_baltic_trade',
      success:{ text:'The boats come back with silver and cloth, and your share is there.', effects:{ gold:30, prestige:3, skills:{ ste:1 } } },
      failure:{ text:'The boats are robbed at the rapids. Your goods are gone.', effects:{ gold:-20 } } },
    { label:'Sell them bread for the journey.', desc:'Earns {money:5}.', effects:{ gold:5 } },
    { label:'Watch them go.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_east_town_bench', title:'A Seat on the Bench',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['slavic','rus'], religionGroups:['christian'], yearMin:1200 }, weight:6, cooldown:8,
  text:'The town has its own court and its own officers now, and the men who sit on the bench are chosen from households that people trust. Families with goods and good names are courting them.',
  options:[
    { label:'Give a dinner for the officers. ({money:16})', desc:'Pay {money:16}. Your name is better known.',
      require:{ goldMin:16 }, effects:{ gold:-16, prestige:10, skills:{ dip:1 } } },
    { label:'Learn how the court works.', desc:'Adds 1 Learning.', effects:{ skills:{ lea:1 } } },
    { label:'Keep to your own work.', desc:'Earns {money:4}.', effects:{ gold:4 } }
  ] },
{ id:'rise_north_fort_work', title:'Timber for the Fort',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['baltic','finnic'],
    religionGroups:['pagan','christian','finnic_traditional_476'], hasRole:'lord' }, weight:7, cooldown:5,
  text:'The wall on the hill has rotted at one corner. {lord} sends the bound people to cut and drag new timber before the ground thaws.',
  options:[
    { label:'Take the heavy end.', desc:'Costs 1 health. {lord} thinks better of you.',
      effects:{ health:-1, opinion:{ role:'lord', amt:10 } } },
    { label:'Show them a better way to haul.', desc:'Adds 1 Stewardship.', effects:{ skills:{ ste:1 } } },
    { label:'Do your part and set snares on the way home.', desc:'Earns {money:3}.', effects:{ gold:3 } }
  ] },
{ id:'rise_north_winter_pelts', title:'A Good Winter for Pelts',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['baltic','finnic'],
    religionGroups:['pagan','christian','finnic_traditional_476'],
    seasonKinds:['autumn','winter','mild_winter','cool_season'] }, weight:7, cooldown:5,
  text:'The snow holds tracks well this year. Squirrel, marten and beaver pelts will sell to strangers who pay in silver.',
  options:[
    { label:'Hunt far from home.', desc:'If it goes well, earns {money:24}. If it goes badly, you lose 1 health.',
      chance:'slavic_baltic_trade',
      success:{ text:'You come back with a heavy bundle on the sled.', effects:{ gold:24, prestige:3 } },
      failure:{ text:'A storm keeps you under a bank for three days, and you come home with nothing but a cough.', effects:{ health:-1 } } },
    { label:'Buy pelts from your neighbors and sell them on. ({money:15})', desc:'Pay {money:15} and sell for {money:25}.',
      require:{ goldMin:15 }, effects:{ gold:10, skills:{ ste:1 } } },
    { label:'Trap close to the house.', desc:'Earns {money:6}.', effects:{ gold:6 } }
  ] },
{ id:'rise_north_hill_wall', title:'The Wall on the Hill',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['baltic','finnic'],
    religionGroups:['pagan','christian','finnic_traditional_476'], hasRole:'lord' }, weight:6, cooldown:8,
  text:'Word comes that strangers have been seen upriver. {lord} asks each household what it will give to the fort: food, labor or someone to stand on the wall.',
  options:[
    { label:'Give food. ({money:12})', desc:'Pay {money:12}. {lord} thinks better of you, and people see it.',
      require:{ goldMin:12 }, effects:{ gold:-12, opinion:{ role:'lord', amt:10 }, prestige:5 } },
    { label:'Keep watch yourself.', desc:'Costs 1 health. {lord} thinks better of you.',
      effects:{ health:-1, opinion:{ role:'lord', amt:8 }, skills:{ mar:1 } } },
    { label:'Send what custom asks and no more.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_north_elders', title:'The Elders Sit',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['baltic','finnic'],
    religionGroups:['pagan','christian','finnic_traditional_476'], seasonKinds:['spring','summer'] }, weight:6, cooldown:6,
  text:'Two households claim the same fishing water. The elders sit to hear them, and the whole district has come to listen.',
  options:[
    { label:'Speak among them.', desc:'Only men speak among the elders here. Good words help. If it goes well, people remember you.',
      require:{ sex:'m' }, chance:'slavic_baltic_speak',
      success:{ text:'The elders take up your words as if they had been their own.', effects:{ prestige:10, skills:{ lea:1 } } },
      failure:{ text:'An old man waits for you to finish and then shows why you are wrong.', effects:{ prestige:-3 } } },
    { label:'Settle it with a gift. ({money:6})', desc:'Pay {money:6}. Both households thank you.',
      require:{ goldMin:6 }, effects:{ gold:-6, prestige:5, skills:{ dip:1 } } },
    { label:'Listen and learn.', desc:'Adds 1 Learning.', effects:{ skills:{ lea:1 } } }
  ] },
{ id:'rise_north_young_hunters', title:'Young People at the Gate',
  trigger:{ tierMin:1, tierMax:3, minAge:16, cultureLineage:['baltic','finnic'],
    religionGroups:['pagan','finnic_traditional_476'], followers:{ min:0 } }, weight:5, cooldown:8,
  text:'Some young people with spears and no land of their own have heard that your household feeds those who stand by it.',
  options:[
    { label:'Feed them through the winter. ({money:14})', desc:'Pay {money:14}. Three of them follow you.',
      require:{ goldMin:14 }, effects:{ gold:-14, followers:{ count:3, loyalty:3 } } },
    { label:'Take the one who can hunt.', desc:'One follows you, and brings in {money:4}.',
      effects:{ gold:4, followers:{ count:1 } } },
    { label:'Send them on.', desc:'Nothing changes.', effects:{} }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_slavic_baltic';
})();
