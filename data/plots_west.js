/* Plots, West: period hostile plots of the West cultures. Definitions use
   the FBDATA.plots schema (data/map_data.js and data/intrigue.js) and join
   that table here, after data/intrigue.js. Keep each definition a literal
   object. An id that already exists is an error, never a replacement. Each
   row declares its whole kind; docs/MODDING.md (Court life as data: plot
   kinds) gives the fields. */
window.FBDATA = window.FBDATA || {};

FBDATA.plots_west = {
  /* ----- Court life as data: West plots ----- */
  /* AI order is a ranking: a ruler takes the highest-weighted eligible plot
     that has a target. A period method weighted above assassination (50) is
     that court's usual way; one weighted below it is mostly the player's.

     Forced tonsure, Merovingian and Carolingian: a claimant who rules nothing
     is shorn and sent out of the realm. */
  forced_tonsure:{
    name:'Forced Tonsure', icon:'✂', need:12,
    desc:'Have a rival claimant who rules nothing shorn and sent into a cloister beyond the realm.',
    hostile:true, scope:'character_same_sovereign', offense:'forced_tonsure',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'exile' }, baseChance:0.30,
    methods:[
      { id:'careful', name:'Summons to a Cloister', profile:'careful' },
      { id:'bought', name:'Bought Household', profile:'bought_access' },
      { id:'forceful', name:'Shears by Force', profile:'forceful' }
    ],
    severity:{ failed:2, successful:3 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:55 },
    eligibility:{ eras:['late_antique', 'early_medieval'], yearMin:451, yearMax:987,
      cultures:['frankish'] }
  },

  /* The mayor of the palace's coup, from the Pippinid ascendancy to the end
     of the Merovingians: a ruler is set aside and their heir succeeds. */
  palace_coup:{
    name:'Palace Coup', icon:'👑', need:16,
    desc:'Turn the officers of a ruling household, set its ruler aside and let their heir succeed.',
    hostile:true, scope:'character_same_sovereign', offense:'palace_coup',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'deposition', claimant:'heir' }, baseChance:0.22,
    methods:[
      { id:'careful', name:'Gather the Household Offices', profile:'careful' },
      { id:'bought', name:'Buy the Great Followers', profile:'bought_access' },
      { id:'forceful', name:'Seize the Hall', profile:'forceful' }
    ],
    severity:{ failed:3, successful:4 }, violent:false, warning:false,
    targetLimits:{ onePerTarget:true }, ai:{ weight:65 },
    eligibility:{ eras:['late_antique', 'early_medieval'], yearMin:600, yearMax:751,
      cultures:['frankish'] }
  },

  /* Abduction marriage. The captive is held as any abduction holds one; no
     match is made by the plot itself. */
  suitors_raid:{
    name:'Suitor’s Raid', icon:'💍', need:12,
    desc:'As a refused suitor might, carry off one of the house that turned you away and hold them until their kin come to terms.',
    hostile:true, scope:'character_same_sovereign', offense:'abduction_marriage',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'captive' }, baseChance:0.28,
    methods:[
      { id:'careful', name:'Arranged Elopement', profile:'careful' },
      { id:'bought', name:'Bribed Gatekeeper', profile:'bought_access' },
      { id:'forceful', name:'Armed Riders', profile:'forceful' }
    ],
    severity:{ failed:2, successful:2 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:42 },
    eligibility:{ eras:['late_antique', 'early_medieval'],
      cultures:['frankish', 'gothic', 'lombard', 'langobard_568', 'english', 'gaelic', 'brezhon',
        'norse'] }
  },

  /* Hall burning, Norse: attested from the legendary age into the
     thirteenth-century Icelandic feuds. */
  hall_burning:{
    name:'Hall Burning', icon:'🔥', need:14,
    desc:'Surround an enemy’s hall by night and burn it with them inside.',
    hostile:true, scope:'character_same_sovereign', offense:'hall_burning',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'death' }, baseChance:0.22,
    methods:[
      { id:'careful', name:'Wait for a Feast Night', profile:'careful' },
      { id:'bought', name:'Turned Door-Warden', profile:'bought_access' },
      { id:'forceful', name:'Ring the Hall with Fire', profile:'forceful' }
    ],
    severity:{ failed:3, successful:4 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:55 },
    eligibility:{ yearMax:1300, cultures:['norse'] }
  },

  court_poisoning:{
    name:'Poisoning at Court', icon:'🍷', need:18,
    desc:'Place someone at table who can put poison in a rival’s cup.',
    hostile:true, scope:'character_same_sovereign', offense:'poisoning',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'death' }, baseChance:0.24,
    methods:[
      { id:'careful', name:'Slow Draught', profile:'careful' },
      { id:'bought', name:'Bribed Cupbearer', profile:'bought_access' },
      { id:'forceful', name:'Poisoned Banquet', profile:'forceful' }
    ],
    severity:{ failed:3, successful:4 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:45 },
    eligibility:{ cultures:['roman', 'gothic', 'frankish', 'german', 'english', 'norman',
      'italian', 'lombard', 'langobard_568', 'occitan', 'iberian'] }
  },

  /* Framing for treason: the target loses their good name, and a ruler's
     sworn subject loses their lord's favor with it. */
  treason_framing:{
    name:'Framing for Treason', icon:'📜', need:14,
    desc:'Lay false proof of treason before the court and ruin a rival’s good name.',
    hostile:true, scope:'character_same_sovereign', offense:'false_treason',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'disgrace', prestige:60, legitimacy:30 }, baseChance:0.30,
    methods:[
      { id:'careful', name:'Forged Letters', profile:'careful' },
      { id:'bought', name:'Sworn False Witnesses', profile:'bought_access' },
      { id:'forceful', name:'Planted Arms', profile:'forceful' }
    ],
    severity:{ failed:2, successful:3 }, violent:false, warning:false,
    ai:{ weight:35 },
    eligibility:{ cultures:['roman', 'gothic', 'frankish', 'german', 'english', 'norman',
      'italian', 'lombard', 'langobard_568', 'occitan', 'iberian'] }
  }
  /* ----- end west plots ----- */
};

(function () {
  'use strict';
  Object.keys(FBDATA.plots_west).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.plots, id))
      throw new Error('Duplicate West plot: ' + id);
    FBDATA.plots[id] = FBDATA.plots_west[id];
  });
})();
