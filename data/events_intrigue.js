/* Fallowborn — decision events for hostile intrigue. Resolution and exact
   identity validation live in js/intrigue.js; saved contexts contain ids and
   generation stamps, never rendered prose. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.intrigue = { eras:['late_antique','early_medieval','high_medieval'] };

/* ----- CT07: South court intrigue ----- */
FBDATA.events.push(
{ id:'south_court_taster', title:'The Taster Falls Ill',
  trigger:{ tierMin:4, minAge:16, religionGroups:['muslim'], yearMin:661,
    cultureLineage:['arabic','persian','turkic','berber','andalusi'], chance:0.08 },
  weight:5, cooldown:24,
  text:'The servant who tastes your dishes has taken to bed after the evening meal. The cooks swear to spoiled lamb. Others at your table are not so sure.',
  options:[
    { label:'Pay a physician and a second taster. ({money:15})', require:{ goldMin:15 }, desc:'Spend to make the table safe and to show the court that it is watched.', effects:{ gold:-15, prestige:4 } },
    { label:'Put the cooks to the question.', desc:'The court sees a suspicious master.', effects:{ prestige:2, piety:-4 } },
    { label:'Eat as before.', desc:'Show no fear and trust to God.', effects:{ piety:4, prestige:-2 } }
  ] },
{ id:'south_guard_arrears', title:'The Guard Asks for Arrears',
  trigger:{ tierMin:4, minAge:16, religionGroups:['muslim'], yearMin:833,
    cultureLineage:['arabic','persian','turkic','berber','andalusi'], chance:0.08 },
  weight:5, cooldown:24,
  text:'The captains of your slave-soldiers stand waiting in the outer court. Their pay is late, and they remind you politely of other masters who let it run later.',
  options:[
    { label:'Pay what is owed. ({money:30})', require:{ goldMin:30 }, desc:'The guard goes away content.', effects:{ gold:-30, prestige:5 } },
    { label:'Promise payment after the harvest.', desc:'They accept the promise without warmth.', effects:{ prestige:-6 } },
    { label:'Break the loudest captain to the ranks.', desc:'A hard answer that your rivals notice and your clergy dislike.', effects:{ prestige:4, piety:-6 } }
  ] },
{ id:'south_household_heir', title:'Whispers from the Inner Rooms',
  trigger:{ tierMin:3, minAge:16, hasChildren:true,
    cultureLineage:['arabic','persian','turkic','berber','andalusi','coptic','nubian','abyssinian'], chance:0.08 },
  weight:5, cooldown:28,
  text:'Each faction in your household has a child it wishes to see follow you, and each brings you stories about the others.',
  options:[
    { label:'Hear them all and promise nothing.', desc:'Patience keeps every faction hoping.', effects:{ prestige:2 } },
    { label:'Quiet them with gifts. ({money:15})', require:{ goldMin:15 }, desc:'Buy peace in the household for a season.', effects:{ gold:-15, prestige:5 } },
    { label:'Forbid the talk.', desc:'The whispers stop where you can hear them.', effects:{ prestige:-3 } }
  ] },
{ id:'south_mountain_dagger', title:'A Dagger by the Bed',
  trigger:{ tierMin:3, minAge:16, religionGroups:['muslim'], yearMin:1096, yearMax:1273,
    cultureLineage:['arabic','persian','turkic','syriac'], chance:0.06 },
  weight:4, cooldown:32,
  text:'You wake to find a dagger laid beside your bed, and no guard saw anyone pass. The household says it is a greeting from the mountain castles.',
  options:[
    { label:'Send a discreet gift to the castles. ({money:25})', require:{ goldMin:25 }, desc:'Buy a quieter sleep, at some cost to your name if it is known.', effects:{ gold:-25, prestige:-5 } },
    { label:'Change the guard and the sleeping place.', desc:'Take care without speaking of it.', effects:{ prestige:-2 } },
    { label:'Show the dagger in open court and laugh.', desc:'Courage is admired, whatever it may cost.', effects:{ prestige:8 } }
  ] },
{ id:'south_unbelief_charge', title:'A Charge of Unbelief',
  trigger:{ tierMin:3, minAge:16, religionGroups:['muslim'], yearMin:779,
    cultureLineage:['arabic','persian','turkic','berber','andalusi'], chance:0.06 },
  weight:4, cooldown:32,
  text:'Someone has carried your words to a judge, trimmed and rearranged until they sound like unbelief.',
  options:[
    { label:'Profess the faith before witnesses.', desc:'A public answer settles the judge, though some will remember that you had to give one.', effects:{ piety:6, prestige:-4 } },
    { label:'Endow a teacher of the law. ({money:20})', require:{ goldMin:20 }, desc:'Open generosity makes the charge hard to believe.', effects:{ gold:-20, piety:10 } },
    { label:'Dismiss it as court gossip.', desc:'The learned do not care to be dismissed.', effects:{ piety:-8 } }
  ] }
);
/* ----- end CT07 South court intrigue ----- */

