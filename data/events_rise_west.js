/* Events of the Western rise path (data/rise_west.js). They fire only in
   campaigns that began in late antiquity and only once those households have
   moved to the Western path. Later campaigns keep the events they have.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length, selector = FBDATA.risePaths_west.western.selector;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_west = { eras:['late_antique'], yearMin:selector.yearMin };
  FBDATA.eventChances = FBDATA.eventChances || {};
  // How well the head of the house stands in a fight.
  FBDATA.eventChances.rise_west_fight = { base:0.35, min:0.15, max:0.85, steps:[{ kind:'skill', id:'mar', factor:0.025 }] };
  // How well the head of the house argues from memory and from documents.
  FBDATA.eventChances.rise_west_plea = { base:0.3, min:0.1, max:0.9, steps:[
    { kind:'skill', id:'dip', factor:0.025 }, { kind:'skill', id:'lea', factor:0.025 }] };

FBDATA.events.push(
{ id:'rise_west_council_chest', title:'The Council Chest',
  trigger:{ minAge:16, tierMin:1, tierMax:3 }, weight:20, once:true,
  text:'In the nearest old Roman town, the council chest is being cleared out. The lists of town councillors inside stop before your grandparents’ time. The clerk who holds the key says what everyone knows: people now look to whoever holds the land around them. A family that wants to rise needs land that its heirs can keep.',
  options:[
    { label:'Read through the old lists.', desc:'Learn from them.', effects:{ skills:{ lea:1 } } },
    { label:'Ask which families hold land now.', desc:'Talk to people who know.', effects:{ skills:{ dip:1 } } },
    { label:'Buy the chest. ({money:3})', desc:'Pay {money:3}. Your guests will notice it.', require:{ goldMin:3 },
      effects:{ gold:-3, prestige:4 } }
  ] },
{ id:'rise_west_boundary', title:'The Boundary Walk',
  trigger:{ minAge:16, tierMin:1, tierMax:2, chance:0.5 }, weight:7, cooldown:8,
  text:'The neighbors walk the field boundaries together, as they do every few years. At the old oak a man says that the stream marks the edge of your land. You remember a stone farther out.',
  options:[
    { label:'Argue for the stone.', desc:'This depends on how well you speak and what you have read.', chance:'rise_west_plea',
      success:{ text:'An old woman remembers the stone too. They dig, and there it is.', effects:{ prestige:6, gold:4 } },
      failure:{ text:'Nobody else remembers it. The stream it is.', effects:{ prestige:-3 } } },
    { label:'Pay a scribe to write down what everyone agrees. ({money:5})', desc:'Pay {money:5}. The neighbors respect it.',
      require:{ goldMin:5 }, effects:{ gold:-5, prestige:5, skills:{ lea:1 } } },
    { label:'Let the stream stand.', desc:'The neighbors are glad of the peace.', effects:{ popularOpinion:2 } }
  ] },
{ id:'rise_west_widow_estate', title:'A Widow’s Accounts',
  trigger:{ minAge:16, tierMin:1, tierMax:2, chance:0.4 }, weight:6, cooldown:10,
  text:'A widow nearby has run her family’s land alone for twelve years. Her barns are full, and she is asked to speak when land is bought and sold. She needs help with the harvest and offers to show you how she keeps her accounts.',
  options:[
    { label:'Help her and learn.', desc:'Hard work now and better sense with land later.', effects:{ skills:{ ste:1 }, prestige:2 } },
    { label:'Send hired hands in your place. ({money:4})', desc:'Pay {money:4}. She speaks well of your house.',
      require:{ goldMin:4 }, effects:{ gold:-4, prestige:4 } },
    { label:'You have a harvest of your own.', desc:'Earn a little from your own fields.', effects:{ gold:2 } }
  ] },
{ id:'rise_west_church_land', title:'Land Held for Rent',
  trigger:{ minAge:16, tierMin:1, tierMax:2, religionGroups:['christian'], chance:0.4 }, weight:6, cooldown:10,
  text:'A church holds fields that it cannot work. It lets them for a yearly rent, and they go back to the church when the holder dies. The priest asks whether you would take them for a few seasons.',
  options:[
    { label:'Take the fields. ({money:6})', desc:'Pay {money:6} for seed. A good crop pays it back twice over. A bad one does not.',
      require:{ goldMin:6 }, chance:0.6,
      success:{ text:'The crop is good. You pay the rent and keep the rest.', effects:{ gold:6, piety:2 } },
      failure:{ text:'Rain flattens the crop. You still owe the rent.', effects:{ gold:-6 } } },
    { label:'Work a few days there as a gift.', desc:'The priest will remember it.', effects:{ piety:5, opinion:{ role:'priest', amt:6 } } },
    { label:'Leave the fields to someone else.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_west_shield_line', title:'In the Line',
  trigger:{ careerRoles:['arms'], realmAtWar:true, notFlags:['seen_battle'], chance:0.5 }, wartime:true, weight:15, cooldown:4,
  text:'The enemy comes down the slope faster than you expected. Your shield touches the shields on both sides. There is no room to turn around.',
  options:[
    { label:'Hold your place.', desc:'You may win loot and a name, or a wound. Either way you have stood in a battle.', chance:'rise_west_fight',
      success:{ text:'They break first. Your arm shakes for an hour afterward.',
        effects:{ gold:8, prestige:10, skills:{ mar:1 }, setFlag:'seen_battle', log:'Stood in the line and won.' } },
      failure:{ text:'A spear finds your side. Someone drags you clear.',
        effects:{ health:-3, prestige:3, setFlag:'seen_battle' } } },
    { label:'Drop to the back.', desc:'You stay safe. People notice.', effects:{ prestige:-5 } }
  ] },
{ id:'rise_west_fallen_lord', title:'Your Lord Goes Down',
  trigger:{ careerRoles:['arms'], realmAtWar:true, flags:['seen_battle'], notFlags:['lords_favor'], chance:0.2 }, wartime:true, weight:8, cooldown:4,
  text:'A horse screams, and {lord} is on the ground with the enemy closing in. Nobody else is near enough to help.',
  options:[
    { label:'Run to help.', desc:'You risk a bad wound. A lord you save may trust you with more.', chance:'rise_west_fight',
      success:{ text:'You stand over {lord} until help comes. Your lord will not forget it.',
        effects:{ prestige:20, opinion:{ role:'lord', amt:50 }, skills:{ mar:1 }, setFlag:'lords_favor', log:'Saved the lord’s life in battle.' } },
      failure:{ text:'A blow to the head stops you halfway. Others reach your lord first, but people saw you run.',
        effects:{ health:-3, prestige:12, opinion:{ role:'lord', amt:25 } } } },
    { label:'Keep your place in the line.', desc:'You stay safe. Your lord may hear of it.', effects:{ prestige:-2 } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'rise_west';
    FBDATA.events[i].trigger.cultureLineage = selector.cultures.slice();
  }
})();
