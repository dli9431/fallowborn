/* Fallowborn: events of religious rulers and the people under them. The
   church_rule state condition (js/government_church_ai.js) asks whether the
   player rules a religious realm (holder:true) or lives under one they do not
   play (holder:false), and how its lands stand. The custom effects named there
   act on that realm. Household money pays for anything the player gives from
   their own purse. No event here touches the public treasury.
   The pack opens in 1070, the age of the reform popes, the first sworn towns
   against their bishops and the quarrels over lay advocates.
   Keep every event a literal object inside one FBDATA.events.push call: the
   language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.church_rulers = { eras:['high_medieval'], yearMin:1070 };

FBDATA.events.push(

/* ---------- the ruler ---------- */
{ id:'church_rulers_protector_stays', title:'A Protector Who Stays',
  trigger:{ minAge:16, religionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:true, power:'lay_protector', seized:true } }] }, weight:6, cooldown:8,
  text:'Your protector was paid to guard these lands, not to keep them. Their officers still sit in one of your counties, take its dues and hold its court. The canons say a sermon about stolen church land would shame them. Your clerks say that shame is cheap.',
  options:[
    { label:'Preach against them from the altar.', desc:'This depends on your learning. If it works, they give the county back.', chance:'skill_lea',
      success:{ text:'The sermon is copied and read in every church nearby. Within a month their officers leave.',
        effects:{ prestige:5, custom:'church_protector_leaves' } },
      failure:{ text:'The people listen politely. The officers stay, and now they know you are angry.', effects:{ prestige:-5 } } },
    { label:'Kneel before them in public and ask for the county back.', desc:'They give it back. People see you kneel.',
      effects:{ prestige:-6, custom:'church_protector_leaves' } },
    { label:'Let them keep it for now.', desc:'Nothing changes. People notice.', effects:{ prestige:-4 } }
  ] },
{ id:'church_rulers_fugitive_altar', title:'A Fugitive at the Altar',
  trigger:{ minAge:16, religionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:true, power:'church_sanctuary' } }] }, weight:5, cooldown:10,
  text:'A stranger ran into your church at dawn and took hold of the altar cloth. Armed men from a local family wait outside the door. They say the stranger killed one of their own in a quarrel over a field. The stranger says the dead man drew a knife first.',
  options:[
    { label:'Keep the stranger safe until a court can hear them.', desc:'The peace of the church is kept. The family leaves angry.',
      effects:{ piety:6, prestige:2, custom:'church_nobles_slighted' } },
    { label:'Hear both sides yourself.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'A witness saw the knife. The armed men go home, and both sides accept your word.',
        effects:{ prestige:6, custom:'church_nobles_pleased' } },
      failure:{ text:'Nobody accepts your word. The stranger slips away in the night.', effects:{ prestige:-4 } } },
    { label:'Open the door.', desc:'The family takes the stranger. People say the altar is not safe.',
      effects:{ piety:-6, custom:'church_nobles_pleased' } }
  ] },
{ id:'church_rulers_relics', title:'Relics for Sale',
  trigger:{ minAge:16, religionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:true, power:'pilgrim_care' } }] }, weight:5, cooldown:10,
  text:'A traveling monk has brought a box of relics: the bones of a saint, he says, saved from a church that burned. Pilgrims would come a long way to pray beside them. Your sacristan has seen many saints’ bones and believes in very few of them.',
  options:[
    { label:'Buy the relics from your own purse. ({money:25})', desc:'Pay {money:25} from your household. Pilgrims come, and the town gains by them.',
      require:{ goldMin:25 }, effects:{ gold:-25, piety:6, prestige:4, custom:'church_town_pleased' } },
    { label:'Ask where the relics came from.', desc:'This depends on your learning.', chance:'skill_lea',
      success:{ text:'His letters are true. He gives the relics to your church in return for prayers for his house.',
        effects:{ piety:8, prestige:3 } },
      failure:{ text:'The monk takes offense and sells them to a rival church.', effects:{ prestige:-3 } } },
    { label:'Send the monk away.', desc:'Your sacristan is pleased. The chapter wanted the pilgrims’ offerings.',
      effects:{ piety:2, custom:'church_chapter_slighted' } }
  ] },
{ id:'church_rulers_chapter_split', title:'A Divided Chapter',
  trigger:{ minAge:16, religionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:true, power:'church_factions' } }] }, weight:5, cooldown:10,
  text:'Your chapter cannot agree who should lead it under you. Half want an older member who knows the rule by heart. Half want a younger one with rich relatives. Both sides have come to you, and each says the other is buying votes.',
  options:[
    { label:'Support the older candidate.', desc:'The chapter is pleased. The rich relatives are not your concern today.',
      effects:{ piety:3, custom:'church_chapter_pleased' } },
    { label:'Support the candidate with rich relatives.', desc:'The local families are pleased. Some members talk of simony.',
      effects:{ piety:-3, custom:'church_nobles_pleased' } },
    { label:'Make them vote again with you in the room.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'With you watching, the vote is quick and clean.', effects:{ prestige:5, custom:'church_chapter_pleased' } },
      failure:{ text:'They shout at each other in front of you. Both sides blame you.', effects:{ prestige:-3, custom:'church_chapter_slighted' } } }
  ] },
{ id:'church_rulers_town_charter', title:'The Town Wants a Charter',
  trigger:{ minAge:16, religionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:true, power:'church_factions', charter:true } }] }, weight:6, cooldown:10,
  text:'The leading townspeople have sworn an oath to each other in the market square. They want a charter: their own court for small cases and a say in the tolls. They have not asked you in form yet. They want to know if you will listen when they do.',
  options:[
    { label:'Tell them to bring it to your next sitting.', desc:'They ask in form. You answer it like any other demand.',
      effects:{ custom:'church_town_presses' } },
    { label:'Praise their loyalty and promise nothing.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'They go home feeling heard. Nobody mentions the oath again this year.', effects:{ prestige:3, custom:'church_town_pleased' } },
      failure:{ text:'They hear the promise you did not make.', effects:{ custom:'church_town_slighted' } } },
    { label:'Tell them an oath against their lord is a sin.', desc:'They go home. They do not forget.',
      effects:{ piety:2, custom:'church_town_slighted' } }
  ] },
{ id:'church_rulers_hard_winter', title:'A Hard Winter',
  trigger:{ minAge:16, religionGroup:'christian', seasonKinds:['winter', 'mild_winter', 'cool_season'],
    state:[{ reader:'church_rule', args:{ holder:true, power:'church_lands' } }] }, weight:5, cooldown:12,
  text:'The frost has lasted for weeks and the price of bread has doubled. People queue at your gate. The church barns are full, but the chapter counts that grain as its own and needs it for the spring sowing.',
  options:[
    { label:'Open the church barns.', desc:'The hungry are fed. The chapter loses grain it was counting on.',
      effects:{ popularOpinion:8, piety:6, custom:'church_chapter_slighted' } },
    { label:'Buy grain from your own purse. ({money:30})', desc:'Pay {money:30} from your household. The barns stay full.',
      require:{ goldMin:30 }, effects:{ gold:-30, popularOpinion:6, piety:4 } },
    { label:'Keep the grain for the spring.', desc:'The town remembers the queue at your gate.',
      effects:{ popularOpinion:-5, custom:'church_town_slighted' } }
  ] },
{ id:'church_rulers_peace_oath', title:'An Oath on the Relics',
  trigger:{ minAge:16, religionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:true, power:'church_peace', peace:true } }] }, weight:5, cooldown:8,
  text:'Your holy peace holds, but a rider from a local family has driven off a farmer’s cattle. The family swore the peace in your church with their hands on the relics. Now they say the cattle were owed to them.',
  options:[
    { label:'Call the family to swear again before the relics.', desc:'This depends on your learning.', chance:'skill_lea',
      success:{ text:'They bring the cattle back and swear again before a crowd.', effects:{ prestige:6, piety:3 } },
      failure:{ text:'They do not come. People wonder what your peace is worth.', effects:{ prestige:-5 } } },
    { label:'Pay the farmer from your own purse. ({money:15})', desc:'Pay {money:15} from your household. The farmer is whole again.',
      require:{ goldMin:15 }, effects:{ gold:-15, popularOpinion:4, piety:2 } },
    { label:'Let it pass, to keep the family friendly.', desc:'The local families are pleased. The peace seems weaker.',
      effects:{ popularOpinion:-3, custom:'church_nobles_pleased' } }
  ] },

