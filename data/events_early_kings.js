/* Fallowborn: events of early kingdoms. A power is read with the realm_power
   state condition (js/government_powers.js). contextSelector names the people or
   the county a story is about (js/royal_stories.js).
   Keep every event a literal object inside one FBDATA.events.push call: the
   language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.early_kings = { eras:['late_antique'] };

FBDATA.events.push(

/* ---------- the warband ---------- */
{ id:'early_kings_slighted', title:'A Warrior Feels Slighted',
  trigger:{ minAge:16, followers:{ min:3, of:'king' } }, weight:6, cooldown:8,
  text:'You gave the seat beside you to a newcomer. The man who used to sit there has fought for you for years. Tonight he stands at the door with his cloak on, and the hall has gone quiet.',
  options:[
    { label:'Give him a gold ring and his old seat. ({money:20})', desc:'Pay {money:20}. Your warriors remember a gift.', require:{ goldMin:20 },
      effects:{ gold:-20, followers:{ loyalty:8, gifts:4 } } },
    { label:'Tell the hall what he has done for you.', desc:'This depends on how well you speak and lead.', chance:'followers_word',
      success:{ text:'The benches roar his name. He takes off his cloak.', effects:{ followers:{ loyalty:6 } } },
      failure:{ text:'You forget the fight he was proudest of. He leaves before you finish.', effects:{ followers:{ count:-1, loyalty:-3 } } } },
    { label:'Let him go.', desc:'One warrior leaves. The others watch.', effects:{ followers:{ count:-1, loyalty:-4 } } }
  ] },
{ id:'early_kings_rival_gold', title:'Gold From Another Hall',
  trigger:{ minAge:16, followers:{ min:5, loyaltyMax:80, of:'king' } }, weight:6, cooldown:10,
  text:'A harper has been singing about a king who gives gold arm rings to every man at his table. He also carries a purse. Three of your warriors have already looked inside it.',
  options:[
    { label:'Give more than the other king offers. ({money:35})', desc:'Pay {money:35}. Nobody leaves.', require:{ goldMin:35 },
      effects:{ gold:-35, followers:{ loyalty:12, gifts:6 } } },
    { label:'Remind them of their oath.', desc:'They may stay or go.', chance:'followers_word',
      success:{ text:'One of them throws the ring into the fire. The harper leaves at dawn.', effects:{ prestige:4, followers:{ loyalty:6 } } },
      failure:{ text:'In the morning three beds are empty.', effects:{ followers:{ count:-3, loyalty:-4 } } } },
    { label:'Let them choose freely.', desc:'Two warriors leave. Those who stay mean it.', effects:{ followers:{ count:-2, loyalty:5 } } }
  ] },
{ id:'early_kings_dead_share', title:'The Share of the Dead',
  trigger:{ minAge:16, isVassal:false, followers:{ min:4, of:'king' },
    state:[{ reader:'realm_power', args:{ of:'own', power:'shared_spoils' } }] }, weight:5, cooldown:12,
  text:'A woman walks into your hall in her travelling shoes. Her son died in your service. She says a share was promised to him, and that she has come to collect it, because nobody brought it to her.',
  options:[
    { label:'Pay the full share. ({money:25})', desc:'Pay {money:25}. Your warriors see that their families are safe.', require:{ goldMin:25 },
      effects:{ gold:-25, followers:{ loyalty:10, gifts:4 } } },
    { label:'Ask your warriors what he earned.', desc:'A fair count pleases them. A poor one does not.', chance:'skill_ste',
      success:{ text:'They count it out from their own purses, and you add the last coins.', effects:{ gold:-5, followers:{ loyalty:7 } } },
      failure:{ text:'They argue about a dead man’s courage while his mother listens. She leaves without a word.', effects:{ prestige:-4, followers:{ loyalty:-5 } } } },
    { label:'Tell her the dead have no share.', desc:'You keep the money. The hall hears you say it.',
      effects:{ prestige:-5, followers:{ loyalty:-7 } } }
  ] },
{ id:'early_kings_sword_returns', title:'A Sword Comes Back',
  trigger:{ minAge:16, followers:{ min:2, of:'king' } }, weight:5, cooldown:12,
  text:'A widow lays a sword on your table. You gave it to her husband, and by custom it comes back to you. She does not let go of the hilt yet. She wants a place in your hall for her son, or the price of the sword.',
  options:[
    { label:'Give the sword to her son.', desc:'One warrior joins you.', effects:{ followers:{ count:1, loyalty:4 } } },
    { label:'Buy the sword from her. ({money:15})', desc:'Pay {money:15}. People hear that you deal fairly with widows.', require:{ goldMin:15 },
      effects:{ gold:-15, prestige:5, followers:{ loyalty:3 } } },
    { label:'Take back what is yours.', desc:'You sell the sword. Your warriors think of their own widows.',
      effects:{ gold:12, followers:{ loyalty:-6 } } }
  ] },
{ id:'early_kings_first_cup', title:'The Queen Carries the Cup', contextSelector:'royal_consort',
  participants:[{ slot:'queen', source:'context', required:true }], participantCards:['queen'],
  trigger:{ minAge:16, followers:{ min:4, of:'king' } }, weight:5, cooldown:10,
  text:'{queen} carries the cup to your warriors at the feast, and the order matters. Tonight she walks past the captain you favor and serves an old spearman first. She tells you quietly that the captain has been selling your weapons.',
  options:[
    { label:'Trust her and send the captain away.', desc:'One warrior leaves. She will remember that you listened.',
      effects:{ followers:{ count:-1, loyalty:4 }, standingCharacter:{ participant:'queen', amt:12 } } },
    { label:'Ask her to prove it.', desc:'She questions the smiths herself.', chance:'skill_int',
      success:{ text:'She comes back with two smiths and a list. The captain pays for every blade.',
        effects:{ gold:18, followers:{ loyalty:4 }, standingCharacter:{ participant:'queen', amt:5 } } },
      failure:{ text:'The smiths have been warned. She finds nothing, and the captain laughs about it.',
        effects:{ followers:{ loyalty:-3 }, standingCharacter:{ participant:'queen', amt:-4 } } } },
    { label:'Serve the captain yourself.', desc:'The captain is pleased. She is not.',
      effects:{ followers:{ loyalty:3 }, standingCharacter:{ participant:'queen', amt:-12 } } }
  ] },