FBDATA.events.push(
{ id:'justice_arrest', title:'An Order for Your Arrest',
  trigger:{ never:true }, contextValidator:'justice_response_valid',
  text:'{student} has sent officers to take you into custody. Submission puts you in their power; resistance may let you escape, but can lead to armed rebellion if you hold land under them.',
  options:[
    { label:'Submit to arrest.', desc:'Enter provisional custody. The ruler must hear your response before carrying out a sentence.', effects:{ custom:'justice_submit' } },
    { label:'Resist arrest.', desc:'Risk capture while attempting to evade the officers. A landed subject who escapes may rise in rebellion.', effects:{ custom:'justice_resist' } }
  ] },
{ id:'justice_hearing', title:'Judgment in Captivity',
  trigger:{ never:true }, contextValidator:'justice_response_valid',
  text:{ forms:{ select:'value', param:'sentenceKind', cases:{
    fine:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: pay {money:sentenceAmount} and be released.',
    industry_fine:'You are held in {student}’s custody for recorded unauthorized trading. The proposed fine collects {money:sentenceAmount} for the original public payee and releases you. A balance of {money:sentenceBalance} remains your personal liability. You may challenge the evidence before judgment.',
    industry_fine_closure:'You are held in {student}’s custody for recorded unauthorized trading. The proposed judgment closes the affected business while its law is active, collects {money:sentenceAmount} for the original public payee and releases you. Ownership is retained. A balance of {money:sentenceBalance} remains your personal liability. You may challenge the evidence before judgment.',
    industry_suspension:'You are held in {student}’s custody for recorded unauthorized operation. The proposed judgment suspends only the affected business for {sentenceSuspensionDays} days and releases you. No fine is charged. Ownership and worker contracts remain. You may challenge the evidence before judgment.',
    industry_closure:'You are held in {student}’s custody for recorded unauthorized operation. The proposed judgment closes only the affected business while its law is active and releases you. No fine is charged. Ownership and worker contracts remain. You may challenge the evidence before judgment.',
    ransom:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: pay {money:sentenceAmount} and be released without pardoning unresolved offenses.',
    penance:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: lose {sentencePietyCost} piety and {sentencePrestigeCost} prestige, then be released.',
    custody:{ select:'value', param:'sentenceCustodyMode', cases:{
      extension:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: add {sentenceTermDays} days to your prison term. Release is due in {sentenceRemainingDays} days.',
      other:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: a {sentenceTermDays}-day prison term, with time already served credited. Release is due in {sentenceRemainingDays} days.'
    } },
    death:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: death. Your response is heard before judgment is carried out.',
    corporal:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: permanent injury and deposition, then release.',
    exile:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: exile for five years and the loss of local titles and offices.',
    forfeiture:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: forfeiture of titles and lands within the ruler’s authority, then release.',
    pardon:'You are held in {student}’s custody. The proposed sentence is {sentenceName}: release.',
    other:'You are held in {student}’s custody. The ruler will hear your answer before passing sentence.'
  } } },
  options:[
    { label:'Plead for clemency.', desc:'Diplomacy and weaker evidence improve the chance of pardon. If refused, the announced sentence is carried out.', effects:{ custom:'justice_plead' } },
    { label:'Challenge the evidence.', desc:'Intrigue and weaker evidence improve the chance of acquittal. If the challenge fails, the announced sentence is carried out.', effects:{ custom:'justice_challenge' } },
    { label:'Offer compensation.', require:{ custom:'justice_can_pay' }, desc:'Pay the full assessed fine and accept release if this court permits settlement.', effects:{ custom:'justice_pay' } },
    { label:'Accept public penance.', require:{ custom:'justice_can_penance' }, desc:'Accept the religious sentence and release where this court permits it.', effects:{ custom:'justice_penance' } },
    { label:'Submit to sentence.', desc:'Accept the announced sentence.', effects:{ custom:'justice_submit' } }
  ] },
{ id:'intrigue_warning', title:'A Thread in the Dark',
  trigger:{ never:true }, contextValidator:'intrigue_warning_valid',
  text:'A frightened servant brings one clue: someone is preparing a grave attack on {student}. There is time for one response before the attempt.',
  options:[
    { label:'Investigate the clue.', desc:'Try to identify the plotter and weaken the attempt.', effects:{ custom:'intrigue_warning_investigate' } },
    { label:'Hire guards and tasters. ({money:15})', require:{ goldMin:15 }, desc:'Pay for security that sharply reduces the attempt’s chance.', effects:{ gold:-15, custom:'intrigue_warning_security' } },
    { label:'Set a counter-trap.', desc:'Risk strengthening the attempt in order to cancel it and obtain evidence against its author.', effects:{ custom:'intrigue_warning_countertrap' } },
    { label:'Ignore the warning.', desc:'Make no preparation. The attempt proceeds at its full strength.', effects:{ custom:'intrigue_warning_ignore' } }
  ] },
{ id:'intrigue_hearing', title:'Called to Answer',
  trigger:{ never:true }, contextValidator:'intrigue_hearing_valid',
  text:{ forms:{ select:'value', param:'sentence', cases:{
    compensation:'Evidence links your house to a hostile scheme. The lawful court projects compensation of {money:fine}, but will hear your answer first.',
    penance:'Evidence links your house to a hostile scheme. The lawful court projects public religious penance, but will hear your answer first.',
    prison:'Evidence links your house to a hostile scheme. The lawful court projects a year of imprisonment, but will hear your answer first.',
    forfeiture:'Evidence links your house to a hostile scheme. The lawful court projects forfeiture of land and station, but will hear your answer first.',
    outlawry:'Evidence links your house to a hostile scheme. The lawful court projects outlawry and loss of land, but will hear your answer first.',
    monastic_exile:'Evidence links your house to a hostile scheme. The lawful court projects deposition and monastic exile, but will hear your answer first.',
    blinding_deposition:'Evidence links your house to a hostile scheme. The lawful court projects blinding and deposition, but will hear your answer first.',
    execution:'Evidence links your house to a hostile scheme. The lawful court projects execution, but will hear your answer first.',
    qisas:'Evidence links your house to a proven killing. The lawful court projects qisas, but diya or another answer may still be heard.',
    other:'Evidence links your house to a hostile scheme. The lawful court convenes to judge the proof and hear your answer.'
  } } },
  options:[
    { label:'Challenge the proof.', desc:'Put your Intrigue against the strength of the evidence.', effects:{ custom:'intrigue_hearing_challenge' } },
    { label:'Offer compensation.', require:{ custom:'intrigue_hearing_can_pay' }, desc:'Pay the projected fine, diya, or wergild and accept public blame.', effects:{ custom:'intrigue_hearing_pay' } },
    { label:'Accept religious penance.', require:{ custom:'intrigue_hearing_can_penance' }, desc:'Submit to a public spiritual sentence where the court permits it.', effects:{ custom:'intrigue_hearing_penance' } },
    { label:'Submit to sentence.', desc:'Accept the court’s projected lawful punishment.', effects:{ custom:'intrigue_hearing_submit' } },
    { label:'Flee before judgment.', desc:'Abandon land and station to carry the household beyond the court’s reach.', effects:{ custom:'intrigue_hearing_flee' } },
    { label:'Resist with force.', require:{ custom:'intrigue_hearing_can_resist' }, desc:'Answer forfeiture through the existing attainder and independence-war path.', effects:{ custom:'intrigue_hearing_resist' } }
  ] },
{ id:'intrigue_captive_ransom', title:'A Ransom from the Shadows',
  trigger:{ never:true }, contextValidator:'intrigue_captive_ransom_valid',
  text:'Your captor offers release for {money:ransom}. Refuse, and the hidden confinement continues while your household waits.',
  options:[
    { label:'Pay the ransom. ({money:ransom})', require:{ custom:'intrigue_captive_ransom_can_pay' }, desc:'Pay the recorded demand and return home.', effects:{ custom:'intrigue_captive_ransom_pay' } },
    { label:'Refuse.', desc:'Remain captive and trust to escape or the captor’s death.', effects:{ custom:'intrigue_captive_ransom_refuse' } }
  ] }
);

  /* ----- CT05: West court intrigue ----- */
