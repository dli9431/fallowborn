/* Events of life under a converting ruler. They read the court change of the
   ruler above the household (js/court_change.js): which religion the court
   leaves and takes up, which side the head of the house is on and which step
   the court has reached. None fires while a court turns back, or for a ruler
   about their own court. No event changes anyone's religion: that stays with
   the Convert faith deed.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_conversion = { eras:['late_antique','early_medieval','high_medieval'] };

FBDATA.events.push(
/* ---------- a court that becomes Christian ---------- */
{ id:'rise_conversion_priest_plot', title:'The First Priest',
  trigger:{ minAge:16, tierMin:1, tierMax:2, state:[
    { reader:'court_change', args:{ court:'ruler', to:'christian', side:'old', stages:['clergy','dues'], back:false } },
    { reader:'court_change', args:{ court:'ruler', from:'christian' }, not:true }] }, weight:12, cooldown:60,
  text:'A priest sent from the ruler’s court asks for a plot of dry ground near the road. He wants room for a small church and a field to feed himself. Your family has such a corner.',
  options:[
    { label:'Give him the corner.', desc:'The court hears that your house helped first.',
      effects:{ prestige:6, opinion:{ role:'lord', amt:10 }, log:'Gave ground for the first church.' } },
    { label:'Say your family needs the ground.', desc:'Neighbors who keep the old ways stand with you.',
      effects:{ prestige:4, popularOpinion:5, opinion:{ role:'lord', amt:-5 } } },
    { label:'Sell it to him at a fair price.', desc:'Earns {money:10}. Nobody calls it a gift.',
      effects:{ gold:10 } }
  ] },
{ id:'rise_conversion_church_dues', title:'A Tenth for the New Church',
  trigger:{ minAge:16, tierMax:1, hasRole:'lord', state:[
    { reader:'court_change', args:{ court:'ruler', from:'pagan', to:'christian', side:'old',
      stages:['dues','laws','grants','offices'], back:false } }] }, weight:11, cooldown:32,
  text:'A collector says that a tenth of the harvest is now owed for a church that nobody here asked for. {lord} stands beside him and does not argue.',
  options:[
    { label:'Pay it without complaint.', desc:'{lord} remembers who gave no trouble.',
      effects:{ opinion:{ role:'lord', amt:10 }, prestige:2 } },
    { label:'Speak for the households that cannot pay.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'The collector agrees to take less this year. Your neighbors know who won it.',
        effects:{ prestige:10, popularOpinion:6, skills:{ dip:1 } } },
      failure:{ text:'You pay in full, and your name is noted.',
        effects:{ prestige:2, opinion:{ role:'lord', amt:-8 } } } },
    { label:'Hide part of the grain.', desc:'You keep {money:5}. {lord} may suspect it.',
      effects:{ gold:5, opinion:{ role:'lord', amt:-4 } } }
  ] },
{ id:'rise_conversion_white_shirt', title:'The White Shirt',
  trigger:{ minAge:16, tierMax:1, hasRole:'lord', state:[
    { reader:'court_change', args:{ court:'ruler', from:'pagan', to:'christian', side:'old', back:false } }] },
  weight:10, cooldown:60,
  text:'A neighbor went into the river to be baptized and came home in a new white shirt. A well-off sponsor now greets them by name. Some say it was all for the shirt. Your neighbor says it was not.',
  options:[
    { label:'Ask what the priest teaches.', desc:'You learn something, and {lord} hears that you asked. Convert faith in your deeds stays your own choice.',
      effects:{ skills:{ lea:1 }, piety:6, opinion:{ role:'lord', amt:6 } } },
    { label:'Say a shirt is a poor price for your gods.', desc:'Those who keep the old ways repeat it with pride.',
      effects:{ prestige:6, popularOpinion:4 } },
    { label:'Buy the shirt from your neighbor. ({money:2})', desc:'Pay {money:2}. It is good cloth, and your neighbor needed the silver.',
      require:{ goldMin:2 }, effects:{ gold:-2, popularOpinion:3 } }
  ] },
{ id:'rise_conversion_old_sanctuary', title:'The Old Sacred Place',
  trigger:{ minAge:16, tierMin:1, tierMax:3, state:[
    { reader:'court_change', args:{ court:'ruler', from:'pagan', to:'christian', side:'old', back:false } }] },
  weight:10, cooldown:60,
  text:'Word comes from the court that the old sacred place is to be closed. Some of your neighbors mean to go on meeting there after dark.',
  options:[
    { label:'Help close it.', desc:'Your lord counts you as a friend of the court. Many neighbors do not.',
      effects:{ prestige:6, opinion:{ role:'lord', amt:10 }, popularOpinion:-6 } },
    { label:'Keep the rites in secret.', desc:'You may be trusted for it, or found out.', chance:'skill_int',
      success:{ text:'Nobody who would tell ever learns of it. Your neighbors trust you with more than before.',
        effects:{ prestige:8, popularOpinion:6, piety:8 } },
      failure:{ text:'Someone talks. You pay to settle the matter.', effects:{ gold:-10, prestige:-4 } } },
    { label:'Ask that the building be kept for the new worship.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'The priest agrees to bless the old walls and leave them standing. Both sides thank you.',
        effects:{ prestige:10, popularOpinion:4, skills:{ dip:1 } } },
      failure:{ text:'The walls come down anyway.', effects:{ prestige:-3 } } }
  ] },
{ id:'rise_conversion_muslim_dues', title:'A Tax of Your Own',
  trigger:{ minAge:16, tierMax:2, state:[
    { reader:'court_change', args:{ court:'ruler', from:'muslim', to:'christian', side:'old',
      stages:['dues','laws','grants','offices'], back:false } }] }, weight:11, cooldown:32,
  text:'The new officials write the Muslim households into a list of their own. Those on it owe a payment that their Christian neighbors do not. The officials say worship may go on.',
  options:[
    { label:'Ask a Christian neighbor how one joins their church.', desc:'You learn how the new court works. Convert faith in your deeds stays your own choice.',
      effects:{ skills:{ lea:1 }, prestige:4 } },
    { label:'Pay it and keep your prayers.', desc:'Your own people honor you for it.',
      effects:{ prestige:4, popularOpinion:5, piety:6 } },
    { label:'Help the community ask for written terms.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'The officials put the sum and the right to worship in writing. People come to you with their next question.',
        effects:{ prestige:10, popularOpinion:6, skills:{ dip:1 } } },
      failure:{ text:'The officials will promise nothing on parchment.', effects:{ prestige:-2 } } }
  ] },

