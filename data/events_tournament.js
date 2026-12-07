/* =========================================================================
   Legacy invitations remain for queued saves. Scheduled editions use exact
   event, protagonist, track and round contexts validated by tournaments.js.
   ========================================================================= */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];

(function () {
  var firstEvent = FBDATA.events.length;
  FBDATA.eventPacks = FBDATA.eventPacks || {};
  FBDATA.eventPacks.tournament = { eras:['late_antique','early_medieval','high_medieval'] };

FBDATA.events.push(

/* ================= GENTRY (tier 2) ================= */
{ id:'tournament_invitation', systems:['tournaments'],
  title:{ forms:{ select:'value', param:'era', cases:{
    late_antique:'An Invitation to the Games',
    other:'An Invitation to the Lists'
  }}},
  trigger:{ never:true },
  weight:8, cooldown:12,
  text:{ default:{ forms:{ select:'value', param:'era', cases:{
      late_antique:'Word runs ahead of the {term:herald.other}: {lord} will hold games while the roads are dry, with races, wrestling, a mock battle and a purse for the winner. Every ambitious young man in the province means to be there. Will you go?',
      other:'Word rides ahead of the {term:herald.other}: {lord} proclaims a {term:tourney} for the dry roads — bright harness, blunted lances, a melee for the young swords, and a champion’s purse. Every ambitious blade in the province means to be there. Will you ride in the lists?'
    }}},
    muslim:{ forms:{ select:'value', param:'era', cases:{
      late_antique:'Word runs ahead of the {term:herald.other}: {lord} will hold contests while the roads are dry, with horse races, archery, wrestling and prizes for the winners. Every bold young rider in the province means to show his horse. Will you go?',
      other:'Word rides ahead of the {term:herald.other}: {lord} proclaims a furusiyya contest for the dry roads — fine horses, lance and sword from the saddle, and rich prizes for the finest rider. Every bold young blade in the province means to show his horsemanship. Will you ride?'
    }}},
    pagan:{ forms:{ select:'value', param:'era', cases:{
      late_antique:'Word runs ahead of the {term:herald.other}: {lord} will hold great games while the roads are dry, with horse races, wrestling, a mock battle and a gift for the winner. Every young warrior in the province means to make a name. Will you go?',
      other:'Word rides ahead of the {term:herald.other}: {lord} proclaims great games for the dry roads — horse-combats, blunted spears, and an honor-price for the boldest rider. Every young spear in the province means to make a name. Will you ride?'
    }}} },
  options:[
    /* Couched lances are unknown before 650, so the lance contest stays hidden there. */
    { label:'Ride in the {term:joust}. ({money:10} for harness and {term:herald.other})',
      require:{ goldMin:10, yearMin:650 },
      requiresTech:'cavalry_lances', showWhenTechLocked:true,
      desc:{ forms:{ select:'value', param:'era', cases:{
        late_antique:'The entry gift buys your place. The winner’s purse is {money:20}; the price of defeat is a hard fall.',
        other:'The entry gift buys your place in the lists. The champion’s purse is {money:20}; the price of defeat is a hard fall.'
      }}},
      effects:{ gold:-10 }, chance:'battle',
      success:{ text:'You win the {term:joust} and receive the champion’s purse from {lord}.',
        effects:{ gold:20, prestige:15, skills:{mar:1}, opinion:{role:'lord', amt:8}, log:'Won the {term:joust} at a {term:tourney}.' } },
      failure:{ text:'You are unhorsed and injured; your opponent wins the {term:joust}.',
        effects:{ health:-2, prestige:2 } } },
    { label:{ forms:{ select:'value', param:'era', cases:{
        late_antique:'Fight in the mock battle.',
        other:'Fight in the melee.'
      }}},
      desc:{ forms:{ select:'value', param:'era', cases:{
        late_antique:'Blunted weapons in a crowd of fighters. The prize is smaller and the falls are softer.',
        other:'Blunted steel in the press — a smaller prize, and softer falls.'
      }}},
      chance:'battle',
      success:{ text:{ forms:{ select:'value', param:'era', cases:{
          late_antique:'Your side wins the mock battle, and you earn the captains’ respect.',
          other:'You win the melee and earn the captains’ respect.'
        }}},
        effects:{ gold:8, prestige:8, skills:{mar:1}, opinion:{role:'lord', amt:4} } },
      failure:{ text:{ forms:{ select:'value', param:'era', cases:{
          late_antique:'An injury ends your part in the mock battle; a physician tends your wounds.',
          other:'An injury ends your melee; the surgeon tends your wounds.'
        }}},
        effects:{ health:-1, prestige:1 } } },
    { label:'Wager {money:5} on the champion.',
      require:{ goldMin:5, notFaithProps:{ abstentions:'gambling' } },
      desc:'Coin says another man bleeds for you.',
      chance:0.5,
      success:{ text:'Your chosen champion wins, and your wager pays out.',
        effects:{ gold:8 } },
      failure:{ text:'Your chosen champion loses, and so does your wager.',
        effects:{ gold:-5 } } },
    { label:'Make a gift to the host’s stable. ({money:5})',
      require:{ goldMin:5, faithProps:{ abstentions:'gambling' } },
      desc:'A gift in place of a wager — here, generosity is its own bet.',
      effects:{ gold:-5, prestige:3, opinion:{role:'lord', amt:6} } },
    { label:'Watch from the stands as {lord}’s guest.',
      desc:{ forms:{ select:'value', param:'era', cases:{
        late_antique:'No contest and no risk: good company and better talk.',
        other:'No lance, no risk — good company and better talk.'
      }}},
      effects:{ opinion:{role:'lord', amt:5}, skills:{dip:1} } },
    { label:'Send your regrets.',
      desc:'A quiet day at home, and a faintly cooler hall.',
      effects:{ opinion:{role:'lord', amt:-2} } }
  ]},

/* ================= LANDED (tier 3+) ================= */
{ id:'tournament_invitation_lord', systems:['tournaments'],
  title:{ forms:{ select:'value', param:'era', cases:{
    late_antique:'Great Games',
    other:'A Great {Term:tourney}'
  }}},
  trigger:{ never:true },
  weight:6, cooldown:16,
  text:{ default:{ forms:{ select:'value', param:'era', cases:{
      late_antique:'{lord} will hold great games and asks for the honor of your presence: two days of races when the spring roads dry, a mock battle for the young men, and a winner’s purse of {money:40}. Soldiers and magnates’ heirs will come from three provinces away. Will you take part?',
      other:'{lord} proclaims a great {term:tourney} and begs the honor of your presence: two days of lances when the spring roads dry, a melee for the young swords, and a champion’s purse of {money:40}. Landless {term:knight.other} and lords’ heirs will ride from three provinces away. Will you enter the lists?'
    }}},
    muslim:{ forms:{ select:'value', param:'era', cases:{
      late_antique:'{lord} will hold great contests and asks for the honor of your presence: two days of horse races and archery when the spring roads dry, and a winner’s prize of {money:40}. Riders of name will come from three provinces away. Will you take part?',
      other:'{lord} proclaims a great furusiyya contest and begs the honor of your presence: two days of mounted lance and sword when the spring roads dry, and a champion’s prize of {money:40}. Riders of name will come from three provinces away. Will you enter the maydan?'
    }}},
    pagan:{ forms:{ select:'value', param:'era', cases:{
      late_antique:'{lord} will hold great games and asks for the honor of your presence: two days of horse races when the spring roads dry, a mock battle for the young warriors, and a winner’s gift of {money:40}. Famous riders will come from three provinces away. Will you take part?',
      other:'{lord} proclaims great games and begs the honor of your presence: two days of horse-combat when the spring roads dry, a spear-press for the young warriors, and an honor-price of {money:40}. Famous riders will come from three provinces away. Will you ride?'
    }}} },
  options:[
    { label:'Enter the {term:joust}. ({money:25} in harness and {term:herald}’s fees)',
      require:{ goldMin:25, yearMin:650 },
      requiresTech:'cavalry_lances', showWhenTechLocked:true,
      desc:'Your entry gift and fees stake {money:25} against the {money:40} purse — and against a very public fall.',
      effects:{ gold:-25 }, chance:'battle',
      success:{ text:'You win the great {term:joust}, and {lord} names you champion.',
        effects:{ gold:40, prestige:20, skills:{mar:1}, opinion:{role:'lord', amt:10}, log:{ forms:{ select:'value', param:'era', cases:{
          late_antique:'Won the {term:joust} at great games.',
          other:'Carried the lists at a great {term:tourney}.'
        }}} } },
      failure:{ text:{ forms:{ select:'value', param:'era', cases:{
          late_antique:'You lose the great {term:joust} and leave the field injured.',
          other:'You lose the great {term:joust} and leave the lists injured.'
        }}},
        effects:{ health:-2, prestige:3 } } },
    { label:{ forms:{ select:'value', param:'era', cases:{
        late_antique:'Lead your men in the mock battle.',
        other:'Ride in the melee.'
      }}},
      desc:{ forms:{ select:'value', param:'era', cases:{
        late_antique:'Your followers fight beside you and share the glory.',
        other:'Lead your sworn swords into the press — glory shared is glory still.'
      }}},
      chance:'battle',
      success:{ text:{ forms:{ select:'value', param:'era', cases:{
          late_antique:'Your men win the mock battle and earn the captains’ respect.',
          other:'Your riders win the melee and earn the captains’ respect.'
        }}},
        effects:{ gold:15, prestige:10, skills:{mar:1}, opinion:{role:'lord', amt:5} } },
      failure:{ text:{ forms:{ select:'value', param:'era', cases:{
          late_antique:'Your men lose the mock battle; you recover your battered equipment.',
          other:'Your riders lose the melee; you recover your battered equipment.'
        }}},
        effects:{ health:-1, prestige:2 } } },
    { label:'Wager {money:20} on the champion.',
      require:{ goldMin:20, notFaithProps:{ abstentions:'gambling' } },
      desc:{ forms:{ select:'value', param:'era', cases:{
        late_antique:'A magnate’s wager, loudly made. The stands will remember either way.',
        other:'A lord’s wager, loudly made — the stands will remember either way.'
      }}},
      chance:0.5,
      success:{ text:'Your chosen champion wins, and your wager pays out.',
        effects:{ gold:30 } },
      failure:{ text:'Your chosen champion loses, and so does your wager.',
        effects:{ gold:-20, prestige:-2 } } },
    { label:'Patronize a promising rider. ({money:20})',
      require:{ goldMin:20, faithProps:{ abstentions:'gambling' } },
      desc:'Stake a young blade’s harness and entry — patronage outlasts any wager.',
      effects:{ gold:-20, prestige:5, opinion:{role:'lord', amt:10} } },
    { label:'Grace the stands and the feast.',
      desc:'Be seen, be gracious, and let younger backs take the blows.',
      effects:{ prestige:2, opinion:{role:'lord', amt:6}, skills:{dip:1} } },
    { label:'Send your regrets.',
      desc:'Duty keeps you home; the hall will understand.',
      effects:{ } }
  ]}
);

FBDATA.events.push(
  { id:'scheduled_games_invitation', systems:['tournaments'], title:'Games on the Calendar', trigger:{never:true},
    contextValidator:'scheduled_games_valid',
    text:{ forms:{ select:'value', param:'era', cases:{
      late_antique:'The {term:herald.other} announce games at {venue}, paid for by {tournamentHost}. The calendar gives the dates, admission terms and funded purses.',
      other:'{tournamentHost} has funded games at {venue}. The calendar gives the dates, admission terms and funded purses.'
    }}},
    options:[
      {label:'Review the gathering.', effects:{custom:'scheduled_games_open'}},
      {label:'Leave it on the calendar.', effects:{}}
    ] },
  { id:'scheduled_games_round', systems:['tournaments'], title:'The Next Round', trigger:{never:true},
    contextValidator:'scheduled_games_valid',
    text:'Round {roundNumber} at {venue}. Your preparation, individual skill, health and fatigue face a named field. Balanced tactics carry a {injuryRisk}% injury risk, including a {severeRisk}% chance of a severe wound. Severe wounds can be fatal.',
    desc:{ forms:{ select:'value', param:'era', cases:{
      late_antique:'Conservative tactics reduce fatigue and injury risk. Aggressive tactics increase performance, fatigue and risk. Assisting a teammate is useful in the mock battle. There is no land or army-size bonus. Unanswered rounds use conservative tactics the following day.',
      other:'Conservative tactics reduce fatigue and injury risk. Aggressive tactics increase performance, fatigue and risk. Assisting a teammate is useful in the team melee. There is no land or army-size bonus. Unanswered rounds use conservative tactics the following day.'
    }}},
    options:[
      { label:'Keep a conservative pace.', effects:{custom:'scheduled_games_conservative'} },
      { label:'Use balanced tactics.', effects:{custom:'scheduled_games_balanced'} },
      { label:'Press aggressively.', effects:{custom:'scheduled_games_aggressive'} },
      { label:'Assist a teammate.', require:{custom:'scheduled_games_team'}, effects:{custom:'scheduled_games_assist'} },
      { label:'Withdraw from this edition.', effects:{custom:'scheduled_games_withdraw'} }
    ] }
);

/* Individually authored, stable incident ids. */
FBDATA.events.push(
{
  "id": "scheduled_games_rival",
  "systems": ["tournaments"],
  "title": "A Familiar Challenger",
  "text": "At {venue}, a competitor remembers your last meeting. There is time for a civil exchange before the next activity.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Take time and hear them out.",
      "desc": "Recover 2 fatigue and remember the host as a circuit contact.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Press on with preparation.",
      "desc": "Gain 1 preparation and 1 fatigue.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Let the moment pass.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_equipment",
  "systems": ["tournaments"],
  "title": "A Fraying Strap",
  "text": "A fastening needs attention before the next activity at {venue}. Hurrying saves practice time but leaves you tired.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Check the fastening and take a rest.",
      "desc": "Recover 2 fatigue and remember the host as a circuit contact.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Press on with preparation.",
      "desc": "Gain 1 preparation and 1 fatigue.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Let the moment pass.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_result",
  "systems": ["tournaments"],
  "title": "A Contested Result",
  "text": "Voices rise around the judges at {venue}. You can hear the other side or press your own account before returning to the games.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Take time and hear them out.",
      "desc": "Recover 2 fatigue and remember the host as a circuit contact.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Press on with preparation.",
      "desc": "Gain 1 preparation and 1 fatigue.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Let the moment pass.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_injury",
  "systems": ["tournaments"],
  "title": "At the Treatment Tent",
  "text": "A hard fall brings you to the treatment tent at {venue}. A pause may spare you further fatigue.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Rest in the treatment tent.",
      "desc": "Recover 2 fatigue. Lost health still requires ordinary recovery.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Press on with preparation.",
      "desc": "Gain 1 preparation and 1 fatigue.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Let the moment pass.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_commission",
  "systems": ["tournaments"],
  "title": "A Prestigious Commission",
  "text": "The stewards at {venue} ask for careful work. Your signed contract remains fixed; reputation depends on how you complete it.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Complete the commission with care.",
      "desc": "Recover 2 fatigue and gain 2 circuit reputation. The signed payment remains fixed.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Press on with preparation.",
      "desc": "Gain 1 preparation and 1 fatigue.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Let the moment pass.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_recruitment",
  "systems": ["tournaments"],
  "title": "An Offer of Service",
  "text": "A visiting household at {venue} asks about your experience. A patient introduction may lead to future service, without binding you to a new profession.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Discuss future service with the household.",
      "desc": "Recover 2 fatigue and gain 3 Standing with the host. No profession changes.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Press on with preparation.",
      "desc": "Gain 1 preparation and 1 fatigue.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Let the moment pass.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_patron",
  "systems": ["tournaments"],
  "title": "An Introduction to a Patron",
  "text": "A guest offers an introduction to {tournamentHost}. You can make time for the meeting or remain intent on preparation.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Accept the personal introduction.",
      "desc": "Recover 2 fatigue and gain 3 Standing with the host.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Press on with preparation.",
      "desc": "Gain 1 preparation and 1 fatigue.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Let the moment pass.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_celebration",
  "systems": ["tournaments"],
  "title": "The Closing Celebration",
  "text": "The last evening at {venue} brings competitors and workers together. There is time to recover and remember the people met here.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Join the company and exchange good wishes.",
      "desc": "Recover 2 fatigue and gain 1 Standing with the host.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Press on with preparation.",
      "desc": "Gain 1 preparation and 1 fatigue.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Let the moment pass.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_preparation",
  "systems": ["tournaments"],
  "title": "A Dispute over Preparations",
  "text": "At {venue}, the stewards disagree about access to the field. Your instructions can protect local goodwill.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Hear the villagers and settle it carefully.",
      "desc": "Local Popular support +2; improve the eventual hosting reward.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Insist on the original arrangements.",
      "desc": "Local Popular support -2; reduce the eventual hosting reward.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Leave the decision to the stewards.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_field",
  "systems": ["tournaments"],
  "title": "Damage to the Field",
  "text": "Rain and traffic have damaged the field at {venue}. The workforce awaits instructions about the remaining preparations.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Hear the villagers and settle it carefully.",
      "desc": "Local Popular support +2; improve the eventual hosting reward.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Insist on the original arrangements.",
      "desc": "Local Popular support -2; reduce the eventual hosting reward.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Leave the decision to the stewards.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
},
{
  "id": "scheduled_games_security",
  "systems": ["tournaments"],
  "title": "Security at the Games",
  "text": "The guards at {venue} report a quarrel among arriving guests. The manner of your response will be remembered.",
  "trigger": {
    "never": true
  },
  "contextValidator": "scheduled_games_valid",
  "options": [
    {
      "label": "Hear the villagers and settle it carefully.",
      "desc": "Local Popular support +2; improve the eventual hosting reward.",
      "effects": {
        "custom": "scheduled_games_care"
      }
    },
    {
      "label": "Insist on the original arrangements.",
      "desc": "Local Popular support -2; reduce the eventual hosting reward.",
      "effects": {
        "custom": "scheduled_games_firm"
      }
    },
    {
      "label": "Leave the decision to the stewards.",
      "effects": {
        "custom": "scheduled_games_leave"
      }
    }
  ]
}
);


  /* Pack membership is metadata, never a display-field rewrite. */
  for (var i = firstEvent; i < FBDATA.events.length; i++) {
    FBDATA.events[i].pack = 'tournament';
  }
})();
