/* Plots, South: period hostile plots of the South cultures. Definitions use
   the FBDATA.plots schema (data/map_data.js and data/intrigue.js) and join
   that table here, after data/plots_east.js. Keep each definition a literal
   object. An id that already exists is an error, never a replacement.
   docs/MODDING.md (Court life as data) gives the record shape.

   The years are game-scale windows. court_poison opens with the hereditary
   caliphate of 661, heresy_denunciation with the inquisition against
   unbelief of 779, guard_coup with the Turkish slave guard of 833, and
   fidai_strike runs from 1096 until the Syrian castles fell in 1273.
   household_succession has no window: rivals were sent from court at every
   date. AI rulers without a trait scheme order take the highest-weighted
   plot they may start, so court_poison (above assassination) replaces it
   with the same odds where it is open, and fidai_strike outranks both. */
window.FBDATA = window.FBDATA || {};

FBDATA.plots_south = {
  /* ----- Court life as data: South plots ----- */
  court_poison:{
    name:'Court Poison', icon:'🍷', need:16,
    desc:'Have poison reach a rival through the cups and kitchens of a caliph’s or emir’s court.',
    hostile:true, scope:'character_same_sovereign', offense:'attempted_murder',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'death' }, baseChance:0.20,
    methods:[
      { id:'careful', name:'Cupbearer’s Hand', profile:'careful' },
      { id:'bought', name:'Bribed Physician', profile:'bought_access' },
      { id:'forceful', name:'Poisoned Banquet', profile:'forceful' }
    ],
    severity:{ failed:3, successful:4 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:55 },
    eligibility:{ yearMin:661, faiths:['muslim'],
      cultures:['arabic', 'persian', 'turkic', 'berber', 'andalusi'] }
  },
  guard_coup:{
    name:'Guard Coup', icon:'⚔', need:18,
    desc:'Turn the slave-soldiers of the guard against a ruler, who must give up the realm to an heir.',
    hostile:true, scope:'character_same_sovereign', offense:'guard_coup',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'deposition', claimant:'heir' }, baseChance:0.20,
    methods:[
      { id:'careful', name:'Sound Out the Captains', profile:'careful' },
      { id:'bought', name:'Pay the Arrears', profile:'bought_access' },
      { id:'forceful', name:'Storm the Palace', profile:'forceful' }
    ],
    severity:{ failed:3, successful:3 }, violent:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:35 },
    eligibility:{ yearMin:833, faiths:['muslim'],
      cultures:['arabic', 'persian', 'turkic', 'berber', 'andalusi'] }
  },
  household_succession:{
    name:'Household Succession', icon:'🗝', need:14,
    desc:'Work through the household to have a rival with no realm of their own sent away from court before the succession is settled.',
    hostile:true, scope:'character_same_sovereign', offense:'succession_intrigue',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'exile' }, baseChance:0.30,
    methods:[
      { id:'careful', name:'Word in the Inner Rooms', profile:'careful' },
      { id:'bought', name:'Win the Chamberlain', profile:'bought_access' },
      { id:'forceful', name:'Night Escort to the Frontier', profile:'forceful' }
    ],
    severity:{ failed:1, successful:2 }, ai:{ weight:25 },
    eligibility:{
      cultures:['arabic', 'persian', 'turkic', 'berber', 'andalusi', 'coptic', 'nubian', 'abyssinian'] }
  },
  fidai_strike:{
    name:'Fida’i Strike', icon:'🔪', need:20,
    desc:'Arrange with the Nizari mountain castles for a devotee to kill a rival inside your sovereign realm.',
    hostile:true, scope:'character_same_sovereign', offense:'attempted_murder',
    target:'intrigue_character', accomplice:true, outcome:{ kind:'death' }, baseChance:0.30,
    methods:[
      { id:'careful', name:'Patient Servant', profile:'careful' },
      { id:'bought', name:'Gift to the Castles', profile:'bought_access' },
      { id:'forceful', name:'Blade at Friday Prayer', profile:'forceful' }
    ],
    severity:{ failed:3, successful:4 }, violent:true, warning:true,
    targetLimits:{ onePerTarget:true }, ai:{ weight:60 },
    eligibility:{ yearMin:1096, yearMax:1273, faiths:['muslim'],
      cultures:['arabic', 'persian', 'turkic', 'syriac'] }
  },
  heresy_denunciation:{
    name:'Denunciation for Heresy', icon:'📣', need:12,
    desc:'Bring a charge of unbelief against a rival before the judges, costing them their good name.',
    hostile:true, scope:'character_same_sovereign', offense:'false_charge',
    target:'intrigue_character', accomplice:true,
    outcome:{ kind:'disgrace', prestige:60, legitimacy:15 }, baseChance:0.35,
    methods:[
      { id:'careful', name:'Gather Their Words', profile:'careful' },
      { id:'bought', name:'Pay for Witnesses', profile:'bought_access' },
      { id:'forceful', name:'Rouse the Crowd', profile:'forceful' }
    ],
    severity:{ failed:1, successful:2 }, ai:{ weight:15 },
    eligibility:{ yearMin:779, faiths:['muslim'],
      cultures:['arabic', 'persian', 'turkic', 'berber', 'andalusi'] }
  }
  /* ----- end south plots ----- */
};

(function () {
  'use strict';
  Object.keys(FBDATA.plots_south).forEach(function (id) {
    if (Object.prototype.hasOwnProperty.call(FBDATA.plots, id))
      throw new Error('Duplicate South plot: ' + id);
    FBDATA.plots[id] = FBDATA.plots_south[id];
  });
  /* Islamic law offers blood money and retaliation for a proven killing by
     naming the plot id, so the South killing plots join assassination. */
  var law = FBDATA.legalTraditions && FBDATA.legalTraditions.muslim;
  var sentences = law && law.justification && law.justification.sentences;
  if (!sentences) return;
  ['diya', 'qisas'].forEach(function (sentence) {
    var kinds = sentences[sentence] && sentences[sentence].offenseKinds;
    if (!kinds) return;
    ['court_poison', 'fidai_strike'].forEach(function (id) {
      if (FBDATA.plots[id] && kinds.indexOf(id) < 0) kinds.push(id);
    });
  });
})();
