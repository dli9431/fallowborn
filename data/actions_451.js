/* Fallowborn — daily focuses and deeds for the 451 bookmark.
   One FBDATA.datedActions table per date. js/actions.js merges every table
   once, in load order, before the first action catalogue:
     focuses, deeds       complete declarative records this date adds;
     focusVariants,
     deedVariants         variant records keyed by the focus or deed id they
                          extend, appended after that record's earlier variants;
     focusRoutines,
     deedRoutines,
     deedEvents           routines and event dispatch for the records added here.
   A variant's selector decides where it applies; the file only groups the
   authoring. Events these records queue go in data/events_actions_451.js.
   See docs/MODDING.md (Focus and deed variants). */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['451'] = {
  focuses:[],
  /* Late Roman households of 451 to 493. The curial order answered for its
     council city's tax assessment and made up what it could not collect
     (Codex Theodosianus 12; Salvian's complaint in Gaul, about 440). Gothic
     federate households of 451 and 476 turned out when their people's
     leaders called the warriors together. Neither deed enrolls anyone in a
     host or pays a wage; their events hold the choices. A shipped record
     states the section and flow that a mod import derives from group and
     spendsDay. */
  deeds:[
    { id:'curial_tax_quota', handler:'declarative_deed', label:'📜 Collect the tax quota',
      desc:'Your share of the council city’s tax assessment falls due. Collect it in full, cover the shortfall yourself or plead for remission.',
      order:45101, group:'work', section:'work', cooldownDays:90, spendsDay:true, flow:'immediate',
      visibility:{ ageMin:16, professions:['curialis'], bookmarksAny:['451', '476', '493'] },
      queueEvent:'curial_tax_quota' },
    { id:'federate_muster', handler:'declarative_deed', label:'🛡 Answer the muster',
      desc:'Your people’s leaders call every free man who bears arms to the muster. Turn out, send a kinsman or stay home.',
      order:45102, group:'war', section:'war', cooldownDays:180, spendsDay:true, flow:'immediate',
      visibility:{ ageMin:16, sex:'m', notStation:'isLanded', qualifiedRoles:['arms'],
        bookmarksAny:['451', '476'], cultureAncestorsAny:['gothic'],
        rolesNone:['following_leader', 'landless_rank_holder'] },
      queueEvent:'federate_muster' }
  ],
  /* The same work in late Roman and federate wording. Labels and
     descriptions only: what each focus pays is unchanged. */
  focusVariants:{
    stand_guard:[
      { id:'federate_watch_451', selector:{ bookmarksAny:['451', '476'], cultureAncestorsAny:['gothic'] },
        label:'🏰 Keep the federate watch',
        desc:'Walls, gates and the camp watch, kept by your people’s warriors under their treaty with the Romans. Dull, cold, and paid.' }
    ],
    serve_lord:[
      { id:'curia_seat_451', selector:{ bookmarksAny:['451', '476', '493'], cultureAncestorsAny:['roman'],
          rolesAny:['unlanded_gentry'], rolesNone:['court_figure'] },
        label:'🏛 Sit with the city council',
        desc:'Take your seat in the curia, share its burdens and be remembered by the governor and the great houses.' }
    ]
  },
  deedVariants:{},
  focusRoutines:{},
  deedRoutines:{},
  deedEvents:{}
};

/* Technology impact of the deeds above (docs/agents/authoring.md). */
FBDATA.techImpactReviews.features.curial_tax_quota = { mode:'none',
  rationale:'Collecting a council city’s tax quota is a duty of the curial order that no discovery grants or blocks. Its gold, prestige, Standing and Popular support move through ordinary event effects.' };
FBDATA.techImpactReviews.features.federate_muster = { mode:'none',
  rationale:'Answering a people’s muster is an obligation of free warriors that needs no discovery. It grants no host, wage or command, and unit technology keeps its own effects.' };
