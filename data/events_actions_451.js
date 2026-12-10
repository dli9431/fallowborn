/* Fallowborn — events queued by the 451 daily focuses and deeds
   (data/actions_451.js). Each event is a literal record in the shared event
   schema (docs/MODDING.md); its trigger names the bookmark or period it
   belongs to. */
window.FBDATA = window.FBDATA || {};
FBDATA.events = FBDATA.events || [];
FBDATA.events.push(
/* Collect the tax quota: a curialis of 451, 476 or 493 answers for a share of
   the council city's assessment. Queued only by the deed, whose visibility
   names those bookmarks. */
{ id:'curial_tax_quota', title:'The Tax Quota', trigger:{ never:true },
  text:'The council has shared out the city’s tax assessment among its members, and your part of the quota falls due. Some taxpayers on your roll have paid; others plead bad harvests or have left the district. Whatever is missing at the reckoning, the law makes you answer for it.',
  options:[
    { label:'Press every taxpayer for the full sum.', desc:'Your collectors and the customary fees keep your own purse whole.',
      effects:{ gold:6, popularOpinion:-5 } },
    { label:'Make up the shortfall from your own purse.', desc:'Costly, but the council and the governor will remember it.',
      require:{ goldMin:12 }, effects:{ gold:-12, prestige:6, opinionLiege:3 } },
    { label:'Report the shortfall and plead for remission.', desc:'Honest, and the council will not thank you for it.',
      effects:{ prestige:-3, popularOpinion:3 } }
  ]},
/* Answer the muster: a Gothic household of 451 or 476 turns out, sends a
   kinsman or stays home. Nobody is enrolled in a host and no wage is paid.
   Queued only by the deed, whose visibility names those bookmarks. */
{ id:'federate_muster', title:'The Muster', trigger:{ never:true },
  text:'Word goes round the households: your people’s leaders are calling every free man who bears arms to the muster. A man who answers is counted and remembered. So is a man who stays home.',
  options:[
    { label:'Turn out with your spear and shield.', desc:'Days of drill and marching, and your name among the warriors.',
      effects:{ prestige:3, opinionLiege:4 } },
    { label:'Send a kinsman in your place with your gear.', desc:'The household is represented, at the price of his keep.',
      require:{ goldMin:5 }, effects:{ gold:-5, prestige:1 } },
    { label:'Plead your household’s needs and stay home.', desc:'Your neighbors will remember who did not come.',
      effects:{ prestige:-3, opinionLiege:-4 } }
  ]}
);