FBDATA.events.push(
{ id:'west_shorn_claimant', title:'A Shorn Head at the Gate',
  trigger:{ tierMin:3, cultureLineage:['frankish'], yearMin:481, yearMax:987, chance:0.08 },
  weight:4, cooldown:40,
  text:'A young man with freshly cropped hair comes to your gate after dark. His kinsmen cut it to bar him from their inheritance, and he asks to be hidden until it grows again.',
  options:[
    { label:'Shelter him.', desc:'Mercy is remembered, and so is defiance of his kin.', effects:{ piety:10, prestige:-5 } },
    { label:'Send him back under escort.', desc:'His kin will count you a friend.', effects:{ prestige:8, piety:-5 } },
    { label:'Give him silver for the road. ({money:10})', require:{ goldMin:10 }, desc:'Help him on his way without keeping him.', effects:{ gold:-10, piety:5 } }
  ] },
{ id:'west_mayors_men', title:'Officers of the Palace',
  trigger:{ tierMin:4, cultureLineage:['frankish'], yearMin:600, yearMax:751, chance:0.1 },
  weight:4, cooldown:40,
  text:'The mayor’s men arrive with polite words and a long memory. They wish to know whose orders you will follow when the king and the mayor disagree.',
  options:[
    { label:'Stand with the mayor.', desc:'Power lies where the offices are.', effects:{ prestige:8, piety:-5 } },
    { label:'Stand with the king.', desc:'An old line still commands old loyalty.', effects:{ piety:8, prestige:-5 } },
    { label:'Send gifts and promise nothing. ({money:20})', require:{ goldMin:20 }, desc:'Buy time from both.', effects:{ gold:-20, prestige:3 } }
  ] },
{ id:'west_burned_hall', title:'Smoke over the Next Hall',
  trigger:{ tierMin:2, cultureLineage:['norse'], yearMax:1300, chance:0.06 },
  weight:4, cooldown:40,
  text:'A neighboring hall burned in the night with its doors held shut. Survivors in scorched cloaks ask for a roof, and the burners will hear who gave one.',
  options:[
    { label:'Take them in. ({money:10})', require:{ goldMin:10 }, desc:'Feed and clothe them in front of everyone.', effects:{ gold:-10, prestige:10, piety:3 } },
    { label:'Turn them away.', desc:'Their feud is not yours.', effects:{ prestige:-6 } },
    { label:'Post a night watch on your own hall. ({money:5})', require:{ goldMin:5 }, desc:'Make sure no one can bar your doors unseen.', effects:{ gold:-5, prestige:2 } }
  ] },
{ id:'west_cupbearer', title:'The Cupbearer Falls Ill',
  trigger:{ tierMin:3, cultureLineage:['roman', 'gothic', 'frankish', 'german', 'english',
    'norman', 'italian', 'lombard', 'langobard_568', 'occitan', 'iberian'], chance:0.03 },
  weight:3, cooldown:40,
  text:'Your cupbearer doubles over after tasting the wine at supper. Half the hall looks toward the guest who brought the cask.',
  options:[
    { label:'Question the guest before the hall.', desc:'Sharp questions teach you much and offend many.', effects:{ prestige:-5, skills:{ int:1 } } },
    { label:'Hire a taster and new kitchen hands. ({money:12})', require:{ goldMin:12 }, desc:'Make the next attempt harder.', effects:{ gold:-12, prestige:3 } },
    { label:'Give thanks and drink water.', desc:'Accuse no one without proof.', effects:{ piety:4 } }
  ] }
);
  /* ----- end CT05 West court intrigue ----- */

