/* Fallowborn — daily focuses and deeds for the 493 bookmark.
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
   authoring. Events these records queue go in data/events_actions_493.js.
   See docs/MODDING.md (Focus and deed variants). */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['493'] = {
  focuses:[],
  deeds:[],
  /* A Frankish king of 476 and 493 rules on the move: he travels the round of
     royal estates, lives on what each renders and judges as he goes. Label
     and description only: what Govern the demesne pays is unchanged. */
  focusVariants:{
    govern:[
      { id:'royal_round_493', selector:{ bookmarksAny:['451', '476', '493'], cultureAncestorsAny:['frankish'],
          rolesAny:['landed_ruler'] },
        label:'👑 Ride the round of royal estates',
        desc:'Move from one royal estate to the next, live on what each renders, hear disputes and keep your warriors close. (+revenue, +standing)' }
    ]
  },
  deedVariants:{},
  focusRoutines:{},
  deedRoutines:{},
  deedEvents:{}
};
