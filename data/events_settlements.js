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

/* ----- LC08 South local folk venue events ----- */
FBDATA.events.push(

{ id:'local_folk_south_mosque', title:'After the Prayer',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'The prayer ends at the mosque of {settlement}. In the courtyard {resident} greets neighbors and makes room for you beside the water.',
  options:[
    { label:'Sit and talk with them.',
      desc:'A quiet conversation gives +4 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:4},
        custom:'local_folk_activity_resolve' } },
    { label:'Give to the poor at the gate.',
      require:{ goldMin:3 }, desc:'Spend 3 gold; gain 3 piety and +7 Standing.',
      effects:{ gold:-3, piety:3,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Put a question of law.',
      desc:'Learning may earn +6 Standing and 2 piety; failure loses 4 Standing.',
      chance:'skill_lea', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The question is a good one. {resident} takes it to a teacher and brings you into the answer.',
        effects:{ standingCharacter:{participant:'resident', amt:6}, piety:2 } },
      failure:{ text:'You mistake a settled point, and {resident} corrects you more sharply than you like.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } }
  ] },

{ id:'local_folk_south_synagogue', title:'After the Reading',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'The reading is over at the synagogue of {settlement}. {resident} lingers at the door, where news and argument pass from one household to another.',
  options:[
    { label:'Walk home with them.',
      desc:'An unhurried talk gives +4 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:4},
        custom:'local_folk_activity_resolve' } },
    { label:'Give to the community chest.',
      require:{ goldMin:3 }, desc:'Spend 3 gold; gain 3 piety and +7 Standing.',
      effects:{ gold:-3, piety:3,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Argue a point of the reading.',
      desc:'Learning may earn +6 Standing and 2 piety; failure loses 4 Standing.',
      chance:'skill_lea', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'{resident} enjoys a worthy opponent, and neither of you wishes to stop.',
        effects:{ standingCharacter:{participant:'resident', amt:6}, piety:2 } },
      failure:{ text:'Your argument rests on a mistake that {resident} is quick to point out before the others.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } }
  ] },

{ id:'local_folk_south_church', title:'At the Church Porch',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'The liturgy is done at the church of {settlement}. {resident} stays on the porch, where bread is shared and the week’s troubles are told.',
  options:[
    { label:'Stay and listen to their troubles.',
      desc:'A patient hearing gives +4 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:4},
        custom:'local_folk_activity_resolve' } },
    { label:'Pay for bread for the poor.',
      require:{ goldMin:3 }, desc:'Spend 3 gold; gain 3 piety and +7 Standing.',
      effects:{ gold:-3, piety:3,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Help settle a family quarrel.',
      desc:'Diplomacy may earn +7 Standing and +2 prestige; failure loses 4 Standing.',
      chance:'skill_dip', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'Both sides give a little, and {resident} tells the porch who helped them do it.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:2 } },
      failure:{ text:'Each side decides that you favored the other. {resident} wishes you had stayed out of it.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } }
  ] },

{ id:'local_folk_south_fire_temple', title:'The Tended Fire',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'In the outer court of the fire temple near {settlement}, {resident} waits while the fire is tended within.',
  options:[
    { label:'Wait with them.',
      desc:'Patient company gives +4 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:4},
        custom:'local_folk_activity_resolve' } },
    { label:'Buy wood for the fire.',
      require:{ goldMin:3 }, desc:'Spend 3 gold; gain 3 piety and +7 Standing.',
      effects:{ gold:-3, piety:3,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Ask about an old custom.',
      desc:'Learning may earn +6 Standing and 2 piety; failure loses 4 Standing.',
      chance:'skill_lea', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'{resident} is glad to be asked and explains what their family has always done.',
        effects:{ standingCharacter:{participant:'resident', amt:6}, piety:2 } },
      failure:{ text:'The question comes out as mockery. {resident} turns back to the court without answering.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } }
  ] },

{ id:'local_folk_south_hammam', title:'Steam and Talk',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'At the bathhouse of {settlement} you find {resident} in no hurry to leave the warm rooms.',
  options:[
    { label:'Rest and talk.',
      desc:'Easy company gives +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } },
    { label:'Pay the bath keeper for you both.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +7 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Draw out the gossip of the warm room.',
      desc:'Intrigue may earn +5 Standing and +2 prestige; failure loses 4 Standing and plants a grievance.',
      chance:'skill_int', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'One story leads to another, and {resident} leaves thinking you excellent company.',
        effects:{ standingCharacter:{participant:'resident', amt:5}, prestige:2 } },
      failure:{ text:'You press too hard on a private matter, and {resident} remembers who asked.',
        effects:{ standingCharacter:{participant:'resident', amt:-4},
          rivalContact:{participant:'resident', score:1, cause:'rumor_offense'} } } }
  ] },

{ id:'local_folk_south_bazaar', title:'Among the Stalls',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'In the bazaar of {settlement}, {resident} knows which sellers give fair weight and which only promise it.',
  options:[
    { label:'Walk the stalls together.',
      desc:'A leisurely round gives +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } },
    { label:'Buy from their neighbor on their word.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +7 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Haggle on their behalf.',
      desc:'Stewardship may earn +6 Standing and 2 gold; failure loses 3 Standing.',
      chance:'skill_ste', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The seller gives way, and {resident} presses a share of the saving on you.',
        effects:{ standingCharacter:{participant:'resident', amt:6}, gold:2 } },
      failure:{ text:'The seller takes offense and raises the price. {resident} pays it unhappily.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } }
  ] },

{ id:'local_folk_south_caravanserai', title:'News from the Road',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'A caravan has stopped at the caravanserai near {settlement}, and {resident} has come to see what it brings.',
  options:[
    { label:'Help unload the animals together.',
      desc:'Lose 1 health and gain +6 Standing.',
      effects:{ health:-1, standingCharacter:{participant:'resident', amt:6},
        custom:'local_folk_activity_resolve' } },
    { label:'Share a meal with the travelers.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +7 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } },
    { label:'Trade news of far roads.',
      desc:'Diplomacy may earn +5 Standing and +2 prestige; failure loses 3 Standing.',
      chance:'skill_dip', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The travelers answer in kind, and {resident} is glad to have heard it beside you.',
        effects:{ standingCharacter:{participant:'resident', amt:5}, prestige:2 } },
      failure:{ text:'Your tales are stale news to everyone there. {resident} drifts toward better talk.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } }
  ] }
);
/* ----- end LC08 South local folk venue events ----- */


  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'settlements';
  }
})();