/* ----- Court life as data: East plot court events -----
   Household moments beside the East plots of data/plots_east.js, kept to the
   same cultures and dates. */
FBDATA.events.push(
{ id:'east_plot_faction_chant', title:'Blue Against Green',
  trigger:{ minAge:16, cultureLineage:['greek'], yearMax:700 },
  weight:4, cooldown:12,
  text:'The Blues and the Greens are shouting each other down in the street. A man with a blue scarf asks your house to stand with his side.',
  options:[
    { label:'Pay for their banners. ({money:5})', desc:'Pay {money:5}. The faction cheers your name.', require:{ goldMin:5 }, effects:{ gold:-5, prestige:4 } },
    { label:'Keep your shutters closed.', desc:'You take no side.', effects:{} }
  ] },
{ id:'east_plot_blind_beggar', title:'The Man Without Eyes',
  trigger:{ minAge:16, cultureLineage:['greek'], yearMin:630 },
  weight:3, cooldown:16,
  text:'A blind man asks for bread at your door. He says he once commanded soldiers, until a rival had his eyes put out.',
  options:[
    { label:'Feed him and give him a coin. ({money:2})', desc:'Pay {money:2}. Charity to the fallen is remembered.', require:{ goldMin:2 }, effects:{ gold:-2, piety:4 } },
    { label:'Send him on his way.', desc:'You want nothing of another man’s enemies.', effects:{ piety:-2 } }
  ] },
{ id:'east_plot_new_monk', title:'A Habit Not Chosen',
  trigger:{ minAge:16, tierMin:2, cultureLineage:['greek'], religionGroup:'christian' },
  weight:3, cooldown:16,
  text:'A man who was shorn and sent to a monastery against his will asks you to carry a letter to his family.',
  options:[
    { label:'Carry the letter.', desc:'A kindness, though his enemies may hear of it.', effects:{ piety:4, prestige:-2 } },
    { label:'Hand it to the head of the monastery.', desc:'You stay clear of the quarrel.', effects:{ prestige:1 } }
  ] },
{ id:'east_plot_guard_talk', title:'Guardroom Talk',
  trigger:{ minAge:16, tierMin:3, cultureLineage:['greek'] },
  weight:3, cooldown:16,
  text:'An officer of the palace guard drinks at your table and speaks too freely about who might wear the crown next.',
  options:[
    { label:'Report what he said.', desc:'Loyalty is noticed, but his friends will not forgive it.', effects:{ prestige:4, piety:-2 } },
    { label:'Fill his cup and change the subject. ({money:3})', desc:'Pay {money:3}. No one can say you took part.', require:{ goldMin:3 }, effects:{ gold:-3 } }
  ] },
{ id:'east_plot_strange_cup', title:'A Cup Set Apart',
  trigger:{ minAge:16,
    cultureLineage:['turkic', 'khazar', 'magyar', 'hunnic_451', 'avar_568', 'oghuric_476', 'central_steppe_476'] },
  weight:3, cooldown:16,
  text:'At a great feast a cup is set before you that no one else has drunk from. Your host smiles and waits.',
  options:[
    { label:'Drink it down.', desc:'Trust your host before the whole company. If the trust is misplaced, you will suffer for it.', chance:0.85,
      success:{ text:'It is only the best of the mare’s milk. The company cheers your nerve.', effects:{ prestige:4 } },
      failure:{ text:'By morning you cannot stand, and you never learn who wished it.', effects:{ health:-2 } } },
    { label:'Offer it back to your host.', desc:'You live by caution, and the company sees it.', effects:{ prestige:-2 } }
  ] },
{ id:'east_plot_night_oath', title:'An Oath by Night',
  trigger:{ minAge:16, tierMin:3, isVassal:true, cultureLineage:['rus', 'slavic'],
    religionGroups:['orthodox', 'slavic_pagan', 'tengri'], yearMin:800 },
  weight:3, cooldown:16,
  text:'A few boyars meet after dark and ask you to swear with them against the man your lord now favors.',
  options:[
    { label:'Swear the oath.', desc:'If the boyars prevail, your name rises. If they are found out, it costs you.', chance:0.5,
      success:{ text:'The favorite is sent away, and the boyars remember who stood with them.', effects:{ prestige:6 } },
      failure:{ text:'Someone talks. Your lord hears every name, yours among them.', effects:{ prestige:-4, opinion:{role:'lord', amt:-10} } } },
    { label:'Warn your lord.', desc:'Your lord thanks you. The boyars will not.', effects:{ prestige:-2, opinion:{role:'lord', amt:8} } }
  ] }
);
/* ----- end east plot court events ----- */

  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'intrigue';
  }
})();