/* ---------- a court that becomes Muslim ---------- */
{ id:'rise_conversion_prayer_ground', title:'Ground for a Mosque',
  trigger:{ minAge:16, tierMin:1, tierMax:3, state:[
    { reader:'court_change', args:{ court:'ruler', to:'muslim', side:'old', back:false } }] }, weight:10, cooldown:60,
  text:'A Muslim teacher asks for ground where those who share the ruler’s religion can pray together. He says openly that the court will hear who helped.',
  options:[
    { label:'Give the ground.', desc:'Your lord counts your house as helpful. Some neighbors do not like it.',
      effects:{ prestige:6, opinion:{ role:'lord', amt:10 }, popularOpinion:-3 } },
    { label:'Keep your land for your own people.', desc:'Neighbors who share your faith stand with you.',
      effects:{ prestige:5, popularOpinion:6 } },
    { label:'Sell it to him at a fair price.', desc:'Earns {money:10}. Nobody calls it a gift.',
      effects:{ gold:10 } }
  ] },
{ id:'rise_conversion_head_tax', title:'The Head Tax',
  trigger:{ minAge:16, tierMax:2, state:[
    { reader:'court_change', args:{ court:'ruler', to:'muslim', side:'old', stages:['dues','laws','grants','offices'], back:false } },
    { reader:'court_change', args:{ court:'ruler', from:'pagan' }, not:true }] }, weight:11, cooldown:32,
  text:'The collectors have a new list. A household that keeps its religion now owes a head tax for its grown men, and in return the ruler promises it protection and its own worship.',
  options:[
    { label:'Ask what changes for a family that becomes Muslim.', desc:'You learn the rules of the new court. Convert faith in your deeds stays your own choice.',
      effects:{ skills:{ lea:1 }, prestige:4 } },
    { label:'Pay it and keep your faith.', desc:'Your own people honor you for it.',
      effects:{ prestige:4, popularOpinion:5, piety:6 } },
    { label:'Arrange for your neighbors to pay one sum together.', desc:'This depends on how well you manage.', chance:'skill_ste',
      success:{ text:'The collector is glad of one payment, and you keep the count.',
        effects:{ gold:8, prestige:8, popularOpinion:4 } },
      failure:{ text:'The shares do not add up, and you make up the difference.', effects:{ gold:-5 } } }
  ] },
{ id:'rise_conversion_old_list', title:'Still on the Old List',
  trigger:{ minAge:16, tierMax:2, state:[
    { reader:'court_change', args:{ court:'ruler', to:'muslim', side:'new', stages:['dues','laws','grants','offices'], back:false } },
    { reader:'court_change', args:{ court:'ruler', from:'pagan' }, not:true }] }, weight:10, cooldown:40,
  text:'The collector reads out your household among those who owe the head tax, though you are Muslim. Some officials were slow to take new believers off their lists.',
  options:[
    { label:'Take it before a judge.', desc:'This depends on what you know.', chance:'skill_lea',
      success:{ text:'The judge says a Muslim owes no head tax. Your name is struck out.',
        effects:{ gold:8, prestige:8, skills:{ lea:1 } } },
      failure:{ text:'The judge asks for witnesses you cannot bring. You pay for now.', effects:{ gold:-4 } } },
    { label:'Ask others who prayed beside you to speak.', desc:'They stand up for you, and word of it travels.',
      effects:{ popularOpinion:4, prestige:3 } },
    { label:'Pay and say nothing. ({money:4})', desc:'Pay {money:4}. The collector reports you as easy to deal with.',
      require:{ goldMin:4 }, effects:{ gold:-4, prestige:2 } }
  ] },

