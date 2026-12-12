/* =========================================================================
   Fallowborn - deliberate daily-life meetings with persistent local folk.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.settlements = { eras:['late_antique','early_medieval','high_medieval'] };

FBDATA.events.push(

{ id:'local_folk_commons', title:'A Turn on the Commons',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'You find {resident} among the ordinary traffic of {settlement}. There is time enough to learn what kind of neighbor they may become.',
  options:[
    { label:'Listen, and ask after their household.',
      desc:'A patient conversation gives +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } },
    { label:'Tell a story worth repeating.',
      desc:'Diplomacy may earn +7 Standing and +2 prestige; a poor telling loses 3 Standing.',
      chance:'skill_dip', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The tale lands well. {resident} laughs, then carries the best part onward.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:2 } },
      failure:{ text:'The story wanders. {resident} finds a reason to turn back to other company.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Challenge an opinion.',
      desc:'Learning may earn +5 Standing and +2 prestige; failure loses 5 Standing and plants a grievance.',
      chance:'skill_lea', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The disagreement sharpens both arguments without souring the company.',
        effects:{ standingCharacter:{participant:'resident', amt:5}, prestige:2 } },
      failure:{ text:'The point becomes a quarrel. {resident} will remember the slight.',
        effects:{ standingCharacter:{participant:'resident', amt:-5},
          rivalContact:{participant:'resident', score:1, cause:'commons_quarrel'} } } }
  ] },

{ id:'local_folk_work', title:'Shoulder to Shoulder',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'At the shared work of {settlement}, {resident} makes room beside them. Labor reveals a person differently than talk alone.',
  options:[
    { label:'Take a full turn beside them.',
      desc:'Lose 1 health and gain +6 Standing.',
      effects:{ health:-1, standingCharacter:{participant:'resident', amt:6},
        custom:'local_folk_activity_resolve' } },
    { label:'Show a better way to do the work.',
      desc:'Stewardship may earn +7 Standing and 2 gold; failure loses 3 Standing.',
      chance:'skill_ste', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The change saves effort and material. {resident} gives you due credit.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, gold:2 } },
      failure:{ text:'The clever method makes a muddle, and {resident} must put it right.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Pay for another pair of hands.',
      require:{ goldMin:3 }, desc:'Spend 3 gold and gain +8 Standing.',
      effects:{ gold:-3, standingCharacter:{participant:'resident', amt:8},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_worship', title:'An Observance Shared',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'You and {resident} meet in observance near {settlement}. Reverence, custom, and conscience all have their place here.',
  options:[
    { label:'Keep the observance together.',
      desc:'Gain 2 piety and +4 Standing.',
      effects:{ piety:2, standingCharacter:{participant:'resident', amt:4},
        custom:'local_folk_activity_resolve' } },
    { label:'Give alms in their name.',
      require:{ goldMin:3 }, desc:'Spend 3 gold; gain 4 piety and +7 Standing.',
      effects:{ gold:-3, piety:4,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Discuss law and belief.',
      desc:'Learning may earn +6 Standing and 2 piety; failure loses 4 Standing.',
      chance:'skill_lea', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The exchange leaves both of you with more to consider and no need for anger.',
        effects:{ standingCharacter:{participant:'resident', amt:6}, piety:2 } },
      failure:{ text:'The discussion hardens into correction. {resident} leaves unconvinced and displeased.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } }
  ] },

{ id:'local_folk_hospitality', title:'Food, Trade, and Rumor',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'Near {settlement}, a little food and talk bring you into {resident}’s company.',
  options:[
    { label:'Share food and drink.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +7 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Bargain together.',
      require:{ goldMin:1 },
      desc:'Stewardship may earn 3 gold and +4 Standing; failure costs 1 gold and loses 2 Standing.',
      chance:'skill_ste', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The bargain closes cleanly, and {resident} admires your eye for value.',
        effects:{ gold:3, standingCharacter:{participant:'resident', amt:4} } },
      failure:{ text:'The price turns against you. {resident} notices the error before you do.',
        effects:{ gold:-1, standingCharacter:{participant:'resident', amt:-2} } } },
    { label:'Trade rumors.',
      desc:'Intrigue may earn +5 Standing and +2 prestige; failure loses 4 Standing and plants a grievance.',
      chance:'skill_int', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'You offer exactly enough truth to receive better news in return.',
        effects:{ standingCharacter:{participant:'resident', amt:5}, prestige:2 } },
      failure:{ text:'One rumor points too plainly back to you. {resident} takes the warning personally.',
        effects:{ standingCharacter:{participant:'resident', amt:-4},
          rivalContact:{participant:'resident', score:1, cause:'rumor_offense'} } } }
  ] }
);

/* ----- LC07: East local folk venues (data/local_folk_east.js) ----- */
FBDATA.events.push(

{ id:'local_folk_east_liturgy', title:'After the Liturgy',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'The service is over and people linger at the door in {settlement}. {resident} greets you among the candle smoke and the talk.',
  options:[
    { label:'Stand with them a while.',
      desc:'Gain 1 piety and +4 Standing.',
      effects:{ piety:1, standingCharacter:{participant:'resident', amt:4},
        custom:'local_folk_activity_resolve' } },
    { label:'Light a lamp for their household.',
      require:{ goldMin:2 }, desc:'Spend 2 gold; gain 3 piety and +7 Standing.',
      effects:{ gold:-2, piety:3,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_east_bath', title:'Steam and Gossip',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'In the heat of the public bath at {settlement}, {resident} has time to talk and little use for ceremony.',
  options:[
    { label:'Pay for both of you.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +7 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Trade the news of the quarter.',
      desc:'Intrigue may earn +5 Standing and +2 prestige; failure loses 4 Standing.',
      chance:'skill_int', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'Your news is fresh and well chosen. {resident} repays it in kind.',
        effects:{ standingCharacter:{participant:'resident', amt:5}, prestige:2 } },
      failure:{ text:'A careless name carries across the room. {resident} moves to another bench.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } },
    { label:'Sit and listen.',
      desc:'A quiet hour gives +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_east_market', title:'A Market Morning',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'Stalls crowd the open ground at {settlement}. {resident} is weighing a purchase and would welcome a second opinion.',
  options:[
    { label:'Judge the goods for them.',
      desc:'Stewardship may earn +6 Standing and 2 gold; failure loses 3 Standing.',
      chance:'skill_ste', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'You find the flaw before the price is paid. {resident} shares what the bargain saves.',
        effects:{ standingCharacter:{participant:'resident', amt:6}, gold:2 } },
      failure:{ text:'The goods prove worse than you said, and {resident} has paid for them.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Walk the stalls together.',
      desc:'Easy company gives +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_east_guild', title:'At the Guild Table',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'{resident} brings you to the table where their guild in {settlement} settles prices, turns of work and old grievances.',
  options:[
    { label:'Hear what troubles the trade.',
      desc:'Gain +4 Standing and 1 prestige.',
      effects:{ standingCharacter:{participant:'resident', amt:4}, prestige:1,
        custom:'local_folk_activity_resolve' } },
    { label:'Pay for the guild supper.',
      require:{ goldMin:4 }, desc:'Spend 4 gold; gain 2 prestige and +9 Standing.',
      effects:{ gold:-4, prestige:2,
        standingCharacter:{participant:'resident', amt:9},
        custom:'local_folk_activity_resolve' } },
    { label:'Speak to the quarrel over prices.',
      desc:'Diplomacy may earn +7 Standing and 2 prestige; failure loses 4 Standing.',
      chance:'skill_dip', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'Your proposal lets each side give a little without saying so. {resident} is pleased to have brought you.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:2 } },
      failure:{ text:'Both sides agree only that an outsider should not set their prices.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } }
  ] },

{ id:'local_folk_east_assembly', title:'The Commune Gathers',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'The households of {settlement} meet to share out work and land. {resident} makes room for you at the edge of the circle.',
  options:[
    { label:'Listen and hold your peace.',
      desc:'Respectful attention gives +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } },
    { label:'Propose a fair division.',
      desc:'Diplomacy may earn +7 Standing and 2 prestige; failure loses 4 Standing.',
      chance:'skill_dip', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The elders take up your division as if they had thought of it. {resident} knows better.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:2 } },
      failure:{ text:'Your division favors the wrong strip of meadow. {resident} has to answer for inviting you.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } },
    { label:'Give seed grain to a struggling house.',
      require:{ goldMin:3 }, desc:'Spend 3 gold; gain 1 piety and +8 Standing.',
      effects:{ gold:-3, piety:1,
        standingCharacter:{participant:'resident', amt:8},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_east_grove', title:'Offerings in the Grove',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'Among old trees outside {settlement}, {resident} ties an offering to a branch and waits to see whether you will keep the custom.',
  options:[
    { label:'Stand in silence with them.',
      desc:'Gain 1 piety and +4 Standing.',
      effects:{ piety:1, standingCharacter:{participant:'resident', amt:4},
        custom:'local_folk_activity_resolve' } },
    { label:'Add an offering of your own.',
      require:{ goldMin:2 }, desc:'Spend 2 gold; gain 3 piety and +7 Standing.',
      effects:{ gold:-2, piety:3,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Ask what the custom means.',
      desc:'Learning may earn +6 Standing; failure loses 4 Standing.',
      chance:'skill_lea', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'{resident} sees that you ask to understand, and tells you the older story.',
        effects:{ standingCharacter:{participant:'resident', amt:6} } },
      failure:{ text:'The question sounds like doubt. {resident} finishes the knot without answering.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } }
  ] },

{ id:'local_folk_east_fire', title:'At the Herders’ Fire',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'The animals are settled for the night near {settlement}. {resident} pours you something warm and shifts to share the fire.',
  options:[
    { label:'Share the night watch.',
      desc:'Lose 1 health and gain +6 Standing.',
      effects:{ health:-1, standingCharacter:{participant:'resident', amt:6},
        custom:'local_folk_activity_resolve' } },
    { label:'Trade tales of far pasture.',
      desc:'Diplomacy may earn +6 Standing and 2 prestige; failure loses 3 Standing.',
      chance:'skill_dip', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The tale holds the whole fire awake. {resident} asks for another.',
        effects:{ standingCharacter:{participant:'resident', amt:6}, prestige:2 } },
      failure:{ text:'Your tale puts grass where every herder knows there is none.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Sit and listen.',
      desc:'A quiet evening gives +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_east_cairn', title:'Stones under the Open Sky',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'At a cairn above {settlement}, {resident} walks around the piled stones and asks the sky to watch over the herds.',
  options:[
    { label:'Walk the circle with them.',
      desc:'Gain 1 piety and +4 Standing.',
      effects:{ piety:1, standingCharacter:{participant:'resident', amt:4},
        custom:'local_folk_activity_resolve' } },
    { label:'Leave a gift among the stones.',
      require:{ goldMin:2 }, desc:'Spend 2 gold; gain 3 piety and +7 Standing.',
      effects:{ gold:-2, piety:3,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_east_horse_fair', title:'Horses and Hard Bargains',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'Herds have been driven in to {settlement} for trading. {resident} is looking over a horse and wants to know what you see in it.',
  options:[
    { label:'Judge the horse.',
      desc:'Intrigue may earn +7 Standing and 2 prestige; failure loses 4 Standing.',
      chance:'skill_int', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'You catch the weak leg the seller hoped to hide. {resident} will repeat the story.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:2 } },
      failure:{ text:'The horse you praised goes lame before the sun is down.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } },
    { label:'Help close the bargain.',
      require:{ goldMin:1 },
      desc:'Stewardship may earn 2 gold and +4 Standing; failure costs 1 gold and loses 2 Standing.',
      chance:'skill_ste', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The price lands where both sides can boast of it, and {resident} shares the gain.',
        effects:{ gold:2, standingCharacter:{participant:'resident', amt:4} } },
      failure:{ text:'The seller walks off with the better end, and your pledge with it.',
        effects:{ gold:-1, standingCharacter:{participant:'resident', amt:-2} } } },
    { label:'Watch the riding.',
      desc:'A day in good company gives +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } }
  ] }
);
/* ----- end LC07 ----- */


  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'settlements';
  }
})();
