/* Fallowborn — daily focuses and deeds for the 711 bookmark.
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
   authoring. Events these records queue go in data/events_actions_711.js.
   See docs/MODDING.md (Focus and deed variants).

   Spring 711: the Umayyad caliphate from the Maghreb to Sind, the Gothic
   kingdom of Toledo, Francia under its mayors of the palace, the Lombard
   kingdom, the Byzantine themes and the English kingdoms. Every variant names
   bookmark 711, so it applies to campaigns begun at this date. Culture
   families are read through base culture ids and their descendants:
   arabic, berber, andalusi, syriac and coptic for the lands of the caliphate;
   persian (with Chorasmian and Sindhi); gothic and roman (with the
   Hispano-Roman and Gallo-Roman households); frankish and german (with the
   Alamans); lombard; greek; english; turkic, khazar and magyar for the
   steppe; slavic. Islamic institutions (the jund, the diwan, the Friday
   prayer) follow the household's faith. Devotion words that change only by
   faith come from faith text, so Keep the faith keeps its own wording. */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['711'] = {
  focuses:[],
  deeds:[],
  focusVariants:{
    /* Free and bound work. */
    work_land:[
      { id:'herds_711', selector:{ bookmarksAny:['711'], culturesAny:['turkic', 'khazar', 'magyar'] },
        label:'🐎 Tend the herds',
        desc:'Move the herds between pastures and keep the horses fit. A herder learns to ride and shoot. (+Martial over time)',
        art:'herding',
        routine:[
          { kind:'resource', resource:'gold', balanceRange:'freeWage', terms:[{ kind:'flag', id:'own_ox', amount:1 }] },
          { kind:'training', chance:0.25, skill:'mar' }
        ] },
      { id:'nile_flood_711', selector:{ bookmarksAny:['711'], culturesAny:['coptic'] },
        label:'🌾 Sow after the Nile flood',
        desc:'Plough and sow the land the flood has watered, and keep back what the land tax will take.',
        art:'irrigation' },
      { id:'qanat_fields_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['persian'] },
        label:'🌾 Work the qanat fields',
        desc:'Take your turn of water from the qanat and work your plot and orchard.',
        art:'irrigation' },
      { id:'watered_fields_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['arabic', 'berber', 'andalusi', 'syriac'] },
        label:'🌾 Work the watered fields',
        desc:'Take your turn of water from the canal or the well, then sow, weed and harvest your fields and orchards.',
        art:'irrigation' },
      { id:'hide_711', selector:{ bookmarksAny:['711'], culturesAny:['english'] },
        label:'🌾 Work your hide',
        desc:'Your own soil, your own sweat: the land of one free household, and its share of the king’s food rent.' },
      { id:'forest_fields_711', selector:{ bookmarksAny:['711'], culturesAny:['slavic'] },
        label:'🌾 Clear and sow the forest fields',
        desc:'Burn back the edge of the forest, sow the ash-fed ground and gather what the woods give.',
        art:'woodland' }
    ],
    militia:[
      { id:'frontier_volunteers_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['muslim'] },
        label:'🛡 Train with the frontier volunteers',
        desc:'Practice arms with the volunteers who go out to guard the frontier. Can improve Martial over time; earns no focus income.' },
      { id:'fyrd_711', selector:{ bookmarksAny:['711'], culturesAny:['english'], rolesNone:['bound'] },
        label:'🛡 Train for the fyrd',
        desc:'Practice with spear and shield for the fyrd, the service a free man owes his king. Can improve Martial over time; earns no focus income.' },
      { id:'march_field_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['frankish', 'german'], rolesNone:['bound'] },
        label:'🛡 Ready yourself for the March Field',
        desc:'Practice arms for the spring gathering of the Frankish host. Can improve Martial over time; earns no focus income.' },
      { id:'arimanni_711', selector:{ bookmarksAny:['711'], culturesAny:['lombard'], rolesNone:['bound'] },
        label:'🛡 Train with the arimanni',
        desc:'Practice arms with the free Lombard warriors who owe the king service. Can improve Martial over time; earns no focus income.' },
      { id:'theme_muster_711', selector:{ bookmarksAny:['711'], culturesAny:['greek'], rolesNone:['bound'] },
        label:'🛡 Ready yourself for the theme’s muster',
        desc:'Keep your arms and kit ready for the muster of the theme’s soldiers. Can improve Martial over time; earns no focus income.' },
      { id:'host_law_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['gothic', 'roman'] },
        label:'🛡 Answer the call to the host',
        desc:'Practice arms for the day the host is called. The law expects free men, and a share of those who depend on them, to come armed. Can improve Martial over time; earns no focus income.' }
    ],
    market:[
      { id:'bazaar_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['persian'] },
        label:'⚖ Trade in the bazaar',
        desc:'Turn surplus into silver among the stalls of the bazaar. (stewardship pays)' },
      { id:'suq_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['arabic', 'berber', 'andalusi', 'syriac', 'coptic'] },
        label:'⚖ Trade in the suq',
        desc:'Turn surplus into silver among the stalls of the suq. (stewardship pays)' }
    ],
    craft_work:[
      { id:'church_and_court_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['gothic', 'roman'] },
        label:'🔨 Work for church and court',
        desc:'Steady hands, steady coin. Bishops, churches and the great houses still buy fine metalwork, leather and cloth.' },
      { id:'market_workshop_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['arabic', 'berber', 'andalusi', 'syriac', 'coptic', 'persian'] },
        label:'🔨 Work in the craftsmen’s market',
        desc:'Steady hands, steady coin, at a bench among the others of your trade in the market streets.' }
    ],
    drill:[
      { id:'jund_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['muslim'] },
        label:'⚔ Drill with the jund',
        desc:'Ride, shoot and wheel with your company. The diwan pays a stipend to the men on its rolls. (+gold, +Martial over time)',
        routine:[
          { kind:'resource', resource:'gold', base:1.5 },
          { kind:'training', chance:0.7, skill:'mar' }
        ] },
      { id:'bandon_711', selector:{ bookmarksAny:['711'], culturesAny:['greek'] },
        label:'⚔ Drill with your bandon',
        desc:'Drill with your company of the theme’s soldiers under its officers.' }
    ],
    stand_guard:[
      { id:'frontier_watch_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['muslim'] },
        label:'🏰 Keep the frontier watch',
        desc:'Stand watch at a fort on the coast or the frontier for your share of the stipend.' },
      { id:'kastron_711', selector:{ bookmarksAny:['711'], culturesAny:['greek'] },
        label:'🏰 Garrison the kastron',
        desc:'Keep watch on the walls of a fortified town against raiders. Dull, cold, and paid.' }
    ],
    /* Learned and church work. */
    keep_records:[
      { id:'diwan_registers_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['arabic', 'berber', 'andalusi', 'syriac', 'coptic', 'persian'] },
        label:'📜 Keep the diwan’s registers',
        desc:'Draft tax registers, pay rolls and petitions for the diwan, now kept in Arabic. (Learning and Stewardship pay)' }
    ],
    copy_books:[
      { id:'gospel_books_711', selector:{ bookmarksAny:['711'], culturesAny:['english', 'gaelic'] },
        label:'✒ Copy and illuminate gospels',
        desc:'Copy the gospels in the island script and paint their great pages. (+learning, +piety)' }
    ],
    /* Gentry. */
    manage_manor:[
      { id:'dehqan_estate_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['persian'] },
        label:'🏡 Manage the dehqan’s estate',
        desc:'See to the villages in your care: their water, their harvest and the land tax you gather for the governor.' }
    ],
    serve_lord:[
      { id:'majlis_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['muslim'] },
        label:'🤝 Attend your patron’s majlis',
        desc:'Sit in your patron’s audiences, carry his word and be remembered.' },
      { id:'commendation_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['frankish', 'german'] },
        label:'🤝 Serve your lord as his vassal',
        desc:'Ride with your lord, sit at his court and give the service your commendation owes.' }
    ],
    /* Landed rulers. */
    govern:[
      { id:'diwan_rolls_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['muslim'] },
        label:'🏛 Keep the diwan’s rolls',
        desc:'Keep the rolls of soldiers and stipends, gather the tribute of the conquered and judge disputes in the caliph’s name. (+revenue, +standing)' },
      { id:'book_of_judgments_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['gothic'] },
        label:'🏛 Judge by the Book of Judgments',
        desc:'Hear cases by the Liber Iudiciorum, one law for Goth and Roman alike, and see that what is owed is gathered. (+revenue, +standing)' },
      { id:'mallus_711', selector:{ bookmarksAny:['711'], cultureAncestorsAny:['frankish', 'german'] },
        label:'🏛 Preside at the mallus',
        desc:'Hold the local court with the men who find the law, collect the dues of the fisc and keep the peace. (+revenue, +standing)' },
      { id:'rothari_edict_711', selector:{ bookmarksAny:['711'], culturesAny:['lombard'] },
        label:'🏛 Judge by Rothari’s Edict',
        desc:'Hear cases by the Edict of Rothari and the laws of later kings, while your gastalds gather the royal dues. (+revenue, +standing)' },
      { id:'registers_711', selector:{ bookmarksAny:['711'], culturesAny:['greek'] },
        label:'🏛 Keep the registers and hear petitions',
        desc:'Work through the tax registers with your officials, hear petitions and appeals, and see to the roads and walls. (+revenue, +standing)' },
      { id:'moot_711', selector:{ bookmarksAny:['711'], culturesAny:['english'] },
        label:'🏛 Hold the moot',
        desc:'Hear disputes at the moot with the leading men of the district, gather the king’s food rent and keep the peace. (+revenue, +standing)' }
    ],
    patronize:[
      { id:'reciters_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['muslim'] },
        label:'📜 Support reciters and scholars' }
    ],
    ruler_devotion:[
      { id:'friday_prayer_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['muslim'] },
        label:'🕌 Lead the Friday prayer',
        desc:'Lead the congregation at the Friday prayer and have the sermon given in the caliph’s name, so all can see whose cause you serve. (+piety, +prestige, +Standing)' }
    ]
  },
  deedVariants:{
    give_alms:[
      { id:'sadaqa_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['muslim'] },
        label:'🤲 Give sadaqa',
        desc:'Give freely to the poor and the wayfarer, beyond the alms the law requires.' },
      { id:'tzedakah_711', selector:{ bookmarksAny:['711'], faithAncestorsAny:['jewish'] },
        label:'🕯 Give tzedakah',
        desc:'Give to the poor of the community, as justice asks of every household.' }
    ]
  },
  focusRoutines:{},
  deedRoutines:{},
  deedEvents:{}
};
