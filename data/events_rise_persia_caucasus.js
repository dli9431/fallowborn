/* Events of the Persian, Armenian and Georgian rise paths
   (data/rise_persia_caucasus.js). Culture, religion and year keep each event
   to the people of those paths. A win in a wartime event counts as a battle
   won in service. No condition reads the ruler's religion, so the tax roll
   asks for the governments that the caliphs and their governors use.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_persia_caucasus = { eras:['late_antique','early_medieval','high_medieval'] };
  FBDATA.eventChances = FBDATA.eventChances || {};
  // How well the head of the house reads, writes and remembers.
  FBDATA.eventChances.rise_pc_letters = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'lea', factor:0.04 }] };
  // How well the head of the house speaks to neighbors and officials.
  FBDATA.eventChances.rise_pc_word = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'dip', factor:0.04 }] };
  // How well the head of the house judges fields, animals and accounts.
  FBDATA.eventChances.rise_pc_accounts = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'ste', factor:0.04 }] };

FBDATA.events.push(
/* ---------- Persians of every date ---------- */
{ id:'rise_pc_owners_water', title:'The Night Turn of Water',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish'], chance:0.5 }, weight:8, cooldown:6,
  text:'Your owner’s field gets its water at night. Someone must stay by the channel and open the gate at the right hour, or the turn passes to a neighbor.',
  options:[
    { label:'Sit up and watch the stars.', desc:'Your owner thinks better of you. The cold may make you ill.', chance:0.75,
      success:{ text:'The field drinks its full share. Your owner remembers who kept watch.', effects:{ opinion:{ role:'lord', amt:8 } } },
      failure:{ text:'The field is watered, but you cough for a week.', effects:{ health:-1, opinion:{ role:'lord', amt:5 } } } },
    { label:'Trade the turn with a neighbor.', desc:'You sleep and make a friend. Your owner may not like it.', effects:{ popularOpinion:3, opinion:{ role:'lord', amt:-3 } } }
  ] },
{ id:'rise_pc_underground_channel', title:'The Channel Has Fallen In',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish'], chance:0.4 }, weight:7, cooldown:10,
  text:'The long underground channel that brings water from the hills is blocked. Whoever pays and leads the diggers will be remembered for it.',
  options:[
    { label:'Pay the diggers. ({money:14})', desc:'Pay {money:14}. The village knows who brought the water back.', require:{ goldMin:14 },
      effects:{ gold:-14, prestige:8, popularOpinion:5 } },
    { label:'Share the cost out among the houses.', desc:'This depends on how well you reckon.', chance:'rise_pc_accounts',
      success:{ text:'Each house pays for its own turn of water, and nobody can call it unfair.', effects:{ prestige:5, skills:{ ste:1 } } },
      failure:{ text:'They argue over the shares until the seedlings wilt.', effects:{ prestige:-3, popularOpinion:-2 } } },
    { label:'Leave it to the others.', desc:'You save your money. People notice.', effects:{ prestige:-3 } }
  ] },
{ id:'rise_pc_new_year', title:'Gifts at the New Year',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish'], seasonKinds:['spring'], chance:0.4 }, weight:7, cooldown:10,
  text:'It is the spring new year. People carry gifts to those above them and expect something back from the house that protects them.',
  options:[
    { label:'Send a fine gift. ({money:8})', desc:'Pay {money:8}. Your lord remembers a generous house.', require:{ goldMin:8 },
      effects:{ gold:-8, opinion:{ role:'lord', amt:10 } } },
    { label:'Give a feast for your neighbors. ({money:8})', desc:'Pay {money:8}. Your name grows at home.', require:{ goldMin:8 },
      effects:{ gold:-8, prestige:4, popularOpinion:5 } },
    { label:'Keep the day quietly.', desc:'Nothing changes.', effects:{} }
  ] },