/* ---------- the court on the road ---------- */
{ id:'early_kings_hungry_host', title:'This County Cannot Feed the Court', contextSelector:'court_poor_host',
  trigger:{ minAge:16, state:[{ reader:'realm_power', args:{ of:'own', power:'travelling_court' } }] }, weight:10, cooldown:4,
  text:'The bread in {location} is half bran, and there is less of it every day. The villagers stand along the road and count your horses. Their elders ask how long you mean to stay.',
  options:[
    { label:'Buy grain for your court and for them. ({money:30})', desc:'Pay {money:30}. People here will remember it.', require:{ goldMin:30 },
      effects:{ gold:-30, popularOpinion:10 } },
    { label:'Send half the court away.', desc:'Your warriors dislike short rations.',
      effects:{ popularOpinion:4, followers:{ loyalty:-4 } } },
    { label:'Take what they owe.', desc:'Your court eats. The county goes hungry.',
      effects:{ popularOpinion:-12, gold:8 } }
  ] },
{ id:'early_kings_hostess', title:'The Lady of the Hall', contextSelector:'court_host',
  trigger:{ minAge:16, state:[{ reader:'realm_power', args:{ of:'own', power:'travelling_court' } }] }, weight:7, cooldown:6,
  text:'Your host in {location} is a widow who runs the estate alone. On the third evening she puts a bundle of old charters beside your plate. Her husband’s brother has taken two of her villages, and she wants a judgment before you ride on.',
  options:[
    { label:'Judge the case tonight.', desc:'This depends on how well you understand land and accounts.', chance:'skill_ste',
      success:{ text:'Her charters are in order and his are not. She has her villages back before breakfast.', effects:{ prestige:6, popularOpinion:6 } },
      failure:{ text:'You misread a boundary, and both sides say so for years.', effects:{ prestige:-4, popularOpinion:-3 } } },
    { label:'Send a trusted judge and pay the costs. ({money:12})', desc:'Pay {money:12}. She gets a careful hearing.', require:{ goldMin:12 },
      effects:{ gold:-12, popularOpinion:5 } },
    { label:'Leave it to the family.', desc:'She says what she thinks of that, and others hear it.', effects:{ popularOpinion:-5 } }
  ] },
{ id:'early_kings_food_rent', title:'The Feast That Is Owed',
  trigger:{ minAge:16, isVassal:false, cultureLineage:['english'],
    state:[{ reader:'realm_power', args:{ of:'own', power:'travelling_court' } }] }, weight:6, cooldown:8,
  text:'By custom the farmers here owe you a feast once a year: loaves, ale, honey, cattle and a vat of eels. This year they brought everything but the cattle. A sickness took the herd, they say.',
  options:[
    { label:'Eat what they brought, at the same table.', desc:'People remember a king who sat with them.', effects:{ prestige:2, popularOpinion:6 } },
    { label:'Bring your own cattle. ({money:15})', desc:'Pay {money:15}. Farmers and warriors all eat well.', require:{ goldMin:15 },
      effects:{ gold:-15, popularOpinion:7, followers:{ loyalty:4 } } },
    { label:'Make them pay for the missing cattle.', desc:'You get silver and sour faces.', effects:{ gold:12, popularOpinion:-8 } }
  ] },

