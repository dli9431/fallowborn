/* Fallowborn — daily focuses and deeds for the 1241 bookmark.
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
   authoring. Events these records queue go in data/events_actions_1241.js.
   See docs/MODDING.md (Focus and deed variants).

   The 1241 world words the same daily work for the peoples it holds: the
   Mongol western command, whose leader keeps the rites of Eternal Heaven;
   the baptized Cumans sheltering in Hungary; Turkic recruits of the Ayyubid
   guards; the Rus after the Mongol burnings; the Magyar crown and its holy
   kings; Silesia and Poland settling villages under German law; the land
   peace of the Empire; and the religious houses. Every selector and the new
   focus name the 1241 bookmark, so nothing here reaches another date.
   Culture and faith selectors name ancestors defined at boot (turkic, rus,
   magyar, slavic, german; tengri, christian, catholic), since the Mongol
   culture itself loads only with the 1241 world. */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['1241'] = {
  focuses:[
    /* A baptized khan whose people a Christian king took in keeps their
       shelter by pleading their loyalty at the court of the land they camp
       in. A leader of a following without it keeps the command focuses. */
    { id:'plead_at_court', handler:'declarative_focus', label:'🕊 Plead your people’s cause at court', order:12401,
      desc:'Wait on the court that shelters your people, renew the oaths of faith and service they swore when they were taken in and answer those who call them spies. +{standing} Standing with {recipient} per season, with a chance to train Diplomacy.',
      contexts:['home'], art:'court',
      visibility:{ bookmarksAny:['1241'], rolesAny:['following_leader'], cultureAncestorsAny:['turkic'],
        faithAncestorsAny:['christian'] } }
  ],
  deeds:[],
  focusVariants:{
    /* Leaders of a following: the Mongol command (a steppe leader of the old
       faith) and the baptized Cuman khan. */
    leader_devotion:[
      { id:'steppe_heaven_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['following_leader'], faithAncestorsAny:['tengri'] },
        label:'🌌 Honor Eternal Heaven',
        desc:'Pour mare’s milk to Eternal Heaven and the spirits of the land, and let the shamans read the burned shoulder blades before the camp, so every rider sees whose fortune its leader keeps. (+piety, +prestige)' },
      { id:'cuman_baptism_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['following_leader'], cultureAncestorsAny:['turkic'],
          faithAncestorsAny:['christian'] },
        label:'✝ Keep your baptism before the court',
        desc:'Hear Mass with your household where the court and your own people can see it, so none can say your people took the faith only for shelter. (+piety, +prestige)' }
    ],
    camp_rest:[
      { id:'steppe_ordu_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['following_leader'], faithAncestorsAny:['tengri'] },
        label:'⛺ Rest in the ordu',
        desc:'Rest among the tents of your ordu while the herds graze, the remounts recover and the riders mend their gear. (+health, +member support where your following keeps it)' }
    ],
    lead_host:[
      { id:'steppe_tumens_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['following_leader'], faithAncestorsAny:['tengri'] },
        label:'🚩 Lead the tümens' }
    ],

    /* A Turkic recruit bought for an Ayyubid guard trains as a horse archer. */
    drill:[
      { id:'turkic_horse_archery_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['bound'], cultureAncestorsAny:['turkic'] },
        label:'🏇 Train at horse and bow',
        desc:'Ride, shoot from the saddle and handle the lance on the training ground until your officers count you a horseman.' }
    ],

    /* Landed rulers: the Rus rebuild after the Mongol burnings, Silesia and
       Poland settle villages under German law, and the Empire keeps the land
       peace sworn at Mainz. */
    govern:[
      { id:'rus_rebuilding_1241',
        selector:{ bookmarksAny:['1241'], yearMax:1250, cultureAncestorsAny:['rus'] },
        label:'🏛 Rebuild the burned land',
        desc:'Call back the people who fled the Mongols, rebuild the churches and walls they burned and set your stewards to gather what the land can pay. (+revenue, +standing)' },
      { id:'german_law_settlement_1241',
        selector:{ bookmarksAny:['1241'], cultureAncestorsAny:['slavic'], faithAncestorsAny:['catholic'] },
        label:'🏛 Settle villages under German law',
        desc:'Grant land to locators who bring in settlers and found villages and towns under German law, owing fixed rents in coin and grain. (+revenue, +standing)' },
      { id:'imperial_land_peace_1241',
        selector:{ bookmarksAny:['1241'], cultureAncestorsAny:['german'] },
        label:'🏛 Keep the land peace',
        desc:'Sit in judgment, punish feuds and robbery on the roads and hold your vassals to the peace sworn at Mainz. (+revenue, +standing)' }
    ],
    ruler_devotion:[
      { id:'magyar_holy_kings_1241',
        selector:{ bookmarksAny:['1241'], cultureAncestorsAny:['magyar'], faithAncestorsAny:['catholic'] },
        label:'👑 Honor the holy kings',
        desc:'Keep the feasts of Saint Stephen and Saint Ladislaus in state and endow prayers at their shrines. The head of your faith or your local bishop takes note. (+piety, +prestige, +Standing)' }
    ],

    /* Arms and service: a prelate rides with his church's knights; a Rus
       noble trains with the druzhina and attends the prince's court. */
    train_arms:[
      { id:'prelate_knights_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['secular_clergy', 'church_office'] },
        label:'⚔ Ride out with your church’s knights',
        desc:'Ride and train with the knights who hold fiefs of your church, so they follow you when its lands must be defended.' },
      { id:'rus_druzhina_1241',
        selector:{ bookmarksAny:['1241'], cultureAncestorsAny:['rus'] },
        label:'⚔ Train with the druzhina',
        desc:'Ride and spar with the armed retinue that lives at your table and follows you to war.' }
    ],
    serve_lord:[
      { id:'rus_prince_court_1241',
        selector:{ bookmarksAny:['1241'], cultureAncestorsAny:['rus'] },
        label:'🤝 Attend the prince’s court',
        desc:'Sit at the prince’s table and in his council among the boyars. Be seen, be useful, be remembered.' }
    ],

    /* Religious houses sell their own produce and keep their own stores. */
    market:[
      { id:'house_produce_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['cloistered'] },
        label:'🐑 Sell the house’s wool at market',
        desc:'Take the house’s wool, cheese and spare grain to market and bargain with the merchants. (stewardship pays)' }
    ],
    keep_house:[
      { id:'convent_stores_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['cloistered'] },
        label:'🧶 Keep the convent’s stores',
        desc:'Oversee the cellar, the granary and the sisters’ work to earn coin for the house. Higher Stewardship increases income. Can improve Stewardship or Diplomacy over time.' }
    ],

    /* Townspeople of the Rus muster with the town militia, and Hungarian
       households pray while the Mongols are in the kingdom. */
    militia:[
      { id:'rus_town_thousand_1241',
        selector:{ bookmarksAny:['1241'], cultureAncestorsAny:['rus'] },
        label:'🛡 Muster with the town’s thousand',
        desc:'Practice with spear and axe in the militia the town’s thousand-man calls out. Can improve Martial over time; earns no focus income.' }
    ],
    pray:[
      { id:'magyar_deliverance_1241',
        selector:{ bookmarksAny:['1241'], yearMax:1242, cultureAncestorsAny:['magyar'] },
        label:'🙏 Pray for deliverance',
        desc:'Pray with your neighbors for deliverance while the Mongols ride through the kingdom. (+piety)' }
    ]
  },
  deedVariants:{
    /* A leader of the old steppe faith asks the shamans, not a priest. */
    seek_blessing:[
      { id:'steppe_shamans_1241',
        selector:{ bookmarksAny:['1241'], rolesAny:['following_leader'], faithAncestorsAny:['tengri'] },
        label:'🔥 Consult the shamans',
        desc:'Bring an offering to the shamans and ask them to read the will of Eternal Heaven.',
        event:'steppe_shamans_1241' }
    ]
  },
  focusRoutines:{
    /* Standing with the liege, or else the lord of the land the player camps
       in, then Diplomacy training. Nobody is created. */
    plead_at_court:[
      { kind:'standing', role:'liegeOrLord', create:false, amount:5 },
      { kind:'training', chance:0.4, skill:'dip' }
    ]
  },
  deedRoutines:{},
  deedEvents:{}
};

FBDATA.techImpactReviews.features.plead_at_court = { mode:'none',
  rationale:'A khan whose people a Christian king took in keeps their shelter by attending that court and renewing the oaths of faith and service. It depends on the people sheltered and the court that shelters them, and no discovery grants or blocks it.' };
FBDATA.techImpactReviews.features.period_1241_action_variants = { mode:'none',
  rationale:'The 1241 world words the same daily work and deeds for its peoples: the Mongol command’s rites, camp and shamans, Cuman converts, Turkic guard recruits, the Rus princes and towns, the Hungarian holy kings, settlement under German law, the land peace of the Empire and the religious houses. Who may do the work and what it pays are unchanged, and no discovery opens or closes any of it.' };
