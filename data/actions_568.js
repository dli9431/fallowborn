/* Fallowborn — daily focuses and deeds for the 568 bookmark.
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
   authoring. Events these records queue go in data/events_actions_568.js.
   See docs/MODDING.md (Focus and deed variants).

   Late antique work, 540 to 680. These variants word the same work as the
   sixth and seventh centuries knew it, by faith or culture family, so they
   serve the 568 and 634 starts alike and any campaign that reaches those
   years. The Spring 568 court hearings stop at 609; data/actions_634.js
   adds the early Islamic community and the seventh-century hearings.
   Variants change wording, not numbers: each keeps its record's yields.

   Selectors name only cultures and faiths every start defines. The Langobard
   and Avar identities exist only while the 568 world is loaded, so a
   Langobard household is reached through its Homoian faith, and the Avar and
   other steppe communities keep the base records. Within one record the
   culture-specific variants come before the faith-wide ones they refine. */
window.FBDATA = window.FBDATA || {};
FBDATA.datedActions = FBDATA.datedActions || {};
FBDATA.datedActions['568'] = {
  focuses:[],
  deeds:[
    /* The cult of the saints: pilgrims at a martyr's or holy man's tomb,
       with flasks of blessed oil sold at the gate. */
    { id:'saint_shrine_568', handler:'declarative_deed', label:'🕯 Visit a saint’s shrine', order:56810,
      desc:'Walk among the pilgrims to a saint’s shrine. Pray at the tomb, buy a flask of its blessed oil or leave a gift for the shrine and its poor.',
      section:'faith', group:'faith', flow:'immediate', cooldownDays:180, spendsDay:true,
      visibility:{ ageMin:16, yearMin:540, yearMax:680, faithAncestorsAny:['christian'],
        flagsNone:['in_prison'], heldCaptive:false, rolesNone:['following_leader'] },
      queueEvent:'saint_shrine_568' }
  ],
  focusVariants:{
    study:[
      { id:'zoroastrian_lessons_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['zoroastrian'] },
        label:'📖 Learn letters and prayers',
        desc:'Learn to read, to reckon and to say the daily prayers from the household’s teacher.' }
    ],
    /* Commoner devotion by church or faith. */
    pray:[
      { id:'caucasian_church_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['armenian', 'georgian'] },
        label:'🙏 Pray in your people’s church',
        desc:'Keep the hours and the feasts of your own church, sung in your own tongue and letters. (+piety)' },
      { id:'homoian_prayers_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['homoian'] },
        label:'🙏 Keep the Homoian prayers',
        desc:'Pray in the church your people brought with them, under its own bishops and priests. (+piety)' },
      { id:'latin_office_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['nicene'] },
        label:'🙏 Keep the office and the feasts',
        desc:'Hear the morning and evening office in church, keep the fasts and honor the feasts of the martyrs. (+piety)' },
      { id:'liturgy_vigils_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['chalcedonian'] },
        label:'🙏 Keep the liturgy and the vigils',
        desc:'Stand through the liturgy on Sundays and feast days and keep the night vigils at the martyrs’ shrines. (+piety)' },
      { id:'monks_faithful_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['miaphysite'] },
        label:'🙏 Pray with the monks and the faithful',
        desc:'Keep the fasts and the prayers of your church and bring your troubles to the holy men of the monasteries. (+piety)' },
      { id:'church_of_east_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['east_syriac'] },
        label:'🙏 Keep the Church of the East’s prayers',
        desc:'Keep the morning and evening prayers and the long fasts, and hear the psalms sung in Syriac. (+piety)' },
      { id:'prayers_fire_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['zoroastrian'] },
        label:'🔥 Keep the prayers and the fire',
        desc:'Say the prayers at the five watches of the day, keep the household fire clean and bring offerings to the fire temple. (+piety)' },
      { id:'sabbath_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['jewish'] },
        label:'🕯 Keep the Sabbath and the prayers',
        desc:'Keep the Sabbath and the daily prayers, and gather with your community at the synagogue on feast days. (+piety)' },
      { id:'old_gods_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['germanic_pagan'] },
        label:'🌳 Honor the gods',
        desc:'Make offerings at the household shrine and keep the sacrifices and feasts of your people. (+piety)' }
    ],
    rest:[
      { id:'public_baths_568', selector:{ yearMin:540, yearMax:680, culturesAny:['greek', 'roman', 'syriac'] },
        label:'🛁 Rest and visit the baths',
        desc:'Rest, eat well and spend the afternoon at the public baths, which the towns still keep hot. (+health)' }
    ],
    /* Commoner work by the land and the market a family knows. */
    work_land:[
      { id:'canal_fields_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian', 'syriac'] },
        label:'🌾 Work the canal-fed fields',
        desc:'Clear the channels, take your turn at the sluices and bring in the grain and the dates.', art:'irrigation' },
      { id:'nile_fields_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['coptic'] },
        label:'🌾 Work the Nile fields',
        desc:'Sow when the flood goes down, lift water with the shaduf and bring in the wheat.', art:'irrigation' },
      { id:'palm_gardens_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['arabic'] },
        label:'🌴 Tend the palms and the fields',
        desc:'Water the date palms from the wells, pollinate them in spring and bring in the harvest.' },
      { id:'olives_grain_568', selector:{ yearMin:540, yearMax:680, culturesAny:['greek'] },
        label:'🫒 Work the olives and the grain',
        desc:'Plough the grain land, prune the olives and the vines and press what they bear.' }
    ],
    market:[
      { id:'suq_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['arabic'] },
        label:'⚖ Trade in the suq',
        desc:'Sell your surplus in the suq and bargain with the caravans that pass through. (stewardship pays)' },
      { id:'bazaar_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'⚖ Trade in the bazaar',
        desc:'Sell your surplus in the town bazaar and bargain with traders from the roads east and west. (stewardship pays)' }
    ],
    militia:[
      { id:'kin_arms_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['arabic'] },
        label:'🏹 Practice with bow and spear',
        desc:'Practice with bow, spear and sword beside your kin, ready to ride when your people are called. Can improve Martial over time; earns no focus income.' },
      { id:'village_archers_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'🏹 Practice with the archers',
        desc:'Practice archery with the village levy that marches behind the lords’ horsemen. Can improve Martial over time; earns no focus income.' },
      { id:'war_band_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['homoian'] },
        label:'🛡 Train with the war band',
        desc:'Train with your people’s armed men; every free warrior answers the call to the host. Can improve Martial over time; earns no focus income.' },
      { id:'spear_shield_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['english'] },
        label:'🛡 Train with spear and shield',
        desc:'Practice with spear and shield beside the other free men, who all turn out when the war band is called. Can improve Martial over time; earns no focus income.' },
      { id:'town_walls_568', selector:{ yearMin:540, yearMax:680, culturesAny:['roman', 'greek', 'syriac'] },
        label:'🛡 Drill to hold the walls',
        desc:'Drill with your neighbors to man the town walls and gates when raiders or armies come. Can improve Martial over time; earns no focus income.' }
    ],
    /* A soldier of the Roman army serves in a numerus, the unit of the
       field and frontier armies before the later themes. */
    drill:[
      { id:'numerus_drill_568', selector:{ yearMin:540, yearMax:680, culturesAny:['greek', 'roman'] },
        label:'⚔ Drill with the numerus',
        desc:'Drill with your unit under its tribune: the bow, the spear and the shield wall.' }
    ],
    stand_guard:[
      { id:'numerus_post_568', selector:{ yearMin:540, yearMax:680, culturesAny:['greek', 'roman'] },
        label:'🏰 Stand watch with the numerus',
        desc:'Keep watch at your unit’s fort or city post, for pay in coin and rations.' },
      { id:'frontier_fort_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'🏰 Hold a frontier fort',
        desc:'Hold your post in a frontier fort, for pay and a share of the rations.' }
    ],
    /* Gentry. The Persian example is the dehqan, the village lord. */
    manage_manor:[
      { id:'dehqan_villages_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'🏡 Oversee the dehqan’s villages',
        desc:'Ride out to your villages, settle accounts with the headmen and see the land tax assessed and paid.' },
      { id:'roman_estate_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['greek', 'roman'] },
        label:'🏡 Manage the estate and its tenants',
        desc:'Go over the stewards’ accounts, the tenants’ rents and the estate’s tax assessment.' },
      { id:'frankish_villa_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['frankish'] },
        label:'🏡 Manage the villa',
        desc:'Ride round the villa’s fields, hear the steward and see the rents in kind brought in.' },
      { id:'groves_herds_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['arabic'] },
        label:'🌴 Manage the groves and herds',
        desc:'See to the family’s palm groves, wells and herds, and settle the shares with your kin.' }
    ],
    serve_lord:[
      { id:'patron_house_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['greek', 'roman'] },
        label:'🤝 Attend your patron’s house',
        desc:'Wait on your patron, carry letters and be seen at the patron’s table.' },
      { id:'great_house_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'🤝 Attend the great house',
        desc:'Attend the great house your family follows, ride in its train and be seen at its feasts.' },
      { id:'chief_council_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['arabic'] },
        label:'🤝 Sit in your chief’s council',
        desc:'Sit in your chief’s council, speak for your kin and ride out when you are called.' }
    ],
    gentry_devotion:[
      { id:'household_fire_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['zoroastrian'] },
        label:'🔥 Keep the household fire',
        desc:'Keep the household’s fire, lead its prayers and stand beside your lord at the fire temple. (+piety, +Standing with your lord or patron)' }
    ],
    gentry_hunt:[
      { id:'saddle_hunt_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'🏹 Hunt from the saddle',
        desc:'Ride after gazelle and wild ass with bow and hounds, as every Persian of good family learns to. (+health, +prestige, +Martial over time)' }
    ],
    /* Landed rulers. */
    govern:[
      { id:'frankish_justice_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['frankish'] },
        label:'⚖ Judge and gather the dues',
        desc:'Sit in judgment with the leading men, hear each party under its own people’s law and see the rents and tolls collected. (+revenue, +standing)' },
      { id:'roman_officials_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['greek'] },
        label:'🏛 Govern through the officials',
        desc:'Read your officials’ reports and the tax registers, answer petitions and rule under Roman law. (+revenue, +standing)' },
      { id:'great_houses_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'🏛 Hold court with the great houses',
        desc:'Receive the great houses and the dehqans, hear the reports on the land tax and judge their quarrels. (+revenue, +standing)' },
      { id:'dukes_warriors_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['homoian'] },
        label:'🏛 Rule with your dukes and warriors',
        desc:'Hold council with your dukes and free warriors, settle feuds by compensation and share out the land’s tribute. (+revenue, +standing)' }
    ],
    patronize:[
      { id:'poets_clerics_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['frankish'] },
        label:'📜 Patronize poets and clerics' },
      { id:'scholars_lawyers_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['greek'] },
        label:'📜 Patronize scholars and lawyers' },
      { id:'sages_translators_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'📜 Patronize sages and translators' }
    ],
    ruler_devotion:[
      { id:'saints_churches_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['frankish'], faithAncestorsAny:['nicene'] },
        label:'👑 Endow the saints’ churches',
        desc:'Keep the great feasts at the cathedral and endow the churches of the saints. The head of your faith or your local bishop takes note. (+piety, +prestige, +Standing)' },
      { id:'people_churches_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['homoian'] },
        label:'👑 Endow your people’s churches',
        desc:'Endow the Homoian churches and their clergy, and keep the great feasts among your own people. (+piety, +prestige, +Standing)' },
      { id:'feasts_in_state_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['chalcedonian'] },
        label:'👑 Keep the feasts in state',
        desc:'Attend the liturgy in state on the great feasts and endow churches, monasteries and hospices. The patriarch or your bishop takes note. (+piety, +prestige, +Standing)' },
      { id:'sacred_fires_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['zoroastrian'] },
        label:'🔥 Endow the sacred fires',
        desc:'Endow the fire temples, keep Nowruz and Mihragan in state and hear the counsel of the mobads. (+piety, +prestige, +Standing)' }
    ],
    ruler_hunt:[
      { id:'walled_park_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'🏹 Hunt in the walled park',
        desc:'Ride after gazelle, boar and lion in the walled hunting park, as Persian kings and lords always have. (+health, +prestige, +Martial over time)' },
      { id:'great_forests_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['frankish'] },
        label:'🦌 Hunt in the forests',
        desc:'Ride after boar and stag through the great forests with your men and hounds. (+health, +prestige, +Martial over time)' },
      { id:'hawk_hound_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['arabic'] },
        label:'🐎 Hunt with hawk and hound',
        desc:'Ride out with falcons and swift hounds after gazelle and hare. (+health, +prestige, +Martial over time)' }
    ],
    train_arms:[
      { id:'spear_axe_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['frankish'] },
        label:'⚔ Train with spear and axe',
        desc:'Practice with spear, shield, sword and throwing axe beside your sworn men.' },
      { id:'roman_cavalry_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['greek'] },
        label:'🏹 Train with bow and lance',
        desc:'Practice mounted archery and the lance charge, as the imperial cavalry fights.' },
      { id:'persian_cavalry_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'🏹 Train with bow and lance',
        desc:'Practice archery from the saddle and the lance, as the armored horsemen of Iran fight.' },
      { id:'sword_lance_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['arabic'] },
        label:'⚔ Train with sword and lance',
        desc:'Practice with sword, lance and bow, on horse and on foot, beside your kinsmen.' }
    ],
    /* Clergy and the learned of each faith. */
    clergy_devotion:[
      { id:'recite_avesta_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['zoroastrian'] },
        label:'🔥 Recite the Avesta',
        desc:'Recite the Avesta from memory, tend the sacred fire and keep the rites of purity. (+piety, +Learning over time)' },
      { id:'night_office_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['chalcedonian', 'miaphysite', 'east_syriac'] },
        label:'📿 Keep the psalms and the night office',
        desc:'Chant the psalter through the night hours and study the Fathers in Greek, Coptic or Syriac. (+piety, +Learning over time, +Standing with your local bishop)' },
      { id:'sing_office_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['nicene', 'homoian'] },
        label:'📿 Sing the office',
        desc:'Sing the psalms of the daily office and read the Scriptures and the Fathers. (+piety, +Learning over time, +Standing with your local bishop)' },
      { id:'study_law_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['jewish'] },
        label:'📜 Study the Law',
        desc:'Study the Torah and its commentaries with the sages of your community. (+piety, +Learning over time)' }
    ],
    clergy_retreat:[
      { id:'hermit_cell_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['chalcedonian', 'miaphysite', 'east_syriac'] },
        label:'🌿 Withdraw to a hermit’s cell',
        desc:'Spend days alone in a cell in the desert or the hills, as the desert fathers taught. (+health, +piety)' }
    ]
  },
  deedVariants:{
    give_alms:[
      { id:'fire_offerings_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['zoroastrian'] },
        label:'🔥 Give alms and fire offerings' },
      { id:'tzedakah_568', selector:{ yearMin:540, yearMax:680, faithAncestorsAny:['jewish'] },
        label:'🕯 Give tzedakah' }
    ],
    /* A ruler's hearing opens its own court's event. */
    hold_court:[
      { id:'frankish_pleas_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['frankish'] },
        label:'⚖ Hear pleas', event:'frankish_pleas_568' },
      { id:'roman_petitions_568', selector:{ yearMin:540, yearMax:609, cultureAncestorsAny:['greek'] },
        label:'⚖ Hear petitions', event:'roman_petitions_568' },
      { id:'persian_audience_568', selector:{ yearMin:540, yearMax:680, cultureAncestorsAny:['persian'] },
        label:'⚖ Hold audience', event:'persian_audience_568' }
    ]
  },
  focusRoutines:{},
  deedRoutines:{},
  deedEvents:{}
};

/* A pilgrimage to a local shrine needs no discovery. */
FBDATA.techImpactReviews.features.saint_shrine_visit_568 = { mode:'none',
  rationale:'Pilgrims visited the tombs of martyrs and holy men throughout late antiquity. The visit, its prayers, its blessed oil and its gifts need no discovery.' };