/* ---------- heirs and family ---------- */
{ id:'early_kings_heirs_quarrel', title:'Your Heirs Quarrel Over the Shares', contextSelector:'royal_heirs',
  participants:[{ slot:'elder', source:'context', required:true }, { slot:'younger', source:'context', required:true }],
  participantCards:['elder', 'younger'],
  trigger:{ minAge:16, state:[{ reader:'realm_power', args:{ of:'own', power:'realm_division' } }] }, weight:8, cooldown:8,
  text:'{elder} and {younger} have drawn the realm on a table with spilled wine. Both want the same river, with its tolls. By the time you arrive there is a knife in the table too.',
  options:[
    { label:'Make them swear to keep the shares.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'They swear in front of the whole court, and for now they mean it.',
        effects:{ prestige:5, standingCharacter:[{ participant:'elder', amt:5 }, { participant:'younger', amt:5 }] } },
      failure:{ text:'They swear, and neither looks at the other.',
        effects:{ standingCharacter:[{ participant:'elder', amt:-4 }, { participant:'younger', amt:-4 }] } } },
    { label:'Say that {elder} is right.', desc:'{younger} will not forget it.',
      effects:{ standingCharacter:[{ participant:'elder', amt:10 }, { participant:'younger', amt:-12 }] } },
    { label:'Say that {younger} is right.', desc:'{elder} will not forget it.',
      effects:{ standingCharacter:[{ participant:'elder', amt:-12 }, { participant:'younger', amt:10 }] } },
    { label:'Give both a gift and wipe the table. ({money:30})', desc:'Pay {money:30}. Both are content until the next quarrel.', require:{ goldMin:30 },
      effects:{ gold:-30, standingCharacter:[{ participant:'elder', amt:6 }, { participant:'younger', amt:6 }] } }
  ] },
{ id:'early_kings_heirs_warriors', title:'Whose Warriors Are They?', contextSelector:'royal_heirs',
  participants:[{ slot:'elder', source:'context', required:true }, { slot:'younger', source:'context', required:true }],
  participantCards:['elder', 'younger'],
  trigger:{ minAge:16, followers:{ min:6, of:'king' },
    state:[{ reader:'realm_power', args:{ of:'own', power:'realm_division' } }] }, weight:6, cooldown:10,
  text:'Your warriors have begun to sit in two groups. Some drink with {elder} and some with {younger}. A king’s heirs need friends with swords, and they are looking for them at your table.',
  options:[
    { label:'Let each heir lead some of them.', desc:'Two warriors leave your table. Both heirs thank you.',
      effects:{ followers:{ count:-2 }, standingCharacter:[{ participant:'elder', amt:8 }, { participant:'younger', amt:8 }] } },
    { label:'Remind everyone whose bread they eat.', desc:'This depends on how well you speak and lead.', chance:'followers_word',
      success:{ text:'By the end of the night there is one group again.', effects:{ followers:{ loyalty:7 } } },
      failure:{ text:'They fall silent when you pass.', effects:{ followers:{ loyalty:-6 } } } },
    { label:'Seat the heirs far from your warriors.', desc:'The warriors are yours. Your heirs feel it.',
      effects:{ followers:{ loyalty:3 }, standingCharacter:[{ participant:'elder', amt:-6 }, { participant:'younger', amt:-6 }] } }
  ] },
{ id:'early_kings_queen_child', title:'The Queen Protects Her Child', contextSelector:'royal_consort_child',
  participants:[{ slot:'queen', source:'context', required:true }, { slot:'child', source:'context', required:true }],
  participantCards:['queen', 'child'],
  trigger:{ minAge:16, followers:{ min:3, of:'king' } }, weight:7, cooldown:10,
  text:'{queen} has changed the guards at the nursery without asking you. She has also written to her own relatives. A king’s child can be in danger when the king dies, she says, and she does not intend to wait for that day to make friends for {child}.',
  options:[
    { label:'Give her guards of her own. ({money:20})', desc:'Pay {money:20}. She keeps {child} safe in her own way.', require:{ goldMin:20 },
      effects:{ gold:-20, standingCharacter:[{ participant:'queen', amt:12 }, { participant:'child', amt:5 }] } },
    { label:'Ask your warriors to swear to {child}.', desc:'They may not like swearing to a child.', chance:'followers_word',
      success:{ text:'They kneel one after another. {queen} counts them.',
        effects:{ prestige:3, standingCharacter:[{ participant:'queen', amt:10 }, { participant:'child', amt:8 }] } },
      failure:{ text:'They mumble the words and look at the floor.',
        effects:{ followers:{ loyalty:-4 }, standingCharacter:{ participant:'queen', amt:-3 } } } },
    { label:'Send her relatives’ men home.', desc:'You command the guards here. She disagrees.',
      effects:{ prestige:2, standingCharacter:{ participant:'queen', amt:-14 } } }
  ] },
{ id:'early_kings_daughters_part', title:'Your Daughter’s Part', contextSelector:'royal_daughter',
  participants:[{ slot:'daughter', source:'context', required:true }], participantCards:['daughter'],
  trigger:{ minAge:16, state:[{ reader:'realm_power', args:{ of:'own', power:'royal_warband' } }] }, weight:6, cooldown:12,
  text:'{daughter} has made a list of everything that others will get from you. Her own name is not on it. She does not ask for a crown. She asks for treasure of her own, now, while you are alive to give it.',
  options:[
    { label:'Open the treasure chest for her. ({money:40})', desc:'Pay {money:40}. The whole court sees what she is worth to you.', require:{ goldMin:40 },
      effects:{ gold:-40, prestige:8, standingCharacter:{ participant:'daughter', amt:18 } } },
    { label:'Ask her to advise you at court.', desc:'She already knows your accounts better than your steward.',
      effects:{ skills:{ ste:1 }, standingCharacter:{ participant:'daughter', amt:8 } } },
    { label:'Tell her to wait.', desc:'She has heard that before.', effects:{ standingCharacter:{ participant:'daughter', amt:-12 } } }
  ] },

