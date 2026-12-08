/* Events of the Byzantine rise paths (data/rise_byzantine.js). Greek events
   follow the year: a household sees at most eight of them at one time. The
   Coptic and Syriac events end in 641 with their path.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_byzantine = { eras:['late_antique','early_medieval','high_medieval'] };
  FBDATA.eventChances = FBDATA.eventChances || {};
  // How well the head of the house reads, writes and knows the law.
  FBDATA.eventChances.rise_byz_letters = { base:0.3, min:0.1, max:0.9, steps:[{ kind:'skill', id:'lea', factor:0.04 }] };
  // How well the head of the house speaks before neighbors and officials.
  FBDATA.eventChances.rise_byz_plea = { base:0.3, min:0.1, max:0.9, steps:[
    { kind:'skill', id:'dip', factor:0.025 }, { kind:'skill', id:'lea', factor:0.015 }] };

FBDATA.events.push(
{ id:'rise_byz_tax_day', title:'The Tax List',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['greek'], chance:0.5 }, weight:7, cooldown:8,
  text:'The tax collector reads out the village list. One family has gone, and the neighbors are told to make up what it owed. The village answers for its taxes together.',
  options:[
    { label:'Pay a share for them. ({money:4})', desc:'Pay {money:4}. The village remembers it.', require:{ goldMin:4 },
      effects:{ gold:-4, prestige:4, popularOpinion:3 } },
    { label:'Check the figures.', desc:'This depends on how well you read.', chance:'rise_byz_letters',
      success:{ text:'A field has been counted twice. The collector corrects the list.', effects:{ gold:3, prestige:3, skills:{ lea:1 } } },
      failure:{ text:'The figures are right, and the collector does not like being doubted.', effects:{ prestige:-2 } } },
    { label:'Pay what is asked of you and no more.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_byz_looms', title:'Looms in the Back Room',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['greek'], chance:0.4 }, weight:6, cooldown:10,
  text:'A widow nearby keeps three looms busy and sells the cloth in town. What she leaves will be shared among her daughters as well as her sons. She offers to show you how she buys thread and keeps her accounts.',
  options:[
    { label:'Learn how she does it.', desc:'Better sense with money and stores.', effects:{ skills:{ ste:1 } } },
    { label:'Buy her cloth to sell again. ({money:6})', desc:'Pay {money:6}. You may sell it for more, or not.', require:{ goldMin:6 }, chance:0.65,
      success:{ text:'The cloth sells quickly.', effects:{ gold:6, prestige:2 } },
      failure:{ text:'The market is slow, and you sell at a loss.', effects:{ gold:-3 } } },
    { label:'Wish her well.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_byz_monastery', title:'The Monastery Gate',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['greek'], religionGroups:['christian'], chance:0.4 }, weight:6, cooldown:10,
  text:'A small religious house nearby feeds travelers and teaches a few pupils their letters. Winter is coming and its stores are low. Some such houses are run by monks and others by nuns.',
  options:[
    { label:'Send grain. ({money:4})', desc:'Pay {money:4}. The house prays for you and speaks well of you.', require:{ goldMin:4 },
      effects:{ gold:-4, piety:6, opinion:{ role:'priest', amt:8 } } },
    { label:'Work there and learn letters.', desc:'You give your time and learn something.', effects:{ skills:{ lea:1 }, piety:2 } },
    { label:'Promise a prayer.', desc:'It costs nothing.', effects:{ piety:1 } }
  ] },
{ id:'rise_byz_ford', title:'Raiders at the Ford',
  trigger:{ careerRoles:['arms'], cultureLineage:['greek'], realmAtWar:true, chance:0.4 }, wartime:true, weight:10, cooldown:4,
  text:'Raiders are driving the villageâ€™s cattle toward the river. Your officer wants them stopped at the ford before the rest of the troop can arrive.',
  options:[
    { label:'Hold the ford.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'The raiders turn back and leave the cattle. Your officer saw it all.', effects:{ gold:6, prestige:8, skills:{ mar:1 }, log:'Held the ford against raiders.' } },
      failure:{ text:'They force their way across, and you are cut in the water.', effects:{ health:-3, prestige:2 } } },
    { label:'Follow them and report.', desc:'A safe and useful job.', effects:{ prestige:2 } },
    { label:'Stay with the baggage.', desc:'You stay safe. People notice.', effects:{ prestige:-3 } }
  ] },
{ id:'rise_byz_muster', title:'The Muster',
  trigger:{ careerRoles:['arms'], cultureLineage:['greek'], yearMin:700, yearMax:1099, chance:0.4 }, weight:8, cooldown:8,
  text:'An officer calls the soldiers of the district together. He looks over each horse and weapon and asks how the family at home means to pay for them.',
  options:[
    { label:'Come with better gear. ({money:8})', desc:'Pay {money:8}. The officer will remember it.', require:{ goldMin:8 },
      effects:{ gold:-8, prestige:6, skills:{ mar:1 } } },
    { label:'Make the best of what you have.', desc:'This depends on how well you speak.', chance:'rise_byz_plea',
      success:{ text:'Your gear is old but cared for, and you explain it well.', effects:{ prestige:3 } },
      failure:{ text:'The officer has you stand aside and wait.', effects:{ prestige:-3 } } },
    { label:'Say that your fields need you.', desc:'You stay at home this year. People notice.', effects:{ gold:3, prestige:-4 } }
  ] },
{ id:'rise_byz_grant', title:'A Grant of Dues',
  trigger:{ careerRoles:['arms'], cultureLineage:['greek'], religionGroups:['christian'], yearMin:1100, chance:0.4 }, weight:8, cooldown:10,
  text:'An older soldier holds a grant for his service: the taxes and dues of some households are paid to him instead of to the court. The grant is called a pronoia. The land does not become his, and he does not expect his son to have the grant after him.',
  options:[
    { label:'Ask how he won it.', desc:'Learn how to speak to those who give such things.', effects:{ skills:{ dip:1 } } },
    { label:'Help him collect the dues.', desc:'You may be paid for it, or earn the villagersâ€™ dislike.', chance:0.6,
      success:{ text:'The households pay without trouble, and he gives you a share.', effects:{ gold:6 } },
      failure:{ text:'The villagers say he asks for more than the grant allows.', effects:{ popularOpinion:-3 } } },
    { label:'Leave him to it.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_byz_old_office', title:'The Seal Goes Back',
  trigger:{ minAge:16, tierMin:2, tierMax:3, cultureLineage:['greek'], chance:0.4 }, weight:8, cooldown:12,
  text:'A man who held office for many years has died. His children keep the house, the vineyards and the silver. The seal of his office went back to the court. Everyone with a post is thinking about what their own children will have.',
  options:[
    { label:'Spend on your own land and stores. ({money:20})', desc:'Pay {money:20}. A well-kept house outlasts a post.', require:{ goldMin:20 },
      effects:{ gold:-20, prestige:6, skills:{ ste:1 } } },
    { label:'Send a gift to your lord. ({money:10})', desc:'Pay {money:10}. Posts come through people who think well of you.', require:{ goldMin:10 },
      effects:{ gold:-10, opinion:{ role:'lord', amt:8 } } },
    { label:'Visit the family.', desc:'People value the kindness.', effects:{ popularOpinion:2 } }
  ] },
{ id:'rise_byz_notary_test', title:'The Notaryâ€™s Questions',
  trigger:{ minAge:16, tierMin:1, tierMax:2, careerRoles:['civic','learned'], sex:'m', cultureLineage:['greek'], yearMin:912, chance:0.4 }, weight:8, cooldown:10,
  text:'In Constantinople a new notary must know the law, write a clean hand and win the votes of the other notaries. A notary you know offers to question you the same way.',
  options:[
    { label:'Answer his questions.', desc:'This depends on your learning.', chance:'rise_byz_letters',
      success:{ text:'He nods at every answer and tells others about you.', effects:{ prestige:6, skills:{ lea:1 } } },
      failure:{ text:'You stumble on a rule about wills.', effects:{ prestige:-2 } } },
    { label:'Pay him for lessons. ({money:8})', desc:'Pay {money:8} and learn.', require:{ goldMin:8 },
      effects:{ gold:-8, skills:{ lea:1 } } },
    { label:'Not this year.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_byz_first_claim', title:'The Neighborâ€™s Field',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['greek'], yearMin:922, chance:0.3 }, weight:6, cooldown:12,
  text:'A neighbor must sell a field. The law gives kin and neighbors the first claim on it, ahead of powerful outsiders. A rich manâ€™s agent is already walking the boundary.',
  options:[
    { label:'Speak for the neighborsâ€™ claim.', desc:'This depends on how well you speak and know the law.', chance:'rise_byz_plea',
      success:{ text:'The field stays in the village, and your name is spoken with thanks.', effects:{ prestige:8, popularOpinion:4 } },
      failure:{ text:'The agent has better witnesses.', effects:{ prestige:-3 } } },
    { label:'Take the agentâ€™s money and say nothing.', desc:'Gain coin. Your neighbors will not forget it.', effects:{ gold:8, popularOpinion:-6 } },
    { label:'Stay out of it.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_byz_greek_receipt', title:'A Receipt in Greek',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['coptic','syriac'], religionGroups:['chalcedonian','miaphysite','nicene'], yearMax:641, chance:0.5 }, weight:8, cooldown:8,
  text:'Your tax receipt is written in Greek, and at home you speak another language. A village clerk who reads both says that people like him are always wanted.',
  options:[
    { label:'Puzzle it out.', desc:'This depends on your learning.', chance:'rise_byz_letters',
      success:{ text:'You find that a payment is missing from it, and the clerk adds it.', effects:{ gold:3, skills:{ lea:1 } } },
      failure:{ text:'The letters defeat you for now.', effects:{} } },
    { label:'Pay the clerk to teach you. ({money:5})', desc:'Pay {money:5} and learn.', require:{ goldMin:5 },
      effects:{ gold:-5, skills:{ lea:1 } } },
    { label:'Keep it safe and unread.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_byz_great_house', title:'The Great Estate',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['coptic','syriac'], religionGroups:['chalcedonian','miaphysite','nicene'], yearMax:641, chance:0.4 }, weight:6, cooldown:10,
  text:'A great family holds land in many villages and runs it through stewards and clerks. A steward is looking for someone who can count sacks honestly at harvest.',
  options:[
    { label:'Take the work.', desc:'Earn a little and learn how a large estate is run.', effects:{ gold:4, skills:{ ste:1 } } },
    { label:'Send the steward a gift. ({money:3})', desc:'Pay {money:3}. He will remember your house.', require:{ goldMin:3 },
      effects:{ gold:-3, opinion:{ role:'steward', amt:10 } } },
    { label:'Keep your distance.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_byz_valley_house', title:'The House up the Valley',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['coptic','syriac'], religionGroups:['chalcedonian','miaphysite','nicene'], yearMax:641, chance:0.4 }, weight:6, cooldown:10,
  text:'A house of sisters up the valley bakes bread for the poor and keeps careful accounts. The woman who leads it is often asked to settle quarrels.',
  options:[
    { label:'Send flour. ({money:3})', desc:'Pay {money:3}. The sisters pray for your house.', require:{ goldMin:3 },
      effects:{ gold:-3, piety:5, opinion:{ role:'priest', amt:6 } } },
    { label:'Take your quarrel to her.', desc:'A settled quarrel pleases the neighbors.', effects:{ popularOpinion:3 } },
    { label:'Pass by.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_byz_cloth_order', title:'An Order for Cloth',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['coptic','syriac'], religionGroups:['chalcedonian','miaphysite','nicene'], yearMax:641, chance:0.4 }, weight:6, cooldown:10,
  text:'A merchant wants a large piece of cloth woven before the autumn and will pay well if it is ready in time. Your household would have to give up its evenings.',
  options:[
    { label:'Take the whole order.', desc:'Good pay if you finish. A loss if you do not.', chance:0.6,
      success:{ text:'The cloth is ready on the day, and he pays in full.', effects:{ gold:9, skills:{ ste:1 } } },
      failure:{ text:'The work runs late, and the thread is already paid for.', effects:{ gold:-3, prestige:-2 } } },
    { label:'Share the work with neighbors.', desc:'Less pay and more goodwill.', effects:{ gold:3, popularOpinion:2 } },
    { label:'Turn it down.', desc:'Nothing changes.', effects:{} }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_byzantine';
})();
