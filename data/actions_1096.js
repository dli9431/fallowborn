/* Fallowborn — daily focuses and deeds for the 1096 bookmark.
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
   authoring. Events these records queue go in data/events_actions_1096.js.
   See docs/MODDING.md (Focus and deed variants). */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['1096'] = {
  focuses:[],
  deeds:[],
  focusVariants:{},
  deedVariants:{},
  focusRoutines:{},
  deedRoutines:{},
  deedEvents:{}
};