/* ---------- the other kings of a divided realm ---------- */
{ id:'early_kings_brother_letter', title:'A Letter From {rulername}', contextSelector:'brother_king',
  trigger:{ minAge:16, atWar:false }, weight:7, cooldown:6,
  text:'{rulername}, who rules {rname}, writes about the old days, when one king held everything. The letter asks you to dinner at the border. It also asks how many men you will bring.',
  options:[
    { label:'Go with gifts and few men. ({money:20})', desc:'Pay {money:20}. Standing with {rulername} improves.', require:{ goldMin:20 },
      effects:{ gold:-20, standingRealm:12 } },
    { label:'Go and talk about the border.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'You move one boundary stone and drink until morning.', effects:{ standingRealm:8, prestige:4 } },
      failure:{ text:'An old quarrel comes up with the second jug.', effects:{ standingRealm:-8 } } },
    { label:'Answer that you are busy.', desc:'{rulername} will understand what that means.', effects:{ standingRealm:-5 } }
  ] },
{ id:'early_kings_widow_treasure', title:'A Widow With a Treasure', contextSelector:'brother_king',
  trigger:{ minAge:16, atWar:false }, weight:5, cooldown:12,
  text:'A noble widow has crossed the border from {rname} with two wagons and her own guards. {rulername} wants her to marry a friend. She has other plans, and she offers you part of her treasure for a safe house.',
  options:[
    { label:'Take her in and refuse the treasure.', desc:'People praise you. {rulername} does not.', effects:{ prestige:10, standingRealm:-8 } },
    { label:'Accept her offer.', desc:'You get {money:25}. {rulername} is angry.', effects:{ gold:25, standingRealm:-10 } },
    { label:'Send her back.', desc:'{rulername} is pleased. She tells everyone what you did.', effects:{ prestige:-10, standingRealm:10 } }
  ] },

