/* Fallowborn — daily focuses and deeds for the 476 bookmark.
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
   authoring. Events these records queue go in data/events_actions_476.js.
   See docs/MODDING.md (Focus and deed variants). */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['476'] = {
  focuses:[],
  deeds:[],
  /* Courts of 451 to 493 whose rule or devotion is a different kind of work:
     a Roman civic court governing from the praetorium, a federate host
     settling its soldiers' claims, and a Persian court keeping the fire
     kindled for the reign and hunting in walled royal parks (the Sasanian
     regnal fires of the inscriptions and coins; the hunting reliefs of
     Taq-e Bostan). Labels and descriptions only: what each focus pays is
     unchanged. */
  focusVariants:{
    govern:[
      { id:'praetorium_476', selector:{ bookmarksAny:['451', '476', '493'], governmentFormsAny:['roman_civic'] },
        label:'🏛 Govern from the praetorium',
        desc:'Hear petitions, audit the tax rolls and keep the roads and walls in repair. (+revenue, +standing)' },
      { id:'federate_host_476', selector:{ bookmarksAny:['451', '476', '493'], governmentFormsAny:['federate_polity'] },
        label:'🏕 Govern the host and its lands',
        desc:'Settle the soldiers’ claims to land and pay, judge their quarrels and collect what the land owes the host. (+revenue, +standing)' }
    ],
    ruler_devotion:[
      { id:'regnal_fire_476', selector:{ bookmarksAny:['451', '476', '493'], cultureAncestorsAny:['persian'],
          faithAncestorsAny:['zoroastrian'] },
        label:'🔥 Tend the fire of your reign',
        desc:'Endow the fire kindled for your reign and keep the great feasts in state, where priests and nobles watch their ruler at prayer. (+piety, +prestige, +Standing)' }
    ],
    ruler_hunt:[
      { id:'royal_paradise_476', selector:{ bookmarksAny:['451', '476', '493'], cultureAncestorsAny:['persian'] },
        label:'🦁 Hunt in the royal paradise',
        desc:'Ride with the court into the walled hunting park after boar, deer and lion. (+health, +prestige, +Martial over time)' }
    ]
  },
  deedVariants:{},
  focusRoutines:{},
  deedRoutines:{},
  deedEvents:{}
};
