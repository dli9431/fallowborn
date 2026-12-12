/* Plots, East: period hostile plots of the East cultures. Definitions use
   the FBDATA.plots schema (data/map_data.js and data/intrigue.js) and join
   that table here, after data/plots_west.js. Keep each definition a literal
   object. An id that already exists is an error, never a replacement.
   docs/MODDING.md (Court life as data: plot kinds) gives the record shape.

   Each row is culture-gated, so it is offered to the protagonist and chosen
   by AI rulers only at courts of those cultures. Their AI weights sit above
   assassination's 50, so an AI ruler of an eligible court without a trait
   order of its own prefers the period plot whenever it has a target. The
   order among them runs from the narrowest target list to the broadest.
   The dates are bounded game windows, not the first or last attested case. */
window.FBDATA = window.FBDATA || {};

FBDATA.plots_east = {
  /* ----- Court life as data: East plots ----- */

  /* East Roman courts. Cutting a rival's hair and putting them in a habit
     took them out of the running for office or the throne. */
  byzantine_tonsure:{
    name:'Forced Tonsure', icon:'✂', need:12,
    desc:'Force a rival into a monk’s habit. Their claim, office or council seat is lost along with their hair.',
    hostile:true, scope:'character_same_sovereign', offense:'forced_tonsure',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'foothold', footholds:['claim', 'restoration', 'office', 'council'],
      favorLoss:25, standingLoss:25 },
    baseChance:0.30,
    methods:[
      { id:'careful', name:'Patient Persuasion', profile:'careful' },
      { id:'bought', name:'Obliging Abbot', profile:'bought_access' },
      { id:'forceful', name:'Armed Escort', profile:'forceful' }
    ],
    severity:{ failed:2, successful:2 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:58 },
    eligibility:{ cultures:['greek'], faiths:['christian'] }
  },

  /* Guard regiments made and unmade emperors at every date of the game. */
  palace_guard_coup:{
    name:'Palace Guard Coup', icon:'🛡', need:18,
    desc:'Win over the palace guard and remove a ruler. The realm passes to the heir, and the deposed ruler lives.',
    hostile:true, scope:'character_same_sovereign', offense:'palace_coup',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'deposition', claimant:'heir' }, baseChance:0.20,
    methods:[
      { id:'careful', name:'Sound Out Officers', profile:'careful' },
      { id:'bought', name:'Donative to the Guard', profile:'bought_access' },
      { id:'forceful', name:'Night March', profile:'forceful' }
    ],
    severity:{ failed:3, successful:4 }, violent:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:56 },
    eligibility:{ cultures:['greek'] }
  },

  /* Blinding as a way of disqualifying a rival is well attested from the
     seventh century on. The existing maimed trait carries the injury. */
  byzantine_blinding:{
    name:'Blinding', icon:'👁', need:14,
    desc:'Have a rival’s eyes put out so that they cannot lead again. The rival lives, but is maimed for life.',
    hostile:true, scope:'character_same_sovereign', offense:'mutilation',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'trait', trait:'maimed' }, baseChance:0.25,
    methods:[
      { id:'careful', name:'Suborned Physician', profile:'careful' },
      { id:'bought', name:'Bribed Jailers', profile:'bought_access' },
      { id:'forceful', name:'Seizure at Night', profile:'forceful' }
    ],
    severity:{ failed:2, successful:3 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:54 },
    eligibility:{ cultures:['greek'], yearMin:630 }
  },

  /* The Blues and Greens shouted officials out of favor into the seventh
     century; later their part was mostly ceremonial. */
  circus_incitement:{
    name:'Rouse a Circus Faction', icon:'🏇', need:10,
    desc:'Have a circus faction chant against a rival. They lose prestige, and a vassal ruler also loses favor with their liege.',
    hostile:true, scope:'character_same_sovereign', offense:'incitement',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'disgrace', prestige:40, legitimacy:15 }, baseChance:0.40,
    methods:[
      { id:'careful', name:'Whispered Verses', profile:'careful' },
      { id:'bought', name:'Paid Claque', profile:'bought_access' },
      { id:'forceful', name:'Street Riot', profile:'forceful' }
    ],
    severity:{ failed:1, successful:2 }, ai:{ weight:52 },
    eligibility:{ cultures:['greek'], yearMax:700 }
  },

  /* Steppe courts, where a rival's guard was lowest at the drinking. */
  steppe_feast_murder:{
    name:'Murder at the Feast', icon:'🍷', need:14,
    desc:'Kill a rival while they sit at the drinking, trusting the laws of the feast.',
    hostile:true, scope:'character_same_sovereign', offense:'attempted_murder',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'death' }, baseChance:0.25,
    methods:[
      { id:'careful', name:'Poisoned Cup', profile:'careful' },
      { id:'bought', name:'Suborned Cupbearer', profile:'bought_access' },
      { id:'forceful', name:'Blades at the Table', profile:'forceful' }
    ],
    severity:{ failed:3, successful:4 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:55 },
    eligibility:{ cultures:['turkic', 'khazar', 'magyar', 'hunnic_451', 'avar_568',
      'oghuric_476', 'central_steppe_476'] }
  },

  /* Rus and Bulgaria, from the ninth century: great men who drove out or
     replaced their prince. Latin-rite Slavic courts are left out. */
  boyar_conspiracy:{
    name:'Boyar Conspiracy', icon:'🤝', need:18,
    desc:'Bind the boyars by oath against a prince. The realm passes to the heir, and the deposed prince lives.',
    hostile:true, scope:'character_same_sovereign', offense:'conspiracy',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'deposition', claimant:'heir' }, baseChance:0.20,
    methods:[
      { id:'careful', name:'Sworn Circle', profile:'careful' },
      { id:'bought', name:'Buy the Retinue', profile:'bought_access' },
      { id:'forceful', name:'Armed Rising', profile:'forceful' }
    ],
    severity:{ failed:3, successful:4 }, violent:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:56 },
    eligibility:{ cultures:['rus', 'slavic'],
      faiths:['orthodox', 'slavic_pagan', 'tengri'], yearMin:800 }
  }
  /* ----- end east plots ----- */
};

(function () {
  'use strict';
  Object.keys(FBDATA.plots_east).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.plots, id))
      throw new Error('Duplicate East plot: ' + id);
    FBDATA.plots[id] = FBDATA.plots_east[id];
  });
})();
