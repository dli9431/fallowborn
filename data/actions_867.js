/* Fallowborn — daily focuses and deeds for the 867 bookmark.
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
   authoring. Events these records queue go in data/events_actions_867.js.
   See docs/MODDING.md (Focus and deed variants). */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
(function () {
  /* Every selector names this date. The culture and faith families are the
     ones the 867 map holds. Latin Christian households keep the base
     records, so the Western serf and freeholder lists stay as they are. */
  function at(fields) { return Object.assign({ bookmarksAny:['867'] }, fields); }
  function cultures(list) { return at({ cultureAncestorsAny:list.slice() }); }
  function faiths(list) { return at({ faithAncestorsAny:list.slice() }); }
  const ENGLISH = ['english'];
  const NORSE = ['norse'];
  const GREEK = ['greek'];
  const GREEK_CAUCASIAN = ['greek', 'armenian', 'georgian'];
  const MIDDLE_EAST = ['arabic', 'andalusi', 'berber', 'persian', 'syriac', 'coptic'];
  const STEPPE = ['magyar', 'turkic', 'khazar'];
  const OLD_GODS = ['slavic_pagan', 'baltic_pagan'];
  const PAGANS = ['norse_pagan', 'slavic_pagan', 'baltic_pagan', 'tengri'];
  const EASTERN_CHURCHES = ['eastern', 'miaphysite', 'east_syriac'];
  const MARTIAL_NOTE = ' Can improve Martial over time; earns no focus income.';

  /* Variant work whose numbers differ from the base record's. A pagan
     ruler's rites have no bishop or head of faith to impress, so they win
     prestige instead of Standing. */
  function paganRites() {
    return [
      { kind:'resource', resource:'piety', base:3, terms:[{ kind:'trait', id:'prayerPiety' }] },
      { kind:'resource', resource:'prestige', base:2 }
    ];
  }
  function learnedPrayer() {
    return [
      { kind:'resource', resource:'piety', base:5, terms:[{ kind:'trait', id:'prayerPiety' }] },
      { kind:'training', chance:0.3, skill:'lea' }
    ];
  }

  FBDATA.datedActions['867'] = {
    focuses:[],
    deeds:[
      /* The veneration of icons was restored in 843; a household could again
         pay a painter for its own. */
      { id:'commission_icon', handler:'declarative_deed', label:'☦ Commission an icon',
        desc:'Pay a painter for an icon of your household’s saint, now that icons may again be honored in church and home.',
        order:8670, section:'faith', group:'faith', flow:'immediate', cooldownDays:180, spendsDay:true,
        visibility:{ bookmarksAny:['867'], faithAncestorsAny:['orthodox'], ageMin:16 },
        costs:{ gold:10 }, effects:{ piety:5, prestige:1 } }
    ],
    focusVariants:{
      /* Childhood. */
      study:[
        { id:'kuttab_867', selector:faiths(['muslim']), label:'📖 Learn at the kuttab',
          desc:'Learn your letters and recite the Qur’an at the neighborhood school.' },
        { id:'torah_study_867', selector:faiths(['jewish']), label:'📖 Learn Torah and your letters',
          desc:'Learn to read the Torah and the prayers from the community’s teacher.' },
        { id:'psalter_letters_867', selector:faiths(['orthodox']), label:'📖 Learn your letters from the psalms',
          desc:'Learn to read from the psalms, as the priest or your parents teach you.' },
        { id:'norse_lore_867', selector:cultures(NORSE), label:'📖 Learn the lore of your kin',
          desc:'Learn the law, the old poems and the deeds of your kin from those who remember them.' }
      ],
      /* Commoners' devotion and rest. */
      pray:[
        { id:'jewish_prayers_867', selector:faiths(['jewish']), label:'✡ Keep the prayers and the Sabbath',
          desc:'Say the daily prayers and keep the Sabbath with your household. (+piety)' },
        { id:'islamic_prayers_867', selector:faiths(['muslim']), label:'☪ Keep the five prayers',
          desc:'Pray at the appointed hours and join the Friday prayer at the mosque. (+piety)' },
        { id:'orthodox_icons_867', selector:faiths(['orthodox']), label:'☦ Pray before the icons',
          desc:'Light a lamp before the household’s icons, which may again be honored, and keep the feasts. (+piety)' },
        { id:'eastern_fasts_867', selector:faiths(EASTERN_CHURCHES), label:'✝ Keep the fasts and the hours',
          desc:'Keep the long fasts and the hours of prayer of your church. (+piety)' },
        { id:'zoroastrian_fire_867', selector:faiths(['zoroastrian']), label:'🔥 Pray before the fire',
          desc:'Say the prayers of the five watches of the day, facing the fire or the sun. (+piety)' },
        { id:'norse_offerings_867', selector:faiths(['norse_pagan']), label:'🔥 Make offerings to the gods',
          desc:'Make offerings to the gods and the spirits of the land, and keep the great feasts. (+piety)' },
        { id:'old_gods_867', selector:faiths(OLD_GODS), label:'🔥 Honor the old gods',
          desc:'Keep faith with the gods of your people through small offerings and the household’s rites. (+piety)' },
        { id:'tengri_offerings_867', selector:faiths(['tengri']), label:'🔥 Honor Tengri and the ancestors',
          desc:'Make offerings to Tengri, the sky, and to the spirits of your ancestors. (+piety)' }
      ],
      rest:[
        { id:'bathhouse_rest_867', selector:cultures(MIDDLE_EAST), label:'🛁 Rest and visit the baths',
          desc:'Recover your strength at home and in the steam of the public baths.' },
        { id:'longhouse_rest_867', selector:cultures(NORSE), label:'🔥 Rest by the long fire',
          desc:'Mend your gear, hear the old tales and recover your strength by the hearth.' }
      ],
      /* Commoners' work. */
      work_land:[
        { id:'steppe_herds_867', selector:cultures(STEPPE), label:'🐎 Tend the herds',
          desc:'Move your horses, cattle and sheep between the household’s pastures.', art:'herding' },
        { id:'irrigated_fields_867', selector:cultures(MIDDLE_EAST), label:'🌾 Tend your irrigated fields',
          desc:'Clear the channels, water the orchards and bring in the grain on land that is yours.', art:'irrigation' },
        { id:'norse_farmstead_867', selector:cultures(NORSE), label:'🌾 Work the farmstead',
          desc:'Barley, hay and the beasts in the byre, on land that is yours.' }
      ],
      market:[
        /* A monk or nun who goes to market sells the community's surplus. */
        { id:'cloister_market_867', selector:at({ rolesAny:['cloistered'] }), label:'⚖ Sell the house’s surplus',
          desc:'Take the community’s wool, wax and cheese to market and bring the silver home. (stewardship pays)' },
        { id:'suq_867', selector:cultures(MIDDLE_EAST), label:'⚖ Trade in the suq',
          desc:'Turn surplus into silver in the market, under the market inspector’s eye. (stewardship pays)' }
      ],
      militia:[
        /* Steppe households ride and shoot from childhood. */
        { id:'steppe_archery_867', selector:cultures(STEPPE), label:'🏹 Practice archery from the saddle',
          desc:'Ride and shoot with the young men of your clan.' + MARTIAL_NOTE,
          routine:[{ kind:'training', chance:0.7, skill:'mar' }] },
        { id:'islamic_archery_867', selector:faiths(['muslim']), label:'🏹 Practice with the bow',
          desc:'Practice archery, as the faithful are urged to do.' + MARTIAL_NOTE },
        { id:'theme_levy_867', selector:cultures(GREEK), label:'🛡 Drill with the theme',
          desc:'Drill with the soldiers of your theme, the province’s own army.' + MARTIAL_NOTE },
        { id:'norse_levy_867', selector:cultures(NORSE), label:'🛡 Practice with spear and shield',
          desc:'Practice with spear, shield and bow with the men of your district.' + MARTIAL_NOTE }
      ],
      /* Gentry. */
      manage_manor:[
        { id:'middle_east_estates_867', selector:cultures(MIDDLE_EAST), label:'🏡 Oversee your estates',
          desc:'Rents, tenants, water rights and the land tax.' },
        { id:'greek_estate_867', selector:cultures(GREEK_CAUCASIAN), label:'🏡 Oversee the estate',
          desc:'Rents, tenants and the tax assessor’s visits.' },
        { id:'norse_great_farm_867', selector:cultures(NORSE), label:'🏡 Run the great farm',
          desc:'Tenants, thralls, herds and the storehouse.' }
      ],
      serve_lord:[
        { id:'majlis_867', selector:faiths(['muslim']), label:'🤝 Attend your lord’s majlis',
          desc:'Sit in your lord’s audiences. Be seen, be useful, be remembered.' }
      ],
      gentry_devotion:[
        { id:'islamic_household_867', selector:faiths(['muslim']), icon:'☪' },
        { id:'jewish_household_867', selector:faiths(['jewish']), icon:'✡' },
        { id:'orthodox_household_867', selector:faiths(['orthodox']), icon:'☦' },
        { id:'pagan_household_867', selector:faiths(PAGANS), label:'🔥 Lead the household’s offerings',
          desc:'Lead your household’s offerings to the gods and stand beside your lord at the great feasts. (+piety, +Standing with your lord or patron)' }
      ],
      gentry_hunt:[
        { id:'steppe_hunt_867', selector:cultures(STEPPE), label:'🏹 Hunt from the saddle',
          desc:'Ride after deer and wolves with your bow strung. (+health, +prestige, +Martial over time)' },
        { id:'falconry_867', selector:cultures(MIDDLE_EAST), label:'🦅 Hunt with falcon and hound',
          desc:'Ride out with your falcons and salukis after hare and gazelle. (+health, +prestige, +Martial over time)' }
      ],
      train_arms:[
        { id:'steppe_arms_867', selector:cultures(STEPPE), label:'🏹 Train at mounted archery',
          desc:'Practice shooting from the saddle at the gallop, ahead and behind.' },
        { id:'shield_wall_867', selector:cultures(ENGLISH), label:'🛡 Train for the shield wall',
          desc:'Practice with spear, sword and shield until you can hold your place in the line.' },
        { id:'norse_arms_867', selector:cultures(NORSE), label:'🪓 Train with axe and shield',
          desc:'Practice with axe, sword and shield among your sworn men.' },
        { id:'greek_arms_867', selector:cultures(GREEK_CAUCASIAN), label:'🐎 Train with lance and bow',
          desc:'Practice riding, the lance and the bow, as the military manuals teach.' },
        { id:'middle_east_arms_867', selector:cultures(MIDDLE_EAST), label:'🐎 Train in horsemanship and arms',
          desc:'Practice riding, the lance, the sword and the bow.' }
      ],
      /* Landed rulers. */
      govern:[
        { id:'steppe_council_867', selector:cultures(STEPPE), label:'⛺ Take counsel with the clan chiefs',
          desc:'Receive the clans’ tribute, settle their quarrels over pasture and keep their chiefs loyal. (+revenue, +standing)' },
        { id:'norse_thing_867', selector:cultures(NORSE), label:'🏛 Preside at the thing',
          desc:'Hear suits at the assembly of free men, collect your dues and keep the peace. (+revenue, +standing)' },
        { id:'diwan_867', selector:faiths(['muslim']), label:'🏛 Hold audience and audit the diwan',
          desc:'Hear petitions and grievances, check the tax office’s accounts and keep the roads safe. (+revenue, +standing)' },
        { id:'greek_officials_867', selector:cultures(GREEK), label:'🏛 Audit the officials and hear petitions',
          desc:'Go over the tax registers with your officials and hear your people’s petitions. (+revenue, +standing)' }
      ],
      ruler_devotion:[
        { id:'norse_blot_867', selector:faiths(['norse_pagan']), label:'🔥 Lead the blót',
          desc:'Lead the sacrifice and the feast that follows, so the gods and your people see you keep the old ways. (+piety, +prestige)',
          routine:paganRites() },
        { id:'pagan_sacrifices_867', selector:faiths(['slavic_pagan', 'baltic_pagan', 'tengri']), label:'🔥 Lead the sacrifices',
          desc:'Lead your people’s sacrifices and feasts, as their ruler should. (+piety, +prestige)',
          routine:paganRites() },
        { id:'friday_prayer_867', selector:faiths(['muslim']), label:'☪ Attend the Friday prayer in state',
          desc:'Go to the Friday prayer in state and endow the great mosque. The head of your faith takes note. (+piety, +prestige, +Standing)' },
        { id:'orthodox_processions_867', selector:faiths(['orthodox']), label:'☦ Walk in the feast-day processions',
          desc:'Walk in the great processions on the feast days and endow the churches. Your bishop takes note. (+piety, +prestige, +Standing)' },
        { id:'jewish_festivals_867', selector:faiths(['jewish']), label:'✡ Keep the festivals in state',
          desc:'Keep the Sabbath and the festivals in state, and support the synagogue and its scholars. (+piety, +prestige)',
          routine:[
            { kind:'resource', resource:'piety', base:4, terms:[{ kind:'trait', id:'prayerPiety' }] },
            { kind:'resource', resource:'prestige', base:1 }
          ] }
      ],
      ruler_hunt:[
        /* The steppe ring hunt was a drill for war as much as a hunt. */
        { id:'ring_hunt_867', selector:cultures(STEPPE), label:'🏹 Lead a ring hunt',
          desc:'Your riders close a great ring around the game, as a host closes on an enemy. (+health, +prestige, +Martial over time)',
          routine:[
            { kind:'health', amount:0.012 },
            { kind:'resource', resource:'prestige', base:1 },
            { kind:'training', chance:0.3, skill:'mar' }
          ] },
        { id:'norse_hunt_867', selector:cultures(NORSE), label:'🦅 Hunt with your sworn men',
          desc:'Ride out after deer and boar with the men sworn to you. (+health, +prestige, +Martial over time)' },
        { id:'court_falconry_867', selector:cultures(MIDDLE_EAST), label:'🦅 Hunt with falcons and hounds',
          desc:'Lead the court out with falcons and salukis after gazelle and hare. (+health, +prestige, +Martial over time)' }
      ],
      patronize:[
        { id:'skalds_867', selector:cultures(NORSE), label:'📜 Reward skalds and learned men' },
        { id:'scholars_poets_867', selector:faiths(['muslim']), label:'📜 Patronize scholars and poets' }
      ],
      /* Clergy and religious houses. */
      clergy_devotion:[
        { id:'islamic_learning_867', selector:faiths(['muslim']), label:'☪ Keep the prayers and study the law',
          desc:'Pray at the appointed hours and study the Qur’an and the law. (+piety, +Learning over time)',
          routine:learnedPrayer() },
        { id:'jewish_learning_867', selector:faiths(['jewish']), label:'✡ Keep the prayers and study Torah',
          desc:'Pray at the appointed times and study the Torah and its commentaries. (+piety, +Learning over time)',
          routine:learnedPrayer() }
      ],
      serve_church:[
        { id:'islamic_service_867', selector:faiths(['muslim']), icon:'☪' },
        { id:'jewish_service_867', selector:faiths(['jewish']), icon:'✡' }
      ]
    },
    deedVariants:{
      give_alms:[
        { id:'sadaqa_867', selector:faiths(['muslim']), label:'☪ Give sadaqa' },
        { id:'tzedakah_867', selector:faiths(['jewish']), label:'✡ Give tzedakah' }
      ]
    },
    focusRoutines:{},
    deedRoutines:{},
    deedEvents:{}
  };

  FBDATA.techImpactReviews.features.icon_commission = { mode:'none',
    rationale:'Paying a painter for a household icon is an act of devotion and patronage. No discovery grants or blocks it.' };
})();
