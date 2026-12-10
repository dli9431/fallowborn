/* Fallowborn — daily focuses and deeds for the 800 bookmark.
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
   authoring. Events these records queue go in data/events_actions_800.js.
   See docs/MODDING.md (Focus and deed variants).

   Winter 800: Charlemagne's empire and its sub-kingdoms, the Abbasid
   caliphate of Harun al-Rashid, the Umayyad emirate of Cordoba, Irene's
   Byzantium and the English kingdoms. Every record and variant names bookmark
   800, so it applies to campaigns begun at this date. Culture families are
   read through base culture ids and their descendants: frankish, german,
   occitan and lombard for the Carolingian lands; arabic, berber, andalusi,
   syriac and coptic for the lands of the caliphate and the emirate; persian
   (with Chorasmian); greek; english and gaelic; turkic, khazar and magyar for
   the steppe; slavic. Islamic institutions (the jund, the ribat, the diwan,
   the Friday prayer) follow the household's faith. Devotion words that change
   only by faith come from faith text, so Keep the faith keeps its own
   wording. */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['800'] = {
  focuses:[
    /* A copyist works for paying customers before, and alongside, a
       scholar's license. Offered to every scholar household at this date and
       taken up when the scholar's own work is not yet open to it. */
    { id:'copy_commissions', handler:'declarative_focus', capability:'fallback_focus', fallbackScore:100,
      label:'✒ Take copying orders', order:8001,
      desc:'Copy and check texts for paying customers, a quire at a time. This work needs no scholar’s license. (+gold, +Learning over time)',
      contexts:['home'], vocational:'scholar', art:'writing',
      visibility:{ bookmarksAny:['800'], professions:['scholar'], notStation:'isLanded',
        rolesNone:['following_leader', 'landless_rank_holder'] },
      variants:[
        { id:'book_market_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['arabic', 'persian', 'syriac', 'andalusi', 'berber', 'coptic'] },
          label:'✒ Copy for the booksellers',
          desc:'Copy and check texts on the new paper for the stationers of the book market, a quire at a time. This work needs no scholar’s license. (+gold, +Learning over time)' }
      ] },
    /* A Carolingian count rides a circuit as the emperor's envoy instead of
       governing his own county: Standing at court for the revenue forgone. */
    { id:'missi_duties', handler:'declarative_focus', label:'📯 Ride as the emperor’s missus', order:8002,
      desc:'Ride your circuit as a royal envoy: hear complaints against counts and bishops, take oaths of fidelity and report to the palace. Your own county’s revenue waits. (+Standing with your {term:liege}, +prestige, +Diplomacy over time)',
      contexts:['home'], art:'govern',
      visibility:{ bookmarksAny:['800'], ageMin:16, sex:'m', tierMax:5, sovereign:false,
        rolesAny:['landed_ruler'], rolesNone:['church_office', 'following_leader'],
        cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] } }
  ],
  deeds:[
    /* Every free man of twelve and over swears fidelity to the emperor once. */
    { id:'oath_of_fidelity', handler:'declarative_deed', label:'🤝 Swear the oath of fidelity', order:8001,
      desc:'Swear before the count and the emperor’s envoys to be faithful to the emperor, as every free man of twelve and over is asked to do. You swear once.',
      section:'realm', group:'realm', flow:'immediate', cooldownDays:0, spendsDay:true,
      visibility:{ bookmarksAny:['800'], ageMin:12, sex:'m', tierMax:5, sovereign:false,
        rolesNone:['bound', 'following_leader'], flagsNone:['oath_of_fidelity_800'],
        cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] } }
  ],
  focusVariants:{
    /* Free and bound work. */
    work_land:[
      { id:'herds_800', selector:{ bookmarksAny:['800'], culturesAny:['turkic', 'khazar', 'magyar'] },
        label:'🐎 Tend the herds',
        desc:'Move the herds between pastures and keep the horses fit. A herder learns to ride and shoot. (+Martial over time)',
        art:'herding',
        routine:[
          { kind:'resource', resource:'gold', balanceRange:'freeWage', terms:[{ kind:'flag', id:'own_ox', amount:1 }] },
          { kind:'training', chance:0.25, skill:'mar' }
        ] },
      { id:'nile_flood_800', selector:{ bookmarksAny:['800'], culturesAny:['coptic'] },
        label:'🌾 Sow after the Nile flood',
        desc:'Plough and sow the land the flood has watered, and keep back what the land tax will take.',
        art:'irrigation' },
      { id:'qanat_fields_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['persian'] },
        label:'🌾 Work the qanat fields',
        desc:'Take your turn of water from the qanat and work your plot and orchard.',
        art:'irrigation' },
      { id:'watered_fields_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['arabic', 'berber', 'andalusi', 'syriac'] },
        label:'🌾 Work the watered fields',
        desc:'Take your turn of water from the canal or the well, then sow, weed and harvest your fields and orchards.',
        art:'irrigation' },
      { id:'mansus_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'🌾 Work your mansus',
        desc:'Your own soil, your own sweat: a free holding that owes its dues and its share of the host.' },
      { id:'hide_800', selector:{ bookmarksAny:['800'], culturesAny:['english'] },
        label:'🌾 Work your hide',
        desc:'Your own soil, your own sweat: the land of one free household, and its share of the king’s food rent.' },
      { id:'forest_fields_800', selector:{ bookmarksAny:['800'], culturesAny:['slavic'] },
        label:'🌾 Clear and sow the forest fields',
        desc:'Burn back the edge of the forest, sow the ash-fed ground and gather what the woods give.',
        art:'woodland' }
    ],
    militia:[
      { id:'frontier_volunteers_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['muslim'] },
        label:'🛡 Train with the frontier volunteers',
        desc:'Practice arms with the volunteers who go out to the ribats and the frontier. Can improve Martial over time; earns no focus income.' },
      { id:'host_summons_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'], rolesNone:['bound'] },
        label:'🛡 Ready yourself for the host',
        desc:'Practice arms for the emperor’s host. The capitularies call free men to serve by the land they hold. Can improve Martial over time; earns no focus income.' },
      { id:'fyrd_800', selector:{ bookmarksAny:['800'], culturesAny:['english'], rolesNone:['bound'] },
        label:'🛡 Train for the fyrd',
        desc:'Practice with spear and shield for the fyrd, the service a free man owes his king. Can improve Martial over time; earns no focus income.' },
      { id:'theme_muster_800', selector:{ bookmarksAny:['800'], culturesAny:['greek'], rolesNone:['bound'] },
        label:'🛡 Ready yourself for the theme’s muster',
        desc:'Keep your arms and kit ready for the muster of the theme’s soldiers. Can improve Martial over time; earns no focus income.' }
    ],
    market:[
      { id:'bazaar_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['persian'] },
        label:'⚖ Trade in the bazaar',
        desc:'Turn surplus into silver among the stalls of the bazaar. (stewardship pays)' },
      { id:'suq_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['arabic', 'berber', 'andalusi', 'syriac', 'coptic'] },
        label:'⚖ Trade in the suq',
        desc:'Turn surplus into silver among the stalls of the suq. (stewardship pays)' }
    ],
    craft_work:[
      { id:'market_workshop_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['arabic', 'berber', 'andalusi', 'syriac', 'coptic', 'persian'] },
        label:'🔨 Work in the craftsmen’s market',
        desc:'Steady hands, steady coin, at a bench among the others of your trade in the market streets.' }
    ],
    drill:[
      { id:'jund_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['muslim'] },
        label:'⚔ Drill with the jund',
        desc:'Ride, shoot and wheel with your company. The diwan pays a stipend to the men on its rolls. (+gold, +Martial over time)',
        routine:[
          { kind:'resource', resource:'gold', base:1.5 },
          { kind:'training', chance:0.7, skill:'mar' }
        ] },
      { id:'scara_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'⚔ Drill with the scara',
        desc:'Drill with the mounted companies the Frankish kings keep ready for war.' },
      { id:'bandon_800', selector:{ bookmarksAny:['800'], culturesAny:['greek'] },
        label:'⚔ Drill with your bandon',
        desc:'Drill with your company of the theme’s soldiers under its officers.' }
    ],
    stand_guard:[
      { id:'ribat_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['muslim'] },
        label:'🏰 Keep watch at a ribat',
        desc:'Stand watch at a fortified post on the coast or the frontier for your share of the stipend.' },
      { id:'kastron_800', selector:{ bookmarksAny:['800'], culturesAny:['greek'] },
        label:'🏰 Garrison the kastron',
        desc:'Keep watch on the walls of a fortified town against raiders. Dull, cold, and paid.' }
    ],
    /* Learned and church work. */
    keep_records:[
      { id:'diwan_registers_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['arabic', 'berber', 'andalusi', 'syriac', 'coptic', 'persian'] },
        label:'📜 Keep the diwan’s registers',
        desc:'Draft tax registers, pay rolls and petitions for the diwan. (Learning and Stewardship pay)' },
      { id:'charters_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'📜 Draft charters and capitularies',
        desc:'Draft charters, copies of the capitularies and judgments for the court and the counts. (Learning and Stewardship pay)' },
      { id:'tax_registers_800', selector:{ bookmarksAny:['800'], culturesAny:['greek'] },
        label:'📜 Keep the tax registers',
        desc:'Draft tax assessments, accounts and judgments for the imperial bureaus. (Learning and Stewardship pay)' }
    ],
    scholarly_work:[
      { id:'translation_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['arabic', 'persian', 'syriac'] },
        label:'📚 Translate and dispute',
        desc:'Translate, copy and argue over Greek, Persian and Syriac learning for paying patrons. (adds national research)' },
      { id:'correct_texts_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'📚 Correct and copy the old texts',
        desc:'Correct, copy and comment on old texts for the court’s scholars and the cathedral schools. (adds national research)' }
    ],
    copy_books:[
      { id:'minuscule_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'✒ Copy in the new minuscule',
        desc:'Copy corrected texts in the clear new hand the court’s scholars ask of every monastery. (+learning, +piety)' },
      { id:'gospel_books_800', selector:{ bookmarksAny:['800'], culturesAny:['english', 'gaelic'] },
        label:'✒ Copy and illuminate gospels',
        desc:'Copy the gospels in the island script and paint their great pages. (+learning, +piety)' }
    ],
    /* Gentry. */
    manage_manor:[
      { id:'dehqan_estate_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['persian'] },
        label:'🏡 Manage the dehqan’s estate',
        desc:'See to the villages in your care: their water, their harvest and the land tax you gather for the governor.' },
      { id:'villa_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'🏡 Manage the villa',
        desc:'Count the holdings, the dues and the labor services owed, as the estate survey sets them down.' }
    ],
    serve_lord:[
      { id:'majlis_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['muslim'] },
        label:'🤝 Attend your patron’s majlis',
        desc:'Sit in your patron’s audiences, carry his word and be remembered.' },
      { id:'vassal_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'🤝 Serve your lord as his vassal',
        desc:'Ride with your lord, sit at his court and give the service your commendation owes.' }
    ],
    courtly_graces:[
      { id:'palace_ceremonial_800', selector:{ bookmarksAny:['800'], culturesAny:['greek'] },
        label:'🕊 Keep the palace ceremonial' }
    ],
    /* Landed rulers. */
    govern:[
      { id:'diwans_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['muslim'] },
        label:'🏛 Govern through the diwans',
        desc:'Hear your vizier and the heads of the diwans on the land tax, the army rolls and the post, and sit to hear grievances. (+revenue, +standing)' },
      { id:'capitularies_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'🏛 Hold court by the capitularies',
        desc:'Hold court with its sworn judges, see the capitularies kept and settle what the missi report. (+revenue, +standing)' },
      { id:'registers_800', selector:{ bookmarksAny:['800'], culturesAny:['greek'] },
        label:'🏛 Keep the registers and hear petitions',
        desc:'Work through the tax registers with your officials, hear petitions and appeals, and see to the roads and walls. (+revenue, +standing)' },
      { id:'moot_800', selector:{ bookmarksAny:['800'], culturesAny:['english'] },
        label:'🏛 Hold the moot',
        desc:'Hear disputes at the moot with the leading men of the district, gather the king’s food rent and keep the peace. (+revenue, +standing)' }
    ],
    patronize:[
      { id:'translators_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['muslim'] },
        label:'📜 Fund translators and scholars' },
      { id:'schools_800', selector:{ bookmarksAny:['800'], cultureAncestorsAny:['frankish', 'german', 'occitan', 'lombard'] },
        label:'📜 Endow schools and scholars' }
    ],
    ruler_devotion:[
      { id:'friday_prayer_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['muslim'] },
        label:'🕌 Lead the Friday prayer',
        desc:'Lead the congregation at the Friday prayer and keep the pilgrimage season in state, so all can see you uphold the faith. (+piety, +prestige, +Standing)' }
    ]
  },
  deedVariants:{
    give_alms:[
      { id:'sadaqa_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['muslim'] },
        label:'🤲 Give sadaqa',
        desc:'Give freely to the poor and the wayfarer, beyond the alms the law requires.' },
      { id:'tzedakah_800', selector:{ bookmarksAny:['800'], faithAncestorsAny:['jewish'] },
        label:'🕯 Give tzedakah',
        desc:'Give to the poor of the community, as justice asks of every household.' }
    ]
  },
  focusRoutines:{
    copy_commissions:[
      { kind:'resource', resource:'gold', base:1.5, terms:[{ kind:'skill', id:'lea', divisor:6 }] },
      { kind:'training', chance:0.35, skill:'lea' }
    ],
    missi_duties:[
      { kind:'standing', role:'liege', create:false, amount:4 },
      { kind:'resource', resource:'prestige', base:2 },
      { kind:'training', chance:0.3, skill:'dip' }
    ]
  },
  deedRoutines:{
    oath_of_fidelity:{ effects:{ setFlag:'oath_of_fidelity_800', prestige:2, opinion:{ role:'lord', amt:10 } },
      message:{ key:'news.action.oath_of_fidelity', text:'🤝 You swore the oath of fidelity to the emperor.' } }
  },
  deedEvents:{}
};

/* Technology impact of the capabilities this date adds. */
FBDATA.techImpactReviews.features.period_800_copying_orders = { mode:'none',
  rationale:'Copying texts for pay is as old as writing. The scholar career keeps its own technology requirement, and paper only changes the material, not whether a copyist can take an order.' };
FBDATA.techImpactReviews.features.period_800_missi_duties = { mode:'none',
  rationale:'Riding a circuit as the ruler’s envoy is service at court and a personal tie to the liege. No discovery grants or blocks it.' };
FBDATA.techImpactReviews.features.period_800_oath_of_fidelity = { mode:'none',
  rationale:'An oath of fidelity is a public promise before witnesses. It needs no discovery and grants no office or land.' };