/* ---------- any court change ---------- */
{ id:'rise_conversion_new_judge', title:'A Judge with a Book',
  trigger:{ minAge:16, tierMin:1, tierMax:3, state:[
    { reader:'court_change', args:{ court:'ruler', side:'old', stages:['grants','offices'], back:false } },
    { reader:'court_change', args:{ court:'ruler', to:'pagan' }, not:true },
    { reader:'court_change', args:{ court:'ruler', from:'christian', to:'christian' }, not:true }] }, weight:9, cooldown:40,
  text:'The new judge shares the ruler’s religion. He answers from written rules, and a clerk writes down what each side says. You have a boundary quarrel that has waited a year.',
  options:[
    { label:'Bring it to the new judge.', desc:'You get a written ruling in your favor on part of the land.',
      effects:{ gold:8, skills:{ lea:1 } } },
    { label:'Settle it among your own people.', desc:'The old way holds, and they thank you for trusting it.',
      effects:{ prestige:6, popularOpinion:5 } },
    { label:'Pay someone to teach you the rules. ({money:6})', desc:'Pay {money:6}. People will want your advice.',
      require:{ goldMin:6 }, effects:{ gold:-6, prestige:5, skills:{ lea:1 } } }
  ] },
{ id:'rise_conversion_court_post', title:'A Place Near the Court',
  trigger:{ minAge:16, tierMin:2, tierMax:2, state:[
    { reader:'court_change', args:{ court:'ruler', side:'old', stages:['grants','offices'], back:false } }] }, weight:10, cooldown:40,
  text:'The ruler needs someone to count grain and carry word. Such places now go first to people who share the ruler’s religion. Your name has been mentioned.',
  options:[
    { label:'Say you are willing to be taught.', desc:'The court takes note. Convert faith in your deeds stays your own choice.',
      effects:{ prestige:6, gold:6, opinion:{ role:'lord', amt:6 } } },
    { label:'Offer your work and keep your faith.', desc:'This depends on how well you manage.', chance:'skill_ste',
      success:{ text:'Your accounts are too good to turn down. You are paid for the season’s work.',
        effects:{ gold:12, prestige:8, skills:{ ste:1 } } },
      failure:{ text:'The place goes to someone else.', effects:{ popularOpinion:3 } } },
    { label:'Stay on your own land.', desc:'Your neighbors are glad to keep you.', effects:{ popularOpinion:4 } }
  ] },
{ id:'rise_conversion_patron', title:'A Helping Hand',
  trigger:{ minAge:16, tierMax:2, state:[
    { reader:'court_change', args:{ court:'ruler', side:'new', back:false } }] }, weight:10, cooldown:40,
  text:'Someone with friends at court is looking after households that share the ruler’s religion, above all those new to it. Help is offered to yours.',
  options:[
    { label:'Take help to set up your household.', desc:'Earns {money:10}.', effects:{ gold:10 } },
    { label:'Ask for a good word where it counts.', desc:'Your name is spoken well of.',
      effects:{ prestige:8, opinion:{ role:'lord', amt:8 } } },
    { label:'Ask to be taught.', desc:'You learn the new customs well.', effects:{ skills:{ lea:1 }, piety:5 } }
  ] },
{ id:'rise_conversion_split_house', title:'Two Faiths at One Table',
  trigger:{ minAge:16, tierMax:3, state:[
    { reader:'court_change', args:{ court:'ruler', side:'old', back:false } }] }, weight:9, cooldown:60,
  text:'One of your kin has begun to pray as the ruler does. At the family meal nobody speaks of it, and then everybody does.',
  options:[
    { label:'Let them go with your goodwill.', desc:'You gain a relative who can speak for you on the other side.',
      effects:{ skills:{ dip:1 }, prestige:3 } },
    { label:'Hold the family to the old faith.', desc:'Those who share it look to your house.',
      effects:{ prestige:4, popularOpinion:4, piety:6 } },
    { label:'Try to keep both under one roof.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'Each keeps their own days, and nobody leaves. Others ask how you managed it.',
        effects:{ prestige:8, popularOpinion:4 } },
      failure:{ text:'Your kin moves out before winter.', effects:{ prestige:-3 } } }
  ] },
{ id:'rise_conversion_lord_asked', title:'Where Do You Stand?',
  trigger:{ minAge:16, tierMin:3, isVassal:true, state:[
    { reader:'court_change', args:{ court:'ruler', side:'old', back:false } }] }, weight:11, cooldown:40,
  text:'Your ruler wants to know where each lord stands. Those who follow the court expect to be first for new grants. The people on your land are watching too.',
  options:[
    { label:'Promise to hear the new teachers.', desc:'Your ruler is pleased. Convert faith in your deeds stays your own choice.',
      effects:{ opinionLiege:10, prestige:4 } },
    { label:'Promise loyal service in your own faith.', desc:'Your people honor you. Your ruler is less pleased.',
      effects:{ prestige:8, popularOpinion:6, opinionLiege:-5 } },
    { label:'Send a rich gift and no answer. ({money:25})', desc:'Pay {money:25}. The question waits.',
      require:{ goldMin:25 }, effects:{ gold:-25, opinionLiege:5 } }
  ] },
{ id:'rise_conversion_lord_tenants', title:'The Change on Your Land',
  trigger:{ minAge:16, tierMin:3, isVassal:true, state:[
    { reader:'court_change', args:{ court:'ruler', side:'new', back:false } }] }, weight:10, cooldown:40,
  text:'Your ruler wants to see the court’s religion take root on your land as well. Some of the people there keep the old ways.',
  options:[
    { label:'Pay for a teacher and a place of prayer. ({money:20})', desc:'Pay {money:20}. Your ruler hears of it.',
      require:{ goldMin:20 }, effects:{ gold:-20, opinionLiege:10, prestige:6, piety:8 } },
    { label:'Leave your people to their own ways.', desc:'They are grateful. Your ruler is less pleased.',
      effects:{ popularOpinion:8, prestige:3, opinionLiege:-4 } },
    { label:'Ask your people what they would accept.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'They agree to let a teacher come if nobody is forced to listen. Both your people and your ruler can live with it.',
        effects:{ opinionLiege:5, popularOpinion:5, skills:{ dip:1 } } },
      failure:{ text:'The meeting ends in shouting.', effects:{ popularOpinion:-4 } } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_conversion';
})();
