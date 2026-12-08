/* Events of the slave-soldier rise paths (data/rise_slave_soldiers.js). The
   flag slave_soldier keeps every ordinary event to the man of those paths, so
   he sees eight in all. The two turns in the barracks belong to the dues
   guard_barracks (data/economy.js), and the path queues the master's death.
   A win in a wartime event counts as a battle won in service. One of the two
   fights also comes in peacetime, so a quiet reign does not stop his rise.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_slave_soldiers = { eras:['late_antique','early_medieval','high_medieval'] };
  FBDATA.eventChances = FBDATA.eventChances || {};
  // How well he rides and handles weapons.
  FBDATA.eventChances.rise_guard_skill = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'mar', factor:0.04 }] };
  // How well he speaks to officers and to other guards.
  FBDATA.eventChances.rise_guard_word = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'dip', factor:0.04 }] };

FBDATA.events.push(
/* ---------- In training ---------- */
{ id:'rise_guard_lessons', title:'The Barracks Teacher',
  trigger:{ flags:['slave_soldier'], tierMax:0, minAge:16, religionGroups:['pagan','christian','jewish','samaritan','zoroastrian'],
    provinceReligionGroup:'muslim', chance:0.7 }, weight:16, cooldown:4,
  text:'Every evening a teacher comes to the barracks. He teaches the recruits to read and say the prayers, and he explains what the words mean. Most of the others now pray together. He asks if you want to join them.',
  options:[
    { label:'Join them and become a Muslim.', desc:'You take the religion of this county. Recruits who share their master’s religion are freed sooner.',
      effects:{ convertToProvince:true, piety:5, opinion:{ role:'lord', amt:8 }, log:'Became a Muslim in the barracks.' } },
    { label:'Learn to read, but keep your own religion.', desc:'You learn something. You can still rise, but it takes longer.', effects:{ skills:{ lea:1 } } },
    { label:'Sleep through the lesson.', desc:'You rest. Your master hears of it.', effects:{ health:1, opinion:{ role:'lord', amt:-3 } } }
  ] },
{ id:'rise_guard_bunk', title:'The Next Mat',
  trigger:{ flags:['slave_soldier'], notFlags:['guard_comrade'], tierMax:0, minAge:16, chance:0.6 }, weight:9, cooldown:5,
  text:'The recruit on the next mat comes from a valley near your own. At night he talks about its horses. The men who train together here will be all the family you have for years.',
  options:[
    { label:'Share your bread and your stories.', desc:'You make a friend. He and his friends may stand by you when you are free.', effects:{ setFlag:'guard_comrade', prestige:2 } },
    { label:'Ask him to teach you his tricks on horseback.', desc:'You learn to ride and fight better.', effects:{ skills:{ mar:1 } } },
    { label:'Keep to yourself.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_guard_lance', title:'The Riding Ground',
  trigger:{ flags:['slave_soldier'], tierMax:1, minAge:16, hasRole:'lord', chance:0.5 }, weight:8, cooldown:5,
  text:'Your master has come to watch the riding. A small ring hangs from a post, and each man must take it on his lance at a gallop.',
  options:[
    { label:'Ride at full speed.', desc:'This depends on your skill at arms. If you fall, you may be hurt.', chance:'rise_guard_skill',
      success:{ text:'The ring slides down your lance. Your master asks an officer for your name.', effects:{ prestige:4, skills:{ mar:1 }, opinion:{ role:'lord', amt:8 } } },
      failure:{ text:'The lance hits the post, and you hit the ground.', effects:{ health:-1 } } },
    { label:'Ride slowly and take care.', desc:'A safe ride pleases your officer a little.', effects:{ opinion:{ role:'lord', amt:2 } } }
  ] },
{ id:'rise_guard_hunt', title:'The Lion in the Reeds',
  trigger:{ flags:['slave_soldier'], notFlags:['brave_for_master'], tierMax:0, minAge:16, hasRole:'lord', chance:0.35 }, weight:6, cooldown:8,
  text:'You hold the spare horses while your master hunts. A lion breaks out of the reeds and his horse throws him. You are nearer than the men with the spears.',
  options:[
    { label:'Step between them.', desc:'If you win, your master may free you for it. If not, you may be badly hurt.', chance:'battle',
      success:{ text:'You hold the lion off with a broken lance until the spearmen come. Your master says in front of them all that he owes you his life.',
        effects:{ setFlag:'brave_for_master', prestige:6, opinion:{ role:'lord', amt:15 }, log:'Saved the life of a master on a lion hunt.' } },
      failure:{ text:'The lion knocks you down before the spears reach it. Your master saw you try.', effects:{ health:-3, opinion:{ role:'lord', amt:6 } } } },
    { label:'Drive a horse toward him.', desc:'He can ride away. You stay safe.', effects:{ opinion:{ role:'lord', amt:3 } } }
  ] },

/* ---------- In service ---------- */
{ id:'rise_guard_charge', title:'The Guard Is Called',
  trigger:{ flags:['slave_soldier'], careerRoles:['arms'], minAge:16, realmAtWar:true, chance:0.5 }, wartime:true, weight:10, cooldown:3,
  text:'The line in front of you is giving way. The guard has waited behind it all morning. Now the drums call it forward.',
  options:[
    { label:'Ride in the first rank.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'The charge goes through them. When it is over, your officer calls the roll, and you answer.',
        effects:{ gold:8, prestige:8, skills:{ mar:1 }, opinion:{ role:'lord', amt:6 }, log:'Rode in the first rank of the guard.' } },
      failure:{ text:'A spear takes you out of the saddle, and your comrades carry you back.', effects:{ health:-3, prestige:2 } } },
    { label:'Stay beside your master.', desc:'It is an honorable and safer place.', effects:{ prestige:2, opinion:{ role:'lord', amt:4 } } }
  ] },
{ id:'rise_guard_road', title:'Robbers on the Pilgrim Road',
  trigger:{ flags:['slave_soldier'], careerRoles:['arms'], minAge:16, chance:0.4 }, wartime:true, weight:8, cooldown:4,
  text:'Robbers are stopping travelers two days from the city. Your master sends thirty of the guard to open the road, and you are one of them.',
  options:[
    { label:'Attack their camp at dawn.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'They have no time to mount. The travelers get back most of what they lost and tell the whole market about you.',
        effects:{ gold:5, prestige:6, opinion:{ role:'lord', amt:5 }, log:'Cleared robbers from the pilgrim road.' } },
      failure:{ text:'A dog barks, and the robbers are ready for you.', effects:{ health:-2 } } },
    { label:'Ride beside the travelers instead.', desc:'Nobody is robbed while you are there.', effects:{ prestige:2, popularOpinion:2 } }
  ] },

