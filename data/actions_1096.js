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
   See docs/MODDING.md (Focus and deed variants).

   1096: the year the armed pilgrimage to Jerusalem set out. Every variant
   here names the 1096 bookmark, so no other date's lists change. The culture
   families are the crusading Latin West, the Byzantine court, the Seljuk and
   other Turkic lords and their guards, the Fatimid and Arab lands, Armenian
   lords, Italian trading cities and the Jewish communities. Each variant keeps
   the work and the numbers of the record it varies; only the wording differs.
   Merchant council work is the one new focus, shared with 1204. */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['1096'] = {
  focuses:[
    /* The council work of an Italian trading city: merchants who meet to
       settle disputes, assess dues and speak for the trade. Offered to an
       Italian merchant household at 1096 and 1204. */
    { id:'merchant_council', handler:'declarative_focus', label:'⚖ Sit on the merchants’ council', order:10961,
      desc:'Meet with the leading merchants of your city to settle disputes, assess dues and speak for the trade before its rulers. (+prestige, +county support, +Diplomacy over time)',
      contexts:['home'], art:'hall',
      visibility:{ bookmarksAny:['1096', '1204'], culturesAny:['italian'], careerRoles:['trading'],
        notStation:'isLanded', rolesNone:['following_leader', 'landless_rank_holder'] } }
  ],
  deeds:[],
  focusVariants:{
    /* Byzantine and Islamic rule. */
    govern:[
      { id:'logothetes_1096', selector:{ bookmarksAny:['1096'], culturesAny:['greek'] },
        label:'📜 Hear the logothetes’ reports',
        desc:'Ledgers, petitions and judgments, worked through the old Roman offices of state. (+revenue, +standing)' },
      { id:'diwan_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['muslim'] },
        label:'📜 Sit in the diwan',
        desc:'Hear petitions, your vizier’s accounts and the emirs who hold your land grants. (+revenue, +standing)' }
    ],
    ruler_devotion:[
      { id:'armenian_monasteries_1096', selector:{ bookmarksAny:['1096'], culturesAny:['armenian'] },
        label:'⛪ Endow the monasteries’ prayers',
        desc:'Endow prayers and feasts at the great monasteries of your lands and keep the holy days in state. The head of your faith or your local bishop takes note. (+piety, +prestige, +Standing)' },
      { id:'imperial_liturgy_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['orthodox'] },
        label:'☦ Stand in state at the liturgy',
        desc:'Process with the court on the great feasts and stand in state at the liturgy in the {term:temple}. The head of your faith or your local bishop takes note. (+piety, +prestige, +Standing)' },
      { id:'friday_prayer_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['muslim'] },
        label:'🕌 Ride to the Friday prayer',
        desc:'Ride in state to the Friday prayer at the {term:temple} and endow its preachers and readers. The head of your faith takes note. (+piety, +prestige, +Standing)' }
    ],
    ruler_hunt:[
      { id:'archontes_hunt_1096', selector:{ bookmarksAny:['1096'], culturesAny:['greek'] },
        label:'🦅 Hunt with the archontes',
        desc:'Ride out with hawks and hounds beside the great men of the court. (+health, +prestige, +Martial over time)' },
      { id:'steppe_hunt_1096', selector:{ bookmarksAny:['1096'], culturesAny:['turkic'] },
        label:'🏹 Hunt with bow and falcon',
        desc:'Ride out with your guard, bows and falcons, and keep the skills of the steppe sharp. (+health, +prestige, +Martial over time)' }
    ],
    /* Gentry: icons in a Greek household; the call to the cross in a Latin one. */
    gentry_devotion:[
      { id:'icon_prayers_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['orthodox'] },
        label:'☦ Lead prayers before the icons',
        desc:'Keep your household at prayer before its icons and stand beside your lord at the {term:temple}. (+piety, +Standing with your lord or patron)' },
      { id:'cross_vow_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['catholic'] },
        label:'✝ Weigh the vow of the cross',
        desc:'Lead your household’s prayers and hear the preachers calling knights to the armed pilgrimage to Jerusalem. Your lord or patron marks your zeal. (+piety, +Standing with your lord or patron)' }
    ],
    /* Prelates who hold lands keep castellans and garrisons. */
    train_arms:[
      { id:'church_castles_1096', selector:{ bookmarksAny:['1096'], rolesAny:['church_office'], faithAncestorsAny:['catholic'] },
        label:'🏰 Inspect the Church’s castles',
        desc:'Ride out to the castellans and garrisons who hold the Church’s lands, and see that they keep faith with you. (+Martial over time)' }
    ],
    /* Commoners. */
    rest:[
      { id:'sabbath_rest_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['jewish'] },
        label:'🕯 Keep the Sabbath’s rest',
        desc:'Rest from work on the Sabbath and the festivals, and let your strength slowly return.' }
    ],
    market:[
      { id:'cellarer_1096', selector:{ bookmarksAny:['1096'], rolesAny:['cloistered'] },
        label:'🧺 Sell the house’s surplus',
        desc:'Take your community’s wool, wine and wax to market for the cellarer. (stewardship pays)' },
      { id:'suq_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['muslim'] },
        label:'⚖ Bargain in the suq',
        desc:'Turn surplus into silver under the eye of the market inspector. (stewardship pays)' }
    ],
    work_land:[
      { id:'watered_fields_1096', selector:{ bookmarksAny:['1096'], culturesAny:['arabic', 'berber', 'coptic', 'syriac'] },
        label:'🌾 Water and work your fields',
        desc:'Clear the channels, water your fields and gardens and bring in the harvest. Your own soil, your own sweat.' }
    ],
    craft_work:[
      { id:'guild_rules_1096', selector:{ bookmarksAny:['1096'], culturesAny:['greek'] },
        label:'🔨 Work by the guild’s rules',
        desc:'Ply your craft by the rules and prices your guild keeps. Steady hands, steady coin.' }
    ],
    trade_run:[
      { id:'sea_ventures_1096', selector:{ bookmarksAny:['1096'], culturesAny:['italian'] },
        label:'⛵ Send goods by sea',
        desc:'Stake goods and coin with partners sailing for distant ports. Buy low here, sell high there.' }
    ],
    /* Turkic guards bought for a ruler’s household. */
    drill:[
      { id:'bow_and_horse_1096', selector:{ bookmarksAny:['1096'], culturesAny:['turkic'] },
        label:'🏹 Train with bow and horse',
        desc:'The masters of the barracks drill you in mounted archery, the lance and the sword.' }
    ],
    stand_guard:[
      { id:'citadel_watch_1096', selector:{ bookmarksAny:['1096'], culturesAny:['turkic'] },
        label:'🏰 Keep watch at the citadel',
        desc:'Guard the gates and the palace for your master. Dull, cold, and paid.' }
    ]
  },
  deedVariants:{
    /* Latin Christians answered the great holy war of 1096 by taking the cross. */
    join_great_holy_war:[
      { id:'take_cross_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['catholic'] },
        label:'✝ Take the cross…' }
    ],
    /* A Muslim ruler hears complaints against officials and the powerful. */
    hold_court:[
      { id:'grievances_1096', selector:{ bookmarksAny:['1096'], faithAncestorsAny:['muslim'] },
        label:'⚖ Sit for the court of grievances',
        desc:'Hear complaints against your officials and the powerful, and right the wrongs done in your name.' }
    ]
  },
  focusRoutines:{
    merchant_council:[
      { kind:'resource', resource:'prestige', base:2 },
      { kind:'countySupport', amount:1 },
      { kind:'training', chance:0.35, skill:'dip' }
    ]
  },
  deedRoutines:{},
  deedEvents:{}
};

FBDATA.techImpactReviews.features.merchant_council = { mode:'none',
  rationale:'Merchants met to settle disputes, assess dues and speak for their trade long before this span. The council work of a trading city depends on its merchant households and their standing, not on a discovery.' };
