/* Fallowborn — daily focuses and deeds for the 634 bookmark.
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
   authoring. Events these records queue go in data/events_actions_634.js.
   See docs/MODDING.md (Focus and deed variants).

   The seventh century. The late antique wording that Roman, Persian, Syriac,
   Arab, Coptic and other households share with 568 is in data/actions_568.js,
   which loads first, so its variants are tried before these. This file adds
   the early Muslim community (622 to 680), its households' common work and
   their share in equipping the campaigns, and the Roman court's hearings in
   the years of the Persian and Arab wars (610 to 680). Variants change
   wording, not numbers; the new focus and deed carry their own. */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['634'] = {
  focuses:[
    /* A household of the early community answers its common needs. */
    { id:'community_work_634', handler:'declarative_focus', label:'🤲 Work for the community', order:63410,
      desc:'Help dig and clean the wells, carry food to the poor and keep the night watch, as the community asks of every household. (+piety, +prestige, +County support, +Diplomacy over time)',
      contexts:['home'], art:'carrying',
      visibility:{ ageMin:16, yearMin:622, yearMax:680, faithAncestorsAny:['muslim'],
        rolesAny:['free_commoner'], rolesNone:['following_leader', 'landless_rank_holder'] } }
  ],
  deeds:[
    /* Families of the community fitted out their sons and neighbors for the
       campaigns of the conquest years. */
    { id:'campaign_supplies_634', handler:'declarative_deed', label:'🐪 Help equip the campaigns', order:63420,
      desc:'Give a camel, arms or provisions to a fighter setting out on campaign with the community’s armies.',
      section:'faith', group:'faith', flow:'immediate', cooldownDays:180, spendsDay:true,
      visibility:{ ageMin:16, yearMin:622, yearMax:661, faithAncestorsAny:['muslim'],
        flagsNone:['in_prison'], heldCaptive:false,
        rolesNone:['landed_ruler', 'following_leader', 'church_office'] },
      queueEvent:'campaign_supplies_634' }
  ],
  focusVariants:{
    pray:[
      { id:'community_prayer_634', selector:{ yearMin:622, yearMax:680, faithAncestorsAny:['muslim'] },
        label:'🕌 Pray with the community',
        desc:'Pray at the appointed times and join the Friday prayer with the whole community in the mosque. (+piety)' }
    ],
    gentry_devotion:[
      { id:'household_mosque_634', selector:{ yearMin:622, yearMax:680, faithAncestorsAny:['muslim'] },
        label:'🕌 Pray with your household and lord',
        desc:'Lead your household in prayer and pray beside your lord in the mosque on Fridays. (+piety, +Standing with your lord or patron)' }
    ],
    ruler_devotion:[
      { id:'lead_prayer_634', selector:{ yearMin:622, yearMax:680, faithAncestorsAny:['muslim'] },
        label:'🕌 Lead the community’s prayer',
        desc:'Lead the Friday prayer and speak to the community from the pulpit, as its leader should. (+piety, +prestige, +Standing)' }
    ],
    clergy_devotion:[
      { id:'recite_quran_634', selector:{ yearMin:622, yearMax:680, faithAncestorsAny:['muslim'] },
        label:'📖 Recite the Qur’an',
        desc:'Recite and learn the Qur’an with the reciters of the community and teach it to others. (+piety, +Learning over time)' }
    ],
    govern:[
      { id:'community_council_634', selector:{ yearMin:622, yearMax:680, faithAncestorsAny:['muslim'] },
        label:'🏛 Sit with the community',
        desc:'Hear disputes and petitions in the mosque, consult the community’s leading men and see the alms and the shares divided fairly. (+revenue, +standing)' }
    ],
    patronize:[
      { id:'reciters_learning_634', selector:{ yearMin:622, yearMax:680, faithAncestorsAny:['muslim'] },
        label:'📜 Support reciters and men of learning' }
    ]
  },
  deedVariants:{
    give_alms:[
      { id:'sadaqa_634', selector:{ yearMin:622, yearMax:680, faithAncestorsAny:['muslim'] },
        label:'🤲 Give sadaqa' }
    ],
    hold_court:[
      { id:'mosque_judgment_634', selector:{ yearMin:622, yearMax:680, faithAncestorsAny:['muslim'] },
        label:'⚖ Judge in the mosque', event:'mosque_judgment_634' },
      { id:'wartime_petitions_634', selector:{ yearMin:610, yearMax:680, cultureAncestorsAny:['greek'] },
        label:'⚖ Hear petitions', event:'wartime_petitions_634' }
    ]
  },
  focusRoutines:{
    community_work_634:[
      { kind:'resource', resource:'piety', base:2 },
      { kind:'resource', resource:'prestige', base:1 },
      { kind:'countySupport', amount:2 },
      { kind:'training', chance:0.3, skill:'dip' }
    ]
  },
  deedRoutines:{},
  deedEvents:{}
};

/* Neighborly work and fitting out a fighter need no discovery. */
FBDATA.techImpactReviews.features.community_work_634 = { mode:'none',
  rationale:'Households of the early Muslim community dug wells, fed the poor and kept watch for one another. Such common work needs no discovery.' };
FBDATA.techImpactReviews.features.campaign_supplies_634 = { mode:'none',
  rationale:'Fitting out a kinsman or neighbor for a campaign with a mount, arms or food needs no discovery.' };