/* ---------- As a free man ---------- */
{ id:'rise_guard_old_comrades', title:'The Men You Trained With',
  trigger:{ flags:['slave_soldier','guard_comrade'], minAge:16, tierMin:1, tierMax:3, chance:0.7 }, weight:12, cooldown:6,
  text:'Your friend from the next mat is free now too. He comes to your door with three others from the same barracks. None of them has a brother in this country, and they call you one.',
  options:[
    { label:'Promise to stand together.', desc:'Four followers join you.', effects:{ followers:{ count:4, loyalty:8 }, clearFlag:'guard_comrade' } },
    { label:'Find them a good place in the guard.', desc:'Your master is pleased with them and with you.', effects:{ opinion:{ role:'lord', amt:8 }, prestige:3, clearFlag:'guard_comrade' } }
  ] },
{ id:'rise_guard_late_pay', title:'Three Months Without Pay',
  trigger:{ flags:['slave_soldier'], minAge:16, tierMin:1, tierMax:3, hasRole:'lord', chance:0.45 }, weight:8, cooldown:6,
  text:'The treasury has not paid the guard for three months. Angry men fill the yard. Some of them look at the treasurer’s house, and some of them look at you.',
  options:[
    { label:'Feed them from your own purse. ({money:12})', desc:'Pay {money:12}. Three men become your followers.', require:{ goldMin:12 },
      effects:{ gold:-12, prestige:5, followers:{ count:3, loyalty:8 } } },
    { label:'Speak to the treasurer for them.', desc:'This depends on how well you speak.', chance:'rise_guard_word',
      success:{ text:'He opens one chest, and the yard grows quiet. Both sides remember who talked.',
        effects:{ gold:6, prestige:6, opinion:{ role:'lord', amt:6 }, followers:{ count:1, loyalty:4 } } },
      failure:{ text:'He keeps you waiting until dark and gives you nothing.', effects:{ prestige:-2 } } },
    { label:'Shout with the rest.', desc:'You get paid. Your master will not forget who shouted.', effects:{ gold:10, opinion:{ role:'lord', amt:-12 }, followers:{ loyalty:4 } } }
  ] },