/* ---------- treasure and great men ---------- */
{ id:'early_kings_old_dish', title:'A Treasure With a History',
  trigger:{ minAge:16, isVassal:false, followers:{ min:1, of:'king' },
    state:[{ reader:'realm_power', args:{ of:'own', power:'shared_spoils' } }] }, weight:5, cooldown:16,
  text:'At the bottom of a chest lies a great silver dish. A Roman general gave it to one king, another king stole it, and a third paid for peace with it. Your warriors would like it cut into pieces.',
  options:[
    { label:'Cut it up and share it.', desc:'Every warrior gets a piece of silver.', effects:{ followers:{ loyalty:10, gifts:6 } } },
    { label:'Set it on your table and tell its story.', desc:'Guests see what your family has won. Your warriors get a story.',
      effects:{ prestige:10, followers:{ loyalty:-3 } } },
    { label:'Give it to a holy place.', desc:'It leaves the world of kings at last.', effects:{ piety:12, followers:{ loyalty:-4 } } }
  ] },
{ id:'early_kings_treasury_keys', title:'The Keys to the Treasure', contextSelector:'royal_consort',
  participants:[{ slot:'queen', source:'context', required:true }], participantCards:['queen'],
  trigger:{ minAge:16, isVassal:false, cultureLineage:['gothic'],
    state:[{ reader:'realm_power', args:{ of:'own', power:'shared_spoils' } }] }, weight:7, cooldown:12,
  text:'Whoever holds the royal treasure can hold the kingdom. {queen} knows this and has counted it twice. A chest is missing, and she wants the keys until it is found. Your treasurer says that this is not her office.',
  options:[
    { label:'Give her the keys.', desc:'She finds the chest, and the thief.', effects:{ gold:20, standingCharacter:{ participant:'queen', amt:12 } } },
    { label:'Count it again in front of the court.', desc:'This depends on how well you understand accounts.', chance:'skill_ste',
      success:{ text:'The chest is behind a false wall, with the treasurer’s lunch on top of it.',
        effects:{ gold:20, prestige:5, standingCharacter:{ participant:'queen', amt:4 } } },
      failure:{ text:'Now the whole court knows that a chest is missing.', effects:{ prestige:-8 } } },
    { label:'Leave the keys with the treasurer.', desc:'The chest stays missing.', effects:{ standingCharacter:{ participant:'queen', amt:-10 } } }
  ] },
{ id:'early_kings_dukes_bargain', title:'The Dukes Name Their Price',
  trigger:{ minAge:16, isVassal:false, cultureLineage:['langobard_568', 'lombard'],
    state:[{ reader:'realm_power', args:{ of:'own', power:'shared_spoils' } }] }, weight:7, cooldown:8,
  text:'The dukes have come together, which is never a good sign. Their people have lived without a king before, they remind you. They will pay toward your court and follow you to war, if you leave their cities alone.',
  options:[
    { label:'Take their silver and leave their cities alone.', desc:'You get {money:30}. People see who won.', effects:{ gold:30, prestige:-8 } },
    { label:'Bargain with them one at a time.', desc:'This depends on how well you speak.', chance:'skill_dip',
      success:{ text:'Each duke believes the others paid more. Nobody asks to see the figures.', effects:{ gold:30, prestige:6 } },
      failure:{ text:'They compare notes over supper.', effects:{ prestige:-10 } } },
    { label:'Remind them of the enemies at the border. ({money:10})', desc:'Pay {money:10} for the feast. They need a king more than they like one.',
      require:{ goldMin:10 }, effects:{ gold:-10, prestige:6 } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'early_kings';
})();