/* ---------- Persia under the Sasanian kings ---------- */
{ id:'rise_pc_scribes_hand', title:'The Scribe’s Test',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish'], yearMax:650, chance:0.4 }, weight:7, cooldown:10,
  text:'A clerk of the district needs a clean copy of a contract by evening. Scribes are a class of their own and do not praise outsiders easily.',
  options:[
    { label:'Write it out for him.', desc:'This depends on your learning.', chance:'rise_pc_letters',
      success:{ text:'He reads it twice and finds nothing to scrape out. He asks your name.', effects:{ gold:4, prestige:4, skills:{ lea:1 } } },
      failure:{ text:'You blot the seal line, and the sheet is wasted.', effects:{ prestige:-3 } } },
    { label:'Pay him for lessons. ({money:8})', desc:'Pay {money:8}. You learn to read the hard script a little better.', require:{ goldMin:8 },
      effects:{ gold:-8, skills:{ lea:1 } } },
    { label:'Say your hands are for other work.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_pc_land_survey', title:'The King’s Surveyors',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish'], yearMax:650, chance:0.4 }, weight:7, cooldown:16,
  text:'The king’s men are counting fields, vines and palms to set a fixed tax. A mistake in the register will cost somebody for years.',
  options:[
    { label:'Walk the bounds with them.', desc:'This depends on how well you judge land.', chance:'rise_pc_accounts',
      success:{ text:'Every field is written down at its true size. Your neighbors thank you, and so does the surveyor.', effects:{ prestige:6, popularOpinion:4, opinion:{ role:'lord', amt:5 } } },
      failure:{ text:'A dry strip is written down as good land. The house that owns it blames you.', effects:{ popularOpinion:-5 } } },
    { label:'Give the surveyors a good meal. ({money:6})', desc:'Pay {money:6}. They take care over your own fields.', require:{ goldMin:6 },
      effects:{ gold:-6, prestige:2 } },
    { label:'Stay at home.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_pc_horse_review', title:'The Review of Horse',
  trigger:{ careerRoles:['arms'], cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish'], yearMax:650, chance:0.4 }, weight:8, cooldown:12,
  text:'The army’s inspector calls every horseman to show his mount and arms. Pay follows what he finds, not what a man says he owns.',
  options:[
    { label:'Buy what is missing first. ({money:12})', desc:'Pay {money:12}. You pass with honor.', require:{ goldMin:12 },
      effects:{ gold:-12, prestige:8, skills:{ mar:1 } } },
    { label:'Show what you have.', desc:'He may send you away.', chance:0.5,
      success:{ text:'Your gear is old but sound. He passes you.', effects:{ gold:6 } },
      failure:{ text:'He strikes your name from this year’s list.', effects:{ prestige:-5 } } }
  ] },

/* ---------- Persia after the conquest ---------- */
{ id:'rise_pc_tax_roll', title:'Who Answers for the Taxes',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish','muslim'], yearMin:651, yearMax:1099, government:{ forms:['territorial','administrative_monarchy'] }, chance:0.4 }, weight:8, cooldown:10,
  text:'The governor wants one person in your village to answer for its taxes. The one who does it keeps the ear of the government, and must pay what the others cannot.',
  options:[
    { label:'Take it on.', desc:'This depends on how well you reckon.', chance:'rise_pc_accounts',
      success:{ text:'The sum is paid on time and a little is left over. The governor’s clerk writes your name first.', effects:{ gold:12, prestige:5, opinion:{ role:'lord', amt:8 } } },
      failure:{ text:'The harvest is short, and you make up the sum from your own store.', effects:{ gold:-12, opinion:{ role:'lord', amt:3 }, popularOpinion:-3 } } },
    { label:'Plead for a lower sum for the village.', desc:'This depends on how well you speak.', chance:'rise_pc_word',
      success:{ text:'The clerk takes off a share for the dry fields.', effects:{ popularOpinion:7, prestige:4 } },
      failure:{ text:'He says the sum is fixed and does not forget that you asked.', effects:{ opinion:{ role:'lord', amt:-6 } } } },
    { label:'Let another family have it.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_pc_cousin_converts', title:'A Cousin Changes Faith',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish'], yearMin:651, chance:0.35 }, weight:6, cooldown:20,
  text:'A cousin has become a Muslim. He still shares the family’s water and one of its fields, and some at home want him shut out.',
  options:[
    { label:'Keep him at your table.', desc:'He can speak for you to officials. Some of your own people are hurt.',
      effects:{ opinion:{ role:'lord', amt:6 }, popularOpinion:-3 } },
    { label:'Divide the field and part kindly.', desc:'This depends on how well you speak.', chance:'rise_pc_word',
      success:{ text:'Each side gets what it can work, and the two houses still greet one another.', effects:{ prestige:5 } },
      failure:{ text:'The division ends in a quarrel before the judge.', effects:{ gold:-6, prestige:-2 } } },
    { label:'Stand with your community.', desc:'Your own people trust you more.', effects:{ piety:4, popularOpinion:4, opinion:{ role:'lord', amt:-4 } } }
  ] },
{ id:'rise_pc_old_books', title:'The Old Books',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['persian'], religionGroups:['zoroastrian','christian','jewish'], yearMin:651, chance:0.35 }, weight:6, cooldown:20,
  text:'A chest in a neighbor’s house holds books in the old script. Damp has reached them, and fewer people each year can read them.',
  options:[
    { label:'Pay for new copies. ({money:10})', desc:'Pay {money:10}. Your community honors the house that saved them.', require:{ goldMin:10 },
      effects:{ gold:-10, prestige:6, piety:5 } },
    { label:'Copy what you can yourself.', desc:'This depends on your learning.', chance:'rise_pc_letters',
      success:{ text:'Page by page you save most of one book, and learn it while you write.', effects:{ skills:{ lea:1 }, piety:3 } },
      failure:{ text:'The pages come apart in your hands.', effects:{ prestige:-1 } } },
    { label:'Leave the chest alone.', desc:'Nothing changes.', effects:{} }
  ] },

/* ---------- Armenians and Georgians ---------- */
{ id:'rise_pc_summer_pasture', title:'The High Pasture',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['armenian','georgian'], religionGroup:'christian', chance:0.5 }, weight:8, cooldown:6,
  text:'Your lord’s animals go up to the high grass for the summer. The one who goes with them eats better and sleeps badly.',
  options:[
    { label:'Go up with the herd.', desc:'Your lord is pleased if you bring them all back.', chance:0.7,
      success:{ text:'Not one animal is lost. Your lord counts them twice and nods.', effects:{ gold:3, opinion:{ role:'lord', amt:8 } } },
      failure:{ text:'A wolf takes a lamb, and you take a fall chasing it.', effects:{ health:-1, opinion:{ role:'lord', amt:-3 } } } },
    { label:'Stay for the harvest.', desc:'Your neighbors are glad of the help.', effects:{ popularOpinion:3 } }
  ] },
{ id:'rise_pc_young_horse', title:'A Colt From the Great House',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['armenian','georgian'], religionGroup:'christian', chance:0.4 }, weight:7, cooldown:12,
  text:'The great house sends a young horse to be broken in. A family that returns a steady mount may be asked to send a rider with the next one.',
  options:[
    { label:'Train it yourself.', desc:'This depends on how well you handle animals and their cost.', chance:'rise_pc_accounts',
      success:{ text:'The colt stands to the noise of shields. The lord’s man asks who trained it.', effects:{ prestige:6, opinion:{ role:'lord', amt:8 } } },
      failure:{ text:'The colt goes lame, and you pay for the care of it.', effects:{ gold:-8, opinion:{ role:'lord', amt:-4 } } } },
    { label:'Hire a trainer. ({money:10})', desc:'Pay {money:10}. The horse comes back well.', require:{ goldMin:10 },
      effects:{ gold:-10, opinion:{ role:'lord', amt:8 } } },
    { label:'Send it back untouched.', desc:'The lord’s man shrugs.', effects:{ opinion:{ role:'lord', amt:-5 } } }
  ] },
{ id:'rise_pc_lords_table', title:'A Place at the Table',
  trigger:{ minAge:16, tierMin:2, tierMax:3, cultureLineage:['armenian','georgian'], religionGroup:'christian', chance:0.4 }, weight:7, cooldown:12,
  text:'At the great house every seat shows a rank. A steward puts you below a family that you think stands no higher than yours.',
  options:[
    { label:'Ask politely for your place.', desc:'This depends on how well you speak.', chance:'rise_pc_word',
      success:{ text:'The steward moves the bench. Others saw it, and will remember it next time.', effects:{ prestige:8 } },
      failure:{ text:'The lord asks what the noise is. You sit where you were put.', effects:{ prestige:-5, opinion:{ role:'lord', amt:-5 } } } },
    { label:'Sit down and serve your lord well.', desc:'Your lord notices who makes no trouble.', effects:{ opinion:{ role:'lord', amt:6 } } }
  ] },
{ id:'rise_pc_church_stone', title:'A Name on the Church Wall',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['armenian','georgian'], religionGroup:'christian', chance:0.4 }, weight:6, cooldown:20,
  text:'The village church needs a new wall. Women and men who give are named in the stone, with the prayers they ask for.',
  options:[
    { label:'Give for the work. ({money:12})', desc:'Pay {money:12}. Your name stands on the wall.', require:{ goldMin:12 },
      effects:{ gold:-12, prestige:5, piety:10, opinion:{ role:'priest', amt:10 } } },
    { label:'Carry stone for a season.', desc:'Hard work, honestly given.', effects:{ health:-1, piety:5, popularOpinion:3 } },
    { label:'Give your prayers only.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_pc_gospel_copy', title:'The Last Page',
  trigger:{ minAge:16, tierMin:1, tierMax:2, careerRoles:['cloister','clergy','learned'], cultureLineage:['armenian','georgian'], religionGroup:'christian', chance:0.4 }, weight:7, cooldown:12,
  text:'A monastery is behind with a gospel book that a family has paid for. The monks ask you to copy the last gathering before the feast.',
  options:[
    { label:'Copy it.', desc:'This depends on your learning.', chance:'rise_pc_letters',
      success:{ text:'The book is finished. On the last page the copyist adds your name and asks the reader to pray for you.', effects:{ prestige:6, piety:6, skills:{ lea:1 } } },
      failure:{ text:'A tired eye drops a line, and a monk must scrape the page.', effects:{ prestige:-2, piety:1 } } },
    { label:'Mix ink and cut pens for them.', desc:'A small and useful service.', effects:{ piety:3, opinion:{ role:'priest', amt:5 } } }
  ] },
{ id:'rise_pc_pass_raiders', title:'Riders in the Pass',
  trigger:{ careerRoles:['arms'], realmAtWar:true, cultureLineage:['armenian','georgian'], religionGroup:'christian', chance:0.4 }, wartime:true, weight:10, cooldown:4,
  text:'Raiders are driving cattle toward the pass. Your lord’s riders are few, and the path above the ravine would put you ahead of them.',
  options:[
    { label:'Ride the high path.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'You come down in front of them. They leave the herd and scatter.', effects:{ gold:6, prestige:8, skills:{ mar:1 }, log:'Turned back raiders in a mountain pass.' } },
      failure:{ text:'The path gives way under your horse, and the raiders get through.', effects:{ health:-3, prestige:2 } } },
    { label:'Bring the villagers into the fort.', desc:'They will remember it.', effects:{ popularOpinion:3 } },
    { label:'Wait for more riders.', desc:'You stay safe. People notice.', effects:{ prestige:-3 } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_persia_caucasus';
})();
