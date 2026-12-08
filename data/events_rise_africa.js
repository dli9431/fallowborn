/* Events of the Berber, Coptic, Nubian and Ethiopian rise paths
   (data/rise_africa.js). Culture, religion and year keep each event to the
   people of those paths, so a household sees four to eight of them at one
   time. A win in a wartime event counts as a battle won in service.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_africa = { eras:['late_antique','early_medieval','high_medieval'] };

FBDATA.events.push(
/* ---------- Bound households of the Berber, Nubian and Ethiopian paths ---------- */
{ id:'rise_afr_stand_firm', title:'The Raiders at the Pens',
  trigger:{ tierMax:0, minAge:16, cultureLineage:['berber','nubian','abyssinian'], freedomRoutes:['brave_act'],
    hasRole:'lord', notFlags:['brave_for_master'], chance:0.5 }, weight:5, cooldown:12,
  text:'Raiders come for your owner’s animals while the grown sons of the house are away. You are the nearest one to the pens.',
  options:[
    { label:'Stand in the gate.', desc:'If you hold them off, your owner remembers it and you may later ask for freedom. If not, you may be badly hurt.', chance:0.6,
      success:{ text:'You hold the gate until the neighbors come. Your owner says before them all that you saved the house.',
        effects:{ setFlag:'brave_for_master', opinion:{ role:'lord', amt:15 }, prestige:5 } },
      failure:{ text:'They knock you down and drive the animals off.', effects:{ health:-2, opinion:{ role:'lord', amt:3 } } } },
    { label:'Run to fetch help.', desc:'You stay safe. Your owner is glad you raised the alarm.', effects:{ opinion:{ role:'lord', amt:3 } } }
  ] },

/* ---------- Berbers ---------- */
{ id:'rise_afr_summer_pasture', title:'Moving to the High Grass',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['berber'], followers:{ min:0 }, chance:0.5 }, weight:7, cooldown:8,
  text:'The low ground is dry and it is time to move the flocks up. Another group has already camped by the best spring. Your people ask what you will do.',
  options:[
    { label:'Agree to share the spring.', desc:'This depends on how well you speak. If it works, one of them joins you.', chance:'skill_dip',
      success:{ text:'You settle who waters on which days. A young herder from the other camp asks to travel with you.',
        effects:{ prestige:5, followers:{ count:1, loyalty:2 } } },
      failure:{ text:'The talk ends in shouting, and you move on to poorer grass.', effects:{ prestige:-3 } } },
    { label:'Give a sheep for the use of the water. ({money:8})', desc:'Pay {money:8}. Your people are glad of the easy summer.', require:{ goldMin:8 },
      effects:{ gold:-8, followers:{ loyalty:4 } } },
    { label:'Take the longer road to a far spring.', desc:'No quarrel, but a hard journey. Your people grumble.', effects:{ health:-1, followers:{ loyalty:-2 } } }
  ] },
{ id:'rise_afr_assembly', title:'The Men and the Elders Meet',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['berber'], followers:{ min:0 }, chance:0.5 }, weight:6, cooldown:8,
  text:'The heads of the households meet to judge a quarrel over a cut water channel. Both families have a claim on you.',
  options:[
    { label:'Offer a fair way to settle it.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'The channel is mended and both sides keep face. People begin to ask for you.', effects:{ prestige:7, popularOpinion:3 } },
      failure:{ text:'Each family thinks you favored the other.', effects:{ prestige:-3 } } },
    { label:'Stand by your own kin.', desc:'Your followers are pleased. Others are not.', effects:{ followers:{ loyalty:4 }, popularOpinion:-3 } },
    { label:'Stay silent.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_afr_hill_raid', title:'Riders in the Pass',
  trigger:{ careerRoles:['arms'], cultureLineage:['berber'], realmAtWar:true, chance:0.4 }, wartime:true, weight:9, cooldown:4,
  text:'An enemy column is climbing the pass with its pack animals strung out behind. Your leader asks who knows the path above them.',
  options:[
    { label:'Lead the way and strike the column.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'The column breaks in the narrow place. You come down with loaded animals.', effects:{ gold:7, prestige:8, skills:{ mar:1 }, log:'Struck an enemy column in a mountain pass.' } },
      failure:{ text:'They had scouts on the heights. You are carried home.', effects:{ health:-3, prestige:2 } } },
    { label:'Keep watch and send word.', desc:'A safe and useful job.', effects:{ prestige:2 } }
  ] },
{ id:'rise_afr_loom', title:'Blankets for the Market',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['berber'], goldMin:6, chance:0.4 }, weight:6, cooldown:8,
  text:'The women of your house weave through the winter. One of them says the town will pay well for striped blankets if there is dyed wool to make them.',
  options:[
    { label:'Buy the dyed wool. ({money:6})', desc:'Pay {money:6}. This depends on how well she and you judge the market.', require:{ goldMin:6 }, chance:'skill_ste',
      success:{ text:'The blankets sell before noon, and she asks for more wool next year.', effects:{ gold:8, prestige:2 } },
      failure:{ text:'The town is full of blankets this spring, and yours come home unsold.', effects:{ gold:-6 } } },
    { label:'Weave only for the house.', desc:'Nothing is risked.', effects:{} }
  ] },
{ id:'rise_afr_coast_gifts', title:'Gifts from the Coast',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['berber'], yearMax:749, followers:{ min:0 }, chance:0.4 }, weight:6, cooldown:10,
  text:'A governor on the coast wants quiet roads. His messenger brings gifts for any leader who will promise to keep the peace, and fine words about friendship.',
  options:[
    { label:'Take the gifts and promise peace.', desc:'You gain {money:8} and the ruler’s favor. Some of your people call it submission.',
      effects:{ gold:8, opinion:{ role:'lord', amt:8 }, followers:{ loyalty:-3 } } },
    { label:'Send the messenger home.', desc:'Your people admire it. The ruler does not.', effects:{ prestige:4, followers:{ loyalty:4 }, opinion:{ role:'lord', amt:-6 } } }
  ] },
{ id:'rise_afr_desert_road', title:'The Road South',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['berber'], yearMin:750, goldMin:10, chance:0.4 }, weight:7, cooldown:8,
  text:'A caravan is gathering to cross the great desert with cloth, copper and salt, and to come back with gold. The crossing takes months, and not every caravan arrives.',
  options:[
    { label:'Send goods with it. ({money:10})', desc:'Pay {money:10} now. You may get back more than twice as much, or nothing.', require:{ goldMin:10 }, chance:0.6,
      success:{ text:'The caravan returns, and your share is counted out in gold dust.', effects:{ gold:14, prestige:3 } },
      failure:{ text:'A well was dry where the guide expected water. The goods are lost.', effects:{ gold:-10 } } },
    { label:'Hire out your animals instead.', desc:'A small sure payment of {money:3}.', effects:{ gold:3 } },
    { label:'Stay out of it.', desc:'Nothing changes.', effects:{} }
  ] },

