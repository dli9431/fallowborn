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

{ id:'local_folk_south_church', title:'At the {term:temple.title} Porch',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[
    { slot:'resident', source:'context', required:true }
  ],
  participantCards:['resident'],
  text:'The liturgy is done at the {term:temple} of {settlement}. {resident} stays on the porch, where bread is shared and the week’s troubles are told.',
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

/* ----- LC06: West local folk ----- */
FBDATA.events.push(

/* Venue meetings (data/local_folk_west.js). */
{ id:'local_folk_west_baths', title:'Talk at the Bathhouse',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'Steam hangs under the vault of the bathhouse at {settlement}. {resident} shifts along the warm bench to give you room.',
  options:[
    { label:'Stay and talk while the fires last.',
      desc:'Gain 1 health and +3 Standing.',
      effects:{ health:1, standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } },
    { label:'Pay for oil and an attendant for you both.',
      require:{ goldMin:3 }, desc:'Spend 3 gold; gain +8 Standing and 2 prestige.',
      effects:{ gold:-3, prestige:2,
        standingCharacter:{participant:'resident', amt:8},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_west_threshing', title:'On the Threshing Floor',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'The households of {settlement} share one beaten floor. {resident} is sweeping grain from the chaff as the wind rises.',
  options:[
    { label:'Help winnow until dusk.',
      desc:'Lose 1 health and gain +6 Standing.',
      effects:{ health:-1, standingCharacter:{participant:'resident', amt:6},
        custom:'local_folk_activity_resolve' } },
    { label:'Sit a while and hear how the harvest went.',
      desc:'Gain +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_west_assembly', title:'The Neighbours Meet',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'The free neighbours of {settlement} have gathered to settle a matter of grazing. {resident} asks what you make of it.',
  options:[
    { label:'Speak for a fair division.',
      desc:'Diplomacy may earn +7 Standing and 3 prestige; failure loses 3 Standing.',
      chance:'skill_dip', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The meeting settles near what you proposed, and {resident} is glad to have asked.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:3 } },
      failure:{ text:'Your proposal pleases neither side, and {resident} lets the matter drop.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Hear it out and hold your tongue.',
      desc:'Gain +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_west_thing', title:'At the Thing Site',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'Booths stand around the assembly ground near {settlement}. {resident} waits there for a neighbour’s claim to be heard.',
  options:[
    { label:'Stand witness beside them.',
      desc:'Learning may earn +8 Standing and 3 prestige; failure loses 4 Standing.',
      chance:'skill_lea', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'You recall the old boundary rightly, and {resident} does not forget the service.',
        effects:{ standingCharacter:{participant:'resident', amt:8}, prestige:3 } },
      failure:{ text:'Your account is shown to be muddled. {resident} wishes you had stayed away.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } },
    { label:'Trade news among the booths.',
      desc:'Gain +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_west_moot_meeting', title:'The Moot',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'The folk of {settlement} meet in the open to answer for strayed beasts and broken fences. {resident} has a complaint to bring.',
  options:[
    { label:'Swear to their good name.',
      desc:'Gain +5 Standing and 1 prestige.',
      effects:{ prestige:1, standingCharacter:{participant:'resident', amt:5},
        custom:'local_folk_activity_resolve' } },
    { label:'Urge both sides to settle.',
      desc:'Diplomacy may earn +7 Standing and 3 prestige; failure loses 4 Standing.',
      chance:'skill_dip', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'The quarrel ends in a handclasp, and {resident} thanks you for it.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:3 } },
      failure:{ text:'{resident} hears your counsel as taking the other side.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } }
  ] },

{ id:'local_folk_west_fair', title:'The Fair Green',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'Cattle, poets and pedlars crowd the fair green by {settlement}. {resident} hails you from the edge of a ring of listeners.',
  options:[
    { label:'Listen to the songs together.',
      desc:'Gain +3 Standing and 1 prestige.',
      effects:{ prestige:1, standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } },
    { label:'Stand them a drink and a wager on the races.',
      require:{ goldMin:3 }, desc:'Spend 3 gold and gain +8 Standing.',
      effects:{ gold:-3, standingCharacter:{participant:'resident', amt:8},
        custom:'local_folk_activity_resolve' } }
  ] },

{ id:'local_folk_west_guild_feast', title:'In the Guild Hall',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'The sworn brothers and sisters of the guild at {settlement} sit down to drink together. {resident} brings you in as a guest.',
  options:[
    { label:'Pay your share of the feast.',
      require:{ goldMin:4 }, desc:'Spend 4 gold; gain +8 Standing and 4 prestige.',
      effects:{ gold:-4, prestige:4,
        standingCharacter:{participant:'resident', amt:8},
        custom:'local_folk_activity_resolve' } },
    { label:'Talk prices with the members.',
      desc:'Stewardship may earn 3 gold and +4 Standing; failure loses 2 Standing.',
      chance:'skill_ste', effects:{ custom:'local_folk_activity_resolve' },
      success:{ text:'You learn which goods are running short before they are short in the street.',
        effects:{ gold:3, standingCharacter:{participant:'resident', amt:4} } },
      failure:{ text:'Your questions sound like a rival’s, and {resident} steers you to another bench.',
        effects:{ standingCharacter:{participant:'resident', amt:-2} } } }
  ] },

{ id:'local_folk_west_community', title:'The Community House',
  trigger:{ never:true }, contextValidator:'local_folk_activity_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'In the community house at {settlement}, families meet over a wedding contract, a debt and the news from other towns. {resident} makes a place for you.',
  options:[
    { label:'Listen, and share what news you have.',
      desc:'Gain +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3},
        custom:'local_folk_activity_resolve' } },
    { label:'Give to the collection for travellers.',
      require:{ goldMin:3 }, desc:'Spend 3 gold; gain 2 prestige and +7 Standing.',
      effects:{ gold:-3, prestige:2,
        standingCharacter:{participant:'resident', amt:7},
        custom:'local_folk_activity_resolve' } }
  ] },

/* Requests a resident brings after a shared activity. */
{ id:'local_folk_west_rent_day', title:'Rent Day on the Estate',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'The estate’s collector is due at {settlement}, and {resident} is short of what the tenancy owes.',
  options:[
    { label:'Make up the shortfall.',
      require:{ goldMin:3 }, desc:'Spend 3 gold and gain +9 Standing.',
      effects:{ gold:-3, standingCharacter:{participant:'resident', amt:9} } },
    { label:'Plead their case with the collector.',
      desc:'Diplomacy may earn +6 Standing; failure loses 3 Standing.',
      chance:'skill_dip', effects:{},
      success:{ text:'The collector grants them until the vintage.',
        effects:{ standingCharacter:{participant:'resident', amt:6} } },
      failure:{ text:'The collector adds a charge for the delay, and {resident} blames your speech.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Say you cannot help.',
      desc:'Lose 2 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-2} } }
  ] },

{ id:'local_folk_west_curial_burden', title:'A Curial Burden',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'{resident} must answer for the town’s dues at {settlement}, and what has not been collected will come out of their own chest.',
  options:[
    { label:'Lend toward the dues.',
      require:{ goldMin:5 }, desc:'Spend 5 gold; gain +10 Standing and 4 prestige.',
      effects:{ gold:-5, prestige:4,
        standingCharacter:{participant:'resident', amt:10} } },
    { label:'Go through the tax rolls with them.',
      desc:'Learning may earn +6 Standing; failure loses 3 Standing.',
      chance:'skill_lea', effects:{},
      success:{ text:'You find a holding entered twice, and {resident} breathes again.',
        effects:{ standingCharacter:{participant:'resident', amt:6} } },
      failure:{ text:'The rolls only grow more tangled under your hand.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Leave the council to its own affairs.',
      desc:'Lose 2 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-2} } }
  ] },

{ id:'local_folk_west_collegium', title:'Dues to the Craft College',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'The college of craftsmen at {settlement} is calling in its dues for a member’s burial. {resident} cannot yet pay.',
  options:[
    { label:'Pay their dues.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +7 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:7} } },
    { label:'Walk in the funeral with them instead.',
      desc:'Gain 1 piety and +3 Standing.',
      effects:{ piety:1, standingCharacter:{participant:'resident', amt:3} } }
  ] },

{ id:'local_folk_west_field_bounds', title:'A Moved Boundary Stone',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'{resident} says a neighbour has shifted the stone between their strips, and asks you to walk the line at {settlement}.',
  options:[
    { label:'Walk the line and judge it fairly.',
      desc:'Learning may earn +7 Standing and 2 prestige; failure loses 4 Standing.',
      chance:'skill_lea', effects:{},
      success:{ text:'The old furrow shows where the stone stood, and both households accept it.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:2 } },
      failure:{ text:'You set the stone where neither remembers it, and {resident} is the angrier for it.',
        effects:{ standingCharacter:{participant:'resident', amt:-4} } } },
    { label:'Keep out of a neighbours’ quarrel.',
      desc:'Lose 2 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-2} } }
  ] },

{ id:'local_folk_west_muster_gear', title:'Arms for the Muster',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'A muster has been cried at {settlement}, and {resident} has a spear but no sound shield to carry with it.',
  options:[
    { label:'Buy them a shield.',
      require:{ goldMin:4 }, desc:'Spend 4 gold; gain +9 Standing and 3 prestige.',
      effects:{ gold:-4, prestige:3,
        standingCharacter:{participant:'resident', amt:9} } },
    { label:'Drill with them so they make a good showing.',
      desc:'Lose 1 health and gain +4 Standing.',
      effects:{ health:-1, standingCharacter:{participant:'resident', amt:4} } },
    { label:'Wish them a safe road.',
      desc:'Lose 1 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-1} } }
  ] },

{ id:'local_folk_west_haymaking', title:'Hay Before the Rain',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'Cloud is banking over {settlement}, and {resident}’s hay still lies in the meadow. The winter’s beasts depend on it.',
  options:[
    { label:'Take up a rake.',
      desc:'Lose 1 health and gain +7 Standing.',
      effects:{ health:-1, standingCharacter:{participant:'resident', amt:7} } },
    { label:'Hire two hands for the day.',
      require:{ goldMin:3 }, desc:'Spend 3 gold and gain +8 Standing.',
      effects:{ gold:-3, standingCharacter:{participant:'resident', amt:8} } },
    { label:'See to your own affairs.',
      desc:'Lose 2 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-2} } }
  ] },

{ id:'local_folk_west_iron', title:'Iron for the Forge',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'A trader with bar iron has put in near {settlement}. {resident} has work waiting but not the price of a load.',
  options:[
    { label:'Put up silver for a share of the work.',
      require:{ goldMin:4 }, desc:'Spend 4 gold. Stewardship may return 7 gold and +6 Standing; failure returns nothing but +2 Standing.',
      chance:'skill_ste', effects:{ gold:-4 },
      success:{ text:'The blades sell well, and {resident} counts out your share without being asked.',
        effects:{ gold:7, standingCharacter:{participant:'resident', amt:6} } },
      failure:{ text:'The iron proves brittle, and there is nothing to divide.',
        effects:{ standingCharacter:{participant:'resident', amt:2} } } },
    { label:'Leave the bargain to them.',
      desc:'No cost and no change in Standing.',
      effects:{} }
  ] },

{ id:'local_folk_west_ox_team', title:'A Share in the Ox Team',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'One beast of the shared team at {settlement} has gone lame, and {resident} cannot break their ground before the sowing.',
  options:[
    { label:'Help them hire another ox.',
      require:{ goldMin:3 }, desc:'Spend 3 gold and gain +9 Standing.',
      effects:{ gold:-3, standingCharacter:{participant:'resident', amt:9} } },
    { label:'Turn their strips with a spade beside them.',
      desc:'Lose 1 health and gain +6 Standing.',
      effects:{ health:-1, standingCharacter:{participant:'resident', amt:6} } },
    { label:'Offer only your sympathy.',
      desc:'Lose 1 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-1} } }
  ] },

{ id:'local_folk_west_cattle', title:'Strayed Cattle',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'Two of {resident}’s cattle have not come down from the high grazing above {settlement}, and the light is failing.',
  options:[
    { label:'Go up and search with them.',
      desc:'Lose 1 health and gain +7 Standing.',
      effects:{ health:-1, standingCharacter:{participant:'resident', amt:7} } },
    { label:'Reward whoever brings the beasts in.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +6 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:6} } },
    { label:'Say they will find their own way home.',
      desc:'Lose 2 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-2} } }
  ] },

{ id:'local_folk_west_cargo', title:'A Share in a Cargo',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'A boat is loading at {settlement}, and {resident} offers you a part in the venture.',
  options:[
    { label:'Take the share.',
      require:{ goldMin:5 }, desc:'Spend 5 gold. Stewardship may return 9 gold and +4 Standing; failure returns nothing but +2 Standing.',
      chance:'skill_ste', effects:{ gold:-5 },
      success:{ text:'The boat comes home heavy, and {resident} pays out in good coin.',
        effects:{ gold:9, standingCharacter:{participant:'resident', amt:4} } },
      failure:{ text:'Weather takes the cargo. {resident} is grateful you shared the loss.',
        effects:{ standingCharacter:{participant:'resident', amt:2} } } },
    { label:'Decline with courtesy.',
      desc:'No cost and no change in Standing.',
      effects:{} }
  ] },

{ id:'local_folk_west_mill_toll', title:'The Toll at the Mill',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'{resident} says the miller at {settlement} takes more than the customary measure, and asks you to come and watch the scoop.',
  options:[
    { label:'Go and watch the measure.',
      desc:'Intrigue may earn +7 Standing and 2 prestige; failure loses 3 Standing.',
      chance:'skill_int', effects:{},
      success:{ text:'You catch the false bottom in the scoop before the whole queue.',
        effects:{ standingCharacter:{participant:'resident', amt:7}, prestige:2 } },
      failure:{ text:'The miller shows a true measure, and {resident} is left looking foolish beside you.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Give them a sack to make up the loss.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +6 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:6} } },
    { label:'Tell them millers are all alike.',
      desc:'Lose 1 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-1} } }
  ] },

{ id:'local_folk_west_stall', title:'A Stall on Market Day',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'{resident} can have a good pitch at the {settlement} market if the toll is paid before the others arrive.',
  options:[
    { label:'Pay the toll for them.',
      require:{ goldMin:2 }, desc:'Spend 2 gold and gain +7 Standing.',
      effects:{ gold:-2, standingCharacter:{participant:'resident', amt:7} } },
    { label:'Mind the goods while they find the money.',
      desc:'Gain +3 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:3} } }
  ] },

{ id:'local_folk_west_apprentice_fee', title:'An Apprentice’s Fee',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'The guild at {settlement} will enrol a child of {resident}’s kin as an apprentice, but the entry fee is more than the family holds.',
  options:[
    { label:'Contribute to the fee.',
      require:{ goldMin:5 }, desc:'Spend 5 gold; gain +10 Standing and 3 prestige.',
      effects:{ gold:-5, prestige:3,
        standingCharacter:{participant:'resident', amt:10} } },
    { label:'Vouch for the child to the masters.',
      desc:'Diplomacy may earn +6 Standing; failure loses 3 Standing.',
      chance:'skill_dip', effects:{},
      success:{ text:'The masters agree to take the fee by instalments.',
        effects:{ standingCharacter:{participant:'resident', amt:6} } },
      failure:{ text:'The masters take your word lightly, and {resident} feels the shame of it.',
        effects:{ standingCharacter:{participant:'resident', amt:-3} } } },
    { label:'Say it is not your affair.',
      desc:'Lose 2 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-2} } }
  ] },

{ id:'local_folk_west_surety', title:'Surety for a Loan',
  trigger:{ never:true }, contextValidator:'local_folk_request_valid',
  participants:[{ slot:'resident', source:'context', required:true }],
  participantCards:['resident'],
  text:'{resident} needs a second name behind a loan for goods at {settlement}.',
  options:[
    { label:'Stand surety.',
      require:{ goldMin:3 }, desc:'Stewardship may earn +8 Standing and 2 gold; failure costs 3 gold and gains +3 Standing.',
      chance:'skill_ste', effects:{},
      success:{ text:'The goods sell and the loan is cleared. {resident} insists you take a little for your trouble.',
        effects:{ gold:2, standingCharacter:{participant:'resident', amt:8} } },
      failure:{ text:'The venture falls short, and you make good the difference.',
        effects:{ gold:-3, standingCharacter:{participant:'resident', amt:3} } } },
    { label:'Refuse to put your name to it.',
      desc:'Lose 2 Standing.',
      effects:{ standingCharacter:{participant:'resident', amt:-2} } }
  ] }
);
/* ----- end LC06 ----- */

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
