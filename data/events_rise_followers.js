/* Fallowborn: events of households with sworn followers (js/rise_followers.js).
   They fire only for people whose rise path keeps followers. Followers are
   free people who chose to serve and may leave.
   Keep every event a literal object inside the one FBDATA.events.push call:
   the language catalog reads this source without running it. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  'use strict';
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.rise_followers = { eras:['late_antique','early_medieval','high_medieval'] };
  FBDATA.eventChances = FBDATA.eventChances || {};
  // How well the head of the house speaks to followers and leads them.
  FBDATA.eventChances.followers_word = { base:0.3, min:0.1, max:0.9, steps:[
    { kind:'skill', id:'dip', factor:0.025 }, { kind:'skill', id:'mar', factor:0.025 }] };

FBDATA.events.push(
{ id:'rise_followers_oath', title:'They Ask to Serve You',
  trigger:{ minAge:16, followers:{ min:0 } }, weight:6, cooldown:6,
  text:'Two young people from another household stand at your door. They have heard your name and ask to eat at your table and stand beside you in a fight. They are free, and the choice is theirs.',
  options:[
    { label:'Take their oath.', desc:'Two followers join you.', effects:{ followers:{ count:2 } } },
    { label:'Ask them to prove themselves first.',
      desc:'If it goes well, a friend of theirs joins too. If it goes badly, they go home and people talk.', chance:'followers_word',
      success:{ text:'They do well, and a friend who came to watch swears with them.', effects:{ followers:{ count:3, loyalty:2 } } },
      failure:{ text:'One of them is hurt. Both go home angry.', effects:{ followers:{ loyalty:-3 }, prestige:-1 } } },
    { label:'Tell them you have no room.', desc:'Nothing changes.', effects:{} }
  ] },
{ id:'rise_followers_kin', title:'Kin at the Door',
  trigger:{ minAge:16, followers:{ min:0 } }, weight:5, cooldown:8,
  text:'A cousin arrives with friends, tired horses and nowhere to spend the winter. By custom you owe kin a meal. A winter is more than custom asks.',
  options:[
    { label:'Keep them until spring. ({money:6})', desc:'Pay {money:6} for food. Some of them stay and serve you.', require:{ goldMin:6 },
      effects:{ gold:-6, followers:{ count:2, loyalty:2 } } },
    { label:'Give them one good night. ({money:1})', desc:'Pay {money:1}. They speak well of you.', require:{ goldMin:1 },
      effects:{ gold:-1, prestige:2 } },
    { label:'Send them on.', desc:'Your household sees kin turned away.', effects:{ prestige:-2, followers:{ loyalty:-3 } } }
  ] },
{ id:'rise_followers_quarrel', title:'A Quarrel at Your Table',
  trigger:{ minAge:16, followers:{ min:3 } }, weight:6, cooldown:6,
  text:'Two of your followers fought over a knife that both say they won. One has a broken hand. The others watch to see what you will do.',
  options:[
    { label:'Hear them both in front of everyone.', desc:'A fair judgment pleases your followers. A bad one does not.', chance:'followers_word',
      success:{ text:'Both accept your word, and the talk ends that night.', effects:{ followers:{ loyalty:6 } } },
      failure:{ text:'Your judgment pleases nobody.', effects:{ followers:{ loyalty:-4 } } } },
    { label:'Pay for the broken hand. ({money:5})', desc:'Pay {money:5}. The quarrel ends.', require:{ goldMin:5 },
      effects:{ gold:-5, followers:{ loyalty:3 } } },
    { label:'Let them settle it.', desc:'One of them leaves.', effects:{ followers:{ count:-1, loyalty:-2 } } }
  ] },
{ id:'rise_followers_restless', title:'Your Followers Are Restless',
  trigger:{ minAge:16, followers:{ min:2, loyaltyMax:39 } }, weight:10, cooldown:4,
  text:'The talk at your table stops when you sit down. An older follower says what the others will not: they swore to a leader who shares, and the cups have been empty for a long time.',
  options:[
    { label:'Open your chest. ({money:12})', desc:'Pay {money:12}. Followers remember gifts.', require:{ goldMin:12 },
      effects:{ gold:-12, followers:{ loyalty:12, gifts:5 } } },
    { label:'Tell them what you will do next.', desc:'They may believe you or not.', chance:'followers_word',
      success:{ text:'They drink to it, and they mean it.', effects:{ followers:{ loyalty:7 } } },
      failure:{ text:'They have heard it before.', effects:{ followers:{ loyalty:-5 } } } },
    { label:'Let those who want to leave go in peace.', desc:'Two followers leave. The others think better of you.',
      effects:{ followers:{ count:-2, loyalty:5 } } }
  ] },
{ id:'rise_followers_return', title:'The Old Followers',
  trigger:{ never:true }, contextValidator:'followers_return_valid',
  text:'When you became head of the house you were a child, and followers of your family went home or found other leaders. Now you are grown. They have agreed to meet you and hear you once. They will not come a second time.',
  options:[
    { label:'Bring gifts for all of them. ({money:30})', desc:'Pay {money:30}. They come back. If enough of them do, your family takes back the rank it lost with them.',
      require:{ goldMin:30 }, effects:{ gold:-30, followers:{ back:true, gifts:5 } } },
    { label:'Ask them to keep the oath they gave your family.',
      desc:'This depends on how well you speak and lead. If enough of them come back, your family takes back the rank it lost with them.', chance:'followers_word',
      success:{ text:'One after another they take your hand.', effects:{ followers:{ back:true } } },
      failure:{ text:'They hear you out and wish you well. Then they ride home.', effects:{ followers:{ back:false } } } },
    { label:'Release them from the oath.', desc:'They do not come back. People respect the gesture.',
      effects:{ followers:{ back:false }, prestige:5 } }
  ] }
);

  for (var i = firstEvent; i < FBDATA.events.length; i++) FBDATA.events[i].pack = 'rise_followers';
})();