/* ---------- When the master dies ---------- */
{ id:'rise_guard_masters_death', title:'The Master Is Dead',
  trigger:{ never:true },
  text:'The lord you served is dead. Before the burial is over, the guard has begun to split. His successor sends you gifts. An old officer offers more. The men who trained with you want to know what you will do.',
  options:[
    { label:'Stand by his successor.', desc:'The new lord thinks well of you.', effects:{ prestige:4, opinion:{ role:'lord', amt:15 }, log:'Stood by a new lord when the old one died.' } },
    { label:'Join the old officer.', desc:'If he wins a place at court, you share it. If he loses, the new lord will hold it against you.', chance:'rise_guard_word',
      success:{ text:'The officer gets what he wanted, and the new lord needs you both.', effects:{ gold:25, prestige:15, opinion:{ role:'lord', amt:5 }, log:'Backed the winning side when an old lord died.' } },
      failure:{ text:'By evening the officer has fled, and you must explain yourself.', effects:{ gold:-10, prestige:-5, opinion:{ role:'lord', amt:-20 } } } },
    { label:'Stay with your own comrades.', desc:'Two more men follow you. The new lord is uneasy.', effects:{ followers:{ count:2, loyalty:12 }, opinion:{ role:'lord', amt:-4 } } }
  ] },

/* ---------- Turns in the barracks ---------- */
{ id:'rise_guard_long_drill', title:'The Long Drill',
  trigger:{ never:true }, contextValidator:'serf_tenure_context_valid',
  text:'For a month the recruits drill from before sunrise until noon: bow, lance and horse, and then all three again.',
  options:[
    { label:'Do all of it.', desc:'Costs 1 health and makes you a better fighter.', effects:{ health:-1, skills:{ mar:1 } } },
    { label:'Do only what you are told.', desc:'The turn is done.', effects:{} },
    { label:'Buy the drill officer a better saddle. ({money:3})', desc:'Pay {money:3}. He speaks well of you to your master.', require:{ goldMin:3 },
      effects:{ gold:-3, opinion:{ role:'lord', amt:5 } } }
  ] },
{ id:'rise_guard_night_watch', title:'The Night Watch',
  trigger:{ never:true }, contextValidator:'serf_tenure_context_valid',
  text:'The recruits take their turn on the palace wall. It is cold, and the hours are long. A man who falls asleep here is beaten.',
  options:[
    { label:'Keep awake until sunrise.', desc:'Costs 1 health. Your master hears good things about you.', effects:{ health:-1, opinion:{ role:'lord', amt:4 } } },
    { label:'Pay another recruit to stand there. ({money:2})', desc:'Pay {money:2}. The turn is done.', require:{ goldMin:2 }, effects:{ gold:-2 } },
    { label:'Sit down in a corner.', desc:'You may not be found.', chance:0.5,
      success:{ text:'Nobody comes by, and you feel rested.', effects:{} },
      failure:{ text:'The officer’s lamp finds you asleep.', effects:{ health:-2, opinion:{ role:'lord', amt:-6 } } } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_slave_soldiers';
})();