/* ---------- the people under a religious ruler ---------- */
{ id:'church_rulers_protector_men', title:'The Protector’s Men',
  trigger:{ minAge:16, provinceReligionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:false, power:'lay_protector', guarded:true } }] }, weight:5, cooldown:10,
  text:'Men who serve the protector of these church lands have come to be fed. They say it is their right while they guard you. Nobody here has seen them guard anything but the inn.',
  options:[
    { label:'Feed them and keep the peace. ({money:5})', desc:'Pay {money:5}. They leave you alone.', require:{ goldMin:5 },
      effects:{ gold:-5 } },
    { label:'Complain to the ruler’s steward.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'The steward writes to the protector. The men move on.', effects:{ prestige:3, popularOpinion:3 } },
      failure:{ text:'The steward is busy. The men hear who complained.', effects:{ health:-3, prestige:-2 } } },
    { label:'Hide what you have and say nothing.', desc:'They take what they find.', effects:{ gold:-2 } }
  ] },
{ id:'church_rulers_altar_refuge', title:'A Neighbor at the Altar',
  trigger:{ minAge:16, provinceReligionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:false, power:'church_sanctuary' } }] }, weight:5, cooldown:10,
  text:'A neighbor has fled into the church and will not let go of the altar. Their pursuers are camped in the churchyard. The priest asks the parish to bring food, so that nobody can say the church starved them out.',
  options:[
    { label:'Bring bread to the church. ({money:3})', desc:'Pay {money:3}. The parish sees whose side you are on.', require:{ goldMin:3 },
      effects:{ gold:-3, piety:4 } },
    { label:'Speak to the pursuers.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'They agree to wait for the ruler’s court.', effects:{ prestige:4, piety:2 } },
      failure:{ text:'They tell you to mind your own business, and push you over.', effects:{ health:-2 } } },
    { label:'Stay at home.', desc:'The priest notices who did not come.', effects:{ piety:-1 } }
  ] },
{ id:'church_rulers_pilgrims_pass', title:'Pilgrims at the Door',
  trigger:{ minAge:16, provinceReligionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:false, power:'pilgrim_care' } }] }, weight:5, cooldown:10,
  text:'A band of pilgrims on the way to the shrine has stopped at your door. They are tired, and one of them is sick. They offer a coin for a bed in the barn and a hot meal.',
  options:[
    { label:'Take them in for nothing.', desc:'You spend a little. They pray for you.', effects:{ gold:-2, piety:5 } },
    { label:'Take their coin.', desc:'You earn {money:3}.', effects:{ gold:3 } },
    { label:'Send them on to the church hostel.', desc:'The church is meant to care for them.', effects:{ piety:-1 } }
  ] },
{ id:'church_rulers_canons_vote', title:'The Chapter Cannot Agree',
  trigger:{ minAge:16, provinceReligionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:false, power:'church_factions' } }] }, weight:5, cooldown:10,
  text:'The clergy of the chapter cannot agree who should lead them, and the whole town takes sides. Each party buys drinks for anyone who will shout its candidate’s name outside the chapter house.',
  options:[
    { label:'Shout for the side with the free wine.', desc:'A good evening and a sore head.', effects:{ health:-1, popularOpinion:2 } },
    { label:'Pray for a wise choice and stay away.', desc:'A quiet evening.', effects:{ piety:3 } },
    { label:'Offer to carry letters between the two sides.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'Both sides trust you a little. One of them pays for your trouble.', effects:{ gold:5, prestige:3 } },
      failure:{ text:'Each side thinks you spy for the other.', effects:{ prestige:-3 } } }
  ] },
{ id:'church_rulers_charter_meeting', title:'An Oath in the Square',
  trigger:{ minAge:16, provinceReligionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:false, power:'church_factions', charter:true } }] }, weight:6, cooldown:10,
  text:'The leading townspeople are meeting in the square to swear an oath. They want a charter from the ruler: their own court for small cases and a say in the tolls. They ask you to swear with them.',
  options:[
    { label:'Swear the oath with them.', desc:'The town asks the ruler for its charter. People will know you stood with them.',
      effects:{ prestige:3, custom:'church_town_presses' } },
    { label:'Give money for the town’s case. ({money:8})', desc:'Pay {money:8}. You stay out of sight.', require:{ goldMin:8 },
      effects:{ gold:-8, popularOpinion:4 } },
    { label:'Keep away from oaths.', desc:'Your neighbors notice.', effects:{ popularOpinion:-1 } }
  ] },
{ id:'church_rulers_church_grain', title:'The Church’s Grain',
  trigger:{ minAge:16, provinceReligionGroup:'christian', seasonKinds:['winter', 'mild_winter', 'cool_season'],
    state:[{ reader:'church_rule', args:{ holder:false, power:'church_lands' } }] }, weight:5, cooldown:12,
  text:'The winter is long and your stores are low. The church barns are full. People say the ruler gives grain to anyone who asks at the gate, but the queue is long and the clerks are slow.',
  options:[
    { label:'Wait in the queue.', desc:'A cold day for a sack of grain worth {money:4}.', effects:{ health:-2, gold:4 } },
    { label:'Buy grain at the market. ({money:6})', desc:'Pay {money:6}. Your household eats well.', require:{ goldMin:6 },
      effects:{ gold:-6, health:2 } },
    { label:'Ask the priest to speak for you.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'The priest takes you to the front of the queue.', effects:{ gold:4, piety:2 } },
      failure:{ text:'The priest says everyone must wait. You go home with nothing.', effects:{ health:-2 } } }
  ] },
{ id:'church_rulers_new_tenant', title:'A New Lord Counts the Cows',
  trigger:{ minAge:16, provinceReligionGroup:'christian',
    state:[{ reader:'church_rule', args:{ holder:false, power:'church_lands', leased:true } }] }, weight:6, cooldown:12,
  text:'The church has leased this county to a neighboring lord. Their stewards came this week to count every hearth and every cow. They say the rents will not change. Nobody believes them.',
  options:[
    { label:'Welcome the stewards with a gift. ({money:5})', desc:'Pay {money:5}. They will remember a friendly face.', require:{ goldMin:5 },
      effects:{ gold:-5, prestige:2 } },
    { label:'Count your own cows before they do.', desc:'This depends on how well you manage things.', chance:'skill_ste',
      success:{ text:'Your count is right and theirs is wrong. You pay less this year.', effects:{ gold:6 } },
      failure:{ text:'Your count is wrong, and the stewards fine you for it.', effects:{ gold:-4 } } },
    { label:'Complain to your neighbors.', desc:'They agree with every word.', effects:{ popularOpinion:2 } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'church_rulers';
})();