/* ---------- Copts ---------- */
{ id:'rise_afr_flood', title:'The Measure of the River',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['coptic'], religionGroups:['christian'], yearMin:642, chance:0.4 }, weight:7, cooldown:6,
  text:'The flood has come lower than the village hoped. Some fields stayed dry, but the tax was set as if every field had drunk.',
  options:[
    { label:'Ask for the dry fields to be struck off.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'An official walks the fields and lowers the sum. Your neighbors will not forget who asked.', effects:{ prestige:6, popularOpinion:5 } },
      failure:{ text:'The sum stands, and the official remembers your face.', effects:{ opinion:{ role:'lord', amt:-5 } } } },
    { label:'Help a poorer neighbor pay. ({money:8})', desc:'Pay {money:8}.', require:{ goldMin:8 }, effects:{ gold:-8, piety:5, popularOpinion:4 } },
    { label:'Pay your own share and say nothing.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_afr_church_roof', title:'A Roof for the Church',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['coptic'], religionGroups:['christian'], yearMin:642, chance:0.4 }, weight:6, cooldown:10,
  text:'A beam in your church has split. The repair needs money, a carpenter and an official who will not object to the work.',
  options:[
    { label:'Pay for the beam. ({money:12})', desc:'Pay {money:12}. The whole community is grateful.', require:{ goldMin:12 },
      effects:{ gold:-12, piety:10, prestige:4, opinion:{ role:'priest', amt:8 } } },
    { label:'Speak to the officials for the priest.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'The work is allowed, and the priest thanks you by name.', effects:{ prestige:5, opinion:{ role:'priest', amt:8 } } },
      failure:{ text:'You are told to come back another month.', effects:{ opinion:{ role:'priest', amt:2 } } } },
    { label:'Leave it to others.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_afr_monks_bread', title:'Bread for the Monks',
  trigger:{ minAge:16, tierMax:2, cultureLineage:['coptic'], religionGroups:['christian'], yearMin:642, chance:0.4 }, weight:6, cooldown:8,
  text:'A monastery across the fields buys rope, baskets and bread from the village, and the monks write letters for people who cannot.',
  options:[
    { label:'Bake and carry for them.', desc:'You earn {money:4} and their goodwill.', effects:{ gold:4, opinion:{ role:'priest', amt:4 } } },
    { label:'Ask a monk to teach you letters.', desc:'You learn something.', effects:{ skills:{ lea:1 } } },
    { label:'Give them bread as alms.', desc:'A gift for the good of your soul.', effects:{ piety:5 } }
  ] },
{ id:'rise_afr_pledged_cloak', title:'A Cloak Left in Pledge',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['coptic'], religionGroups:['christian'], yearMin:642, yearMax:968, goldMin:5, chance:0.4 }, weight:7, cooldown:8,
  text:'A neighbor needs money until the harvest and offers her good cloak as a pledge. Several women of the town lend small sums this way.',
  options:[
    { label:'Lend it and keep the cloak. ({money:5})', desc:'Pay {money:5} now. She may repay more after the harvest.', require:{ goldMin:5 }, chance:0.75,
      success:{ text:'She repays the loan and something over, and takes her cloak home.', effects:{ gold:3, prestige:1 } },
      failure:{ text:'The harvest fails her. The cloak sells for less than you lent.', effects:{ gold:-3 } } },
    { label:'Lend it and ask nothing more. ({money:5})', desc:'Pay {money:5}. People think well of you.', require:{ goldMin:5 }, effects:{ gold:-5, popularOpinion:4, piety:3 } },
    { label:'Say you have nothing to spare.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_afr_village_list', title:'Who Owes What',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['coptic'], religionGroups:['christian'], yearMin:642, yearMax:968, chance:0.4 }, weight:7, cooldown:8,
  text:'The district office wants the village’s list of taxpayers. The headman asks for help writing it. Leaving a name off would spare a family and could cost the village later.',
  options:[
    { label:'Write it carefully.', desc:'This depends on your learning.', chance:'skill_lea',
      success:{ text:'The list is clear and the office accepts it the first time.', effects:{ prestige:4, opinion:{ role:'lord', amt:7 } } },
      failure:{ text:'One man is written twice, and the headman has to answer for it.', effects:{ prestige:-3 } } },
    { label:'Leave off a family that has fled hunger.', desc:'The village is grateful. If anyone checks, it will go badly with you.', chance:0.7,
      success:{ text:'Nobody asks.', effects:{ popularOpinion:6 } },
      failure:{ text:'The office finds the gap and fines you.', effects:{ gold:-6, opinion:{ role:'lord', amt:-6 } } } }
  ] },
{ id:'rise_afr_officers_accounts', title:'The Officer’s Accounts',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['coptic'], religionGroups:['christian'], yearMin:969, chance:0.4 }, weight:7, cooldown:10,
  text:'An officer draws his living from the taxes of villages he rarely sees. His Coptic agent is ill, and somebody must make up the accounts before he arrives.',
  options:[
    { label:'Make up the accounts.', desc:'This depends on how well you manage money.', chance:'skill_ste',
      success:{ text:'The figures agree with the grain in store. The officer pays you and asks your name.', effects:{ gold:7, prestige:3, opinion:{ role:'lord', amt:8 } } },
      failure:{ text:'The figures do not agree, and he thinks somebody is robbing him.', effects:{ opinion:{ role:'lord', amt:-6 } } } },
    { label:'Send for the agent’s pupil.', desc:'The agent’s family is grateful.', effects:{ popularOpinion:3 } }
  ] },

/* ---------- Nubians ---------- */
{ id:'rise_afr_waterwheel', title:'The Waterwheel',
  trigger:{ minAge:16, tierMax:2, cultureLineage:['nubian'], chance:0.4 }, weight:7, cooldown:8,
  text:'The wheel that lifts river water to your fields has broken its gear. Without it the second crop will die within days.',
  options:[
    { label:'Repair it yourself.', desc:'This depends on how well you manage the farm.', chance:'skill_ste',
      success:{ text:'By evening the jars rise full again. A neighbor asks you to look at his wheel too.', effects:{ gold:4, prestige:3 } },
      failure:{ text:'The new peg splits. Part of the crop is lost.', effects:{ gold:-4, health:-1 } } },
    { label:'Pay a carpenter. ({money:7})', desc:'Pay {money:7}. The crop is safe.', require:{ goldMin:7 }, effects:{ gold:-7, prestige:1 } },
    { label:'Carry water by hand.', desc:'Hard work for a smaller crop.', effects:{ health:-1 } }
  ] },
{ id:'rise_afr_sisters_son', title:'The Son of the King’s Sister',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['nubian'], chance:0.4 }, weight:6, cooldown:12,
  text:'The crown here usually passes to the son of the king’s sister, and the mother of a king holds high honor. People of her house have come to your district looking for supplies and useful hands.',
  options:[
    { label:'Send her household a gift. ({money:10})', desc:'Pay {money:10}. Her people can speak for you at court.', require:{ goldMin:10 },
      effects:{ gold:-10, prestige:5, opinion:{ role:'lord', amt:8 } } },
    { label:'Offer to help them gather supplies.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'Her steward remembers you as the one who got things done.', effects:{ prestige:4, opinion:{ role:'lord', amt:6 } } },
      failure:{ text:'The village gives little, and the steward blames you.', effects:{ popularOpinion:-3 } } },
    { label:'Keep to your own work.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_afr_archers', title:'Arrows at the River',
  trigger:{ careerRoles:['arms'], cultureLineage:['nubian'], realmAtWar:true, chance:0.4 }, wartime:true, weight:9, cooldown:4,
  text:'Enemy boats are coming up the river. Nubian archers are known far beyond this valley, and your captain wants the best of them on the rocks above the narrows.',
  options:[
    { label:'Take your bow to the rocks.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'The first boat drifts back without a rower, and the others turn.', effects:{ gold:6, prestige:8, skills:{ mar:1 }, log:'Held the river narrows with the archers.' } },
      failure:{ text:'They land below you and come up behind the rocks.', effects:{ health:-3, prestige:2 } } },
    { label:'Move the village’s grain inland.', desc:'The village will remember it.', effects:{ popularOpinion:3 } }
  ] },
{ id:'rise_afr_bishop', title:'The Bishop Comes by Boat',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['nubian'], religionGroups:['christian'], chance:0.4 }, weight:6, cooldown:10,
  text:'The bishop is coming to your village for the feast. The church wall needs new paint, and someone must receive his party.',
  options:[
    { label:'Receive them in your house. ({money:10})', desc:'Pay {money:10}. People see whom the bishop sat with.', require:{ goldMin:10 },
      effects:{ gold:-10, piety:6, prestige:6, opinion:{ role:'priest', amt:6 } } },
    { label:'Help to paint the wall.', desc:'A day of work for the church.', effects:{ piety:5 } },
    { label:'Stand in the crowd.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_afr_northern_traders', title:'Traders at the Frontier',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['nubian'], yearMax:1099, goldMin:8, chance:0.4 }, weight:6, cooldown:8,
  text:'Merchants from Egypt are held to the northern end of the kingdom. A boatman will take your dates and hides down to meet them.',
  options:[
    { label:'Send a load north. ({money:8})', desc:'Pay {money:8} now. You may get back twice as much, or lose it.', require:{ goldMin:8 }, chance:0.65,
      success:{ text:'The boatman returns with fine cloth that sells at once.', effects:{ gold:8, prestige:2 } },
      failure:{ text:'The boat struck a rock in the cataract.', effects:{ gold:-8 } } },
    { label:'Ask the boatman about prices.', desc:'Better sense with money and goods.', effects:{ skills:{ ste:1 } } }
  ] },
{ id:'rise_afr_land_witness', title:'Witnesses to a Sale',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['nubian'], yearMin:1100, chance:0.4 }, weight:7, cooldown:10,
  text:'A woman of the village is selling a field she holds. A scribe writes the deed, the witnesses are named, and the buyer feeds them. A cousin now says the field was never hers alone to sell.',
  options:[
    { label:'Tell what you know of the field.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'Your account is accepted, and both families thank you for sparing them a longer quarrel.', effects:{ prestige:6, popularOpinion:3 } },
      failure:{ text:'The cousin says you were paid to speak.', effects:{ prestige:-3 } } },
    { label:'Watch how the scribe words the deed.', desc:'You learn how land is held and passed on.', effects:{ skills:{ lea:1 } } },
    { label:'Eat and say nothing.', desc:'Nothing changes.', effects:{} }
  ] },

/* ---------- Ethiopians ---------- */
{ id:'rise_afr_one_ox', title:'One Ox Short',
  trigger:{ minAge:16, tierMax:2, cultureLineage:['abyssinian'], chance:0.4 }, weight:7, cooldown:8,
  text:'The plow here wants two oxen, and one of yours has gone lame as the rains begin.',
  options:[
    { label:'Pair with a neighbor.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'You plow both fields with one team, turn and turn about.', effects:{ prestige:3, popularOpinion:3 } },
      failure:{ text:'He plows his own first, and your sowing is late.', effects:{ gold:-4 } } },
    { label:'Hire an ox. ({money:6})', desc:'Pay {money:6}. The field is sown in time.', require:{ goldMin:6 }, effects:{ gold:-6 } },
    { label:'Break the ground by hand.', desc:'It is heavy work.', effects:{ health:-1 } }
  ] },
{ id:'rise_afr_feast_table', title:'The Saint’s Day',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['abyssinian'], religionGroups:['christian'], chance:0.4 }, weight:6, cooldown:8,
  text:'It is your turn to give bread and drink to the neighbors who gather in a saint’s name. Whoever feeds them well is listened to afterward.',
  options:[
    { label:'Give a generous table. ({money:10})', desc:'Pay {money:10}. Your name is spoken well of.', require:{ goldMin:10 },
      effects:{ gold:-10, piety:6, prestige:6, popularOpinion:4 } },
    { label:'Give what you can.', desc:'A plain table, honestly offered.', effects:{ piety:3 } },
    { label:'Pass the turn to another.', desc:'You save your stores. People notice.', effects:{ prestige:-3 } }
  ] },
{ id:'rise_afr_highland_march', title:'The King’s Summons',
  trigger:{ careerRoles:['arms'], cultureLineage:['abyssinian'], realmAtWar:true, chance:0.4 }, wartime:true, weight:9, cooldown:4,
  text:'The host is marching down from the highlands. Your leader needs someone to seize the ford before the enemy reaches it.',
  options:[
    { label:'Go forward to the ford.', desc:'A win counts as a battle won in service. A loss may wound you.', chance:'battle',
      success:{ text:'You hold the far bank until the host comes up. Your leader names you to his own lord.', effects:{ gold:6, prestige:8, skills:{ mar:1 }, log:'Seized a river ford for the highland host.' } },
      failure:{ text:'They were there first. You are dragged back through the water.', effects:{ health:-3, prestige:2 } } },
    { label:'March with the supplies.', desc:'A safe and useful job.', effects:{ prestige:1 } }
  ] },
{ id:'rise_afr_coast_caravan', title:'Salt from the Lowlands',
  trigger:{ minAge:16, tierMin:1, tierMax:2, cultureLineage:['abyssinian'], yearMax:1136, goldMin:8, chance:0.4 }, weight:7, cooldown:8,
  text:'Traders are going down toward the coast for salt and foreign cloth. They will carry something of yours to exchange.',
  options:[
    { label:'Send hides and wax. ({money:8})', desc:'Pay {money:8} now. You may get back twice as much, or lose it.', require:{ goldMin:8 }, chance:0.65,
      success:{ text:'They climb back with salt that is as good as money.', effects:{ gold:8, prestige:2 } },
      failure:{ text:'The mules are lost on the long climb.', effects:{ gold:-8 } } },
    { label:'Buy a little salt on their return. ({money:3})', desc:'Pay {money:3}. A neighbor in need is glad of a share.', require:{ goldMin:3 }, effects:{ gold:-3, popularOpinion:3 } },
    { label:'Keep your goods at home.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_afr_church_grant', title:'What the District Owes',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['abyssinian'], yearMin:1137, chance:0.4 }, weight:7, cooldown:10,
  text:'The king has given a church the right to receive what your district once sent to the court. The clergy have come with a written list.',
  options:[
    { label:'Welcome them and help with the count.', desc:'This depends on your learning.', chance:'skill_lea',
      success:{ text:'The count is agreed without a quarrel, and the clergy remember your help.', effects:{ prestige:5, opinion:{ role:'priest', amt:8 } } },
      failure:{ text:'Your figures confuse everyone.', effects:{ prestige:-2 } } },
    { label:'Say that the old amounts were smaller.', desc:'The neighbors are pleased. The ruler’s people are not.', effects:{ popularOpinion:5, opinion:{ role:'lord', amt:-4 } } },
    { label:'Pay as you are told.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_afr_family_land', title:'A Cousin Claims a Share',
  trigger:{ minAge:16, tierMin:1, tierMax:3, cultureLineage:['abyssinian'], yearMin:1137, chance:0.4 }, weight:6, cooldown:12,
  text:'Here land can be claimed through descent from the one who first held it, by daughters’ lines as well as sons’. A cousin raised far away has come back to ask for a share.',
  options:[
    { label:'Give her a share.', desc:'Your family and neighbors think you just. Your own harvest is smaller.', effects:{ gold:-5, prestige:4, popularOpinion:4 } },
    { label:'Dispute her line before the elders.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'The elders find her proof too weak, and the field stays yours.', effects:{ gold:5, prestige:2 } },
      failure:{ text:'The elders recall her grandmother well. You give up the share and some of your good name.', effects:{ gold:-5, prestige:-4 } } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_africa';
})();
